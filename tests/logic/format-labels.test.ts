import {
  WEEKDAY_SHORT,
  formatDate,
  formatDateShort,
  formatDay,
  formatRange,
  formatValidity,
} from '../../src/logic/format.ts';
import { BASE_RELATION_LABELS, RELATION_LABELS, ROLE_LABELS } from '../../src/logic/labels.ts';
import { DERIVATION_RULES } from '../../src/logic/relations.ts';
import { describeRule } from '../../src/logic/views/describeRule.ts';

describe('format', () => {
  it('formats days with the German weekday', () => {
    expect(formatDay('2026-11-23')).toBe('Mo., 23.11.2026');
    expect(formatDay('2026-11-29')).toBe('So., 29.11.2026');
    expect(formatDay('2027-01-01')).toBe('Fr., 01.01.2027');
    expect(WEEKDAY_SHORT).toHaveLength(7);
  });
  it('formats dates, short dates, ranges and validity', () => {
    expect(formatDate('2026-03-05')).toBe('05.03.2026');
    expect(formatDateShort('2026-03-05')).toBe('05.03.');
    expect(formatRange('2026-03-05', '2026-03-05')).toBe('05.03.2026');
    expect(formatRange('2026-03-05', '2026-03-07')).toBe('05.03.2026 – 07.03.2026');
    expect(formatValidity(undefined, undefined)).toBe('unbefristet');
    expect(formatValidity('2026-03-05', undefined)).toBe('ab 05.03.2026');
    expect(formatValidity(undefined, '2026-03-05')).toBe('bis 05.03.2026');
    expect(formatValidity('2026-03-05', '2026-04-01')).toBe('05.03.2026 – 01.04.2026');
  });
});

describe('labels', () => {
  it('has a label for every derivation rule, base kind and role', () => {
    for (const r of DERIVATION_RULES) expect(RELATION_LABELS[r.kind], r.kind).toBeTruthy();
    expect(Object.keys(RELATION_LABELS)).toHaveLength(DERIVATION_RULES.length);
    expect(BASE_RELATION_LABELS.parent_of).toBe('Elternteil von');
    expect(Object.keys(ROLE_LABELS).sort()).toEqual(['adult', 'child', 'guest']);
  });
  it('uses the agreed gender-neutral wording', () => {
    expect(RELATION_LABELS.parent).toBe('Elternteil von');
    expect(RELATION_LABELS.partner).toBe('Partner/in von');
    expect(RELATION_LABELS.grandchild).toBe('Enkelkind von');
    expect(RELATION_LABELS.step_sibling).toBe('Stiefgeschwister von');
  });
});

describe('describeRule', () => {
  it('weekdays, sorted', () => {
    expect(describeRule({ type: 'weekdays', days: [3, 1, 2] })).toBe('Mo, Di, Mi');
  });
  it('cycle with one week and with several', () => {
    expect(
      describeRule({ type: 'cycle', anchor: '2026-11-23', lengthWeeks: 2, presentWeeks: [0] }),
    ).toBe('jede 2. Woche ab 23.11.2026 (Woche 1)');
    expect(
      describeRule({ type: 'cycle', anchor: '2026-11-23', lengthWeeks: 4, presentWeeks: [2, 0] }),
    ).toBe('4-Wochen-Rhythmus ab 23.11.2026 (Woche 1, 3)');
  });
  it('holidays, one range, a single day and several', () => {
    expect(
      describeRule({ type: 'holidays', ranges: [{ from: '2026-12-21', to: '2027-01-02' }] }),
    ).toBe('Ferien: 21.12.–02.01.');
    expect(
      describeRule({
        type: 'holidays',
        ranges: [
          { from: '2026-12-21', to: '2027-01-02' },
          { from: '2027-03-01', to: '2027-03-01' },
        ],
      }),
    ).toBe('Ferien: 21.12.–02.01., 01.03.');
  });
  it('does not crash on an unknown rule type', () => {
    expect(describeRule({ type: 'zz' } as never)).toBe('Unbekannte Regel');
  });
});
