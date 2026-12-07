"use client";

import type { DashboardTask } from "@/lib/dashboard";

type Slice = { label: string; value: number; color: string };

const COLORS = {
  awaiting: "#c08a2d",
  completed: "#5f7f67",
  dlq: "#b4553f",
  active: "#4f46e5",
  other: "#a8a29e",
  high: "#b4553f",
  medium: "#c08a2d",
  low: "#7d8b74",
};

function statusSlices(tasks: DashboardTask[]): Slice[] {
  const count = (test: (status: string) => boolean) => tasks.filter((task) => test(task.status.toUpperCase())).length;
  return [
    { label: "Awaiting approval", value: count((s) => s === "AWAITING_APPROVAL"), color: COLORS.awaiting },
    { label: "In progress", value: count((s) => /QUEUED|RUNNING|RECEIVED|PROCESSING|PLANNING|RESEARCH|DRAFT|VERIF/.test(s)), color: COLORS.active },
    { label: "Completed", value: count((s) => /COMPLETED|APPROVED|SUCCESS/.test(s)), color: COLORS.completed },
    { label: "Dead letter", value: count((s) => /DLQ|DEAD|FAILED|ESCALATED/.test(s)), color: COLORS.dlq },
    {
      label: "Other",
      value: count((s) => !/AWAITING_APPROVAL|QUEUED|RUNNING|RECEIVED|PROCESSING|PLANNING|RESEARCH|DRAFT|VERIF|COMPLETED|APPROVED|SUCCESS|DLQ|DEAD|FAILED|ESCALATED/.test(s)),
      color: COLORS.other,
    },
  ];
}

function percent(value: number, total: number) {
  return total === 0 ? 0 : Math.round((value / total) * 100);
}

