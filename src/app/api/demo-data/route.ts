import { NextResponse } from "next/server";
import { apiError, requireDatabase } from "@/lib/api-errors";
import { requireAuth } from "@/lib/auth";
import { seedDemoData } from "@/lib/demo-data";
import { resolveWorkspace } from "@/lib/workspace";

/**
 * Seeds clearly synthetic demo records into the authenticated user's own
 * workspace. Signed-out requests are rejected by requireAuth, seeding is
 * idempotent, and no real email or execution is triggered.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as { workspaceId?: unknown } | null;
    const workspaceId = typeof body?.workspaceId === "string" && body.workspaceId.trim()
      ? body.workspaceId.trim()
      : undefined;
    const dbError = requireDatabase();
    if (dbError) return dbError;
    const claims = await requireAuth(request);
    const workspace = await resolveWorkspace(claims, workspaceId);
    if (!["owner", "admin", "operator"].includes(workspace.role)) {
      return NextResponse.json(
        { error: "demo_data_forbidden", message: "Your workspace role cannot add demo data." },
        { status: 403 },
      );
    }
    const result = await seedDemoData({ userId: workspace.userId, workspaceId: workspace.workspaceId });
    return NextResponse.json(
      { ok: true, source: "database", workspace, ...result },
      { status: result.created > 0 ? 201 : 200 },
    );
  } catch (error) {
    return apiError(error);
  }
}
