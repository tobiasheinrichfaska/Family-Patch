import { describe, expect, it } from 'vitest';
import {
  addMeal,
  decideLateSignup,
  removeMeal,
  signUp,
  updateMeal,
  type NewMeal,
} from '../../../src/logic/actions/meals.ts';
import { removePerson } from '../../../src/logic/actions/persons.ts';
import { checkIntegrity } from '../../../src/logic/integrity.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { person } from '../fixtures.ts';
import { family, refuses, sequence, succeeds } from './helpers.ts';

// dinner on 2026-11-26 starts 18:30; the deadline is 2026-11-25T18:30
const EARLY = '2026-11-25T12:00';
const LATE = '2026-11-25T19:00';

const meal = (extra: Partial<NewMeal> = {}): NewMeal => ({
  id: 'm1',
  householdId: 'h1',
  day: '2026-11-26',
  slot: 'dinner',
  ...extra,
});
const planned = (extra: Partial<NewMeal> = {}) =>
  succeeds(family(), (d) => addMeal(d, meal(extra), 'mama'));

describe('addMeal', () => {
  it('plans a meal; dish is trimmed, an empty one is left out', () => {
    const d = planned({ dish: '  Nudeln ', cookId: 'papa', time: '19:00' });
    expect(d.meals).toEqual([
      {
        id: 'm1',
        householdId: 'h1',
        day: '2026-11-26',
        slot: 'dinner',
        time: '19:00',
        dish: 'Nudeln',
        cookId: 'papa',
      },
    ]);
    expect('dish' in planned({ dish: '  ' }).meals[0]!).toBe(false);
  });
  it('a child may plan, a guest may not', () => {
    succeeds(family(), (d) => addMeal(d, meal(), 'kind'));
    const g = { ...family(), persons: [...family().persons, person('gast', 'guest')] };
    refuses(g, (d) => addMeal(d, meal(), 'gast'), 'darf keine Mahlzeiten planen');
  });
  it('refuses unknown household/slot/cook, bad day or time, taken id, unknown actor', () => {
    const d = planned();
    refuses(d, (x) => addMeal(x, meal({ id: 'm2', householdId: 'zz' }), 'mama'), 'Haushalt');
    refuses(
      d,
      (x) => addMeal(x, meal({ id: 'm2', slot: 'brunch' }), 'mama'),
      'Unbekannte Mahlzeit',
    );
    refuses(d, (x) => addMeal(x, meal({ id: 'm2', slot: 'lunch', cookId: 'zz' }), 'mama'), 'kocht');
    refuses(
      d,
      (x) => addMeal(x, meal({ id: 'm2', slot: 'lunch', day: '2026-02-30' }), 'mama'),
      'Datum',
    );
    refuses(
      d,
      (x) => addMeal(x, meal({ id: 'm2', slot: 'lunch', time: '25:00' }), 'mama'),
      'Uhrzeit',
    );
    refuses(d, (x) => addMeal(x, meal({ slot: 'lunch' }), 'mama'), 'Kennung');
    refuses(d, (x) => addMeal(x, meal({ id: 'm2' }), 'zz'), 'handelnde');
  });
  it('refuses the same slot twice on one day in one household, allows another household', () => {
    const d = planned();
    refuses(d, (x) => addMeal(x, meal({ id: 'm2' }), 'mama'), 'schon eine');
    succeeds(d, (x) => addMeal(x, meal({ id: 'm2', householdId: 'h2' }), 'mama'));
    succeeds(d, (x) => addMeal(x, meal({ id: 'm2', slot: 'lunch' }), 'mama'));
  });
});

