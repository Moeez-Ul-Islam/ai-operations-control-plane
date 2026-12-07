import { hashDraft } from "./approval";
import { withWorkspaceContext, type WorkspaceContext } from "./db";
import type { TaskState } from "./state-machine";

/**
 * Clearly synthetic demo records that a signed-in user can seed into their
 * own workspace (for example to record a product walkthrough). Every company
 * is labelled synthetic, every email/URL uses the reserved `.example`
 * domain, and nothing here sends a real email or enables execution.
 *
 * Seeding is idempotent: each task carries a stable idempotency key and each
 * lead carries a stable demo key in metadata, so repeated clicks never
 * duplicate records. Child rows (evidence, steps, drafts, approvals, DLQ,
 * audit) are only written in the same transaction that creates the task.
 */

export const DEMO_DATA_VERSION = "v1";

export interface DemoEvidenceDefinition {
  sourceUrl: string;
  claim: string;
  evidenceText: string;
  confidence: number;
}

export interface DemoStepDefinition {
  stepName: string;
  status: "pending" | "running" | "passed" | "failed" | "skipped";
  output: Record<string, unknown>;
  errorCode?: string;
  errorMessage?: string;
}

export interface DemoDraftDefinition {
  subject: string;
  body: string;
  verifierScore: number;
  evidenceSupported: boolean;
  policyCompliant: boolean;
}

export interface DemoTaskDefinition {
  key: string;
  companyName: string;
  contactName: string;
  contactEmail: string;
  websiteUrl: string;
  icpScore: number;
  leadStatus: "new" | "qualified" | "disqualified" | "suppressed" | "contacted" | "replied";
  status: TaskState;
  priority: "low" | "medium" | "high";
  offer: string;
  /** Hours before seeding time; keeps list ordering and charts realistic. */
  ageHours: number;
  evidence: DemoEvidenceDefinition[];
  steps: DemoStepDefinition[];
  draft?: DemoDraftDefinition;
  /** Synthetic approval decision recorded for completed/closed demo tasks. */
  approvalDecision?: "approved" | "rejected";
  deadLetter?: { failedStage: string; reasonCode: string; reasonMessage: string };
  auditEvents: string[];
}

const synthetic = (value: string) => `${value} (synthetic)`;

