// The persisted root (`FamilyData`) as text: an empty one for the first start, a strict parser, a
// serializer. No silent repair: anything that is not exactly the shape is refused.
import type { FamilyData } from './model.ts';

const ARRAY_KEYS = [
  'persons',
  'devices',
  'relations',
  'households',
  'tasks',
  'shoppingGroups',
  'shoppingItems',
  'meals',
  'signups',
] as const;

const KEYS: readonly string[] = ['group', 'presence', ...ARRAY_KEYS];

export function emptyFamilyData(): FamilyData {
  return {
    group: { id: '', name: '' },
    persons: [],
    devices: [],
    relations: [],
    households: [],
    presence: { memberships: [], exceptions: [] },
    tasks: [],
    shoppingGroups: [],
    shoppingItems: [],
    meals: [],
    signups: [],
  };
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isObjectList = (v: unknown): boolean => Array.isArray(v) && v.every(isObject);

/** Throws an Error naming the problem; the top level and the group/presence shape are checked. */
export function parseFamilyData(text: string): FamilyData {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Die Daten sind kein gültiges JSON.');
  }
  if (!isObject(value)) throw new Error('Die Daten haben nicht die erwartete Form.');
  const unknown = Object.keys(value).filter((k) => !KEYS.includes(k));
  if (unknown.length > 0) throw new Error(`Unbekannte Felder: ${unknown.join(', ')}.`);
  const missing = KEYS.filter((k) => !(k in value));
  if (missing.length > 0) throw new Error(`Fehlende Felder: ${missing.join(', ')}.`);
  const { group, presence } = value;
  if (!isObject(group) || typeof group.id !== 'string' || typeof group.name !== 'string') {
    throw new Error('Feld „group“ hat nicht die erwartete Form.');
  }
  if (
    !isObject(presence) ||
    !isObjectList(presence.memberships) ||
    !isObjectList(presence.exceptions)
  ) {
    throw new Error('Feld „presence“ hat nicht die erwartete Form.');
  }
  for (const key of ARRAY_KEYS) {
    if (!isObjectList(value[key])) throw new Error(`Feld „${key}“ muss eine Liste sein.`);
  }
  return value as unknown as FamilyData;
}

export function serializeFamilyData(data: FamilyData): string {
  return JSON.stringify(data);
}
