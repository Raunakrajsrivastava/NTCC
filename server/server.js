import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { apiReference } from '@scalar/express-api-reference';
import { connectDB } from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import projectRoutes from './routes/projectRoutes.js';
import technologyRoutes from './routes/technologyRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFoundHandler.js';
import { logger } from './utils/logger.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// ── Security Headers (Helmet) ─────────────────────────────────────────────────
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  contentSecurityPolicy: false, // Disabled — handled by frontend build
}));

// ── CORS ──────────────────────────────────────────────────────────────────────
const corsOptions = {
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// ── Body Parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// ── Rate Limiting ─────────────────────────────────────────────────────────────
// ── Rate Limiters ────────────────────────────────────────────────────────────
// NOTE: /api/health is EXEMPT — it is polled every 30s by the frontend Navbar.
// Keeping it in a rate-limit bucket would falsely show "API Offline" after ~25 min.

// General API: 500 req / 15 min per IP — generous enough for normal dev & prod usage
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === '/health', // health check is NEVER rate-limited
  message: { success: false, error: { message: 'Too many requests. Please slow down and retry in 15 minutes.' } },
});

// Auth routes: 20 attempts / 15 min per IP — stops brute-force without locking out devs
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'Too many authentication attempts. Please try again in 15 minutes.' } },
});

// AI routes: 30 req / 15 min per IP — AI calls are expensive & slow; cap them
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, error: { message: 'AI request limit reached. Please wait 15 minutes before generating again.' } },
});

