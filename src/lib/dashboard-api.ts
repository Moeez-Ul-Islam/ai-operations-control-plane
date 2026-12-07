import { optionalAuth } from "./auth";
import { isDatabaseConfigured } from "./env";
import { DEMO_NOTICE } from "./seed";
import { resolveWorkspace, type BootstrappedWorkspace } from "./workspace";

export interface DashboardApiContext {
  authenticated: boolean;
  databaseConfigured: boolean;
  workspace: BootstrappedWorkspace | null;
}

export async function resolveDashboardContext(request: Request): Promise<DashboardApiContext> {
  const claims = await optionalAuth(request);
  const databaseConfigured = isDatabaseConfigured();
  if (!claims || !databaseConfigured) {
    return { authenticated: Boolean(claims), databaseConfigured, workspace: null };
  }
  const url = new URL(request.url);
  const workspace = await resolveWorkspace(claims, url.searchParams.get("workspaceId") || undefined);
  return { authenticated: true, databaseConfigured, workspace };
}

export function seedPayload(context: DashboardApiContext, extra: Record<string, unknown>) {
  return {
    source: "local-seed-demo" as const,
    notice: DEMO_NOTICE,
    authenticated: context.authenticated,
    databaseConfigured: context.databaseConfigured,
    ...extra,
  };
}

export function livePayload(context: DashboardApiContext, extra: Record<string, unknown>) {
  return {
    source: "database" as const,
    authenticated: true,
    databaseConfigured: true,
    workspace: context.workspace,
    ...extra,
  };
}
