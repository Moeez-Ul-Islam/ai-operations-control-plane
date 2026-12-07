import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value ? value : undefined))
  .refine((value) => !value || URL.canParse(value), "Must be a valid URL");

const booleanFlag = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((value) => {
      if (value === undefined || value === "") return defaultValue;
      if (value === "true") return true;
      if (value === "false") return false;
      throw new Error("Boolean env values must be true or false");
    });

export const DEFAULT_NEON_AUTH_URL =
  "https://ep-old-flower-be4wpspn.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth";
export const DEFAULT_NEON_DATA_API_URL =
  "https://ep-old-flower-be4wpspn.apirest.c-9.us-east-2.aws.neon.tech/neondb/rest/v1";
export const DEFAULT_NEON_AUTH_JWKS_URL = `${DEFAULT_NEON_AUTH_URL}/.well-known/jwks.json`;

const publicUrlWithDefault = (defaultValue: string) =>
  z.string().trim().optional().transform((value) => value || defaultValue).refine((value) => URL.canParse(value), "Must be a valid URL");

export const envSchema = z.object({
  DATABASE_URL: z.string().trim().optional().transform((v) => v || undefined),
  DATABASE_APP_ROLE: z.string().trim().regex(/^[a-z_][a-z0-9_]*$/).optional().transform((v) => v || undefined),
  AUTH_PROVIDER: z.string().trim().optional().transform((v) => v || "neon"),
  NEXT_PUBLIC_NEON_AUTH_URL: publicUrlWithDefault(DEFAULT_NEON_AUTH_URL),
  NEXT_PUBLIC_NEON_DATA_API_URL: publicUrlWithDefault(DEFAULT_NEON_DATA_API_URL),
  NEON_AUTH_JWKS_URL: publicUrlWithDefault(DEFAULT_NEON_AUTH_JWKS_URL),
  AUTH_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  APP_BASE_URL: optionalUrl,
  EXECUTION_ENABLED: booleanFlag(false),
  TEST_MODE: booleanFlag(true),
  TEST_ALLOWLIST: z
    .string()
    .optional()
    .transform((value) =>
      (value ?? "")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    ),
  N8N_START_WEBHOOK_URL: optionalUrl,
  N8N_APPROVAL_WEBHOOK_URL: optionalUrl,
  N8N_WEBHOOK_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export type AppEnv = z.infer<typeof envSchema>;

let cached: AppEnv | undefined;

export function getEnv(source: Record<string, string | undefined> = process.env): AppEnv {
  if (source === process.env && cached) return cached;
  const parsed = envSchema.parse(source);
  if (source === process.env) cached = parsed;
  return parsed;
}

export function isDatabaseConfigured(env: AppEnv = getEnv()): boolean {
  return Boolean(env.DATABASE_URL);
}

export function assertProductionEnv(env: AppEnv = getEnv()): void {
  const missing: string[] = [];
  if (!env.DATABASE_URL) missing.push("DATABASE_URL");
  if (!env.NEXT_PUBLIC_NEON_AUTH_URL) missing.push("NEXT_PUBLIC_NEON_AUTH_URL");
  if (!env.NEON_AUTH_JWKS_URL) missing.push("NEON_AUTH_JWKS_URL");
  if (missing.length) throw new Error(`Missing production env: ${missing.join(", ")}`);
  if (env.EXECUTION_ENABLED && !env.TEST_MODE && env.TEST_ALLOWLIST.length === 0) {
    throw new Error("Live execution requires an explicit TEST_ALLOWLIST for the controlled pilot");
  }
}
