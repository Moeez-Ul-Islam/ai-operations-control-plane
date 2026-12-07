-- AI Operations Control Plane production schema, Phase 0 + 1.
-- Run with a migration/owner role. User-facing app queries must use a role
-- without BYPASSRLS and set app.current_user_id/app.current_workspace_id
-- inside each transaction (see src/lib/db.ts).
-- Worker/service jobs that legitimately span workspaces need a separate,
-- tightly controlled role. Do not reuse it for dashboard requests.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE public.users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_auth_id text NOT NULL UNIQUE,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  display_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(trim(name)) > 0),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  created_by uuid NOT NULL REFERENCES public.users(id),
  test_mode boolean NOT NULL DEFAULT true,
  execution_enabled boolean NOT NULL DEFAULT false,
  kill_switch_enabled boolean NOT NULL DEFAULT false,
  daily_action_cap integer NOT NULL DEFAULT 10 CHECK (daily_action_cap >= 0),
  monthly_llm_budget_usd numeric(12,4) NOT NULL DEFAULT 25 CHECK (monthly_llm_budget_usd >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.workspace_members (
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('owner', 'admin', 'operator', 'viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id)
);

CREATE TABLE public.leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  contact_name text,
  contact_email text CHECK (contact_email IS NULL OR contact_email = lower(contact_email)),
  website_url text,
  icp_score integer CHECK (icp_score BETWEEN 0 AND 100),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'qualified', 'disqualified', 'suppressed', 'contacted', 'replied')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id)
);

CREATE TABLE public.lead_evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  lead_id uuid NOT NULL,
  source_url text NOT NULL,
  claim text NOT NULL,
  evidence_text text,
  confidence numeric(5,4) CHECK (confidence BETWEEN 0 AND 1),
  captured_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (lead_id, workspace_id) REFERENCES public.leads(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  lead_id uuid,
  status text NOT NULL DEFAULT 'RECEIVED' CHECK (status IN (
    'APPROVED','AWAITING_APPROVAL','CANCELLED','CLOSED','COMPENSATED','COMPENSATING',
    'COMPLETED','DLQ','DRAFTING','ESCALATED','EXECUTING','EXPIRED',
    'NEEDS_MANUAL_RECONCILIATION','OUTBOX_PENDING','PAUSED','PLANNING','QUEUED',
    'RECEIVED','RECONCILING','RESEARCHING','RETRYING_ACTION','RETRYING_STAGE','VERIFYING'
  )),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
  offer text NOT NULL,
  idempotency_key text NOT NULL,
  correlation_id uuid NOT NULL DEFAULT gen_random_uuid(),
  paused_from text,
  failed_stage text,
  stage_attempts integer NOT NULL DEFAULT 0 CHECK (stage_attempts >= 0),
  action_attempts integer NOT NULL DEFAULT 0 CHECK (action_attempts >= 0),
  replan_count integer NOT NULL DEFAULT 0 CHECK (replan_count >= 0),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, idempotency_key),
  UNIQUE (id, workspace_id),
  FOREIGN KEY (lead_id, workspace_id) REFERENCES public.leads(id, workspace_id)
);

CREATE TABLE public.task_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  step_name text NOT NULL,
  status text NOT NULL CHECK (status IN ('pending', 'running', 'passed', 'failed', 'skipped')),
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_code text,
  error_message text,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.task_checkpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  stage text NOT NULL,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  recipient text NOT NULL CHECK (recipient = lower(recipient)),
  subject text NOT NULL,
  body text NOT NULL,
  draft_hash text NOT NULL CHECK (draft_hash ~ '^[a-f0-9]{64}$'),
  verifier_score integer CHECK (verifier_score BETWEEN 0 AND 100),
  evidence_supported boolean,
  policy_compliant boolean,
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, workspace_id),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  draft_id uuid NOT NULL,
  decision text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  approved_hash text NOT NULL CHECK (approved_hash ~ '^[a-f0-9]{64}$'),
  decided_by uuid NOT NULL REFERENCES public.users(id),
  reason text,
  expires_at timestamptz NOT NULL,
  decided_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE,
  FOREIGN KEY (draft_id, workspace_id) REFERENCES public.drafts(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.outbox_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  approval_id uuid REFERENCES public.approvals(id),
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'dead_letter')),
  available_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, idempotency_key),
  UNIQUE (id, workspace_id),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.action_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  outbox_event_id uuid,
  provider text NOT NULL,
  action_type text NOT NULL,
  idempotency_key text NOT NULL,
  status text NOT NULL CHECK (status IN ('started', 'confirmed', 'failed', 'uncertain', 'reconciled')),
  provider_message_id text,
  error_code text,
  error_message text,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, idempotency_key),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE,
  FOREIGN KEY (outbox_event_id, workspace_id) REFERENCES public.outbox_events(id, workspace_id)
);

CREATE TABLE public.dead_letter_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid NOT NULL,
  failed_stage text NOT NULL,
  reason_code text NOT NULL,
  reason_message text NOT NULL,
  payload_reference jsonb NOT NULL DEFAULT '{}'::jsonb,
  attempt_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'retry_approved', 'discarded', 'closed')),
  reviewed_by uuid REFERENCES public.users(id),
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid,
  actor_user_id uuid REFERENCES public.users(id),
  event_type text NOT NULL,
  correlation_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id)
);

CREATE TABLE public.integration_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  provider text NOT NULL,
  external_account_id text,
  encrypted_token text,
  scopes text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'disconnected' CHECK (status IN ('connected', 'disconnected', 'error', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, provider, external_account_id)
);

CREATE TABLE public.suppression_list (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('email', 'domain')),
  value text NOT NULL CHECK (value = lower(value)),
  reason text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, entry_type, value)
);

