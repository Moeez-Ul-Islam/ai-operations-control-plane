import type { TaskState } from "./state-machine";

export type DashboardSource = "database" | "local-seed-demo";

export interface DashboardTask {
  id: string;
  company: string;
  contact: string;
  email: string;
  status: TaskState | string;
  priority: string;
  verifierScore?: number | null;
  updatedAt?: string;
  createdAt?: string;
  summary: string;
  offer?: string;
  draftId?: string | null;
  draftSubject?: string | null;
  draftBody?: string | null;
  draftHash?: string | null;
  recipient?: string | null;
  evidenceSupported?: boolean | null;
  policyCompliant?: boolean | null;
}

export interface ApprovalItem extends DashboardTask {
  draftId: string | null;
  draftHash: string | null;
}

export interface DeadLetterItem {
  id: string;
  taskId: string;
  company: string;
  contact?: string;
  email?: string;
  taskStatus?: string;
  failedStage: string;
  reasonCode: string;
  reasonMessage: string;
  status: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditItem {
  id: string;
  event: string;
  taskId: string | null;
  company?: string | null;
  at: string;
  details?: unknown;
}

export interface TaskDetail {
  task: DashboardTask;
  steps: Array<Record<string, unknown>>;
  evidence: Array<Record<string, unknown>>;
  approvals: Array<Record<string, unknown>>;
  deadLetterItems: DeadLetterItem[];
  audit: AuditItem[];
}

type Raw = Record<string, unknown>;

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value : fallback;
}
function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function boolOrNull(value: unknown): boolean | null {
  return typeof value === "boolean" ? value : null;
}

export function normalizeTask(raw: unknown): DashboardTask {
  const r = (raw ?? {}) as Raw;
  const draft = (r.draft ?? {}) as Raw;
  const offer = str(r.offer);
  return {
    id: str(r.id),
    company: str(r.company, str(r.companyName, "Unnamed company")),
    contact: str(r.contact, str(r.contactName, "Unknown contact")),
    email: str(r.email, str(r.contactEmail, str(r.recipient, str(draft.recipient)))),
    status: str(r.status, "RECEIVED"),
    priority: str(r.priority, "medium"),
    verifierScore: num(r.verifierScore) ?? num(draft.verifierScore),
    updatedAt: str(r.updatedAt) || undefined,
    createdAt: str(r.createdAt) || undefined,
    summary: str(r.summary, offer || "No summary recorded for this task."),
    offer: offer || undefined,
    draftId: str(r.draftId, str(draft.id)) || null,
    draftSubject: str(r.draftSubject, str(draft.subject)) || null,
    draftBody: str(r.draftBody, str(draft.body)) || null,
    draftHash: str(r.draftHash, str(draft.draftHash)) || null,
    recipient: str(r.recipient, str(draft.recipient)) || null,
    evidenceSupported: boolOrNull(r.evidenceSupported ?? draft.evidenceSupported),
    policyCompliant: boolOrNull(r.policyCompliant ?? draft.policyCompliant),
  };
}

export function normalizeApproval(raw: unknown): ApprovalItem {
  const task = normalizeTask(raw);
  return { ...task, draftId: task.draftId ?? null, draftHash: task.draftHash ?? null };
}

export function normalizeDeadLetterItem(raw: unknown): DeadLetterItem {
  const r = (raw ?? {}) as Raw;
  // Seed fallback may be a demo task rather than a DLQ row.
  const isSeedTask = !r.failedStage && !r.reasonCode && typeof r.summary === "string";
  return {
    id: str(r.id),
    taskId: str(r.taskId, str(r.id)),
    company: str(r.company, str(r.companyName, "Unnamed company")),
    contact: str(r.contact, str(r.contactName)) || undefined,
    email: str(r.email, str(r.contactEmail)) || undefined,
    taskStatus: str(r.taskStatus, str(r.status)) || undefined,
    failedStage: str(r.failedStage, isSeedTask ? "verification" : "unknown"),
    reasonCode: str(r.reasonCode, isSeedTask ? "seed_demo" : "unknown"),
    reasonMessage: str(r.reasonMessage, str(r.summary, "No reason recorded.")),
    status: isSeedTask ? "open" : str(r.status, "open"),
    createdAt: str(r.createdAt, str(r.updatedAt)) || undefined,
    updatedAt: str(r.updatedAt) || undefined,
  };
}

export function normalizeAuditItem(raw: unknown): AuditItem {
  const r = (raw ?? {}) as Raw;
  return {
    id: str(r.id),
    event: str(r.event, str(r.eventType, "unknown_event")),
    taskId: str(r.taskId) || null,
    company: str(r.company, str(r.companyName)) || null,
    at: str(r.at, str(r.createdAt, new Date(0).toISOString())),
    details: r.details,
  };
}

export function normalizeTaskDetail(payload: unknown): TaskDetail | null {
  const p = (payload ?? {}) as Raw;
  const rawTask = p.task ?? p;
  if (!rawTask || typeof rawTask !== "object" || !str((rawTask as Raw).id)) return null;
  const task = normalizeTask(rawTask);
  const list = (value: unknown) => (Array.isArray(value) ? value : []);
  return {
    task,
    steps: list(p.steps) as Array<Record<string, unknown>>,
    evidence: list(p.evidence) as Array<Record<string, unknown>>,
    approvals: list(p.approvals) as Array<Record<string, unknown>>,
    deadLetterItems: list(p.deadLetterItems).map(normalizeDeadLetterItem),
    audit: list(p.audit).map(normalizeAuditItem),
  };
}

export function summarizeTasks(tasks: DashboardTask[]) {
  return {
    total: tasks.length,
    awaitingApproval: tasks.filter((t) => t.status === "AWAITING_APPROVAL").length,
    deadLetter: tasks.filter((t) => t.status === "DLQ").length,
    completed: tasks.filter((t) => t.status === "COMPLETED").length,
  };
}

export function isLiveSource(source: unknown): source is "database" {
  return source === "database";
}

export function sourceNotice(input: {
  source: DashboardSource | "loading";
  authenticated?: boolean;
  databaseConfigured?: boolean;
  workspaceName?: string;
  error?: string | null;
}): string {
  if (input.source === "loading") return "Checking Neon session and workspace data...";
  if (input.source === "database") {
    return `Live workspace data${input.workspaceName ? ` for ${input.workspaceName}` : ""}. Real email execution remains off.`;
  }
  if (input.error) return `Live API unavailable (${input.error}). Showing clearly labelled local seed/demo data instead.`;
  if (input.authenticated && input.databaseConfigured === false) {
    return "Signed in, but server DATABASE_URL is not configured. Showing clearly labelled local seed/demo data.";
  }
  if (input.authenticated) return "Live workspace data was not returned. Showing clearly labelled local seed/demo data.";
  return "Signed out. Showing clearly labelled local seed/demo data. Sign in for live workspace data.";
}

export function buildApprovalPayload(item: Pick<ApprovalItem, "id" | "draftId" | "draftHash">, decision: "approved" | "rejected", reason?: string) {
  if (!item.id || !item.draftId || !item.draftHash || !/^[a-f0-9]{64}$/i.test(item.draftHash)) return null;
  return { taskId: item.id, draftId: item.draftId, decision, draftHash: item.draftHash, ...(reason?.trim() ? { reason: reason.trim() } : {}) };
}

export function buildDlqRetryPayload(item: Pick<DeadLetterItem, "id">, reason: string) {
  if (!item.id || !reason.trim()) return null;
  return { deadLetterItemId: item.id, reason: reason.trim() };
}
