-- Create a table for storing Copilot / Copilot interaction events

create table if not exists copilot_interactions (
  id text primary key,
  "userId" text references users(id) on delete set null,
  type text not null,
  path text,
  question text,
  response text,
  suggestion text,
  metadata jsonb,
  "createdAt" timestamptz not null default now()
);

create index if not exists copilot_interactions_user_idx on copilot_interactions("userId");
create index if not exists copilot_interactions_path_idx on copilot_interactions(path);
