"use client";

import { PriorityBars } from "@/components/charts";
import { DataSourceBanner, EmptyState, LoadingCards, TaskRow } from "@/components/dashboard-ui";
import { Shell } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeTask } from "@/lib/dashboard";
import { demoTasks } from "@/lib/seed";

export default function TasksPage() {
  const resource = useDashboardResource(
    "/api/tasks",
    () => demoTasks.map(normalizeTask),
    (payload) => (Array.isArray(payload.tasks) ? payload.tasks.map(normalizeTask) : []),
  );
  return (
    <Shell title="Tasks" description="Every intake, verification and approval state in one queue.">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : (
        <>
          <PriorityBars tasks={resource.data} live={resource.live} />
          {resource.data.length === 0 ? (
            <EmptyState title="No tasks yet" body={resource.live ? "This workspace has no tasks yet." : "No seed tasks are available."} />
          ) : (
            <section className="panel-list" aria-label="Tasks">
              {resource.data.map((task) => (
                <TaskRow
                  task={task}
                  key={task.id}
                  meta={`${task.contact} · ${task.email || "No email recorded"}${task.verifierScore != null ? ` · Verifier ${task.verifierScore}/100` : ""}`}
                />
              ))}
            </section>
          )}
        </>
      )}
    </Shell>
  );
}
