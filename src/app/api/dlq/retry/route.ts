import { NextResponse } from "next/server";
import { apiError, requireDatabase } from "@/lib/api-errors";
import { requireAuth } from "@/lib/auth";
import { dlqRetrySchema } from "@/lib/schemas";
import { retryDeadLetter } from "@/lib/task-service";
import { resolveWorkspace } from "@/lib/workspace";

export async function POST(request: Request) {
  try {
    const parsed = dlqRetrySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400 });
    const dbError = requireDatabase();
    if (dbError) return dbError;
    const claims = await requireAuth(request);
    const workspace = await resolveWorkspace(claims, parsed.data.workspaceId);
    const result = await retryDeadLetter({ userId: workspace.userId, workspaceId: workspace.workspaceId }, parsed.data);
    return NextResponse.json({ ok: true, workspace, ...result });
  } catch (error) {
    return apiError(error);
  }
}
