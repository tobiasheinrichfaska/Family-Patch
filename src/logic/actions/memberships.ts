// Household memberships: one primary household at a time, regular (rule-based) and occasional.
import type { FamilyData, Id, Membership, PresenceRule } from '../model.ts';
import { addDays, type Day } from '../time.ts';
import { findPrimaryOverlap } from '../integrity.ts';
import { fail, ok, type Result } from './result.ts';
import { compact, isId, isValidDay, rangeError, validateRule } from './validate.ts';

function checkSubject(data: FamilyData, personId: Id, householdId: Id): string | null {
  if (!data.persons.some((p) => p.id === personId))
    return `Die Person „${personId}“ gibt es nicht.`;
  if (!data.households.some((h) => h.id === householdId)) {
    return `Den Haushalt „${householdId}“ gibt es nicht.`;
  }
  return null;
}

const withMemberships = (data: FamilyData, memberships: Membership[]): FamilyData => ({
  ...data,
  presence: { ...data.presence, memberships },
});

export interface SetPrimaryInput {
  id: Id;
  personId: Id;
  householdId: Id;
  /** First day of the new primary household; the previous one ends the day before. */
  from?: Day;
}

/**
 * Makes the household the person's primary one. With `from` the previous primary membership ends
 * the day before; without `from` all earlier primary memberships of the person are replaced.
 */
export function setPrimaryHousehold(data: FamilyData, input: SetPrimaryInput): Result<FamilyData> {
  if (!isId(input.id)) return fail('Die Zugehörigkeit braucht eine Kennung.');
  if (data.presence.memberships.some((m) => m.id === input.id)) {
    return fail('Diese Kennung ist schon vergeben.');
  }
  const subject = checkSubject(data, input.personId, input.householdId);
  if (subject) return fail(subject);
  if (input.from !== undefined && !isValidDay(input.from)) return fail('Das Datum ist ungültig.');

  const own = data.presence.memberships.filter(
    (m) => m.kind === 'primary' && m.personId === input.personId,
  );
  let kept = data.presence.memberships;
  if (input.from === undefined) {
    kept = kept.filter((m) => !own.includes(m));
  } else {
    const from = input.from;
    const later = own.find((m) => m.validFrom !== undefined && m.validFrom >= from);
    if (later) return fail(`Es gibt schon eine spätere Hauptwohnung ab ${later.validFrom}.`);
    const dayBefore = addDays(from, -1);
    kept = kept.map((m) =>
      own.includes(m) && (m.validTo === undefined || m.validTo >= from)
        ? { ...m, validTo: dayBefore }
        : m,
    );
  }
  const created = compact<Membership>({
    id: input.id,
    personId: input.personId,
    householdId: input.householdId,
    kind: 'primary' as const,
    validFrom: input.from,
  });
  return ok(withMemberships(data, [...kept, created]));
}

export interface NewRegularMembership {
  id: Id;
  personId: Id;
  householdId: Id;
  rule: PresenceRule;
  validFrom?: Day;
  validTo?: Day;
}

export function addRegularMembership(
  data: FamilyData,
  input: NewRegularMembership,
): Result<FamilyData> {
  if (!isId(input.id)) return fail('Die Zugehörigkeit braucht eine Kennung.');
  if (data.presence.memberships.some((m) => m.id === input.id)) {
    return fail('Diese Kennung ist schon vergeben.');
  }
  const subject = checkSubject(data, input.personId, input.householdId);
  if (subject) return fail(subject);
  const range = rangeError(input.validFrom, input.validTo, 'Zugehörigkeit');
  if (range) return fail(range);
  const problem = validateRule(input.rule);
  if (problem) return fail(problem);
  const created = compact<Membership>({
    id: input.id,
    personId: input.personId,
    householdId: input.householdId,
    kind: 'regular' as const,
    rule: input.rule,
    validFrom: input.validFrom,
    validTo: input.validTo,
  });
  return ok(withMemberships(data, [...data.presence.memberships, created]));
}

export type NewOccasionalMembership = Omit<NewRegularMembership, 'rule'>;

/** "Sometimes there": no rule, only the exceptions put the person in this household. */
export function addOccasionalMembership(
  data: FamilyData,
  input: NewOccasionalMembership,
): Result<FamilyData> {
  if (!isId(input.id)) return fail('Die Zugehörigkeit braucht eine Kennung.');
  if (data.presence.memberships.some((m) => m.id === input.id)) {
    return fail('Diese Kennung ist schon vergeben.');
  }
  const subject = checkSubject(data, input.personId, input.householdId);
  if (subject) return fail(subject);
  const range = rangeError(input.validFrom, input.validTo, 'Zugehörigkeit');
  if (range) return fail(range);
  const created = compact<Membership>({
    id: input.id,
    personId: input.personId,
    householdId: input.householdId,
    kind: 'occasional' as const,
    validFrom: input.validFrom,
    validTo: input.validTo,
  });
  return ok(withMemberships(data, [...data.presence.memberships, created]));
}

export function updateMembershipRule(
  data: FamilyData,
  id: Id,
  rule: PresenceRule,
): Result<FamilyData> {
  const current = data.presence.memberships.find((m) => m.id === id);
  if (!current) return fail('Diese Zugehörigkeit gibt es nicht.');
  if (current.kind !== 'regular') return fail('Nur regelmäßige Zugehörigkeiten haben eine Regel.');
  const problem = validateRule(rule);
  if (problem) return fail(problem);
  return ok(
    withMemberships(
      data,
      data.presence.memberships.map((m) => (m.id === id ? { ...m, rule } : m)),
    ),
  );
}

export interface ValidityPatch {
  /** null clears the bound. */
  validFrom?: Day | null;
  validTo?: Day | null;
}

export function updateMembershipValidity(
  data: FamilyData,
  id: Id,
  patch: ValidityPatch,
): Result<FamilyData> {
  const current = data.presence.memberships.find((m) => m.id === id);
  if (!current) return fail('Diese Zugehörigkeit gibt es nicht.');
  const next: Membership = { ...current };
  for (const key of ['validFrom', 'validTo'] as const) {
    const value = patch[key];
    if (value === null) delete next[key];
    else if (value !== undefined) next[key] = value;
  }
  const range = rangeError(next.validFrom, next.validTo, 'Zugehörigkeit');
  if (range) return fail(range);
  const memberships = data.presence.memberships.map((m) => (m.id === id ? next : m));
  if (findPrimaryOverlap(memberships)) {
    return fail('Eine Person kann nicht gleichzeitig zwei Hauptwohnungen haben.');
  }
  return ok(withMemberships(data, memberships));
}

export function removeMembership(data: FamilyData, id: Id): Result<FamilyData> {
  if (!data.presence.memberships.some((m) => m.id === id)) {
    return fail('Diese Zugehörigkeit gibt es nicht.');
  }
  return ok(
    withMemberships(
      data,
      data.presence.memberships.filter((m) => m.id !== id),
    ),
  );
}
