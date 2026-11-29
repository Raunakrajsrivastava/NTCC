import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Layers, Server, Database, Lock, Cloud, ShieldCheck, Zap,
  GitBranch, FileCode, Sparkles, CheckCircle2,
  ExternalLink, ArrowRight
} from 'lucide-react';
import Card, { CardHeader, CardTitle, CardDescription, CardContent } from '../components/common/Card';
import Button from '../components/common/Button';
import { projectService } from '../services/projectService.js';

const CATEGORIES = [
  { id: 'Overview', name: 'Overview', icon: Layers, desc: 'Architecture pattern, health, and engineering pipeline status' },
  { id: 'Frontend', name: 'Frontend', icon: Server, desc: 'Client application tier, UI framework, rendering strategy' },
  { id: 'Backend', name: 'Backend', icon: Zap, desc: 'API runtime, concurrency model, modular service domain' },
  { id: 'Database', name: 'Database', icon: Database, desc: 'Primary datastore, cache tier, indexing, ACID guarantees' },
  { id: 'Auth', name: 'Auth & Identity', icon: Lock, desc: 'Authentication, JWT token lifecycle, RBAC authorization' },
  { id: 'Deployment', name: 'Deployment', icon: Cloud, desc: 'Cloud infrastructure, containerization, orchestration' },
  { id: 'Security', name: 'Security', icon: ShieldCheck, desc: 'Defense-in-depth, Helmet headers, rate limiting, validation' },
  { id: 'Scalability', name: 'Scalability', icon: Sparkles, desc: 'Horizontal throughput, auto-scaling thresholds, bottleneck watchlist' },
  { id: 'HLD & LLD', name: 'HLD & LLD', icon: GitBranch, desc: 'High-Level 9-tier design & Low-Level API/schema specifications' },
  { id: 'API Design', name: 'API Design', icon: FileCode, desc: 'OpenAPI 3.0 contract, RESTful endpoints, Scalar documentation' },
];

