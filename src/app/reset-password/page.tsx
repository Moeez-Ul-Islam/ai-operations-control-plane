"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AuthShell } from "@/components/shell";
import { neonClient } from "@/lib/neon/browser";

export default function ResetPasswordPage() {
  const [token, setToken] = useState<string | null>(null);
  const [tokenChecked, setTokenChecked] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const resetToken = params.get("token");
    const error = params.get("error");

    if (!resetToken || resetToken === "INVALID_TOKEN" || error) {
      setToken(null);
      setMessage("This password reset link is missing, invalid, or expired. Request a new reset link from the login page.");
    } else {
      setToken(resetToken);
    }
    setTokenChecked(true);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();

    if (!token) {
      setMessage("This password reset link is missing, invalid, or expired. Request a new reset link from the login page.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage("The new passwords do not match.");
      return;
    }

    setBusy(true);
    setMessage("Resetting password...");
    try {
      const result = await Promise.race([
        neonClient.auth.resetPassword({ newPassword, token }),
        new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error("Request timed out. Please try again.")), 20000)),
      ]);
      if (result.error) {
        const detail = result.error.message || result.error.code || "";
        if (/invalid|expired|token/i.test(detail)) {
          throw new Error("This password reset link is invalid or expired. Request a new reset link from the login page.");
        }
        throw new Error(detail || `Password reset failed (${result.error.status || "unknown status"}).`);
      }

      setComplete(true);
      setMessage("Your password has been reset successfully. You can now sign in with your new password.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Password reset failed. Please request a new reset link and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell>
      <section className="card login-card">
        <p className="eyebrow">Neon Auth</p>
        <h1>Reset password</h1>
        <p className="muted">Choose a new password for your account.</p>

        {complete ? (
          <p className="notice-box">
            {message} <Link className="text-link" href="/login">Go to login</Link>
          </p>
        ) : (
          <form className="login-form" onSubmit={submit}>
            <label>
              New password
              <input
                type="password"
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                autoComplete="new-password"
                disabled={!tokenChecked || !token || busy}
              />
            </label>
            <label>
              Confirm new password
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                disabled={!tokenChecked || !token || busy}
              />
            </label>
            <div className="actions">
              <button type="submit" disabled={!tokenChecked || !token || busy}>
                {busy ? "Working..." : "Reset password"}
              </button>
            </div>
            <p className="auth-switch"><Link className="text-link" href="/login">Back to login</Link></p>
          </form>
        )}

        {message && !complete ? <p className="notice-box" role="status">{message}</p> : null}
      </section>
    </AuthShell>
  );
}
