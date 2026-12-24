import { getUserByEmail, patchUser } from './store';
import { store } from '@/lib/data/store';
import type { Person } from '@/lib/types';

/**
 * One email holds one login, and that login opens one person record. Last
 * year's SYP who mentors this year gets a mentor record of their own, so
 * without this their login keeps opening the old mentee profile: they sign in
 * and see themselves as an SYP, and their new group is out of reach.
 *
 * Moves the login to `person` when the record it opens now is a mentor or SYP
 * from another year. Staff logins, and a record in the same year (a real
 * clash, which the uploads report), are left alone, and so is everything
 * when no year is given.
 */
export async function moveLoginToYear(
  person: Pick<Person, 'id' | 'email' | 'role'>,
  cohort: string | null | undefined,
): Promise<{ moved: boolean; from?: Person }> {
  // Without a year there is no telling which record is the current one.
  if (!cohort) return { moved: false };
  if (person.role !== 'mentor' && person.role !== 'mentee') return { moved: false };
  const user = await getUserByEmail(person.email);
  if (!user || user.personId === person.id) return { moved: false };
  const current = store.people.find((p) => p.id === user.personId);
  if (current) {
    if (current.role !== 'mentor' && current.role !== 'mentee') return { moved: false };
    if ((current.cohorts ?? []).includes(cohort)) return { moved: false };
  }
  if (user.role !== 'mentor' && user.role !== 'mentee') return { moved: false };
  await patchUser(user.id, { personId: person.id, role: person.role });
  return { moved: true, from: current };
}
