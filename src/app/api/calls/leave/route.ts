import { PATCH } from '../route';

/**
 * POST /api/calls/leave — `navigator.sendBeacon` can only POST, and it is the
 * one request a closing tab reliably gets out. Same as PATCH /api/calls with
 * `action: 'leave'`.
 */
export const POST = PATCH;
