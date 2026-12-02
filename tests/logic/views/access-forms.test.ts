import { validateRule } from '../../../src/logic/actions/validate.ts';
import { can } from '../../../src/logic/permissions.ts';
import {
  ACCESS_ACTIONS,
  RELATION_KIND_OPTIONS,
  ROLE_OPTIONS,
  familyAccess,
  managerOptions,
} from '../../../src/logic/views/access.ts';
import {
  MAX_CYCLE_CHIPS,
  buildRule,
  cycleChipCount,
  emptyRuleForm,
  handoverDay,
  toggleNumber,
  withCycleLength,
} from '../../../src/logic/views/ruleForm.ts';
import { person } from '../fixtures.ts';
import { family } from '../actions/helpers.ts';

describe('familyAccess', () => {
  it('adults may edit everything on the family pages', () => {
    expect(familyAccess(family(), 'mama')).toEqual({
      persons: true,
      households: true,
      memberships: true,
      relations: true,
    });
  });

  it('children and guests get read-only pages', () => {
    const data = { ...family(), persons: [...family().persons, person('gast', 'guest')] };
    const none = { persons: false, households: false, memberships: false, relations: false };
    expect(familyAccess(data, 'kind')).toEqual(none);
    expect(familyAccess(data, 'gast')).toEqual(none);
  });

  it('no identity or an unknown person is read-only', () => {
    const none = { persons: false, households: false, memberships: false, relations: false };
    expect(familyAccess(family(), null)).toEqual(none);
    expect(familyAccess(family(), 'niemand')).toEqual(none);
  });

  it('every flag is decided by the permission table', () => {
    const data = family();
    const mama = data.persons.find((p) => p.id === 'mama')!;
    for (const [key, action] of Object.entries(ACCESS_ACTIONS)) {
      expect(familyAccess(data, 'mama')[key as keyof typeof ACCESS_ACTIONS]).toBe(
        can(mama, action),
      );
    }
  });
});

describe('form options', () => {
  it('offers the three roles', () => {
    expect(ROLE_OPTIONS.map((o) => o.value)).toEqual(['adult', 'child', 'guest']);
    expect(ROLE_OPTIONS.map((o) => o.label)).toEqual(['Erwachsene/r', 'Kind', 'Gast']);
  });

  it('asks "Sorgeberechtigt" for parent_of only', () => {
    expect(RELATION_KIND_OPTIONS.map((o) => [o.value, o.asksCustodial])).toEqual([
      ['parent_of', true],
      ['partner', false],
    ]);
  });

  it('managers are adults, never the person themselves', () => {
    const data = family();
    expect(managerOptions(data).map((o) => o.id)).toEqual(['mama', 'papa']);
    expect(managerOptions(data, 'mama').map((o) => o.id)).toEqual(['papa']);
  });
});

describe('rule form', () => {
  it('weekdays: builds the rule and the actions accept it', () => {
    const form = { ...emptyRuleForm('weekdays'), days: [1, 3] };
    const rule = buildRule(form);
    expect(rule).toEqual({ type: 'weekdays', days: [1, 3] });
    expect(validateRule(rule)).toBeNull();
  });

  it('weekdays: nothing chosen is refused by the validator with its German text', () => {
    expect(validateRule(buildRule(emptyRuleForm('weekdays')))).toBe(
      'Es ist kein Wochentag gewählt.',
    );
  });

  it('cycle: builds numbers from the typed length', () => {
    const form = {
      ...emptyRuleForm('cycle'),
      anchor: '2026-11-23',
      lengthWeeks: '2',
      presentWeeks: [0],
    };
    const rule = buildRule(form);
    expect(rule).toEqual({
      type: 'cycle',
      anchor: '2026-11-23',
      lengthWeeks: 2,
      presentWeeks: [0],
    });
    expect(validateRule(rule)).toBeNull();
  });

  it('cycle: no week chosen, empty or fractional length stay refusable', () => {
    const base = { ...emptyRuleForm('cycle'), anchor: '2026-11-23' };
    expect(validateRule(buildRule(base))).toBe('Es ist keine Woche des Wechselmodells gewählt.');
    expect(validateRule(buildRule({ ...base, lengthWeeks: '' }))).toMatch(/mindestens 2/);
    expect(validateRule(buildRule({ ...base, lengthWeeks: '2.5' }))).toMatch(/mindestens 2/);
    expect(validateRule(buildRule({ ...base, anchor: '' }))).toMatch(/kein gültiges Datum/);
  });

  it('holidays: copies the ranges', () => {
    const form = {
      ...emptyRuleForm('holidays'),
      ranges: [{ from: '2026-12-21', to: '2027-01-02' }],
    };
    const rule = buildRule(form);
    expect(rule).toEqual({
      type: 'holidays',
      ranges: [{ from: '2026-12-21', to: '2027-01-02' }],
    });
    expect(rule).not.toBe(form.ranges);
    expect(validateRule(buildRule(emptyRuleForm('holidays')))).toBe(
      'Es sind keine Ferien eingetragen.',
    );
  });

  it('toggleNumber adds sorted and removes', () => {
    expect(toggleNumber([3], 1)).toEqual([1, 3]);
    expect(toggleNumber([1, 3], 3)).toEqual([1]);
  });

  it('cycleChipCount: only whole numbers from 2 up to the cap', () => {
    expect(cycleChipCount('2')).toBe(2);
    expect(cycleChipCount('4')).toBe(4);
    expect(cycleChipCount('1')).toBe(0);
    expect(cycleChipCount('')).toBe(0);
    expect(cycleChipCount('abc')).toBe(0);
    expect(cycleChipCount('2.5')).toBe(0);
    expect(cycleChipCount(String(MAX_CYCLE_CHIPS))).toBe(MAX_CYCLE_CHIPS);
    expect(cycleChipCount(String(MAX_CYCLE_CHIPS + 1))).toBe(0);
  });

  it('withCycleLength drops weeks beyond the new length', () => {
    const form = { ...emptyRuleForm('cycle'), lengthWeeks: '4', presentWeeks: [0, 3] };
    expect(withCycleLength(form, '2').presentWeeks).toEqual([0]);
    expect(withCycleLength(form, '2').lengthWeeks).toBe('2');
    expect(withCycleLength(form, '4').presentWeeks).toEqual([0, 3]);
  });

  it('handoverDay names the anchor weekday, null for nonsense', () => {
    expect(handoverDay('2026-11-23')).toBe('Montag');
    expect(handoverDay('2026-11-27')).toBe('Freitag');
    expect(handoverDay('2026-11-29')).toBe('Sonntag');
    expect(handoverDay('')).toBeNull();
    expect(handoverDay('2026-02-30')).toBeNull();
  });
});
