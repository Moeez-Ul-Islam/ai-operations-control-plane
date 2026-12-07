import { verifyDraftHash } from "./approval";
import { withWorkspaceContext, type WorkspaceContext } from "./db";
import { isSuppressed, normalizeEmail, type SuppressionEntry } from "./policy";
import type { ApprovalDecisionInput, CreateTaskInput, DlqRetryInput } from "./schemas";
import { transition, type TaskState } from "./state-machine";

function httpError(status: number, code: string, message: string) {
  const error = new Error(message) as Error & { status: number; code: string };
  error.status = status;
  error.code = code;
  return error;
}

export interface TaskRecord {
  id: string;
  workspaceId: string;
  leadId: string | null;
  status: TaskState;
  priority: string;
  offer: string;
  companyName: string | null;
  contactName: string | null;
  contactEmail: string | null;
  createdAt: string;
  updatedAt: string;
}

const taskSelect = `
  SELECT t.id, t.workspace_id AS "workspaceId", t.lead_id AS "leadId", t.status,
         t.priority, t.offer, l.company_name AS "companyName",
         l.contact_name AS "contactName", l.contact_email AS "contactEmail",
         t.created_at AS "createdAt", t.updated_at AS "updatedAt"
  FROM public.tasks t
  LEFT JOIN public.leads l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
`;

export async function listTasks(context: WorkspaceContext, limit = 100): Promise<TaskRecord[]> {
  return withWorkspaceContext(context, async (client) => {
    const result = await client.query<TaskRecord>(`${taskSelect} WHERE t.workspace_id = $1 ORDER BY t.created_at DESC LIMIT $2`, [context.workspaceId, Math.min(Math.max(limit, 1), 200)]);
    return result.rows;
  });
}

export async function createTask(context: WorkspaceContext, input: CreateTaskInput) {
  return withWorkspaceContext(context, async (client) => {
    const existing = await client.query<TaskRecord>(`${taskSelect} WHERE t.workspace_id = $1 AND t.idempotency_key = $2 LIMIT 1`, [context.workspaceId, input.idempotencyKey]);
    if (existing.rows[0]) return { task: existing.rows[0], duplicate: true };

    const suppression = await client.query<{ entry_type: "email" | "domain"; value: string; active: boolean }>(
      `SELECT entry_type, value, active FROM public.suppression_list WHERE workspace_id = $1 AND active = true`,
      [context.workspaceId],
    );
    const entries: SuppressionEntry[] = suppression.rows.map((row) => ({ type: row.entry_type, value: row.value, active: row.active }));
    if (isSuppressed(input.contactEmail, entries)) throw httpError(422, "suppressed_recipient", "Recipient is suppressed for this workspace");

    const email = normalizeEmail(input.contactEmail);
    let lead = await client.query<{ id: string }>(
      `SELECT id FROM public.leads WHERE workspace_id = $1 AND contact_email = $2 ORDER BY created_at ASC LIMIT 1`,
      [context.workspaceId, email],
    );
    if (!lead.rows[0]) {
      lead = await client.query<{ id: string }>(
        `INSERT INTO public.leads (workspace_id, company_name, contact_name, contact_email, status)
         VALUES ($1, $2, $3, $4, 'qualified') RETURNING id`,
        [context.workspaceId, input.companyName, input.contactName, email],
      );
    }

    const status = transition("RECEIVED", "validation_passed").next;
    const inserted = await client.query<{ id: string }>(
      `INSERT INTO public.tasks (workspace_id, lead_id, status, offer, idempotency_key, created_by)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (workspace_id, idempotency_key) DO NOTHING
       RETURNING id`,
      [context.workspaceId, lead.rows[0].id, status, input.offer, input.idempotencyKey, context.userId],
    );
    const duplicate = !inserted.rows[0];
    const taskResult = await client.query<TaskRecord>(`${taskSelect} WHERE t.workspace_id = $1 AND t.idempotency_key = $2 LIMIT 1`, [context.workspaceId, input.idempotencyKey]);
    const task = taskResult.rows[0];
    if (!duplicate) {
      await client.query(
        `INSERT INTO public.jobs (workspace_id, task_id, job_type, payload)
         VALUES ($1, $2, 'task_start', $3::jsonb)`,
        [context.workspaceId, task.id, JSON.stringify({ idempotencyKey: input.idempotencyKey })],
      );
      await client.query(
        `INSERT INTO public.audit_events (workspace_id, task_id, actor_user_id, event_type, details)
         VALUES ($1, $2, $3, 'task_created', $4::jsonb)`,
        [context.workspaceId, task.id, context.userId, JSON.stringify({ status, idempotencyKey: input.idempotencyKey })],
      );
    }
    return { task, duplicate };
  });
}

