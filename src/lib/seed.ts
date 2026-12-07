import type { TaskState } from "./state-machine";

export const DEMO_NOTICE =
  "Local seed/demo data only while signed out or DATABASE_URL is not configured. Sign in to use Neon Auth and persistent workspace APIs.";

export interface DemoTask {
  id: string;
  company: string;
  contact: string;
  email: string;
  status: TaskState;
  priority: "low" | "medium" | "high";
  verifierScore?: number;
  updatedAt: string;
  summary: string;
  draftSubject?: string;
  draftBody?: string;
}

export const demoTasks: DemoTask[] = [
  {
    id: "demo-task-awaiting-approval",
    company: "BrightPath Dental (synthetic)",
    contact: "Sarah Miller",
    email: "sarah@brightpathdental.example",
    status: "AWAITING_APPROVAL",
    priority: "high",
    verifierScore: 92,
    updatedAt: "2026-12-07T10:17:00.000Z",
    summary: "Evidence, policy and verifier checks passed. Exact draft is waiting for human approval.",
    draftSubject: "Simplify after-hours calls and follow-ups",
    draftBody: "Synthetic draft. No real email will be sent from this local seed record.",
  },
  {
    id: "demo-task-dlq",
    company: "Example Clinic (synthetic)",
    contact: "Alex Example",
    email: "alex@example.example",
    status: "DLQ",
    priority: "medium",
    verifierScore: 41,
    updatedAt: "2026-12-07T09:40:00.000Z",
    summary: "Low verifier quality routed the task to the dead-letter queue for review.",
  },
  {
    id: "demo-task-completed",
    company: "Demo Dental (synthetic)",
    contact: "Jamie Demo",
    email: "jamie@demo.example",
    status: "COMPLETED",
    priority: "low",
    verifierScore: 88,
    updatedAt: "2026-12-06T16:20:00.000Z",
    summary: "Simulated execution completed and reconciled. Email sent: false.",
  },
];

export const demoAudit = [
  { id: "audit-1", event: "task_received", taskId: demoTasks[0].id, at: "2026-12-07T10:10:00.000Z" },
  { id: "audit-2", event: "verification_passed", taskId: demoTasks[0].id, at: "2026-12-07T10:16:00.000Z" },
  { id: "audit-3", event: "dead_letter_routed", taskId: demoTasks[1].id, at: "2026-12-07T09:40:00.000Z" },
  { id: "audit-4", event: "execution_simulated", taskId: demoTasks[2].id, at: "2026-12-06T16:20:00.000Z" },
];
