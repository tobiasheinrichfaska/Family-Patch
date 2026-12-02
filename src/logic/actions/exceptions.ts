// Presence exceptions ("Anmeldung"). Never deleted: revoking sets `revoked` (history stays).
import type { FamilyData, Id, PresenceException } from '../model.ts';
import { canAddException } from '../permissions.ts';
import { guardiansOf } from '../relations.ts';
import type { Day } from '../time.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, compact, isId, isValidDay } from './validate.ts';

export interface NewException {
  id: Id;
  personId: Id;
  /** null = away. */
  householdId: Id | null;
  from: Day;
  to: Day;
  note?: string;
  enteredBy: Id;
  /** Logical order, must be higher than every existing one (the later exception wins). */
  createdAt: number;
}

/**
 * The next logical creation number: highest existing + 1 (1 when none). Good enough for one
 * writer; for multi-device sync a timestamp + device tie-break will replace it.
 */
export function nextCreatedAt(data: FamilyData): number {
  return data.presence.exceptions.reduce((max, e) => Math.max(max, e.createdAt), 0) + 1;
}

export function addException(
  data: FamilyData,
  input: NewException,
  actorId: Id,
): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  if (input.enteredBy !== actorId) return fail('„Eingetragen von“ muss die handelnde Person sein.');
  if (!isId(input.id)) return fail('Die Anmeldung braucht eine Kennung.');
  if (data.presence.exceptions.some((e) => e.id === input.id)) {
    return fail('Diese Kennung ist schon vergeben.');
  }
  const subject = data.persons.find((p) => p.id === input.personId);
  if (!subject) return fail(`Die Person „${input.personId}“ gibt es nicht.`);
  if (!canAddException(actor, subject, data.relations)) {
    return fail(`„${actor.name}“ darf für „${subject.name}“ keine Anmeldung eintragen.`);
  }
  if (input.householdId !== null && !data.households.some((h) => h.id === input.householdId)) {
    return fail(`Den Haushalt „${input.householdId}“ gibt es nicht.`);
  }
  if (!isValidDay(input.from) || !isValidDay(input.to)) return fail('Das Datum ist ungültig.');
  if (input.from > input.to) return fail('„Von“ liegt nach „bis“.');
  if (!Number.isInteger(input.createdAt) || input.createdAt < 0) {
    return fail('Die Reihenfolge-Nummer der Anmeldung ist ungültig.');
  }
  if (data.presence.exceptions.some((e) => e.createdAt >= input.createdAt)) {
    return fail('Die Reihenfolge-Nummer muss höher sein als bei allen bisherigen Anmeldungen.');
  }
  const exception = compact<PresenceException>({
    id: input.id,
    personId: input.personId,
    householdId: input.householdId,
    from: input.from,
    to: input.to,
    note: cleanText(input.note) ?? undefined,
    enteredBy: input.enteredBy,
    createdAt: input.createdAt,
  });
  return ok({
    ...data,
    presence: { ...data.presence, exceptions: [...data.presence.exceptions, exception] },
  });
}

/** Who may revoke: whoever entered it, a guardian of the subject, or the subject when an adult. */
export function canRevokeException(
  data: FamilyData,
  exception: PresenceException,
  actorId: Id,
): boolean {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor || exception.revoked) return false;
  const subject = data.persons.find((p) => p.id === exception.personId);
  return (
    exception.enteredBy === actorId ||
    (subject !== undefined && guardiansOf(subject, data.relations).includes(actorId)) ||
    (exception.personId === actorId && actor.role === 'adult')
  );
}

export function revokeException(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  const exception = data.presence.exceptions.find((e) => e.id === id);
  if (!exception) return fail('Diese Anmeldung gibt es nicht.');
  if (exception.revoked) return fail('Diese Anmeldung ist schon zurückgezogen.');
  if (!canRevokeException(data, exception, actorId)) {
    return fail('Diese Anmeldung darfst du nicht zurückziehen.');
  }
  return ok({
    ...data,
    presence: {
      ...data.presence,
      exceptions: data.presence.exceptions.map((e) => (e.id === id ? { ...e, revoked: true } : e)),
    },
  });
}