describe('updateMeal and removeMeal', () => {
  it('sets and clears dish, cook and time', () => {
    const d = sequence(planned(), [
      (x) => updateMeal(x, 'm1', { dish: 'Pizza', cookId: 'papa', time: '19:30' }, 'kind'),
    ]);
    expect(d.meals[0]).toMatchObject({ dish: 'Pizza', cookId: 'papa', time: '19:30' });
    const cleared = succeeds(d, (x) =>
      updateMeal(x, 'm1', { dish: ' ', cookId: null, time: null }, 'mama'),
    );
    expect(cleared.meals[0]).toEqual({
      id: 'm1',
      householdId: 'h1',
      day: '2026-11-26',
      slot: 'dinner',
    });
  });
  it('an untouched field stays', () => {
    const d = planned({ dish: 'Nudeln' });
    expect(
      succeeds(d, (x) => updateMeal(x, 'm1', { cookId: 'mama' }, 'mama')).meals[0],
    ).toMatchObject({
      dish: 'Nudeln',
      cookId: 'mama',
    });
  });
  it('refuses an unknown cook, a bad time, an unknown meal', () => {
    refuses(planned(), (x) => updateMeal(x, 'm1', { cookId: 'zz' }, 'mama'), 'kocht');
    refuses(planned(), (x) => updateMeal(x, 'm1', { time: '7pm' }, 'mama'), 'Uhrzeit');
    refuses(planned(), (x) => updateMeal(x, 'zz', {}, 'mama'), 'gibt es nicht');
  });
  it('removing a meal removes its signups, not those of other meals', () => {
    const d = sequence(planned(), [
      (x) => addMeal(x, meal({ id: 'm2', slot: 'lunch' }), 'mama'),
      (x) => signUp(x, { mealId: 'm1', personId: 'mama', answer: 'yes', guests: 0 }, 'mama', EARLY),
      (x) => signUp(x, { mealId: 'm2', personId: 'mama', answer: 'yes', guests: 0 }, 'mama', EARLY),
    ]);
    const after = succeeds(d, (x) => removeMeal(x, 'm1', 'mama'));
    expect(after.meals.map((m) => m.id)).toEqual(['m2']);
    expect(after.signups.map((s) => s.mealId)).toEqual(['m2']);
    refuses(after, (x) => removeMeal(x, 'm1', 'mama'), 'gibt es nicht');
  });
  it('the cook cannot be removed as a person while the meal needs them', () => {
    refuses(planned({ cookId: 'kind' }), (x) => removePerson(x, 'kind'), 'kocht');
  });
});

describe('signUp', () => {
  const sign = (
    d: FamilyData,
    personId: string,
    answer: 'yes' | 'no' | 'maybe',
    guests = 0,
    by = personId,
    now = EARLY,
  ) => signUp(d, { mealId: 'm1', personId, answer, guests }, by, now);

  it('before the deadline an answer counts at once and can be changed', () => {
    const d = sequence(planned(), [
      (x) => sign(x, 'mama', 'yes', 2),
      (x) => sign(x, 'mama', 'maybe', 1),
    ]);
    expect(d.signups).toEqual([{ mealId: 'm1', personId: 'mama', answer: 'maybe', guests: 1 }]);
  });
  it('"no" never carries guests', () => {
    const d = succeeds(planned(), (x) => sign(x, 'mama', 'no', 3));
    expect(d.signups[0]).toMatchObject({ answer: 'no', guests: 0 });
  });
  it('after the deadline joining is a request, cancelling goes through', () => {
    const joined = succeeds(planned(), (x) => sign(x, 'mama', 'yes', 0, 'mama', LATE));
    expect(joined.signups[0]).toMatchObject({ answer: 'yes', late: 'requested' });
    const out = succeeds(joined, (x) => sign(x, 'mama', 'no', 0, 'mama', LATE));
    expect(out.signups[0]).toMatchObject({ answer: 'no' });
    expect('late' in out.signups[0]!).toBe(false);
  });
  it('after the deadline a person who was in keeps their place when only details change', () => {
    const d = sequence(planned(), [
      (x) => sign(x, 'mama', 'yes', 0, 'mama', EARLY),
      (x) => sign(x, 'mama', 'yes', 2, 'mama', LATE),
    ]);
    expect(d.signups[0]).toMatchObject({ answer: 'yes', guests: 2 });
    expect('late' in d.signups[0]!).toBe(false);
  });
  it('who may answer for whom', () => {
    const d = planned();
    succeeds(d, (x) => sign(x, 'kind', 'yes')); // self
    succeeds(d, (x) => sign(x, 'kind', 'yes', 0, 'mama')); // guardian
    refuses(d, (x) => sign(x, 'mama', 'yes', 0, 'kind'), 'nicht anmelden'); // child for a parent
    refuses(d, (x) => sign(x, 'papa', 'yes', 0, 'mama'), 'nicht anmelden'); // adult for an adult
  });
  it('a guest answers for themselves', () => {
    const g = { ...planned(), persons: [...planned().persons, person('gast', 'guest')] };
    succeeds(g, (x) => sign(x, 'gast', 'yes'));
  });
  it('refuses bad guests, bad answer, unknown meal/person/actor, bad time', () => {
    const d = planned();
    refuses(d, (x) => sign(x, 'mama', 'yes', -1), 'Gäste');
    refuses(d, (x) => sign(x, 'mama', 'yes', 1.5), 'Gäste');
    refuses(d, (x) => sign(x, 'mama', 'yes', 21), 'Gäste');
    refuses(d, (x) => sign(x, 'mama', 'ja' as 'yes'), 'Antwort');
    refuses(
      d,
      (x) => signUp(x, { mealId: 'zz', personId: 'mama', answer: 'yes', guests: 0 }, 'mama', EARLY),
      'Mahlzeit',
    );
    refuses(d, (x) => sign(x, 'zz', 'yes', 0, 'mama'), 'Person');
    refuses(d, (x) => sign(x, 'mama', 'yes', 0, 'zz'), 'handelnde');
    refuses(d, (x) => sign(x, 'mama', 'yes', 0, 'mama', 'heute'), 'Zeitangabe');
  });
});

