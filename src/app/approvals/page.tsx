"use client";

import Link from "next/link";
import { ApprovalActions, DataSourceBanner, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell, StatusPill } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeApproval } from "@/lib/dashboard";
import { demoTasks } from "@/lib/seed";

export default function ApprovalsPage() {
  const resource = useDashboardResource(
    "/api/approvals",
    () => demoTasks.filter((task) => task.status === "AWAITING_APPROVAL").map(normalizeApproval),
    (payload) => (Array.isArray(payload.approvals) ? payload.approvals.map(normalizeApproval) : []),
  );
  return (
    <Shell title="Approval Inbox" description="Decide only the exact draft shown. Nothing is sent without your approval.">
      <DataSourceBanner resource={resource} />
      <p className="intro-note">Approval records an outbox event with execution disabled. No real email is sent.</p>
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : resource.data.length === 0 ? (
        <EmptyState title="Nothing awaiting approval" body={resource.live ? "No live drafts are waiting for a decision in this workspace." : "No seed drafts are waiting for approval."} />
      ) : (
        <div className="stack">
          {resource.data.map((item) => (
            <article className="card" key={`${item.id}-${item.draftId ?? "seed"}`}>
              <div className="task">
                <span>
                  <strong>{item.draftSubject || "Draft awaiting approval"}</strong><br />
                  <span className="muted">{item.company} · {item.recipient || item.email} · Verifier {item.verifierScore ?? "—"}/100</span>
                </span>
                <StatusPill status={item.status} />
              </div>
              {item.draftBody ? <div className="draft-box"><h3>Exact draft</h3><p className="muted pre-wrap" style={{ margin: 0 }}>{item.draftBody}</p></div> : null}
              {item.draftHash ? <p className="hash-line"><span>Exact draft hash</span><code>{item.draftHash}</code></p> : null}
              <p><Link className="text-link" href={`/tasks/${item.id}`}>Open task detail</Link></p>
              <ApprovalActions item={item} live={resource.live} onDone={resource.refresh} />
            </article>
          ))}
        </div>
      )}
    </Shell>
  );
}
