import { Pool, type PoolClient } from "pg";
import { getEnv, isDatabaseConfigured } from "./env";

let pool: Pool | undefined;

export function getPool(): Pool {
  const env = getEnv();
  if (!isDatabaseConfigured(env) || !env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not configured");
  }
  pool ??= new Pool({ connectionString: env.DATABASE_URL, max: 10 });
  return pool;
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
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}


export async function withServiceTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
