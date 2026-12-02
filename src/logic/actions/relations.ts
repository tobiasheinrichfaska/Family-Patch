// Base relation edges (parent_of, partner). Derived relations (siblings, step-parents ...) are
// never stored. Patchwork is allowed: a child may have any number of parent_of edges.
import type { FamilyData, Id, Relation, RelationKind } from '../model.ts';
import { fail, ok, type Result } from './result.ts';
import { compact, isId, isValidDay, rangeError } from './validate.ts';

export interface NewRelation {
  id: Id;
  kind: RelationKind;
  from: Id;
  to: Id;
  custodial?: boolean;
  validFrom?: string;
  validTo?: string;
}

/** True when `ancestor` is a (transitive) parent of `person`, over all parent_of edges. */
function isAncestor(relations: Relation[], ancestor: Id, person: Id): boolean {
  const seen = new Set<Id>();
  const stack = [person];
  while (stack.length > 0) {
    const current = stack.pop()!;
    for (const r of relations) {
      if (r.kind !== 'parent_of' || r.to !== current || seen.has(r.from)) continue;
      if (r.from === ancestor) return true;
      seen.add(r.from);
      stack.push(r.from);
    }
  }
  return false;
}

const sameEdge = (a: { kind: string; from: Id; to: Id }, b: { kind: string; from: Id; to: Id }) =>
  a.kind === b.kind &&
  ((a.from === b.from && a.to === b.to) ||
    (a.kind === 'partner' && a.from === b.to && a.to === b.from));

export function addRelation(data: FamilyData, input: NewRelation): Result<FamilyData> {
  if (!isId(input.id)) return fail('Die Beziehung braucht eine Kennung.');
  if (data.relations.some((r) => r.id === input.id))
    return fail('Diese Kennung ist schon vergeben.');
  if (input.kind !== 'parent_of' && input.kind !== 'partner')
    return fail('Unbekannte Art der Beziehung.');
  const from = data.persons.find((p) => p.id === input.from);
  const to = data.persons.find((p) => p.id === input.to);
  if (!from) return fail(`Die Person „${input.from}“ gibt es nicht.`);
  if (!to) return fail(`Die Person „${input.to}“ gibt es nicht.`);
  if (input.from === input.to)
    return fail('Eine Person kann nicht mit sich selbst verbunden werden.');
  if (input.custodial !== undefined && input.kind !== 'parent_of') {
    return fail('„Sorgeberechtigt“ gibt es nur bei Eltern-Kind-Beziehungen.');
  }
  const range = rangeError(input.validFrom, input.validTo, 'Beziehung');
  if (range) return fail(range);
  if (data.relations.some((r) => sameEdge(r, input))) {
    return fail(`Diese Beziehung zwischen „${from.name}“ und „${to.name}“ gibt es schon.`);
  }
  if (input.kind === 'parent_of' && isAncestor(data.relations, input.to, input.from)) {
    return fail(`„${to.name}“ ist schon ein Vorfahre von „${from.name}“ - das ergäbe einen Kreis.`);
  }
  const relation = compact<Relation>({
    id: input.id,
    kind: input.kind,
    from: input.from,
    to: input.to,
    custodial: input.custodial,
    validFrom: input.validFrom,
    validTo: input.validTo,
  });
  return ok({ ...data, relations: [...data.relations, relation] });
}

export interface RelationPatch {
  custodial?: boolean;
  /** null clears the bound. */
  validFrom?: string | null;
  validTo?: string | null;
}

export function updateRelation(data: FamilyData, id: Id, patch: RelationPatch): Result<FamilyData> {
  const current = data.relations.find((r) => r.id === id);
  if (!current) return fail('Diese Beziehung gibt es nicht.');
  if (patch.custodial !== undefined && current.kind !== 'parent_of') {
    return fail('„Sorgeberechtigt“ gibt es nur bei Eltern-Kind-Beziehungen.');
  }
  const next: Relation = { ...current };
  if (patch.custodial !== undefined) next.custodial = patch.custodial;
  for (const key of ['validFrom', 'validTo'] as const) {
    const value = patch[key];
    if (value === null) delete next[key];
    else if (value !== undefined) next[key] = value;
  }
  const range = rangeError(next.validFrom, next.validTo, 'Beziehung');
  if (range) return fail(range);
  return ok({ ...data, relations: data.relations.map((r) => (r.id === id ? next : r)) });
}

/** Ends a relation on the given day (e.g. a separation). */
export function endRelation(data: FamilyData, id: Id, validTo: string): Result<FamilyData> {
  if (!isValidDay(validTo)) return fail('Das Enddatum ist kein gültiges Datum.');
  return updateRelation(data, id, { validTo });
}

export function removeRelation(data: FamilyData, id: Id): Result<FamilyData> {
  if (!data.relations.some((r) => r.id === id)) return fail('Diese Beziehung gibt es nicht.');
  return ok({ ...data, relations: data.relations.filter((r) => r.id !== id) });
}
