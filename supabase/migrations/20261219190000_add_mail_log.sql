-- Which letters each person has been sent: the invite with their activation
-- link, and the letter introducing them to their match. Lets the admin press
-- "Send" again after adding people without anyone getting a second copy.
-- Nothing else is changed.

create table if not exists mail_log (
  id         text primary key,
  "personId" text not null,
  kind       text not null check (kind in ('invite', 'match')),
  -- What the letter was about: the cohort year for an invite, the pairings for a match letter.
  ref        text not null,
  cohort     text,
  email      text not null,
  "sentAt"   timestamptz not null default now()
);

create unique index if not exists mail_log_once_idx on mail_log (kind, "personId", ref);
create index if not exists mail_log_person_idx on mail_log ("personId");

alter table mail_log enable row level security;
