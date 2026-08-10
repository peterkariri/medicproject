-- Forward-only migration.
--
-- Two unrelated needs, both additive and safe to run against a live database:
--
--   1. `meetings.joinUrl` — an external conferencing link (Google Meet, Zoom,
--      Teams) attached to a scheduled session. Nullable: a pairing that meets
--      in the in-app room or in person simply leaves it empty. The application
--      validates the value against an allow-list of hosts before it is ever
--      stored, so this column never holds a `javascript:` payload.
--
--   2. Indexes for the ordered, row-capped reads the app now issues. Every
--      hydration query orders by a timestamp and applies a LIMIT; without a
--      matching index Postgres sorts the whole table before discarding all but
--      the first few hundred rows, which is exactly the cost that grows with
--      the platform rather than with the request.

alter table meetings
  add column if not exists "joinUrl" text;

-- Newest-first reads with a LIMIT. DESC matches the query so the planner can
-- walk the index backwards and stop early instead of sorting the table.
create index if not exists notifications_created_idx
  on notifications ("createdAt" desc);

create index if not exists interventions_created_idx
  on interventions ("createdAt" desc);

create index if not exists approved_matches_created_idx
  on approved_matches ("createdAt" desc);

create index if not exists campaigns_created_idx
  on campaigns ("createdAt" desc);

create index if not exists tickets_created_idx
  on tickets ("createdAt" desc);

create index if not exists calls_started_idx
  on calls ("startedAt" desc);

-- Support tickets are read per requester on the support console.
create index if not exists tickets_person_idx
  on tickets ("personId");

-- Sessions are looked up by cookie on every authenticated request, and expired
-- rows are swept in bulk.
create index if not exists sessions_expires_idx
  on sessions ("expiresAt");

-- The archive browser lists closed items newest-first.
create index if not exists archive_entries_closed_idx
  on archive_entries ("closedAt" desc);
