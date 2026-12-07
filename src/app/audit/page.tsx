"use client";

import { DataSourceBanner, EmptyState, LoadingCards } from "@/components/dashboard-ui";
import { Shell } from "@/components/shell";
import { useDashboardResource } from "@/components/use-dashboard-data";
import { normalizeAuditItem } from "@/lib/dashboard";
import { demoAudit } from "@/lib/seed";

export default function AuditPage() {
  const resource = useDashboardResource(
    "/api/audit",
    () => demoAudit.map(normalizeAuditItem),
    (payload) => (Array.isArray(payload.audit) ? payload.audit.map(normalizeAuditItem) : []),
  );
  return (
    <Shell title="Audit Log" description="An append-only record of workspace decisions and workflow events.">
      <DataSourceBanner resource={resource} />
      {resource.loading && resource.source === "loading" ? <LoadingCards /> : resource.data.length === 0 ? (
        <EmptyState title="No audit events yet" body={resource.live ? "Workspace actions will be recorded here." : "No seed audit events are available."} />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Event</th><th>Company / Task</th><th>Time</th></tr></thead>
            <tbody>
              {resource.data.map((event) => (
                <tr key={event.id}>
                  <td><code>{event.event}</code></td>
                  <td>{event.company || event.taskId || "Workspace"}</td>
                  <td>{Number.isNaN(Date.parse(event.at)) ? event.at : new Date(event.at).toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Shell>
  );
}
