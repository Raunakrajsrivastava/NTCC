/**
 * Description-Driven Auto-Architect Service
 *
 * Extracts structured functional & non-functional requirements from a free-text
 * project description (via Google Gemini when configured, with a deterministic
 * NLP/keyword fallback) and runs the full architecture synthesis pipeline.
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import Technology from '../models/Technology.js';
import { analyzeRequirements } from './requirementAnalyzer.js';
import { generateRecommendations } from './recommendationEngine.js';
import { compareArchitectures, ARCHITECTURE_PRESETS } from './architectureComparer.js';
import { generateHLD } from './hldGenerator.js';
import { generateLLD } from './lldGenerator.js';
import { generateDiagrams } from './diagramGenerator.js';
import { calculateCapacity, calculateCostEstimate } from './capacityCostService.js';
import { validateArchitecture } from './architectureValidator.js';
import {
  extractRequirementsWithIDs,
  buildTraceabilityMatrix,
  generateDefaultADRs,
} from './traceabilityService.js';
import { explainArchitecture, buildFallback as buildExplanationFallback } from './aiExplainer.js';
import { generateFinalReport } from './reportGenerator.js';
import { logger } from '../utils/logger.js';

const VALID_ENUMS = {
  applicationType: ['Web App', 'Mobile App', 'API Service', 'Microservices', 'Monolith', 'Desktop App', 'Other'],
  trafficLevel: ['LOW', 'MEDIUM', 'HIGH', 'VERY_HIGH'],
  geographicScope: ['Local', 'National', 'Global'],
  performanceReq: ['Standard', 'High Performance', 'Ultra Low Latency'],
  availabilityReq: ['99%', '99.9%', '99.99%', '99.999%'],
  securityReq: ['Standard', 'High', 'Critical'],
  scalabilityReq: ['Fixed', 'Horizontal', 'Auto-scaling'],
  budget: ['< $5k', '$5k–$25k', '$25k–$100k', '$100k+'],
  timeline: ['< 1 month', '1–3 months', '3–6 months', '6–12 months', '12+ months'],
};

const pickValid = (value, allowed, fallback) =>
  allowed.includes(value) ? value : fallback;

const parseScaleNumber = (text, unitRegex) => {
  const match = text.match(unitRegex);
  if (!match) return null;
  const num = parseFloat(match[1].replace(/,/g, ''));
  if (!Number.isFinite(num)) return null;
  const suffix = (match[2] || '').toLowerCase();
  if (suffix === 'b' || suffix === 'billion') return Math.round(num * 1_000_000_000);
  if (suffix === 'm' || suffix === 'million') return Math.round(num * 1_000_000);
  if (suffix === 'k' || suffix === 'thousand') return Math.round(num * 1_000);
  return Math.round(num);
};

/**
 * Deterministic keyword/regex parser so description-driven architecture works
 * reliably even when Gemini is unavailable or unconfigured.
 */
