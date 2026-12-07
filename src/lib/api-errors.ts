import { NextResponse } from "next/server";
import { AuthError } from "./auth";
import { isDatabaseConfigured } from "./env";

export function databaseNotConfigured() {
  return NextResponse.json(
    { error: "database_not_configured", message: "Persistence requires DATABASE_URL and authenticated workspace context." },
    { status: 503 },
  );
}

export function apiError(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
  }
  const maybe = error as { status?: unknown; code?: unknown; message?: unknown };
  if (typeof maybe?.status === "number") {
    return NextResponse.json(
      { error: typeof maybe.code === "string" ? maybe.code : "request_failed", message: typeof maybe.message === "string" ? maybe.message : "Request failed" },
      { status: maybe.status },
    );
  }
  console.error(error);
  return NextResponse.json({ error: "internal_error", message: "Request failed" }, { status: 500 });
}

export function requireDatabase() {
  return isDatabaseConfigured() ? null : databaseNotConfigured();
}
