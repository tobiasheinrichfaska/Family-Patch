// The table is tied to model.ts twice: the compiler (typed field tables, `npm run typecheck`) and
// these runtime checks. Adding a field to a model type fails the compile until the table has it.
import { emptyReplica, write } from 'device-sync';
import { describe, expect, it } from 'vitest';
import type { FamilyData, Person, PresenceData, Task } from '../../../src/logic/model.ts';
import { COLLECTIONS, COLLECTION_NAMES, type FieldSpecs } from '../../../src/logic/sync/index.ts';

/** Every key of FamilyData (and of presence) names the collection that stores it; a new key fails to compile. */
const STORED_BY: Record<Exclude<keyof FamilyData, 'presence'> | keyof PresenceData, string> = {
  group: 'group',
  persons: 'persons',
  devices: 'devices',
  relations: 'relations',
  households: 'households',
  memberships: 'memberships',
  exceptions: 'exceptions',
  tasks: 'tasks',
  shoppingGroups: 'shoppingGroups',
  shoppingItems: 'shoppingItems',
  meals: 'meals',
  signups: 'signups',
};

describe('COLLECTIONS against the model', () => {
  it('stores every part of FamilyData, once', () => {
    expect([...COLLECTION_NAMES].sort()).toEqual(Object.values(STORED_BY).sort());
    expect(new Set(COLLECTION_NAMES).size).toBe(COLLECTION_NAMES.length);
  });

  it('the field tables are exhaustive and exact at compile time', () => {
    // @ts-expect-error a field of Person missing in the table
    const missing: FieldSpecs<Person> = {
      id: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
      role: { optional: false, nullable: false, value: 'string' },
      managedBy: { optional: false, nullable: false, value: 'array' },
    };
    const wrongOptional: FieldSpecs<Pick<Task, 'title'>> = {
      // @ts-expect-error title is required, the table must say so
      title: { optional: true, nullable: false, value: 'string' },
    };
    const wrongKind: FieldSpecs<Pick<Task, 'mandatory'>> = {
      // @ts-expect-error mandatory is a boolean
      mandatory: { optional: false, nullable: false, value: 'string' },
    };
    const extra: FieldSpecs<Pick<Task, 'title'>> = {
      title: { optional: false, nullable: false, value: 'string' },
      // @ts-expect-error a field the model does not have
      invented: { optional: false, nullable: false, value: 'string' },
    };
    expect([missing, wrongOptional, wrongKind, extra]).toHaveLength(4);
  });

  it('no field is called `deleted` (reserved by the log) and no model key is repeated as key field', () => {
    for (const spec of COLLECTIONS) {
      expect(Object.keys(spec.fields)).not.toContain('deleted');
      if (spec.keyField) expect(Object.keys(spec.fields)).toContain(spec.keyField);
    }
  });

  it('every field name and collection name is accepted by the log', () => {
    for (const spec of COLLECTIONS) {
      const fields = Object.fromEntries(Object.keys(spec.fields).map((n) => [n, 1]));
      const done = write(emptyReplica('dev-a'), spec.name, 'r', fields, { time: 1, by: 'dev-a' });
      expect(done.ok, spec.name).toBe(true);
    }
  });

  it('array and object fields are the nested structures; everything else is scalar', () => {
    const nested = COLLECTIONS.flatMap((c) =>
      Object.entries(c.fields)
        .filter(([, f]) => f.value === 'array' || f.value === 'object')
        .map(([n]) => `${c.name}.${n}`),
    );
    expect(nested.sort()).toEqual(
      [
        'persons.managedBy',
        'persons.displayLabels',
        'memberships.rule',
        'tasks.window',
        'tasks.assignment',
        'tasks.review',
        'tasks.recurrence',
        'tasks.rotation',
        'tasks.rejection',
        'tasks.reminders',
      ].sort(),
    );
  });
});
