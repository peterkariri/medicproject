-- Forward-only migration: decision provenance for the matching engine.
--
-- `approved_matches` recorded only { mentee, mentor, score, createdAt }. That
-- is enough to know a pairing happened and nothing about how or why, which
-- fails the two questions an audit actually asks:
--
--   "Under which weighting was this score produced?"  — weights change over
--   time, and without the policy version a past decision becomes unexplainable
--   the moment they do.
--
--   "Did a human take the engine's advice, or override it, and why?" — an
--   unexplained override is indistinguishable from bias after the fact.
--
-- All columns are nullable and additive, so rows written before this migration
-- remain valid; they simply carry no provenance, which is itself accurate.

alter table approved_matches
  -- Which weighting produced the score.
  add column if not exists "policyId"      text,
  add column if not exists "policyVersion" integer,
  -- Weighted points per feature. Stored as JSON so the arithmetic behind a
  -- score can be reconstructed exactly, not re-derived from today's weights.
  add column if not exists "contributions" jsonb,
  -- 1-based position of the chosen mentor in the full ranking, or null if the
  -- engine never ranked them. Drives the algorithm/human agreement rate.
  add column if not exists "recommendationRank" integer,
  add column if not exists "decisionType"   text,
  -- The coordinator who signed it off, taken from the session and never from
  -- the request body.
  add column if not exists "decidedBy"      text references people(id) on delete set null,
  add column if not exists "overrideReason" text;

-- Only the two states the application produces.
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'approved_matches_decision_type_chk'
  ) then
    alter table approved_matches
      add constraint approved_matches_decision_type_chk
      check ("decisionType" is null or "decisionType" in ('accepted-recommendation', 'manual-override'));
  end if;
end $$;

-- The audit reads decisions by policy (to compare weightings) and by approver
-- (to review one coordinator's record).
create index if not exists approved_matches_policy_idx
  on approved_matches ("policyId", "policyVersion");

create index if not exists approved_matches_decided_by_idx
  on approved_matches ("decidedBy");

create index if not exists approved_matches_decision_type_idx
  on approved_matches ("decisionType");

-- The weightings themselves, so a policy referenced by a decision can still be
-- read back after it is superseded.
create table if not exists matching_policies (
  id              text primary key,
  version         integer not null,
  label           text not null,
  -- { specialty, interests, capacity, language, geography } summing to 100.
  weights         jsonb not null,
  -- Programme or country this applies to; null is the platform default.
  scope           text,
  "effectiveFrom" timestamptz not null,
  -- Why these weights. Required: it is what an auditor reads first.
  rationale       text not null
);

create index if not exists matching_policies_scope_idx
  on matching_policies (scope, "effectiveFrom" desc);