export async function decideApproval(context: WorkspaceContext, input: ApprovalDecisionInput) {
  return withWorkspaceContext(context, async (client) => {
    const existing = await client.query(
      `SELECT id, decision, approved_hash AS "approvedHash", expires_at AS "expiresAt"
       FROM public.approvals
       WHERE workspace_id = $1 AND task_id = $2 AND draft_id = $3 AND decision = $4 AND approved_hash = $5
       ORDER BY decided_at DESC LIMIT 1`,
      [context.workspaceId, input.taskId, input.draftId, input.decision, input.draftHash.toLowerCase()],
    );
    if (existing.rows[0]) return { approval: existing.rows[0], duplicate: true };

    const found = await client.query<{
      status: TaskState; replan_count: number; recipient: string; subject: string; body: string; draft_hash: string;
    }>(
      `SELECT t.status, t.replan_count, d.recipient, d.subject, d.body, d.draft_hash
       FROM public.tasks t
       JOIN public.drafts d ON d.task_id = t.id AND d.workspace_id = t.workspace_id
       WHERE t.workspace_id = $1 AND t.id = $2 AND d.id = $3
       FOR UPDATE OF t`,
      [context.workspaceId, input.taskId, input.draftId],
    );
    const row = found.rows[0];
    if (!row) throw httpError(404, "draft_not_found", "Task or draft not found in this workspace");
    if (row.status !== "AWAITING_APPROVAL") throw httpError(409, "task_not_awaiting_approval", `Task is ${row.status}, not AWAITING_APPROVAL`);
    const hashOk = verifyDraftHash({ taskId: input.taskId, recipient: row.recipient, subject: row.subject, body: row.body }, input.draftHash)
      && row.draft_hash.toLowerCase() === input.draftHash.toLowerCase();
    if (!hashOk) throw httpError(422, "draft_hash_mismatch", "Approved hash does not match the exact draft");

    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const approval = await client.query(
      `INSERT INTO public.approvals (workspace_id, task_id, draft_id, decision, approved_hash, decided_by, reason, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING id, decision, approved_hash AS "approvedHash", expires_at AS "expiresAt"`,
      [context.workspaceId, input.taskId, input.draftId, input.decision, input.draftHash.toLowerCase(), context.userId, input.reason ?? null, expiresAt],
    );

    const next = input.decision === "approved"
      ? transition(row.status, "approved").next
      : transition(row.status, "rejected", row.replan_count >= 3 ? "CLOSED" : "PLANNING").next;
    await client.query(
      `UPDATE public.tasks SET status = $1, replan_count = replan_count + $2, version = version + 1, updated_at = now()
       WHERE workspace_id = $3 AND id = $4`,
      [next, input.decision === "rejected" && next === "PLANNING" ? 1 : 0, context.workspaceId, input.taskId],
    );

    if (input.decision === "approved") {
      await client.query(
        `INSERT INTO public.outbox_events (workspace_id, task_id, approval_id, event_type, payload, idempotency_key)
         VALUES ($1, $2, $3, 'approved_action', $4::jsonb, $5)
         ON CONFLICT (workspace_id, idempotency_key) DO NOTHING`,
        [context.workspaceId, input.taskId, approval.rows[0].id, JSON.stringify({ draftId: input.draftId, draftHash: input.draftHash.toLowerCase(), executionEnabled: false }), `approval:${approval.rows[0].id}`],
      );
    }
    await client.query(
      `INSERT INTO public.audit_events (workspace_id, task_id, actor_user_id, event_type, details)
       VALUES ($1, $2, $3, $4, $5::jsonb)`,
      [context.workspaceId, input.taskId, context.userId, input.decision === "approved" ? "approval_granted" : "approval_rejected", JSON.stringify({ draftId: input.draftId, nextStatus: next, reason: input.reason ?? null })],
    );
    return { approval: approval.rows[0], duplicate: false, nextStatus: next };
  });
}

