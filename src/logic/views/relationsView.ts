// View model for the relations page: the stored (base) edges only. No React.
import { formatValidity } from '../format.ts';
import { BASE_RELATION_LABELS } from '../labels.ts';
import type { FamilyData, Id, RelationKind } from '../model.ts';

export interface RelationRow {
  id: Id;
  kind: RelationKind;
  fromId: Id;
  fromName: string;
  toId: Id;
  toName: string;
  /** 'Elternteil von' / 'Partner/in von' */
  label: string;
  /** 'Mama: Elternteil von Kind' */
  text: string;
  /** parent_of with custodial = true. */
  custodial: boolean;
  validityText: string;
}

export function relationsView(data: FamilyData): RelationRow[] {
  const nameOf = (id: Id) => data.persons.find((p) => p.id === id)?.name ?? id;
  return data.relations.map((r) => ({
    id: r.id,
    kind: r.kind,
    fromId: r.from,
    fromName: nameOf(r.from),
    toId: r.to,
    toName: nameOf(r.to),
    label: BASE_RELATION_LABELS[r.kind],
    text: `${nameOf(r.from)}: ${BASE_RELATION_LABELS[r.kind]} ${nameOf(r.to)}`,
    custodial: r.kind === 'parent_of' && r.custodial === true,
    validityText: formatValidity(r.validFrom, r.validTo),
  }));
}
