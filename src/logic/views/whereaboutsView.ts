// View model for "Wer ist wo?": one row per person with the deciding exception and what `meId`
// may do. The permission rules are NOT repeated here: canAddException / canRevokeException decide.
import { canRevokeException } from '../actions/exceptions.ts';
import type { FamilyData, Id } from '../model.ts';
import { canAddException } from '../permissions.ts';
import { decidingException } from '../presence.ts';
import type { Day } from '../time.ts';
import { whereView, type WhereView } from './where.ts';

export interface DecidingException {
  id: Id;
  note: string | null;
  enteredById: Id;
  enteredByName: string;
  from: Day;
  to: Day;
}

export interface WhereaboutsRow {
  personId: Id;
  name: string;
  where: WhereView;
  /** Set only when an exception decides (where.source === 'exception'). */
  exception: DecidingException | null;
  canEnterException: boolean;
  canRevoke: boolean;
}

export function whereaboutsView(data: FamilyData, day: Day, meId: Id | null): WhereaboutsRow[] {
  const me = meId === null ? undefined : data.persons.find((p) => p.id === meId);
  return data.persons.map((p) => {
    const e = decidingException(data.presence, p.id, day);
    return {
      personId: p.id,
      name: p.name,
      where: whereView(data, p.id, day),
      exception: e
        ? {
            id: e.id,
            note: e.note ?? null,
            enteredById: e.enteredBy,
            enteredByName: data.persons.find((x) => x.id === e.enteredBy)?.name ?? e.enteredBy,
            from: e.from,
            to: e.to,
          }
        : null,
      canEnterException: me !== undefined && canAddException(me, p, data.relations),
      canRevoke: me !== undefined && e !== undefined && canRevokeException(data, e, me.id),
    };
  });
}