const ARCH_REFERENCE = {
  Overview: {
    title: 'Enterprise Architecture Decision Engine',
    summary: 'The AI-Powered Software Architecture Advisor automates full-stack technical evaluation across 12 engineering modules. By ingesting business requirements, traffic volumes, and operational constraints, the engine computes weighted multi-criteria scores, checks 12+ architectural anti-patterns, generates High-Level and Low-Level designs, models capacity and cloud OpEx, and generates 23-section architectural dossiers.',
    pillars: [
      { title: 'Deterministic Rule Engine', detail: 'Weighted 6-criterion evaluation across Scalability, Performance, Cost, Complexity, Security, and Popularity.' },
      { title: 'Generative AI Rationale', detail: 'Google Gemini integration with fallback synthesis explains tradeoffs and decisions.' },
      { title: 'Anti-Pattern Validation', detail: 'Categories A–F automated verification for single points of failure, unindexed hot paths, and cache omission.' },
      { title: 'Capacity & Cost Modeling', detail: 'Analytical models for peak QPS, storage growth, vCPU/RAM sizing, and monthly cloud billing tiers.' },
    ],
  },
  Frontend: {
    title: 'Frontend Tier Architecture',
    summary: 'Evaluates Single-Page Applications (SPA), Server-Side Rendering (SSR), and Static Site Generation (SSG) based on SEO mandates, initial load latency, and client-side interactivity requirements.',
    pillars: [
      { title: 'React', detail: 'Recommended for dynamic, highly interactive SPAs, internal workstations, and dashboards with rich component state.' },
      { title: 'Next.js', detail: 'Mandated when public search indexing (SEO), dynamic OpenGraph tags, and server-side edge caching are critical.' },
      { title: 'Angular / Vue', detail: 'Enterprise batteries-included conventions or lightweight progressive adoption.' },
    ],
  },
  Backend: {
    title: 'Backend Application Runtime',
    summary: 'Determines the optimal server execution model — comparing non-blocking asynchronous event loops against multi-threaded worker pools and compiled concurrent microservices.',
    pillars: [
      { title: 'Node.js / Express / NestJS', detail: 'Ultra-fast I/O bound processing, unified TypeScript ecosystem, rich middleware pipeline.' },
      { title: 'Go (Gin / Echo)', detail: 'High-concurrency goroutine scheduling with minimal memory footprint for extreme throughput.' },
      { title: 'Spring Boot (Java)', detail: 'Enterprise-grade dependency injection, strict typing, and proven banking/fintech transaction management.' },
      { title: 'FastAPI (Python)', detail: 'Asynchronous Python endpoints tailored for machine learning, data science, and AI microservices.' },
    ],
  },
  Database: {
    title: 'Datastore & Cache Stratification',
    summary: 'Applies CAP theorem tradeoffs to partition structured relational ACID stores from flexible document hierarchies and in-memory caches.',
    pillars: [
      { title: 'PostgreSQL', detail: 'Strict ACID transactional integrity, relational schemas, JSONB support, and mature connection poolers (PgBouncer).' },
      { title: 'MongoDB', detail: 'Dynamic document schema evolution, native horizontal replica set sharding, and fast JSON ingestion.' },
      { title: 'Redis Cache', detail: 'Sub-millisecond latency in-memory caching, distributed locks, session management, and Pub/Sub fan-out.' },
    ],
  },
  Auth: {
    title: 'Identity & Access Management (IAM)',
    summary: 'Multi-layer security architecture enforcing stateless cryptographic authentication and granular role-based authorization.',
    pillars: [
      { title: 'JWT Token Lifecycle', detail: 'HMAC-SHA256 signed tokens stored client-side and validated via Express Bearer interceptors.' },
      { title: 'Password Hashing', detail: 'bcrypt password salting with work factor 12 protecting against brute-force attacks.' },
      { title: 'Role-Based Access Control', detail: 'Granular middleware checks enforcing Admin, Engineer, and Standard User privilege boundaries.' },
    ],
  },
  Deployment: {
    title: 'Cloud Infrastructure & DevOps',
    summary: 'Cloud-native orchestration patterns standardizing isolated deployment units, container registries, and ingress gateways.',
    pillars: [
      { title: 'Docker Containers', detail: 'Immutable container packaging guaranteeing cross-environment parity from development to production.' },
      { title: 'Kubernetes / ECS', detail: 'Declarative pod scaling, self-healing replica sets, rolling zero-downtime updates.' },
      { title: 'Multi-Region Ingress', detail: 'Cloudflare / AWS CloudFront edge CDNs routing requests to regional load balancers.' },
    ],
  },
  Security: {
    title: 'Application Security & Hardening',
    summary: 'Defense-in-depth posture enforcing HTTP protocol hygiene, payload limits, and automated vulnerability scanning.',
    pillars: [
      { title: 'Helmet Security Headers', detail: 'Enforces Strict-Transport-Security (HSTS), X-Content-Type-Options, and clickjacking protection.' },
      { title: 'Rate Limiting', detail: 'Express rate limiters protect auth endpoints (20 req/15min) and API endpoints from DoS attacks.' },
      { title: 'Architecture Validation', detail: 'Deterministic rules check for unprotected endpoints, plain-text credentials, and missing TLS.' },
    ],
  },
  Scalability: {
    title: 'High-Throughput Elasticity',
    summary: 'Mathematical models estimating QPS throughput, storage saturation, and auto-scaling triggers under surge load.',
    pillars: [
      { title: 'Horizontal Elasticity', detail: 'Stateless server instances auto-scale based on CPU utilization and request queuing latency.' },
      { title: 'Read-Replica Offloading', detail: 'Database read replicas absorb analytical query load, reserving the primary node for ACID writes.' },
      { title: 'Asynchronous Queuing', detail: 'Message queues (RabbitMQ/Kafka) decouple high-latency file processing and notifications.' },
    ],
  },
  'HLD & LLD': {
    title: 'High-Level & Low-Level Design Specs',
    summary: 'Formal system specifications generating complete 9-tier structural blueprints and concrete low-level implementation details.',
    pillars: [
      { title: '9-Tier HLD', detail: 'Covers Client, CDN, Gateway, Web, Application, Cache, Database, Storage, and Observability tiers.' },
      { title: 'LLD API Specifications', detail: 'Concrete RESTful endpoints with HTTP methods, paths, parameters, auth access, and payload structures.' },
      { title: 'Database Entity DTOs', detail: 'Field-level schema tables with types, primary keys, foreign constraints, and indexing flags.' },
    ],
  },
  'API Design': {
    title: 'OpenAPI 3.0 & RESTful Contracts',
    summary: 'Standardized API schema definitions enabling automated client code generation and interactive developer documentation.',
    pillars: [
      { title: 'Scalar Interactive Docs', detail: 'Live API explorer served directly at /api-docs with dark/light themes and live testing.' },
      { title: 'OpenAPI 3.0 Specification', detail: 'Machine-readable OpenAPI JSON spec available at /api/openapi.json for CI/CD contract tests.' },
      { title: 'Consistent Response Envelope', detail: 'Uniform { success: true, ... } and { success: false, error: { message } } payloads.' },
    ],
  },
};

