"use client";

import Link from "next/link";
import { DataSourceBanner, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell, StatusPill } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeTask, summarizeTasks } from "@/lib/dashboard";
import { demoTasks } from "@/lib/seed";

export default function OverviewPage() {
  const resource = useDashboardResource(
    "/api/tasks",
    () => demoTasks.map(normalizeTask),
    (payload) => (Array.isArray(payload.tasks) ? payload.tasks.map(normalizeTask) : []),
  );
  const counts = summarizeTasks(resource.data);
  return (
    <Shell title="Overview">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : (
        <>
          <section className="grid">
            <article className="card"><div className="metric">{counts.total}</div><p className="muted">{resource.live ? "Workspace tasks" : "Seed tasks"}</p></article>
            <article className="card"><div className="metric">{counts.awaitingApproval}</div><p className="muted">Awaiting exact approval</p></article>
            <article className="card"><div className="metric">{counts.deadLetter}</div><p className="muted">Tasks in dead-letter queue</p></article>
            <article className="card"><div className="metric">Off</div><p className="muted">Real execution is disabled by default</p></article>
          </section>
          <section className="stack" style={{ marginTop: 22 }}>
            {resource.data.length === 0 ? (
              <EmptyState title="No tasks yet" body={resource.live ? "This workspace has no tasks yet. New tasks will appear here after intake." : "No seed tasks are available."} />
            ) : resource.data.map((task) => (
              <Link className="card task" href={`/tasks/${task.id}`} key={task.id}>
                <span><strong>{task.company}</strong><br /><span className="muted">{task.summary}</span></span>
                <StatusPill status={task.status} />
              </Link>
            ))}
          </section>
        </>
      )}
    </Shell>
  );
}