export function WorkflowDonut({ tasks, live }: { tasks: DashboardTask[]; live: boolean }) {
  const slices = statusSlices(tasks);
  const total = tasks.length;
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = slices.map((slice) => {
    const length = total === 0 ? 0 : (slice.value / total) * circumference;
    const segment = { ...slice, length, offset };
    offset += length;
    return segment;
  });
  const summary = total === 0
    ? "No tasks in this workspace yet."
    : slices.filter((s) => s.value > 0).map((s) => `${s.label}: ${s.value} (${percent(s.value, total)}%)`).join(", ");

  return (
    <figure className="chart-panel" aria-label={`Workflow status distribution. ${summary}`}>
      <figcaption className="chart-head">
        <div>
          <p className="chart-kicker">{live ? "Live workspace" : "Seed data"}</p>
          <h2>Workflow status</h2>
        </div>
        <span className="chart-total">{total} {total === 1 ? "task" : "tasks"}</span>
      </figcaption>
      <div className="donut-wrap">
        <svg className="donut" viewBox="0 0 160 160" role="img" aria-label={summary}>
          <circle cx="80" cy="80" r={radius} className="donut-track" />
          {segments.filter((s) => s.length > 0).map((segment) => (
            <circle
              key={segment.label}
              cx="80"
              cy="80"
              r={radius}
              className="donut-segment"
              stroke={segment.color}
              strokeDasharray={`${Math.max(segment.length - 2, 0)} ${circumference}`}
              strokeDashoffset={-segment.offset}
            >
              <title>{segment.label}: {segment.value} ({percent(segment.value, total)}%)</title>
            </circle>
          ))}
          <text x="80" y="76" textAnchor="middle" className="donut-value">{total}</text>
          <text x="80" y="96" textAnchor="middle" className="donut-label">{total === 0 ? "no tasks yet" : "total tasks"}</text>
        </svg>
        <ul className="chart-legend">
          {slices.map((slice) => (
            <li key={slice.label}>
              <span className="legend-dot" style={{ background: slice.color }} aria-hidden="true" />
              <span>{slice.label}</span>
              <strong>{slice.value}</strong>
              <span className="legend-pct">{percent(slice.value, total)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </figure>
  );
}

function BarRows({ rows, total, emptyLabel }: { rows: Slice[]; total: number; emptyLabel: string }) {
  return (
    <div className="bar-rows">
      {rows.map((row) => (
        <div className="bar-row" key={row.label}>
          <span className="bar-label">{row.label}</span>
          <span className="bar-track" aria-hidden="true">
            <span
              className="bar-fill"
              style={{ width: total === 0 ? "0%" : `${Math.max((row.value / total) * 100, row.value > 0 ? 3 : 0)}%`, background: row.color }}
            />
          </span>
          <strong className="bar-value">{row.value}</strong>
          <span className="bar-pct">{percent(row.value, total)}%</span>
        </div>
      ))}
      {total === 0 ? <p className="chart-empty">{emptyLabel}</p> : null}
    </div>
  );
}

export function PipelineBars({ tasks, live }: { tasks: DashboardTask[]; live: boolean }) {
  const byStatus = new Map<string, number>();
  for (const task of tasks) {
    const label = task.status === "DLQ" ? "Dead letter" : task.status.replaceAll("_", " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
    byStatus.set(label, (byStatus.get(label) ?? 0) + 1);
  }
  const palette = [COLORS.active, COLORS.awaiting, COLORS.completed, COLORS.dlq, COLORS.other, "#8b7fb8"];
  const rows = [...byStatus.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([label, value], index) => ({ label, value, color: palette[index % palette.length] }));
  const shown = rows.length > 0 ? rows : [{ label: "No tasks yet", value: 0, color: COLORS.other }];
  const summary = tasks.length === 0 ? "No pipeline states yet." : rows.map((r) => `${r.label}: ${r.value}`).join(", ");

  return (
    <figure className="chart-panel" aria-label={`Pipeline state distribution. ${summary}`}>
      <figcaption className="chart-head">
        <div>
          <p className="chart-kicker">{live ? "Current states" : "Seed states"}</p>
          <h2>Pipeline distribution</h2>
        </div>
        <span className="chart-total">{byStatus.size} states</span>
      </figcaption>
      <BarRows rows={shown} total={tasks.length} emptyLabel="Tasks will appear here after intake." />
    </figure>
  );
}

export function PriorityBars({ tasks, live }: { tasks: DashboardTask[]; live: boolean }) {
  const count = (priority: string) => tasks.filter((task) => task.priority.toLowerCase() === priority).length;
  const rows: Slice[] = [
    { label: "High", value: count("high"), color: COLORS.high },
    { label: "Medium", value: count("medium"), color: COLORS.medium },
    { label: "Low", value: count("low"), color: COLORS.low },
  ];
  const summary = rows.map((r) => `${r.label}: ${r.value}`).join(", ");
  return (
    <figure className="chart-panel chart-panel-compact" aria-label={`Priority distribution. ${summary}`}>
      <figcaption className="chart-head">
        <div>
          <p className="chart-kicker">{live ? "Live queue" : "Seed queue"}</p>
          <h2>Priority mix</h2>
        </div>
        <span className="chart-total">{tasks.length} total</span>
      </figcaption>
      <BarRows rows={rows} total={tasks.length} emptyLabel="No priorities to show yet." />
    </figure>
  );
}

export function PressureStrip({ tasks }: { tasks: DashboardTask[] }) {
  const slices = statusSlices(tasks).filter((slice) => slice.value > 0);
  const total = tasks.length;
  return (
    <div className="pressure-strip" role="img" aria-label={total === 0 ? "No workflow pressure yet." : slices.map((s) => `${s.label}: ${s.value}`).join(", ")}>
      {total === 0 ? <span className="pressure-empty" /> : slices.map((slice) => (
        <span key={slice.label} style={{ width: `${(slice.value / total) * 100}%`, background: slice.color }} title={`${slice.label}: ${slice.value}`} />
      ))}
    </div>
  );
}
