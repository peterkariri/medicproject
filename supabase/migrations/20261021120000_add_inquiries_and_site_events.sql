-- Messages from the public contact form, and anonymous site analytics.
--
-- Forward-only and idempotent: safe to run on the live database, and safe to
-- run twice.

-- ---------------------------------------------------------------------------
-- inquiries
--
-- The contact form used to exist only as an email to the team inbox, so a
-- failed send lost the message entirely and the admin console never saw any
-- of them. Each one is now kept here first; the email is a notification.
-- ---------------------------------------------------------------------------
create table if not exists inquiries (
  id          text primary key,
  name        text not null,
  email       text not null,
  message     text not null,
  status      text not null default 'new' check (status in ('new', 'replied', 'archived')),
  emailed     boolean not null default false,
  "createdAt" timestamptz not null default now()
);

create index if not exists inquiries_created_idx on inquiries ("createdAt" desc);

-- No policies: only the server's service role (which bypasses RLS) can read
-- or write. The public and signed-in roles see nothing.
alter table inquiries enable row level security;

-- ---------------------------------------------------------------------------
-- site_events
--
-- Which public pages are read, and what the site assistant is asked about —
-- for the admin console's analytics. No visitor identifier of any kind: no
-- cookie, no IP address, no user agent. Just what happened, and when.
-- ---------------------------------------------------------------------------
create table if not exists site_events (
  id          text primary key,
  kind        text not null check (kind in ('page_view', 'assistant')),
  label       text not null,
  "createdAt" timestamptz not null default now()
);

create index if not exists site_events_kind_created_idx on site_events (kind, "createdAt" desc);

alter table site_events enable row level security;

-- Daily totals for the console, so it reads a few hundred rows of counts
-- rather than every event. security_invoker keeps RLS in force for anyone
-- but the service role.
create or replace view site_event_daily with (security_invoker = true) as
  select kind, label, ("createdAt" at time zone 'utc')::date as day, count(*)::int as count
  from site_events
  where "createdAt" > now() - interval '90 days'
  group by kind, label, ("createdAt" at time zone 'utc')::date;

revoke all on site_event_daily from anon, authenticated;
