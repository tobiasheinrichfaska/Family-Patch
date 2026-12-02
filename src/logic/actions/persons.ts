// Persons. removePerson cascades relations, memberships, exceptions (about the person or entered by
// them, only if revoked), devices, signups, display labels and managedBy entries of others. It
// REFUSES while the person still has a live exception entered for someone else (it would silently
// drop another person's plan entry) or while a task
// (any role: creator, assignee, assignment, reviewer, rotation, rejection, reminder), a meal (cook)
// or a shopping item (addedBy/checkedBy/claimedBy) still references the person - those records
// would otherwise lose meaning or history; the caller must reassign or delete them first.
import type { FamilyData, Id, Person, Role } from '../model.ts';
import { taskPersonRefs } from '../integrity.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, isId } from './validate.ts';

const ROLES: Role[] = ['adult', 'child', 'guest'];

export interface NewPerson {
  id: Id;
  name: string;
  role: Role;
  managedBy: Id[];
}

function managersError(data: FamilyData, own: Id, managedBy: Id[]): string | null {
  for (const m of managedBy) {
    if (m === own) return 'Eine Person kann sich nicht selbst verwalten.';
    const manager = data.persons.find((p) => p.id === m);
    if (!manager) return `Die verwaltende Person „${m}“ gibt es nicht.`;
    if (manager.role !== 'adult')
      return `„${manager.name}“ ist nicht erwachsen und kann nicht verwalten.`;
  }
  return null;
}

export function addPerson(data: FamilyData, input: NewPerson): Result<FamilyData> {
  if (!isId(input.id)) return fail('Die Person braucht eine Kennung.');
  if (data.persons.some((p) => p.id === input.id)) return fail('Diese Kennung ist schon vergeben.');
  const name = cleanText(input.name);
  if (!name) return fail('Der Name darf nicht leer sein.');
  if (!ROLES.includes(input.role)) return fail('Unbekannte Rolle.');
  if (data.persons.length === 0 && input.role !== 'adult') {
    return fail('Die erste Person der Gruppe muss erwachsen sein.');
  }
  const managedBy = [...new Set(input.managedBy)];
  const problem = managersError(data, input.id, managedBy);
  if (problem) return fail(problem);
  const person: Person = { id: input.id, name, role: input.role, managedBy };
  return ok({ ...data, persons: [...data.persons, person] });
}

export interface PersonPatch {
  name?: string;
  role?: Role;
  managedBy?: Id[];
}

export function updatePerson(data: FamilyData, id: Id, patch: PersonPatch): Result<FamilyData> {
  const current = data.persons.find((p) => p.id === id);
  if (!current) return fail('Diese Person gibt es nicht.');
  const next: Person = { ...current };
  if (patch.name !== undefined) {
    const name = cleanText(patch.name);
    if (!name) return fail('Der Name darf nicht leer sein.');
    next.name = name;
  }
  if (patch.role !== undefined) {
    if (!ROLES.includes(patch.role)) return fail('Unbekannte Rolle.');
    if (current.role === 'adult' && patch.role !== 'adult') {
      if (!data.persons.some((p) => p.id !== id && p.role === 'adult')) {
        return fail('Die letzte erwachsene Person kann nicht zu Kind oder Gast werden.');
      }
      const managed = data.persons.filter((p) => p.managedBy.includes(id));
      if (managed.length > 0) {
        return fail(
          `„${current.name}“ verwaltet noch „${managed[0]!.name}“ und muss erwachsen bleiben.`,
        );
      }
    }
    next.role = patch.role;
  }
  if (patch.managedBy !== undefined) {
    const managedBy = [...new Set(patch.managedBy)];
    const problem = managersError(data, id, managedBy);
    if (problem) return fail(problem);
    next.managedBy = managedBy;
  }
  return ok({ ...data, persons: data.persons.map((p) => (p.id === id ? next : p)) });
}

/** Why the person cannot be removed because other records still use them, or null. */
function blockingReference(data: FamilyData, id: Id): string | null {
  for (const t of data.tasks) {
    const ref = taskPersonRefs(t).find((r) => r.id === id);
    if (ref) return `Die Person ist ${ref.role} der Aufgabe „${t.title}“.`;
  }
  const meal = data.meals.find((m) => m.cookId === id);
  if (meal) return `Die Person kocht bei einer Mahlzeit (${meal.day}, ${meal.slot}).`;
  const item = data.shoppingItems.find(
    (i) => i.addedBy === id || i.checkedBy === id || i.claimedBy === id,
  );
  if (item) return `Die Person kommt beim Einkaufseintrag „${item.text}“ vor.`;
  return null;
}

export function removePerson(data: FamilyData, id: Id): Result<FamilyData> {
  const current = data.persons.find((p) => p.id === id);
  if (!current) return fail('Diese Person gibt es nicht.');
  if (current.role === 'adult' && !data.persons.some((p) => p.id !== id && p.role === 'adult')) {
    return fail('Die letzte erwachsene Person kann nicht entfernt werden.');
  }
  const entered = data.presence.exceptions.filter(
    (e) => e.enteredBy === id && e.personId !== id && !e.revoked,
  ).length;
  if (entered > 0) {
    return fail(
      `„${current.name}“ hat noch ${entered} Anmeldung${entered === 1 ? '' : 'en'} für andere eingetragen. Bitte zuerst zurücknehmen.`,
    );
  }
  const blocked = blockingReference(data, id);
  if (blocked) return fail(`${blocked} Bitte zuerst dort ändern.`);
  return ok({
    ...data,
    persons: data.persons
      .filter((p) => p.id !== id)
      .map((p) => {
        const { [id]: _removed, ...labels } = p.displayLabels ?? {};
        const next: Person = { ...p, managedBy: p.managedBy.filter((m) => m !== id) };
        if (p.displayLabels) next.displayLabels = labels;
        return next;
      }),
    devices: data.devices.filter((d) => d.personId !== id),
    relations: data.relations.filter((r) => r.from !== id && r.to !== id),
    presence: {
      memberships: data.presence.memberships.filter((m) => m.personId !== id),
      exceptions: data.presence.exceptions.filter((e) => e.personId !== id && e.enteredBy !== id),
    },
    signups: data.signups.filter((s) => s.personId !== id),
  });
}
