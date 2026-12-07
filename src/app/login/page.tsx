"use client";

import { useState } from "react";
import { authenticatedFetch, neonClient } from "@/lib/neon/browser";

export default function LoginPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [workspaceName, setWorkspaceName] = useState("");
  const [mode, setMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("Working...");
    try {
      const authPromise = mode === "sign-up"
        ? neonClient.auth.signUp.email({ name: name || email.split("@")[0], email, password })
        : neonClient.auth.signIn.email({ email, password });
      const result = await Promise.race([
        authPromise,
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Request timed out. Please try again.")), 20000)),
      ]) as Awaited<ReturnType<typeof neonClient.auth.signIn.email>>;
      if (result.error) throw new Error(result.error.message || result.error.code || `Authentication failed (${result.error.status || "unknown status"}).`);

      const bootstrap = await authenticatedFetch("/api/workspace/bootstrap", {
        method: "POST",
        body: JSON.stringify(workspaceName ? { workspaceName } : {}),
      });
      const payload = await bootstrap.json().catch(() => ({}));
      if (!bootstrap.ok) {
        setMessage(payload.message || "Signed in, but workspace bootstrap is not available yet. Dashboard will show labelled seed data until DATABASE_URL is configured.");
        return;
      }
      setMessage(`Workspace ready: ${payload.workspaceName || "Workspace"}`);
      window.location.href = "/";
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function forgotPassword() {
    if (!email.trim()) {
      setMessage("Enter your email address first, then choose Forgot password.");
      return;
    }

    setBusy(true);
    setMessage("Sending password reset email...");
    try {
      const result = await Promise.race([
        neonClient.auth.requestPasswordReset({
          email: email.trim(),
          redirectTo: `${window.location.origin}/reset-password`,
        }),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Request timed out. Please try again.")), 20000)),
      ]);
      if (result.error) {
        throw new Error(result.error.message || result.error.code || `Password reset request failed (${result.error.status || "unknown status"}).`);
      }
      setMessage("If an account exists for this email, a password reset link has been sent. Check your inbox and spam folder.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Password reset request failed. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-shell">
      <section className="card login-card">
        <p className="eyebrow">Neon Auth</p>
        <h1>{mode === "sign-in" ? "Welcome back." : "Create your account."}</h1>
        <p className="muted">Sign in to bootstrap your workspace. Signed-out dashboard pages keep showing clearly labelled seed/demo data.</p>
        <form className="login-form" onSubmit={submit}>
          {mode === "sign-up" ? (
            <label>Name<input value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" /></label>
          ) : null}
          <label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" placeholder="you@example.com" /></label>
          <label>Password<input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "sign-in" ? "current-password" : "new-password"} /></label>
          <label>Workspace name <span className="muted">(optional, first sign-in only)</span><input value={workspaceName} onChange={(event) => setWorkspaceName(event.target.value)} placeholder="My Workspace" /></label>
          <div className="actions">
            <button type="submit" disabled={busy}>{busy ? "Working..." : mode === "sign-in" ? "Sign in" : "Create account"}</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => setMode(mode === "sign-in" ? "sign-up" : "sign-in")}>
              {mode === "sign-in" ? "Create account" : "Use sign in"}
            </button>
            {mode === "sign-in" ? (
              <button type="button" className="secondary" disabled={busy} onClick={forgotPassword}>
                Forgot password
              </button>
            ) : null}
          </div>
        </form>
        {message ? <p className="notice-box">{message}</p> : null}
      </section>
    </main>
  );
}
