import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { livePayload, resolveDashboardContext, seedPayload } from "@/lib/dashboard-api";
import { demoTasks } from "@/lib/seed";
import { listDeadLetterItems } from "@/lib/task-service";

export async function GET(request: Request) {
  try {
    const context = await resolveDashboardContext(request);
    if (!context.workspace) {
      return NextResponse.json(seedPayload(context, {
        deadLetterItems: demoTasks.filter((task) => task.status === "DLQ"),
      }));
    }
    const deadLetterItems = await listDeadLetterItems({
      userId: context.workspace.userId,
      workspaceId: context.workspace.workspaceId,
    });
    return NextResponse.json(livePayload(context, { deadLetterItems }));
  } catch (error) {
    return apiError(error);
  }
}
