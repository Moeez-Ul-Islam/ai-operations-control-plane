# AI Operations Control Plane — Production App

Phase 0 + Phase 1 foundation for the production version described in
`../PRODUCTION_PLAN.md`.

The production Neon project has been created and migrations applied. The app
is not deployed yet, does not send email, does not expose secrets, and does
not modify the existing n8n demo workflows.

## What is included

- Next.js + TypeScript app structure.
- Dashboard pages: Overview, Tasks, Task Detail, Approval Inbox, Dead Letter
  Queue, Audit Log, Settings, Login.
- Neon Auth sign-in/sign-up page using `@neondatabase/neon-js`, with public
  Auth/Data API endpoint defaults and env overrides.
- Server-side Neon JWT verification through JWKS with `jose`.
- Workspace bootstrap API that maps the Neon auth user to `public.users` and
  creates workspace plus owner membership idempotently.
- Persistent task, approval and DLQ retry services through `pg`,
  `withWorkspaceContext`, and `DATABASE_APP_ROLE` when `DATABASE_URL` is set.
- Dashboard pages (Overview, Tasks, Task Detail, Approval Inbox, DLQ and
  Audit Log) load authenticated live APIs when a Neon session exists and the
  server database is configured. Signed-out, no-database and API-error states
  fall back to clearly labelled local seed/demo data with loading, empty and
  error states. Seed fallback actions are read-only.
- Environment validation with safe defaults: test mode on, execution off.
- PostgreSQL migration SQL in `db/migrations/0001_init.sql` for users,
  workspaces, members, leads, lead evidence, tasks, task steps, checkpoints,
  drafts, approvals, outbox events, action attempts, dead-letter items, audit
  events, integration connections, suppression list, idempotency keys, jobs,
  and LLM usage events.
- Workspace isolation through `workspace_id`, composite foreign keys where
  practical, and row-level security policies.
- State-machine module generated from `../transitions.json`:
  23 states and 91 transitions.
- SHA-256 exact-draft approval hashing and expiry checks.
- Policy helpers for prompt injection, forbidden terms, suppression,
  test-mode allowlist, kill switch, and execution enablement.
- Idempotency key and run-once helpers.
- Structured JSON logging with secret redaction.
- API routes with Zod schema validation:
  - `GET /api/health`
  - `POST /api/workspace/bootstrap`
  - `GET /api/tasks` (seed data signed out/no DB, database rows authenticated)
  - `GET /api/tasks/[id]` (task, latest draft, steps, evidence, approvals,
    DLQ items and task audit; workspace-scoped when live)
  - `POST /api/tasks`
  - `GET /api/approvals` (awaiting-approval tasks with latest exact draft)
  - `POST /api/approvals` (approve/reject exact draft; no real email)
  - `GET /api/dlq`
  - `POST /api/dlq/retry` (recorded reason; queues safe replay only)
  - `GET /api/audit`
- Unit tests for state transitions, hashing, policy, suppression,
  idempotency, env validation, auth claim parsing, workspace slug helpers and
  dashboard live/seed normalization, source labelling and action payloads.

## Local setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000.

Without a Neon session or `DATABASE_URL`, dashboard pages use clearly
labelled local seed/demo data and approval/DLQ actions stay disabled. Write
APIs return `503 database_not_configured` after schema and policy validation.
With a Neon session and `DATABASE_URL`, pages call the live APIs above; each
request verifies the JWT, resolves/bootstraps the workspace, and queries
through `withWorkspaceContext` plus explicit `workspace_id` filters.
With `DATABASE_URL` and `DATABASE_APP_ROLE=ai_ops_app`, authenticated APIs
persist through PostgreSQL RLS context. Never put `DATABASE_URL` in client
code or commit it.

## Checks

```bash
npm test
npm run typecheck
npm run build
```

## Database status

1. Neon project `AI Operations Control Plane` created in AWS US East 2.
2. `db/migrations/0001_init.sql` applied: 19 tables, 66 policies, forced RLS on all 19 tables.
3. `db/migrations/0002_app_role.sql` applied: restricted `ai_ops_app` role without `BYPASSRLS`.
4. Two-workspace RLS isolation test passed and test data was rolled back.
5. Put the connection string in `.env.local` as `DATABASE_URL` and set
   `DATABASE_APP_ROLE=ai_ops_app`. Never commit either secret or local env file.
6. Neon Auth/Data API are enabled. Public defaults are in `.env.example` for
   `NEXT_PUBLIC_NEON_AUTH_URL`, `NEXT_PUBLIC_NEON_DATA_API_URL`, and
   `NEON_AUTH_JWKS_URL`.
7. Login bootstraps `public.users`, workspace and owner membership through
   `POST /api/workspace/bootstrap`.
8. Create a separate tightly controlled worker/service role only if
   cross-workspace job claiming is required.

## Honest blockers

- Production Neon database is created and migrated. App runtime persistence
  still needs a deployed/server `DATABASE_URL`; no secret is stored in files.
- Neon Auth/Data API endpoints are wired in code, but live sign-up/bootstrap
  still needs runtime verification with `DATABASE_URL` configured.
- Dashboard pages are wired to live APIs, but live rendering still needs
  runtime verification with a real Neon session and server `DATABASE_URL`.
  Until then only the labelled seed fallback can be verified locally.
- Task, approval and DLQ write APIs persist when `DATABASE_URL` is configured
  and fail closed with `503 database_not_configured` otherwise.
- n8n production integration is Phase 2: queued signed jobs and callbacks.
  Existing demo workflows were not modified.
- Real email execution is Phase 4 and remains disabled by default.
- Demo webhook secret rotation is still required before production use.
- RLS was integration-tested with two users and two workspaces. Each user saw only their own workspace and lead.

## Safety defaults

- `EXECUTION_ENABLED=false`
- `TEST_MODE=true`
- Empty test allowlist blocks test sends.
- Suppression, kill switch, approval hash, and approval expiry checks fail closed.
- Secrets belong only in server environment variables or a secret manager.
