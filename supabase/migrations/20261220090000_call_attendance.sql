-- Video calls run on Jitsi inside the session room. Each person's browser
-- reports when they join and leave; a call counts as a session only when the
-- mentor and SYP were in it together for at least five minutes.
alter table calls add column if not exists attendance jsonb not null default '[]';
alter table calls add column if not exists held boolean;
