// FamilyData before/after -> record operations for the change log. Pure and deterministic.
import { emptyFamilyData } from '../data.ts';
import type { FamilyData } from '../model.ts';
import { COLLECTIONS, type AnyCollection } from './collections.ts';

export type Operation =
  | {
      readonly op: 'set';
      readonly collection: string;
      readonly id: string;
      /** Changed fields only (all present fields of a new record); a removed optional field is `null`. */
      readonly fields: Readonly<Record<string, unknown>>;
      /** The record did not exist before: the id may still be in the log (hidden or concurrently created). */
      readonly created?: true;
    }
  | { readonly op: 'delete'; readonly collection: string; readonly id: string };

/** JSON with sorted keys and without `undefined`: equal values give equal text. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonicalJson(v ?? null)).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const parts = Object.keys(value)
      .sort()
      .filter((k) => (value as Record<string, unknown>)[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson((value as Record<string, unknown>)[k])}`);
    return `{${parts.join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

export function itemsById(
  spec: AnyCollection,
  data: FamilyData,
): Map<string, Record<string, unknown>> {
  const out = new Map<string, Record<string, unknown>>();
  for (const item of spec.read(data)) out.set(spec.recordId(item), item);
  return out;
}

/** The fields of an item as stored: the key field is the record id, absent optionals are left out. */
export function storedFields(spec: AnyCollection, item: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(spec.fields)) {
    if (name === spec.keyField || item[name] === undefined) continue;
    out[name] = item[name];
  }
  return out;
}

/**
 * What a local change from `before` to `after` writes to the log. Order: collections as in the
 * table; per collection the sets by id, then the deletes by id. Records are matched by record id
 * (ids are unique per collection, `checkIntegrity` guards that).
 */
export function diffToChanges(before: FamilyData, after: FamilyData): Operation[] {
  const ops: Operation[] = [];
  for (const spec of COLLECTIONS) {
    const was = itemsById(spec, before);
    const now = itemsById(spec, after);
    for (const id of [...now.keys()].sort(compareIds)) {
      const item = now.get(id) as Record<string, unknown>;
      // The group always exists in FamilyData (empty at first) but has no record until it is written:
      // treat the empty one as absent, or its unchanged empty id would never be written.
      const found = was.get(id);
      const old =
        spec.name === 'group' && canonicalJson(found) === canonicalJson(emptyFamilyData().group)
          ? undefined
          : found;
      if (!old) {
        ops.push({
          op: 'set',
          collection: spec.name,
          id,
          fields: storedFields(spec, item),
          created: true,
        });
        continue;
      }
      const fields: Record<string, unknown> = {};
      for (const name of Object.keys(spec.fields)) {
        if (name === spec.keyField) continue;
        if (canonicalJson(old[name]) !== canonicalJson(item[name]))
          fields[name] = item[name] ?? null;
      }
      if (Object.keys(fields).length > 0)
        ops.push({ op: 'set', collection: spec.name, id, fields });
    }
    for (const id of [...was.keys()].sort(compareIds)) {
      if (!now.has(id)) ops.push({ op: 'delete', collection: spec.name, id });
    }
  }
  return ops;
}

/** The same data with every list in record-id order: the order the log can give back. */
export function canonicalData(data: FamilyData): FamilyData {
  let out = data;
  for (const spec of COLLECTIONS) {
    if (spec.name === 'group') continue;
    const items = [...spec.read(out)].sort((a, b) =>
      compareIds(spec.recordId(a), spec.recordId(b)),
    );
    out = spec.write(out, items);
  }
  return out;
}

/** Operations that build `data` from nothing (used for the founding log). */
export const operationsFor = (data: FamilyData): Operation[] =>
  diffToChanges(emptyFamilyData(), data);
