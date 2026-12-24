import { badRequest, ok, readJson } from '@/lib/api';
import { forbidden, noSuchRecord } from '@/lib/api-auth';
import { withStore } from '@/lib/api-scope';
import { can } from '@/lib/auth/policy';
import {
  MENTOR_ACTIONS,
  completeModuleAsMentee,
  getModule,
  mentorSetProgress,
  setResourceDone,
  type MentorAction,
} from '@/lib/lms';
import { guardLms, outcome } from '@/lib/lms-api';
import { guard } from '@/lib/api-auth';
import { SETS } from '@/lib/data/hydrate';

/**
 * POST /api/lms/progress
 *
 * Mentee, on their own progress only:
 *   `{ resourceId, done }`  tick or untick a resource in an open module
 *   `{ moduleId, complete: true }`  mark an open module done (every resource ticked)
 *
 * Mentor, for their own SYP on that SYP's track:
 *   `{ moduleId, menteeId, action: 'unlock' | 'lock' | 'complete' | 'reopen' }`
 */
export const POST = withStore(async (request: Request) => {
  const base = await guard(undefined, SETS.lms);
  if (!base.ok) return base.response;
  const body = await readJson<{
    resourceId?: unknown;
    done?: unknown;
    moduleId?: unknown;
    complete?: unknown;
    menteeId?: unknown;
    action?: unknown;
  }>(request);
  if (!body) return badRequest('Send the change as JSON.');

  if (can(base.auth.role, 'lms.guide')) {
    const auth = await guardLms('lms.guide', { write: true });
    if (!auth.ok) return auth.response;
    if (typeof body.moduleId !== 'string' || typeof body.menteeId !== 'string') {
      return badRequest('Say which module and which mentee.');
    }
    if (!MENTOR_ACTIONS.includes(body.action as MentorAction)) {
      return badRequest('`action` must be unlock, lock, complete or reopen.');
    }
    const mod = getModule(body.moduleId);
    if (!mod) return noSuchRecord('module');
    return outcome(
      await mentorSetProgress(mod, body.menteeId, body.action as MentorAction, auth.auth.user.id),
      ok,
    );
  }

  if (!can(base.auth.role, 'lms.learn')) return forbidden();
  const auth = await guardLms('lms.learn', { write: true });
  if (!auth.ok) return auth.response;
  const me = auth.auth.user.id;

  if (typeof body.resourceId === 'string') {
    if (typeof body.done !== 'boolean') return badRequest('`done` must be true or false.');
    return outcome(await setResourceDone(me, body.resourceId, body.done), ok);
  }
  if (typeof body.moduleId === 'string' && body.complete === true) {
    return outcome(await completeModuleAsMentee(me, body.moduleId), ok);
  }
  return badRequest('Tick a resource, or mark a module complete.');
});
