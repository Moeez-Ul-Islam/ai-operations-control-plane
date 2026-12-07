import { createHash, timingSafeEqual } from "node:crypto";

export interface DraftPayload {
  taskId: string;
  recipient: string;
  subject: string;
  body: string;
}

function canonicalDraft(payload: DraftPayload): string {
  return JSON.stringify({
    taskId: payload.taskId.trim(),
    recipient: payload.recipient.trim().toLowerCase(),
    subject: payload.subject.trim(),
    body: payload.body.replace(/\r\n/g, "\n").trim(),
  });
}

export function hashDraft(payload: DraftPayload): string {
  return createHash("sha256").update(canonicalDraft(payload), "utf8").digest("hex");
}

export function verifyDraftHash(payload: DraftPayload, expectedHash: string): boolean {
  const actual = Buffer.from(hashDraft(payload), "hex");
  let expected: Buffer;
  try {
    expected = Buffer.from(expectedHash, "hex");
  } catch {
    return false;
  }
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export interface ApprovalCheckInput extends DraftPayload {
  approvedHash: string;
  expiresAt: Date;
  now?: Date;
}

export type ApprovalCheck =
  | { ok: true }
  | { ok: false; reason: "hash_mismatch" | "approval_expired" };

export function checkApproval(input: ApprovalCheckInput): ApprovalCheck {
  if (!verifyDraftHash(input, input.approvedHash)) return { ok: false, reason: "hash_mismatch" };
  if (input.expiresAt.getTime() <= (input.now ?? new Date()).getTime()) {
    return { ok: false, reason: "approval_expired" };
  }
  return { ok: true };
}
