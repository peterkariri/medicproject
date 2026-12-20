-- ---------------------------------------------------------------------------
-- GHMP Career Intelligence — Postgres schema
--
-- Run this once in the Supabase SQL editor (or `psql < supabase/schema.sql`),
-- then load the demo data with `npm run db:seed`.
--
-- This script DROPS every table first, so it is for a clean rebuild only. For
-- an existing database use supabase/migrations/ instead, which never drops.
--
-- Column names are quoted camelCase so rows map 1:1 onto the TypeScript types
-- in src/lib/types.ts with no translation layer between the app and the table.
--
-- Every query runs server-side through the service-role key: the Next.js app
-- is the only client, and authorization is enforced by src/lib/auth/policy.ts
-- before any query is issued. RLS is therefore enabled with no public policies,
-- which denies all access to the anon key.
-- ---------------------------------------------------------------------------

begin;

drop table if exists
  sessions, challenges, users,
  calls, tickets, campaigns, messages,
  approved_matches, interventions,
  support_articles, archive_entries, network_events, network_connections,
  insights, notifications,
  conferences, grants, publications, research_projects,
  competencies, milestones, goals,
  workspaces, meetings, mentorships,
  people, institutions, cohorts, site_settings
cascade;

/* -------------------------------------------------------------------------- */
/* Reference data                                                             */
/* -------------------------------------------------------------------------- */

create table institutions (
  id            text primary key,
  name          text not null,
  "shortName"   text not null,
  type          text not null check (type in ('hospital', 'medical-school')),
  country       text not null,
  metrics       jsonb not null
);

create table people (
  id                  text primary key,
  name                text not null,
  role                text not null check (role in ('mentee','mentor','coordinator','institution','admin')),
  title               text not null,
  specialty           text not null,
  stage               text not null,
  -- Optional: imported people often have no institution on the platform (migration 20261219170000).
  "institutionId"     text references institutions(id) on delete restrict,
  location            text not null,
  languages           text[] not null default '{}',
  interests           text[] not null default '{}',
  email               text not null,
  capacity            integer,
  "impactScore"       integer,
  "mentorshipHoursYtd" integer,
  -- Tenant assignment. No foreign key: programmes is a structural concept in
  -- the app, not a table. Added by migration 20260813120000.
  "programmeId"       text,
  -- Coordinator triage and application tracking (migration 20260827120000).
  "assignedCoordinatorId" text references people(id) on delete set null,
  "appliedAt"         timestamptz,
  -- Cohort years this person took part in (migration 20261219120000).
  cohorts             text[] not null default '{}',
  -- General programme or Women Mentoring Women; matched only within itself.
  category            text not null default 'general' check (category in ('general', 'wmw')),
  -- Set when an admin blocks them (migration 20261219200000); null otherwise.
  "blockedAt"         timestamptz
);

create index people_role_idx on people(role);
create index people_institution_idx on people("institutionId");
create index people_programme_idx on people("programmeId");
create index people_assigned_coordinator_idx on people("assignedCoordinatorId");
create index people_applied_at_idx on people("appliedAt");

/* -------------------------------------------------------------------------- */
/* Mentorships and everything hanging off them                                */
/* -------------------------------------------------------------------------- */

create table mentorships (
  id                 text primary key,
  "mentorId"         text not null references people(id) on delete cascade,
  "menteeId"         text not null references people(id) on delete cascade,
  track              text not null,
  "startedAt"        timestamptz not null,
  status             text not null check (status in ('active','paused','completed')),
  "sessionsCompleted" integer not null default 0,
  "sessionsPlanned"   integer not null default 0,
  "messagesLast30d"   integer not null default 0,
  "lastActivityAt"    timestamptz not null,
  "goalsCompleted"    integer not null default 0,
  "goalsTotal"        integer not null default 0,
  "missedMeetings"    integer not null default 0,
  flags              text[] not null default '{}',
  "clinicalHealth"    integer not null default 0,
  "researchProgress"  integer not null default 0,
  -- Tenant assignment, mirroring people."programmeId" (migration 20260820120000).
  "programmeId"       text,
  -- The cohort year this pairing belongs to (migration 20261219120000).
  cohort              text
);