// ── Request Logger ────────────────────────────────────────────────────────────
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.originalUrl}`);
  next();
});

// ── API Routes ────────────────────────────────────────────────────────────────
// Health check — NO rate limit (frontend polls this every 30 seconds)
app.use('/api', healthRoutes);

// Apply general rate limit to all other /api routes
app.use('/api', apiLimiter);

// Auth routes — stricter limit to prevent brute-force
app.use('/api/auth', authLimiter);
app.use('/api/auth', authRoutes);

// Project routes — AI sub-routes get an extra stricter limiter
app.use('/api/projects/:projectId/explain',  aiLimiter);
app.use('/api/projects/:projectId/recommendations', aiLimiter);
app.use('/api/projects', projectRoutes);

app.use('/api/technologies', technologyRoutes);

// ── OpenAPI Spec ──────────────────────────────────────────────────────────────
const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'AI-Powered Software Architecture Advisor API',
    version: '5.0.0',
    description: 'Backend API for the AI-Powered Software Architecture Advisor — handles auth, project management, requirement collection, technology knowledge base, rule-based recommendations, AI explanations, HLD/LLD generation, diagrams, and final architecture reports.',
    contact: { name: 'NTCC Team' },
  },
  servers: [{ url: 'http://localhost:5000', description: 'Local Development Server' }],
  components: {
    securitySchemes: {
      BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          error: { type: 'object', properties: { message: { type: 'string' } } },
        },
      },
    },
  },
  paths: {
    '/api/health': {
      get: {
        tags: ['Health'],
        summary: 'Health check',
        description: 'Returns server status, database connectivity, uptime, and environment.',
        responses: {
          200: {
            description: 'Server is healthy',
            content: { 'application/json': { schema: { type: 'object', properties: {
              status: { type: 'string', example: 'OK' },
              message: { type: 'string' },
              timestamp: { type: 'string', format: 'date-time' },
              environment: { type: 'string', example: 'development' },
              version: { type: 'string', example: '1.0.0' },
              database: { type: 'object', properties: { status: { type: 'string' }, connected: { type: 'boolean' } } },
              uptime: { type: 'string', example: '120s' },
            } } } },
          },
        },
      },
    },
    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register a new user',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['name', 'email', 'password'], properties: {
            name: { type: 'string', example: 'John Doe' },
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            password: { type: 'string', minLength: 6, example: 'secret123' },
          } } } },
        },
        responses: {
          201: { description: 'User registered successfully' },
          400: { description: 'Validation error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login and receive a JWT token',
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['email', 'password'], properties: {
            email: { type: 'string', format: 'email', example: 'john@example.com' },
            password: { type: 'string', example: 'secret123' },
          } } } },
        },
        responses: {
          200: { description: 'Login successful — returns JWT token' },
          401: { description: 'Invalid credentials', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } },
        },
      },
    },
    '/api/auth/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current authenticated user',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Current user data' },
          401: { description: 'Unauthorized' },
        },
      },
    },
    '/api/projects': {
      get: {
        tags: ['Projects'],
        summary: 'List all projects for the authenticated user',
        security: [{ BearerAuth: [] }],
        responses: { 200: { description: 'Array of projects' }, 401: { description: 'Unauthorized' } },
      },
      post: {
        tags: ['Projects'],
        summary: 'Create a new project',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: { 'application/json': { schema: { type: 'object', required: ['name'], properties: {
            name: { type: 'string', example: 'My Architecture Project' },
            description: { type: 'string', example: 'A scalable e-commerce platform' },
          } } } },
        },
        responses: { 201: { description: 'Project created' }, 400: { description: 'Validation error' } },
      },
    },
    '/api/projects/{projectId}': {
      get: {
        tags: ['Projects'],
        summary: 'Get a single project by ID',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Project data' }, 404: { description: 'Not found' } },
      },
      put: {
        tags: ['Projects'],
        summary: 'Update a project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
        responses: { 200: { description: 'Project updated' } },
      },
      delete: {
        tags: ['Projects'],
        summary: 'Delete a project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Deleted successfully' } },
      },
    },
    '/api/projects/{projectId}/requirements': {
      post: {
        tags: ['Requirements'],
        summary: 'Submit requirements for a project',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
        responses: { 200: { description: 'Requirements saved' } },
      },
    },
    '/api/projects/{projectId}/recommendations/generate': {
      post: {
        tags: ['Recommendations'],
        summary: 'Generate rule-based architecture recommendations',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Recommendations generated' } },
      },
    },
    '/api/projects/{projectId}/explain': {
      post: {
        tags: ['AI'],
        summary: 'AI explanation of the chosen architecture (Gemini)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'AI explanation text' } },
      },
    },
    '/api/projects/{projectId}/compare': {
      post: {
        tags: ['AI'],
        summary: 'Compare architecture options',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Comparison result' } },
      },
    },
    '/api/projects/{projectId}/design/hld': {
      post: {
        tags: ['Design'],
        summary: 'Generate High-Level Design (HLD)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'HLD document' } },
      },
    },
    '/api/projects/{projectId}/design/lld': {
      post: {
        tags: ['Design'],
        summary: 'Generate Low-Level Design (LLD)',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'LLD document' } },
      },
    },
    '/api/projects/{projectId}/diagrams': {
      post: {
        tags: ['Design'],
        summary: 'Generate architecture diagrams',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Diagram data' } },
      },
    },
    '/api/projects/{projectId}/report': {
      post: {
        tags: ['Report'],
        summary: 'Generate final architecture report',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Report generated' } },
      },
      put: {
        tags: ['Report'],
        summary: 'Save / update the architecture report',
        security: [{ BearerAuth: [] }],
        parameters: [{ name: 'projectId', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object' } } } },
        responses: { 200: { description: 'Report saved' } },
      },
    },
    '/api/technologies': {
      get: {
        tags: ['Technologies'],
        summary: 'Get the technology knowledge base',
        responses: { 200: { description: 'List of technologies' } },
      },
    },
  },
};

// ── Scalar API Docs (dev only) ────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'production') {
  // Serve the raw OpenAPI JSON spec
  app.get('/api/openapi.json', (req, res) => res.json(openApiSpec));

  // Serve the Scalar interactive UI
  app.use(
    '/api-docs',
    apiReference({
      spec: { url: '/api/openapi.json' },
      theme: 'purple',
      layout: 'modern',
    })
  );

  logger.info('Scalar API Docs available at http://localhost:5000/api-docs');
}

// ── Root Info Endpoint ────────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.json({
    name: 'AI-Powered Software Architecture Advisor API',
    version: '5.0.0',
    docs: process.env.NODE_ENV !== 'production' ? 'http://localhost:5000/api-docs' : 'N/A',
    status: 'Running',
  });
});

// ── Error Handling ────────────────────────────────────────────────────────────
app.use(notFoundHandler);
app.use(errorHandler);

// ── Start Server ──────────────────────────────────────────────────────────────
app.listen(PORT, async () => {
  logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  logger.info(`Security: helmet headers enabled, rate limiting active`);
  await connectDB();
});
