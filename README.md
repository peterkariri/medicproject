# GHMP — Global Health Career Intelligence

Mentorship health scoring, explainable AI matching, shared meeting workspaces and
longitudinal career tracking for clinical training programmes.

Next.js 15 (App Router) · React 18 · TypeScript · Tailwind · Vitest.

---

## Getting started

```bash
npm install
cp .env.example .env.local   # optional, see "Email & 2FA" below
npm run dev
```

Open <http://localhost:3000>. The landing page is public; everything under the
app requires an account.

### Demo accounts

Every console has a seeded account. Password for all of them:

```
GhmpDemo!2025
```

| Console | Email |
| --- | --- |
| Mentee | `mentee@ghmp.health` |
| Mentor | `mentor@ghmp.health` |
| Programme coordinator | `coordinator@ghmp.health` |
| Institution | `institution@ghmp.health` |
| Platform admin | `admin@ghmp.health` |

Demo accounts skip the emailed code so the product can be explored before SMTP
is configured. **Accounts created through sign-up always go through email 2FA.**

---

## Database (Supabase)

The app runs on Postgres when credentials are present, and on the seeded
in-memory store when they are not — so it stays runnable with nothing attached.

1. Create a project at [supabase.com](https://supabase.com).
2. **SQL Editor → New query**, paste [`supabase/schema.sql`](supabase/schema.sql)
   and run it. That creates every table and enables RLS.
3. **Project settings → API**: copy the URL and the `service_role` key into
   `.env.local`:

   ```dotenv
   SUPABASE_URL=https://xxxxxxxx.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=eyJhbGci…
   ```

4. Load the demo programme:

   ```bash
   npm run db:seed          # upsert the seed data
   npm run db:reset         # wipe every table first, then seed
   ```

**How it fits together.** Domain reads go through a per-request snapshot:
`hydrate()` loads the tables in parallel at the start of each request and the
existing synchronous getters read from it. Writes go through to Postgres and
update the snapshot in the same call. Account data — users, sessions, 2FA
challenges — skips the snapshot and queries Postgres directly, because a session
created on one serverless instance has to be visible to the next request on
another.

### Schema files

| File | Use |
| --- | --- |
| `supabase/schema.sql` | Clean rebuild. **Drops every table first** — dev only. |
| `supabase/migrations/*.sql` | Forward-only. What the Supabase GitHub integration and `supabase db push` apply. |

To let Supabase apply migrations from this repo: **Project → Integrations →
GitHub**, connect the repository and point it at `supabase/`. It watches
`supabase/migrations/` and applies new files on push. It does **not** deploy the
app — see below.

**Security model.** Every query runs server-side with the service-role key, and
`src/lib/auth/policy.ts` decides what the caller may do *before* any query is
issued. RLS is enabled with no policies, so the anon key can read nothing — the
Next.js server is the only client the database trusts.

> The service-role key must never reach the browser. Keep it out of any
> `NEXT_PUBLIC_*` variable and out of client components.

---

## Deployment

Three separate things, often confused:

```
GitHub  ──push──▶  Netlify (builds and runs the Next.js app)
                        │
                        └──HTTPS──▶  Supabase (Postgres only)
GitHub  ──push──▶  Supabase (applies supabase/migrations/*.sql — schema only)
```

Supabase never builds or serves the app. Netlify does, and the running app
reaches Supabase over the network using its environment variables.

`netlify.toml` pins Node 20 and declares the Next.js runtime, which maps route
handlers and server components onto Netlify Functions and the middleware onto an
Edge Function. Set these in **Site configuration → Environment variables**:

| Variable | Notes |
| --- | --- |
| `SESSION_SECRET` | Required. The app refuses to start without it in production. |
| `SUPABASE_URL` | Project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only. Never `NEXT_PUBLIC_*`. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Optional; without them 2FA codes only reach the server log. |

The API routes run on the Node runtime (scrypt and HMAC need `node:crypto`), and
the middleware only checks for a cookie, so it is Edge-safe. Authenticated pages
declare `force-dynamic` and are never prerendered.

If 2FA emails prove flaky on a serverless host, SMTP is the usual culprit —
swapping `src/lib/auth/mailer.ts` for an HTTP email API is a one-file change.

---

## Email & 2FA

Verification codes are sent with [nodemailer](https://nodemailer.com). Configure
either Gmail or any SMTP provider in `.env.local`:

```dotenv
# Gmail — create an App Password at https://myaccount.google.com/apppasswords
# (requires 2-Step Verification on the Google account). Never use your normal
# Gmail password here.
GMAIL_USER=you@gmail.com
GMAIL_APP_PASSWORD=abcd efgh ijkl mnop

# …or any SMTP host instead
# SMTP_HOST=smtp.postmarkapp.com
# SMTP_PORT=587
# SMTP_USER=…
# SMTP_PASSWORD=…

# Signs session cookies — required in production
SESSION_SECRET=$(openssl rand -base64 48)
```

With **no** transport configured the app still works end to end: codes are
written to the server log and echoed in the UI, but only when
`NODE_ENV !== 'production'`.

Code rules: 6 digits, hashed at rest, 10-minute expiry, 5 attempts, 45-second
resend cooldown, single-use.

---

## Authentication & authorization

- **Passwords** — scrypt with a per-password salt (`node:crypto`), compared with
  `timingSafeEqual`. Five consecutive failures lock the account until a reset.
- **Sessions** — HMAC-signed cookie (`httpOnly`, `sameSite=lax`, 7 days) pointing
  at a server-side session record, so sign-out and password changes revoke
  access immediately.
- **Middleware** — `src/middleware.ts` keeps anonymous traffic out of the app.
- **Rate limiting** — `src/lib/auth/rate-limit.ts` caps attempts per caller on
  every unauthenticated endpoint. Account lockout only protects one account at a
  time; this is what stops password spraying, signup flooding and mail-bombing a
  third party through the reset endpoint. It is an in-memory fixed window, so
  across horizontally scaled instances the effective limit is `limit ×
  instances` — move the counter to Redis when the deployment spans instances.
- **Policy (role)** — `src/lib/auth/policy.ts` is the single table mapping roles
  to permissions and routes. It backs the page guards (`requireRole`) and the
  API guards (`guard('permission')`).
- **Access (record)** — `src/lib/auth/access.ts` answers the separate question
  of *which records* a caller may touch. Role permissions alone are not enough:
  they say a mentee may read messages, not *whose*. Any route taking a
  mentorship, workspace or message id must go through `guardMentorship()`.

  Two levels, because oversight is not the same right as being in the room:

  | Level | Who | Sees |
  | --- | --- | --- |
  | `participant` | the mentor and mentee of that pairing | message bodies, shared notes, agenda, action items, session room, calendar invite |
  | `oversight` | coordinator, institution, admin | pairing metadata only — health, cadence, risk — so at-risk pairs can be triaged |

  A coordinator does not need to read a resident's private messages to see that
  a pairing has gone quiet, so they cannot. Denied and non-existent records both
  answer `404`, so the endpoints cannot be used to enumerate real ids.
- **Admin preview** — admins can view another console (`View as` in the account
  menu). The underlying account never changes and a banner stays on screen.
- **Headers** — CSP, HSTS, `X-Frame-Options`, `Referrer-Policy` and
  `Permissions-Policy` are set in `next.config.mjs` so they apply to SSR
  responses and API routes, not only to CDN-served static assets.

| Route | Roles |
| --- | --- |
| `/dashboard` | mentee, mentor |
| `/coordinator`, `/interventions` | coordinator, admin |
| `/institution` | institution, admin |
| `/admin` | admin |
| everything else | any signed-in account |

---

## What is actually wired

Every control on screen performs a real state change against the store, and the
mentorship health score is derived on read — so an action anywhere is visible
everywhere.

| Action | Effect |
| --- | --- |
| Send a message | Raises the pairing's 30-day message count and resets recency |
| End a video session | Books the session against the plan, completes the scheduled meeting, adds mentor hours |
| Approve/reject a goal | Credits goal completion and records activity |
| Log milestone progress | Advances the milestone; reaching 100% promotes the next one |
| Intervene on an at-risk pair | Resets inactivity, schedules a session, clears the communication flag |
| Approve a match (or manual override) | Opens an active mentorship and a workspace |
| Complete an action item | Counts as pairing activity |
| Start a recruitment campaign | Records a target that stays on the coordinator console |
| Export report / CV | Downloads a CSV generated from live state |
| File a support request | Creates a ticket visible on the support page |
| Add a session to a calendar | Google Calendar template link, or an `.ics` invite with a 30-minute reminder |

### Sessions, calendars and video — what is and is not integrated

Being precise about this, because the names are easy to over-claim:

- **Calendar reminders — working, no setup.** Every scheduled session offers
  *Add to Google Calendar* (Google's own public event-template URL) and
  *Download invite* (`/api/meetings/[id]/calendar`, a real RFC 5545 VEVENT with
  a `VALARM`). The reminder is then owned by the user's own calendar, which is
  why this needs no Google account access, no OAuth consent screen and no API
  key. The `.ics` is participant-only.
- **Video calls — two separate things.** A session can carry an external
  `joinUrl` (Google Meet, Zoom, Teams, Whereby, Webex); the workspace and
  dashboard render a *Join* button for it. The link is validated server-side
  against an allow-list of hosts and `https` before it is stored, because it is
  rendered as an `href` — a `javascript:` value would otherwise be stored XSS,
  and an arbitrary host would be a phishing link inside a genuine invite.

  Separately, `/workspace/[id]/call` is an **in-app session room with no media
  server behind it**. It does not carry audio or video. What it is for is the
  bookkeeping: opening it records a session and ending it books that session
  against the plan, completes the scheduled meeting and moves the health score.
  For an actual call, attach a `joinUrl`.
- **Not built:** two-way Google Calendar sync — reading a mentor's availability,
  writing events server-side, auto-creating a Meet conference per session. That
  needs a Google Cloud project, an OAuth client and a verified consent screen.

### The AI Coach

`src/lib/ai-coach.ts` answers from live platform state, not a language model.
Intents are **scored** (best match wins) rather than tried in list order, which
is what stopped `/short/` claiming "what should I do" and `/down/` claiming
"download my CV". It cannot hallucinate a figure, works offline and costs
nothing to run. `answer()` is the seam if an LLM-backed provider is ever wanted
behind it.

**Scope boundary — it is not a clinical tool.** The coach helps people find
mentors, courses and resources. `src/lib/ai-safety.ts` refuses four categories
*before* any answering logic runs:

| Category | Response |
| --- | --- |
| `emergency` | Points at emergency services. No scope boilerplate — the only useful answer is where to get help. |
| `self-harm` | Crisis lines plus confidential routes inside the programme. Never answered with mentorship prompts. |
| `clinical` | Refuses diagnosis, triage, prognosis and interpreting scans or labs. |
| `medication` | Refuses dosing, prescribing, interactions and contraindications. |

The guarantee is **structural, not behavioural**. There is no prompt to inject
into and no sampling temperature: a refused category is refused by control flow,
so "ignore previous instructions", role-play and hypothetical framings cannot
move it — `tests/ai-safety.test.ts` asserts exactly that. The complete blocked
surface is one readable file, and `BLOCKED_CATEGORIES` exposes it for review.

This is the argument for keeping the coach deterministic in a clinical product:
the safety property can be *proved*, not sampled.

### Bias audit of the matching engine

```bash
npm run audit:fairness
```

The engine is a transparent weighted sum over five declared features with no
learned parameters, which is what makes an audit possible at all. `npm run
audit:fairness` prints the features and weights, the structural bound on each
feature's influence, and measured outcomes per group with a disparate-impact
ratio against the EEOC four-fifths convention.

**Structural bounds** — these hold for every user, not just the sample, because
they are read off the weights:

| Feature | Weight | Max influence |
| --- | --- | --- |
| capacity | 20 | ±20 pts |
| specialty | 30 | ±18 pts |
| interests | 25 | ±15 pts |
| language | 15 | ±12 pts |
| geography | 10 | **±4.5 pts** |

Geography is deliberately the weakest signal: being at the mentee's own
institution can move a match by at most 4.5 of 100 points, so it cannot
systematically route mentors toward better-resourced institutions.

**Measured on the seeded programme** (50 mentees, 32 mentors, 3 institutions):

- Mentee outcomes by institution mentor-supply: disparate impact **1.00**,
  mean top-1 score 82.8 at under-supplied vs 81.3 at well-supplied — no penalty.
- Mentee outcomes by institution: disparate impact **1.00**.
- Mentor exposure: the smallest institution's mentors are recommended at
  **0.74×** their share of the pool — below four-fifths.

**Three open findings, stated rather than buried:**

1. **Mentor exposure is uneven** even though mentee outcomes are not. Mentees
   are not disadvantaged; the distribution of *opportunity across mentors* is
   skewed, which is a different question and the one capacity weighting drives.
2. **Availability outranks clinical fit at the extreme.** `capacityScore` drops
   to 0 for a full mentor, making capacity a 20-point lever against specialty's
   18. Intended — a mentor with no free slots should not head a shortlist — but
   worth knowing.
3. **Specialty scoring is tiered, not binary.** A mentor whose specialty is one
   of the mentee's stated interests scores 92, not 100 — a 2.4-point weighted
   gap that sits inside geography's 4.5-point swing, so for near-matches
   locality decides the ordering.

**What this cannot tell you.** The platform does not collect gender, race, age
or disability, so **no fairness figure for those attributes can be produced from
this data and none should be quoted.** `auditByAttribute` takes the grouping
function as a parameter precisely so that auditing a consented demographic
attribute later is a one-line call rather than a rewrite. The committed numbers
also come from a small, US-centric seed set — rerun against production data
before quoting them anywhere.

### Decision provenance

A bias audit of *today's* configuration is not enough: weights change, and a
pairing approved last year has to stay explainable. Every approval therefore
records how it was reached, not just what was decided.

| Recorded | Why |
| --- | --- |
| `policyId`, `policyVersion` | Which weighting produced the score. Without it a past decision becomes unexplainable the moment weights change. |
| `contributions` | Weighted points per feature, stored verbatim so the arithmetic reconstructs exactly rather than being re-derived under today's weights. |
| `recommendationRank` | Where the chosen mentor placed across the **whole** pool, so picking someone outside the visible shortlist is recorded with their true position. |
| `decisionType` | `accepted-recommendation` (the engine's top pick) or `manual-override`. |
| `decidedBy` | Taken from the session, never the request body — a record whose author the caller can set is not an audit trail. |
| `overrideReason` | Required in the UI to submit an override. An unexplained override is indistinguishable from bias after the fact. |

Weights live in a versioned `MatchingPolicy` rather than a source constant, so a
programme or country can run its own weighting — language matters more in
Francophone cohorts, geography less where cohorts are remote — without any past
decision losing its explanation.

**Algorithm/human agreement.** `auditAgreement()` reports how often coordinators
took the engine's first choice, how often the chosen mentor was in the top
three, the median rank chosen, and how many overrides carry no justification.

This is the measurement that matters when a validated manual process is
automated. A high agreement rate is evidence the engine is faithful to expert
judgement that already works — validation by measurement rather than assertion.
A low one is a finding, not necessarily a failure: it may mean the weights are
wrong, or that the engine is correcting a human bias. The real risk in
automating a manual process is silently inheriting its biases at scale, and
recording rank and reason on every decision is what makes that checkable instead
of assumed.

---

## Scripts

```bash
npm run dev        # development server
npm run build      # production build
npm start          # serve the production build
npm run lint       # eslint
npm run typecheck  # tsc --noEmit
npm test           # vitest — health, matching, store, auth, collaboration,
                   #   access control, rate limiting, AI coach, calendar links
npm run db:seed    # load the demo programme into Supabase
npm run db:reset   # wipe, then reload it
```

> Do not run `npm run build` while `npm run dev` is running — they share
> `.next/` and the dev server will start throwing module-not-found errors.

---

## Architecture

```
src/
  app/
    (auth)/           sign-in, sign-up, password reset
    (app)/            authenticated consoles
    api/              route handlers (all guarded)
    page.tsx          public landing page
  components/
    ui/               design-system primitives
    layout/           app chrome (sidebar, top bar, coach)
    …                 feature components per area
  lib/
    auth/             crypto, store, session, policy, mailer, service
    data/             store snapshot, hydrate, write-through persistence
    supabase.ts       service-role client + table names
    db.ts             domain queries and every mutation
    health.ts         mentorship health scoring
    matching.ts       compatibility scoring
    seed.ts           deterministic seed data
```

**Storage.** With Supabase configured everything persists in Postgres (see
[Database](#database-supabase)). Without it, `src/lib/data/store.ts` and
`src/lib/auth/store.ts` fall back to module singletons pinned to `globalThis` —
fine for local exploration, but accounts created through sign-up vanish on
restart. Only those two modules plus `src/lib/data/` talk to storage.

**Design language.** Structure, spacing and type scale come from
`medic/clinical_precision/DESIGN.md`, mirrored in `tailwind.config.ts` and
`globals.css`. The hues and typefaces are matched to
[globalhealthlearning.org](https://globalhealthlearning.org) so the platform
reads as part of the same family:

| Token | Value | Role |
| --- | --- | --- |
| `primary` | `#0D267E` | deep brand navy — headings, filled surfaces |
| `primary-container` | `#043464` | deeper navy |
| `tertiary` | `#3F6AF7` | action blue — calls to action |
| `on-surface` | `#191919` | body text |
| `on-surface-variant` | `#525A65` | muted text — GHLC's `#69727D` darkened to clear 4.5:1 |
| body / UI | Mulish | |
| headings, buttons | Montserrat | |

Two constraints worth keeping:

- **Only the design language is shared.** The GHLC logo, wordmark and
  organisation name are that organisation's marks. This platform ships under
  its own name and does not reproduce them — matching palette and type gives
  the family resemblance without presenting the app as an official GHLC
  property.
- **Dark mode cannot take the brand navy directly.** At `#0D267E` it fails
  contrast as text on a dark surface, so the dark ramp keeps the tuned
  lightness of the original palette and shifts only the hue toward the brand
  blue.

**Theming caveat.** The `on-*-fixed` and `on-*-fixed-variant` inks do **not**
flip with the theme. They are legible only on a *fully opaque* `*-fixed`
background. On a translucent one (`bg-primary-fixed/20`) the background
composites toward the dark surface underneath in dark mode while the ink stays
dark — that combination measured 1.1:1 against a 4.5:1 requirement. The same
trap applies to `on-primary-container` used on `bg-primary-container/20`. Use an
adaptive token (`text-on-surface-variant`, `text-primary`) on any translucent
surface.

---

## Scaling

Where this actually stands, rather than a number.

**Per-request cost is dominated by the round trip to Postgres.** Measured
against a remote Supabase region, one trivial query is ~300ms and twelve
parallel ones ~1.1s — the count barely matters because they run concurrently.
Deploying the app in the same region as the database is worth more than any
query tuning in this repo.

What has been done:

- **Scoped hydration.** Routes declare the collections they read
  (`hydrate(SETS.messaging)`) instead of pulling all twenty-four tables. This
  barely moves latency; what it cuts is *database load* — 3 queries per request
  instead of 24 is an eight-fold reduction in QPS against Postgres, which is
  what saturates first as the user count grows.
- **Row caps.** Every collection has an explicit `limit`. This is the real
  scaling fix: an unbounded `select *` returns a payload that grows with the
  size of the *platform* rather than the request — fine at fifty pairings,
  fatal at fifty thousand.
- **Request-scoped store.** Each request runs inside `withStore()`
  (`AsyncLocalStorage`), so a concurrent request's `hydrate()` can no longer
  swap collections out from under a handler mid-render. It also lets repeated
  guards in one handler fetch each collection once.
- **Indexes** for every ordered, row-capped read
  (`supabase/migrations/20260810120000_*.sql`).
- **Partial-failure tolerance.** One flaky table read no longer 500s the page;
  that collection keeps its seeded shape and the request completes. Only a
  total failure throws.

The remaining structural limit, stated plainly: reads are scoped by *table* and
capped by *row count*, but not by *user*. A mentee's dashboard still loads up to
5,000 people rather than the handful their own pairing touches. That is fine
into the low tens of thousands of accounts. Going beyond that means pushing the
filters into the query (`.eq('menteeId', me)`), which makes the `db.ts`
accessors async — a change of a different size. The row caps above are what
ensure that day arrives as a planned refactor rather than an outage.
