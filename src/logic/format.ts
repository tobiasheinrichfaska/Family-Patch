// German date text. Pure: days are 'YYYY-MM-DD', the weekday comes from time.ts.
import { dayOf, isoWeekday, type Day, type Moment } from './time.ts';

/** Index = ISO weekday - 1. Data, shared with the rule texts. */
export const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'] as const;

/** 2026-11-23 -> '23.11.2026' */
export function formatDate(day: Day): string {
  const [y, m, d] = day.split('-');
  return `${d}.${m}.${y}`;
}

/** 2026-11-23 -> '23.11.' */
export function formatDateShort(day: Day): string {
  const [, m, d] = day.split('-');
  return `${d}.${m}.`;
}

/** 2026-11-23 -> 'Mo., 23.11.2026' */
export function formatDay(day: Day): string {
  return `${WEEKDAY_SHORT[isoWeekday(day) - 1]}., ${formatDate(day)}`;
}

/** One day or 'from – to' (same day collapses). */
export function formatRange(from: Day, to: Day): string {
  return from === to ? formatDate(from) : `${formatDate(from)} – ${formatDate(to)}`;
}

/** Validity of a membership/relation with optional bounds; no bounds means 'unbefristet'. */
export function formatValidity(from: Day | undefined, to: Day | undefined): string {
  if (from !== undefined && to !== undefined) return `${formatDate(from)} – ${formatDate(to)}`;
  if (from !== undefined) return `ab ${formatDate(from)}`;
  if (to !== undefined) return `bis ${formatDate(to)}`;
  return 'unbefristet';
}

/** 2026-11-23T08:30 -> '23.11.2026, 08:30' */
export function formatMoment(moment: Moment): string {
  return `${formatDate(dayOf(moment))}, ${moment.slice(11, 16)}`;
}

/** A window on one day reads '23.11.2026, 08:00–10:00', across days both ends in full. */
export function formatWindow(from: Moment, to: Moment): string {
  return dayOf(from) === dayOf(to)
    ? `${formatMoment(from)}–${to.slice(11, 16)}`
    : `${formatMoment(from)} – ${formatMoment(to)}`;
}
