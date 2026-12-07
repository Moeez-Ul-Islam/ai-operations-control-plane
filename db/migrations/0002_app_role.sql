-- Restricted application role for dashboard queries.
-- The Neon owner role has BYPASSRLS, so user-facing transactions must
-- SET LOCAL ROLE ai_ops_app before reading or writing tenant data.

BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_ops_app') THEN
    CREATE ROLE ai_ops_app NOLOGIN NOBYPASSRLS;
  END IF;
END;
$$;

ALTER ROLE ai_ops_app NOBYPASSRLS;
GRANT ai_ops_app TO CURRENT_USER;

GRANT USAGE ON SCHEMA public TO ai_ops_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_ops_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO ai_ops_app;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ai_ops_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO ai_ops_app;

COMMIT;
