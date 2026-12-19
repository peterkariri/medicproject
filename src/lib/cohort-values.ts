/** Client-safe cohort constants — `@/lib/cohorts` imports the server store. */

/** The cookie that holds which cohort the viewer chose to look at. */
export const COHORT_COOKIE = 'ghmp_cohort';
/** Cookie value: show every cohort. */
export const ALL_COHORTS = '__all';
/** Cookie value: show people and pairings with no cohort yet. */
export const UNTAGGED = '__untagged';
