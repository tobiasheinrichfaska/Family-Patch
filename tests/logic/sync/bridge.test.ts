import {
  emptyReplica,
  findRecord,
  generateDeviceKeys,
  isHidden,
  valuesOf,
  write,
} from 'device-sync';
import { describe, expect, it } from 'vitest';
import { emptyFamilyData } from '../../../src/logic/data.ts';

import {
  applyOperations,
  dataFromReplica,
  diffToChanges,
  initialLog,
  signLocalChanges,
} from '../../../src/logic/sync/index.ts';
import { family } from '../actions/helpers.ts';
import { DEVICE, ORIGIN, change, replicaOf, world } from './helpers.ts';

describe('diffToChanges', () => {
  it('writes changed fields only', () => {
    const before = world();
    const after = structuredClone(before);
    after.meals[0]!.dish = 'Pizza';
    after.persons[2]!.name = 'Kim K.';
    expect(diffToChanges(before, after)).toEqual([
      { op: 'set', collection: 'persons', id: 'kim', fields: { name: 'Kim K.' } },
      { op: 'set', collection: 'meals', id: 'm1', fields: { dish: 'Pizza' } },
    ]);
  });

  it('a nested value changes as ONE field', () => {
    const before = world();
    const after = structuredClone(before);
    (after.tasks[0]!.assignment as { personIds: string[] }).personIds.push('mama');
    expect(diffToChanges(before, after)).toEqual([
      {
        op: 'set',
        collection: 'tasks',
        id: 't1',
        fields: { assignment: { mode: 'group', personIds: ['kim', 'papa', 'mama'] } },
      },
    ]);
  });

  it('removing an optional field writes null; key order inside values is not a change', () => {
    const before = world();
    const after = structuredClone(before);
    delete after.shoppingItems[0]!.checkedAt;
    after.tasks[0]!.rejection = { by: 'mama', reason: 'Nicht fertig' };
    expect(diffToChanges(before, after)).toEqual([
      { op: 'set', collection: 'shoppingItems', id: 'si1', fields: { checkedAt: null } },
    ]);
  });

  it('a new record carries all present fields, a removed one is a delete; order is by id', () => {
    const before = family();
    const after = { ...before, households: [...before.households, { id: 'h0', name: 'Oma' }] };
    after.households = after.households.filter((h) => h.id !== 'h1');
    expect(diffToChanges(before, after)).toEqual([
      { op: 'set', collection: 'households', id: 'h0', fields: { name: 'Oma' }, created: true },
      { op: 'delete', collection: 'households', id: 'h1' },
    ]);
  });

  it('nothing changed, nothing written', () => {
    expect(diffToChanges(world(), structuredClone(world()))).toEqual([]);
  });
});

