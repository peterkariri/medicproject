-- Invites: the seat an admin opens for one already-imported person to claim
-- their own login. `programmeId` has no foreign key because `programmes` is
-- a structural/tenant concept the app keeps in seed data, not a live table
-- (see the other tables above, none of which reference it either).
-- Forward-only migration: safe to apply to a live database.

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
