// The clock, kept out of the logic: local date and naive local moment of "now".
import type { Day, Moment } from '../logic/time.ts';

const two = (n: number) => String(n).padStart(2, '0');

/** Local calendar day, YYYY-MM-DD (not UTC). */
export function todayLocal(now: Date = new Date()): Day {
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/** Local moment, YYYY-MM-DDTHH:MM. */
export function nowMoment(now: Date = new Date()): Moment {
  return `${todayLocal(now)}T${two(now.getHours())}:${two(now.getMinutes())}`;
}
