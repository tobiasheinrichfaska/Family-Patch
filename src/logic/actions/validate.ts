// Input validation shared by the actions and the integrity check. Messages are German (shown to
// the user), everything else is English. Pure: no clock, no I/O.
import type { Id, PresenceRule } from '../model.ts';
import { dayToNumber, numberToDay, type Day } from '../time.ts';

/** Strict YYYY-MM-DD that is a real calendar date (2026-02-30 is refused). */
export function isValidDay(text: unknown): text is Day {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  return numberToDay(dayToNumber(text)) === text;
}

/** Strict YYYY-MM-DDTHH:MM with a real date and a real time of day. */
export function isValidMoment(text: unknown): text is string {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return false;
  const [day, time] = text.split('T') as [string, string];
  const [hh, mm] = time.split(':').map(Number) as [number, number];
  return isValidDay(day) && hh <= 23 && mm <= 59;
}

/** Strict HH:MM, 00:00 to 23:59. */
export function isValidTime(text: unknown): text is string {
  if (typeof text !== 'string' || !/^\d{2}:\d{2}$/.test(text)) return false;
  const [hh, mm] = text.split(':').map(Number) as [number, number];
  return hh <= 23 && mm <= 59;
}

/** Trimmed text, or null when it is not a string or empty after trimming. */
export function cleanText(text: unknown): string | null {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  return trimmed === '' ? null : trimmed;
}

export const isId = (id: unknown): id is Id => cleanText(id) !== null;

/** Drops keys whose value is undefined (the model forbids explicit undefined). */
export function compact<R extends object>(value: object): R {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as R;
}

/** Error text for an optional validity range, or null when fine. */
export function rangeError(from: unknown, to: unknown, what: string): string | null {
  if (from !== undefined && !isValidDay(from)) return `${what}: „von“ ist kein gültiges Datum.`;
  if (to !== undefined && !isValidDay(to)) return `${what}: „bis“ ist kein gültiges Datum.`;
  if (from !== undefined && to !== undefined && (from as string) > (to as string)) {
    return `${what}: „von“ liegt nach „bis“.`;
  }
  return null;
}

const isInt = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n);
const hasDuplicates = (list: unknown[]) => new Set(list).size !== list.length;

/** One validator per rule type (data, not branching). Returns an error text or null. */
const RULE_VALIDATORS: {
  [T in PresenceRule['type']]: (rule: Extract<PresenceRule, { type: T }>) => string | null;
} = {
  weekdays: (rule) => {
    if (!Array.isArray(rule.days) || rule.days.length === 0) {
      return 'Es ist kein Wochentag gewählt.';
    }
    if (!rule.days.every((d) => isInt(d) && d >= 1 && d <= 7)) {
      return 'Wochentage müssen zwischen 1 (Montag) und 7 (Sonntag) liegen.';
    }
    if (hasDuplicates(rule.days)) return 'Ein Wochentag ist doppelt gewählt.';
    return null;
  },
  cycle: (rule) => {
    if (!isValidDay(rule.anchor)) return 'Der Beginn des Wechselmodells ist kein gültiges Datum.';
    if (!isInt(rule.lengthWeeks) || rule.lengthWeeks < 2) {
      return 'Ein Wechselmodell dauert mindestens 2 ganze Wochen.';
    }
    if (!Array.isArray(rule.presentWeeks) || rule.presentWeeks.length === 0) {
      return 'Es ist keine Woche des Wechselmodells gewählt.';
    }
    if (!rule.presentWeeks.every((w) => isInt(w) && w >= 0 && w < rule.lengthWeeks)) {
      return 'Die gewählten Wochen müssen innerhalb des Wechselmodells liegen.';
    }
    if (hasDuplicates(rule.presentWeeks)) return 'Eine Woche ist doppelt gewählt.';
    return null;
  },
  holidays: (rule) => {
    if (!Array.isArray(rule.ranges) || rule.ranges.length === 0) {
      return 'Es sind keine Ferien eingetragen.';
    }
    for (const r of rule.ranges) {
      if (!isValidDay(r?.from) || !isValidDay(r?.to)) {
        return 'Ein Ferienzeitraum hat ein ungültiges Datum.';
      }
      if (r.from > r.to) return 'Ein Ferienzeitraum beginnt nach seinem Ende.';
    }
    return null;
  },
};

export function validateRule(rule: PresenceRule): string | null {
  const validator = RULE_VALIDATORS[rule?.type] as ((r: PresenceRule) => string | null) | undefined;
  if (!validator) return 'Unbekannte Regelart.';
  return validator(rule);
}