create index mentorships_mentor_idx on mentorships("mentorId");
create index mentorships_mentee_idx on mentorships("menteeId");
create index mentorships_status_idx on mentorships(status);
create index mentorships_programme_idx on mentorships("programmeId");

create table meetings (
  id             text primary key,
  "mentorshipId" text not null references mentorships(id) on delete cascade,
  title          text not null,
  "startsAt"     timestamptz not null,
  "durationMin"  integer not null default 30,
  status         text not null check (status in ('scheduled','completed','cancelled')),
  modality       text not null check (modality in ('video','in-person')),
  -- External conferencing link (Google Meet, Zoom, Teams). Validated against an
  -- allow-list of hosts in the application before it is ever stored.
  "joinUrl"      text
);

create index meetings_mentorship_idx on meetings("mentorshipId");
create index meetings_starts_idx on meetings("startsAt");

-- Agenda items, action items and files are small ordered lists that are always
-- read with their workspace, so they live in jsonb rather than child tables.
create table workspaces (
  "mentorshipId"    text primary key references mentorships(id) on delete cascade,
  synthesis         jsonb not null,
  notes             text not null default '',
  "notesUpdatedAt"  timestamptz not null,
  agenda            jsonb not null default '[]',
  "actionItems"     jsonb not null default '[]',
  files             jsonb not null default '[]'
);

create table goals (
  id             text primary key,
  "mentorshipId" text not null references mentorships(id) on delete cascade,
  "menteeId"     text not null references people(id) on delete cascade,
  title          text not null,
  detail         text not null,
  "submittedAt"  timestamptz not null,
  status         text not null check (status in ('pending','approved','rejected'))
);

create index goals_mentorship_idx on goals("mentorshipId");
create index goals_status_idx on goals(status);

create table messages (
  id             text primary key,
  "mentorshipId" text not null references mentorships(id) on delete cascade,
  "authorId"     text not null references people(id) on delete cascade,
  body           text not null,
  "createdAt"    timestamptz not null,
  "readBy"       text[] not null default '{}'
);

create index messages_mentorship_idx on messages("mentorshipId", "createdAt");

create table calls (
  id             text primary key,
  "mentorshipId" text not null references mentorships(id) on delete cascade,
  "startedBy"    text not null references people(id) on delete cascade,
  "startedAt"    timestamptz not null,
  "endedAt"      timestamptz,
  "durationMin"  integer,
  "meetingId"    text,
  -- [{personId, joinedAt, lastSeenAt, leftAt}] from the Jitsi session room.
  attendance     jsonb not null default '[]',
  -- Counted as a session: mentor and SYP together for at least five minutes.
  held           boolean
);

create index calls_mentorship_idx on calls("mentorshipId");

create table interventions (
  id             text primary key,
  "mentorshipId" text not null references mentorships(id) on delete cascade,
  note           text not null,
  "createdAt"    timestamptz not null
);

create table approved_matches (
  id          text primary key,
  "menteeId"  text not null references people(id) on delete cascade,
  "mentorId"  text not null references people(id) on delete cascade,
  score       integer not null default 0,
  "createdAt" timestamptz not null,
  -- Decision provenance. Without these a pairing cannot be explained after the
  -- weights change, and an override cannot be told apart from bias.
  "policyId"           text,
  "policyVersion"      integer,
  "contributions"      jsonb,
  "recommendationRank" integer,
  "decisionType"       text check ("decisionType" is null or "decisionType" in ('accepted-recommendation','manual-override')),
  "decidedBy"          text references people(id) on delete set null,
  "overrideReason"     text
);

create index approved_matches_policy_idx on approved_matches("policyId", "policyVersion");
create index approved_matches_decided_by_idx on approved_matches("decidedBy");
create index approved_matches_decision_type_idx on approved_matches("decisionType");

-- The weightings themselves, so a policy referenced by a decision can still be
-- read back after it is superseded.
create table matching_policies (
  id              text primary key,
  version         integer not null,
  label           text not null,
  weights         jsonb not null,
  scope           text,
  "effectiveFrom" timestamptz not null,
  rationale       text not null
);

create index matching_policies_scope_idx on matching_policies(scope, "effectiveFrom" desc);

/* -------------------------------------------------------------------------- */
/* Career progression                                                         */
/* -------------------------------------------------------------------------- */

