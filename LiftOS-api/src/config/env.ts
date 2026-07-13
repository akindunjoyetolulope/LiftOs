import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().default(30),
  CORS_ORIGIN: z.string().default('*'),
  POLAR_WEBHOOK_SECRET: z.string().default('polar-webhook-secret'),
  APPLE_WEBHOOK_SECRET: z.string().default('apple-webhook-secret'),
  GOOGLE_WEBHOOK_SECRET: z.string().default('google-webhook-secret'),
  REVENUECAT_WEBHOOK_SECRET: z.string().default('revenuecat-webhook-secret'),
});

export const env = envSchema.parse(process.env);
