// View model for the persons page: everything a row shows, computed once. No React.
import { removePerson } from '../actions/persons.ts';
import { RELATION_LABELS, ROLE_LABELS } from '../labels.ts';
import type { FamilyData, Id, Role } from '../model.ts';
import { allDerived, type DerivedKind } from '../relations.ts';
import type { Day } from '../time.ts';
import { whereView, type WhereView } from './where.ts';

export interface RelationSummary {
  otherId: Id;
  otherName: string;
  kind: DerivedKind;
  /** True when the person's displayLabels entry for this other person replaced the table label. */
  overridden: boolean;
  /** e.g. 'Elternteil von Anna', or 'Bonus-Papa von Anna' when overridden. */
  text: string;
}

export interface PersonRow {
  id: Id;
  name: string;
  role: Role;
  roleLabel: string;
  managerNames: string[];
  relations: RelationSummary[];
  where: WhereView;
  canRemove: boolean;
  /** German reason why not; null when removable. */
  removeReason: string | null;
}

// Person.displayLabels[other] is how THIS person is called in relation to `other` ("Bonus-Papa"):
// it replaces every derived label from this person to that one.
function relationsOf(data: FamilyData, personId: Id, day: Day): RelationSummary[] {
  const person = data.persons.find((p) => p.id === personId)!;
  const nameOf = (id: Id) => data.persons.find((p) => p.id === id)?.name ?? id;
  const mine = allDerived(data.persons, data.relations, day).filter((r) => r.from === personId);
  const out: RelationSummary[] = [];
  const seenOverride = new Set<Id>();
  for (const r of mine) {
    const override = person.displayLabels?.[r.to];
    if (override !== undefined) {
      if (seenOverride.has(r.to)) continue;
      seenOverride.add(r.to);
      out.push({
        otherId: r.to,
        otherName: nameOf(r.to),
        kind: r.kind,
        overridden: true,
        text: `${override} von ${nameOf(r.to)}`,
      });
    } else {
      out.push({
        otherId: r.to,
        otherName: nameOf(r.to),
        kind: r.kind,
        overridden: false,
        text: `${RELATION_LABELS[r.kind]} ${nameOf(r.to)}`,
      });
    }
  }
  return out;
}

export function personsView(data: FamilyData, day: Day): PersonRow[] {
  return data.persons.map((p) => {
    const removal = removePerson(data, p.id);
    return {
      id: p.id,
      name: p.name,
      role: p.role,
      roleLabel: ROLE_LABELS[p.role],
      managerNames: p.managedBy.map((m) => data.persons.find((x) => x.id === m)?.name ?? m),
      relations: relationsOf(data, p.id, day),
      where: whereView(data, p.id, day),
      canRemove: removal.ok,
      removeReason: removal.ok ? null : removal.error,
    };
  });
}
