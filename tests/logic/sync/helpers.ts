import type { Replica } from 'device-sync';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import {
  COLLECTIONS,
  applyOperations,
  canonicalData,
  dataFromReplica,
  diffToChanges,
  initialLog,
  type ApplyOptions,
} from '../../../src/logic/sync/index.ts';
import { family } from '../actions/helpers.ts';

export const DEVICE = 'dev-a';
export const ORIGIN = { time: 1_700_000_000_000, by: DEVICE };

export function must<T>(v: ({ ok: true } & T) | { ok: false; reason: string }): T {
  if (!v.ok) throw new Error(`unexpected refusal: ${v.reason}`);
  return v;
}

/** The replica of a founding device holding exactly `data`. */
export function replicaOf(data: FamilyData, options: ApplyOptions = {}): Replica {
  return must(initialLog(data, DEVICE, ORIGIN, options)).replica;
}

/** Local change on `replica`: diff to `after`, write it, read it back. */
export function change(replica: Replica, after: FamilyData, options: ApplyOptions = {}) {
  const before = dataFromReplica(replica).data;
  const done = applyOperations(replica, diffToChanges(before, after), ORIGIN, options);
  return must(done).replica;
}

/** A family with every field of every collection in use, nested structures included. */
export function world(): FamilyData {
  return {
    ...family(),
    persons: [
      { id: 'mama', name: 'Mama', role: 'adult', managedBy: [] },
      {
        id: 'papa',
        name: 'Papa',
        role: 'adult',
        managedBy: [],
        displayLabels: { kim: 'Papa Bär' },
      },
      { id: 'kim', name: 'Kim', role: 'child', managedBy: ['mama', 'papa'] },
    ],
    devices: [
      { id: 'd-mama', personId: 'mama', name: 'Handy', lastActiveAt: '2026-11-20T08:00' },
      { id: 'd-papa', personId: 'papa', name: 'Tablet' },
    ],
    relations: [
      {
        id: 'r1',
        kind: 'parent_of',
        from: 'mama',
        to: 'kim',
        custodial: true,
        validFrom: '2020-01-01',
      },
      { id: 'r2', kind: 'parent_of', from: 'papa', to: 'kim', custodial: true },
      {
        id: 'r3',
        kind: 'partner',
        from: 'mama',
        to: 'papa',
        validFrom: '2015-01-01',
        validTo: '2022-05-31',
      },
    ],
    presence: {
      memberships: [
        { id: 'ms1', personId: 'kim', householdId: 'h1', kind: 'primary', validFrom: '2022-06-01' },
        {
          id: 'ms2',
          personId: 'kim',
          householdId: 'h2',
          kind: 'regular',
          rule: { type: 'cycle', anchor: '2026-11-06', lengthWeeks: 2, presentWeeks: [1] },
          validTo: '2027-12-31',
        },
        { id: 'ms3', personId: 'kim', householdId: 'h2', kind: 'occasional' },
      ],
      exceptions: [
        {
          id: 'x1',
          personId: 'kim',
          householdId: null,
          from: '2026-12-24',
          to: '2026-12-26',
          note: 'Oma',
          enteredBy: 'mama',
          createdAt: 1,
          revoked: true,
        },
        {
          id: 'x2',
          personId: 'kim',
          householdId: 'h2',
          from: '2026-12-27',
          to: '2026-12-28',
          enteredBy: 'papa',
          createdAt: 2,
        },
      ],
    },
    tasks: [
      {
        id: 't1',
        title: 'Müll rausbringen',
        description: 'Gelbe Tonne auch',
        type: 'once',
        creatorId: 'mama',
        householdId: 'h1',
        due: '2026-11-25T18:00',
        mandatory: true,
        assignment: { mode: 'group', personIds: ['kim', 'papa'] },
        assigneeId: 'kim',
        status: 'reported',
        review: { mode: 'person', personId: 'mama' },
        rejection: { reason: 'Nicht fertig', by: 'mama' },
        reminders: [
          {
            personId: 'kim',
            time: { type: 'before_due', minutes: 30 },
            target: 'this',
            deviceId: 'd-mama',
          },
        ],
      },
      {
        id: 't2',
        title: 'Zimmer',
        type: 'rotation',
        creatorId: 'papa',
        window: { from: '2026-11-22T10:00', to: '2026-11-22T12:00' },
        mandatory: false,
        assignment: { mode: 'open' },
        status: 'open',
        review: { mode: 'none' },
        recurrence: { type: 'every_days', anchor: '2026-11-01', n: 7 },
        rotation: ['kim', 'papa'],
        reminders: [],
      },
    ],
    shoppingGroups: [{ id: 'sg1', name: 'Rewe', kind: 'store' }],
    shoppingItems: [
      {
        id: 'si1',
        householdId: 'h1',
        text: 'Milch',
        quantity: '2 l',
        groupId: 'sg1',
        addedBy: 'mama',
        addedAt: '2026-11-20T09:00',
        checkedBy: 'papa',
        checkedAt: '2026-11-20T10:00',
        claimedBy: 'papa',
      },
      { id: 'si2', householdId: 'h2', text: 'Brot', addedBy: 'papa', addedAt: '2026-11-20T09:05' },
    ],
    meals: [
      {
        id: 'm1',
        householdId: 'h1',
        day: '2026-11-26',
        slot: 'dinner',
        time: '19:00',
        dish: 'Nudeln',
        cookId: 'papa',
        deadlineMinutesBefore: 120,
      },
      { id: 'm2', householdId: 'h2', day: '2026-11-27', slot: 'lunch' },
    ],
    signups: [
      { mealId: 'm1', personId: 'kim', answer: 'yes', guests: 2, late: 'requested' },
      { mealId: 'm1', personId: 'mama', answer: 'no', guests: 0 },
    ],
  };
}

