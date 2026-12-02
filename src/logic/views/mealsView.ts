// View models of the meal pages (Planung, Anmelden, Wer isst mit). Pure: "now" comes in. Deadline,
// suggestion and headcount rules are the ones in ../meals.ts; who may do what comes from permissions.
import { canDecideLate } from '../actions/meals.ts';
import { formatDay, formatMoment } from '../format.ts';
import { SLOT_LABELS } from '../labels.ts';
import {
  headcount,
  isClosed,
  mealDeadline,
  mealStart,
  suggestedAnswers,
  type Headcount,
} from '../meals.ts';
import type { FamilyData, Id, LateState, Meal, SignupAnswer } from '../model.ts';
import { can, canSignUpFor } from '../permissions.ts';
import { addDays, type Day, type Moment } from '../time.ts';

export interface Participant {
  personId: Id;
  name: string;
  /** The answer, or the suggestion from presence when the person has not answered. */
  state: SignupAnswer;
  /** False: nobody answered, `state` is only the suggestion. */
  explicit: boolean;
  guests: number;
  late: LateState | null;
}

export interface SignupSubject {
  personId: Id;
  name: string;
  /** Null until answered. */
  answer: SignupAnswer | null;
  suggestion: SignupAnswer;
  guests: number;
  late: LateState | null;
}

export interface MealRow {
  id: Id;
  day: Day;
  slot: string;
  slotLabel: string;
  /** 'HH:MM' */
  timeText: string;
  time: string | null;
  dish: string | null;
  cookId: Id | null;
  cookName: string | null;
  householdName: string;
  closed: boolean;
  /** 'Anmeldung bis 24.11.2026, 18:30' */
  deadlineText: string;
  headcount: Headcount;
  eating: Participant[];
  maybe: Participant[];
  notEating: Participant[];
  /** Late requests the cook has not decided yet. */
  pending: Participant[];
  canPlan: boolean;
  canDecide: boolean;
  /** The people this device's person may answer for (themselves first). */
  subjects: SignupSubject[];
}

function mealRow(data: FamilyData, meal: Meal, meId: Id | null, now: Moment): MealRow {
  const me = data.persons.find((p) => p.id === meId);
  const ids = data.persons.map((p) => p.id);
  const suggested = suggestedAnswers(meal, data.presence, ids);
  const signups = data.signups.filter((s) => s.mealId === meal.id);
  const participants: Participant[] = data.persons.map((p) => {
    const s = signups.find((x) => x.personId === p.id);
    return {
      personId: p.id,
      name: p.name,
      state: s ? s.answer : (suggested.get(p.id) ?? 'maybe'),
      explicit: s !== undefined,
      guests: s?.guests ?? 0,
      late: s?.late ?? null,
    };
  });
  const pending = participants.filter((p) => p.late === 'requested');
  const settled = participants.filter((p) => p.late !== 'requested');
  const subjects: SignupSubject[] = me
    ? data.persons
        .filter((p) => canSignUpFor(me, p, data.relations))
        .sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id))
        .map((p) => {
          const part = participants.find((x) => x.personId === p.id)!;
          return {
            personId: p.id,
            name: p.name,
            answer: part.explicit ? part.state : null,
            suggestion: suggested.get(p.id) ?? 'maybe',
            guests: part.guests,
            late: part.late,
          };
        })
    : [];
  return {
    id: meal.id,
    day: meal.day,
    slot: meal.slot,
    slotLabel: SLOT_LABELS[meal.slot] ?? meal.slot,
    timeText: mealStart(meal).slice(11, 16),
    time: meal.time ?? null,
    dish: meal.dish ?? null,
    cookId: meal.cookId ?? null,
    cookName: data.persons.find((p) => p.id === meal.cookId)?.name ?? null,
    householdName: data.households.find((h) => h.id === meal.householdId)?.name ?? '',
    closed: isClosed(meal, now),
    deadlineText: `Anmeldung bis ${formatMoment(mealDeadline(meal))}`,
    headcount: headcount(signups, suggested),
    eating: settled.filter((p) => p.state === 'yes' && p.late !== 'declined'),
    maybe: settled.filter((p) => p.state === 'maybe' && p.late !== 'declined'),
    notEating: settled.filter((p) => p.state === 'no' || p.late === 'declined'),
    pending,
    canPlan: me !== undefined && can(me, 'plan_meal'),
    canDecide: me !== undefined && canDecideLate(meal, me),
    subjects,
  };
}

const byStart = (a: Meal, b: Meal) => mealStart(a).localeCompare(mealStart(b));

export interface MealDay {
  day: Day;
  label: string;
  meals: MealRow[];
}

export interface MealsView {
  canPlan: boolean;
  days: MealDay[];
}

/** `count` days from `from`, with the household's meals per day (days without a meal included). */
export function mealsView(
  data: FamilyData,
  householdId: Id,
  meId: Id | null,
  from: Day,
  count: number,
  now: Moment,
): MealsView {
  const me = data.persons.find((p) => p.id === meId);
  const days: MealDay[] = [];
  for (let i = 0; i < count; i++) {
    const day = addDays(from, i);
    days.push({
      day,
      label: formatDay(day),
      meals: data.meals
        .filter((m) => m.householdId === householdId && m.day === day)
        .sort(byStart)
        .map((m) => mealRow(data, m, meId, now)),
    });
  }
  return { canPlan: me !== undefined && can(me, 'plan_meal'), days };
}
