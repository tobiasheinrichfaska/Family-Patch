// The mapping between `FamilyData` and the collections/records/fields of the device-sync change log,
// as data (docs/sync-plan.md § 2). Pure: no UI, no I/O, no clock.
//
// Each collection of FamilyData is a log collection, each item a record, each model field a log field
// (last writer wins per field). A field holds ONE plain-JSON value: nested structures (a presence
// rule, an assignment, the reminder list, `managedBy`) are not split into sub-records, so two devices
// changing different parts of the same nested field conflict as a whole. Optional fields that are
// absent are not written; removing one writes `null` (the log cannot hold `undefined`).
//
// The field tables are typed against model.ts: a field added to (or removed from) a model type fails
// the compiler here until the table is updated, and `optional`/`nullable`/`value` are checked against
// the type as well.
import type {
  Device,
  FamilyData,
  Group,
  Household,
  Meal,
  Membership,
  Person,
  PresenceException,
  Relation,
  ShoppingGroup,
  ShoppingItem,
  Signup,
  Task,
} from '../model.ts';

type ValueKind<V> = [NonNullable<V>] extends [string]
  ? 'string'
  : [NonNullable<V>] extends [number]
    ? 'number'
    : [NonNullable<V>] extends [boolean]
      ? 'boolean'
      : [NonNullable<V>] extends [readonly unknown[]]
        ? 'array'
        : 'object';

/** How one model field is stored; the literal types force the table to agree with model.ts. */
export interface FieldSpec<V> {
  /** The model field may be missing (stored as `null` once removed; `null` and absent read the same). */
  readonly optional: undefined extends V ? true : false;
  /** `null` is a real value of the field (e.g. "away" for `householdId`). */
  readonly nullable: null extends V ? true : false;
  /** Scalar kinds are stored as such; 'array' and 'object' are ONE field holding plain JSON. */
  readonly value: ValueKind<V>;
}

/** A field spec with the model type erased. */
export interface LooseFieldSpec {
  readonly optional: boolean;
  readonly nullable: boolean;
  readonly value: 'string' | 'number' | 'boolean' | 'array' | 'object';
}

export type FieldSpecs<T> = { readonly [K in keyof Required<T>]: FieldSpec<T[K]> };

export interface CollectionSpec<T> {
  /** Name of the collection in the log. */
  readonly name: string;
  readonly fields: FieldSpecs<T>;
  /** The field the record id stands for (and so is not stored as a field), or null. */
  readonly keyField: keyof T | null;
  readonly recordId: (item: T) => string;
  readonly read: (data: FamilyData) => readonly T[];
  readonly write: (data: FamilyData, items: T[]) => FamilyData;
}

/** A spec with the item type erased, so the table can hold all of them. */
export interface AnyCollection {
  readonly name: string;
  readonly fields: Readonly<Record<string, LooseFieldSpec>>;
  readonly keyField: string | null;
  readonly recordId: (item: Record<string, unknown>) => string;
  readonly read: (data: FamilyData) => readonly Record<string, unknown>[];
  readonly write: (data: FamilyData, items: Record<string, unknown>[]) => FamilyData;
}

const define = <T extends object>(spec: CollectionSpec<T>): AnyCollection =>
  spec as unknown as AnyCollection;

const byId = <T extends { id: string }>(item: T) => item.id;

/** The group exists once; its record id is fixed (the group's own `id` is an ordinary field). */
export const GROUP_RECORD_ID = 'group';

/** Record id of a signup: injective (length prefix), so no pair of ids can collide. */
export const signupRecordId = (s: Pick<Signup, 'mealId' | 'personId'>): string =>
  `${s.mealId.length}:${s.mealId}${s.personId}`;

