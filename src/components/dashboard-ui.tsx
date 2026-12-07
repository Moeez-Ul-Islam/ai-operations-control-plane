"use client";

import { useEffect, useState, type ReactNode } from "react";
import { buildApprovalPayload, buildDlqRetryPayload, sourceNotice, type ApprovalItem, type DeadLetterItem } from "@/lib/dashboard";
import { authenticatedFetch, getNeonAccessToken } from "@/lib/neon/browser";
import type { DashboardResource } from "./use-dashboard-data";
import Link from "next/link";
import type { DashboardTask } from "@/lib/dashboard";
import { Icon, StatusPill } from "./shell";

export function DataSourceBanner<T>({ resource }: { resource: DashboardResource<T> }) {
  const notice = sourceNotice({
    source: resource.source,
    authenticated: resource.authenticated,
    databaseConfigured: resource.databaseConfigured,
    workspaceName: resource.workspaceName,
    error: resource.source === "database" ? null : resource.error,
  });
  return (
    <div className={`source-banner ${resource.live ? "is-live" : "is-seed"}`} role="status">
      <span className="dot" aria-hidden="true" /><strong>{resource.loading ? "Loading" : resource.live ? "Live" : "Seed fallback"}</strong>
      <span className="source-text">{notice}</span>
      <button type="button" className="ghost-button" onClick={resource.refresh} disabled={resource.loading}>
        Refresh
      </button>
    </div>
  );
}

export function LoadingCards() {
  return (
    <div className="stack" aria-busy="true" aria-label="Loading dashboard data">
      {[0, 1, 2].map((item) => <div className="card skeleton" key={item} />)}
    </div>
  );
}

export function EmptyState({ title, body, children }: { title: string; body: string; children?: ReactNode }) {
  return (
    <article className="card empty-state">
      <div className="empty-icon"><Icon name="inbox" size={22} /></div>
      <h2>{title}</h2>
      <p className="muted">{body}</p>
      {children}
    </article>
  );
}

async function postJson(path: string, payload: unknown) {
  const response = await authenticatedFetch(path, { method: "POST", body: JSON.stringify(payload) });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message || body.error || `Request failed (${response.status})`);
  return body;
}

export function DemoDataButton({ onDone }: { onDone?: () => void }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getNeonAccessToken()
      .then((token) => { if (!cancelled) setSignedIn(Boolean(token)); })
      .catch(() => { if (!cancelled) setSignedIn(false); });
    return () => { cancelled = true; };
  }, []);

  async function addDemoData() {
    setBusy(true);
    setMessage("");
    setFailed(false);
    try {
      const result = await postJson("/api/demo-data", {});
      setMessage(result.created > 0
        ? "Synthetic demo data added to this workspace. No real email was sent."
        : "Demo data is already in this workspace. Nothing was duplicated.");
      onDone?.();
    } catch (error) {
      setFailed(true);
      setMessage(error instanceof Error ? error.message : "Could not add demo data.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="demo-data-block">
      <div className="actions">
        <button type="button" disabled={busy || signedIn !== true} onClick={() => void addDemoData()}>
          {busy ? "Adding demo data..." : "Add demo data"}
        </button>
      </div>
      <p className="muted small demo-data-note">
        {signedIn === false
          ? "Sign in to add clearly synthetic demo records to your workspace."
          : "Adds clearly synthetic tasks, drafts, charts data, a DLQ item and audit events. Safe to click again, it will not duplicate."}
      </p>
      {message ? <p className="notice-box" role={failed ? "alert" : "status"}>{message}</p> : null}
    </div>
  );
}

export function ApprovalActions({ item, live, onDone }: { item: ApprovalItem; live: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState<"approved" | "rejected" | null>(null);
  const [message, setMessage] = useState("");
  const canAct = live && Boolean(buildApprovalPayload(item, "approved"));

  async function act(decision: "approved" | "rejected") {
    const payload = buildApprovalPayload(item, decision);
    if (!payload) { setMessage("Exact draft hash is unavailable, so this cannot be decided safely."); return; }
    setBusy(decision);
    setMessage("");
    try {
      const result = await postJson("/api/approvals", payload);
      setMessage(decision === "approved"
        ? `Approved exact draft. Next status: ${result.nextStatus ?? "recorded"}. No real email was sent.`
        : `Rejected exact draft. Next status: ${result.nextStatus ?? "recorded"}.`);
      onDone();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Approval action failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="action-block">
      <div className="actions">
        <button type="button" disabled={!canAct || busy !== null} onClick={() => void act("approved")}>
          {busy === "approved" ? "Approving..." : "Approve exact draft"}
        </button>
        <button type="button" className="danger" disabled={!canAct || busy !== null} onClick={() => void act("rejected")}>
          {busy === "rejected" ? "Rejecting..." : "Reject"}
        </button>
      </div>
      {!live ? <p className="muted small">Seed fallback is read-only. Sign in with a configured database to decide a live draft.</p> : null}
      {live && !canAct ? <p className="muted small">Draft ID or exact hash is missing, so actions stay disabled.</p> : null}
      {message ? <p className="notice-box" role="status">{message}</p> : null}
    </div>
  );
}

export function DlqRetryAction({ item, live, onDone }: { item: DeadLetterItem; live: boolean; onDone: () => void }) {
  const [reason, setReason] = useState("Safe replay approved from dashboard after review.");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const canAct = live && item.status === "open" && Boolean(buildDlqRetryPayload(item, reason));

  async function retry() {
    const payload = buildDlqRetryPayload(item, reason);
    if (!payload) { setMessage("A retry reason is required."); return; }
    setBusy(true);
    setMessage("");
    try {
      const result = await postJson("/api/dlq/retry", payload);
      setMessage(`Retry approved. Task status: ${result.nextStatus ?? "QUEUED"}. No real email was sent.`);
      onDone();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "DLQ retry failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="action-block">
      <label className="field-label">
        Retry reason
        <input value={reason} onChange={(event) => setReason(event.target.value)} disabled={!live || busy} />
      </label>
      <div className="actions">
        <button type="button" disabled={!canAct || busy} onClick={() => void retry()}>
          {busy ? "Approving retry..." : "Approve safe retry"}
        </button>
      </div>
      {!live ? <p className="muted small">Seed fallback is read-only. Sign in with a configured database to retry a live item.</p> : null}
      {live && item.status !== "open" ? <p className="muted small">This item is {item.status}, so retry is disabled.</p> : null}
      {message ? <p className="notice-box" role="status">{message}</p> : null}
    </div>
  );
}


function initials(name: string) {
  return name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "AI";
}

export function TaskRow({ task, meta }: { task: DashboardTask; meta?: string }) {
  return (
    <Link className="task-row" href={`/tasks/${task.id}`}>
      <span className="avatar" aria-hidden="true">{initials(task.company)}</span>
      <span className="task-main">
        <span className="task-title" style={{ display: "block" }}>{task.company}</span>
        <span className="task-meta" style={{ display: "block" }}>{meta ?? task.summary}</span>
      </span>
      <span className="task-side">
        <span className="priority">{task.priority} priority</span>
        <StatusPill status={task.status} />
        <svg className="chevron" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </span>
    </Link>
  );
}
