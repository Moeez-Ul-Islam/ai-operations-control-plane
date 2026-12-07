"use client";

import Link from "next/link";
import { DataSourceBanner, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell, StatusPill } from "@/components/shell";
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
    <Shell title="Tasks">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : resource.data.length === 0 ? (
        <EmptyState title="No tasks yet" body={resource.live ? "This workspace has no tasks yet." : "No seed tasks are available."} />
      ) : (
        <div className="stack">
          {resource.data.map((task) => (
            <Link className="card task" href={`/tasks/${task.id}`} key={task.id}>
              <span>
                <strong>{task.company}</strong><br />
                <span className="muted">{task.contact} · {task.email || "No email"} · Priority {task.priority}</span>
              </span>
              <StatusPill status={task.status} />
            </Link>
          ))}
        </div>
      )}
    </Shell>
  );
}
