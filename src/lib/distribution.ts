import { ALL_PROGRAMMES, getPeopleByRole, type ProgrammeScope } from '@/lib/db';
import type { Person } from '@/lib/types';

export interface DistributionAssignment<T> {
  item: T;
  coordinatorId: string;
  coordinatorName: string;
}

/**
 * Distributes a list of records equally and unbiasedly across active program coordinators.
 * Uses a deterministic round-robin allocation to ensure balanced workload distribution.
 */
export function distributeEqually<T>(
  items: T[],
  scope: ProgrammeScope = ALL_PROGRAMMES,
): DistributionAssignment<T>[] {
  if (items.length === 0) return [];

  // Only real coordinators in scope. With none, people are left unassigned:
  // this used to fall back to the demo coordinator 'p-priya-raman', who
  // doesn't exist on a real database, so every imported person was refused
  // by the people_assignedCoordinatorId_fkey foreign key.
  const coordinators = getPeopleByRole(scope, 'coordinator');
  if (coordinators.length === 0) {
    return items.map((item) => ({ item, coordinatorId: '', coordinatorName: 'No coordinator yet' }));
  }

  return items.map((item, index) => {
    const assignedCoordinator = coordinators[index % coordinators.length]!;
    return {
      item,
      coordinatorId: assignedCoordinator.id,
      coordinatorName: assignedCoordinator.name,
    };
  });
}
