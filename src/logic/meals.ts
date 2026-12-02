// Meal signup: suggestions from presence, deadline 24 h before, late requests and cancellations.
import type { Id, Meal, PresenceData, Signup, SignupAnswer } from './model.ts';
import { whereabouts } from './presence.ts';
import { addMinutes, momentToMinutes, type Moment } from './time.ts';

/** Default start time per slot (data). A meal may override it with its own `time`. */
export const SLOT_TIMES: Record<string, string> = {
  breakfast: '08:00',
  lunch: '12:30',
  dinner: '18:30',
};

export const DEFAULT_DEADLINE_MINUTES = 24 * 60;

export function mealStart(meal: Meal): Moment {
  const time = meal.time ?? SLOT_TIMES[meal.slot] ?? '12:00';
  return `${meal.day}T${time}`;
}

export function mealDeadline(meal: Meal): Moment {
  return addMinutes(mealStart(meal), -(meal.deadlineMinutesBefore ?? DEFAULT_DEADLINE_MINUTES));
}

export function isClosed(meal: Meal, now: Moment): boolean {
  return momentToMinutes(now) > momentToMinutes(mealDeadline(meal));
}

/** Presence says who probably eats: present = yes, elsewhere/away = no, unknown/conflict = maybe. */
export function suggestedAnswers(
  meal: Meal,
  presence: PresenceData,
  personIds: Id[],
): Map<Id, SignupAnswer> {
  const out = new Map<Id, SignupAnswer>();
  for (const id of personIds) {
    const w = whereabouts(presence, id, meal.day);
    if (w.status === 'known') out.set(id, w.householdId === meal.householdId ? 'yes' : 'no');
    else if (w.status === 'away') out.set(id, 'no');
    else out.set(id, 'maybe');
  }
  return out;
}

export interface SubmitResult {
  signup: Signup;
  /** The cook should be told (late request or late cancellation). */
  notifyCook: boolean;
}

/**
 * A signup always goes through. After the deadline, joining ("yes"/"maybe" for someone who was not
 * in) becomes a request the cook must approve; cancelling just informs the cook.
 */
export function submitSignup(
  meal: Meal,
  existing: Signup | undefined,
  personId: Id,
  answer: SignupAnswer,
  guests: number,
  now: Moment,
): SubmitResult {
  const wasIn = existing !== undefined && existing.answer !== 'no';
  const base: Signup = {
    mealId: meal.id,
    personId,
    answer,
    guests: Math.max(0, Math.floor(guests)),
  };

  if (!isClosed(meal, now)) return { signup: base, notifyCook: false };

  if (answer === 'no') {
    return { signup: base, notifyCook: wasIn };
  }
  if (wasIn && existing?.late !== 'declined') {
    // already in before the deadline, only details changed
    const keepLate = existing?.late;
    return {
      signup: keepLate ? { ...base, late: keepLate } : base,
      notifyCook: guests !== existing?.guests,
    };
  }
  return { signup: { ...base, late: 'requested' }, notifyCook: true };
}

export function decideLate(signup: Signup, approve: boolean): Signup {
  if (signup.late !== 'requested') return signup;
  return { ...signup, late: approve ? 'approved' : 'declined' };
}

export interface Headcount {
  persons: number;
  guests: number;
  total: number;
  pendingRequests: number;
}

/**
 * Final headcount: explicit answers count; people without an answer count by their suggestion.
 * Declined late requests and requested-but-undecided ones do not count.
 */
export function headcount(signups: Signup[], suggested: Map<Id, SignupAnswer>): Headcount {
  const byPerson = new Map(signups.map((s) => [s.personId, s]));
  let persons = 0;
  let guests = 0;
  let pending = 0;
  const ids = new Set([...suggested.keys(), ...byPerson.keys()]);
  for (const id of ids) {
    const s = byPerson.get(id);
    if (s) {
      if (s.late === 'requested') {
        pending++;
        continue;
      }
      if (s.late === 'declined') continue;
      if (s.answer === 'yes') {
        persons++;
        guests += s.guests;
      }
    } else if (suggested.get(id) === 'yes') {
      persons++;
    }
  }
  return { persons, guests, total: persons + guests, pendingRequests: pending };
}
