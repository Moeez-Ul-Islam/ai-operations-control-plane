import { createClient } from "@neondatabase/neon-js";

export const neonAuthUrl =
  process.env.NEXT_PUBLIC_NEON_AUTH_URL ||
  "https://ep-old-flower-be4wpspn.neonauth.c-9.us-east-2.aws.neon.tech/neondb/auth";
export const neonDataApiUrl =
  process.env.NEXT_PUBLIC_NEON_DATA_API_URL ||
  "https://ep-old-flower-be4wpspn.apirest.c-9.us-east-2.aws.neon.tech/neondb/rest/v1";

export const neonClient = createClient({
  auth: { url: neonAuthUrl },
  dataApi: { url: neonDataApiUrl },
});

export async function getNeonAccessToken(): Promise<string | null> {
  const session = await neonClient.auth.getSession();
  return session.data?.session?.token ?? null;
}

export async function authenticatedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = await getNeonAccessToken();
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  return fetch(input, { ...init, headers });
}
