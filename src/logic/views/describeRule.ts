// A presence rule as German text. One formatter per rule type (data, like MATCHERS in presence.ts).
import { WEEKDAY_SHORT, formatDate, formatDateShort } from '../format.ts';
import type { PresenceRule } from '../model.ts';

const sorted = (list: number[]) => [...list].sort((a, b) => a - b);

const DESCRIBERS: {
  [T in PresenceRule['type']]: (rule: Extract<PresenceRule, { type: T }>) => string;
} = {
  // 'Mo, Di, Mi'
  weekdays: (rule) =>
    sorted(rule.days)
      .map((d) => WEEKDAY_SHORT[d - 1] ?? String(d))
      .join(', '),
  // 'jede 2. Woche ab 23.11.2026 (Woche 1)'; several weeks: '4-Wochen-Rhythmus ab … (Woche 1, 2)'
  cycle: (rule) => {
    const weeks = sorted(rule.presentWeeks).map((w) => w + 1);
    const from = `ab ${formatDate(rule.anchor)}`;
    return weeks.length === 1
      ? `jede ${rule.lengthWeeks}. Woche ${from} (Woche ${weeks[0]})`
      : `${rule.lengthWeeks}-Wochen-Rhythmus ${from} (Woche ${weeks.join(', ')})`;
  },
  // 'Ferien: 21.12.–02.01.'
  holidays: (rule) =>
    `Ferien: ${rule.ranges
      .map((r) =>
        r.from === r.to
          ? formatDateShort(r.from)
          : `${formatDateShort(r.from)}–${formatDateShort(r.to)}`,
      )
      .join(', ')}`,
};

export function describeRule(rule: PresenceRule): string {
  const describe = DESCRIBERS[rule.type] as ((r: PresenceRule) => string) | undefined;
  return describe ? describe(rule) : 'Unbekannte Regel';
}
