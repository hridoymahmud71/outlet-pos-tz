import compression from 'compression';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors.config';
import { ENV_CONFIG } from './config/env.config';
import { API_PREFIX } from './constants/routes.constant';
import { specs, swaggerUi } from './config/swagger.config';
import { registerListeners } from './events/registerListeners';
import { errorHandler } from './middlewares/errorHandler.middleware';
import { apiRateLimiter, writeRateLimiter } from './middlewares/rateLimiter.middleware';
import { requestContext } from './middlewares/requestContext.middleware';
import { notFoundHandler } from './middlewares/notFound.middleware';
import routes from './routes';

registerListeners();

const app = express();

app.disable('x-powered-by');
// Rate limiting uses the client IP, so this must match the real number of proxies in front (TRUST_PROXY).
app.set('trust proxy', ENV_CONFIG.TRUST_PROXY);
app.use(requestContext);
app.use(helmet());

// API docs. Swagger UI needs inline scripts/styles, so its CSP is relaxed on these paths only.
app.get('/api-docs.json', (_req, res) => res.json(specs));
app.use(
  '/api-docs',
  (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:"
    );
    next();
  },
  swaggerUi.serve,
  swaggerUi.setup(specs, {
    customSiteTitle: 'OutletPOS API',
    customCss: '.swagger-ui .topbar { display: none }',
    swaggerOptions: { persistAuthorization: true },
  })
);

app.use(cors(corsOptions));
app.use(compression());
app.use(express.json({ limit: '1mb' }));

// Budgets per client IP: everything under /api, then a tighter one for requests that change data.
// Routes with their own, tighter limit (login, sales, reports) add it in their route file.
app.use(API_PREFIX, apiRateLimiter, writeRateLimiter);
app.use(routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