create table milestones (
  id          text primary key,
  "userId"    text not null references people(id) on delete cascade,
  title       text not null,
  description text not null,
  period      text not null,
  status      text not null check (status in ('completed','current','upcoming')),
  progress    integer not null default 0,
  "dueLabel"  text not null
);

create index milestones_user_idx on milestones("userId");

create table competencies (
  id       text primary key,
  "userId" text not null references people(id) on delete cascade,
  label    text not null,
  value    integer not null,
  unit     text not null check (unit in ('%','h')),
  note     text not null,
  tone     text not null check (tone in ('primary','secondary','info'))
);

create index competencies_user_idx on competencies("userId");

/* -------------------------------------------------------------------------- */
/* Research portfolio                                                         */
/* -------------------------------------------------------------------------- */

create table research_projects (
  id              text primary key,
  "ownerId"       text not null references people(id) on delete cascade,
  title           text not null,
  stage           text not null,
  "coAuthorIds"   text[] not null default '{}',
  "extraAuthors"  integer not null default 0,
  "deadlineLabel" text not null,
  urgent          boolean not null default false
);

create index research_owner_idx on research_projects("ownerId");

create table publications (
  id             text primary key,
  "ownerId"      text not null references people(id) on delete cascade,
  title          text not null,
  journal        text not null,
  date           text not null,
  "impactFactor" numeric not null default 0,
  citations      integer not null default 0,
  "coAuthorIds"  text[] not null default '{}',
  status         text not null check (status in ('published','in-review')),
  "fundingLabel" text
);

create index publications_owner_idx on publications("ownerId");

create table grants (
  id            text primary key,
  title         text not null,
  funder        text not null,
  "amountLabel" text not null,
  description   text not null,
  "matchScore"  integer not null default 0,
  "dueLabel"    text not null,
  urgent        boolean not null default false
);

create table conferences (
  id          text primary key,
  name        text not null,
  location    text not null,
  "dateLabel" text not null,
  status      text not null check (status in ('accepted','abstract-due','submitted')),
  note        text not null
);

/* -------------------------------------------------------------------------- */
/* Programme surfaces                                                         */
/* -------------------------------------------------------------------------- */

create table notifications (
  id          text primary key,
  audience    text[] not null default '{}',
  title       text not null,
  body        text not null,
  "createdAt" timestamptz not null,
  read        boolean not null default false,
  tone        text not null check (tone in ('info','success','risk','error')),
  href        text
);

create table insights (
  id                text primary key,
  audience          text[] not null default '{}',
  eyebrow           text not null,
  title             text not null,
  body              text not null,
  "primaryAction"   text not null,
  "secondaryAction" text not null,
  dismissed         boolean not null default false
);

create table network_connections (
  id           text primary key,
  "personId"   text not null references people(id) on delete cascade,
  relationship text not null,
  mutuals      integer not null default 0,
  status       text not null check (status in ('connected','suggested','pending')),
  reason       text not null
);

create table network_events (
  id          text primary key,
  name        text not null,
  location    text not null,
  "dateLabel" text not null,
  attendees   integer not null default 0,
  tag         text not null
);

create table archive_entries (
  id         text primary key,
  title      text not null,
  kind       text not null check (kind in ('mentorship','session','project','report')),
  "closedAt" timestamptz not null,
  summary    text not null
);

create table support_articles (
  id       text primary key,
  category text not null,
  question text not null,
  answer   text not null
);

create table tickets (
  id          text primary key,
  "personId"  text not null references people(id) on delete cascade,
  category    text not null,
  subject     text not null,
  body        text not null,
  "createdAt" timestamptz not null,
  status      text not null check (status in ('open','answered'))
);

create table campaigns (
  id          text primary key,
  title       text not null,
  specialty   text not null,
  target      integer not null default 0,
  note        text not null default '',
  "createdBy" text not null references people(id) on delete cascade,
  "createdAt" timestamptz not null,
  status      text not null check (status in ('running','closed'))
);

/* -------------------------------------------------------------------------- */
/* Accounts — passwords and sessions stay under this app's control            */
/* -------------------------------------------------------------------------- */

