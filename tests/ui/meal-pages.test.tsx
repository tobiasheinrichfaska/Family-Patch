// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FamilyData, Meal, Signup } from '../../src/logic/model.ts';
import { resetHouseholdChoice } from '../../src/ui/householdChoice.ts';
import { MealPlanPage } from '../../src/ui/pages/MealPlanPage.tsx';
import { MealSignupPage } from '../../src/ui/pages/MealSignupPage.tsx';
import { WhoEatsPage } from '../../src/ui/pages/WhoEatsPage.tsx';
import { person } from '../logic/fixtures.ts';
import { mountPage, setValue, world } from './harness.tsx';

beforeEach(resetHouseholdChoice);
afterEach(cleanup);

// TODAY is Wednesday 2026-11-25, now 12:00. Thursday's dinner starts 18:30, deadline Wed 18:30.
const DINNER: Meal = {
  id: 'm1',
  householdId: 'h1',
  day: '2026-11-26',
  slot: 'dinner',
  dish: 'Nudeln',
  cookId: 'papa',
};

const withMeals = (meals: Meal[], signups: Signup[] = []): FamilyData => ({
  ...world(true),
  meals,
  signups,
});

describe('MealPlanPage', () => {
  it('shows the week, the meal with cook, deadline and expected headcount', () => {
    mountPage(<MealPlanPage />, { data: withMeals([DINNER]) });
    const day = within(screen.getByRole('region', { name: 'Do., 26.11.2026' }));
    expect(day.getByText('Nudeln')).toBeTruthy();
    expect(day.getByText('Abendessen 18:30 · kocht: Papa')).toBeTruthy();
    expect(day.getByText('Anmeldung bis 25.11.2026, 18:30')).toBeTruthy();
    // Mama and Kim live at h1 (suggested yes), Papa at h2
    expect(day.getByText('Voraussichtlich 2 Personen')).toBeTruthy();
    expect(screen.getByText('25.11.2026 – 01.12.2026')).toBeTruthy();
  });

  it('plans a meal with dish, cook and a different time', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MealPlanPage />, { data: withMeals([]) });
    await user.click(screen.getByRole('button', { name: 'Essen am Do., 26.11.2026 planen' }));
    const form = within(screen.getByRole('form', { name: 'Neue Mahlzeit' }));
    await user.selectOptions(form.getByLabelText('Mahlzeit'), 'Mittagessen');
    await user.type(form.getByLabelText('Gericht (optional)'), 'Suppe');
    await user.selectOptions(form.getByLabelText('Wer kocht?'), 'Mama');
    setValue(form.getByLabelText('Andere Uhrzeit (optional)'), '13:15');
    await user.click(form.getByRole('button', { name: 'Speichern' }));
    expect(saved().meals).toMatchObject([
      {
        householdId: 'h1',
        day: '2026-11-26',
        slot: 'lunch',
        dish: 'Suppe',
        cookId: 'mama',
        time: '13:15',
      },
    ]);
    const day = within(screen.getByRole('region', { name: 'Do., 26.11.2026' }));
    expect(day.getByText('Mittagessen 13:15 · kocht: Mama')).toBeTruthy();
    expect(screen.queryByRole('form', { name: 'Neue Mahlzeit' })).toBeNull();
  });

  it('the slot list offers only what is still free that day; a full day has no button', () => {
    const full: Meal[] = ['breakfast', 'lunch', 'dinner'].map((slot, i) => ({
      id: `f${i}`,
      householdId: 'h1',
      day: '2026-11-26',
      slot,
    }));
    mountPage(<MealPlanPage />, { data: withMeals(full) });
    expect(screen.queryByRole('button', { name: 'Essen am Do., 26.11.2026 planen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Essen am Fr., 27.11.2026 planen' })).toBeTruthy();
  });

  it('edits dish and cook; an emptied dish disappears', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MealPlanPage />, { data: withMeals([DINNER]) });
    await user.click(screen.getByRole('button', { name: 'Abendessen 26.11. bearbeiten' }));
    const form = within(screen.getByRole('form', { name: 'Abendessen bearbeiten' }));
    expect((form.getByLabelText('Gericht (optional)') as HTMLInputElement).value).toBe('Nudeln');
    expect((form.getByLabelText('Wer kocht?') as HTMLSelectElement).value).toBe('papa');
    await user.clear(form.getByLabelText('Gericht (optional)'));
    await user.selectOptions(form.getByLabelText('Wer kocht?'), '— noch offen —');
    await user.click(form.getByRole('button', { name: 'Speichern' }));
    expect(saved().meals[0]).toEqual({
      id: 'm1',
      householdId: 'h1',
      day: '2026-11-26',
      slot: 'dinner',
    });
    expect(screen.getByText('Noch kein Gericht')).toBeTruthy();
    expect(screen.getByText('Abendessen 18:30 · noch kein Koch')).toBeTruthy();
  });

  it('deleting asks first and takes the signups along', async () => {
    const user = userEvent.setup();
    const signups: Signup[] = [{ mealId: 'm1', personId: 'mama', answer: 'yes', guests: 0 }];
    const { saved } = mountPage(<MealPlanPage />, { data: withMeals([DINNER], signups) });
    await user.click(screen.getByRole('button', { name: 'Abendessen 26.11. löschen' }));
    expect(saved().meals).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Mahlzeit löschen' }));
    expect(saved().meals).toEqual([]);
    expect(saved().signups).toEqual([]);
  });

  it('moves by weeks and back to today', async () => {
    const user = userEvent.setup();
    mountPage(<MealPlanPage />, { data: withMeals([]) });
    const today = screen.getByRole('button', { name: 'Ab heute' }) as HTMLButtonElement;
    expect(today.disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Nächste Woche' }));
    expect(screen.getByText('02.12.2026 – 08.12.2026')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    await user.click(screen.getByRole('button', { name: 'Vorherige Woche' }));
    expect(screen.getByText('18.11.2026 – 24.11.2026')).toBeTruthy();
    await user.click(today);
    expect(screen.getByText('25.11.2026 – 01.12.2026')).toBeTruthy();
  });

  it('a guest sees the plan without buttons to change it', () => {
    const d = withMeals([DINNER]);
    const data = { ...d, persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }] };
    mountPage(<MealPlanPage />, { data, meId: 'gast' });
    expect(screen.getByText('Nudeln')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /planen|bearbeiten|löschen/ })).toBeNull();
  });
});

