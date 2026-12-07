"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ApprovalActions, DataSourceBanner, DlqRetryAction, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell, StatusPill } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeApproval, normalizeTaskDetail, type TaskDetail } from "@/lib/dashboard";
import { demoAudit, demoTasks } from "@/lib/seed";

function seedDetail(id: string): TaskDetail | null {
  const task = demoTasks.find((item) => item.id === id);
  if (!task) return null;
  return normalizeTaskDetail({
    task,
    steps: [],
    evidence: [],
    approvals: [],
    deadLetterItems: task.status === "DLQ" ? [task] : [],
    audit: demoAudit.filter((event) => event.taskId === id),
  });
}

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const id = decodeURIComponent(params.id ?? "");
  const resource = useDashboardResource<TaskDetail | null>(
    `/api/tasks/${encodeURIComponent(id)}`,
    () => seedDetail(id),
    (payload) => normalizeTaskDetail(payload),
  );
  const detail = resource.data;
  const task = detail?.task;

  return (
    <Shell title={task?.company ?? "Task Detail"}>
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : !detail || !task ? (
        <EmptyState
          title="Task not found"
          body={resource.live
            ? "This task does not exist in your workspace."
            : "This task is not in seed data. Sign in with a configured database to load live workspace tasks."}
        />
      ) : (
        <>
          <section className="grid">
            <article className="card"><p className="muted">Status</p><StatusPill status={task.status} /></article>
            <article className="card"><p className="muted">Verifier score</p><div className="metric">{task.verifierScore ?? "—"}</div></article>
            <article className="card"><p className="muted">Contact</p><strong>{task.contact}</strong><br /><span className="muted">{task.email || "No email recorded"}</span></article>
            <article className="card"><p className="muted">Priority</p><div className="metric small-metric">{task.priority}</div></article>
          </section>

          <article className="card" style={{ marginTop: 18 }}>
            <h2>Task summary</h2>
            <p className="muted pre-wrap">{task.summary}</p>
            {task.draftSubject ? (
              <>
                <h2>Exact draft</h2>
                <p><strong>{task.draftSubject}</strong></p>
                <p className="muted pre-wrap">{task.draftBody}</p>
                {task.draftHash ? <p className="muted small">Draft hash: <code>{task.draftHash}</code></p> : null}
                {task.status === "AWAITING_APPROVAL" ? (
                  <ApprovalActions item={normalizeApproval(task)} live={resource.live} onDone={resource.refresh} />
                ) : null}
              </>
            ) : <p className="muted">No draft has been recorded for this task yet.</p>}
          </article>

          {detail.deadLetterItems.length > 0 ? (
            <section className="stack" style={{ marginTop: 18 }}>
              <h2>Dead-letter items</h2>
              {detail.deadLetterItems.map((item) => (
                <article className="card" key={item.id}>
                  <div className="task">
                    <span><strong>{item.failedStage}</strong><br /><span className="muted"><code>{item.reasonCode}</code> · {item.reasonMessage}</span></span>
                    <StatusPill status={item.status} />
                  </div>
                  <DlqRetryAction item={item} live={resource.live} onDone={resource.refresh} />
                </article>
              ))}
            </section>
          ) : null}

          <section className="grid" style={{ marginTop: 18 }}>
            <article className="card">
              <h2>Steps</h2>
              {detail.steps.length === 0 ? <p className="muted">No step records yet.</p> : (
                <ul className="plain-list">
                  {detail.steps.map((step, index) => (
                    <li key={String(step.id ?? index)}><strong>{String(step.stepName ?? "Step")}</strong> · {String(step.status ?? "unknown")}{step.errorMessage ? <><br /><span className="muted">{String(step.errorMessage)}</span></> : null}</li>
                  ))}
                </ul>
              )}
            </article>
            <article className="card">
              <h2>Evidence</h2>
              {detail.evidence.length === 0 ? <p className="muted">No evidence records yet.</p> : (
                <ul className="plain-list">
                  {detail.evidence.map((item, index) => (
                    <li key={String(item.id ?? index)}>
                      {String(item.claim ?? "Evidence")}
                      {item.sourceUrl ? <><br /><a className="text-link" href={String(item.sourceUrl)} target="_blank" rel="noreferrer">{String(item.sourceUrl)}</a></> : null}
                    </li>
                  ))}
                </ul>
              )}
            </article>
            <article className="card">
              <h2>Approval history</h2>
              {detail.approvals.length === 0 ? <p className="muted">No approval decisions recorded yet.</p> : (
                <ul className="plain-list">
                  {detail.approvals.map((item, index) => (
                    <li key={String(item.id ?? index)}><strong>{String(item.decision ?? "decision")}</strong>{item.decidedAt ? <span className="muted"> · {new Date(String(item.decidedAt)).toLocaleString("en-GB")}</span> : null}</li>
                  ))}
                </ul>
              )}
            </article>
          </section>

          <article className="card" style={{ marginTop: 18 }}>
            <h2>Task audit</h2>
            {detail.audit.length === 0 ? <p className="muted">No audit events for this task yet.</p> : (
              <ul className="plain-list">
                {detail.audit.map((event) => (
                  <li key={event.id}><code>{event.event}</code> <span className="muted">· {new Date(event.at).toLocaleString("en-GB")}</span></li>
                ))}
              </ul>
            )}
            <p><Link className="text-link" href="/tasks">Back to tasks</Link></p>
          </article>
        </>
      )}
    </Shell>
  );
}