create table users (
  id                 text primary key,
  email              text not null unique,
  name               text not null,
  role               text not null check (role in ('mentee','mentor','coordinator','institution','admin')),
  "personId"         text not null references people(id) on delete cascade,
  "passwordHash"     text not null,
  status             text not null check (status in ('active','pending-verification','locked')),
  "twoFactorEnabled" boolean not null default true,
  "emailVerified"    boolean not null default false,
  "createdAt"        timestamptz not null,
  "lastLoginAt"      timestamptz,
  "failedLogins"     integer not null default 0
);

create unique index users_email_idx on users(lower(email));

create table sessions (
  id          text primary key,
  "userId"    text not null references users(id) on delete cascade,
  "createdAt" timestamptz not null,
  "expiresAt" bigint not null,
  "userAgent" text,
  "viewAs"    text
);

create index sessions_user_idx on sessions("userId");

create table challenges (
  id          text primary key,
  "userId"    text not null references users(id) on delete cascade,
  email       text not null,
  purpose     text not null check (purpose in ('login','signup','reset')),
  "codeHash"  text not null,
  "expiresAt" bigint not null,
  "sentAt"    bigint not null,
  attempts    integer not null default 0,
  consumed    boolean not null default false
);

create index challenges_user_idx on challenges("userId", purpose);

-- The seat an admin opens for one already-imported person to claim their own
-- login. "programmeId" has no foreign key: programmes is a structural/tenant
-- concept the app keeps in seed data, not a live table (nothing above
-- references it either).
create table invites (
  id            text primary key,
  "programmeId" text not null,
  "personId"    text not null references people(id) on delete cascade,
  email         text not null,
  role          text not null check (role in ('mentor', 'mentee', 'coordinator')),
  code          text not null,
  "createdBy"   text not null references users(id) on delete restrict,
  "createdAt"   timestamptz not null,
  "expiresAt"   timestamptz not null,
  "acceptedAt"  timestamptz,
  "acceptedBy"  text references users(id) on delete set null,
  "revokedAt"   timestamptz
);

create unique index invites_code_idx on invites(code);
create index invites_person_idx on invites("personId");
create index invites_email_idx on invites(lower(email));

create table mail_log (
  id         text primary key,
  "personId" text not null,
  kind       text not null check (kind in ('invite', 'match')),
  ref        text not null,
  cohort     text,
  email      text not null,
  "sentAt"   timestamptz not null default now()
);
create unique index mail_log_once_idx on mail_log (kind, "personId", ref);
create index mail_log_person_idx on mail_log ("personId");

/* -------------------------------------------------------------------------- */
/* Lock the tables down                                                       */
/* -------------------------------------------------------------------------- */

-- No policies are created, so RLS denies everything to the anon and
-- authenticated keys. The service-role key used by the server bypasses RLS.
-- ---------------------------------------------------------------------------
-- AI coach / copilot event log (migration 20260815120000).
--
-- The sensitive text fields are written as an encrypted blob into `metadata`
-- rather than into the question/response/suggestion columns; those columns
-- remain for older rows and for deployments with no encryption key, where the
-- app drops the text instead of storing it in the clear.
-- ---------------------------------------------------------------------------

create table copilot_interactions (
  id           text primary key,
  "userId"     text references users(id) on delete set null,
  type         text not null,
  path         text,
  question     text,
  response     text,
  suggestion   text,
  metadata     jsonb,
  "createdAt"  timestamptz not null default now()
);

create index copilot_interactions_user_idx on copilot_interactions("userId");
create index copilot_interactions_path_idx on copilot_interactions(path);

-- ---------------------------------------------------------------------------
-- Indexes backing every ordered, row-capped read (migration 20260810120000).
-- Each collection in db.ts has an explicit `limit` with an ORDER BY; without
-- these the cap still bounds the payload but Postgres sorts the whole table
-- to find the top rows.
-- ---------------------------------------------------------------------------

create index notifications_created_idx    on notifications ("createdAt" desc);
create index interventions_created_idx    on interventions ("createdAt" desc);
create index approved_matches_created_idx on approved_matches ("createdAt" desc);
create index campaigns_created_idx        on campaigns ("createdAt" desc);
create index tickets_created_idx          on tickets ("createdAt" desc);
create index calls_started_idx            on calls ("startedAt" desc);
create index tickets_person_idx           on tickets ("personId");
create index sessions_expires_idx         on sessions ("expiresAt");
create index archive_entries_closed_idx   on archive_entries ("closedAt" desc);

