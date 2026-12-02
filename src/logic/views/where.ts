// Shared by the views: a person's whereabouts on a day as display data (German label included).
import type { FamilyData, Id } from '../model.ts';
import { whereabouts } from '../presence.ts';
import type { Day } from '../time.ts';

export interface WhereView {
  status: 'known' | 'away' | 'conflict' | 'unknown';
  /** Known: the household. */
  householdId: Id | null;
  /** Conflict: the households that claim the person (sorted by id). */
  conflictHouseholdIds: Id[];
  source: 'exception' | 'rule' | 'primary' | null;
  deviatesFromPlan: boolean;
  /** Ready to show: household name, 'Unterwegs', 'Unklar: A oder B', 'Unbekannt'. */
  label: string;
}

export function whereView(data: FamilyData, personId: Id, day: Day): WhereView {
  const name = (id: Id) => data.households.find((h) => h.id === id)?.name ?? id;
  const w = whereabouts(data.presence, personId, day);
  switch (w.status) {
    case 'known':
      return {
        status: 'known',
        householdId: w.householdId,
        conflictHouseholdIds: [],
        source: w.source,
        deviatesFromPlan: w.deviatesFromPlan,
        label: name(w.householdId),
      };
    case 'away':
      return {
        status: 'away',
        householdId: null,
        conflictHouseholdIds: [],
        source: w.source,
        deviatesFromPlan: true,
        label: 'Unterwegs',
      };
    case 'conflict':
      return {
        status: 'conflict',
        householdId: null,
        conflictHouseholdIds: w.householdIds,
        source: null,
        deviatesFromPlan: false,
        label: `Unklar: ${w.householdIds.map(name).join(' oder ')}`,
      };
    case 'unknown':
      return {
        status: 'unknown',
        householdId: null,
        conflictHouseholdIds: [],
        source: null,
        deviatesFromPlan: false,
        label: 'Unbekannt',
      };
  }
}
