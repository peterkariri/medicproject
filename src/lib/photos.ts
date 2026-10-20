/**
 * Photography manifest for the public surface.
 *
 * The marketing pages are photo-led rather than icon-led: every place that
 * used to carry a glyph or a flat SVG illustration now carries a photograph of
 * real clinicians. Keeping the set in one file means alt text, intrinsic size
 * and provenance travel with the image instead of being retyped at each call
 * site, and swapping a picture is a one-line change.
 *
 * Intrinsic dimensions are the real pixel dimensions of the files in
 * `public/images/photos/`. `next/image` needs them to reserve layout space, so
 * they must be updated alongside any replacement file.
 *
 * Source and licence: Pexels (pexels.com/license) — free for commercial use,
 * no attribution required. Photo IDs are recorded in
 * `public/images/photos/CREDITS.md` so each file can be traced back.
 */

export interface Photo {
  src: string;
  /** Describes the picture for anyone who cannot see it — never the caption. */
  alt: string;
  width: number;
  height: number;
  /**
   * Tailwind `object-position` class for the crop.
   *
   * Several of these are tall portraits shown in wide frames, where a centred
   * crop lands on the middle of the subject and takes the top of their head
   * off. Where that happens the focal point is pinned here rather than at the
   * call site, so the picture and the way it must be cropped stay together.
   */
  focal?: string;
}

const photo = (
  file: string,
  alt: string,
  width: number,
  height: number,
  focal?: string,
): Photo => ({ src: `/images/photos/${file}.jpg`, alt, width, height, focal });

export const PHOTOS = {
  heroCollaboration: photo(
    'hero-collaboration',
    'Two clinicians in white coats reviewing a case together on a tablet',
    1600,
    2400,
  ),
  capabilityHealth: photo(
    'capability-health',
    'A doctor at her desk working through a patient record',
    1200,
    1800,
  ),
  capabilityMatching: photo(
    'capability-matching',
    'Three clinicians talking together in a bright hospital office',
    1200,
    800,
  ),
  capabilityWorkspace: photo(
    'capability-workspace',
    'A clinician making notes on a tablet beside an open logbook',
    1200,
    1800,
    'object-top',
  ),
  capabilityRoadmap: photo(
    'capability-roadmap',
    'A medical graduate reading in a university library',
    1200,
    1800,
  ),
  communityCare: photo(
    'community-care',
    'A health worker taking a patient’s blood pressure at a community clinic',
    1600,
    1065,
  ),
  consoleClinicians: photo(
    'console-clinicians',
    'A smiling doctor in a white coat with a stethoscope, arms folded',
    1200,
    1800,
    'object-top',
  ),
  consoleProgrammes: photo(
    'console-programmes',
    'A cohort of nursing students standing together outdoors',
    1200,
    800,
  ),
  voiceCoordinator: photo(
    'voice-coordinator',
    'A programme coordinator in a grey jacket, looking towards the camera',
    800,
    1200,
  ),
  ctaTheatre: photo(
    'cta-theatre',
    'A surgeon concentrating during a procedure in theatre',
    1600,
    900,
  ),
  authClinic: photo(
    'auth-clinic',
    'A clinician examining a patient in a consulting room',
    1200,
    800,
  ),
  authStudent: photo(
    'auth-student',
    'A medical student holding a stethoscope and a set of textbooks',
    1200,
    1800,
  ),
  authWard: photo(
    'auth-ward',
    'A nurse caring for a young patient on a hospital ward',
    1200,
    800,
  ),

  /* From the organisation's previous site, ghmentorships.org. */

  /** The Women Mentoring Women campaign's own image. */
  wmwSolidarity: photo(
    'wmw-solidarity',
    'A group of women standing close together with their arms around one another, seen from behind',
    1600,
    1066,
  ),
  /**
   * A real GHMe cohort call: team, mentors and SYPs in a grid of video tiles.
   * A screenshot, so PNG — JPEG would blur the name labels — and only 775px
   * wide, so frame it no wider than about 560px.
   */
  cohortCall: {
    src: '/images/photos/cohort-call.png',
    alt: 'A GHMe cohort call on Zoom: about twenty-five team members, mentors and SYPs in a grid of video tiles, each labelled with their name',
    width: 775,
    height: 454,
  },
} satisfies Record<string, Photo>;

/**
 * The faces used in the hero's proof cluster.
 *
 * Square crops crafted for a 40px circle, so they are deliberately tight —
 * anything wider loses the face at that size.
 */
export const FACES: Photo[] = [
  photo('face-1', 'A mentee smiling broadly', 320, 320),
  photo('face-2', 'A mentee with her arms folded', 320, 320),
  photo('face-3', 'A nurse in blue scrubs', 320, 320),
  photo('face-4', 'A clinician wearing a stethoscope', 320, 320),
];
