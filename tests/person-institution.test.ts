import { beforeEach, describe, expect, it } from 'vitest';
import { store } from '@/lib/data/store';
import { __resetStore, createPerson } from '@/lib/db';

/*
 * Every upload failed on the live database: a spreadsheet names an
 * institution in free text, and the institutions foreign key refused it.
 * A person now gets a real institution's id, or none.
 */
beforeEach(() => __resetStore());

describe('a new person’s institution', () => {
  it('is none when the form names one the platform does not have', async () => {
    const p = await createPerson({ name: 'A', role: 'mentor', programmeId: 'prog-demo', email: 'a@ex.org', institutionId: 'University of Somewhere' });
    expect(p.institutionId).toBe('');
  });

  it('is the real id when the form names a known institution, by id, name or short name', async () => {
    const inst = store.institutions[0];
    for (const given of [inst.id, inst.name.toUpperCase(), ` ${inst.shortName} `]) {
      const p = await createPerson({ name: 'B', role: 'mentee', programmeId: 'prog-demo', email: `b${given.length}@ex.org`, institutionId: given });
      expect(p.institutionId).toBe(inst.id);
    }
  });

  it('is none when the form leaves it blank', async () => {
    const p = await createPerson({ name: 'C', role: 'mentee', programmeId: 'prog-demo', email: 'c@ex.org' });
    expect(p.institutionId).toBe('');
  });
});

describe('uploading when the programme has no coordinators', () => {
  it('leaves people unassigned instead of pointing at a demo coordinator', async () => {
    const { distributeEqually } = await import('@/lib/distribution');
    store.people = store.people.filter((p) => p.role !== 'coordinator');
    const plan = distributeEqually([{ n: 1 }, { n: 2 }]);
    expect(plan.map((p) => p.coordinatorId)).toEqual(['', '']);
    const person = await createPerson({ name: 'D', role: 'mentee', programmeId: 'prog-demo', email: 'd@ex.org', assignedCoordinatorId: plan[0].coordinatorId });
    expect(person.assignedCoordinatorId).toBeUndefined();
  });
});
