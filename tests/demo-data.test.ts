import { describe, expect, it } from "vitest";
import { hashDraft, verifyDraftHash } from "@/lib/approval";
import {
  DEMO_TASK_DEFINITIONS,
  demoLeadKey,
  demoTaskIdempotencyKey,
} from "@/lib/demo-data";

describe("live demo data definitions", () => {
  it("covers approval, in-progress, completed, DLQ and closed states", () => {
    expect(DEMO_TASK_DEFINITIONS).toHaveLength(6);
    const byStatus = (status: string) => DEMO_TASK_DEFINITIONS.filter((task) => task.status === status).length;
    expect(byStatus("AWAITING_APPROVAL")).toBe(2);
    expect(byStatus("RESEARCHING")).toBe(1);
    expect(byStatus("COMPLETED")).toBe(1);
    expect(byStatus("DLQ")).toBe(1);
    expect(byStatus("CLOSED")).toBe(1);
  });

  it("varies priorities evenly for charts", () => {
    const count = (priority: string) => DEMO_TASK_DEFINITIONS.filter((task) => task.priority === priority).length;
    expect(count("high")).toBe(2);
    expect(count("medium")).toBe(2);
    expect(count("low")).toBe(2);
  });

  it("labels every record synthetic and uses only .example contacts", () => {
    for (const task of DEMO_TASK_DEFINITIONS) {
      expect(task.companyName).toContain("(synthetic)");
      expect(task.contactEmail.endsWith(".example")).toBe(true);
      expect(task.websiteUrl.endsWith(".example")).toBe(true);
      expect(task.evidence.length).toBeGreaterThan(0);
      expect(task.steps.length).toBeGreaterThan(0);
      expect(task.auditEvents.length).toBeGreaterThan(0);
      for (const evidence of task.evidence) {
        expect(new URL(evidence.sourceUrl).hostname.endsWith(".example")).toBe(true);
      }
    }
  });

  it("has stable unique idempotency keys for repeat clicks", () => {
    const taskKeys = DEMO_TASK_DEFINITIONS.map(demoTaskIdempotencyKey);
    const leadKeys = DEMO_TASK_DEFINITIONS.map(demoLeadKey);
    expect(new Set(taskKeys).size).toBe(DEMO_TASK_DEFINITIONS.length);
    expect(new Set(leadKeys).size).toBe(DEMO_TASK_DEFINITIONS.length);
    expect(demoTaskIdempotencyKey(DEMO_TASK_DEFINITIONS[0])).toBe(taskKeys[0]);
    expect(taskKeys[0]).toContain("demo-data:v1:");
  });

  it("gives awaiting drafts verifier, evidence and policy passes with real hashes", () => {
    const awaiting = DEMO_TASK_DEFINITIONS.filter((task) => task.status === "AWAITING_APPROVAL");
    for (const task of awaiting) {
      expect(task.draft).toBeDefined();
      expect(task.draft!.verifierScore).toBeGreaterThanOrEqual(80);
      expect(task.draft!.evidenceSupported).toBe(true);
      expect(task.draft!.policyCompliant).toBe(true);
      const payload = {
        taskId: "00000000-0000-4000-8000-000000000001",
        recipient: task.contactEmail,
        subject: task.draft!.subject,
        body: task.draft!.body,
      };
      const hash = hashDraft(payload);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      expect(verifyDraftHash(payload, hash)).toBe(true);
    }
  });

  it("keeps the DLQ demo below threshold with an open-item definition", () => {
    const dlq = DEMO_TASK_DEFINITIONS.find((task) => task.status === "DLQ");
    expect(dlq?.draft?.verifierScore).toBeLessThan(60);
    expect(dlq?.draft?.evidenceSupported).toBe(false);
    expect(dlq?.deadLetter?.reasonCode).toBe("verifier_below_threshold");
  });
});
