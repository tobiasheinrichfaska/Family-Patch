import {
  addOccasionalMembership,
  addRegularMembership,
  removeMembership,
  setPrimaryHousehold,
  updateMembershipRule,
  updateMembershipValidity,
} from '../../../src/logic/actions/memberships.ts';
import { whereabouts } from '../../../src/logic/presence.ts';
import { family, refuses, succeeds } from './helpers.ts';

const prim = (id: string, householdId: string, from?: string) => ({
  id,
  personId: 'kind',
  householdId,
  ...(from ? { from } : {}),
});
const regular = (id = 'm1') => ({
  id,
  personId: 'kind',
  householdId: 'h2',
  rule: { type: 'weekdays' as const, days: [5, 6] },
});

describe('setPrimaryHousehold', () => {
  it('creates a primary membership', () => {
    const d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1')));
    expect(d.presence.memberships).toEqual([
      { id: 'p1', personId: 'kind', householdId: 'h1', kind: 'primary' },
    ]);
  });
  it('without `from` replaces all earlier primaries of that person only', () => {
    let d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1')));
    d = succeeds(d, (x) =>
      setPrimaryHousehold(x, { id: 'q1', personId: 'mama', householdId: 'h1' }),
    );
    d = succeeds(d, (x) => setPrimaryHousehold(x, prim('p2', 'h2')));
    expect(d.presence.memberships.map((m) => m.id)).toEqual(['q1', 'p2']);
  });
  it('with `from` ends the previous one the day before; whereabouts switch on that day', () => {
    let d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1', '2020-01-01')));
    d = succeeds(d, (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-03-01')));
    expect(d.presence.memberships[0]).toMatchObject({ id: 'p1', validTo: '2026-02-28' });
    expect(d.presence.memberships[1]).toMatchObject({ id: 'p2', validFrom: '2026-03-01' });
    expect(whereabouts(d.presence, 'kind', '2026-02-28')).toMatchObject({ householdId: 'h1' });
    expect(whereabouts(d.presence, 'kind', '2026-03-01')).toMatchObject({ householdId: 'h2' });
  });
  it('with `from` leaves an earlier already-ended primary alone and shortens an open-start one', () => {
    let d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1')));
    d = succeeds(d, (x) => updateMembershipValidity(x, 'p1', { validTo: '2020-12-31' }));
    d = succeeds(d, (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-03-01')));
    expect(d.presence.memberships[0]!.validTo).toBe('2020-12-31');
    let e = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1')));
    e = succeeds(e, (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-03-01')));
    expect(e.presence.memberships[0]).toMatchObject({ validTo: '2026-02-28' });
    expect('validFrom' in e.presence.memberships[0]!).toBe(false);
  });
  it('refuses when a later primary membership already exists', () => {
    const d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1', '2026-06-01')));
    refuses(
      d,
      (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-03-01')),
      'spätere Hauptwohnung ab 2026-06-01',
    );
    refuses(
      d,
      (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-06-01')),
      'spätere Hauptwohnung',
    );
  });
  it('refuses duplicate/empty id, unknown person/household, bad date', () => {
    const d = succeeds(family(), (x) => setPrimaryHousehold(x, prim('p1', 'h1')));
    refuses(d, (x) => setPrimaryHousehold(x, prim('p1', 'h2')), 'schon vergeben');
    refuses(family(), (x) => setPrimaryHousehold(x, prim(' ', 'h2')), 'Kennung');
    refuses(
      family(),
      (x) => setPrimaryHousehold(x, { ...prim('p', 'h1'), personId: 'zz' }),
      '„zz“',
    );
    refuses(family(), (x) => setPrimaryHousehold(x, prim('p', 'zz')), '„zz“');
    refuses(family(), (x) => setPrimaryHousehold(x, prim('p', 'h1', '2026-02-30')), 'ungültig');
  });
});

describe('addRegularMembership', () => {
  it('adds weekdays, cycle and holidays rules', () => {
    let d = succeeds(family(), (x) => addRegularMembership(x, regular('m1')));
    d = succeeds(d, (x) =>
      addRegularMembership(x, {
        ...regular('m2'),
        rule: { type: 'cycle', anchor: '2026-01-05', lengthWeeks: 2, presentWeeks: [1] },
        validFrom: '2026-01-01',
        validTo: '2026-12-31',
      }),
    );
    d = succeeds(d, (x) =>
      addRegularMembership(x, {
        ...regular('m3'),
        rule: { type: 'holidays', ranges: [{ from: '2026-08-01', to: '2026-08-31' }] },
      }),
    );
    expect(d.presence.memberships.map((m) => m.kind)).toEqual(['regular', 'regular', 'regular']);
    expect(d.presence.memberships[1]).toMatchObject({
      validFrom: '2026-01-01',
      validTo: '2026-12-31',
    });
    expect('validFrom' in d.presence.memberships[0]!).toBe(false);
  });
  it('refuses duplicate/empty id, unknown person/household, bad validity', () => {
    const d = succeeds(family(), (x) => addRegularMembership(x, regular()));
    refuses(d, (x) => addRegularMembership(x, regular()), 'schon vergeben');
    refuses(family(), (x) => addRegularMembership(x, regular(' ')), 'Kennung');
    refuses(family(), (x) => addRegularMembership(x, { ...regular(), personId: 'zz' }), '„zz“');
    refuses(family(), (x) => addRegularMembership(x, { ...regular(), householdId: 'zz' }), '„zz“');
    refuses(
      family(),
      (x) =>
        addRegularMembership(x, { ...regular(), validFrom: '2026-02-02', validTo: '2026-02-01' }),
      'liegt nach',
    );
  });
  it('refuses invalid rules (weekdays, cycle, holidays)', () => {
    const bad = (rule: object, text: string) =>
      refuses(
        family(),
        (x) => addRegularMembership(x, { ...regular(), rule: rule as never }),
        text,
      );
    bad({ type: 'weekdays', days: [] }, 'kein Wochentag');
    bad({ type: 'weekdays', days: [0] }, 'zwischen 1');
    bad({ type: 'weekdays', days: [1, 1] }, 'doppelt');
    bad({ type: 'cycle', anchor: '2026-02-30', lengthWeeks: 2, presentWeeks: [0] }, 'Beginn');
    bad({ type: 'cycle', anchor: '2026-01-05', lengthWeeks: 1, presentWeeks: [0] }, 'mindestens 2');
    bad({ type: 'cycle', anchor: '2026-01-05', lengthWeeks: 2, presentWeeks: [] }, 'keine Woche');
    bad({ type: 'cycle', anchor: '2026-01-05', lengthWeeks: 2, presentWeeks: [2] }, 'innerhalb');
    bad({ type: 'cycle', anchor: '2026-01-05', lengthWeeks: 2, presentWeeks: [0, 0] }, 'doppelt');
    bad({ type: 'holidays', ranges: [] }, 'keine Ferien');
    bad(
      { type: 'holidays', ranges: [{ from: '2026-09-02', to: '2026-09-01' }] },
      'nach seinem Ende',
    );
    bad({ type: 'holidays', ranges: [{ from: 'x', to: '2026-09-01' }] }, 'ungültiges Datum');
    bad({ type: 'other' }, 'Unbekannte Regelart');
  });
});

describe('addOccasionalMembership', () => {
  it('adds a membership without a rule', () => {
    const { rule: _rule, ...input } = regular();
    const d = succeeds(family(), (x) => addOccasionalMembership(x, input));
    expect(d.presence.memberships[0]).toEqual({
      id: 'm1',
      personId: 'kind',
      householdId: 'h2',
      kind: 'occasional',
    });
  });
  it('refuses duplicates, unknown refs and bad validity', () => {
    const { rule: _rule, ...input } = regular();
    const d = succeeds(family(), (x) => addOccasionalMembership(x, input));
    refuses(d, (x) => addOccasionalMembership(x, input), 'schon vergeben');
    refuses(family(), (x) => addOccasionalMembership(x, { ...input, id: ' ' }), 'Kennung');
    refuses(family(), (x) => addOccasionalMembership(x, { ...input, personId: 'zz' }), '„zz“');
    refuses(
      family(),
      (x) => addOccasionalMembership(x, { ...input, validFrom: '2026-02-30' }),
      'gültiges Datum',
    );
  });
});

describe('updateMembershipRule / updateMembershipValidity / removeMembership', () => {
  const base = () =>
    succeeds(
      succeeds(family(), (x) => addRegularMembership(x, regular())),
      (x) => setPrimaryHousehold(x, prim('p1', 'h1', '2020-01-01')),
    );
  it('updates the rule of a regular membership', () => {
    const d = succeeds(base(), (x) =>
      updateMembershipRule(x, 'm1', { type: 'weekdays', days: [1] }),
    );
    expect(d.presence.memberships.find((m) => m.id === 'm1')!.rule).toEqual({
      type: 'weekdays',
      days: [1],
    });
  });
  it('refuses a rule update on unknown, primary, or with an invalid rule', () => {
    refuses(
      base(),
      (x) => updateMembershipRule(x, 'zz', { type: 'weekdays', days: [1] }),
      'gibt es nicht',
    );
    refuses(
      base(),
      (x) => updateMembershipRule(x, 'p1', { type: 'weekdays', days: [1] }),
      'Nur regelmäßige',
    );
    refuses(
      base(),
      (x) => updateMembershipRule(x, 'm1', { type: 'weekdays', days: [] }),
      'kein Wochentag',
    );
  });
  it('validity: set, clear, and refusals (unknown, order, date, primary overlap)', () => {
    let d = succeeds(base(), (x) =>
      updateMembershipValidity(x, 'm1', { validFrom: '2026-01-01', validTo: '2026-02-01' }),
    );
    d = succeeds(d, (x) => updateMembershipValidity(x, 'm1', { validTo: null }));
    expect('validTo' in d.presence.memberships.find((m) => m.id === 'm1')!).toBe(false);
    refuses(d, (x) => updateMembershipValidity(x, 'zz', {}), 'gibt es nicht');
    refuses(d, (x) => updateMembershipValidity(x, 'm1', { validTo: '2025-01-01' }), 'liegt nach');
    refuses(
      d,
      (x) => updateMembershipValidity(x, 'm1', { validFrom: '2026-02-30' }),
      'gültiges Datum',
    );
    let two = succeeds(d, (x) => setPrimaryHousehold(x, prim('p2', 'h2', '2026-03-01')));
    refuses(
      two,
      (x) => updateMembershipValidity(x, 'p1', { validTo: null }),
      'zwei Hauptwohnungen',
    );
    two = succeeds(two, (x) => updateMembershipValidity(x, 'p1', { validTo: '2026-02-28' }));
  });
  it('removeMembership removes only that one', () => {
    const d = succeeds(base(), (x) => removeMembership(x, 'm1'));
    expect(d.presence.memberships.map((m) => m.id)).toEqual(['p1']);
    refuses(base(), (x) => removeMembership(x, 'zz'), 'gibt es nicht');
  });
});
