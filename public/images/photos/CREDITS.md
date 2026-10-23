# Photography credits

Every photograph in this directory comes from [Pexels](https://www.pexels.com) and is
used under the [Pexels licence](https://www.pexels.com/license/): free for commercial
use, modification permitted, no attribution required. The credits below are recorded
anyway so each file can be traced back to its source, re-downloaded at a different
size, or replaced with commissioned photography later.

Files were fetched through Pexels' own resizing CDN (`?auto=compress&cs=tinysrgb&w=…`)
at the largest size any layout actually renders, which is why none of them is a
multi-megabyte original.

| File | Pexels photo | Used on |
| --- | --- | --- |
| `hero-collaboration.jpg` | [5452224](https://www.pexels.com/photo/5452224/) | Homepage hero |
| `capability-health.jpg` | [7580257](https://www.pexels.com/photo/7580257/) | Homepage steps (mentor: apply); Programmes — matching; Women Mentoring Women |
| `capability-matching.jpg` | [5452190](https://www.pexels.com/photo/5452190/) | Homepage steps (SYP: match); Women Mentoring Women |
| `capability-workspace.jpg` | [19963124](https://www.pexels.com/photo/19963124/) | Homepage steps (mentor: selection) |
| `capability-roadmap.jpg` | [35531445](https://www.pexels.com/photo/35531445/) | Homepage steps (SYP: selection) |
| `community-care.jpg` | [8248433](https://www.pexels.com/photo/8248433/) | Homepage steps (mentor: mentor) |
| `console-clinicians.jpg` | [4989148](https://www.pexels.com/photo/4989148/) | Homepage — "Built for both sides of the pairing" |
| `console-programmes.jpg` | [38451625](https://www.pexels.com/photo/38451625/) | Homepage — "Built for both sides of the pairing" |
| `voice-coordinator.jpg` | [5905901](https://www.pexels.com/photo/5905901/) | Homepage steps (SYP: orientation) |
| `cta-theatre.jpg` | [16903231](https://www.pexels.com/photo/16903231/) | Homepage steps (SYP: grow) |
| `auth-clinic.jpg` | [30688589](https://www.pexels.com/photo/30688589/) | Sign-in panel |
| `auth-student.jpg` | [33733649](https://www.pexels.com/photo/33733649/) | Sign-up panel |
| `auth-ward.jpg` | [34185202](https://www.pexels.com/photo/34185202/) | Password-reset panel; About |

### Health workers around the world

Chosen so the site shows the programme's reach rather than one country's hospital:
Europe, South, East and Central Asia, Southeast Asia, West and North Africa, and Latin
America. Pexels had nothing usable from the Pacific; that gap is best filled with the
programme's own photographs. Places are given only where Pexels records them.

| File | Pexels photo | Where Pexels places it | Used on |
| --- | --- | --- | --- |
| `world-doctor-weinstadt.jpg` | [36064753](https://www.pexels.com/photo/36064753/) | Weinstadt, Germany | Homepage arc; About — how the programme runs |
| `world-doctor-glasses.jpg` | [5722163](https://www.pexels.com/photo/5722163/) | — | Homepage arc |
| `world-doctor-corridor.jpg` | [32428850](https://www.pexels.com/photo/32428850/) | — | Homepage arc |
| `world-health-officer.jpg` | [38451634](https://www.pexels.com/photo/38451634/) | — | Homepage arc; Programmes opening |
| `world-nurse-reading.jpg` | [32205055](https://www.pexels.com/photo/32205055/) | — | Homepage arc (wide screens); Blog opening |
| `world-doctor-desk.jpg` | [8376281](https://www.pexels.com/photo/8376281/) | — | Homepage arc; Contact opening |
| `world-senior-doctor.jpg` | [8460094](https://www.pexels.com/photo/8460094/) | — | Homepage arc; Programmes — mentor track |
| `world-young-doctor.jpg` | [10695742](https://www.pexels.com/photo/10695742/) | — | Homepage steps (SYP: apply) |
| `world-doctor-xray.jpg` | [32251892](https://www.pexels.com/photo/32251892/) | — | Programmes — SYP track |
| `world-clinic-tindouf.jpg` | [30313899](https://www.pexels.com/photo/30313899/) | Tindouf, Algeria | About opening; homepage steps (mentor: match) |
| `world-outreach-kaduna.jpg` | [33127835](https://www.pexels.com/photo/33127835/) | Kaduna, Nigeria | Partnerships opening |
| `world-nurses-baguio.jpg` | [32486496](https://www.pexels.com/photo/32486496/) | Baguio City, the Philippines | Homepage closing call to action |

These are licensed stock photographs of people who have nothing to do with the
programme. Use them as illustration only: never caption one as a mentor, an SYP or a
member of the team.

## From the organisation's previous site

Taken from ghmentorships.org, where the organisation published them, so they are not
covered by the Pexels licence above.

| File | Source | Used on |
| --- | --- | --- |
| `wmw-solidarity.jpg` | Unsplash, via the old site's Women Mentoring Women page (`nsplsh_30614d4d4d556a69694551`); resized to 1600px | Women Mentoring Women |
| `cohort-call.png` | GHMe's own screenshot of a cohort call (`797180_907159ca27d54329bdac59bce3a32d37`) | About — "run by volunteers worldwide" |

## Replacing a photograph

1. Drop the new file in this directory under the same name.
2. Update the intrinsic `width`/`height` in [`src/lib/photos.ts`](../../../src/lib/photos.ts)
   — `next/image` uses them to reserve layout space, and stale numbers cause layout shift.
3. Update the `alt` text in the same file. It describes the picture, so a new
   picture always needs new alt text.
