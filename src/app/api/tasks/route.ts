import { NextResponse } from "next/server";
import { apiError, requireDatabase } from "@/lib/api-errors";
import { requireAuth } from "@/lib/auth";
import { logger } from "@/lib/logger";
import { checkUntrustedText } from "@/lib/policy";
import { createTaskSchema } from "@/lib/schemas";
import { demoTasks } from "@/lib/seed";
import { livePayload, resolveDashboardContext, seedPayload } from "@/lib/dashboard-api";
import { createTask, listTasks } from "@/lib/task-service";
import { resolveWorkspace } from "@/lib/workspace";

export async function GET(request: Request) {
  try {
    const context = await resolveDashboardContext(request);
    if (!context.workspace) {
      return NextResponse.json(seedPayload(context, { tasks: demoTasks }));
    }
    const tasks = await listTasks({ userId: context.workspace.userId, workspaceId: context.workspace.workspaceId });
    return NextResponse.json(livePayload(context, { tasks }));
  } catch (error) {
    return apiError(error);
  }
}

export async function POST(request: Request) {
  try {
    const parsed = createTaskSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400 });
    const policy = checkUntrustedText(`${parsed.data.companyName}\n${parsed.data.offer}`);
    if (!policy.allowed) {
      logger.warn("task_intake_policy_blocked", { workspaceId: parsed.data.workspaceId, reasons: policy.reasons });
      return NextResponse.json({ error: "policy_blocked", reasons: policy.reasons }, { status: 422 });
    }
    const dbError = requireDatabase();
    if (dbError) return dbError;
    const claims = await requireAuth(request);
    const workspace = await resolveWorkspace(claims, parsed.data.workspaceId);
    const result = await createTask({ userId: workspace.userId, workspaceId: workspace.workspaceId }, parsed.data);
    return NextResponse.json({ ok: true, workspace, ...result }, { status: result.duplicate ? 200 : 201 });
  } catch (error) {
    return apiError(error);
  }
}
