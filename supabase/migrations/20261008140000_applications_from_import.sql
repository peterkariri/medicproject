-- Applications now arrive from the call-for-applications import, not from a
-- public signup form, so they no longer carry a password.
--
-- When signup was a form on the site the applicant chose a password there and
-- it was held here until approval, so approval could activate the account in
-- one step with no email. There is no form any more: mentors and mentees
-- apply through a Google Form, an admin imports the responses, and the people
-- who meet the criteria are emailed a claim link and choose a password then.
--
-- So the column is dropped rather than made nullable. Keeping it would mean
-- storing a credential for an account that may never exist, on rows that are
-- frequently rejected — and nothing would ever write it.
--
-- Forward-only migration: safe to apply to a live database.

alter table applications drop column if exists "passwordHash";
