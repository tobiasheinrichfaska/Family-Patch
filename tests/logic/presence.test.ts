import type { Membership, PresenceData, PresenceException } from '../../src/logic/model.ts';
import { presentIn, whereabouts } from '../../src/logic/presence.ts';

const m = (extra: Partial<Membership> & Pick<Membership, 'householdId' | 'kind'>): Membership => ({
  id: `${extra.householdId}-${extra.kind}-${Math.random()}`,
  personId: 'anna',
  ...extra,
});
const ex = (extra: Partial<PresenceException>): PresenceException => ({
  id: 'e1',
  personId: 'anna',
  householdId: 'B',
  from: '2026-11-23',
  to: '2026-11-23',
  enteredBy: 'anna',
  createdAt: 1,
  ...extra,
});
const data = (memberships: Membership[], exceptions: PresenceException[] = []): PresenceData => ({
  memberships,
  exceptions,
});

// 2026-11-23 is a Monday
describe('whereabouts', () => {
  it('falls back to the primary household', () => {
    const d = data([m({ householdId: 'A', kind: 'primary' })]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toEqual({
      status: 'known',
      householdId: 'A',
      source: 'primary',
      deviatesFromPlan: false,
    });
  });

  it('is unknown without any membership', () => {
    expect(whereabouts(data([]), 'anna', '2026-11-23')).toEqual({ status: 'unknown' });
  });

  it('uses a weekday rule over the primary household', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary' }),
      m({ householdId: 'B', kind: 'regular', rule: { type: 'weekdays', days: [1, 2, 3] } }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({
      householdId: 'B',
      source: 'rule',
    }); // Mon
    expect(whereabouts(d, 'anna', '2026-11-26')).toMatchObject({
      householdId: 'A',
      source: 'primary',
    }); // Thu
  });

  it('alternates weeks in an n-week cycle anchored on the handover day', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary' }),
      m({
        householdId: 'B',
        kind: 'regular',
        rule: { type: 'cycle', anchor: '2026-11-23', lengthWeeks: 2, presentWeeks: [0] },
      }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ householdId: 'B' }); // week 0
    expect(whereabouts(d, 'anna', '2026-11-29')).toMatchObject({ householdId: 'B' }); // last day of week 0
    expect(whereabouts(d, 'anna', '2026-11-30')).toMatchObject({ householdId: 'A' }); // week 1: handover
    expect(whereabouts(d, 'anna', '2026-12-07')).toMatchObject({ householdId: 'B' }); // week 2 = week 0
  });

  it('does not apply a cycle before its anchor', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary' }),
      m({
        householdId: 'B',
        kind: 'regular',
        rule: { type: 'cycle', anchor: '2026-11-23', lengthWeeks: 2, presentWeeks: [0, 1] },
      }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-16')).toMatchObject({ householdId: 'A' });
  });

  it('lets holidays beat the cycle, and the cycle beat weekdays', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary' }),
      m({ householdId: 'B', kind: 'regular', rule: { type: 'weekdays', days: [1] } }),
      m({
        householdId: 'C',
        kind: 'regular',
        rule: { type: 'cycle', anchor: '2026-11-23', lengthWeeks: 2, presentWeeks: [0] },
      }),
      m({
        householdId: 'D',
        kind: 'regular',
        rule: { type: 'holidays', ranges: [{ from: '2026-12-21', to: '2027-01-02' }] },
      }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ householdId: 'C' }); // cycle > weekday
    expect(whereabouts(d, 'anna', '2026-12-21')).toMatchObject({ householdId: 'D' }); // holiday > all
  });

  it('reports a conflict instead of silently choosing', () => {
    const d = data([
      m({ householdId: 'A', kind: 'regular', rule: { type: 'weekdays', days: [1] } }),
      m({ householdId: 'B', kind: 'regular', rule: { type: 'weekdays', days: [1] } }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toEqual({
      status: 'conflict',
      householdIds: ['A', 'B'],
    });
  });

  it('reports a conflict between two primary households', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary' }),
      m({ householdId: 'B', kind: 'primary' }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ status: 'conflict' });
  });

  it('respects membership validity', () => {
    const d = data([
      m({ householdId: 'A', kind: 'primary', validTo: '2026-11-22' }),
      m({ householdId: 'B', kind: 'primary', validFrom: '2026-11-23' }),
    ]);
    expect(whereabouts(d, 'anna', '2026-11-22')).toMatchObject({ householdId: 'A' });
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ householdId: 'B' });
  });

  it('lets an exception beat the rule and marks the deviation', () => {
    const d = data([m({ householdId: 'A', kind: 'primary' })], [ex({ householdId: 'B' })]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toEqual({
      status: 'known',
      householdId: 'B',
      source: 'exception',
      deviatesFromPlan: true,
    });
  });

  it('does not mark a deviation when the exception equals the plan', () => {
    const d = data([m({ householdId: 'A', kind: 'primary' })], [ex({ householdId: 'A' })]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({
      source: 'exception',
      deviatesFromPlan: false,
    });
  });

  it('treats an exception without household as away', () => {
    const d = data([m({ householdId: 'A', kind: 'primary' })], [ex({ householdId: null })]);
    expect(whereabouts(d, 'anna', '2026-11-23')).toEqual({ status: 'away', source: 'exception' });
  });

  it('ignores revoked exceptions and other days', () => {
    const base = [m({ householdId: 'A', kind: 'primary' })];
    expect(whereabouts(data(base, [ex({ revoked: true })]), 'anna', '2026-11-23')).toMatchObject({
      householdId: 'A',
    });
    expect(whereabouts(data(base, [ex({})]), 'anna', '2026-11-24')).toMatchObject({
      householdId: 'A',
    });
  });

  it('lets the later of two overlapping exceptions win', () => {
    const d = data(
      [m({ householdId: 'A', kind: 'primary' })],
      [
        ex({ id: 'e1', householdId: 'B', createdAt: 1 }),
        ex({ id: 'e2', householdId: 'C', createdAt: 2 }),
      ],
    );
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ householdId: 'C' });
  });

  it('keeps persons apart', () => {
    const d = data(
      [m({ householdId: 'A', kind: 'primary' })],
      [ex({ personId: 'ben', householdId: 'B' })],
    );
    expect(whereabouts(d, 'anna', '2026-11-23')).toMatchObject({ householdId: 'A' });
  });
});

describe('presentIn', () => {
  it('lists who is present and who is in conflict', () => {
    const d = data([
      m({ personId: 'anna', householdId: 'A', kind: 'primary' }),
      m({ personId: 'ben', householdId: 'B', kind: 'primary' }),
      m({
        personId: 'cem',
        householdId: 'A',
        kind: 'regular',
        rule: { type: 'weekdays', days: [1] },
      }),
      m({
        personId: 'cem',
        householdId: 'B',
        kind: 'regular',
        rule: { type: 'weekdays', days: [1] },
      }),
    ]);
    expect(presentIn(d, 'A', ['anna', 'ben', 'cem'], '2026-11-23')).toEqual({
      present: ['anna'],
      conflicts: ['cem'],
    });
  });
});