-- ---------------------------------------------------------------------------
-- Account applications (migration 20261008120000).
--
-- Someone asking for an account, before an admin has decided. Kept out of
-- `people`/`users` so a rejected application never touches domain data, and so
-- signup does not have to invent an institution row to satisfy
-- people."institutionId". Approval creates the person and the user together.
-- ---------------------------------------------------------------------------

create table applications (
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

create unique index applications_pending_email_idx
  on applications (lower(email)) where status = 'pending';
create index applications_status_idx on applications (status, "createdAt" desc);
create index applications_email_idx on applications (lower(email));

-- ---------------------------------------------------------------------------
-- Blog posts, authored in the admin console (migration 20261008130000).
--
-- Body is Markdown, rendered to React elements rather than to an HTML string,
-- so a post can never inject script.
-- ---------------------------------------------------------------------------

create table posts (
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

create unique index posts_slug_idx on posts (lower(slug));
create index posts_published_idx on posts (status, "publishedAt" desc);

-- Cohort years (migration 20261219120000). At most one is current.
create table cohorts (
  id          text primary key,
  label       text not null,
  active      boolean not null default false,
  "createdAt" timestamptz not null default now()
);
create unique index cohorts_label_idx on cohorts (lower(label));
create unique index cohorts_one_active_idx on cohorts (active) where active;
create index people_cohorts_idx on people using gin (cohorts);
create index people_category_idx on people (category);
create index mentorships_cohort_idx on mentorships (cohort);

-- The calendar and application form links the admin edits (migration 20261219120000).
create table site_settings (
  key         text primary key,
  value       jsonb not null,
  "updatedAt" timestamptz not null default now(),
  "updatedBy" text
);

-- Contact-form messages and anonymous site analytics (migration 20261021120000).
create table inquiries (
  id          text primary key,
  name        text not null,
  email       text not null,
  message     text not null,
  status      text not null default 'new' check (status in ('new', 'replied', 'archived')),
  emailed     boolean not null default false,
  "createdAt" timestamptz not null default now()
);
create index inquiries_created_idx on inquiries ("createdAt" desc);

create table site_events (
  id          text primary key,
  kind        text not null check (kind in ('page_view', 'assistant')),
  label       text not null,
  "createdAt" timestamptz not null default now()
);
create index site_events_kind_created_idx on site_events (kind, "createdAt" desc);

create view site_event_daily with (security_invoker = true) as
  select kind, label, ("createdAt" at time zone 'utc')::date as day, count(*)::int as count
  from site_events
  where "createdAt" > now() - interval '90 days'
  group by kind, label, ("createdAt" at time zone 'utc')::date;
revoke all on site_event_daily from anon, authenticated;

alter table institutions        enable row level security;
alter table people              enable row level security;
alter table mentorships         enable row level security;
alter table meetings            enable row level security;
alter table workspaces          enable row level security;
alter table goals               enable row level security;
alter table messages            enable row level security;
alter table calls               enable row level security;
alter table interventions       enable row level security;
alter table approved_matches    enable row level security;
alter table milestones          enable row level security;
alter table competencies        enable row level security;
alter table research_projects   enable row level security;
alter table publications        enable row level security;
alter table grants              enable row level security;
alter table conferences         enable row level security;
alter table notifications       enable row level security;
alter table insights            enable row level security;
alter table network_connections enable row level security;
alter table network_events      enable row level security;
alter table archive_entries     enable row level security;
alter table support_articles    enable row level security;
alter table tickets             enable row level security;
alter table campaigns           enable row level security;
alter table users               enable row level security;
alter table sessions            enable row level security;
alter table challenges          enable row level security;
alter table invites             enable row level security;
alter table matching_policies   enable row level security;
alter table copilot_interactions enable row level security;
alter table applications        enable row level security;
alter table posts               enable row level security;
alter table inquiries           enable row level security;
alter table site_events         enable row level security;
alter table cohorts             enable row level security;
alter table site_settings       enable row level security;
alter table mail_log            enable row level security;

commit;
