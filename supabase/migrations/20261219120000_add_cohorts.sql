-- Cohort years: keep every intake's people and pairings, and choose which one
-- the consoles show. Also: site_settings, for the calendar and application
-- form links the admin edits.
--
-- Nothing here deletes or rewrites existing rows. Existing people start with
-- no cohort ("untagged"); the admin tags them from the Cohorts card in the
-- admin console, and until a cohort is made current every console shows
-- everyone, exactly as before this migration.

create table if not exists cohorts (
  id          text primary key,
  label       text not null,
  active      boolean not null default false,
  "createdAt" timestamptz not null default now()
);

create unique index if not exists cohorts_label_idx on cohorts (lower(label));
-- At most one current cohort.
create unique index if not exists cohorts_one_active_idx on cohorts (active) where active;

alter table cohorts enable row level security;

-- A person can take part in more than one year (a returning mentor), so this
-- is a list rather than a single value.
alter table people add column if not exists cohorts text[] not null default '{}';
create index if not exists people_cohorts_idx on people using gin (cohorts);

-- A pairing belongs to exactly one year.
alter table mentorships add column if not exists cohort text;
create index if not exists mentorships_cohort_idx on mentorships (cohort);

-- The cohort calendar and application form links, as the admin edited them.
-- One row per part ('calendar', 'forms'); missing rows mean the built-in
-- defaults apply.
create table if not exists site_settings (
  key         text primary key,
  value       jsonb not null,
  "updatedAt" timestamptz not null default now(),
  "updatedBy" text
);

alter table site_settings enable row level security;
