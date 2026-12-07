// Generated from ../transitions.json. Regenerate rather than editing transition rows by hand.

export const TASK_STATES = [
  "APPROVED",
  "AWAITING_APPROVAL",
  "CANCELLED",
  "CLOSED",
  "COMPENSATED",
  "COMPENSATING",
  "COMPLETED",
  "DLQ",
  "DRAFTING",
  "ESCALATED",
  "EXECUTING",
  "EXPIRED",
  "NEEDS_MANUAL_RECONCILIATION",
  "OUTBOX_PENDING",
  "PAUSED",
  "PLANNING",
  "QUEUED",
  "RECEIVED",
  "RECONCILING",
  "RESEARCHING",
  "RETRYING_ACTION",
  "RETRYING_STAGE",
  "VERIFYING"
] as const;

export type TaskState = (typeof TASK_STATES)[number];

export const TERMINAL_STATES = ["COMPLETED", "CLOSED", "CANCELLED", "COMPENSATED"] as const;

export const PARKED_STATES = ["AWAITING_APPROVAL", "EXPIRED", "ESCALATED", "DLQ", "PAUSED", "NEEDS_MANUAL_RECONCILIATION"] as const;

export interface TaskTransition {
  current: TaskState;
  event: string;
  guard: string;
  next: TaskState;
  effect: string;
  owner: string;
  counterGuarded: boolean;
}