describe('MealSignupPage', () => {
  const kid = () => within(screen.getByRole('group', { name: 'Kind · Abendessen 26.11.' }));
  const me = () => within(screen.getByRole('group', { name: 'Mama · Abendessen 26.11.' }));

  it('lists only days with a meal and shows the suggestion from the plan', () => {
    mountPage(<MealSignupPage />, { data: withMeals([DINNER]) });
    expect(screen.getByRole('region', { name: 'Do., 26.11.2026' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Fr., 27.11.2026' })).toBeNull();
    expect(me().getByText('Noch keine Antwort. Vorschlag laut Plan: Ja.')).toBeTruthy();
  });

  it('answers for oneself and for the child: saved, shown as the answer', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MealSignupPage />, { data: withMeals([DINNER]) });
    await user.click(me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Nein' }));
    await user.click(kid().getByRole('button', { name: 'Kind · Abendessen 26.11. · Ja' }));
    expect(saved().signups).toEqual([
      { mealId: 'm1', personId: 'mama', answer: 'no', guests: 0 },
      { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 0 },
    ]);
    expect(me().getByText('Antwort: Nein')).toBeTruthy();
    expect(
      (
        me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Nein' }) as HTMLButtonElement
      ).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('takes guests along with a yes', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MealSignupPage />, { data: withMeals([DINNER]) });
    await user.clear(me().getByLabelText('Gäste von Mama'));
    await user.type(me().getByLabelText('Gäste von Mama'), '2');
    await user.click(me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Ja' }));
    expect(saved().signups[0]).toMatchObject({ answer: 'yes', guests: 2 });
    expect(me().getByText('Antwort: Ja, 2 Gäste')).toBeTruthy();
  });

  it('refuses a silly number of guests in place and saves nothing', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<MealSignupPage />, { data: withMeals([DINNER]) });
    await user.clear(me().getByLabelText('Gäste von Mama'));
    await user.type(me().getByLabelText('Gäste von Mama'), '99');
    await user.click(me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Ja' }));
    expect(me().getByRole('alert').textContent).toMatch(/zwischen 0 und 20/);
    expect(saveData).not.toHaveBeenCalled();
  });

  it('after the deadline a yes is a request, and the page says so', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MealSignupPage />, {
      data: withMeals([DINNER]),
      now: '2026-11-25T19:00',
    });
    expect(screen.getByText(/Eine Zusage ist jetzt eine Anfrage an den Koch/)).toBeTruthy();
    await user.click(me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Ja' }));
    expect(saved().signups[0]).toMatchObject({ answer: 'yes', late: 'requested' });
    expect(me().getByText('Angefragt: wer kocht, entscheidet noch.')).toBeTruthy();
  });

  it('after the deadline a no still goes through, without a request', async () => {
    const user = userEvent.setup();
    const signups: Signup[] = [{ mealId: 'm1', personId: 'mama', answer: 'yes', guests: 0 }];
    const { saved } = mountPage(<MealSignupPage />, {
      data: withMeals([DINNER], signups),
      now: '2026-11-25T19:00',
    });
    await user.click(me().getByRole('button', { name: 'Mama · Abendessen 26.11. · Nein' }));
    expect(saved().signups[0]).toMatchObject({ answer: 'no' });
    expect('late' in saved().signups[0]!).toBe(false);
  });

  it('a child answers only for themselves', () => {
    mountPage(<MealSignupPage />, { data: withMeals([DINNER]), meId: 'kind' });
    expect(kid().getByRole('button', { name: 'Kind · Abendessen 26.11. · Ja' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Mama · Abendessen 26.11.' })).toBeNull();
  });

  it('says so when nothing is planned', () => {
    mountPage(<MealSignupPage />, { data: withMeals([]) });
    expect(screen.getByText(/nichts geplant/)).toBeTruthy();
  });

  it('makes no promise about notifying the cook', () => {
    mountPage(<MealSignupPage />, { data: withMeals([DINNER]), now: '2026-11-25T19:00' });
    expect(document.body.textContent).not.toMatch(/Push|benachrichtig|informiert/i);
  });
});

describe('WhoEatsPage', () => {
  it('shows who eats, maybe and not, with the headcount, for the chosen day', async () => {
    const user = userEvent.setup();
    const signups: Signup[] = [{ mealId: 'm1', personId: 'papa', answer: 'yes', guests: 2 }];
    mountPage(<WhoEatsPage />, { data: withMeals([DINNER], signups) });
    expect(screen.getByText('An diesem Tag ist kein Essen geplant.')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }));
    expect(screen.getByText('Do., 26.11.2026')).toBeTruthy();
    expect(screen.getByText(/Mama \(Vorschlag\)/)).toBeTruthy();
    expect(screen.getByText(/Papa \(\+2 Gäste\)/)).toBeTruthy();
    expect(screen.getByText('Voraussichtlich 3 Personen und 2 Gäste')).toBeTruthy();
  });

  it('the cook decides a late request; the count follows', async () => {
    const user = userEvent.setup();
    const signups: Signup[] = [
      { mealId: 'm1', personId: 'kind', answer: 'no', guests: 0 },
      { mealId: 'm1', personId: 'mama', answer: 'yes', guests: 1, late: 'requested' },
    ];
    const { saved } = mountPage(<WhoEatsPage />, {
      data: withMeals([DINNER], signups),
      meId: 'papa',
      today: '2026-11-26',
    });
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Mama');
    expect(screen.getByText(/Mama fragt nach dem Anmeldeschluss an \(\+1 Gast\)/)).toBeTruthy();
    expect(screen.getByText(/1 Anfrage wartet/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Anfrage von Mama annehmen' }));
    expect(saved().signups.find((s) => s.personId === 'mama')!.late).toBe('approved');
    expect(screen.queryByRole('group', { name: 'Anfrage von Mama' })).toBeNull();
    expect(screen.getByText('Voraussichtlich 1 Person und 1 Gast')).toBeTruthy();
  });

  it('declining takes the person out of the count and under "Isst nicht mit"', async () => {
    const user = userEvent.setup();
    const signups: Signup[] = [
      { mealId: 'm1', personId: 'mama', answer: 'yes', guests: 0, late: 'requested' },
    ];
    const { saved } = mountPage(<WhoEatsPage />, {
      data: withMeals([DINNER], signups),
      meId: 'papa',
      today: '2026-11-26',
    });
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Mama');
    await user.click(screen.getByRole('button', { name: 'Anfrage von Mama ablehnen' }));
    expect(saved().signups[0]!.late).toBe('declined');
    expect(screen.getByText(/Isst nicht mit:/).closest('p')!.textContent).toMatch(/Mama/);
  });

  it('someone who is not the cook cannot decide and sees who does', () => {
    const signups: Signup[] = [
      { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 0, late: 'requested' },
    ];
    mountPage(<WhoEatsPage />, {
      data: withMeals([DINNER], signups),
      meId: 'mama',
      today: '2026-11-26',
    });
    expect(screen.queryByRole('button', { name: /Anfrage von Kind/ })).toBeNull();
    expect(screen.getByText('Papa entscheidet.')).toBeTruthy();
  });
});
