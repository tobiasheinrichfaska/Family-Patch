// The bridge between FamilyData and a device-sync replica: local writes (unsigned), the founding
// log, and reading FamilyData back. Pure: device id, origin (time, author) and limits are parameters.
// Signing needs keys and is async, so it is a separate step (`signLocalChanges`).
import {
  DELETED_FIELD,
  emptyReplica,
  findRecord,
  insertSignatures,
  isHidden,
  remove,
  signOwnChanges,
  softDelete,
  visibleRecords,
  write,
  type Origin,
  type ParseOptions,
  type Replica,
  type StoredRecord,
  type WriteFailure,
} from 'device-sync';
import { emptyFamilyData, parseFamilyData, serializeFamilyData } from '../data.ts';
import type { FamilyData } from '../model.ts';
import { COLLECTIONS, type AnyCollection } from './collections.ts';
import { operationsFor, type Operation } from './diff.ts';

export interface ApplyOptions extends ParseOptions {
  /**
   * What a delete does: 'hidden' (default) is the undoable soft delete, which every receiver accepts and
   * which keeps ids reusable; 'final' erases the content, but receivers must allow final deletion.
   */
  readonly removal?: 'hidden' | 'final';
}

export type SyncFailure = WriteFailure | 'unknown-collection';

export type ApplyResult =
  | { readonly ok: true; readonly replica: Replica; readonly applied: number }
  | {
      readonly ok: false;
      readonly reason: SyncFailure;
      readonly operation: Operation;
      readonly index: number;
    };

const specOf = (name: string): AnyCollection | undefined =>
  COLLECTIONS.find((c) => c.name === name);

function applyOne(
  replica: Replica,
  op: Operation,
  origin: Origin,
  options: ApplyOptions,
): { ok: true; replica: Replica } | { ok: false; reason: SyncFailure } {
  const spec = specOf(op.collection);
  if (!spec) return { ok: false, reason: 'unknown-collection' };
  const record = findRecord(replica, op.collection, op.id);
  if (op.op === 'delete') {
    if (options.removal === 'final') return remove(replica, op.collection, op.id, origin, options);
    if (!record) return { ok: false, reason: 'no-record' };
    if (isHidden(record)) return { ok: true, replica };
    return softDelete(replica, op.collection, op.id, origin, options);
  }
  let fields = op.fields;
  if (op.created && record && !record.deleted) {
    // The id has a history (removed before, or created elsewhere): a new record must not inherit its
    // optional fields, and a hidden one comes back.
    const fill = Object.fromEntries(
      Object.entries(spec.fields)
        .filter(([name, s]) => s.optional && name !== spec.keyField && !(name in op.fields))
        .map(([name]) => [name, null]),
    );
    fields = { ...fill, ...op.fields, ...(isHidden(record) ? { [DELETED_FIELD]: false } : {}) };
  }
  return write(replica, op.collection, op.id, fields, origin, options);
}

/** All or nothing: on the first refusal the replica passed in stays as it is. */
export function applyOperations(
  replica: Replica,
  operations: readonly Operation[],
  origin: Origin = {},
  options: ApplyOptions = {},
): ApplyResult {
  let current = replica;
  for (const [index, operation] of operations.entries()) {
    const done = applyOne(current, operation, origin, options);
    if (!done.ok) return { ok: false, reason: done.reason, operation, index };
    current = done.replica;
  }
  return { ok: true, replica: current, applied: operations.length };
}

/** The founding device's first log: every record of `data` as a write of `deviceId`. */
export function initialLog(
  data: FamilyData,
  deviceId: string,
  origin: Origin = {},
  options: ApplyOptions = {},
): ApplyResult {
  return applyOperations(emptyReplica(deviceId), operationsFor(data), origin, options);
}

/** Signs this device's unsigned changes (async: needs the key) and puts the signatures in. */
export async function signLocalChanges(
  appId: string,
  signingKey: CryptoKey,
  replica: Replica,
  dataSet: string,
): Promise<Replica> {
  return insertSignatures(replica, await signOwnChanges(appId, signingKey, replica, dataSet));
}

// ---------- reading back ----------
export type ReadProblemCode =
  | 'unknown-collection'
  | 'bad-id'
  | 'missing-field'
  | 'unknown-field'
  | 'wrong-type'
  | 'gate-refused';

export interface ReadProblem {
  readonly collection: string;
  readonly id: string;
  readonly code: ReadProblemCode;
  readonly field?: string;
}

export interface ReplicaData {
  readonly data: FamilyData;
  /** Records that could not be read; they are not in `data`. Never thrown, never dropped silently. */
  readonly problems: readonly ReadProblem[];
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

function typeOk(kind: string, v: unknown): boolean {
  switch (kind) {
    case 'string':
      return typeof v === 'string';
    case 'number':
      return typeof v === 'number' && Number.isFinite(v);
    case 'boolean':
      return typeof v === 'boolean';
    case 'array':
      return Array.isArray(v);
    default:
      return isPlainObject(v);
  }
}

function readItem(
  spec: AnyCollection,
  record: StoredRecord,
): { item: Record<string, unknown> } | { problem: ReadProblem } {
  const problem = (code: ReadProblemCode, field?: string) => ({
    problem: { collection: spec.name, id: record.id, code, ...(field ? { field } : {}) },
  });
  for (const name of Object.keys(record.fields)) {
    if (name !== DELETED_FIELD && !(name in spec.fields)) return problem('unknown-field', name);
    if (name === spec.keyField) return problem('unknown-field', name);
  }
  const item: Record<string, unknown> = {};
  if (spec.keyField) item[spec.keyField] = record.id;
  for (const [name, s] of Object.entries(spec.fields)) {
    if (name === spec.keyField) continue;
    const value = record.fields[name]?.value;
    if (value === undefined || (value === null && s.optional)) {
      if (!s.optional) return problem('missing-field', name);
      continue;
    }
    if (value === null ? !s.nullable : !typeOk(s.value, value)) return problem('wrong-type', name);
    item[name] = value;
  }
  if (spec.recordId(item) !== record.id) return problem('bad-id');
  return { item };
}

const compareIds = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

/** FamilyData as the replica shows it: hidden and deleted records absent, lists in record-id order. */
export function dataFromReplica(replica: Replica): ReplicaData {
  const problems: ReadProblem[] = [];
  let data = emptyFamilyData();
  const known = new Set(COLLECTIONS.map((c) => c.name));
  for (const [collection, records] of Object.entries(replica.collections)) {
    if (known.has(collection)) continue;
    for (const record of Object.values(records)) {
      if (!record.deleted && !isHidden(record)) {
        problems.push({ collection, id: record.id, code: 'unknown-collection' });
      }
    }
  }
  for (const spec of COLLECTIONS) {
    const items: Record<string, unknown>[] = [];
    const records = visibleRecords(replica, spec.name).sort((a, b) => compareIds(a.id, b.id));
    for (const record of records) {
      const read = readItem(spec, record);
      if ('problem' in read) problems.push(read.problem);
      else items.push(read.item);
    }
    data = spec.write(data, items);
  }
  try {
    return { data: parseFamilyData(serializeFamilyData(data)), problems };
  } catch {
    return {
      data: emptyFamilyData(),
      problems: [...problems, { collection: '*', id: '', code: 'gate-refused' }],
    };
  }
}