describe('applying to a replica', () => {
  it('a delete hides the record by default (undoable, id reusable); the data does not show it', () => {
    const data = family();
    const replica = replicaOf(data);
    const after = { ...data, households: data.households.filter((h) => h.id !== 'h1') };
    const changed = change(replica, after);
    const record = findRecord(changed, 'households', 'h1');
    expect(record && isHidden(record)).toBe(true);
    expect(dataFromReplica(changed).data.households.map((h) => h.id)).toEqual(['h2']);
  });

  it('adding the same id again brings the record back without its old optional fields', () => {
    const data = {
      ...family(),
      devices: [{ id: 'd1', personId: 'mama', name: 'A', lastActiveAt: '2026-01-01T10:00' }],
    };
    let replica = replicaOf(data);
    replica = change(replica, { ...data, devices: [] });
    expect(dataFromReplica(replica).data.devices).toEqual([]);
    const again = { ...data, devices: [{ id: 'd1', personId: 'papa', name: 'B' }] };
    replica = change(replica, again);
    expect(dataFromReplica(replica).data.devices).toEqual(again.devices);
    expect(valuesOf(findRecord(replica, 'devices', 'd1')!).lastActiveAt).toBeNull();
  });

  it('final removal erases the record; the id cannot come back (reported with a code)', () => {
    const data = family();
    let replica = replicaOf(data);
    const without = { ...data, households: data.households.filter((h) => h.id !== 'h1') };
    replica = change(replica, without, { removal: 'final' });
    expect(findRecord(replica, 'households', 'h1')?.deleted).toBe(true);
    expect(dataFromReplica(replica).data.households.map((h) => h.id)).toEqual(['h2']);
    const back = applyOperations(replica, diffToChanges(without, data), ORIGIN, {
      removal: 'final',
    });
    expect(back).toMatchObject({ ok: false, reason: 'record-deleted' });
  });

  it('is all or nothing: a refusal leaves the replica as it was', () => {
    const replica = replicaOf(family());
    const ops = [
      ...diffToChanges(family(), { ...family(), group: { id: 'g', name: 'Neu' } }),
      { op: 'set' as const, collection: 'households', id: 'bad\nid', fields: { name: 'x' } },
    ];
    const done = applyOperations(replica, ops, ORIGIN);
    expect(done).toMatchObject({ ok: false, reason: 'invalid-name', index: 1 });
    expect(replica.log.length).toBe(replicaOf(family()).log.length);
  });

  it('deleting a record the replica does not hold is refused, not invented', () => {
    const done = applyOperations(
      emptyReplica(DEVICE),
      [{ op: 'delete', collection: 'meals', id: 'x' }],
      ORIGIN,
    );
    expect(done).toMatchObject({ ok: false, reason: 'no-record' });
  });

  it('an unknown collection is refused', () => {
    const done = applyOperations(
      emptyReplica(DEVICE),
      [{ op: 'delete', collection: 'nope', id: 'x' }],
      ORIGIN,
    );
    expect(done).toMatchObject({ ok: false, reason: 'unknown-collection' });
  });

  it('the log layer restrictions come back as codes: prototype names, huge text, bad values', () => {
    const named = (id: string, name: string) => ({
      ...emptyFamilyData(),
      households: [{ id, name }],
    });
    for (const id of ['__proto__', 'constructor', 'prototype']) {
      expect(initialLog(named(id, 'x'), DEVICE, ORIGIN)).toMatchObject({
        ok: false,
        reason: 'invalid-name',
      });
    }
    expect(initialLog(named('h1', 'x'.repeat(2001)), DEVICE, ORIGIN)).toMatchObject({
      ok: false,
      reason: 'too-large',
    });
    expect(initialLog(named('h1', 'lone \ud800'), DEVICE, ORIGIN)).toMatchObject({
      ok: false,
      reason: 'invalid-value',
    });
    const hostile = family();
    hostile.persons[0]!.displayLabels = { ['__proto__']: 'x' };
    expect(JSON.parse('{"__proto__": 1}')).toBeDefined();
    expect(
      initialLog(
        {
          ...hostile,
          persons: [{ ...hostile.persons[0]!, displayLabels: JSON.parse('{"__proto__":"x"}') }],
        },
        DEVICE,
        ORIGIN,
      ),
    ).toMatchObject({
      ok: false,
      reason: 'invalid-name',
    });
    expect(
      initialLog(
        {
          ...emptyFamilyData(),
          meals: [{ id: 'm', householdId: 'h', day: 'd', slot: 's', deadlineMinutesBefore: NaN }],
        },
        DEVICE,
        ORIGIN,
      ),
    ).toMatchObject({
      ok: false,
      reason: 'invalid-value',
    });
  });
});

