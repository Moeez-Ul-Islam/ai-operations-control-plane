import { describe, expect, it } from "vitest";
import { bootstrapWorkspaceSlug, slugifyWorkspaceName } from "@/lib/workspace";

describe("workspace bootstrap helpers", () => {
  it("slugifies workspace names safely", () => {
    expect(slugifyWorkspaceName("Moeez's AI Ops!")).toBe("moeez-s-ai-ops");
    expect(slugifyWorkspaceName("!!!")).toBe("workspace");
  });

  it("creates a deterministic idempotent bootstrap slug per external user", () => {
    const claims = { externalAuthId: "user_123", email: "moeez@example.com", displayName: "Moeez Ul Islam" };
    expect(bootstrapWorkspaceSlug(claims)).toBe(bootstrapWorkspaceSlug(claims));
    expect(bootstrapWorkspaceSlug(claims)).toMatch(/^moeez-ul-islam-[a-f0-9]{8}$/);
    expect(bootstrapWorkspaceSlug({ ...claims, externalAuthId: "user_456" })).not.toBe(bootstrapWorkspaceSlug(claims));
  });
});
