import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { livePayload, resolveDashboardContext, seedPayload } from "@/lib/dashboard-api";
import { demoAudit, demoTasks } from "@/lib/seed";
import { getTaskDetail } from "@/lib/task-service";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await resolveDashboardContext(request);
    if (!context.workspace) {
      const task = demoTasks.find((item) => item.id === id) ?? null;
      if (!task) {
        return NextResponse.json(
          seedPayload(context, { error: "task_not_found", message: "Task not found in seed data. Sign in to load live workspace tasks.", task: null }),
          { status: 404 },
        );
      }
      return NextResponse.json(seedPayload(context, {
        task,
        steps: [],
        evidence: [],
        approvals: [],
        deadLetterItems: task.status === "DLQ" ? [task] : [],
        audit: demoAudit.filter((event) => event.taskId === id),
      }));
    }
    const detail = await getTaskDetail(
      { userId: context.workspace.userId, workspaceId: context.workspace.workspaceId },
      id,
    );
    if (!detail) {
      return NextResponse.json(
        { ...livePayload(context, {}), error: "task_not_found", message: "Task not found in this workspace.", task: null },
        { status: 404 },
      );
    }
    return NextResponse.json(livePayload(context, detail));
  } catch (error) {
    return apiError(error);
  }
}
