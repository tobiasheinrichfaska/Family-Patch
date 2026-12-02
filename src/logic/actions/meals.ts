// Meals: planning (anyone who may plan), signup (self, or an adult for the people they guard) and
// the cook's decision on late requests. Deadline and late rules live in ../meals.ts.
import { decideLate, SLOT_TIMES, submitSignup } from '../meals.ts';
import type { FamilyData, Id, Meal, Person, SignupAnswer } from '../model.ts';
import { can, canSignUpFor } from '../permissions.ts';
import type { Day, Moment } from '../time.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, compact, isId, isValidDay, isValidMoment, isValidTime } from './validate.ts';

export const MAX_GUESTS = 20;

export interface NewMeal {
  id: Id;
  householdId: Id;
  day: Day;
  /** A key of SLOT_TIMES. */
  slot: string;
  /** Overrides the slot's start time, HH:MM. */
  time?: string;
  dish?: string;
  cookId?: Id;
}

function planner(data: FamilyData, actorId: Id): Person | string {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return 'Die handelnde Person gibt es nicht.';
  if (!can(actor, 'plan_meal')) return `„${actor.name}“ darf keine Mahlzeiten planen.`;
  return actor;
}

export function addMeal(data: FamilyData, input: NewMeal, actorId: Id): Result<FamilyData> {
  const actor = planner(data, actorId);
  if (typeof actor === 'string') return fail(actor);
  if (!isId(input.id)) return fail('Die Mahlzeit braucht eine Kennung.');
  if (data.meals.some((m) => m.id === input.id)) return fail('Diese Kennung ist schon vergeben.');
  if (!data.households.some((h) => h.id === input.householdId)) {
    return fail('Diesen Haushalt gibt es nicht.');
  }
  if (!isValidDay(input.day)) return fail('Das Datum ist ungültig.');
  if (!(input.slot in SLOT_TIMES)) return fail('Unbekannte Mahlzeit.');
  if (input.time !== undefined && !isValidTime(input.time))
    return fail('Die Uhrzeit ist ungültig.');
  if (input.cookId !== undefined && !data.persons.some((p) => p.id === input.cookId)) {
    return fail('Die Person, die kocht, gibt es nicht.');
  }
  const twin = data.meals.find(
    (m) => m.householdId === input.householdId && m.day === input.day && m.slot === input.slot,
  );
  if (twin) return fail('Für diesen Tag und diese Mahlzeit gibt es in dem Haushalt schon eine.');
  const meal = compact<Meal>({
    id: input.id,
    householdId: input.householdId,
    day: input.day,
    slot: input.slot,
    time: input.time,
    dish: cleanText(input.dish) ?? undefined,
    cookId: input.cookId,
  });
  return ok({ ...data, meals: [...data.meals, meal] });
}

export interface MealPatch {
  /** null or empty removes it. */
  dish?: string | null;
  cookId?: Id | null;
  time?: string | null;
}

/** Day, slot and household stay: a different one is a new meal. */
export function updateMeal(
  data: FamilyData,
  id: Id,
  patch: MealPatch,
  actorId: Id,
): Result<FamilyData> {
  const actor = planner(data, actorId);
  if (typeof actor === 'string') return fail(actor);
  const meal = data.meals.find((m) => m.id === id);
  if (!meal) return fail('Diese Mahlzeit gibt es nicht.');
  const next: Meal = { ...meal };
  if (patch.dish !== undefined) {
    const dish = cleanText(patch.dish);
    if (dish) next.dish = dish;
    else delete next.dish;
  }
  if (patch.cookId !== undefined) {
    if (patch.cookId === null) delete next.cookId;
    else if (!data.persons.some((p) => p.id === patch.cookId)) {
      return fail('Die Person, die kocht, gibt es nicht.');
    } else next.cookId = patch.cookId;
  }
  if (patch.time !== undefined) {
    if (patch.time === null || patch.time === '') delete next.time;
    else if (!isValidTime(patch.time)) return fail('Die Uhrzeit ist ungültig.');
    else next.time = patch.time;
  }
  return ok({ ...data, meals: data.meals.map((m) => (m.id === id ? next : m)) });
}

/** The meal goes with all its signups. */
export function removeMeal(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  const actor = planner(data, actorId);
  if (typeof actor === 'string') return fail(actor);
  if (!data.meals.some((m) => m.id === id)) return fail('Diese Mahlzeit gibt es nicht.');
  return ok({
    ...data,
    meals: data.meals.filter((m) => m.id !== id),
    signups: data.signups.filter((s) => s.mealId !== id),
  });
}

export interface NewSignup {
  mealId: Id;
  personId: Id;
  answer: SignupAnswer;
  guests: number;
}

/**
 * Answers for a meal. Before the deadline it counts at once; after it, joining becomes a request
 * the cook decides and cancelling still goes through (see submitSignup).
 */
export function signUp(
  data: FamilyData,
  input: NewSignup,
  actorId: Id,
  now: Moment,
): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  const meal = data.meals.find((m) => m.id === input.mealId);
  if (!meal) return fail('Diese Mahlzeit gibt es nicht.');
  const subject = data.persons.find((p) => p.id === input.personId);
  if (!subject) return fail('Die Person gibt es nicht.');
  if (!canSignUpFor(actor, subject, data.relations)) {
    return fail(`„${actor.name}“ darf „${subject.name}“ nicht anmelden.`);
  }
  if (!['yes', 'no', 'maybe'].includes(input.answer)) return fail('Unbekannte Antwort.');
  if (!Number.isInteger(input.guests) || input.guests < 0 || input.guests > MAX_GUESTS) {
    return fail(`Die Zahl der Gäste muss zwischen 0 und ${MAX_GUESTS} liegen.`);
  }
  if (!isValidMoment(now)) return fail('Die Zeitangabe ist ungültig.');
  const existing = data.signups.find((s) => s.mealId === meal.id && s.personId === subject.id);
  const guests = input.answer === 'no' ? 0 : input.guests;
  const { signup } = submitSignup(meal, existing, subject.id, input.answer, guests, now);
  return ok({
    ...data,
    signups: existing
      ? data.signups.map((s) => (s === existing ? signup : s))
      : [...data.signups, signup],
  });
}

/** The cook decides a late request; without a cook any adult may. */
export function canDecideLate(meal: Meal, actor: Person): boolean {
  return meal.cookId !== undefined ? meal.cookId === actor.id : actor.role === 'adult';
}

export function decideLateSignup(
  data: FamilyData,
  mealId: Id,
  personId: Id,
  approve: boolean,
  actorId: Id,
): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  const meal = data.meals.find((m) => m.id === mealId);
  if (!meal) return fail('Diese Mahlzeit gibt es nicht.');
  if (!canDecideLate(meal, actor)) {
    return fail('Nur wer kocht, entscheidet über Anfragen nach dem Anmeldeschluss.');
  }
  const signup = data.signups.find((s) => s.mealId === mealId && s.personId === personId);
  if (!signup || signup.late !== 'requested') return fail('Hier wartet keine Anfrage.');
  const decided = decideLate(signup, approve);
  return ok({ ...data, signups: data.signups.map((s) => (s === signup ? decided : s)) });
}
