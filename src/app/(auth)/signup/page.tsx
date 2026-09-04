import { redirect } from 'next/navigation';

/**
 * Self-service sign-up is disabled — see `SELF_SERVICE_ROLES` in
 * `@/lib/roles`. This route stays in place rather than 404ing, since the
 * marketing site's old "Create account" links may still be cached, and sends
 * visitors to the page that actually explains how to apply.
 */
export default function SignupPage() {
  redirect('/contact');
}