describe('dataFromReplica reports what it cannot read', () => {
  const rawWrite = (collection: string, id: string, fields: Record<string, unknown>) => {
    const done = write(replicaOf(family()), collection, id, fields, ORIGIN);
    if (!done.ok) throw new Error(done.reason);
    return dataFromReplica(done.replica);
  };

  it('a missing required field: reported, the record is not in the data', () => {
    const read = rawWrite('households', 'h9', { other: 1 });
    expect(read.problems).toContainEqual({
      collection: 'households',
      id: 'h9',
      code: 'unknown-field',
      field: 'other',
    });
    const missing = rawWrite('persons', 'p9', { name: 'X', role: 'adult' });
    expect(missing.problems).toEqual([
      { collection: 'persons', id: 'p9', code: 'missing-field', field: 'managedBy' },
    ]);
    expect(missing.data.persons.map((p) => p.id)).not.toContain('p9');
  });

  it('wrong types, null in a required field, a non-list list: reported', () => {
    const person = { name: 'X', role: 'adult', managedBy: [] };
    expect(rawWrite('persons', 'p9', { ...person, name: 5 }).problems[0]).toMatchObject({
      code: 'wrong-type',
      field: 'name',
    });
    expect(rawWrite('persons', 'p9', { ...person, name: null }).problems[0]).toMatchObject({
      code: 'wrong-type',
      field: 'name',
    });
    expect(rawWrite('persons', 'p9', { ...person, managedBy: { a: 1 } }).problems[0]).toMatchObject(
      { code: 'wrong-type', field: 'managedBy' },
    );
    expect(rawWrite('persons', 'p9', { ...person, displayLabels: [] }).problems[0]).toMatchObject({
      code: 'wrong-type',
      field: 'displayLabels',
    });
  });

  it('null is a value of householdId on an exception, and "absent" for an optional field', () => {
    const ok = rawWrite('exceptions', 'x9', {
      personId: 'kind',
      householdId: null,
      from: '2026-01-01',
      to: '2026-01-02',
      enteredBy: 'mama',
      createdAt: 3,
      note: null,
    });
    expect(ok.problems).toEqual([]);
    expect(ok.data.presence.exceptions[0]).toEqual({
      id: 'x9',
      personId: 'kind',
      householdId: null,
      from: '2026-01-01',
      to: '2026-01-02',
      enteredBy: 'mama',
      createdAt: 3,
    });
  });

  it('a record of an unknown collection, a field the model lacks, a signup whose id does not match', () => {
    expect(rawWrite('widgets', 'w1', { a: 1 }).problems).toEqual([
      { collection: 'widgets', id: 'w1', code: 'unknown-collection' },
    ]);
    expect(rawWrite('households', 'h9', { name: 'x', extra: 1 }).problems).toEqual([
      { collection: 'households', id: 'h9', code: 'unknown-field', field: 'extra' },
    ]);
    expect(
      rawWrite('signups', 'wrong', { mealId: 'm', personId: 'p', answer: 'yes', guests: 0 })
        .problems,
    ).toEqual([{ collection: 'signups', id: 'wrong', code: 'bad-id' }]);
  });

  it('a record can be broken without hiding the others', () => {
    const read = rawWrite('persons', 'p9', { name: 5 });
    expect(read.data.persons.map((p) => p.id)).toEqual(['kind', 'mama', 'papa']);
    expect(read.problems).toHaveLength(1);
  });

  it('hidden records are absent without a problem', () => {
    const data = family();
    const replica = change(replicaOf(data), { ...data, households: [] });
    const read = dataFromReplica(replica);
    expect(read.problems).toEqual([]);
    expect(read.data.households).toEqual([]);
  });
});

describe('signing is a separate step', () => {
  it('signs only this device’s unsigned changes and leaves the data as it is', async () => {
    const replica = replicaOf(world());
    expect(replica.log.every((c) => !c.sig)).toBe(true);
    const keys = await generateDeviceKeys();
    const signed = await signLocalChanges('familypatch', keys.signing.privateKey, replica, 'main');
    expect(signed.log.length).toBe(replica.log.length);
    expect(signed.log.every((c) => typeof c.sig === 'string')).toBe(true);
    expect(dataFromReplica(signed)).toEqual(dataFromReplica(replica));
  });
});
