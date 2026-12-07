import { NextResponse } from "next/server";
import { checkDatabaseHealth } from "@/lib/db";
import { getEnv, isDatabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const env = getEnv();
  const database = await checkDatabaseHealth();
  return NextResponse.json({
    ok: !database.configured || database.reachable,
    databaseConfigured: isDatabaseConfigured(env),
    databaseReachable: database.reachable,
    database,
    databaseAppRole: env.DATABASE_APP_ROLE ?? null,
    authConfigured: Boolean(env.NEXT_PUBLIC_NEON_AUTH_URL && env.NEON_AUTH_JWKS_URL),
    authProvider: env.AUTH_PROVIDER,
    neonAuthUrl: env.NEXT_PUBLIC_NEON_AUTH_URL,
    neonDataApiUrl: env.NEXT_PUBLIC_NEON_DATA_API_URL,
    executionEnabled: env.EXECUTION_ENABLED,
    testMode: env.TEST_MODE,
  });
}
