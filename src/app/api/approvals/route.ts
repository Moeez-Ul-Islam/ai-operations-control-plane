import { NextResponse } from "next/server";
import { apiError, requireDatabase } from "@/lib/api-errors";
import { requireAuth } from "@/lib/auth";
import { approvalDecisionSchema } from "@/lib/schemas";
import { decideApproval, listApprovalInbox } from "@/lib/task-service";
import { livePayload, resolveDashboardContext, seedPayload } from "@/lib/dashboard-api";
import { demoTasks } from "@/lib/seed";
import { resolveWorkspace } from "@/lib/workspace";

export async function POST(request: Request) {
  try {
    const parsed = approvalDecisionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400 });
    const dbError = requireDatabase();
    if (dbError) return dbError;
    const claims = await requireAuth(request);
    const workspace = await resolveWorkspace(claims, parsed.data.workspaceId);
    const result = await decideApproval({ userId: workspace.userId, workspaceId: workspace.workspaceId }, parsed.data);
    return NextResponse.json({ ok: true, workspace, ...result });
  } catch (error) {
    return apiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const context = await resolveDashboardContext(request);
    if (!context.workspace) {
      return NextResponse.json(seedPayload(context, {
        approvals: demoTasks.filter((task) => task.status === "AWAITING_APPROVAL"),
      }));
    }
    const approvals = await listApprovalInbox({
      userId: context.workspace.userId,
      workspaceId: context.workspace.workspaceId,
    });
    return NextResponse.json(livePayload(context, { approvals }));
  } catch (error) {
    return apiError(error);
  }
}
