import { describe, expect, it } from "vitest";
import { checkApproval, hashDraft, verifyDraftHash } from "@/lib/approval";

const draft = {
  taskId: "task-1",
  recipient: "Sarah@Example.com",
  subject: "Hello",
  body: "Exact approved body",
};

describe("approval hashing", () => {
  it("creates a stable SHA-256 hash", () => {
    expect(hashDraft(draft)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashDraft(draft)).toBe(hashDraft({ ...draft, recipient: "sarah@example.com" }));
    expect(verifyDraftHash(draft, hashDraft(draft))).toBe(true);
  });

  it("detects edited drafts", () => {
    expect(verifyDraftHash({ ...draft, body: "Edited body" }, hashDraft(draft))).toBe(false);
  });

  it("blocks expired approvals", () => {
    const result = checkApproval({
      ...draft,
      approvedHash: hashDraft(draft),
      expiresAt: new Date("2026-01-01T00:00:00Z"),
      now: new Date("2026-01-02T00:00:00Z"),
    });
    expect(result).toEqual({ ok: false, reason: "approval_expired" });
  });
});
