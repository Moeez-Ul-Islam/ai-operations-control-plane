import { Shell } from "@/components/shell";
import { getEnv, isDatabaseConfigured } from "@/lib/env";

export default function SettingsPage() {
  const env = getEnv();
  return (
    <Shell title="Settings">
      <section className="grid">
        <article className="card"><h2>Database</h2><p className="muted">{isDatabaseConfigured(env) ? "DATABASE_URL is configured." : "Not connected. Add DATABASE_URL in .env.local after creating the production database."}</p></article>
        <article className="card"><h2>Authentication</h2><p className="muted">`Neon Auth configured: ${env.NEXT_PUBLIC_NEON_AUTH_URL}`</p></article>
        <article className="card"><h2>Execution</h2><p className="muted">Enabled: {String(env.EXECUTION_ENABLED)} · Test mode: {String(env.TEST_MODE)}</p></article>
        <article className="card"><h2>n8n</h2><p className="muted">Production signed job/callback integration is Phase 2. Demo workflows were not modified.</p></article>
      </section>
    </Shell>
  );
}
