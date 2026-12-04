import { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { ENV_CONFIG } from '../config/env.config';

interface LimiterOptions {
  windowMs: number;
  limit: number;
  message: string;
  /** Extra requests to leave alone (the health check, safe reads for a write limiter). */
  skip?: (req: Request) => boolean;
  /** Only for tests of the limiter itself: every other test runs without limits. */
  enforceInTest?: boolean;
}

/**
 * One place to build a limiter, so every 429 has the same envelope and headers.
 * Counted per client IP (see TRUST_PROXY for how the IP is found). Under test the real limiters are off so the
 * suites can log in and call the API freely; the limiter tests build their own with a tiny limit.
 */
export const createLimiter = ({ windowMs, limit, message, skip, enforceInTest }: LimiterOptions) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => (ENV_CONFIG.NODE_ENV === 'test' && !enforceInTest) || (skip?.(req) ?? false),
    message: { status: 429, message },
  });

const MINUTE = 60 * 1000;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
export const skipHealthCheck = (req: Request) => req.path.endsWith('/health');
export const skipSafeMethods = (req: Request) => SAFE_METHODS.has(req.method);

/** Slows password guessing. */
export const loginRateLimiter = createLimiter({
  windowMs: 15 * MINUTE,
  limit: 20,
  message: 'Too many login attempts. Try again in a few minutes.',
});

/** Everything under /api: generous, it only stops a runaway client or a crude flood. The health check is left out. */
export const apiRateLimiter = createLimiter({
  windowMs: MINUTE,
  limit: 300,
  message: 'Too many requests. Slow down and try again in a moment.',
  skip: skipHealthCheck,
});

/** Anything that changes data counts against a tighter budget than reading. */
export const writeRateLimiter = createLimiter({
  windowMs: MINUTE,
  limit: 120,
  message: 'Too many changes in a short time. Try again in a moment.',
  skip: skipSafeMethods,
});

/**
 * A busy outlet rings up many sales, and every till in a shop can share one public IP, so the budget is high:
 * it is there to stop a script, not a queue of customers.
 */
export const salesRateLimiter = createLimiter({
  windowMs: MINUTE,
  limit: 60,
  message: 'Too many sales in a short time. Try again in a moment.',
});

/** Reports are the expensive queries: few per minute is plenty for a person reading dashboards. */
export const reportsRateLimiter = createLimiter({
  windowMs: MINUTE,
  limit: 30,
  message: 'Too many report requests. Try again in a moment.',
});
