import { badRequest } from '@/lib/api';

/**
 * POST /api/auth/signup — permanently disabled.
 *
 * This is a live production system: every account is created by an admin,
 * either directly or by importing an application roster and letting each
 * recipient claim their own invite (see `/api/invites/redeem`). There is no
 * anonymous path to a working login, so this endpoint only ever rejects.
 * `isSelfServiceRole()` already refuses every role at the `register()` layer
 * this used to call — this route stays as a clear, dedicated no-op rather
 * than a 404, since the marketing site's old "Create account" links may
 * still be cached by a browser or search index.
 */
export const POST = async () =>
  badRequest(
    'Self-service sign-up is not available. Accounts are created by your programme admin — get in touch at /contact to apply.',
  );
