import dotenv from 'dotenv';
import * as yup from 'yup';

dotenv.config({ quiet: true });

/**
 * Environment is validated once at boot: a missing or malformed value stops the
 * process immediately instead of failing later at the first request.
 */
const envSchema = yup.object({
  NODE_ENV: yup
    .string()
    .oneOf(['development', 'test', 'production'])
    .default('development'),
  PORT: yup.number().integer().positive().default(4000),
  DB_HOST: yup.string().required(),
  DB_PORT: yup.number().integer().positive().default(5432),
  DB_NAME: yup.string().required(),
  DB_USER: yup.string().required(),
  DB_PASSWORD: yup.string().default(''),
  DB_SSL: yup.boolean().default(false),
  DB_POOL_MAX: yup.number().integer().positive().default(20),
  ALLOWED_ORIGINS: yup.string().default('http://localhost:5173'),
  /** How many reverse proxies sit in front of the API; decides which X-Forwarded-For entry is the client IP. */
  TRUST_PROXY: yup.number().integer().min(0).default(1),
  JWT_SECRET: yup
    .string()
    .required('JWT_SECRET is required')
    .min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: yup.string().default('12h'),
  /** IANA zone that decides which day a sale belongs to in reports, e.g. Asia/Dhaka. */
  BUSINESS_TZ: yup
    .string()
    .default('Asia/Dhaka')
    .test('valid-tz', 'BUSINESS_TZ must be a valid IANA time zone', (value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }),
});

const parseEnv = () => {
  try {
    return envSchema.validateSync(process.env, {
      abortEarly: false,
      stripUnknown: true,
    });
  } catch (error) {
    if (error instanceof yup.ValidationError) {
      console.error('Invalid environment configuration:');
      error.errors.forEach((message) => console.error(`  - ${message}`));
      process.exit(1);
    }
    throw error;
  }
};

const env = parseEnv();

export const ENV_CONFIG = Object.freeze({
  NODE_ENV: env.NODE_ENV,
  IS_PRODUCTION: env.NODE_ENV === 'production',
  PORT: env.PORT,
  DB: Object.freeze({
    HOST: env.DB_HOST,
    PORT: env.DB_PORT,
    NAME: env.DB_NAME,
    USER: env.DB_USER,
    PASSWORD: env.DB_PASSWORD,
    SSL: env.DB_SSL,
    POOL_MAX: env.DB_POOL_MAX,
  }),
  // Browsers send Origin without a trailing slash; normalise so
  // "https://app.example.com/" in the env still matches.
  ALLOWED_ORIGINS: env.ALLOWED_ORIGINS.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
  TRUST_PROXY: env.TRUST_PROXY,
  JWT_SECRET: env.JWT_SECRET,
  JWT_EXPIRES_IN: env.JWT_EXPIRES_IN,
  BUSINESS_TZ: env.BUSINESS_TZ,
});
