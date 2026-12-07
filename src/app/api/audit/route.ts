import { NextResponse } from "next/server";
import { apiError } from "@/lib/api-errors";
import { livePayload, resolveDashboardContext, seedPayload } from "@/lib/dashboard-api";
import { demoAudit } from "@/lib/seed";
import { listAuditEvents } from "@/lib/task-service";

export async function GET(request: Request) {
  try {
    const context = await resolveDashboardContext(request);
    if (!context.workspace) {
      return NextResponse.json(seedPayload(context, { audit: demoAudit }));
    }
    const audit = await listAuditEvents({
      userId: context.workspace.userId,
      workspaceId: context.workspace.workspaceId,
    });
    return NextResponse.json(livePayload(context, { audit }));
  } catch (error) {
    return apiError(error);
  }
}