export const TASK_TRANSITIONS: readonly TaskTransition[] = [
  {
    "current": "RECEIVED",
    "event": "validation_passed",
    "guard": "valid and not duplicate",
    "next": "QUEUED",
    "effect": "create task",
    "owner": "Intake",
    "counterGuarded": false
  },
  {
    "current": "RECEIVED",
    "event": "validation_failed",
    "guard": "invalid schema",
    "next": "CLOSED",
    "effect": "store reason",
    "owner": "Intake",
    "counterGuarded": false
  },
  {
    "current": "RECEIVED",
    "event": "duplicate_detected",
    "guard": "idempotency key exists",
    "next": "CLOSED",
    "effect": "link original",
    "owner": "Intake",
    "counterGuarded": false
  },
  {
    "current": "RECEIVED",
    "event": "policy_blocked",
    "guard": "injection or forbidden",
    "next": "ESCALATED",
    "effect": "quarantine payload",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "QUEUED",
    "event": "worker_claimed",
    "guard": "kill switch off and lease acquired",
    "next": "PLANNING",
    "effect": "CAS claim",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "QUEUED",
    "event": "operator_cancel",
    "guard": "authorized",
    "next": "CANCELLED",
    "effect": "release slot",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "QUEUED",
    "event": "kill_switch_enabled",
    "guard": "tenant switch on",
    "next": "PAUSED",
    "effect": "store paused_from=QUEUED",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "plan_ready",
    "guard": "within budget and output valid",
    "next": "RESEARCHING",
    "effect": "save checkpoint",
    "owner": "Planning",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "stage_error",
    "guard": "retryable and stage budget remains",
    "next": "RETRYING_STAGE",
    "effect": "backoff with jitter",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "PLANNING",
    "event": "stage_error",
    "guard": "non-retryable or budget exhausted",
    "next": "DLQ",
    "effect": "store failed_stage",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "lease_expired",
    "guard": "worker heartbeat lost",
    "next": "RETRYING_STAGE",
    "effect": "reclaim safely",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "PLANNING",
    "event": "policy_blocked",
    "guard": "unsafe content",
    "next": "ESCALATED",
    "effect": "quarantine",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "budget_exceeded",
    "guard": "cost or wall-clock cap",
    "next": "ESCALATED",
    "effect": "assign owner",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "evidence_ready",
    "guard": "within budget and output valid",
    "next": "DRAFTING",
    "effect": "save checkpoint",
    "owner": "Researching",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "stage_error",
    "guard": "retryable and stage budget remains",
    "next": "RETRYING_STAGE",
    "effect": "backoff with jitter",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "RESEARCHING",
    "event": "stage_error",
    "guard": "non-retryable or budget exhausted",
    "next": "DLQ",
    "effect": "store failed_stage",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "lease_expired",
    "guard": "worker heartbeat lost",
    "next": "RETRYING_STAGE",
    "effect": "reclaim safely",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "RESEARCHING",
    "event": "policy_blocked",
    "guard": "unsafe content",
    "next": "ESCALATED",
    "effect": "quarantine",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "budget_exceeded",
    "guard": "cost or wall-clock cap",
    "next": "ESCALATED",
    "effect": "assign owner",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "draft_ready",
    "guard": "within budget and output valid",
    "next": "VERIFYING",
    "effect": "save checkpoint",
    "owner": "Drafting",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "stage_error",
    "guard": "retryable and stage budget remains",
    "next": "RETRYING_STAGE",
    "effect": "backoff with jitter",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "DRAFTING",
    "event": "stage_error",
    "guard": "non-retryable or budget exhausted",
    "next": "DLQ",
    "effect": "store failed_stage",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "lease_expired",
    "guard": "worker heartbeat lost",
    "next": "RETRYING_STAGE",
    "effect": "reclaim safely",
    "owner": "Supervisor",
    "counterGuarded": true
  },
  {
    "current": "DRAFTING",
    "event": "policy_blocked",
    "guard": "unsafe content",
    "next": "ESCALATED",
    "effect": "quarantine",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "budget_exceeded",
    "guard": "cost or wall-clock cap",
    "next": "ESCALATED",
    "effect": "assign owner",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "missing_citations",
    "guard": "citations absent and retry remains",
    "next": "RETRYING_STAGE",
    "effect": "retry research",
    "owner": "Research",
    "counterGuarded": true
  },
  {
    "current": "RESEARCHING",
    "event": "missing_citations",
    "guard": "retry exhausted",
    "next": "ESCALATED",
    "effect": "human review",
    "owner": "Research",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "invalid_structured_output",
    "guard": "schema invalid and retry remains",
    "next": "RETRYING_STAGE",
    "effect": "repair draft",
    "owner": "Draft Agent",
    "counterGuarded": true
  },
  {
    "current": "DRAFTING",
    "event": "invalid_structured_output",
    "guard": "retry exhausted",
    "next": "ESCALATED",
    "effect": "human review",
    "owner": "Draft Agent",
    "counterGuarded": false
  },
  {
    "current": "RETRYING_STAGE",
    "event": "retry_due",
    "guard": "backoff complete",
    "next": "PLANNING",
    "effect": "resume failed_stage stored in checkpoint",
    "owner": "Supervisor",
    "counterGuarded": false
  },
  {
    "current": "RETRYING_STAGE",
    "event": "operator_cancel",
    "guard": "authorized",
    "next": "CANCELLED",
    "effect": "stop retries",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "VERIFYING",
    "event": "verification_passed",
    "guard": "draft risk low",
    "next": "APPROVED",
    "effect": "auto-approve exact hash",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "VERIFYING",
    "event": "verification_passed",
    "guard": "draft risk medium/high",
    "next": "AWAITING_APPROVAL",
    "effect": "start TTL",
    "owner": "Policy",
    "counterGuarded": false
  },
  {
    "current": "VERIFYING",
    "event": "verification_failed",
    "guard": "attempts below 2",
    "next": "DRAFTING",
    "effect": "correction notes",
    "owner": "Verifier",
    "counterGuarded": true
  },
  {
    "current": "VERIFYING",
    "event": "verification_failed",
    "guard": "attempts equals 2",
    "next": "ESCALATED",
    "effect": "human owner",
    "owner": "Verifier",
    "counterGuarded": false
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "approved",
    "guard": "hash matches, TTL fresh, CAS wins",
    "next": "APPROVED",
    "effect": "lock payload",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "edited",
    "guard": "draft changed and task counter/budget remains",
    "next": "VERIFYING",
    "effect": "new hash and re-verify",
    "owner": "Human",
    "counterGuarded": true
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "rejected",
    "guard": "replan count below cap",
    "next": "PLANNING",
    "effect": "save reason",
    "owner": "Human",
    "counterGuarded": true
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "rejected",
    "guard": "replan cap reached",
    "next": "CLOSED",
    "effect": "close task",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "approval_timeout",
    "guard": "TTL expired and CAS wins",
    "next": "EXPIRED",
    "effect": "notify owner",
    "owner": "Timer",
    "counterGuarded": false
  },
  {
    "current": "EXPIRED",
    "event": "reapproval_requested",
    "guard": "timeout only and payload relevant and task counter/budget remains",
    "next": "AWAITING_APPROVAL",
    "effect": "new TTL",
    "owner": "Owner",
    "counterGuarded": true
  },
  {
    "current": "EXPIRED",
    "event": "stale_precondition",
    "guard": "CRM/calendar changed and task counter/budget remains",
    "next": "RESEARCHING",
    "effect": "new draft required",
    "owner": "Owner",
    "counterGuarded": true
  },
  {
    "current": "EXPIRED",
    "event": "max_age_exceeded",
    "guard": "parked too long",
    "next": "CLOSED",
    "effect": "close expired task",
    "owner": "System",
    "counterGuarded": false
  },
  {
    "current": "APPROVED",
    "event": "fresh_check_passed",
    "guard": "preconditions valid",
    "next": "OUTBOX_PENDING",
    "effect": "create per-action rows",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "APPROVED",
    "event": "fresh_check_failed",
    "guard": "stale precondition and task counter/budget remains",
    "next": "RESEARCHING",
    "effect": "new draft, no same-payload loop",
    "owner": "Executor",
    "counterGuarded": true
  },
  {
    "current": "OUTBOX_PENDING",
    "event": "execution_started",
    "guard": "fresh check rerun passes and kill switch off",
    "next": "EXECUTING",
    "effect": "record attempt before send",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "OUTBOX_PENDING",
    "event": "fresh_check_failed",
    "guard": "stale at execution time and task counter/budget remains",
    "next": "RESEARCHING",
    "effect": "invalidate approval",
    "owner": "Executor",
    "counterGuarded": true
  },
  {
    "current": "EXECUTING",
    "event": "all_actions_confirmed",
    "guard": "every action confirmed",
    "next": "RECONCILING",
    "effect": "aggregate action states",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "provider_timeout",
    "guard": "outcome unknown",
    "next": "RECONCILING",
    "effect": "query provider first",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "provider_4xx",
    "guard": "definitive non-retryable",
    "next": "DLQ",
    "effect": "store provider error",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "provider_429",
    "guard": "rate limited and budget remains",
    "next": "RETRYING_ACTION",
    "effect": "backoff with jitter",
    "owner": "Executor",
    "counterGuarded": true
  },
  {
    "current": "EXECUTING",
    "event": "provider_5xx_or_network",
    "guard": "outcome may be unknown",
    "next": "RECONCILING",
    "effect": "do not blind retry",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "lease_expired",
    "guard": "attempt recorded",
    "next": "RECONCILING",
    "effect": "crash recovery reconcile",
    "owner": "System",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "partial_failure_confirmed",
    "guard": "mixed confirmed and failed",
    "next": "COMPENSATING",
    "effect": "compensate confirmed actions",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "RECONCILING",
    "event": "all_confirmed",
    "guard": "every action confirmed",
    "next": "COMPLETED",
    "effect": "complete outbox",
    "owner": "Reconciler",
    "counterGuarded": false
  },
  {
    "current": "RECONCILING",
    "event": "confirmed_not_sent",
    "guard": "provider confirms absence",
    "next": "RETRYING_ACTION",
    "effect": "safe retry",
    "owner": "Reconciler",
    "counterGuarded": false
  },
  {
    "current": "RECONCILING",
    "event": "outcome_ambiguous",
    "guard": "provider cannot confirm",
    "next": "NEEDS_MANUAL_RECONCILIATION",
    "effect": "assign human",
    "owner": "Reconciler",
    "counterGuarded": false
  },
  {
    "current": "RECONCILING",
    "event": "mixed_outcome",
    "guard": "some confirmed, some failed",
    "next": "COMPENSATING",
    "effect": "derive task outcome",
    "owner": "Reconciler",
    "counterGuarded": false
  },
  {
    "current": "NEEDS_MANUAL_RECONCILIATION",
    "event": "human_confirms_sent",
    "guard": "evidence reviewed",
    "next": "COMPLETED",
    "effect": "complete outbox",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "NEEDS_MANUAL_RECONCILIATION",
    "event": "human_confirms_not_sent",
    "guard": "evidence reviewed",
    "next": "RETRYING_ACTION",
    "effect": "safe retry",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "NEEDS_MANUAL_RECONCILIATION",
    "event": "human_unknown",
    "guard": "cannot determine",
    "next": "CLOSED",
    "effect": "close with risk note",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "NEEDS_MANUAL_RECONCILIATION",
    "event": "max_age_exceeded",
    "guard": "parked too long",
    "next": "ESCALATED",
    "effect": "senior review",
    "owner": "System",
    "counterGuarded": false
  },
  {
    "current": "RETRYING_ACTION",
    "event": "retry_due",
    "guard": "budget remains and task counter/budget remains",
    "next": "EXECUTING",
    "effect": "new attempt row",
    "owner": "Executor",
    "counterGuarded": true
  },
  {
    "current": "RETRYING_ACTION",
    "event": "budget_exhausted",
    "guard": "no prior confirmed actions",
    "next": "DLQ",
    "effect": "store failure",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "RETRYING_ACTION",
    "event": "budget_exhausted",
    "guard": "prior confirmed actions exist",
    "next": "ESCALATED",
    "effect": "sent actions cannot always compensate",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "COMPENSATING",
    "event": "compensation_succeeded",
    "guard": "all compensations confirmed",
    "next": "COMPENSATED",
    "effect": "audit outcome",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "COMPENSATING",
    "event": "compensation_failed",
    "guard": "compensation error",
    "next": "DLQ",
    "effect": "escalate action states",
    "owner": "Executor",
    "counterGuarded": false
  },
  {
    "current": "ESCALATED",
    "event": "human_resolved",
    "guard": "safe to resume and task counter/budget remains",
    "next": "PLANNING",
    "effect": "resume with counters preserved",
    "owner": "Human",
    "counterGuarded": true
  },
  {
    "current": "ESCALATED",
    "event": "human_dismissed",
    "guard": "unsafe or not worth continuing",
    "next": "CLOSED",
    "effect": "close quarantined task",
    "owner": "Human",
    "counterGuarded": false
  },
  {
    "current": "ESCALATED",
    "event": "max_age_exceeded",
    "guard": "parked too long",
    "next": "CLOSED",
    "effect": "close stale escalation",
    "owner": "System",
    "counterGuarded": false
  },
  {
    "current": "DLQ",
    "event": "safe_replay_approved",
    "guard": "root cause fixed and task counter/budget remains",
    "next": "QUEUED",
    "effect": "resume failed_stage, same idempotency keys",
    "owner": "Operator",
    "counterGuarded": true
  },
  {
    "current": "DLQ",
    "event": "human_dismissed",
    "guard": "not replaying",
    "next": "CLOSED",
    "effect": "close DLQ task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "DLQ",
    "event": "max_age_exceeded",
    "guard": "parked too long",
    "next": "CLOSED",
    "effect": "close stale DLQ task",
    "owner": "System",
    "counterGuarded": false
  },
  {
    "current": "PAUSED",
    "event": "resumed",
    "guard": "kill switch cleared and task counter/budget remains",
    "next": "QUEUED",
    "effect": "resume paused_from checkpoint",
    "owner": "Operator",
    "counterGuarded": true
  },
  {
    "current": "PAUSED",
    "event": "operator_cancel",
    "guard": "authorized",
    "next": "CANCELLED",
    "effect": "close paused task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "PLANNING",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "RESEARCHING",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "DRAFTING",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "VERIFYING",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "VERIFYING",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "AWAITING_APPROVAL",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "APPROVED",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "APPROVED",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "OUTBOX_PENDING",
    "event": "operator_cancel",
    "guard": "no in-flight attempt",
    "next": "CANCELLED",
    "effect": "stop task",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "OUTBOX_PENDING",
    "event": "kill_switch_enabled",
    "guard": "switch on",
    "next": "PAUSED",
    "effect": "store paused_from",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "EXECUTING",
    "event": "operator_cancel",
    "guard": "attempt in flight",
    "next": "RECONCILING",
    "effect": "settle attempt before cancel decision",
    "owner": "Operator",
    "counterGuarded": false
  },
  {
    "current": "RECONCILING",
    "event": "operator_cancel",
    "guard": "attempt outcome pending",
    "next": "NEEDS_MANUAL_RECONCILIATION",
    "effect": "human decides after evidence",
    "owner": "Operator",
    "counterGuarded": false
  }
];


export class InvalidTransitionError extends Error {
  constructor(public readonly current: TaskState, public readonly event: string) {
    super(`Invalid task transition: ${current} --${event}--> ?`);
    this.name = "InvalidTransitionError";
  }
}

export function transitionsFor(current: TaskState, event?: string): TaskTransition[] {
  return TASK_TRANSITIONS.filter((t) => t.current === current && (!event || t.event === event));
}

export function canTransition(current: TaskState, event: string, next?: TaskState): boolean {
  return transitionsFor(current, event).some((t) => !next || t.next === next);
}

/**
 * Resolve a transition. Some events intentionally have multiple rows with
 * different guards (for example retryable vs exhausted), so callers that know
 * the guard outcome should pass `next`; otherwise ambiguity fails closed.
 */
export function transition(current: TaskState, event: string, next?: TaskState): TaskTransition {
  const matches = transitionsFor(current, event).filter((t) => !next || t.next === next);
  if (matches.length !== 1) throw new InvalidTransitionError(current, event);
  return matches[0];
}

export function isTerminalState(state: TaskState): boolean {
  return (TERMINAL_STATES as readonly string[]).includes(state);
}

export function isParkedState(state: TaskState): boolean {
  return (PARKED_STATES as readonly string[]).includes(state);
}

