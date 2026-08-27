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

  // Get all active coordinators in scope
  const coordinators = getPeopleByRole(scope, 'coordinator');
  
  // Fallback if no coordinator is registered yet — assign to primary demo coordinator
  const coordinatorList = coordinators.length > 0
    ? coordinators
    : [{ id: 'p-priya-raman', name: 'Priya Raman' }];

  return items.map((item, index) => {
    const assignedCoordinator = coordinatorList[index % coordinatorList.length]!;
    return {
      item,
      coordinatorId: assignedCoordinator.id,
      coordinatorName: assignedCoordinator.name,
    };
  });
}
