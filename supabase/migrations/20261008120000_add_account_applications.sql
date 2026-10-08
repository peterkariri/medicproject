-- Applications: a person asking for an account, before an admin has decided.
--
-- Deliberately NOT written into `people` or `users`. Those tables are domain
-- data: `users."personId"` and `people."institutionId"` are both NOT NULL
-- foreign keys, so letting signup write there would mean inventing an
-- institution row for everyone who ever fills in the form, and every spam
-- application would land in the roster, the statistics and the matching pool.
-- Keeping applications separate means a rejected one never touches domain data,
-- and approval creates the person and the user together in one step.
--
-- The password is hashed at signup (scrypt, same as `users."passwordHash"`) and
-- carried here so that approval makes the account usable immediately, with the
-- credentials the applicant already chose. Admin approval is the trust gate —
-- there is no emailed code in this flow — so the whole thing works with no SMTP
-- configured. `institutionName` is free text because the applicant cannot be
-- expected to know the id of a row in `institutions`; the admin maps it to a
-- real institution when approving.
--
-- Forward-only migration: safe to apply to a live database.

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
  "passwordHash"    text not null,
  status            text not null check (status in ('pending', 'approved', 'rejected')),
  "createdAt"       timestamptz not null,
  "reviewedAt"      timestamptz,
  "reviewedBy"      text references users(id) on delete set null,
  "reviewNote"      text,
  "createdUserId"   text references users(id) on delete set null
);

-- One open application per address at a time. Partial, so that someone who was
-- rejected can apply again later without tripping it.
create unique index applications_pending_email_idx
  on applications (lower(email)) where status = 'pending';

-- The admin queue reads pending-first, newest-first.
create index applications_status_idx on applications (status, "createdAt" desc);
create index applications_email_idx on applications (lower(email));

alter table applications enable row level security;
