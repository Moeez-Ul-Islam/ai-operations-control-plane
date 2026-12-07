import { createHash } from "node:crypto";
import type { AuthClaims } from "./auth";
import { withServiceTransaction } from "./db";

export function slugifyWorkspaceName(value: string): string {
  const slug = value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return slug || "workspace";
}

export function bootstrapWorkspaceSlug(claims: Pick<AuthClaims, "externalAuthId" | "email" | "displayName">, workspaceName?: string): string {
  const base = slugifyWorkspaceName(workspaceName || claims.displayName || claims.email.split("@")[0] || "workspace");
  const suffix = createHash("sha256").update(claims.externalAuthId).digest("hex").slice(0, 8);
  return `${base}-${suffix}`;
}

export interface BootstrappedWorkspace {
  userId: string;
  workspaceId: string;
  workspaceName: string;
  workspaceSlug: string;
  role: string;
  created: boolean;
}

export async function bootstrapWorkspace(claims: AuthClaims, workspaceName?: string): Promise<BootstrappedWorkspace> {
  return withServiceTransaction(async (client) => {
    const user = await client.query<{ id: string }>(
      `INSERT INTO public.users (external_auth_id, email, display_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (external_auth_id) DO UPDATE
         SET email = EXCLUDED.email,
             display_name = COALESCE(EXCLUDED.display_name, public.users.display_name),
             updated_at = now()
       RETURNING id`,
      [claims.externalAuthId, claims.email, claims.displayName ?? null],
    );
    const userId = user.rows[0].id;

    const existing = await client.query<{ workspace_id: string; name: string; slug: string; role: string }>(
      `SELECT wm.workspace_id, w.name, w.slug, wm.role
       FROM public.workspace_members wm
       JOIN public.workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = $1
       ORDER BY CASE wm.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'operator' THEN 2 ELSE 3 END, wm.created_at ASC
       LIMIT 1`,
      [userId],
    );
    if (existing.rows[0]) {
      const row = existing.rows[0];
      return { userId, workspaceId: row.workspace_id, workspaceName: row.name, workspaceSlug: row.slug, role: row.role, created: false };
    }

    const name = (workspaceName?.trim() || claims.displayName || claims.email.split("@")[0] || "My Workspace").slice(0, 120);
    const slug = bootstrapWorkspaceSlug(claims, name);
    const workspace = await client.query<{ id: string; name: string; slug: string; created: boolean }>(
      `INSERT INTO public.workspaces (name, slug, created_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (slug) DO UPDATE SET slug = EXCLUDED.slug
       RETURNING id, name, slug, (xmax = 0) AS created`,
      [name, slug, userId],
    );
    const row = workspace.rows[0];
    await client.query(
      `INSERT INTO public.workspace_members (workspace_id, user_id, role)
       VALUES ($1, $2, 'owner')
       ON CONFLICT (workspace_id, user_id) DO UPDATE SET role = 'owner', updated_at = now()`,
      [row.id, userId],
    );
    if (row.created) {
      await client.query(
        `INSERT INTO public.audit_events (workspace_id, actor_user_id, event_type, details)
         VALUES ($1, $2, 'workspace_bootstrapped', $3::jsonb)`,
        [row.id, userId, JSON.stringify({ source: "neon_auth", externalAuthId: claims.externalAuthId })],
      );
    }
    return { userId, workspaceId: row.id, workspaceName: row.name, workspaceSlug: row.slug, role: "owner", created: row.created };
  });
}

export async function resolveWorkspace(claims: AuthClaims, requestedWorkspaceId?: string): Promise<BootstrappedWorkspace> {
  const bootstrapped = await bootstrapWorkspace(claims);
  if (!requestedWorkspaceId || requestedWorkspaceId === bootstrapped.workspaceId) return bootstrapped;
  return withServiceTransaction(async (client) => {
    const result = await client.query<{ workspace_id: string; name: string; slug: string; role: string }>(
      `SELECT wm.workspace_id, w.name, w.slug, wm.role
       FROM public.workspace_members wm
       JOIN public.workspaces w ON w.id = wm.workspace_id
       WHERE wm.user_id = $1 AND wm.workspace_id = $2`,
      [bootstrapped.userId, requestedWorkspaceId],
    );
    if (!result.rows[0]) {
      const error = new Error("Workspace not found for authenticated user") as Error & { status?: number; code?: string };
      error.status = 403;
      error.code = "workspace_forbidden";
      throw error;
    }
    const row = result.rows[0];
    return { userId: bootstrapped.userId, workspaceId: row.workspace_id, workspaceName: row.name, workspaceSlug: row.slug, role: row.role, created: false };
  });
}