CREATE TABLE public.idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  action text NOT NULL,
  key text NOT NULL,
  resource_type text,
  resource_id uuid,
  response jsonb,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (workspace_id, action, key)
);

CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  task_id uuid,
  job_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'dead_letter', 'cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  available_at timestamptz NOT NULL DEFAULT now(),
  lease_owner text,
  lease_expires_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id) ON DELETE CASCADE
);

CREATE TABLE public.llm_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL,
  task_id uuid,
  provider text NOT NULL,
  model text NOT NULL,
  input_tokens integer NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens integer NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  cost_usd numeric(12,6) NOT NULL DEFAULT 0 CHECK (cost_usd >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (task_id, workspace_id) REFERENCES public.tasks(id, workspace_id)
);

CREATE INDEX leads_workspace_status_idx ON public.leads (workspace_id, status);
CREATE INDEX tasks_workspace_status_idx ON public.tasks (workspace_id, status, created_at DESC);
CREATE INDEX task_steps_task_idx ON public.task_steps (task_id, created_at);
CREATE INDEX drafts_task_idx ON public.drafts (task_id, version DESC);
CREATE INDEX approvals_task_idx ON public.approvals (task_id, decided_at DESC);
CREATE INDEX outbox_pending_idx ON public.outbox_events (status, available_at) WHERE status = 'pending';
CREATE INDEX attempts_task_idx ON public.action_attempts (task_id, started_at DESC);
CREATE INDEX dlq_workspace_status_idx ON public.dead_letter_items (workspace_id, status, created_at DESC);
CREATE INDEX audit_workspace_created_idx ON public.audit_events (workspace_id, created_at DESC);
CREATE INDEX jobs_claim_idx ON public.jobs (status, available_at) WHERE status = 'queued';
CREATE INDEX llm_usage_workspace_created_idx ON public.llm_usage_events (workspace_id, created_at DESC);

DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'users','workspaces','workspace_members','leads','tasks','drafts','outbox_events',
    'dead_letter_items','integration_connections','suppression_list','jobs'
  ] LOOP
    EXECUTE format(
      'CREATE TRIGGER %I_set_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()',
      table_name, table_name
    );
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.prevent_audit_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'audit_events are append-only';
END;
$$;

CREATE TRIGGER audit_events_append_only
BEFORE UPDATE OR DELETE ON public.audit_events
FOR EACH ROW EXECUTE FUNCTION public.prevent_audit_mutation();

CREATE OR REPLACE FUNCTION public.current_app_user_id()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.current_user_id', true), '')::uuid
$$;

CREATE OR REPLACE FUNCTION public.is_workspace_member(target_workspace_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE workspace_id = target_workspace_id
      AND user_id = public.current_app_user_id()
  )
$$;

CREATE OR REPLACE FUNCTION public.has_workspace_role(target_workspace_id uuid, allowed_roles text[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.workspace_members
    WHERE workspace_id = target_workspace_id
      AND user_id = public.current_app_user_id()
      AND role = ANY (allowed_roles)
  )
$$;

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users FORCE ROW LEVEL SECURITY;
CREATE POLICY users_select_self ON public.users
  FOR SELECT USING (id = public.current_app_user_id());
CREATE POLICY users_update_self ON public.users
  FOR UPDATE USING (id = public.current_app_user_id())
  WITH CHECK (id = public.current_app_user_id());

ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces FORCE ROW LEVEL SECURITY;
CREATE POLICY workspaces_select_member ON public.workspaces
  FOR SELECT USING (public.is_workspace_member(id));
CREATE POLICY workspaces_insert_creator ON public.workspaces
  FOR INSERT WITH CHECK (created_by = public.current_app_user_id());
CREATE POLICY workspaces_update_admin ON public.workspaces
  FOR UPDATE USING (public.has_workspace_role(id, ARRAY['owner','admin']))
  WITH CHECK (public.has_workspace_role(id, ARRAY['owner','admin']));

ALTER TABLE public.workspace_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_members FORCE ROW LEVEL SECURITY;
CREATE POLICY members_select_member ON public.workspace_members
  FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY members_manage_admin ON public.workspace_members
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin']));

-- Tenant tables: members can read. Operators/admins/owners can write.
-- Integration connections are admin-only because they may hold encrypted tokens.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'leads','lead_evidence','tasks','task_steps','task_checkpoints','drafts','approvals',
    'outbox_events','action_attempts','dead_letter_items','suppression_list',
    'idempotency_keys','jobs','llm_usage_events'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT USING (public.is_workspace_member(workspace_id))',
      table_name || '_select_member', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''operator'']))',
      table_name || '_insert_operator', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE USING (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''operator''])) WITH CHECK (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'',''operator'']))',
      table_name || '_update_operator', table_name
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE USING (public.has_workspace_role(workspace_id, ARRAY[''owner'',''admin'']))',
      table_name || '_delete_admin', table_name
    );
  END LOOP;
END;
$$;

ALTER TABLE public.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_events FORCE ROW LEVEL SECURITY;
CREATE POLICY audit_select_member ON public.audit_events
  FOR SELECT USING (public.is_workspace_member(workspace_id));
CREATE POLICY audit_insert_operator ON public.audit_events
  FOR INSERT WITH CHECK (
    public.has_workspace_role(workspace_id, ARRAY['owner','admin','operator'])
  );
-- No update/delete policies: audit rows are append-only, also enforced by trigger.

ALTER TABLE public.integration_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_connections FORCE ROW LEVEL SECURITY;
CREATE POLICY integrations_admin_all ON public.integration_connections
  FOR ALL USING (public.has_workspace_role(workspace_id, ARRAY['owner','admin']))
  WITH CHECK (public.has_workspace_role(workspace_id, ARRAY['owner','admin']));

COMMIT;