export const parseDescriptionDeterministic = ({
  projectName = '',
  description = '',
  applicationType,
  budget,
  expectedUsers,
  expectedTraffic,
}) => {
  const combined = `${projectName} ${description}`.toLowerCase();

  // Application type inference
  let inferredType = 'Web App';
  if (/\b(microservice|microservices|event[- ]driven|distributed service|mesh)\b/.test(combined)) {
    inferredType = 'Microservices';
  } else if (/\b(mobile app|ios|android|flutter|react native|mobile)\b/.test(combined)) {
    inferredType = 'Mobile App';
  } else if (/\b(api service|rest api|graphql api|api gateway|backend service|headless api|webhook service)\b/.test(combined)) {
    inferredType = 'API Service';
  } else if (/\b(desktop app|electron|tauri|windows app|macos app)\b/.test(combined)) {
    inferredType = 'Desktop App';
  } else if (/\b(monolith|monolithic)\b/.test(combined)) {
    inferredType = 'Monolith';
  }

  // User & request volume inference
  const parsedUsers = parseScaleNumber(
    combined,
    /(\d+(?:[.,]\d+)?)\s*(k|m|b|thousand|million|billion)?\+?\s*(?:monthly\s+|daily\s+|active\s+|concurrent\s+)?(?:users?|patients?|customers?|clients?|students?|members?|subscribers?|visitors?|accounts?|employees?)\b/
  );
  const parsedRequests = parseScaleNumber(
    combined,
    /(\d+(?:[.,]\d+)?)\s*(k|m|b|thousand|million|billion)?\+?\s*(?:daily\s+)?(?:requests?|req|api calls?)\b/
  );

  const finalUsers = expectedUsers || parsedUsers || null;
  const finalRequests = expectedRequestsFallback(parsedRequests, finalUsers);

  // Traffic level inference
  let inferredTraffic = expectedTraffic || '';
  if (!inferredTraffic) {
    if (
      /\b(very high traffic|massive scale|millions of users|ultra[- ]high|high[- ]concurrency|global scale|enterprise scale)\b/.test(combined) ||
      (finalUsers && finalUsers >= 1_000_000)
    ) {
      inferredTraffic = 'VERY_HIGH';
    } else if (
      /\b(high traffic|high[- ]throughput|high volume|scalable|scale|hundreds of thousands)\b/.test(combined) ||
      (finalUsers && finalUsers >= 100_000)
    ) {
      inferredTraffic = 'HIGH';
    } else if (
      /\b(medium traffic|growing|moderate|startup|saas|marketplace|platform)\b/.test(combined) ||
      (finalUsers && finalUsers >= 10_000)
    ) {
      inferredTraffic = 'MEDIUM';
    } else {
      inferredTraffic = 'LOW';
    }
  }

  // Geographic scope
  let geographicScope = 'National';
  if (/\b(global|worldwide|international|multi[- ]region|edge|cdn)\b/.test(combined)) {
    geographicScope = 'Global';
  } else if (/\b(local|campus|city|internal|intranet|single office)\b/.test(combined)) {
    geographicScope = 'Local';
  }

  // Functional features
  const hasPayments = /\b(payment|payments|stripe|paypal|razorpay|checkout|billing|subscription|fintech|banking|wallet|invoice|e-?commerce|store|cart)\b/.test(combined);
  const hasRealtime = /\b(real[- ]?time|realtime|live|chat|messaging|websocket|socket|streaming|collaborative|collaboration|leaderboard|tracking|multiplayer|telemetry)\b/.test(combined);
  const hasFileUploads = /\b(upload|uploads|file|files|image|images|video|videos|media|pdf|document|documents|attachment|s3|storage|code execution|sandbox)\b/.test(combined);
  const hasSearch = /\b(search|elasticsearch|opensearch|algolia|filter|filtering|catalog|discovery|full[- ]text|directory)\b/.test(combined);
  const hasNotifications = /\b(notification|notifications|email|sms|push|alert|alerts|webhook|webhooks|reminder)\b/.test(combined);
  const hasAnalytics = /\b(analytics|metrics|telemetry|reporting|dashboard|bi|audit|insights|monitoring|tracking|logs)\b/.test(combined);
  const hasAdminPanel = /\b(admin|moderation|moderator|backoffice|cms|management portal|dashboard|rbac|staff)\b/.test(combined);
  const hasAuth =
    /\b(auth|authentication|login|sign[- ]?up|register|oauth|jwt|sso|rbac|account|accounts|user profile|users|multi[- ]tenant|role)\b/.test(combined) ||
    hasPayments ||
    hasAdminPanel;

  // Non-functional requirements
  let performanceReq = 'Standard';
  if (/\b(ultra[- ]low latency|sub-?10ms|sub-?50ms|hft|trading|gaming|real[- ]?time judge|instant)\b/.test(combined)) {
    performanceReq = 'Ultra Low Latency';
  } else if (/\b(high performance|low latency|fast|high[- ]throughput|caching|redis)\b/.test(combined) || inferredTraffic === 'HIGH' || inferredTraffic === 'VERY_HIGH') {
    performanceReq = 'High Performance';
  }

  let availabilityReq = '99%';
  if (/\b(99\.999%|five nines|zero downtime|mission[- ]critical)\b/.test(combined)) {
    availabilityReq = '99.999%';
  } else if (/\b(99\.99%|four nines|high availability|failover|multi[- ]region)\b/.test(combined) || inferredTraffic === 'VERY_HIGH') {
    availabilityReq = '99.99%';
  } else if (/\b(99\.9%|three nines|sla|reliable|production)\b/.test(combined) || inferredTraffic === 'HIGH' || hasPayments) {
    availabilityReq = '99.9%';
  }

  let securityReq = 'Standard';
  if (/\b(critical security|pci[- ]?dss|hipaa|gdpr|soc2|fintech|banking|healthcare|medical|zero[- ]trust|sandbox|isolated)\b/.test(combined) || hasPayments) {
    securityReq = 'Critical';
  } else if (/\b(high security|encrypted|encryption|oauth|sso|rbac|enterprise|compliance)\b/.test(combined) || hasAuth) {
    securityReq = 'High';
  }

  let scalabilityReq = 'Fixed';
  if (/\b(auto[- ]?scal|elastic|kubernetes|k8s|serverless|cloud[- ]native|burst)\b/.test(combined) || inferredTraffic === 'VERY_HIGH') {
    scalabilityReq = 'Auto-scaling';
  } else if (/\b(horizontal|cluster|load balanc|replica|scale)\b/.test(combined) || inferredTraffic === 'HIGH' || inferredTraffic === 'MEDIUM') {
    scalabilityReq = 'Horizontal';
  }

  // Budget inference
  let inferredBudget = budget || '';
  if (!inferredBudget) {
    if (/\b(enterprise|bank|fortune|global scale)\b/.test(combined) || inferredTraffic === 'VERY_HIGH') {
      inferredBudget = '$100k+';
    } else if (/\b(scale-?up|growth|mid-?size|production)\b/.test(combined) || inferredTraffic === 'HIGH') {
      inferredBudget = '$25k–$100k';
    } else if (/\b(mvp|prototype|hobby|student|small|bootstrapped)\b/.test(combined)) {
      inferredBudget = '< $5k';
    } else {
      inferredBudget = '$5k–$25k';
    }
  }

  const finalAppType = pickValid(applicationType, VALID_ENUMS.applicationType, inferredType);

  return {
    applicationType: finalAppType,
    projectDescription: description.trim(),
    targetUsers: finalUsers ? `~${finalUsers.toLocaleString()} target users` : 'End users & platform operators',
    expectedUsers: finalUsers,
    dailyRequests: finalRequests,
    trafficLevel: pickValid(inferredTraffic, VALID_ENUMS.trafficLevel, 'MEDIUM'),
    geographicScope,
    hasAuth,
    hasPayments,
    hasSearch,
    hasFileUploads,
    hasNotifications,
    hasRealtime,
    hasAdminPanel,
    hasAnalytics,
    performanceReq,
    availabilityReq,
    securityReq,
    scalabilityReq,
    budget: pickValid(inferredBudget, VALID_ENUMS.budget, '$5k–$25k'),
    teamSize: null,
    timeline: '3–6 months',
  };
};