// ---------- seeded random FamilyData built from the table ----------
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const WORDS = [
  'Müll',
  'Ünï',
  'a b',
  '€',
  'x',
  '日本',
  '😀 ok',
  '',
  'q"uote',
  "o'k\\",
  'line\nbreak',
];

export function randomData(seed: number): FamilyData {
  const rnd = prng(seed);
  const int = (n: number) => Math.floor(rnd() * n);
  const text = () => WORDS[int(WORDS.length)] as string;
  let counter = 0;
  const value = (kind: string): unknown => {
    switch (kind) {
      case 'string':
        return text() + int(5);
      case 'number':
        return int(1000) - 100;
      case 'boolean':
        return rnd() < 0.5;
      case 'array':
        return Array.from({ length: int(4) }, () =>
          rnd() < 0.5 ? text() : { n: int(9), t: [text()] },
        );
      default:
        return { [`k${int(3)}`]: text(), nested: { list: [int(9)], flag: rnd() < 0.5 } };
    }
  };
  let data = emptyFamilyData();
  for (const spec of COLLECTIONS) {
    const count = spec.name === 'group' ? 1 : int(5);
    const items: Record<string, unknown>[] = [];
    const seen = new Set<string>();
    for (let n = 0; n < count; n += 1) {
      const item: Record<string, unknown> = {};
      for (const [name, f] of Object.entries(spec.fields)) {
        if (name === 'id' && spec.keyField === 'id')
          item[name] = `${spec.name}-${(counter += 1)}-é`;
        // the signup's record id is built from these two, so they must be valid ids
        else if (spec.name === 'signups' && name.endsWith('Id')) item[name] = `i${int(6)}`;
        else if (f.nullable && rnd() < 0.3) item[name] = null;
        else if (f.optional && rnd() < 0.5) continue;
        else item[name] = value(f.value);
      }
      const key = spec.recordId(item);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push(item);
    }
    data = spec.write(data, items);
  }
  return data;
}

export { canonicalData };
