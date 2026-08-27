-- assignedCoordinatorId: who a mentor/mentee record was distributed to at
-- creation time, so "distributed equally among coordinators" is a persisted
-- fact instead of a one-time import toast.
-- appliedAt: when the record was created, so mentee/mentor matching can be
-- processed in true application order instead of incidental array/query order.
-- Forward-only migration: safe to apply to a live database.

alter table people
  add column if not exists "assignedCoordinatorId" text references people(id) on delete set null;

alter table people
  add column if not exists "appliedAt" timestamptz;

create index if not exists people_assigned_coordinator_idx on people("assignedCoordinatorId");
create index if not exists people_applied_at_idx on people("appliedAt");