const expectedRequestsFallback = (parsedRequests, finalUsers) => {
  if (parsedRequests) return parsedRequests;
  if (finalUsers) return Math.max(1000, finalUsers * 15);
  return null;
};

/**
 * Uses Gemini (when configured) to extract structured architecture requirements
 * from the project description, falling back cleanly to the deterministic parser.
 */
export const extractRequirementsFromDescription = async (projectInput) => {
  const {
    projectName = '',
    description = '',
    applicationType,
    budget,
    expectedUsers,
    expectedTraffic,
  } = projectInput;

  const deterministic = parseDescriptionDeterministic(projectInput);
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey || apiKey === 'your_google_gemini_api_key') {
    return { requirements: deterministic, usedGemini: false };
  }

  const prompt = `You are a principal software architect. Extract structured technical requirements from this project description.

Project Name: ${projectName}
Project Description: ${description}
Explicit Hints (if provided):
- Application Type: ${applicationType || 'Not specified'}
- Budget: ${budget || 'Not specified'}
- Expected Users: ${expectedUsers || 'Not specified'}
- Expected Traffic: ${expectedTraffic || 'Not specified'}

Return ONLY a valid JSON object matching these exact allowed enum values:
{
  "applicationType": one of ${JSON.stringify(VALID_ENUMS.applicationType)},
  "targetUsers": "short description of target user personas",
  "expectedUsers": number or null,
  "dailyRequests": number or null,
  "trafficLevel": one of ${JSON.stringify(VALID_ENUMS.trafficLevel)},
  "geographicScope": one of ${JSON.stringify(VALID_ENUMS.geographicScope)},
  "hasAuth": boolean,
  "hasPayments": boolean,
  "hasSearch": boolean,
  "hasFileUploads": boolean,
  "hasNotifications": boolean,
  "hasRealtime": boolean,
  "hasAdminPanel": boolean,
  "hasAnalytics": boolean,
  "performanceReq": one of ${JSON.stringify(VALID_ENUMS.performanceReq)},
  "availabilityReq": one of ${JSON.stringify(VALID_ENUMS.availabilityReq)},
  "securityReq": one of ${JSON.stringify(VALID_ENUMS.securityReq)},
  "scalabilityReq": one of ${JSON.stringify(VALID_ENUMS.scalabilityReq)},
  "budget": one of ${JSON.stringify(VALID_ENUMS.budget)},
  "teamSize": number or null,
  "timeline": one of ${JSON.stringify(VALID_ENUMS.timeline)}
}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 1024,
      },
    });

    const result = await model.generateContent(prompt, { signal: controller.signal });
    clearTimeout(timeoutId);

    const rawText = result.response.text();
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : rawText);

    // Merge with explicit user inputs taking precedence over inferred fields
    const merged = {
      applicationType: pickValid(
        applicationType || parsed.applicationType,
        VALID_ENUMS.applicationType,
        deterministic.applicationType
      ),
      projectDescription: description.trim(),
      targetUsers: typeof parsed.targetUsers === 'string' && parsed.targetUsers.trim()
        ? parsed.targetUsers.trim()
        : deterministic.targetUsers,
      expectedUsers: expectedUsers || (Number.isFinite(Number(parsed.expectedUsers)) && Number(parsed.expectedUsers) > 0
        ? Number(parsed.expectedUsers)
        : deterministic.expectedUsers),
      dailyRequests: Number.isFinite(Number(parsed.dailyRequests)) && Number(parsed.dailyRequests) > 0
        ? Number(parsed.dailyRequests)
        : deterministic.dailyRequests,
      trafficLevel: pickValid(
        expectedTraffic || parsed.trafficLevel,
        VALID_ENUMS.trafficLevel,
        deterministic.trafficLevel
      ),
      geographicScope: pickValid(parsed.geographicScope, VALID_ENUMS.geographicScope, deterministic.geographicScope),
      hasAuth: typeof parsed.hasAuth === 'boolean' ? parsed.hasAuth : deterministic.hasAuth,
      hasPayments: typeof parsed.hasPayments === 'boolean' ? parsed.hasPayments : deterministic.hasPayments,
      hasSearch: typeof parsed.hasSearch === 'boolean' ? parsed.hasSearch : deterministic.hasSearch,
      hasFileUploads: typeof parsed.hasFileUploads === 'boolean' ? parsed.hasFileUploads : deterministic.hasFileUploads,
      hasNotifications: typeof parsed.hasNotifications === 'boolean' ? parsed.hasNotifications : deterministic.hasNotifications,
      hasRealtime: typeof parsed.hasRealtime === 'boolean' ? parsed.hasRealtime : deterministic.hasRealtime,
      hasAdminPanel: typeof parsed.hasAdminPanel === 'boolean' ? parsed.hasAdminPanel : deterministic.hasAdminPanel,
      hasAnalytics: typeof parsed.hasAnalytics === 'boolean' ? parsed.hasAnalytics : deterministic.hasAnalytics,
      performanceReq: pickValid(parsed.performanceReq, VALID_ENUMS.performanceReq, deterministic.performanceReq),
      availabilityReq: pickValid(parsed.availabilityReq, VALID_ENUMS.availabilityReq, deterministic.availabilityReq),
      securityReq: pickValid(parsed.securityReq, VALID_ENUMS.securityReq, deterministic.securityReq),
      scalabilityReq: pickValid(parsed.scalabilityReq, VALID_ENUMS.scalabilityReq, deterministic.scalabilityReq),
      budget: pickValid(budget || parsed.budget, VALID_ENUMS.budget, deterministic.budget),
      teamSize: Number.isFinite(Number(parsed.teamSize)) && Number(parsed.teamSize) > 0
        ? Number(parsed.teamSize)
        : deterministic.teamSize,
      timeline: pickValid(parsed.timeline, VALID_ENUMS.timeline, deterministic.timeline),
    };

    return { requirements: merged, usedGemini: true };
  } catch (err) {
    clearTimeout(timeoutId);
    logger.warn(`[DescriptionArchitect] Gemini extraction unavailable (${err.message}) — using deterministic parser.`);
    return { requirements: deterministic, usedGemini: false };
  }
};

/**
 * Automatically synthesizes the full architecture for a project from its description:
 * Requirements -> Recommendations -> Preset Comparison -> HLD -> LLD -> Diagrams
 * -> Capacity & Cost -> Validation -> Traceability & ADRs -> AI Explanation.
 */
export const autoDesignProject = async (project, options = {}) => {
  if (!project.description || !project.description.trim()) {
    return { designed: false, reason: 'No description provided.' };
  }

  const hasExplicitAppType = options.hasExplicitAppType ?? false;
  const isRedesign = options.isRedesign ?? false;

  const { requirements: extractedReqs, usedGemini } = await extractRequirementsFromDescription({
    projectName: project.projectName,
    description: project.description,
    applicationType: hasExplicitAppType ? project.applicationType : '',
    budget: isRedesign && !options.hasExplicitBudget ? '' : project.budget,
    expectedUsers: isRedesign && !options.hasExplicitUsers ? null : project.expectedUsers,
    expectedTraffic: isRedesign && !options.hasExplicitTraffic ? '' : project.expectedTraffic,
  });

  const normalizedRequirements = analyzeRequirements(extractedReqs);

  project.requirements = {
    ...extractedReqs,
    normalizedRequirements,
  };

  // Sync inferred top-level metadata if unspecified (or re-inferred during redesign)
  if (!hasExplicitAppType || !project.applicationType) {
    project.applicationType = extractedReqs.applicationType;
  }
  if ((isRedesign && !options.hasExplicitBudget) || !project.budget) {
    project.budget = extractedReqs.budget;
  }
  if ((isRedesign && !options.hasExplicitUsers) || (!project.expectedUsers && extractedReqs.expectedUsers)) {
    project.expectedUsers = extractedReqs.expectedUsers;
  }
  if ((isRedesign && !options.hasExplicitTraffic) || !project.expectedTraffic) {
    project.expectedTraffic = normalizedRequirements.trafficLevel;
  }
  project.status = 'Requirements Collected';

  const technologies = await Technology.find({});
  if (!technologies.length) {
    logger.warn('[DescriptionArchitect] Technology knowledge base is empty — saved extracted requirements only.');
    return { designed: true, partial: true, usedGemini };
  }

  // 1. Tech stack recommendations
  project.recommendations = generateRecommendations(normalizedRequirements, technologies);

  // 2. Preset stack comparison
  try {
    project.comparison = await compareArchitectures(
      Object.keys(ARCHITECTURE_PRESETS),
      normalizedRequirements
    );
  } catch (err) {
    logger.warn(`[DescriptionArchitect] Preset comparison skipped: ${err.message}`);
  }

  // 3. HLD, LLD, Diagrams
  project.hld = generateHLD(project);
  project.lld = generateLLD(project);
  project.diagrams = generateDiagrams(project);

  // 4. Capacity & Cost
  project.capacity = calculateCapacity(project.requirements);
  project.costEstimate = calculateCostEstimate(project.capacity, project.recommendations);

  // 5. Validation
  project.validation = validateArchitecture(project);

  // 6. Traceability & ADRs
  const { functional, nonFunctional } = extractRequirementsWithIDs(project);
  project.traceability = {
    functional,
    nonFunctional,
    matrix: buildTraceabilityMatrix(project, { functional, nonFunctional }),
    generatedAt: new Date().toISOString(),
  };
  project.adrs = generateDefaultADRs(project, { functional, nonFunctional });

  // 7. AI Explanation (use Gemini only if extraction succeeded; otherwise instant deterministic fallback)
  const explanation = usedGemini
    ? await explainArchitecture(project)
    : buildExplanationFallback(project);
  project.aiExplanation = {
    ...explanation,
    generatedAt: new Date().toISOString(),
  };

  // 8. Consolidated 23-Section Architecture Report
  try {
    project.report = generateFinalReport(project);
  } catch (err) {
    logger.warn(`[DescriptionArchitect] Final report generation skipped: ${err.message}`);
  }

  project.status = 'Architecture Generated';
  logger.info(`[DescriptionArchitect] Full architecture auto-designed for "${project.projectName}" (Gemini: ${usedGemini})`);

  return { designed: true, partial: false, usedGemini };
};
