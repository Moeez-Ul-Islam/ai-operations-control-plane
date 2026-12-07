import { describe, expect, it } from "vitest";
import { assertProductionEnv, getEnv } from "@/lib/env";

describe("env validation", () => {
  it("defaults to test mode with execution disabled", () => {
    const env = getEnv({});
    expect(env.TEST_MODE).toBe(true);
    expect(env.EXECUTION_ENABLED).toBe(false);
    expect(env.TEST_ALLOWLIST).toEqual([]);
    expect(env.NEXT_PUBLIC_NEON_AUTH_URL).toContain("ep-old-flower-be4wpspn");
    expect(env.NEON_AUTH_JWKS_URL).toContain("/.well-known/jwks.json");
  });

  it("parses allowlists and rejects invalid booleans", () => {
    const env = getEnv({ TEST_ALLOWLIST: "A@Example.com, b@example.com" });
    expect(env.TEST_ALLOWLIST).toEqual(["a@example.com", "b@example.com"]);
    expect(() => getEnv({ TEST_MODE: "yes" })).toThrow();
  });

  it("requires production secrets before launch", () => {
    expect(() => assertProductionEnv(getEnv({}))).toThrow(/DATABASE_URL/);
  });
});
