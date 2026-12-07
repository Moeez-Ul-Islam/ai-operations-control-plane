import Link from "next/link";

const links = [
  ["Overview", "/"],
  ["Tasks", "/tasks"],
  ["Approval Inbox", "/approvals"],
  ["Dead Letter Queue", "/dlq"],
  ["Audit Log", "/audit"],
  ["Settings", "/settings"],
  ["Login", "/login"],
] as const;

export function Shell({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="shell">
      <aside>
        <div className="brand">AI Operations<br />Control Plane</div>
        <nav>
          {links.map(([label, href]) => (
            <Link key={href} href={href}>{label}</Link>
          ))}
        </nav>
        <p className="notice">Live workspace data loads after Neon sign-in when the server database is configured. Seed fallback is always labelled on each page.</p>
      </aside>
      <main>
        <header>
          <p className="eyebrow">Production foundation · Neon Auth + PostgreSQL</p>
          <h1>{title}</h1>
        </header>
        {children}
      </main>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  return <span className="pill">{status.replaceAll("_", " ")}</span>;
}
