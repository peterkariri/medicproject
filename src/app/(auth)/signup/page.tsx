import { redirect } from 'next/navigation';

/**
 * There is no public signup form.
 *
 * Mentors and mentees apply through the call for applications — a Google Form
 * published each intake (30 September for mentors, 31 October for mentees in
 * the 2026–27 cycle). The responses are imported here, reviewed against the
 * selection criteria, and the people who meet them are emailed a link to set
 * a password and sign in.
 *
 * The route stays rather than 404ing, because the old marketing site's
 * "Create account" links may still be cached by a browser or a search index.
 */
export default function SignupPage() {
  redirect('/contact');
}
