-- Add programmeId to mentorships, mirroring the people migration.
-- Forward-only migration: safe to apply to a live database.
--
-- Without this, `approveMatch` in db.ts fails outright: the in-memory
-- Mentorship always carries a programmeId (multi-tenant scoping needs it),
-- but the live table had nowhere to put it, so every approval's insert was
-- rejected by Postgres before this migration existed.

alter table mentorships
  add column if not exists "programmeId" text;

create index if not exists mentorships_programme_idx on mentorships("programmeId");

-- Backfill existing rows from the mentor's own programmeId — a mentorship
-- can't span two programmes (approveMatch refuses to create one that would),
-- so the mentor's programme is always the right value.
update mentorships m
set "programmeId" = p."programmeId"
from people p
where p.id = m."mentorId"
  and m."programmeId" is null;