export const DEMO_TASK_DEFINITIONS: DemoTaskDefinition[] = [
  {
    key: "brightpath-dental",
    companyName: synthetic("BrightPath Dental"),
    contactName: "Sarah Miller",
    contactEmail: "sarah@brightpathdental.example",
    websiteUrl: "https://brightpathdental.example",
    icpScore: 94,
    leadStatus: "qualified",
    status: "AWAITING_APPROVAL",
    priority: "high",
    offer: "Evidence, policy and verifier checks passed. Exact draft is waiting for human approval.",
    ageHours: 2,
    evidence: [
      {
        sourceUrl: "https://brightpathdental.example/services",
        claim: "Synthetic evidence: practice lists after-hours emergency appointments.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.92,
      },
      {
        sourceUrl: "https://brightpathdental.example/contact",
        claim: "Synthetic evidence: two locations share one front-desk phone line.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.88,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "passed", output: { synthetic: true, evidenceCount: 2 } },
      { stepName: "Policy check", status: "passed", output: { synthetic: true, policyCompliant: true } },
      { stepName: "Draft", status: "passed", output: { synthetic: true } },
      { stepName: "Verifier", status: "passed", output: { synthetic: true, qualityScore: 92 } },
      { stepName: "Approval gate", status: "running", output: { synthetic: true, humanApprovalRequired: true } },
    ],
    draft: {
      subject: "Simplify after-hours calls and follow-ups",
      body: "Hi Sarah,\n\nSynthetic demo draft for BrightPath Dental. In a live workflow this exact text would wait for human approval before anything is sent.\n\nNo real email is sent from this demo record.",
      verifierScore: 92,
      evidenceSupported: true,
      policyCompliant: true,
    },
    auditEvents: ["task_created", "verification_passed", "approval_requested"],
  },
  {
    key: "northstar-orthodontics",
    companyName: synthetic("Northstar Orthodontics"),
    contactName: "Priya Nair",
    contactEmail: "priya@northstarorthodontics.example",
    websiteUrl: "https://northstarorthodontics.example",
    icpScore: 86,
    leadStatus: "qualified",
    status: "AWAITING_APPROVAL",
    priority: "medium",
    offer: "Verifier score 87. Exact draft is waiting for human approval.",
    ageHours: 5,
    evidence: [
      {
        sourceUrl: "https://northstarorthodontics.example/about",
        claim: "Synthetic evidence: clinic offers free first consultations.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.84,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "passed", output: { synthetic: true, evidenceCount: 1 } },
      { stepName: "Policy check", status: "passed", output: { synthetic: true, policyCompliant: true } },
      { stepName: "Draft", status: "passed", output: { synthetic: true } },
      { stepName: "Verifier", status: "passed", output: { synthetic: true, qualityScore: 87 } },
      { stepName: "Approval gate", status: "running", output: { synthetic: true, humanApprovalRequired: true } },
    ],
    draft: {
      subject: "Fewer missed consultation requests",
      body: "Hi Priya,\n\nSynthetic demo draft for Northstar Orthodontics. A human approves the exact draft hash before any action can run.\n\nNo real email is sent from this demo record.",
      verifierScore: 87,
      evidenceSupported: true,
      policyCompliant: true,
    },
    auditEvents: ["task_created", "verification_passed", "approval_requested"],
  },
  {
    key: "cedar-valley-clinic",
    companyName: synthetic("Cedar Valley Clinic"),
    contactName: "Omar Haddad",
    contactEmail: "omar@cedarvalleyclinic.example",
    websiteUrl: "https://cedarvalleyclinic.example",
    icpScore: 78,
    leadStatus: "new",
    status: "RESEARCHING",
    priority: "low",
    offer: "Research agent is collecting evidence before drafting.",
    ageHours: 8,
    evidence: [
      {
        sourceUrl: "https://cedarvalleyclinic.example",
        claim: "Synthetic evidence: clinic lists same-day appointments.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.76,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "running", output: { synthetic: true, evidenceCount: 1 } },
      { stepName: "Policy check", status: "pending", output: { synthetic: true } },
      { stepName: "Draft", status: "pending", output: { synthetic: true } },
      { stepName: "Verifier", status: "pending", output: { synthetic: true } },
    ],
    auditEvents: ["task_created", "research_started"],
  },
  {
    key: "demo-dental",
    companyName: synthetic("Demo Dental"),
    contactName: "Jamie Demo",
    contactEmail: "jamie@demodental.example",
    websiteUrl: "https://demodental.example",
    icpScore: 90,
    leadStatus: "qualified",
    status: "COMPLETED",
    priority: "medium",
    offer: "Simulated execution completed and reconciled. Email sent: false.",
    ageHours: 26,
    evidence: [
      {
        sourceUrl: "https://demodental.example/services",
        claim: "Synthetic evidence: practice promotes online booking.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.9,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "passed", output: { synthetic: true, evidenceCount: 1 } },
      { stepName: "Policy check", status: "passed", output: { synthetic: true, policyCompliant: true } },
      { stepName: "Draft", status: "passed", output: { synthetic: true } },
      { stepName: "Verifier", status: "passed", output: { synthetic: true, qualityScore: 88 } },
      { stepName: "Approval gate", status: "passed", output: { synthetic: true, decision: "approved" } },
      { stepName: "Simulated execution", status: "passed", output: { synthetic: true, emailSent: false } },
      { stepName: "Reconciliation", status: "passed", output: { synthetic: true, emailSent: false } },
    ],
    draft: {
      subject: "A calmer front desk for Demo Dental",
      body: "Hi Jamie,\n\nSynthetic demo draft. This task completed in simulation only.\n\nNo real email was sent.",
      verifierScore: 88,
      evidenceSupported: true,
      policyCompliant: true,
    },
    approvalDecision: "approved",
    auditEvents: ["task_created", "verification_passed", "approval_granted", "execution_simulated"],
  },
  {
    key: "example-clinic",
    companyName: synthetic("Example Clinic"),
    contactName: "Alex Example",
    contactEmail: "alex@exampleclinic.example",
    websiteUrl: "https://exampleclinic.example",
    icpScore: 63,
    leadStatus: "qualified",
    status: "DLQ",
    priority: "high",
    offer: "Low verifier quality routed the task to the dead-letter queue for review.",
    ageHours: 30,
    evidence: [
      {
        sourceUrl: "https://exampleclinic.example",
        claim: "Synthetic evidence: limited public information was available.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.41,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "passed", output: { synthetic: true, evidenceCount: 1 } },
      { stepName: "Policy check", status: "passed", output: { synthetic: true, policyCompliant: true } },
      { stepName: "Draft", status: "passed", output: { synthetic: true } },
      {
        stepName: "Verifier",
        status: "failed",
        output: { synthetic: true, qualityScore: 41 },
        errorCode: "verifier_below_threshold",
        errorMessage: "Synthetic demo failure: verifier score 41 is below the approval threshold.",
      },
      { stepName: "Dead-letter routing", status: "passed", output: { synthetic: true, isolated: true } },
    ],
    draft: {
      subject: "Draft held for review",
      body: "Hi Alex,\n\nSynthetic demo draft held in the dead-letter queue because verifier quality was too low.\n\nNo real email was sent.",
      verifierScore: 41,
      evidenceSupported: false,
      policyCompliant: true,
    },
    deadLetter: {
      failedStage: "verification",
      reasonCode: "verifier_below_threshold",
      reasonMessage: "Synthetic demo item: verifier score 41 is below the approval threshold, so the task was isolated for review instead of reaching approval.",
    },
    auditEvents: ["task_created", "verification_failed", "dead_letter_routed"],
  },
  {
    key: "harborview-medical",
    companyName: synthetic("Harborview Medical"),
    contactName: "Lena Fischer",
    contactEmail: "lena@harborviewmedical.example",
    websiteUrl: "https://harborviewmedical.example",
    icpScore: 71,
    leadStatus: "qualified",
    status: "CLOSED",
    priority: "low",
    offer: "Synthetic draft was rejected at the approval gate and the task was closed.",
    ageHours: 50,
    evidence: [
      {
        sourceUrl: "https://harborviewmedical.example/about",
        claim: "Synthetic evidence: group operates three neighbourhood clinics.",
        evidenceText: "Demo record only. No real company was researched.",
        confidence: 0.8,
      },
    ],
    steps: [
      { stepName: "Intake validation", status: "passed", output: { synthetic: true, valid: true } },
      { stepName: "Research", status: "passed", output: { synthetic: true, evidenceCount: 1 } },
      { stepName: "Policy check", status: "passed", output: { synthetic: true, policyCompliant: true } },
      { stepName: "Draft", status: "passed", output: { synthetic: true } },
      { stepName: "Verifier", status: "passed", output: { synthetic: true, qualityScore: 82 } },
      { stepName: "Approval gate", status: "passed", output: { synthetic: true, decision: "rejected" } },
    ],
    draft: {
      subject: "One inbox for three clinics",
      body: "Hi Lena,\n\nSynthetic demo draft that was rejected at the approval gate.\n\nNo real email was sent.",
      verifierScore: 82,
      evidenceSupported: true,
      policyCompliant: true,
    },
    approvalDecision: "rejected",
    auditEvents: ["task_created", "verification_passed", "approval_rejected", "task_closed"],
  },
];

export function demoTaskIdempotencyKey(definition: Pick<DemoTaskDefinition, "key">): string {
  return `demo-data:${DEMO_DATA_VERSION}:${definition.key}`;
}

export function demoLeadKey(definition: Pick<DemoTaskDefinition, "key">): string {
  return `demo-data:${DEMO_DATA_VERSION}:${definition.key}`;
}

export interface DemoSeedTaskResult {
  id: string;
  companyName: string;
  status: TaskState;
  created: boolean;
}

export interface DemoSeedResult {
  created: number;
  existing: number;
  total: number;
  tasks: DemoSeedTaskResult[];
  synthetic: true;
  emailSent: false;
  executionEnabled: false;
}

export async function seedDemoData(context: WorkspaceContext): Promise<DemoSeedResult> {
  return withWorkspaceContext(context, async (client) => {
    const now = Date.now();
    const tasks: DemoSeedTaskResult[] = [];

    for (const definition of DEMO_TASK_DEFINITIONS) {
      const createdAt = new Date(now - definition.ageHours * 60 * 60 * 1000);
      const idempotencyKey = demoTaskIdempotencyKey(definition);

      const existingTask = await client.query<{ id: string; status: TaskState }>(
        `SELECT id, status FROM public.tasks WHERE workspace_id = $1 AND idempotency_key = $2 LIMIT 1`,
        [context.workspaceId, idempotencyKey],
      );
      if (existingTask.rows[0]) {
        tasks.push({
          id: existingTask.rows[0].id,
          companyName: definition.companyName,
          status: existingTask.rows[0].status,
          created: false,
        });
        continue;
      }

      let lead = await client.query<{ id: string }>(
        `SELECT id FROM public.leads
         WHERE workspace_id = $1 AND (metadata->>'demoDataKey' = $2 OR contact_email = $3)
         ORDER BY created_at ASC LIMIT 1`,
        [context.workspaceId, demoLeadKey(definition), definition.contactEmail],
      );
      if (!lead.rows[0]) {
        lead = await client.query<{ id: string }>(
          `INSERT INTO public.leads
             (workspace_id, company_name, contact_name, contact_email, website_url, icp_score, status, metadata, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $9)
           RETURNING id`,
          [
            context.workspaceId,
            definition.companyName,
            definition.contactName,
            definition.contactEmail,
            definition.websiteUrl,
            definition.icpScore,
            definition.leadStatus,
            JSON.stringify({ synthetic: true, demoDataKey: demoLeadKey(definition), demoDataVersion: DEMO_DATA_VERSION }),
            createdAt,
          ],
        );
      }
      const leadId = lead.rows[0].id;

      const inserted = await client.query<{ id: string }>(
        `INSERT INTO public.tasks
           (workspace_id, lead_id, status, priority, offer, idempotency_key, failed_stage, created_by, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
         ON CONFLICT (workspace_id, idempotency_key) DO NOTHING
         RETURNING id`,
        [
          context.workspaceId,
          leadId,
          definition.status,
          definition.priority,
          definition.offer,
          idempotencyKey,
          definition.deadLetter?.failedStage ?? null,
          context.userId,
          createdAt,
        ],
      );
      if (!inserted.rows[0]) {
        // Concurrent seed won the race; its transaction owns the child rows.
        const raced = await client.query<{ id: string; status: TaskState }>(
          `SELECT id, status FROM public.tasks WHERE workspace_id = $1 AND idempotency_key = $2 LIMIT 1`,
          [context.workspaceId, idempotencyKey],
        );
        tasks.push({ id: raced.rows[0].id, companyName: definition.companyName, status: raced.rows[0].status, created: false });
        continue;
      }
      const taskId = inserted.rows[0].id;

      for (const evidence of definition.evidence) {
        await client.query(
          `INSERT INTO public.lead_evidence
             (workspace_id, lead_id, source_url, claim, evidence_text, confidence, captured_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $7)`,
          [context.workspaceId, leadId, evidence.sourceUrl, evidence.claim, evidence.evidenceText, evidence.confidence, createdAt],
        );
      }

      for (const [index, step] of definition.steps.entries()) {
        const startedAt = new Date(createdAt.getTime() + index * 60_000);
        const finishedAt = step.status === "pending" || step.status === "running"
          ? null
          : new Date(startedAt.getTime() + 45_000);
        await client.query(
          `INSERT INTO public.task_steps
             (workspace_id, task_id, step_name, status, input, output, error_code, error_message, started_at, finished_at, created_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $8, $9, $10, $11)`,
          [
            context.workspaceId,
            taskId,
            step.stepName,
            step.status,
            JSON.stringify({ synthetic: true, demoDataKey: idempotencyKey }),
            JSON.stringify(step.output),
            step.errorCode ?? null,
            step.errorMessage ?? null,
            step.status === "pending" ? null : startedAt,
            finishedAt,
            startedAt,
          ],
        );
      }

      let draftId: string | null = null;
      let draftHash: string | null = null;
      if (definition.draft) {
        draftHash = hashDraft({
          taskId,
          recipient: definition.contactEmail,
          subject: definition.draft.subject,
          body: definition.draft.body,
        });
        const draft = await client.query<{ id: string }>(
          `INSERT INTO public.drafts
             (workspace_id, task_id, recipient, subject, body, draft_hash, verifier_score, evidence_supported, policy_compliant, version, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, $10, $10)
           RETURNING id`,
          [
            context.workspaceId,
            taskId,
            definition.contactEmail,
            definition.draft.subject,
            definition.draft.body,
            draftHash,
            definition.draft.verifierScore,
            definition.draft.evidenceSupported,
            definition.draft.policyCompliant,
            createdAt,
          ],
        );
        draftId = draft.rows[0].id;
      }

      if (definition.approvalDecision && draftId && draftHash) {
        const approval = await client.query<{ id: string }>(
          `INSERT INTO public.approvals
             (workspace_id, task_id, draft_id, decision, approved_hash, decided_by, reason, expires_at, decided_at, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9)
           RETURNING id`,
          [
            context.workspaceId,
            taskId,
            draftId,
            definition.approvalDecision,
            draftHash,
            context.userId,
            "Synthetic demo data seeded for product walkthrough. No real email was sent.",
            new Date(createdAt.getTime() + 24 * 60 * 60 * 1000),
            createdAt,
          ],
        );
        if (definition.approvalDecision === "approved") {
          await client.query(
            `INSERT INTO public.outbox_events
               (workspace_id, task_id, approval_id, event_type, payload, idempotency_key, status, processed_at, created_at, updated_at)
             VALUES ($1, $2, $3, 'approved_action', $4::jsonb, $5, 'completed', $6, $6, $6)
             ON CONFLICT (workspace_id, idempotency_key) DO NOTHING`,
            [
              context.workspaceId,
              taskId,
              approval.rows[0].id,
              JSON.stringify({ synthetic: true, draftId, draftHash, executionEnabled: false, emailSent: false, simulated: true }),
              `${idempotencyKey}:outbox`,
              createdAt,
            ],
          );
        }
      }

      if (definition.deadLetter) {
        await client.query(
          `INSERT INTO public.dead_letter_items
             (workspace_id, task_id, failed_stage, reason_code, reason_message, payload_reference, attempt_history, status, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, 'open', $8, $8)`,
          [
            context.workspaceId,
            taskId,
            definition.deadLetter.failedStage,
            definition.deadLetter.reasonCode,
            definition.deadLetter.reasonMessage,
            JSON.stringify({ synthetic: true, demoDataKey: idempotencyKey, draftId }),
            JSON.stringify([{ stage: definition.deadLetter.failedStage, result: "failed", synthetic: true }]),
            createdAt,
          ],
        );
      }

      for (const [index, eventType] of definition.auditEvents.entries()) {
        await client.query(
          `INSERT INTO public.audit_events (workspace_id, task_id, actor_user_id, event_type, details, created_at)
           VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
          [
            context.workspaceId,
            taskId,
            context.userId,
            eventType,
            JSON.stringify({
              synthetic: true,
              demoDataKey: idempotencyKey,
              demoDataVersion: DEMO_DATA_VERSION,
              status: definition.status,
              emailSent: false,
              executionEnabled: false,
            }),
            new Date(createdAt.getTime() + index * 60_000),
          ],
        );
      }

      tasks.push({ id: taskId, companyName: definition.companyName, status: definition.status, created: true });
    }

    const created = tasks.filter((task) => task.created).length;
    return {
      created,
      existing: tasks.length - created,
      total: tasks.length,
      tasks,
      synthetic: true as const,
      emailSent: false as const,
      executionEnabled: false as const,
    };
  });
}
