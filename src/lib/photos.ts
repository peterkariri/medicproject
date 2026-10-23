/**
 * Photography manifest for the public surface.
 *
 * The marketing pages are photo-led rather than icon-led: every place that
 * used to carry a glyph or a flat SVG illustration now carries a photograph of
 * real health workers. Keeping the set in one file means alt text, intrinsic
 * size and provenance travel with the image instead of being retyped at each
 * call site, and swapping a picture is a one-line change.
 *
 * These are licensed photographs, not pictures of the programme's own people:
 * use them as illustration, and never caption one as a mentor, SYP or member
 * of the team.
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

/**
 * How many times wider than its frame a photo renders when it is cropped to
 * fill it (`object-cover`), for working out `sizes`.
 *
 * A photo wider than its frame is scaled to the frame's height, so it is drawn
 * wider than the frame itself. `sizes` describes the frame, so without this the
 * browser fetches too few pixels: a landscape photo in a tall 4:5 frame came out
 * nearly half as sharp as it should on a retina screen.
 *
 * @param frameAspect the frame's width divided by its height
 */
export function coverWidth(photo: Photo, frameAspect: number): number {
  return Math.max(1, photo.width / photo.height / frameAspect);
}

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

  /*
   * Health workers photographed across the world — so the pages look like the
   * programme's reach rather than one country's hospital. Where Pexels records
   * where a photo was taken, the alt text says so; otherwise it doesn't guess.
   */

  worldDoctorWeinstadt: photo(
    'world-doctor-weinstadt',
    'A doctor in a white coat, stethoscope around her neck, resting her chin on her clasped hands',
    2400,
    1600,
    'object-[51%_30%]',
  ),
  worldDoctorGlasses: photo(
    'world-doctor-glasses',
    'A young doctor in round glasses and a white coat, holding the stethoscope around his neck',
    1200,
    1800,
    'object-[50%_30%]',
  ),
  worldDoctorCorridor: photo(
    'world-doctor-corridor',
    'A doctor in a white coat standing in a clinic corridor, hands clasped, smiling',
    1200,
    2132,
    'object-top',
  ),
  worldHealthOfficer: photo(
    'world-health-officer',
    'A newly qualified community health officer in a white hijab and graduation sash, holding her bound thesis',
    1200,
    1800,
    'object-[50%_28%]',
  ),
  worldNurseReading: photo(
    'world-nurse-reading',
    'A young nurse in teal scrubs, a stethoscope around his neck, reading an oncology textbook',
    1200,
    1800,
    'object-[50%_32%]',
  ),
  worldDoctorDesk: photo(
    'world-doctor-desk',
    'A young doctor in a white coat at her consulting-room desk, looking up',
    1200,
    1800,
    'object-[50%_30%]',
  ),
  worldSeniorDoctor: photo(
    'world-senior-doctor',
    'A senior doctor in a white coat with his arms folded and a stethoscope around his neck',
    1200,
    1800,
    'object-[50%_28%]',
  ),
  worldYoungDoctor: photo(
    'world-young-doctor',
    'A young doctor in a white coat and stethoscope, standing outdoors',
    1200,
    1800,
    'object-top',
  ),
  worldDoctorXray: photo(
    'world-doctor-xray',
    'A doctor in a white coat holding a chest X-ray up to the light',
    1200,
    1800,
    'object-[50%_40%]',
  ),
  /** Wide: one health worker left of centre, the other near the right edge. */
  worldClinicTindouf: photo(
    'world-clinic-tindouf',
    'Two health workers going over a record with a patient at a clinic desk in Tindouf, Algeria',
    1600,
    983,
    'object-[62%_50%]',
  ),
  worldOutreachKaduna: photo(
    'world-outreach-kaduna',
    'Health workers taking a finger-prick test from an elderly man at a community outreach table in Kaduna, Nigeria',
    1600,
    1199,
    'object-[58%_50%]',
  ),
  /** The group stands in the lower half under a high ceiling: keep the crop low. */
  worldNursesBaguio: photo(
    'world-nurses-baguio',
    'A team of nurses in green, blue and purple scrubs on a hospital ward in Baguio City, the Philippines',
    1600,
    1200,
    'object-[50%_78%]',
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
