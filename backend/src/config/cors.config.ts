import { CorsOptions } from 'cors';
import { ENV_CONFIG } from './env.config';

/**
 * Only origins listed in ALLOWED_ORIGINS get CORS headers; any other browser
 * origin is refused by the browser. Auth uses a bearer token (no cookies), so
 * credentials stay off.
 */
export const corsOptions: CorsOptions = {
  origin: ENV_CONFIG.ALLOWED_ORIGINS,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key', 'X-Request-Id'],
  // Lets the browser app read these, to quote a request id in a bug report and to know when to retry.
  exposedHeaders: ['X-Request-Id', 'Retry-After', 'RateLimit-Limit', 'RateLimit-Remaining', 'RateLimit-Reset'],
  credentials: false,
  maxAge: 600, // browsers may cache preflight results for 10 minutes
};