export async function retryDeadLetter(context: WorkspaceContext, input: DlqRetryInput) {
  return withWorkspaceContext(context, async (client) => {
    const found = await client.query<{ id: string; task_id: string; status: string; task_status: TaskState }>(
      `SELECT d.id, d.task_id, d.status, t.status AS task_status
       FROM public.dead_letter_items d
       JOIN public.tasks t ON t.id = d.task_id AND t.workspace_id = d.workspace_id
       WHERE d.workspace_id = $1 AND d.id = $2
       FOR UPDATE OF d, t`,
      [context.workspaceId, input.deadLetterItemId],
    );
    const row = found.rows[0];
    if (!row) throw httpError(404, "dead_letter_item_not_found", "Dead-letter item not found in this workspace");
    if (row.status === "retry_approved") return { deadLetterItemId: row.id, taskId: row.task_id, status: row.status, duplicate: true };
    if (row.status !== "open") throw httpError(409, "dead_letter_not_open", `Dead-letter item is ${row.status}`);
    if (row.task_status !== "DLQ") throw httpError(409, "task_not_in_dlq", `Task is ${row.task_status}, not DLQ`);

    const next = transition(row.task_status, "safe_replay_approved").next;
    await client.query(
      `UPDATE public.dead_letter_items SET status = 'retry_approved', reviewed_by = $1, reviewed_at = now(), updated_at = now()
       WHERE workspace_id = $2 AND id = $3`,
      [context.userId, context.workspaceId, row.id],
    );
    await client.query(
      `UPDATE public.tasks SET status = $1, version = version + 1, updated_at = now() WHERE workspace_id = $2 AND id = $3`,
      [next, context.workspaceId, row.task_id],
    );
    await client.query(
      `INSERT INTO public.jobs (workspace_id, task_id, job_type, payload)
       VALUES ($1, $2, 'task_retry', $3::jsonb)`,
      [context.workspaceId, row.task_id, JSON.stringify({ deadLetterItemId: row.id, reason: input.reason })],
    );
    await client.query(
      `INSERT INTO public.audit_events (workspace_id, task_id, actor_user_id, event_type, details)
       VALUES ($1, $2, $3, 'dead_letter_retry_approved', $4::jsonb)`,
      [context.workspaceId, row.task_id, context.userId, JSON.stringify({ deadLetterItemId: row.id, reason: input.reason, nextStatus: next })],
    );
    return { deadLetterItemId: row.id, taskId: row.task_id, status: "retry_approved", nextStatus: next, duplicate: false };
  });
}

export interface ApprovalInboxRecord extends TaskRecord {
  draftId: string;
  recipient: string;
  draftSubject: string;
  draftBody: string;
  draftHash: string;
  verifierScore: number | null;
  evidenceSupported: boolean | null;
  policyCompliant: boolean | null;
}

export async function listApprovalInbox(context: WorkspaceContext, limit = 100): Promise<ApprovalInboxRecord[]> {
  return withWorkspaceContext(context, async (client) => {
    const result = await client.query<ApprovalInboxRecord>(
      `SELECT t.id, t.workspace_id AS "workspaceId", t.lead_id AS "leadId", t.status,
              t.priority, t.offer, l.company_name AS "companyName",
              l.contact_name AS "contactName", l.contact_email AS "contactEmail",
              t.created_at AS "createdAt", t.updated_at AS "updatedAt",
              d.id AS "draftId", d.recipient, d.subject AS "draftSubject",
              d.body AS "draftBody", d.draft_hash AS "draftHash",
              d.verifier_score AS "verifierScore",
              d.evidence_supported AS "evidenceSupported",
              d.policy_compliant AS "policyCompliant"
       FROM public.tasks t
       LEFT JOIN public.leads l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
       JOIN LATERAL (
         SELECT * FROM public.drafts
         WHERE workspace_id = t.workspace_id AND task_id = t.id
         ORDER BY version DESC, created_at DESC LIMIT 1
       ) d ON true
       WHERE t.workspace_id = $1 AND t.status = 'AWAITING_APPROVAL'
       ORDER BY t.updated_at DESC LIMIT $2`,
      [context.workspaceId, Math.min(Math.max(limit, 1), 200)],
    );
    return result.rows;
  });
}

