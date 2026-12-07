import { NextResponse } from "next/server";
import { apiError, requireDatabase } from "@/lib/api-errors";
import { requireAuth } from "@/lib/auth";
import { bootstrapWorkspaceSchema } from "@/lib/schemas";
import { bootstrapWorkspace } from "@/lib/workspace";

export async function POST(request: Request) {
  try {
    const parsed = bootstrapWorkspaceSchema.safeParse(await request.json().catch(() => ({})));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request", issues: parsed.error.issues }, { status: 400 });
    const dbError = requireDatabase();
    if (dbError) return dbError;
    const claims = await requireAuth(request);
    const workspace = await bootstrapWorkspace(claims, parsed.data.workspaceName);
    return NextResponse.json({ ok: true, ...workspace });
  } catch (error) {
    return apiError(error);
  }
}