describe('decideLateSignup', () => {
  const requested = () =>
    sequence(planned({ cookId: 'papa' }), [
      (x) => signUp(x, { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 0 }, 'kind', LATE),
    ]);

  it('the cook approves or declines', () => {
    expect(
      succeeds(requested(), (x) => decideLateSignup(x, 'm1', 'kind', true, 'papa')).signups[0]!
        .late,
    ).toBe('approved');
    expect(
      succeeds(requested(), (x) => decideLateSignup(x, 'm1', 'kind', false, 'papa')).signups[0]!
        .late,
    ).toBe('declined');
  });
  it('someone else may not, not even another adult, while a cook is set', () => {
    refuses(requested(), (x) => decideLateSignup(x, 'm1', 'kind', true, 'mama'), 'Nur wer kocht');
    refuses(requested(), (x) => decideLateSignup(x, 'm1', 'kind', true, 'kind'), 'Nur wer kocht');
  });
  it('without a cook any adult may, a child may not', () => {
    const d = sequence(planned(), [
      (x) => signUp(x, { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 0 }, 'kind', LATE),
    ]);
    succeeds(d, (x) => decideLateSignup(x, 'm1', 'kind', true, 'mama'));
    refuses(d, (x) => decideLateSignup(x, 'm1', 'kind', true, 'kind'), 'Nur wer kocht');
  });
  it('refuses when no request waits, or for unknown things', () => {
    const decided = succeeds(requested(), (x) => decideLateSignup(x, 'm1', 'kind', true, 'papa'));
    refuses(decided, (x) => decideLateSignup(x, 'm1', 'kind', true, 'papa'), 'keine Anfrage');
    refuses(planned(), (x) => decideLateSignup(x, 'm1', 'mama', true, 'mama'), 'keine Anfrage');
    refuses(requested(), (x) => decideLateSignup(x, 'zz', 'kind', true, 'papa'), 'Mahlzeit');
    refuses(requested(), (x) => decideLateSignup(x, 'm1', 'kind', true, 'zz'), 'handelnde');
  });
  it('a declined person who asks again makes a new request', () => {
    const d = sequence(requested(), [
      (x) => decideLateSignup(x, 'm1', 'kind', false, 'papa'),
      (x) => signUp(x, { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 0 }, 'kind', LATE),
    ]);
    expect(d.signups[0]!.late).toBe('requested');
  });
});

describe('integrity of meals and signups', () => {
  const problems = (mutate: (d: FamilyData) => void) => {
    const d = structuredClone(
      sequence(planned(), [
        (x) =>
          signUp(x, { mealId: 'm1', personId: 'mama', answer: 'yes', guests: 0 }, 'mama', EARLY),
      ]),
    );
    mutate(d);
    return checkIntegrity(d);
  };
  it('is clean after valid actions', () => expect(problems(() => {})).toEqual([]));
  it('finds bad meal fields', () => {
    expect(problems((d) => (d.meals[0]!.day = 'morgen'))).toEqual([
      expect.stringMatching(/Datum ist ungültig/),
    ]);
    expect(problems((d) => (d.meals[0]!.slot = 'brunch'))).toEqual([
      expect.stringMatching(/unbekannte Mahlzeit/),
    ]);
    expect(problems((d) => (d.meals[0]!.time = '7'))).toEqual([expect.stringMatching(/Uhrzeit/)]);
    expect(problems((d) => (d.meals[0]!.deadlineMinutesBefore = -5))).toEqual([
      expect.stringMatching(/Anmeldeschluss/),
    ]);
  });
  it('finds bad signup fields', () => {
    expect(problems((d) => (d.signups[0]!.guests = -1))).toEqual([expect.stringMatching(/Gäste/)]);
    expect(problems((d) => ((d.signups[0] as { answer: string }).answer = 'ja'))).toEqual([
      expect.stringMatching(/unbekannte Antwort/),
    ]);
    expect(problems((d) => ((d.signups[0] as { late?: string }).late = 'x'))).toEqual([
      expect.stringMatching(/späten Anfrage/),
    ]);
  });
});
