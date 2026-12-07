"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type IconName = "grid" | "tasks" | "inbox" | "alert" | "audit" | "settings" | "login" | "sun" | "moon" | "shield" | "check";

const paths: Record<IconName, React.ReactNode> = {
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>,
  tasks: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="m3.5 6 1 1 2-2M3.5 12l1 1 2-2M3.5 18l1 1 2-2" /></>,
  inbox: <><path d="M3 13h5l2 3h4l2-3h5" /><path d="M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5l2.5-8Z" /></>,
  alert: <><path d="M12 3 2.8 19a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L12 3Z" /><path d="M12 9v5M12 17.5h.01" /></>,
  audit: <><path d="M6 3h9l4 4v14H6z" /><path d="M15 3v4h4M9 12h6M9 16h6" /></>,
  settings: <><circle cx="12" cy="12" r="3.2" /><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1" /></>,
  login: <><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3" /><path d="m10 8-4 4 4 4M6 12h11" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />,
  shield: <><path d="M12 3 5 5.8v5.4c0 4.6 2.9 7.7 7 9.8 4.1-2.1 7-5.2 7-9.8V5.8L12 3Z" /><path d="m9 12 2 2 4-4.5" /></>,
  check: <path d="m4.5 12.5 5 5 10-11" />,
};

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="5" cy="12" r="2.4" /><circle cx="19" cy="5.5" r="2.4" /><circle cx="19" cy="18.5" r="2.4" />
        <path d="M7.2 10.8 16.8 6.7M7.2 13.2l9.6 4.1" />
      </svg>
    </span>
  );
}

export function Brand() {
  return (
    <Link className="brand" href="/" aria-label="AI Operations Control Plane home">
      <BrandMark />
      <span>
        <span className="brand-name">AI Operations</span>
        <span className="brand-sub" style={{ display: "block" }}>Control Plane</span>
      </span>
    </Link>
  );
}

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);
  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { window.localStorage.setItem("ai-ops-theme", next); } catch { /* theme still applies for this session */ }
    setDark(!dark);
  }
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={`Switch to ${dark ? "light" : "dark"} theme`}>
      <Icon name={dark ? "sun" : "moon"} size={16} />
      {dark ? "Light" : "Dark"}
    </button>
  );
}

const links: Array<{ label: string; href: string; icon: IconName }> = [
  { label: "Overview", href: "/", icon: "grid" },
  { label: "Tasks", href: "/tasks", icon: "tasks" },
  { label: "Approval Inbox", href: "/approvals", icon: "inbox" },
  { label: "Dead Letter Queue", href: "/dlq", icon: "alert" },
  { label: "Audit Log", href: "/audit", icon: "audit" },
  { label: "Settings", href: "/settings", icon: "settings" },
  { label: "Login", href: "/login", icon: "login" },
];

export function Shell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="shell">
      <aside className="sidebar">
        <Brand />
        <div>
          <p className="nav-label">Workspace</p>
          <nav aria-label="Primary">
            {links.map(({ label, href, icon }) => {
              const active = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link key={href} href={href} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                  <Icon name={icon} size={18} />
                  {label}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="sidebar-card">
          <h2>Safe by default</h2>
          <p>Live workspace data loads after Neon sign-in. Seed fallback is always labelled on each page.</p>
          <div className="safety-row"><span className="dot" /> Test mode · execution off</div>
        </div>
      </aside>
      <div className="main-wrap">
        <main>
          <header className="page-head">
            <div>
              <p className="eyebrow">Production foundation · Neon Auth + PostgreSQL</p>
              <h1>{title}</h1>
              {description ? <p className="page-desc">{description}</p> : null}
            </div>
            <ThemeToggle />
          </header>
          {children}
        </main>
      </div>
    </div>
  );
}

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <section className="auth-brand">
        <Brand />
        <div className="auth-copy">
          <h2>Agent operations, under human control.</h2>
          <p>Review evidence, approve exact drafts and trace every decision before anything leaves the system.</p>
          <div className="auth-points">
            <div className="auth-point"><Icon name="shield" size={18} /> Fail-closed policy, verifier and approval gates</div>
            <div className="auth-point"><Icon name="check" size={18} /> Exact-draft hashing with a complete audit trail</div>
            <div className="auth-point"><Icon name="alert" size={18} /> Dead-letter isolation and safe, recorded retries</div>
          </div>
        </div>
        <p className="auth-foot">Test mode stays on and real email execution remains off by default.</p>
      </section>
      <section className="auth-panel">
        <ThemeToggle />
        {children}
      </section>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  const tone = /COMPLETED|APPROVED|PASSED|SUCCESS|RESOLVED/.test(normalized)
    ? "is-success"
    : /DLQ|FAILED|REJECTED|ERROR|DEAD/.test(normalized)
      ? "is-danger"
      : /AWAITING|PENDING|OPEN|REVIEW/.test(normalized)
        ? "is-warning"
        : /QUEUED|RUNNING|RECEIVED|PROCESSING/.test(normalized)
          ? "is-info"
          : "";
  return <span className={`pill ${tone}`}>{status.replaceAll("_", " ")}</span>;
}
