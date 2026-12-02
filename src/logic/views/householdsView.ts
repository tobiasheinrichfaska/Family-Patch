// View model for the households page. No React.
import { removeHousehold } from '../actions/households.ts';
import { formatValidity } from '../format.ts';
import type { FamilyData, Id, MembershipKind } from '../model.ts';
import { presentIn } from '../presence.ts';
import { inRange, type Day } from '../time.ts';
import { describeRule } from './describeRule.ts';

export interface MemberRow {
  membershipId: Id;
  personId: Id;
  name: string;
  kind: MembershipKind;
  /** Regular memberships only: 'Mo, Di, Mi' etc. */
  ruleText: string | null;
  validityText: string;
  /** The membership's validity covers the day. */
  activeOnDay: boolean;
}

export interface HouseholdRow {
  id: Id;
  name: string;
  members: Record<MembershipKind, MemberRow[]>;
  /** Names of those who are in the household on the day. */
  presentNames: string[];
  /** Names of those whose rules put them here AND elsewhere on the day (never resolved silently). */
  conflictNames: string[];
  canRemove: boolean;
  removeReason: string | null;
}

export const MEMBER_KINDS: MembershipKind[] = ['primary', 'regular', 'occasional'];

export function householdsView(data: FamilyData, day: Day): HouseholdRow[] {
  const nameOf = (id: Id) => data.persons.find((p) => p.id === id)?.name ?? id;
  const personIds = data.persons.map((p) => p.id);
  return data.households.map((h) => {
    const members: Record<MembershipKind, MemberRow[]> = {
      primary: [],
      regular: [],
      occasional: [],
    };
    for (const m of data.presence.memberships.filter((x) => x.householdId === h.id)) {
      members[m.kind].push({
        membershipId: m.id,
        personId: m.personId,
        name: nameOf(m.personId),
        kind: m.kind,
        ruleText: m.kind === 'regular' && m.rule ? describeRule(m.rule) : null,
        validityText: formatValidity(m.validFrom, m.validTo),
        activeOnDay: inRange(day, m.validFrom, m.validTo),
      });
    }
    const { present, conflicts } = presentIn(data.presence, h.id, personIds, day);
    const removal = removeHousehold(data, h.id);
    return {
      id: h.id,
      name: h.name,
      members,
      presentNames: present.map(nameOf),
      conflictNames: conflicts.map(nameOf),
      canRemove: removal.ok,
      removeReason: removal.ok ? null : removal.error,
    };
  });
}
