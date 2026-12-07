import { Pool, type PoolClient } from "pg";
import { getEnv, isDatabaseConfigured } from "./env";

let pool: Pool | undefined;

/**
 * Normalize common DATABASE_URL paste/configuration issues without exposing it.
 * Neon pooled endpoints use PgBouncer, which does not support SCRAM channel
 * binding, so channel_binding must be removed for `-pooler` hosts. Neon also
 * requires TLS even if sslmode was omitted while copying the string.
 */
export function normalizeDatabaseUrl(value: string): string {
  let normalized = value.trim();
  if (
    normalized.length >= 2 &&
    ((normalized.startsWith('"') && normalized.endsWith('"')) ||
      (normalized.startsWith("'") && normalized.endsWith("'")))
  ) {
    normalized = normalized.slice(1, -1).trim();
  }

  try {
    const url = new URL(normalized);
    const hostname = url.hostname.toLowerCase();
    if (hostname.endsWith(".neon.tech")) {
      const sslMode = url.searchParams.get("sslmode")?.toLowerCase();
      if (!sslMode || sslMode === "disable" || sslMode === "prefer" || sslMode === "allow") {
        url.searchParams.set("sslmode", "verify-full");
      }
      if (hostname.split(".")[0]?.endsWith("-pooler")) {
        url.searchParams.delete("channel_binding");
      }
    }
    return url.toString();
  } catch {
    return normalized;
  }
}

/** Return only a bounded driver/PostgreSQL code, never an error message. */
export function safeDatabaseErrorCode(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code;
  if (typeof code !== "string") return null;
  if (/^[0-9A-Z]{5}$/.test(code)) return code;
  if (/^(ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN|CERT_HAS_EXPIRED|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN|UNABLE_TO_VERIFY_LEAF_SIGNATURE)$/.test(code)) {
    return code;
  }
  return null;
}

export function getPool(): Pool {
  const env = getEnv();
  if (!isDatabaseConfigured(env) || !env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  if (!pool) {
    pool = new Pool({
      connectionString: normalizeDatabaseUrl(env.DATABASE_URL),
      max: 10,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 10_000,
    });
    pool.on("error", (error) => {
      console.error(JSON.stringify({ level: "error", message: "database_pool_error", errorCode: safeDatabaseErrorCode(error) }));
    });
  }
  return pool;
}

export interface DatabaseHealth {
  configured: boolean;
  reachable: boolean;
  database: string | null;
  schema: string | null;
  sessionUser: string | null;
  currentUser: string | null;
  bypassRls: boolean | null;
  appRoleExists: boolean | null;
  endpointMatchesAuth: boolean | null;
  tables: {
    users: boolean;
    workspaces: boolean;
    workspaceMembers: boolean;
    auditEvents: boolean;
  } | null;
  errorCode: string | null;
}

function endpointMatchesAuth(databaseUrl: string, authUrl: string): boolean | null {
  try {
    const databaseEndpoint = new URL(normalizeDatabaseUrl(databaseUrl)).hostname.split(".")[0]?.replace(/-pooler$/, "");
    const authEndpoint = new URL(authUrl).hostname.split(".")[0];
    if (!databaseEndpoint || !authEndpoint) return null;
    return databaseEndpoint === authEndpoint;
  } catch {
    return null;
  }
}

export async function checkDatabaseHealth(): Promise<DatabaseHealth> {
  const env = getEnv();
  if (!env.DATABASE_URL) {
    return {
      configured: false,
      reachable: false,
      database: null,
      schema: null,
      sessionUser: null,
      currentUser: null,
      bypassRls: null,
      appRoleExists: null,
      endpointMatchesAuth: null,
      tables: null,
      errorCode: null,
    };
  }

  const matchesAuth = endpointMatchesAuth(env.DATABASE_URL, env.NEXT_PUBLIC_NEON_AUTH_URL);
  try {
    const result = await getPool().query<{
      database: string;
      schema: string;
      session_user: string;
      current_user: string;
      bypass_rls: boolean;
      app_role_exists: boolean;
      users_table: boolean;
      workspaces_table: boolean;
      workspace_members_table: boolean;
      audit_events_table: boolean;
    }>(`
      SELECT
        current_database() AS database,
        current_schema() AS schema,
        session_user,
        current_user,
        COALESCE((SELECT rolbypassrls FROM pg_roles WHERE rolname = current_user), false) AS bypass_rls,
        EXISTS (SELECT 1 FROM pg_roles WHERE rolname = $1) AS app_role_exists,
        to_regclass('public.users') IS NOT NULL AS users_table,
        to_regclass('public.workspaces') IS NOT NULL AS workspaces_table,
        to_regclass('public.workspace_members') IS NOT NULL AS workspace_members_table,
        to_regclass('public.audit_events') IS NOT NULL AS audit_events_table
    `, [env.DATABASE_APP_ROLE ?? "ai_ops_app"]);
    const row = result.rows[0];
    return {
      configured: true,
      reachable: true,
      database: row.database,
      schema: row.schema,
      sessionUser: row.session_user,
      currentUser: row.current_user,
      bypassRls: row.bypass_rls,
      appRoleExists: row.app_role_exists,
      endpointMatchesAuth: matchesAuth,
      tables: {
        users: row.users_table,
        workspaces: row.workspaces_table,
        workspaceMembers: row.workspace_members_table,
        auditEvents: row.audit_events_table,
      },
      errorCode: null,
    };
  } catch (error) {
    return {
      configured: true,
      reachable: false,
      database: null,
      schema: null,
      sessionUser: null,
      currentUser: null,
      bypassRls: null,
      appRoleExists: null,
      endpointMatchesAuth: matchesAuth,
      tables: null,
      errorCode: safeDatabaseErrorCode(error),
    };
  }
}

export interface WorkspaceContext {
  userId: string;
  workspaceId: string;
}

/**
 * Runs work in one transaction with RLS session settings set locally.
 * The application database role must not bypass RLS for user-facing queries.
 */
export async function withWorkspaceContext<T>(
  context: WorkspaceContext,
  work: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const appRole = getEnv().DATABASE_APP_ROLE;
    if (appRole) await client.query(`SET LOCAL ROLE ${appRole}`);
    await client.query("SELECT set_config('app.current_user_id', $1, true)", [context.userId]);
    await client.query("SELECT set_config('app.current_workspace_id', $1, true)", [
      context.workspaceId,
    ]);
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function withServiceTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    // Bootstrap intentionally runs as the DATABASE_URL session user. That user
    // must be the Neon owner/BYPASSRLS role because first-user creation cannot
    // satisfy tenant RLS policies before the public.users row exists. Do not
    // RESET ROLE here: Neon pooled connections use transaction pooling.
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
