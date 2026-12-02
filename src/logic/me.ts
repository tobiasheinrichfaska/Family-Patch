// "Me": the identity of THIS device. A device belongs to exactly one person. Strict parser: anything
// that is not exactly { personId, deviceId } (two non-empty strings) is refused, nothing is repaired.
import type { Id } from './model.ts';

export interface Me {
  personId: Id;
  deviceId: Id;
}

const KEYS = ['personId', 'deviceId'];

/** Throws an Error naming the problem. */
export function parseMe(text: string): Me {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('Die Gerätekennung ist kein gültiges JSON.');
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Die Gerätekennung hat nicht die erwartete Form.');
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length !== KEYS.length || !KEYS.every((k) => keys.includes(k))) {
    throw new Error('Die Gerätekennung hat nicht die erwartete Form.');
  }
  const { personId, deviceId } = record;
  if (typeof personId !== 'string' || personId.trim() === '') {
    throw new Error('Die Gerätekennung hat keine gültige Person.');
  }
  if (typeof deviceId !== 'string' || deviceId.trim() === '') {
    throw new Error('Die Gerätekennung hat kein gültiges Gerät.');
  }
  return { personId, deviceId };
}

export function serializeMe(me: Me): string {
  return JSON.stringify({ personId: me.personId, deviceId: me.deviceId });
}
