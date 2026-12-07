import { describe, expect, it } from "vitest";
import { bearerToken, parseAuthClaims } from "@/lib/auth";

describe("Neon auth claims", () => {
  it("parses subject, normalized email, name and role", () => {
    expect(parseAuthClaims({ sub: "user_123", email: "Moeez@Example.com", name: " Moeez ", role: "authenticated", iss: "issuer", exp: 123 }))
      .toEqual({ externalAuthId: "user_123", email: "moeez@example.com", displayName: "Moeez", role: "authenticated", issuer: "issuer", audience: undefined, expiresAt: 123 });
  });

  it("fails closed without subject or valid email", () => {
    expect(() => parseAuthClaims({ email: "a@example.com" })).toThrow(/subject/);
    expect(() => parseAuthClaims({ sub: "user_123", email: "not-an-email" })).toThrow(/email/);
  });

  it("extracts bearer tokens only", () => {
    expect(bearerToken(new Request("http://localhost", { headers: { authorization: "Bearer abc.def.ghi" } }))).toBe("abc.def.ghi");
    expect(bearerToken(new Request("http://localhost", { headers: { authorization: "Basic abc" } }))).toBeNull();
  });
});
