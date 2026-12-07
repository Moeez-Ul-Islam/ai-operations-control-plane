import { Icon, Shell } from "@/components/shell";
import { getEnv, isDatabaseConfigured } from "@/lib/env";

export default function SettingsPage() {
  const env = getEnv();
  const databaseConfigured = isDatabaseConfigured(env);
  const settings = [
    {
      icon: "audit" as const,
      title: "Database",
      body: databaseConfigured
        ? "PostgreSQL connection is configured for persistent workspace data."
        : "Not connected. Add DATABASE_URL in .env.local after creating the production database.",
      badge: databaseConfigured ? "Configured" : "Not configured",
      tone: databaseConfigured ? "is-success" : "is-warning",
    },
    {
      icon: "shield" as const,
      title: "Authentication",
      body: "Neon Auth protects workspace access. Live data loads only after sign-in.",
      badge: "Neon Auth",
      tone: "is-info",
    },
    {
      icon: "check" as const,
      title: "Execution",
      body: `Real execution is ${env.EXECUTION_ENABLED ? "enabled" : "disabled"}. Test mode is ${env.TEST_MODE ? "on" : "off"}.`,
      badge: env.EXECUTION_ENABLED ? "Execution on" : "Execution off",
      tone: env.EXECUTION_ENABLED ? "is-warning" : "is-success",
    },
    {
      icon: "tasks" as const,
      title: "n8n integration",
      body: "Production signed job and callback integration is Phase 2. Demo workflows were not modified.",
      badge: "Phase 2",
      tone: "",
    },
  ];
  return (
    <Shell title="Settings" description="Connection and safety configuration for this workspace.">
      <section className="settings-grid">
        {settings.map((setting) => (
          <article className="card setting-card" key={setting.title}>
            <span className="setting-icon"><Icon name={setting.icon} size={19} /></span>
            <div>
              <h2>{setting.title}</h2>
              <p className="muted">{setting.body}</p>
              <span className={`pill ${setting.tone}`}>{setting.badge}</span>
            </div>
          </article>
        ))}
      </section>
    </Shell>
  );
}
