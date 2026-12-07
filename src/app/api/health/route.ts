import { NextResponse } from "next/server";
import { getEnv, isDatabaseConfigured } from "@/lib/env";

export function GET() {
  const env = getEnv();
  return NextResponse.json({
    ok: true,
    databaseConfigured: isDatabaseConfigured(env),
    databaseAppRole: env.DATABASE_APP_ROLE ?? null,
    authConfigured: Boolean(env.NEXT_PUBLIC_NEON_AUTH_URL && env.NEON_AUTH_JWKS_URL),
    authProvider: env.AUTH_PROVIDER,
    neonAuthUrl: env.NEXT_PUBLIC_NEON_AUTH_URL,
    neonDataApiUrl: env.NEXT_PUBLIC_NEON_DATA_API_URL,
    executionEnabled: env.EXECUTION_ENABLED,
    testMode: env.TEST_MODE,
  });
}
