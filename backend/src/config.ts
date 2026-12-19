import "dotenv/config";
import { z } from "zod";
const schema = z.object({
  DATASTORE: z.enum(['postgresql', 'dynamodb']).default('postgresql'),
  DATABASE_URL: z.string().startsWith("postgresql://").optional(),
  JWT_SECRET: z.string().min(32),
  ADMIN_ORIGIN: z.url(),
  CAPTAIN_DELIVERY_ENVIRONMENT: z.enum(["test", "live"]).default("live"),
  MOBILE_ORIGIN: z.url().optional(),
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4100),
  DEMO_MODE: z.enum(["true", "false"]).default("false"),
});
export const config = schema.parse(process.env);
if (config.DATASTORE === 'postgresql' && !config.DATABASE_URL) throw new Error('DATABASE_URL is required for PostgreSQL');
if (config.DATASTORE === 'dynamodb' && ['AWS_SPLASH_STORAGE_ENABLED', 'AWS_DELIVERY_SETTINGS_ENABLED', 'AWS_BRIDGE_NONCE_ENABLED'].some(name => process.env[name] === 'true'))
  throw new Error('Full DynamoDB datastore requires legacy partial migration flags to be false');
if (
  config.NODE_ENV === "production" &&
  !config.ADMIN_ORIGIN.startsWith("https://")
)
  throw new Error("Production admin origin must use HTTPS");
if (config.JWT_SECRET.startsWith("replace-"))
  throw new Error("Configure a random JWT_SECRET");
