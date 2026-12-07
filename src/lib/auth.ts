import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { getEnv } from "./env";

export interface AuthClaims {
  externalAuthId: string;
  email: string;
  displayName?: string;
  role?: string;
  issuer?: string;
  audience?: string | string[];
  expiresAt?: number;
}

export class AuthError extends Error {
  status = 401;
  code = "unauthorized";
}

export function parseAuthClaims(payload: JWTPayload): AuthClaims {
  const externalAuthId = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const rawEmail = typeof payload.email === "string" ? payload.email : "";
  const email = rawEmail.trim().toLowerCase();
  if (!externalAuthId) throw new AuthError("Neon JWT is missing subject");
  if (!email || !email.includes("@")) throw new AuthError("Neon JWT is missing a valid email");
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const role = typeof payload.role === "string" ? payload.role : undefined;
  return {
    externalAuthId,
    email,
    displayName: name || undefined,
    role,
    issuer: typeof payload.iss === "string" ? payload.iss : undefined,
    audience: payload.aud,
    expiresAt: payload.exp,
  };
}

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;
let jwksUrl: string | undefined;

function getJwks() {
  const env = getEnv();
  const url = env.NEON_AUTH_JWKS_URL || `${env.NEXT_PUBLIC_NEON_AUTH_URL.replace(/\/$/, "")}/.well-known/jwks.json`;
  if (!jwks || jwksUrl !== url) {
    jwks = createRemoteJWKSet(new URL(url));
    jwksUrl = url;
  }
  return jwks;
}

export async function verifyNeonJwt(token: string): Promise<AuthClaims> {
  const env = getEnv();
  const authUrl = env.NEXT_PUBLIC_NEON_AUTH_URL.replace(/\/$/, "");
  const issuers = [authUrl, new URL(authUrl).origin];
  try {
    const { payload } = await jwtVerify(token, getJwks(), { issuer: issuers });
    return parseAuthClaims(payload);
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Invalid or expired Neon JWT");
  }
}

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

export async function requireAuth(request: Request): Promise<AuthClaims> {
  const token = bearerToken(request);
  if (!token) throw new AuthError("Missing bearer token");
  return verifyNeonJwt(token);
}

export async function optionalAuth(request: Request): Promise<AuthClaims | null> {
  const token = bearerToken(request);
  if (!token) return null;
  return verifyNeonJwt(token);
}
