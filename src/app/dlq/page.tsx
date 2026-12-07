"use client";

import Link from "next/link";
import { DataSourceBanner, DlqRetryAction, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell, StatusPill } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeDeadLetterItem } from "@/lib/dashboard";
import { demoTasks } from "@/lib/seed";

export default function DlqPage() {
  const resource = useDashboardResource(
    "/api/dlq",
    () => demoTasks.filter((task) => task.status === "DLQ").map(normalizeDeadLetterItem),
    (payload) => (Array.isArray(payload.deadLetterItems) ? payload.deadLetterItems.map(normalizeDeadLetterItem) : []),
  );
  return (
    <Shell title="Dead Letter Queue" description="Failed work stays isolated here until a safe retry is approved.">
      <DataSourceBanner resource={resource} />
      <p className="intro-note">Safe retry requires a recorded reason and the same idempotency keys.</p>
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : resource.data.length === 0 ? (
        <EmptyState title="Dead-letter queue is empty" body={resource.live ? "No live dead-letter items exist in this workspace." : "No seed dead-letter items are available."} />
      ) : (
        <div className="stack">
          {resource.data.map((item) => (
            <article className="card" key={item.id}>
              <div className="task">
                <span>
                  <strong>{item.company}</strong><br />
                  <span className="muted">{item.failedStage} · <code>{item.reasonCode}</code> · {item.reasonMessage}</span>
                </span>
                <StatusPill status={item.status} />
              </div>
              <p><Link className="text-link" href={`/tasks/${item.taskId}`}>Open task detail</Link></p>
              <DlqRetryAction item={item} live={resource.live} onDone={resource.refresh} />
            </article>
          ))}
        </div>
      )}
    </Shell>
  );
}
