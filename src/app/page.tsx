"use client";

import Link from "next/link";
import { PipelineBars, PressureStrip, WorkflowDonut } from "@/components/charts";
import { DataSourceBanner, DemoDataButton, EmptyState, LoadingCards, TaskRow } from "@/components/dashboard-ui";
import { Shell } from "@/components/shell";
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
    { label: resource.live ? "Workspace tasks" : "Seed tasks", value: counts.total, help: "Across every state" },
    { label: "Awaiting approval", value: counts.awaitingApproval, help: "Needs a human decision" },
    { label: "Dead-letter queue", value: counts.deadLetter, help: "Isolated for safe retry" },
    { label: "Real execution", value: "Off", help: "Test mode · no email sent" },
  ];
  return (
    <Shell title="Overview" description="Workspace health, approval pressure and failed work at a glance.">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : (
        <>
          <p className="serif-line">Operations, <em>quietly under control.</em></p>
          <section className="metric-strip" aria-label="Workspace summary">
            {metrics.map((metric) => (
              <article className="metric-item" key={metric.label}>
                <span className="metric-label">{metric.label}</span>
                <span className="metric">{metric.value}</span>
                <span className="metric-help">{metric.help}</span>
              </article>
            ))}
          </section>
          <PressureStrip tasks={resource.data} />
          <section className="chart-grid" aria-label="Workflow charts">
            <WorkflowDonut tasks={resource.data} live={resource.live} />
            <PipelineBars tasks={resource.data} live={resource.live} />
          </section>

          <div className="section-head">
            <div>
              <h2>{resource.live ? "Recent workspace tasks" : "Seed tasks"}</h2>
              <p>{resource.live ? "Latest tasks in this workspace." : "Clearly labelled synthetic records for preview."}</p>
            </div>
            <Link className="text-link" href="/tasks">View all tasks →</Link>
          </div>
          {resource.data.length === 0 ? (
            <EmptyState title="No tasks yet" body={resource.live ? "This workspace has no tasks yet. Add clearly synthetic demo data to preview approvals, charts, the DLQ and the audit log." : "No seed tasks are available."}>
              {resource.live ? <DemoDataButton onDone={resource.refresh} /> : null}
            </EmptyState>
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
