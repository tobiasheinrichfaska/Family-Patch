import type { Meal, PresenceData, Signup } from '../../src/logic/model.ts';
import {
  decideLate,
  headcount,
  isClosed,
  mealDeadline,
  mealStart,
  submitSignup,
  suggestedAnswers,
} from '../../src/logic/meals.ts';

const meal: Meal = { id: 'm1', householdId: 'A', day: '2026-11-22', slot: 'dinner' };
const yes = (personId: string, guests = 0, extra: Partial<Signup> = {}): Signup => ({
  mealId: 'm1',
  personId,
  answer: 'yes',
  guests,
  ...extra,
});

describe('deadline', () => {
  it('starts at the slot default and may be overridden', () => {
    expect(mealStart(meal)).toBe('2026-11-22T18:30');
    expect(mealStart({ ...meal, time: '19:15' })).toBe('2026-11-22T19:15');
    expect(mealStart({ ...meal, slot: 'brunch' })).toBe('2026-11-22T12:00');
  });

  it('is 24 hours before the meal by default', () => {
    expect(mealDeadline(meal)).toBe('2026-11-21T18:30');
  });

  it('can be changed per meal', () => {
    expect(mealDeadline({ ...meal, deadlineMinutesBefore: 120 })).toBe('2026-11-22T16:30');
  });

  it('closes strictly after the deadline', () => {
    expect(isClosed(meal, '2026-11-21T18:30')).toBe(false);
    expect(isClosed(meal, '2026-11-21T18:31')).toBe(true);
  });
});

describe('suggestions from presence', () => {
  const presence: PresenceData = {
    memberships: [
      { id: '1', personId: 'anna', householdId: 'A', kind: 'primary' },
      { id: '2', personId: 'ben', householdId: 'B', kind: 'primary' },
      { id: '3', personId: 'cem', householdId: 'A', kind: 'primary' },
    ],
    exceptions: [
      {
        id: 'e',
        personId: 'cem',
        householdId: null,
        from: '2026-11-22',
        to: '2026-11-22',
        enteredBy: 'cem',
        createdAt: 1,
      },
    ],
  };

  it('suggests yes for present, no for elsewhere or away, maybe for unknown', () => {
    const s = suggestedAnswers(meal, presence, ['anna', 'ben', 'cem', 'dora']);
    expect(Object.fromEntries(s)).toEqual({ anna: 'yes', ben: 'no', cem: 'no', dora: 'maybe' });
  });
});

describe('submitting a signup', () => {
  it('goes straight through before the deadline', () => {
    const r = submitSignup(meal, undefined, 'anna', 'yes', 1, '2026-11-20T12:00');
    expect(r).toEqual({ signup: yes('anna', 1), notifyCook: false });
  });

  it('turns a late join into a request the cook must approve', () => {
    const r = submitSignup(meal, undefined, 'anna', 'yes', 0, '2026-11-22T10:00');
    expect(r.signup.late).toBe('requested');
    expect(r.notifyCook).toBe(true);
  });

  it('lets a late cancellation through and informs the cook', () => {
    const r = submitSignup(meal, yes('anna'), 'anna', 'no', 0, '2026-11-22T10:00');
    expect(r.signup.answer).toBe('no');
    expect(r.signup.late).toBeUndefined();
    expect(r.notifyCook).toBe(true);
  });

  it('does not bother the cook when someone who was out stays out', () => {
    const r = submitSignup(meal, undefined, 'anna', 'no', 0, '2026-11-22T10:00');
    expect(r.notifyCook).toBe(false);
  });

  it('keeps a participant who was in before the deadline in, without a new request', () => {
    const r = submitSignup(meal, yes('anna'), 'anna', 'yes', 0, '2026-11-22T10:00');
    expect(r.signup.late).toBeUndefined();
    expect(r.notifyCook).toBe(false);
  });

  it('informs the cook when a late change brings more guests', () => {
    const r = submitSignup(meal, yes('anna'), 'anna', 'yes', 2, '2026-11-22T10:00');
    expect(r.notifyCook).toBe(true);
    expect(r.signup.late).toBeUndefined();
  });

  it('asks again after a declined late request', () => {
    const declined = yes('anna', 0, { late: 'declined' });
    const r = submitSignup(meal, declined, 'anna', 'yes', 0, '2026-11-22T10:00');
    expect(r.signup.late).toBe('requested');
  });

  it('never accepts negative or fractional guests', () => {
    expect(submitSignup(meal, undefined, 'a', 'yes', -3, '2026-11-20T10:00').signup.guests).toBe(0);
    expect(submitSignup(meal, undefined, 'a', 'yes', 2.9, '2026-11-20T10:00').signup.guests).toBe(
      2,
    );
  });
});

describe('late requests', () => {
  it('approves or declines only a requested signup', () => {
    const requested = yes('anna', 0, { late: 'requested' });
    expect(decideLate(requested, true).late).toBe('approved');
    expect(decideLate(requested, false).late).toBe('declined');
    const normal = yes('anna');
    expect(decideLate(normal, false)).toBe(normal);
  });
});

describe('headcount', () => {
  const suggested = new Map<string, 'yes' | 'no' | 'maybe'>([
    ['anna', 'yes'],
    ['ben', 'yes'],
    ['cem', 'no'],
    ['dora', 'maybe'],
  ]);

  it('counts the suggestion for those who did not answer', () => {
    expect(headcount([], suggested)).toEqual({
      persons: 2,
      guests: 0,
      total: 2,
      pendingRequests: 0,
    });
  });

  it('lets an explicit answer beat the suggestion', () => {
    const h = headcount(
      [{ mealId: 'm1', personId: 'ben', answer: 'no', guests: 0 }, yes('cem', 2)],
      suggested,
    );
    expect(h).toEqual({ persons: 2, guests: 2, total: 4, pendingRequests: 0 });
  });

  it('keeps maybe out of the count', () => {
    const h = headcount(
      [{ mealId: 'm1', personId: 'dora', answer: 'maybe', guests: 0 }],
      suggested,
    );
    expect(h.persons).toBe(2);
  });

  it('does not count pending or declined late requests, but reports pending ones', () => {
    const h = headcount(
      [
        yes('cem', 0, { late: 'requested' }),
        yes('dora', 0, { late: 'declined' }),
        yes('eva', 0, { late: 'approved' }),
      ],
      suggested,
    );
    expect(h).toEqual({ persons: 3, guests: 0, total: 3, pendingRequests: 1 }); // anna, ben, eva
  });
});
