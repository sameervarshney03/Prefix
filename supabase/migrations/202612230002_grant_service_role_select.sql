-- Prefix Day 5 non-destructive follow-up migration
-- Fixes HTTP 403 / PostgreSQL error 42501 ("permission denied for table reports")
-- on direct server-side reads via PostgREST (`GET /rest/v1/reports`).
--
-- Root cause:
--   `202612230001_prefix_reports.sql` ran:
--     revoke all on table public.reports from public, anon, authenticated;
--   Because `create_report_with_lead` and `update_report_email_delivery` are
--   SECURITY DEFINER functions granted to `service_role`, inserts and email status
--   updates succeeded. Direct SELECT queries on `public.reports` ran as `service_role`,
--   which lacked an explicit SELECT grant after revoking privileges from `public`.
--
-- Security posture preserved:
--   - Row Level Security remains ENABLED on all tables.
--   - `public`, `anon`, and `authenticated` remain completely revoked.
--   - Only `service_role` (server-side SUPABASE_SECRET_KEY) receives SELECT on `public.reports`.
--   - `public.leads` and `public.report_leads` receive NO new direct table grants.

grant select on table public.reports to service_role;
