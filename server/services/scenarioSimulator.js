import { analyzeRequirements } from './requirementAnalyzer.js';
import { generateRecommendations } from './recommendationEngine.js';
import { validateArchitecture } from './architectureValidator.js';
import { calculateCapacity, calculateCostEstimate } from './capacityCostService.js';

/**
 * Scenario Simulator — Module 7+
 *
 * Allows non-destructive what-if architecture exploration.
 */

/**
 * Calculates differences between baseline recommendations and simulated scenario recommendations.
 */
export const compareScenarios = (baselineRecs, scenarioRecs, baselineReqs, scenarioReqs) => {
  const baseScore = baselineRecs?.overallScore || 0;
  const scenScore = scenarioRecs?.overallScore || 0;
  const scoreDelta = +(scenScore - baseScore).toFixed(2);

  const basePicks = baselineRecs?.recommendations || {};
  const scenPicks = scenarioRecs?.recommendations || {};

  const techChanges = [];
  const categories = Array.from(new Set([...Object.keys(basePicks), ...Object.keys(scenPicks)]));

  for (const cat of categories) {
    const baseTech = basePicks[cat]?.recommended?.name || 'None';
    const scenTech = scenPicks[cat]?.recommended?.name || 'None';

    if (baseTech !== scenTech) {
      techChanges.push({
        category: cat,
        baseline: baseTech,
        simulated: scenTech,
        baselineScore: basePicks[cat]?.recommended?.score || 0,
        simulatedScore: scenPicks[cat]?.recommended?.score || 0,
        reason: `Changed from ${baseTech} to ${scenTech} to satisfy simulated requirement constraints.`,
      });
    }
  }

  // Detect input differences
  const requirementDeltas = [];
  const allReqKeys = [
    'expectedUsers', 'dailyRequests', 'trafficLevel', 'performanceReq',
    'availabilityReq', 'securityReq', 'scalabilityReq', 'budget', 'hasRealtime',
    'hasPayments', 'hasFileUploads', 'hasSearch', 'hasAnalytics', 'hasAuth'
  ];

  for (const key of allReqKeys) {
    if (baselineReqs[key] !== scenarioReqs[key]) {
      requirementDeltas.push({
        field: key,
        baselineValue: baselineReqs[key],
        simulatedValue: scenarioReqs[key],
      });
    }
  }

  // Analyze impact summary
  const impactNotes = [];
  if (scoreDelta > 0) {
    impactNotes.push(`Overall architecture fitness improved by +${scoreDelta} points.`);
  } else if (scoreDelta < 0) {
    impactNotes.push(`Architecture fitness decreased by ${scoreDelta} points due to stricter architectural constraints or cost trade-offs.`);
  } else {
    impactNotes.push('Overall fitness score remains identical, though component rankings may have shifted.');
  }

  if (techChanges.length > 0) {
    impactNotes.push(`${techChanges.length} technology selection(s) altered: ${techChanges.map((t) => t.category).join(', ')}.`);
  } else {
    impactNotes.push('Current technology choices remain optimal despite requirement alterations.');
  }

  return {
    scoreDelta,
    baselineOverallScore: baseScore,
    simulatedOverallScore: scenScore,
    techChanges,
    requirementDeltas,
    impactNotes,
  };
};

/**
 * Executes a simulated what-if scenario against a project baseline.
 *
 * @param {Object} project - The baseline project document
 * @param {Object} overrides - Modified requirement properties
 * @param {Array} technologies - Master technology documents
 * @returns {Object} Simulated scenario outcome with full diff and validation
 */
export const runScenarioSimulation = (project, overrides, technologies) => {
  const baseReqs = project.requirements ? project.requirements.toObject?.() || project.requirements : {};
  const scaleChanged =
    (overrides.expectedUsers !== undefined && overrides.expectedUsers !== baseReqs.expectedUsers) ||
    (overrides.dailyRequests !== undefined && overrides.dailyRequests !== baseReqs.dailyRequests);
  const trafficLeftAtBaseline = !overrides.trafficLevel || overrides.trafficLevel === baseReqs.trafficLevel;

  const mergedReqs = {
    ...baseReqs,
    ...overrides,
    // Re-derive traffic tier when user changes scale metrics without explicitly overriding trafficLevel
    trafficLevel: scaleChanged && trafficLeftAtBaseline ? '' : (overrides.trafficLevel ?? baseReqs.trafficLevel),
  };

  // 1. Re-analyze requirements
  const normalized = analyzeRequirements(mergedReqs);
  mergedReqs.trafficLevel = normalized.trafficLevel;

  // 2. Re-run deterministic recommendation engine
  const simulatedRecommendations = generateRecommendations(normalized, technologies);

  // 3. Diff against baseline
  const comparison = compareScenarios(
    project.recommendations,
    simulatedRecommendations,
    baseReqs,
    mergedReqs
  );

  // 4. Recompute capacity & cost projection for the simulated workload
  const simReqsWithNorm = { ...mergedReqs, normalizedRequirements: normalized };
  const capacity = calculateCapacity(simReqsWithNorm);
  const costEstimate = calculateCostEstimate(capacity, simulatedRecommendations);
  const baselineMonthly = project.costEstimate?.scenarios?.expected?.monthlyTotal ??
    calculateCostEstimate(calculateCapacity(baseReqs), project.recommendations).scenarios.expected.monthlyTotal;
  const simulatedMonthly = costEstimate.scenarios.expected.monthlyTotal;
  const costDelta = simulatedMonthly - baselineMonthly;

  // 5. Run architecture validation on the simulated state
  const mockSimulatedProject = {
    ...project.toObject?.() || project,
    requirements: simReqsWithNorm,
    recommendations: simulatedRecommendations,
  };
  const validation = validateArchitecture(mockSimulatedProject);

  return {
    normalizedRequirements: normalized,
    recommendations: simulatedRecommendations,
    comparisonToBaseline: {
      ...comparison,
      baselineMonthlyCost: baselineMonthly,
      simulatedMonthlyCost: simulatedMonthly,
      costDelta,
    },
    capacity,
    costEstimate,
    validation,
    simulatedAt: new Date().toISOString(),
  };
};
