-- Lets an admin block a person: they can't sign in, redeem an invite, be
-- matched or be emailed until unblocked. Null means not blocked. Nothing else
-- is changed.

alter table people add column if not exists "blockedAt" timestamptz;
