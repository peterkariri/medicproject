begin;

-- 20260810180000_match_decision_provenance.sql
alter table approved_matches
  add column if not exists "policyId"      text,
  add column if not exists "policyVersion" integer,
  add column if not exists "contributions" jsonb,
  add column if not exists "recommendationRank" integer,
  add column if not exists "decisionType"   text,
  add column if not exists "decidedBy"      text references people(id) on delete set null,
  add column if not exists "overrideReason" text;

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

create index if not exists approved_matches_policy_idx
  on approved_matches ("policyId", "policyVersion");

create index if not exists approved_matches_decided_by_idx
  on approved_matches ("decidedBy");

create index if not exists approved_matches_decision_type_idx
  on approved_matches ("decisionType");

create table if not exists matching_policies (
  id              text primary key,
  version         integer not null,
  label           text not null,
  weights         jsonb not null,
  scope           text,
  "effectiveFrom" timestamptz not null,
  rationale       text not null
);

create index if not exists matching_policies_scope_idx
  on matching_policies (scope, "effectiveFrom" desc);

-- 20260815120000_add_copilot_interactions.sql
create table if not exists copilot_interactions (
  id text primary key,
  "userId" text references users(id) on delete set null,
  type text not null,
  path text,
  question text,
  response text,
  suggestion text,
  metadata jsonb,
  "createdAt" timestamptz not null default now()
);

create index if not exists copilot_interactions_user_idx on copilot_interactions("userId");
create index if not exists copilot_interactions_path_idx on copilot_interactions(path);

-- 20260820120000_add_programmeid_to_mentorships.sql
alter table mentorships
  add column if not exists "programmeId" text;

create index if not exists mentorships_programme_idx on mentorships("programmeId");

update mentorships m
set "programmeId" = p."programmeId"
from people p
where p.id = m."mentorId"
  and m."programmeId" is null;

-- 20260827120000_add_coordinator_assignment_and_applied_at.sql
alter table people
  add column if not exists "assignedCoordinatorId" text references people(id) on delete set null;

alter table people
  add column if not exists "appliedAt" timestamptz;

create index if not exists people_assigned_coordinator_idx on people("assignedCoordinatorId");
create index if not exists people_applied_at_idx on people("appliedAt");

-- 20260927120000_enable_rls_on_late_tables.sql
alter table invites              enable row level security;
alter table matching_policies    enable row level security;
alter table copilot_interactions enable row level security;

-- 20261008120000_add_account_applications.sql (+ 20261008140000)
-- No passwordHash column: applications come from the imported call for
-- applications, not a signup form, so no password is ever captured.
create table if not exists applications (
  id                text primary key,
  "programmeId"     text not null,
  name              text not null,
  email             text not null,
  "requestedRole"   text not null check ("requestedRole" in ('mentor', 'mentee')),
  "institutionName" text not null,
  specialty         text not null,
  stage             text not null,
  location          text not null,
  motivation        text,
  status            text not null check (status in ('pending', 'approved', 'rejected')),
  "createdAt"       timestamptz not null,
  "reviewedAt"      timestamptz,
  "reviewedBy"      text references users(id) on delete set null,
  "reviewNote"      text,
  "createdUserId"   text references users(id) on delete set null
);

create unique index if not exists applications_pending_email_idx
  on applications (lower(email)) where status = 'pending';

create index if not exists applications_status_idx on applications (status, "createdAt" desc);
create index if not exists applications_email_idx on applications (lower(email));

alter table applications enable row level security;

-- 20261008130000_add_posts.sql
create table if not exists posts (
  id            text primary key,
  "programmeId" text not null,
  slug          text not null,
  title         text not null,
  excerpt       text not null,
  body          text not null,
  "coverImage"  text,
  tags          text[] not null default '{}',
  status        text not null check (status in ('draft', 'published')),
  "authorId"    text references users(id) on delete set null,
  "authorName"  text not null,
  "publishedAt" timestamptz,
  "createdAt"   timestamptz not null,
  "updatedAt"   timestamptz not null
);

create unique index if not exists posts_slug_idx on posts (lower(slug));
create index if not exists posts_published_idx on posts (status, "publishedAt" desc);

alter table posts enable row level security;

commit;
