-- Add programmeId to people so the app can assign tenants to profiles.
-- Forward-only migration: safe to apply to a live database.

alter table people
  add column if not exists "programmeId" text;

create index if not exists people_programme_idx on people("programmeId");

-- Optionally backfill existing seeded rows to the demo programme. Uncomment to set a default
-- update people set "programmeId" = 'prog-demo' where "programmeId" is null;