export const COLLECTIONS: readonly AnyCollection[] = [
  define<Group>({
    name: 'group',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
    },
    keyField: null,
    recordId: () => GROUP_RECORD_ID,
    read: (d) => [d.group],
    write: (d, items) => ({ ...d, group: items[0] ?? { id: '', name: '' } }),
  }),
  define<Person>({
    name: 'persons',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
      role: { optional: false, nullable: false, value: 'string' },
      managedBy: { optional: false, nullable: false, value: 'array' },
      displayLabels: { optional: true, nullable: false, value: 'object' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.persons,
    write: (d, persons) => ({ ...d, persons }),
  }),
  define<Device>({
    name: 'devices',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      personId: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
      lastActiveAt: { optional: true, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.devices,
    write: (d, devices) => ({ ...d, devices }),
  }),
  define<Relation>({
    name: 'relations',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      kind: { optional: false, nullable: false, value: 'string' },
      from: { optional: false, nullable: false, value: 'string' },
      to: { optional: false, nullable: false, value: 'string' },
      custodial: { optional: true, nullable: false, value: 'boolean' },
      validFrom: { optional: true, nullable: false, value: 'string' },
      validTo: { optional: true, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.relations,
    write: (d, relations) => ({ ...d, relations }),
  }),
  define<Household>({
    name: 'households',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.households,
    write: (d, households) => ({ ...d, households }),
  }),
  define<Membership>({
    name: 'memberships',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      personId: { optional: false, nullable: false, value: 'string' },
      householdId: { optional: false, nullable: false, value: 'string' },
      kind: { optional: false, nullable: false, value: 'string' },
      rule: { optional: true, nullable: false, value: 'object' },
      validFrom: { optional: true, nullable: false, value: 'string' },
      validTo: { optional: true, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.presence.memberships,
    write: (d, memberships) => ({ ...d, presence: { ...d.presence, memberships } }),
  }),
  define<PresenceException>({
    name: 'exceptions',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      personId: { optional: false, nullable: false, value: 'string' },
      householdId: { optional: false, nullable: true, value: 'string' },
      from: { optional: false, nullable: false, value: 'string' },
      to: { optional: false, nullable: false, value: 'string' },
      note: { optional: true, nullable: false, value: 'string' },
      enteredBy: { optional: false, nullable: false, value: 'string' },
      createdAt: { optional: false, nullable: false, value: 'number' },
      revoked: { optional: true, nullable: false, value: 'boolean' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.presence.exceptions,
    write: (d, exceptions) => ({ ...d, presence: { ...d.presence, exceptions } }),
  }),
  define<Task>({
    name: 'tasks',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      title: { optional: false, nullable: false, value: 'string' },
      description: { optional: true, nullable: false, value: 'string' },
      type: { optional: false, nullable: false, value: 'string' },
      creatorId: { optional: false, nullable: false, value: 'string' },
      householdId: { optional: true, nullable: false, value: 'string' },
      due: { optional: true, nullable: false, value: 'string' },
      window: { optional: true, nullable: false, value: 'object' },
      mandatory: { optional: false, nullable: false, value: 'boolean' },
      assignment: { optional: false, nullable: false, value: 'object' },
      assigneeId: { optional: true, nullable: false, value: 'string' },
      status: { optional: false, nullable: false, value: 'string' },
      review: { optional: false, nullable: false, value: 'object' },
      recurrence: { optional: true, nullable: false, value: 'object' },
      rotation: { optional: true, nullable: false, value: 'array' },
      rejection: { optional: true, nullable: false, value: 'object' },
      reminders: { optional: false, nullable: false, value: 'array' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.tasks,
    write: (d, tasks) => ({ ...d, tasks }),
  }),
  define<ShoppingGroup>({
    name: 'shoppingGroups',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      name: { optional: false, nullable: false, value: 'string' },
      kind: { optional: false, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.shoppingGroups,
    write: (d, shoppingGroups) => ({ ...d, shoppingGroups }),
  }),
  define<ShoppingItem>({
    name: 'shoppingItems',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      householdId: { optional: false, nullable: false, value: 'string' },
      text: { optional: false, nullable: false, value: 'string' },
      quantity: { optional: true, nullable: false, value: 'string' },
      groupId: { optional: true, nullable: false, value: 'string' },
      addedBy: { optional: false, nullable: false, value: 'string' },
      addedAt: { optional: false, nullable: false, value: 'string' },
      checkedBy: { optional: true, nullable: false, value: 'string' },
      checkedAt: { optional: true, nullable: false, value: 'string' },
      claimedBy: { optional: true, nullable: false, value: 'string' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.shoppingItems,
    write: (d, shoppingItems) => ({ ...d, shoppingItems }),
  }),
  define<Meal>({
    name: 'meals',
    fields: {
      id: { optional: false, nullable: false, value: 'string' },
      householdId: { optional: false, nullable: false, value: 'string' },
      day: { optional: false, nullable: false, value: 'string' },
      slot: { optional: false, nullable: false, value: 'string' },
      time: { optional: true, nullable: false, value: 'string' },
      dish: { optional: true, nullable: false, value: 'string' },
      cookId: { optional: true, nullable: false, value: 'string' },
      deadlineMinutesBefore: { optional: true, nullable: false, value: 'number' },
    },
    keyField: 'id',
    recordId: byId,
    read: (d) => d.meals,
    write: (d, meals) => ({ ...d, meals }),
  }),
  define<Signup>({
    name: 'signups',
    fields: {
      mealId: { optional: false, nullable: false, value: 'string' },
      personId: { optional: false, nullable: false, value: 'string' },
      answer: { optional: false, nullable: false, value: 'string' },
      guests: { optional: false, nullable: false, value: 'number' },
      late: { optional: true, nullable: false, value: 'string' },
    },
    keyField: null,
    recordId: signupRecordId,
    read: (d) => d.signups,
    write: (d, signups) => ({ ...d, signups }),
  }),
];

export const COLLECTION_NAMES: readonly string[] = COLLECTIONS.map((c) => c.name);
