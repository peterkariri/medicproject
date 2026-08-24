# Contributing

This is a multi-tenant clinical mentorship platform: every person and
mentorship belongs to exactly one programme, and a coordinator or institution
account must never see (or mutate) another programme's data. That guarantee
is enforced entirely in application code (see [README § Authentication &
authorization](README.md#authentication--authorization)), which means it is
only as strong as every route that touches the database — there is no
database-level backstop beyond RLS denying the anon key everything. Treat the
checklist below as load-bearing, not optional.

## Before you open a PR

```bash
npm run lint
npm run typecheck
npm test
npm run build   # catches server/client boundary issues typecheck alone misses
```

CI (`.github/workflows/ci.yml`) runs the same four on every push and PR
against `main`. A PR that fails any of them will fail CI identically — there
is no "it works locally" exception, since the build step runs on the same
seeded in-memory store as a fresh checkout with no `.env.local`.

## Adding or changing an API route

Every route under `src/app/api/**/route.ts` follows the same shape. When you
add one, or touch an existing one, check off every line — each was a real,
shipped vulnerability at some point in this codebase's history, found by
auditing every route against this exact list:

- [ ] **Wrapped in `withStore(...)`.** Without it, a concurrent request's
      `hydrate()` can swap collections out from under this handler mid-render
      (see `src/lib/api-scope.ts`).
- [ ] **Calls `guard(permission)` before reading or writing anything.** No
      permission argument means *any* signed-in role — mentee included — can
      call it. If the data is oversight-only (roster, health snapshot,
      analytics), gate it on `programme.view` or a narrower permission from
      `src/lib/auth/policy.ts`, not a bare `guard()`.
- [ ] **Takes a record id? Use `guardMentorship`, not a bare `guard`.** A
      permission proves the caller's *role* may do this *kind* of thing; it
      says nothing about whether *this* record — this mentorship, goal,
      milestone, notification, connection — is theirs. `mentorships/[id]`,
      `goals/[id]`, `milestones/[id]`, `messages`, `calls`, `workspaces/[id]`
      and friends all resolve the record and check `isParticipant` /
      `accessLevel` before touching it (`src/lib/auth/access.ts`). A route
      with no equivalent for a client-supplied id is an IDOR waiting to be
      found — this was the single most common bug class in the last audit
      (`goals/[id]`, `milestones/[id]`, `network/[id]`,
      `notifications/[id]`, `insights/[id]` all shipped without one).
- [ ] **Lists or aggregates across people? Scope by programme.** Use
      `scopeOf(auth.auth)` (or `scopeOf({ role, programmeId })` from a server
      component), never `ALL_PROGRAMMES` directly, unless the caller is
      genuinely platform-wide (only the public marketing page and the admin
      console are). `grep -rn ALL_PROGRAMMES src` before merging — every hit
      needs a comment justifying why that one caller is exempt.
- [ ] **A body field naming another person (`ownerId`, `authorId`,
      `assigneeId`, `decidedBy`) is never trusted as "who did this."** Either
      take it from the session (`auth.auth.user.id`) or verify it equals the
      session's id before using it. A record whose author the *caller* can
      set is not an audit trail.
- [ ] **Denied and missing both answer the same way.** Use `noSuchRecord()` /
      `notFound()` for both "no such id" and "not yours" — a 403 vs 404 split
      turns the endpoint into an oracle for enumerating real ids in a tenant
      the caller can't see.

The same checklist applies to server components (pages) that read `db.ts`
directly instead of going through an API route — `getMentorships`,
`getPeople`, `programmeSnapshot` and friends take a `scope` for exactly this
reason. A page is not exempt just because it isn't a `route.ts`; several of
the coordinator/institution/matching consoles shipped with the same
`ALL_PROGRAMMES` leak the API routes had.

## Adding a new domain collection

If it's tenant-owned data (belongs to one programme, directly or via a
person/mentorship it references), give it a way to resolve its owner's
programme and add it to the checklist above's scoping rule. If it's
genuinely platform-wide shared data (like `grants` or `archiveEntries` today
— no programme of their own, rendered unscoped everywhere on purpose), say so
in a comment at the definition site so the next person auditing
`ALL_PROGRAMMES` usages doesn't have to re-derive that decision.

## Tests

- `tests/access.test.ts` is the regression suite for the object-level
  authorization layer (`src/lib/auth/access.ts`) — participant vs. oversight,
  and the tenant boundary between programmes. Add a case here when you change
  what `accessLevel`/`resolveMentorship` allow.
- `tests/collaboration.test.ts` covers `search()`'s programme scoping among
  other things.
- New route-level logic that isn't a thin wrapper over an already-tested
  `lib/` function (the mentorships/goals list endpoints, for example) is
  worth its own test even though this repo doesn't yet have a route-handler
  test harness — extract the scoping decision into a plain function in
  `lib/` where it can be unit tested, rather than leaving it inline only the
  route can exercise.

## Commit / PR hygiene

- Keep PRs scoped to one concern; a security fix and a refactor in the same
  diff make both harder to review.
- Run the full checklist above locally before pushing — CI will catch what
  you miss, but a red CI run on a security-relevant change should never be
  the first time it's seen.
