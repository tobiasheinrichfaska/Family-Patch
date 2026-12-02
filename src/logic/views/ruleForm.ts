// The presence-rule editor as plain data: the form state, how it becomes a PresenceRule, and the
// small helpers its chips need. Validation stays in the actions (validateRule); the form only
// builds the rule, so every refusal reaches the user in German. No React.
import { WEEKDAY_SHORT } from '../format.ts';
import type { DateRange, PresenceRule } from '../model.ts';
import { isoWeekday } from '../time.ts';
import { isValidDay } from '../actions/validate.ts';

export type RuleFormType = PresenceRule['type'];

export interface RuleForm {
  type: RuleFormType;
  /** ISO weekdays, 1 = Monday. */
  days: number[];
  anchor: string;
  /** Text as typed; turned into a number by buildRule. */
  lengthWeeks: string;
  /** 0-based cycle weeks (shown to people as 1-based). */
  presentWeeks: number[];
  ranges: DateRange[];
}

export const RULE_TYPE_OPTIONS: { value: RuleFormType; label: string }[] = [
  { value: 'weekdays', label: 'Feste Wochentage' },
  { value: 'cycle', label: 'Wechselmodell (n Wochen)' },
  { value: 'holidays', label: 'Ferien' },
];

export const WEEKDAY_CHIPS = WEEKDAY_SHORT.map((label, i) => ({ day: i + 1, label }));

const WEEKDAY_LONG = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
];

/** More chips than this make no sense for a cycle; the field still accepts the text. */
export const MAX_CYCLE_CHIPS = 26;

export function emptyRuleForm(type: RuleFormType = 'weekdays'): RuleForm {
  return { type, days: [], anchor: '', lengthWeeks: '2', presentWeeks: [], ranges: [] };
}

export function toggleNumber(list: number[], n: number): number[] {
  return list.includes(n) ? list.filter((x) => x !== n) : [...list, n].sort((a, b) => a - b);
}

/** How many week chips the cycle length gives (0 until the text is a whole number from 2 up). */
export function cycleChipCount(lengthWeeks: string): number {
  const n = Number(lengthWeeks);
  return Number.isInteger(n) && n >= 2 && n <= MAX_CYCLE_CHIPS ? n : 0;
}

/** A new cycle length; chosen weeks outside the new length drop out. */
export function withCycleLength(form: RuleForm, lengthWeeks: string): RuleForm {
  const count = cycleChipCount(lengthWeeks);
  return { ...form, lengthWeeks, presentWeeks: form.presentWeeks.filter((w) => w < count) };
}

/** The weekday of the anchor is the handover day; null while the anchor is no real date. */
export function handoverDay(anchor: string): string | null {
  return isValidDay(anchor) ? (WEEKDAY_LONG[isoWeekday(anchor) - 1] ?? null) : null;
}

/** The rule as the actions expect it. Nonsense stays nonsense so validateRule can refuse it. */
export function buildRule(form: RuleForm): PresenceRule {
  switch (form.type) {
    case 'weekdays':
      return { type: 'weekdays', days: [...form.days] };
    case 'cycle':
      return {
        type: 'cycle',
        anchor: form.anchor,
        lengthWeeks: form.lengthWeeks.trim() === '' ? NaN : Number(form.lengthWeeks),
        presentWeeks: [...form.presentWeeks],
      };
    case 'holidays':
      return { type: 'holidays', ranges: form.ranges.map((r) => ({ ...r })) };
  }
}
