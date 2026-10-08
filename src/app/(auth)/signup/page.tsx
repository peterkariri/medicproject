import type { Metadata } from 'next';
import { ApplyForm } from '@/components/auth/ApplyForm';

export const metadata: Metadata = { title: 'Apply to join' };

/**
 * Public application form.
 *
 * This route previously redirected to /contact, back when the only way to an
 * account was an admin-issued invite. It now takes applications — but it still
 * cannot produce a login on its own: submitting records an `Application`, and
 * an admin approving it is what creates the account.
 */
export default function SignupPage() {
  return <ApplyForm />;
}
