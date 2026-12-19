-- Which application form each mentor and SYP came through: the General
-- programme or Women Mentoring Women. Matching pairs people only within the
-- same category. Existing people are General, except the seeded WMW
-- programme's. Nothing is deleted.

alter table people add column if not exists category text not null default 'general';

alter table people drop constraint if exists people_category_check;
alter table people add constraint people_category_check check (category in ('general', 'wmw'));

update people set category = 'wmw' where "programmeId" = 'prog-wmw' and category = 'general';

create index if not exists people_category_idx on people (category);
