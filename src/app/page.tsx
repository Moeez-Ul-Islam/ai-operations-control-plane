"use client";

import Link from "next/link";
import { DataSourceBanner, EmptyState, LoadingCards, TaskRow } from "@/components/dashboard-ui";
import { Icon, Shell } from "@/components/shell";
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
  const metrics = [
    { label: resource.live ? "Workspace tasks" : "Seed tasks", value: counts.total, help: "Across every workflow state", icon: "tasks" as const },
    { label: "Awaiting approval", value: counts.awaitingApproval, help: "Exact drafts need a human decision", icon: "inbox" as const },
    { label: "Dead-letter queue", value: counts.deadLetter, help: "Isolated for review and safe retry", icon: "alert" as const },
    { label: "Real execution", value: "Off", help: "Test mode. No real email is sent", icon: "shield" as const },
  ];
  return (
    <Shell title="Overview" description="Workspace health, approval pressure and failed work at a glance.">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : (
        <>
          <section className="kpi-grid" aria-label="Workspace summary">
            {metrics.map((metric) => (
              <article className="card metric-card" key={metric.label}>
                <div className="metric-top">
                  <span className="metric-label">{metric.label}</span>
                  <span className="metric-icon"><Icon name={metric.icon} size={18} /></span>
                </div>
                <div className="metric">{metric.value}</div>
                <p className="metric-help">{metric.help}</p>
              </article>
            ))}
          </section>

          <div className="section-head">
            <div>
              <h2>{resource.live ? "Recent workspace tasks" : "Seed tasks"}</h2>
              <p>{resource.live ? "Latest tasks in this workspace." : "Clearly labelled synthetic records for preview."}</p>
            </div>
            <Link className="text-link" href="/tasks">View all tasks</Link>
          </div>
          {resource.data.length === 0 ? (
            <EmptyState title="No tasks yet" body={resource.live ? "This workspace has no tasks yet. New tasks will appear here after intake." : "No seed tasks are available."} />
          ) : (
            <section className="panel-list" aria-label="Recent tasks">
              {resource.data.map((task) => <TaskRow task={task} key={task.id} />)}
            </section>
          )}
        </>
      )}
    </Shell>
  );
}
