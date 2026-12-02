// Which household's shopping list the three shopping pages show. Kept in memory for the session, so
// switching pages keeps the choice; after a restart the list of where the person is opens again.
import { useCallback, useSyncExternalStore } from 'react';
import type { FamilyData, Id } from '../logic/model.ts';

let chosen: Id | null = null;
const listeners = new Set<() => void>();

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** For tests: forget the choice. */
export function resetHouseholdChoice(): void {
  chosen = null;
  listeners.forEach((l) => l());
}

/**
 * The household to show: the chosen one if it still exists, else `fallback`.
 * Returns null while there is no household at all.
 */
export function useHouseholdChoice(
  data: FamilyData,
  fallback: Id | null,
): [Id | null, (id: Id) => void] {
  const current = useSyncExternalStore(subscribe, () => chosen);
  const set = useCallback((id: Id) => {
    chosen = id;
    listeners.forEach((l) => l());
  }, []);
  const valid = current !== null && data.households.some((h) => h.id === current);
  return [valid ? current : fallback, set];
}
