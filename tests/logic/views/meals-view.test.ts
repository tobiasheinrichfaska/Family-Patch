import { describe, expect, it } from 'vitest';
import { mealsView } from '../../../src/logic/views/mealsView.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { person } from '../fixtures.ts';
import { family } from '../actions/helpers.ts';

const NOW = '2026-11-25T12:00';

function world(): FamilyData {
  const d = family();
  return {
    ...d,
    persons: [...d.persons, person('gast', 'guest')],
    presence: {
      memberships: [
        { id: 'a', personId: 'mama', householdId: 'h1', kind: 'primary' },
        { id: 'b', personId: 'papa', householdId: 'h2', kind: 'primary' },
        { id: 'c', personId: 'kind', householdId: 'h1', kind: 'primary' },
      ],
      exceptions: [],
    },
    meals: [
      {
        id: 'm1',
        householdId: 'h1',
        day: '2026-11-26',
        slot: 'dinner',
        dish: 'Nudeln',
        cookId: 'mama',
      },
      { id: 'm0', householdId: 'h1', day: '2026-11-26', slot: 'lunch' },
      { id: 'm2', householdId: 'h2', day: '2026-11-26', slot: 'dinner' },
    ],
    signups: [],
  };
}
const row = (d: FamilyData, meId: string | null, now = NOW) =>
  mealsView(d, 'h1', meId, '2026-11-26', 1, now).days[0]!.meals;

describe('mealsView', () => {
  it('lists days from the start including empty ones, meals ordered by time, one household only', () => {
    const v = mealsView(world(), 'h1', 'mama', '2026-11-25', 3, NOW);
    expect(v.days.map((d) => [d.label, d.meals.map((m) => m.id)])).toEqual([
      ['Mi., 25.11.2026', []],
      ['Do., 26.11.2026', ['m0', 'm1']],
      ['Fr., 27.11.2026', []],
    ]);
  });
  it('texts: slot, time, dish, cook, deadline', () => {
    const [lunch, dinner] = row(world(), 'mama');
    expect(lunch).toMatchObject({
      slotLabel: 'Mittagessen',
      timeText: '12:30',
      dish: null,
      cookName: null,
    });
    expect(dinner).toMatchObject({
      slotLabel: 'Abendessen',
      timeText: '18:30',
      dish: 'Nudeln',
      cookName: 'mama',
      householdName: 'Bei Mama',
      deadlineText: 'Anmeldung bis 25.11.2026, 18:30',
      closed: false,
    });
    expect(row(world(), 'mama', '2026-11-25T18:31')[1]!.closed).toBe(true);
  });
  it('without answers the suggestions from presence decide who eats', () => {
    const dinner = row(world(), 'mama')[1]!;
    expect(dinner.eating.map((p) => [p.name, p.explicit])).toEqual([
      ['mama', false],
      ['kind', false],
    ]);
    expect(dinner.notEating.map((p) => p.name)).toEqual(['papa']);
    expect(dinner.maybe.map((p) => p.name)).toEqual(['gast']); // unknown whereabouts
    expect(dinner.headcount).toMatchObject({ persons: 2, guests: 0, total: 2, pendingRequests: 0 });
  });
  it('an answer overrides the suggestion and brings guests', () => {
    const d = world();
    d.signups = [
      { mealId: 'm1', personId: 'papa', answer: 'yes', guests: 2 },
      { mealId: 'm1', personId: 'kind', answer: 'no', guests: 0 },
    ];
    const dinner = row(d, 'mama')[1]!;
    expect(dinner.eating.map((p) => p.name)).toEqual(['mama', 'papa']);
    expect(dinner.notEating.map((p) => p.name)).toEqual(['kind']);
    expect(dinner.headcount).toMatchObject({ persons: 2, guests: 2, total: 4 });
  });
  it('requested and declined late signups are not counted; requested ones are pending', () => {
    const d = world();
    d.signups = [
      { mealId: 'm1', personId: 'papa', answer: 'yes', guests: 0, late: 'requested' },
      { mealId: 'm1', personId: 'gast', answer: 'yes', guests: 0, late: 'declined' },
    ];
    const dinner = row(d, 'mama')[1]!;
    expect(dinner.pending.map((p) => p.name)).toEqual(['papa']);
    expect(dinner.notEating.map((p) => p.name)).toContain('gast');
    expect(dinner.eating.map((p) => p.name)).toEqual(['mama', 'kind']);
    expect(dinner.headcount).toMatchObject({ persons: 2, pendingRequests: 1 });
  });
  it('subjects: me first, then who I guard; others none', () => {
    const d = world();
    expect(row(d, 'mama')[1]!.subjects.map((s) => s.name)).toEqual(['mama', 'kind']);
    expect(row(d, 'kind')[1]!.subjects.map((s) => s.name)).toEqual(['kind']);
    expect(row(d, 'gast')[1]!.subjects.map((s) => s.name)).toEqual(['gast']);
    expect(row(d, null)[1]!.subjects).toEqual([]);
  });
  it('a subject shows the explicit answer, else null with the suggestion', () => {
    const d = world();
    d.signups = [{ mealId: 'm1', personId: 'kind', answer: 'maybe', guests: 1, late: 'approved' }];
    const [me, kid] = row(d, 'mama')[1]!.subjects;
    expect(me).toMatchObject({ answer: null, suggestion: 'yes', guests: 0, late: null });
    expect(kid).toMatchObject({ answer: 'maybe', guests: 1, late: 'approved' });
  });
  it('rights: planning for adults and children, deciding for the cook only (or any adult without cook)', () => {
    const d = world();
    const dinner = (id: string) => row(d, id)[1]!;
    expect(dinner('mama')).toMatchObject({ canPlan: true, canDecide: true });
    expect(dinner('papa')).toMatchObject({ canPlan: true, canDecide: false });
    expect(dinner('kind')).toMatchObject({ canPlan: true, canDecide: false });
    expect(dinner('gast')).toMatchObject({ canPlan: false, canDecide: false });
    const lunch = (id: string) => row(d, id)[0]!;
    expect(lunch('papa').canDecide).toBe(true); // no cook: any adult
    expect(lunch('kind').canDecide).toBe(false);
    expect(mealsView(d, 'h1', null, '2026-11-26', 1, NOW).canPlan).toBe(false);
  });
});
