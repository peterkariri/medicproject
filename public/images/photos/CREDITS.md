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
| `hero-collaboration.jpg` | [5452224](https://www.pexels.com/photo/5452224/) | Landing hero |
| `capability-health.jpg` | [7580257](https://www.pexels.com/photo/7580257/) | Capability card — health scoring |
| `capability-matching.jpg` | [5452190](https://www.pexels.com/photo/5452190/) | Capability card — matching |
| `capability-workspace.jpg` | [19963124](https://www.pexels.com/photo/19963124/) | Capability card — workspace |
| `capability-roadmap.jpg` | [35531445](https://www.pexels.com/photo/35531445/) | Capability card — roadmap |
| `community-care.jpg` | [8248433](https://www.pexels.com/photo/8248433/) | "Built for the realities" split |
| `console-clinicians.jpg` | [4989148](https://www.pexels.com/photo/4989148/) | Console card — clinicians |
| `console-programmes.jpg` | [38451625](https://www.pexels.com/photo/38451625/) | Console card — programmes |
| `voice-coordinator.jpg` | [5905901](https://www.pexels.com/photo/5905901/) | Testimonial |
| `cta-theatre.jpg` | [16903231](https://www.pexels.com/photo/16903231/) | Closing call to action |
| `auth-clinic.jpg` | [30688589](https://www.pexels.com/photo/30688589/) | Sign-in panel |
| `auth-student.jpg` | [33733649](https://www.pexels.com/photo/33733649/) | Sign-up panel |
| `auth-ward.jpg` | [34185202](https://www.pexels.com/photo/34185202/) | Password-reset panel |
| `face-1.jpg` | [3316263](https://www.pexels.com/photo/3316263/) | Hero proof cluster |
| `face-2.jpg` | [31307734](https://www.pexels.com/photo/31307734/) | Hero proof cluster |
| `face-3.jpg` | [6129496](https://www.pexels.com/photo/6129496/) | Hero proof cluster |
| `face-4.jpg` | [5430213](https://www.pexels.com/photo/5430213/) | Hero proof cluster |

The four `face-*.jpg` crops were cut from the full-size originals and centred on the
subject rather than on the frame, because a centre crop cut the tops of their heads
off at avatar size.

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
