import { describe, expect, it, vi } from "vitest";
import { apiError } from "@/lib/api-errors";
import { normalizeDatabaseUrl, safeDatabaseErrorCode } from "@/lib/db";

describe("database connection normalization", () => {
  it("removes channel binding only for Neon pooled endpoints and enforces TLS", () => {
    const pooled = new URL(normalizeDatabaseUrl(
      '"postgresql://user:pass@ep-example-pooler.c-9.us-east-2.aws.neon.tech/neondb?channel_binding=require"',
    ));
    expect(pooled.searchParams.get("channel_binding")).toBeNull();
    expect(pooled.searchParams.get("sslmode")).toBe("verify-full");

    const direct = new URL(normalizeDatabaseUrl(
      "postgresql://user:pass@ep-example.c-9.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require",
    ));
    expect(direct.searchParams.get("channel_binding")).toBe("require");
    expect(direct.searchParams.get("sslmode")).toBe("require");
  });

  it("exposes only bounded database error codes", async () => {
    expect(safeDatabaseErrorCode({ code: "42P01" })).toBe("42P01");
    expect(safeDatabaseErrorCode({ code: "ENOTFOUND" })).toBe("ENOTFOUND");
    expect(safeDatabaseErrorCode({ code: "postgresql://secret" })).toBeNull();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const response = apiError(Object.assign(new Error("relation missing"), { code: "42P01" }));
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: "internal_error",
      message: "Request failed [42P01]",
      errorCode: "42P01",
    });
    vi.restoreAllMocks();
  });
});
