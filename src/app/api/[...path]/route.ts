import { notFound } from '@/lib/api';

/**
 * Any /api/* path no route handles. Without this, an API client asking for a
 * mistyped endpoint gets the HTML 404 page back — which then fails to parse
 * as JSON, and the error it reports is about parsing, not the wrong URL.
 * Real routes always win over a catch-all, so this only ever sees misses.
 */
const missing = () => notFound('No API endpoint at this path.');

export { missing as GET, missing as POST, missing as PUT, missing as PATCH, missing as DELETE };