const ArchitecturePage = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('Overview');
  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');

  useEffect(() => {
    const fetchProjects = async () => {
      try {
        const data = await projectService.getProjects();
        const list = data.projects || [];
        setProjects(list);
        if (list.length > 0) {
          setSelectedProjectId(list[0].projectId);
        }
      } catch {
        // Fallback gracefully to reference mode
      } finally {
        setLoading(false);
      }
    };
    fetchProjects();
  }, []);

  const selectedProject = projects.find((p) => p.projectId === selectedProjectId);
  const refData = ARCH_REFERENCE[activeTab] || ARCH_REFERENCE.Overview;

  return (
    <div className="space-y-6 max-w-6xl py-2">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-slate-100 flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#35D0BA]" />
            <span>Architecture Blueprint & Engineering Reference</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Explainable AI recommendations, decision models, and architectural patterns across 10 engineering dimensions.
          </p>
        </div>

        {/* Project Selector or Quick Action */}
        <div className="flex items-center gap-3">
          {projects.length > 0 ? (
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 whitespace-nowrap">Active Project:</span>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-xs text-slate-200 outline-none focus:border-[#35D0BA]"
              >
                {projects.map((p) => (
                  <option key={p.projectId} value={p.projectId}>
                    {p.projectName} ({p.status})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <Link to="/create-project">
              <Button variant="primary" size="sm" icon={Sparkles}>
                Create Architecture Project
              </Button>
            </Link>
          )}

          <a
            href="http://localhost:5000/api-docs"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex"
          >
            <Button variant="outline" size="sm" icon={ExternalLink}>
              API Docs
            </Button>
          </a>
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex overflow-x-auto gap-2 pb-2 border-b border-slate-800 scrollbar-none">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeTab === cat.name;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveTab(cat.name)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-150 cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#28A899] to-[#35D0BA] text-[#0B0D0F] font-semibold shadow-sm'
                  : 'bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200 border border-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{cat.name}</span>
            </button>
          );
        })}
      </div>

      {/* Selected Project Specific Blueprint Context */}
      {selectedProject && (
        <Card className="p-4 bg-slate-900/80 border-[#35D0BA]/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#35D0BA]/10 text-[#35D0BA] border border-[#35D0BA]/25">
                  {selectedProject.applicationType || 'Web App'}
                </span>
                <span className="text-xs text-slate-400">
                  Status: <strong className="text-slate-200">{selectedProject.status}</strong>
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-100">{selectedProject.projectName}</h2>
              {selectedProject.description && (
                <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{selectedProject.description}</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={Layers}
                onClick={() => navigate(`/projects/${selectedProject.projectId}/hld`)}
              >
                HLD
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon={GitBranch}
                onClick={() => navigate(`/projects/${selectedProject.projectId}/lld`)}
              >
                LLD
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={ArrowRight}
                onClick={() => navigate(`/projects/${selectedProject.projectId}`)}
              >
                Open Project
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Dimension Deep Dive Card */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <span>{refData.title}</span>
              </CardTitle>
              <CardDescription className="text-xs mt-1 leading-relaxed">
                {refData.summary}
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Key Architectural Pillars */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {refData.pillars.map((pillar, idx) => (
              <div key={idx} className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-1.5">
                <div className="flex items-center gap-2 text-[#35D0BA] font-semibold text-xs">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{pillar.title}</span>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed pl-6">
                  {pillar.detail}
                </p>
              </div>
            ))}
          </div>

          {/* Quick-Launch Pipeline Stages */}
          <div className="pt-4 border-t border-slate-800/80">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Associated Engineering Workflows
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <button
                onClick={() => selectedProject ? navigate(`/projects/${selectedProject.projectId}/requirements`) : navigate('/create-project')}
                className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-left hover:border-[#35D0BA]/50 transition-colors"
              >
                <span className="font-semibold text-slate-200 block mb-0.5">1. Requirements</span>
                <span className="text-[11px] text-slate-500">Collect FR & NFR scope</span>
              </button>

              <button
                onClick={() => selectedProject ? navigate(`/projects/${selectedProject.projectId}/recommendations`) : navigate('/create-project')}
                className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-left hover:border-[#35D0BA]/50 transition-colors"
              >
                <span className="font-semibold text-slate-200 block mb-0.5">2. Recommendations</span>
                <span className="text-[11px] text-slate-500">Weighted criteria scoring</span>
              </button>

              <button
                onClick={() => selectedProject ? navigate(`/projects/${selectedProject.projectId}/diagrams`) : navigate('/create-project')}
                className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-left hover:border-[#35D0BA]/50 transition-colors"
              >
                <span className="font-semibold text-slate-200 block mb-0.5">3. Diagrams</span>
                <span className="text-[11px] text-slate-500">System, DFD, ERD, Activity</span>
              </button>

              <button
                onClick={() => selectedProject ? navigate(`/projects/${selectedProject.projectId}/report`) : navigate('/reports')}
                className="p-3 bg-slate-900 border border-slate-800 rounded-lg text-left hover:border-[#35D0BA]/50 transition-colors"
              >
                <span className="font-semibold text-slate-200 block mb-0.5">4. Dossier Report</span>
                <span className="text-[11px] text-slate-500">23-Section specification</span>
              </button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ArchitecturePage;
