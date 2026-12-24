-- Broadcasts: one message from one sender to a group, shown under Messages.
--   admin        -> mentors, SYPs and/or programme coordinators
--   coordinator  -> mentors in their programme
--   mentor       -> their own SYPs
-- Recipients are fixed when it is sent ("recipientIds"); "readBy" and
-- "emailedIds" grow as people read it and as its email copy goes out.
-- RLS on with no policies, like every other table: the app checks access.

create table if not exists broadcasts (
  id            text primary key,
  "authorId"    text references people(id) on delete set null,
  "authorRole"  text not null,
  audience      jsonb not null default '[]',
  category      text check (category is null or category in ('general', 'wmw')),
  title         text not null,
  body          text not null,
  "recipientIds" jsonb not null default '[]',
  "readBy"      jsonb not null default '[]',
  "emailWanted" boolean not null default false,
  "emailedIds"  jsonb not null default '[]',
  "createdAt"   timestamptz not null default now()
);
create index if not exists broadcasts_created_idx on broadcasts ("createdAt" desc);

alter table broadcasts enable row level security;
