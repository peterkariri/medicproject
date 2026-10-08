-- Blog posts, authored in the admin console.
--
-- Body is Markdown, rendered to React elements by a small subset parser
-- (src/lib/markdown.ts) rather than to an HTML string. Nothing here is ever
-- passed to dangerouslySetInnerHTML, so a post cannot inject script even if
-- an author account is compromised — which matters more than usual on a
-- platform whose other tables hold health professionals' personal data.
--
-- `slug` is the public URL and is unique. `publishedAt` is null until the
-- post goes live, so an admin can draft over several sittings; the public
-- list filters on status rather than date, and uses publishedAt only to order.
--
-- Forward-only migration: safe to apply to a live database.

create table posts (
  id            text primary key,
  "programmeId" text not null,
  slug          text not null,
  title         text not null,
  excerpt       text not null,
  body          text not null,
  "coverImage"  text,
  tags          text[] not null default '{}',
  status        text not null check (status in ('draft', 'published')),
  "authorId"    text references users(id) on delete set null,
  "authorName"  text not null,
  "publishedAt" timestamptz,
  "createdAt"   timestamptz not null,
  "updatedAt"   timestamptz not null
);

create unique index posts_slug_idx on posts (lower(slug));
-- The public list: published only, newest first.
create index posts_published_idx on posts (status, "publishedAt" desc);

alter table posts enable row level security;
