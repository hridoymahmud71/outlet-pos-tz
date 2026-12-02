import rateLimit from 'express-rate-limit';
import { ENV_CONFIG } from '../config/env.config';

/** Slows password guessing. Per IP; skipped under test so suites can log in freely. */
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => ENV_CONFIG.NODE_ENV === 'test',
  message: {
    status: 429,
    message: 'Too many login attempts. Try again in a few minutes.',
  },
});
