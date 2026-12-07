import { describe, expect, it } from "vitest";
import {
  buildApprovalPayload,
  buildDlqRetryPayload,
  normalizeApproval,
  normalizeAuditItem,
  normalizeDeadLetterItem,
  normalizeTask,
  normalizeTaskDetail,
  sourceNotice,
  summarizeTasks,
} from "@/lib/dashboard";

const hash = "a".repeat(64);

describe("dashboard normalization", () => {
  it("normalizes live database task rows", () => {
    const task = normalizeTask({
      id: "task-1", companyName: "BrightPath Dental", contactName: "Sarah Miller",
      contactEmail: "sarah@example.com", status: "AWAITING_APPROVAL", priority: "high",
      offer: "After-hours follow-up", draft: { id: "draft-1", subject: "Hello", body: "Body", draftHash: hash, verifierScore: 92 },
    });
    expect(task).toMatchObject({ company: "BrightPath Dental", contact: "Sarah Miller", draftId: "draft-1", draftHash: hash, verifierScore: 92 });
  });

  it("normalizes seed tasks, approvals, DLQ and audit rows", () => {
    const seed = { id: "demo-1", company: "Demo (synthetic)", contact: "Alex", email: "alex@example.example", status: "DLQ", priority: "medium", summary: "Low quality" };
    expect(normalizeTask(seed).company).toContain("synthetic");
    expect(normalizeApproval(seed).draftHash).toBeNull();
    expect(normalizeDeadLetterItem(seed)).toMatchObject({ taskId: "demo-1", status: "open", reasonCode: "seed_demo" });
    expect(normalizeAuditItem({ id: "a1", eventType: "task_created", taskId: "t1", createdAt: "2026-12-07T00:00:00Z" }).event).toBe("task_created");
  });

  it("normalizes task detail and rejects missing tasks", () => {
    expect(normalizeTaskDetail({ task: null })).toBeNull();
    const detail = normalizeTaskDetail({
      task: { id: "t1", companyName: "Clinic", status: "QUEUED" },
      steps: [{ id: "s1" }], evidence: [], approvals: [], deadLetterItems: [], audit: [],
    });
    expect(detail?.task.company).toBe("Clinic");
    expect(detail?.steps).toHaveLength(1);
  });

  it("summarizes overview counts", () => {
    const tasks = ["AWAITING_APPROVAL", "DLQ", "COMPLETED", "QUEUED"].map((status, index) =>
      normalizeTask({ id: String(index), status, company: "C" }));
    expect(summarizeTasks(tasks)).toEqual({ total: 4, awaitingApproval: 1, deadLetter: 1, completed: 1 });
  });
});

describe("dashboard source labelling and actions", () => {
  it("labels live, signed-out seed, signed-in no-DB seed and API-error seed distinctly", () => {
    expect(sourceNotice({ source: "database", workspaceName: "Moeez" })).toContain("Live workspace data for Moeez");
    expect(sourceNotice({ source: "local-seed-demo", authenticated: false })).toContain("Signed out");
    expect(sourceNotice({ source: "local-seed-demo", authenticated: true, databaseConfigured: false })).toContain("DATABASE_URL is not configured");
    expect(sourceNotice({ source: "local-seed-demo", error: "boom" })).toContain("Live API unavailable (boom)");
  });

  it("builds exact-draft approval payloads only with a valid hash", () => {
    expect(buildApprovalPayload({ id: "t1", draftId: "d1", draftHash: hash }, "approved"))
      .toEqual({ taskId: "t1", draftId: "d1", decision: "approved", draftHash: hash });
    expect(buildApprovalPayload({ id: "t1", draftId: null, draftHash: hash }, "approved")).toBeNull();
    expect(buildApprovalPayload({ id: "t1", draftId: "d1", draftHash: "nope" }, "rejected")).toBeNull();
  });

  it("requires a DLQ retry reason", () => {
    expect(buildDlqRetryPayload({ id: "dlq-1" }, " reviewed ")).toEqual({ deadLetterItemId: "dlq-1", reason: "reviewed" });
    expect(buildDlqRetryPayload({ id: "dlq-1" }, " ")).toBeNull();
  });
});
