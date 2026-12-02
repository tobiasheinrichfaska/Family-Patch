// Where is a person on a given day? Exception > rule (most specific first) > primary household.
import type { Id, Membership, PresenceData, PresenceException, PresenceRule } from './model.ts';
import { dayToNumber, inRange, isoWeekday, type Day } from './time.ts';

export type Whereabouts =
  | {
      status: 'known';
      householdId: Id;
      source: 'exception' | 'rule' | 'primary';
      /** True when an exception puts the person somewhere other than the plan does. */
      deviatesFromPlan: boolean;
    }
  | { status: 'away'; source: 'exception' }
  | { status: 'conflict'; householdIds: Id[] }
  | { status: 'unknown' };

/** Higher wins. Data, not branching: a new rule type adds one line here and one in MATCHERS. */
export const SPECIFICITY: Record<PresenceRule['type'], number> = {
  weekdays: 1,
  cycle: 2,
  holidays: 3,
};

const MATCHERS: {
  [T in PresenceRule['type']]: (rule: Extract<PresenceRule, { type: T }>, day: Day) => boolean;
} = {
  weekdays: (rule, day) => rule.days.includes(isoWeekday(day)),
  cycle: (rule, day) => {
    const sinceAnchor = dayToNumber(day) - dayToNumber(rule.anchor);
    if (sinceAnchor < 0 || rule.lengthWeeks < 1) return false;
    const week = Math.floor(sinceAnchor / 7) % rule.lengthWeeks;
    return rule.presentWeeks.includes(week);
  },
  holidays: (rule, day) => rule.ranges.some((r) => inRange(day, r.from, r.to)),
};

export function ruleMatches(rule: PresenceRule, day: Day): boolean {
  const matcher = MATCHERS[rule.type] as (r: PresenceRule, d: Day) => boolean;
  return matcher(rule, day);
}

function activeMemberships(data: PresenceData, personId: Id, day: Day): Membership[] {
  return data.memberships.filter(
    (m) => m.personId === personId && inRange(day, m.validFrom, m.validTo),
  );
}

type PlanResult =
  | { status: 'known'; householdId: Id; source: 'rule' | 'primary' }
  | { status: 'conflict'; householdIds: Id[] }
  | { status: 'unknown' };

function plan(data: PresenceData, personId: Id, day: Day): PlanResult {
  const active = activeMemberships(data, personId, day);

  let best = 0;
  let households = new Set<Id>();
  for (const m of active) {
    if (m.kind !== 'regular' || !m.rule || !ruleMatches(m.rule, day)) continue;
    const level = SPECIFICITY[m.rule.type];
    if (level > best) {
      best = level;
      households = new Set([m.householdId]);
    } else if (level === best) {
      households.add(m.householdId);
    }
  }
  if (households.size === 1)
    return { status: 'known', householdId: [...households][0]!, source: 'rule' };
  if (households.size > 1) return { status: 'conflict', householdIds: [...households].sort() };

  const primary = new Set(active.filter((m) => m.kind === 'primary').map((m) => m.householdId));
  if (primary.size === 1)
    return { status: 'known', householdId: [...primary][0]!, source: 'primary' };
  if (primary.size > 1) return { status: 'conflict', householdIds: [...primary].sort() };
  return { status: 'unknown' };
}

/** The live (non-revoked) exception that decides where the person is on that day: the latest one. */
export function decidingException(
  data: PresenceData,
  personId: Id,
  day: Day,
): PresenceException | undefined {
  return data.exceptions
    .filter((e) => e.personId === personId && !e.revoked && inRange(day, e.from, e.to))
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}

export function whereabouts(data: PresenceData, personId: Id, day: Day): Whereabouts {
  const exception = decidingException(data, personId, day);

  const planned = plan(data, personId, day);

  if (exception) {
    if (exception.householdId === null) return { status: 'away', source: 'exception' };
    return {
      status: 'known',
      householdId: exception.householdId,
      source: 'exception',
      deviatesFromPlan: !(
        planned.status === 'known' && planned.householdId === exception.householdId
      ),
    };
  }
  if (planned.status === 'known') {
    return { ...planned, deviatesFromPlan: false };
  }
  return planned;
}

/** Everyone who is in the household on that day. Conflicts and unknowns are reported separately. */
export function presentIn(
  data: PresenceData,
  householdId: Id,
  personIds: Id[],
  day: Day,
): { present: Id[]; conflicts: Id[] } {
  const present: Id[] = [];
  const conflicts: Id[] = [];
  for (const id of personIds) {
    const w = whereabouts(data, id, day);
    if (w.status === 'known' && w.householdId === householdId) present.push(id);
    else if (w.status === 'conflict' && w.householdIds.includes(householdId)) conflicts.push(id);
  }
  return { present, conflicts };
}
