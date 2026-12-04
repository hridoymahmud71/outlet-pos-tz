import path from 'path';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { API_V1_BASE } from '../constants/routes.constant';

/**
 * Module docs live next to their code: src/modules/<module>/<module>.swagger.yaml.
 * Paths resolve from this file so they work from src/ (tsx) and dist/ (the build
 * copies the YAML files, see scripts/copy-swagger.js).
 */
const MODULES_DIR = path.resolve(__dirname, '..', 'modules');

const errorBody = (status: number, message: string, withErrors = false) => ({
  type: 'object',
  properties: {
    status: { type: 'integer', example: status },
    message: { type: 'string', example: message },
    ...(withErrors
      ? {
          errors: {
            type: 'array',
            items: { type: 'string' },
            example: ['email is required'],
          },
        }
      : {}),
  },
});

const errorResponse = (
  description: string,
  status: number,
  message: string,
  withErrors = false
) => ({
  description,
  content: {
    'application/json': { schema: errorBody(status, message, withErrors) },
  },
});

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'OutletPOS API',
      version: '1.0.0',
      description:
        'Multi-outlet point-of-sale API (clothing retail). All responses use the envelope ' +
        '`{ status, message, data?, meta? }`; errors use `{ status, message, errors? }`. ' +
        'JSON keys are snake_case; URLs use slugs (outlet, product, role, username).',
    },
    servers: [{ url: API_V1_BASE, description: 'API v1' }],
    tags: [
      { name: 'Health', description: 'Liveness and database check' },
      { name: 'Auth', description: 'Login, logout and current user' },
      { name: 'Products', description: 'Master product catalog (HQ)' },
      { name: 'Outlet catalog', description: 'Assign products to outlets and read what an outlet can sell' },
      { name: 'Inventory', description: 'Outlet stock levels and adjustments' },
      { name: 'Sales', description: 'Checkout, receipts and voids' },
      { name: 'Audit', description: 'Append-only history of changes' },
      { name: 'Reports', description: 'Revenue and best sellers' },
      { name: 'Users', description: 'HQ users and outlet staff' },
      { name: 'Roles', description: 'Permissions and roles (HQ and per outlet)' },
      { name: 'Outlets', description: 'Outlets, their status and managers' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'Token from POST /api/v1/auth/login. Use the Authorize button.',
        },
      },
      parameters: {
        IdempotencyKey: {
          name: 'Idempotency-Key',
          in: 'header',
          required: true,
          description:
            'UUID chosen by the client; retrying with the same key never double-charges.',
          schema: { type: 'string', format: 'uuid' },
        },
        OutletSlug: {
          name: 'outletSlug',
          in: 'path',
          required: true,
          schema: { type: 'string', example: 'gulshan' },
        },
        Page: {
          name: 'page',
          in: 'query',
          schema: { type: 'integer', minimum: 1, default: 1 },
        },
        Limit: {
          name: 'limit',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
        },
      },
      schemas: {
        PaginationMeta: {
          type: 'object',
          properties: {
            currentPage: { type: 'integer', example: 1 },
            totalPages: { type: 'integer', example: 3 },
            totalItems: { type: 'integer', example: 52 },
          },
        },
        Error: errorBody(400, 'Bad request'),
        ValidationError: errorBody(400, 'Validation error', true),
      },
      responses: {
        ValidationError: errorResponse(
          'Request failed validation',
          400,
          'Validation error',
          true
        ),
        Unauthorized: errorResponse(
          'Missing or invalid token',
          401,
          'Authorization token required'
        ),
        Forbidden: errorResponse(
          'Missing permission or wrong outlet',
          403,
          'Insufficient permissions'
        ),
        NotFound: errorResponse('Resource does not exist', 404, 'Not found'),
        TooManyRequests: errorResponse(
          'Rate limit reached (per client IP). Retry after the time in the Retry-After header',
          429,
          'Too many requests. Slow down and try again in a moment.'
        ),
        Conflict: errorResponse(
          'State conflict (duplicate, insufficient stock, bad transition)',
          409,
          'Conflict'
        ),
      },
    },
  },
  // glob patterns need forward slashes, even on Windows
  apis: [`${MODULES_DIR.split(path.sep).join('/')}/**/*.swagger.yaml`],
};

export const specs = swaggerJsdoc(options);
export { swaggerUi };
