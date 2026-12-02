// Pure date/time helpers. Days are 'YYYY-MM-DD', moments are naive local 'YYYY-MM-DDTHH:MM'.
// The logic never reads a clock and never knows time zones; the UI passes "now" in.

export type Day = string;
export type Moment = string;

const DAY_MS = 86_400_000;

export function dayToNumber(day: Day): number {
  const [y, m, d] = day.split('-').map(Number);
  return Math.round(Date.UTC(y!, m! - 1, d!) / DAY_MS);
}

export function numberToDay(n: number): Day {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

export function addDays(day: Day, n: number): Day {
  return numberToDay(dayToNumber(day) + n);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(day: Day): number {
  const n = dayToNumber(day);
  return ((((n + 3) % 7) + 7) % 7) + 1; // 1970-01-01 was a Thursday (4)
}

export function momentToMinutes(m: Moment): number {
  const [datePart, timePart = '00:00'] = m.split('T');
  const [hh, mm] = timePart.split(':').map(Number);
  return dayToNumber(datePart!) * 1440 + hh! * 60 + mm!;
}

export function minutesToMoment(min: number): Moment {
  const day = Math.floor(min / 1440);
  const rest = min - day * 1440;
  const hh = String(Math.floor(rest / 60)).padStart(2, '0');
  const mm = String(rest % 60).padStart(2, '0');
  return `${numberToDay(day)}T${hh}:${mm}`;
}

export function addMinutes(m: Moment, minutes: number): Moment {
  return minutesToMoment(momentToMinutes(m) + minutes);
}

export function dayOf(m: Moment): Day {
  return m.slice(0, 10);
}

export function inRange(day: Day, from: Day | undefined, to: Day | undefined): boolean {
  return (from === undefined || day >= from) && (to === undefined || day <= to);
}