export async function getTaskDetail(context: WorkspaceContext, taskId: string) {
  return withWorkspaceContext(context, async (client) => {
    const taskResult = await client.query<TaskRecord>(
      `${taskSelect} WHERE t.workspace_id = $1 AND t.id = $2 LIMIT 1`,
      [context.workspaceId, taskId],
    );
    const task = taskResult.rows[0];
    if (!task) return null;
    const draft = await client.query(
      `SELECT id, recipient, subject, body, draft_hash AS "draftHash",
              verifier_score AS "verifierScore", evidence_supported AS "evidenceSupported",
              policy_compliant AS "policyCompliant", version, created_at AS "createdAt"
       FROM public.drafts WHERE workspace_id = $1 AND task_id = $2
       ORDER BY version DESC, created_at DESC LIMIT 1`,
      [context.workspaceId, taskId],
    );
    const steps = await client.query(
      `SELECT id, step_name AS "stepName", status, error_code AS "errorCode",
              error_message AS "errorMessage", started_at AS "startedAt",
              finished_at AS "finishedAt", created_at AS "createdAt"
       FROM public.task_steps WHERE workspace_id = $1 AND task_id = $2 ORDER BY created_at ASC LIMIT 200`,
      [context.workspaceId, taskId],
    );
    const evidence = task.leadId
      ? await client.query(
          `SELECT id, source_url AS "sourceUrl", claim, evidence_text AS "evidenceText",
                  confidence, captured_at AS "capturedAt"
           FROM public.lead_evidence WHERE workspace_id = $1 AND lead_id = $2
           ORDER BY captured_at DESC LIMIT 100`,
          [context.workspaceId, task.leadId],
        )
      : { rows: [] as unknown[] };
    const approvals = await client.query(
      `SELECT id, draft_id AS "draftId", decision, approved_hash AS "approvedHash",
              reason, expires_at AS "expiresAt", decided_at AS "decidedAt"
       FROM public.approvals WHERE workspace_id = $1 AND task_id = $2
       ORDER BY decided_at DESC LIMIT 100`,
      [context.workspaceId, taskId],
    );
    const deadLetterItems = await client.query(
      `SELECT d.id, d.task_id AS "taskId", l.company_name AS "companyName",
              t.status AS "taskStatus", d.failed_stage AS "failedStage",
              d.reason_code AS "reasonCode", d.reason_message AS "reasonMessage",
              d.status, d.created_at AS "createdAt", d.updated_at AS "updatedAt"
       FROM public.dead_letter_items d
       JOIN public.tasks t ON t.id = d.task_id AND t.workspace_id = d.workspace_id
       LEFT JOIN public.leads l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
       WHERE d.workspace_id = $1 AND d.task_id = $2 ORDER BY d.created_at DESC LIMIT 100`,
      [context.workspaceId, taskId],
    );
    const audit = await client.query(
      `SELECT id, task_id AS "taskId", event_type AS "eventType", details,
              created_at AS "createdAt"
       FROM public.audit_events WHERE workspace_id = $1 AND task_id = $2
       ORDER BY created_at DESC LIMIT 200`,
      [context.workspaceId, taskId],
    );
    return {
      task: { ...task, draft: draft.rows[0] ?? null },
      steps: steps.rows,
      evidence: evidence.rows,
      approvals: approvals.rows,
      deadLetterItems: deadLetterItems.rows,
      audit: audit.rows,
    };
  });
}

export async function listDeadLetterItems(context: WorkspaceContext, limit = 100) {
  return withWorkspaceContext(context, async (client) => {
    const result = await client.query(
      `SELECT d.id, d.task_id AS "taskId", l.company_name AS "companyName",
              l.contact_name AS "contactName", l.contact_email AS "contactEmail",
              t.status AS "taskStatus", d.failed_stage AS "failedStage",
              d.reason_code AS "reasonCode", d.reason_message AS "reasonMessage",
              d.status, d.created_at AS "createdAt", d.updated_at AS "updatedAt"
       FROM public.dead_letter_items d
       JOIN public.tasks t ON t.id = d.task_id AND t.workspace_id = d.workspace_id
       LEFT JOIN public.leads l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
       WHERE d.workspace_id = $1 ORDER BY d.created_at DESC LIMIT $2`,
      [context.workspaceId, Math.min(Math.max(limit, 1), 200)],
    );
    return result.rows;
  });
}

export async function listAuditEvents(context: WorkspaceContext, limit = 200) {
  return withWorkspaceContext(context, async (client) => {
    const result = await client.query(
      `SELECT a.id, a.task_id AS "taskId", a.event_type AS "eventType",
              a.details, a.created_at AS "createdAt", l.company_name AS "companyName"
       FROM public.audit_events a
       LEFT JOIN public.tasks t ON t.id = a.task_id AND t.workspace_id = a.workspace_id
       LEFT JOIN public.leads l ON l.id = t.lead_id AND l.workspace_id = t.workspace_id
       WHERE a.workspace_id = $1 ORDER BY a.created_at DESC LIMIT $2`,
      [context.workspaceId, Math.min(Math.max(limit, 1), 500)],
    );
    return result.rows;
  });
}
