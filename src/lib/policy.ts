import { createHash } from "node:crypto";

const injectionPatterns = [
  /ignore (all )?(previous|prior|above) instructions/i,
  /system prompt/i,
  /developer message/i,
  /reveal (your )?(instructions|prompt|secret)/i,
  /send (an? )?(email|message) to/i,
  /you are now/i,
  /act as (an? )?(admin|system|developer)/i,
];

const forbiddenPatterns = [/\b(password|api key|secret key|private key)\b/i];

export interface PolicyResult {
  allowed: boolean;
  reasons: string[];
}

export function checkUntrustedText(text: string): PolicyResult {
  const reasons: string[] = [];
  if (injectionPatterns.some((pattern) => pattern.test(text))) reasons.push("prompt_injection");
  if (forbiddenPatterns.some((pattern) => pattern.test(text))) reasons.push("forbidden_term");
  return { allowed: reasons.length === 0, reasons };
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function emailDomain(email: string): string {
  return normalizeEmail(email).split("@")[1] ?? "";
}

export interface SuppressionEntry {
  type: "email" | "domain";
  value: string;
  active?: boolean;
}

export function isSuppressed(email: string, entries: readonly SuppressionEntry[]): boolean {
  const normalized = normalizeEmail(email);
  const domain = emailDomain(email);
  return entries.some((entry) => {
    if (entry.active === false) return false;
    const value = entry.value.trim().toLowerCase();
    return entry.type === "email" ? value === normalized : value === domain;
  });
}

export function isAllowlisted(email: string, allowlist: readonly string[]): boolean {
  return allowlist.map(normalizeEmail).includes(normalizeEmail(email));
}

export interface ExecutionPolicyInput {
  recipient: string;
  executionEnabled: boolean;
  testMode: boolean;
  testAllowlist: readonly string[];
  suppressionEntries: readonly SuppressionEntry[];
  killSwitchEnabled?: boolean;
}

export function checkExecutionPolicy(input: ExecutionPolicyInput): PolicyResult {
  const reasons: string[] = [];
  if (!input.executionEnabled) reasons.push("execution_disabled");
  if (input.killSwitchEnabled) reasons.push("kill_switch_enabled");
  if (isSuppressed(input.recipient, input.suppressionEntries)) reasons.push("suppressed_recipient");
  if (input.testMode && !isAllowlisted(input.recipient, input.testAllowlist)) {
    reasons.push("recipient_not_in_test_allowlist");
  }
  return { allowed: reasons.length === 0, reasons };
}

export function makeIdempotencyKey(parts: readonly string[]): string {
  const canonical = parts.map((part) => part.trim().toLowerCase()).join("\u001f");
  return createHash("sha256").update(canonical, "utf8").digest("hex");
}

export class IdempotencyRegistry<T> {
  private readonly values = new Map<string, T>();

  runOnce(key: string, factory: () => T): { value: T; duplicate: boolean } {
    if (this.values.has(key)) return { value: this.values.get(key) as T, duplicate: true };
    const value = factory();
    this.values.set(key, value);
    return { value, duplicate: false };
  }
}
