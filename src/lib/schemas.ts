import { z } from "zod";
import { TASK_STATES } from "./state-machine";

export const taskStatusSchema = z.enum(TASK_STATES);

export const createTaskSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  companyName: z.string().trim().min(1).max(200),
  contactName: z.string().trim().min(1).max(200),
  contactEmail: z.string().trim().email().max(320),
  offer: z.string().trim().min(1).max(2000),
  idempotencyKey: z.string().trim().min(8).max(200),
});

export const approvalDecisionSchema = z.object({
  workspaceId: z.string().uuid().optional(),
  taskId: z.string().uuid(),
  draftId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  draftHash: z.string().regex(/^[a-f0-9]{64}$/i),
  reason: z.string().trim().max(2000).optional(),
});

export const dlqRetrySchema = z.object({
  workspaceId: z.string().uuid().optional(),
  deadLetterItemId: z.string().uuid(),
  reason: z.string().trim().min(1).max(2000),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type ApprovalDecisionInput = z.infer<typeof approvalDecisionSchema>;
export type DlqRetryInput = z.infer<typeof dlqRetrySchema>;

export const bootstrapWorkspaceSchema = z.object({
  workspaceName: z.string().trim().min(1).max(120).optional(),
});
export type BootstrapWorkspaceInput = z.infer<typeof bootstrapWorkspaceSchema>;
