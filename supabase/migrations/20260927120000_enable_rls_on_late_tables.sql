-- Enable row-level security on the three tables that were added after the
-- initial migration and never got it.
--
-- 20260804120000_init.sql enables RLS on all 27 tables it creates. The tables
-- added later (matching_policies, copilot_interactions, invites) did not, so a
-- database built from the migrations ended up with three tables that the
-- publishable/anon key could read, while supabase/schema.sql — which does
-- enable it for invites — implied otherwise. The two provisioning paths
-- disagreed on security posture.
--
-- The running app is unaffected either way: it connects with the secret key,
-- which bypasses RLS entirely. What this closes is the case where a
-- publishable key is ever introduced — these three tables hold invite tokens
-- that grant account access, match decision provenance, and encrypted coaching
-- transcripts.
--
-- Enabling RLS with no policies is deny-all for every role except the service
-- key, which is exactly what the other tables do. Re-running is harmless:
-- enabling it on a table that already has it is a no-op.

alter table invites              enable row level security;
alter table matching_policies    enable row level security;
alter table copilot_interactions enable row level security;
