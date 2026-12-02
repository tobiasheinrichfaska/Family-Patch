// Households. removeHousehold cascades memberships and exceptions of the household, but refuses
// while tasks, meals or shopping items still belong to it.
import type { FamilyData, Id } from '../model.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, isId } from './validate.ts';

export function addHousehold(
  data: FamilyData,
  input: { id: Id; name: string },
): Result<FamilyData> {
  if (!isId(input.id)) return fail('Der Haushalt braucht eine Kennung.');
  if (data.households.some((h) => h.id === input.id))
    return fail('Diese Kennung ist schon vergeben.');
  const name = cleanText(input.name);
  if (!name) return fail('Der Name des Haushalts darf nicht leer sein.');
  return ok({ ...data, households: [...data.households, { id: input.id, name }] });
}

export function renameHousehold(data: FamilyData, id: Id, name: string): Result<FamilyData> {
  if (!data.households.some((h) => h.id === id)) return fail('Diesen Haushalt gibt es nicht.');
  const clean = cleanText(name);
  if (!clean) return fail('Der Name des Haushalts darf nicht leer sein.');
  return ok({
    ...data,
    households: data.households.map((h) => (h.id === id ? { ...h, name: clean } : h)),
  });
}

export function removeHousehold(data: FamilyData, id: Id): Result<FamilyData> {
  if (!data.households.some((h) => h.id === id)) return fail('Diesen Haushalt gibt es nicht.');
  const task = data.tasks.find((t) => t.householdId === id);
  if (task) return fail(`Zum Haushalt gehört noch die Aufgabe „${task.title}“.`);
  const meal = data.meals.find((m) => m.householdId === id);
  if (meal) return fail(`Zum Haushalt gehört noch eine Mahlzeit (${meal.day}, ${meal.slot}).`);
  const item = data.shoppingItems.find((i) => i.householdId === id);
  if (item) return fail(`Zum Haushalt gehört noch der Einkaufseintrag „${item.text}“.`);
  return ok({
    ...data,
    households: data.households.filter((h) => h.id !== id),
    presence: {
      memberships: data.presence.memberships.filter((m) => m.householdId !== id),
      exceptions: data.presence.exceptions.filter((e) => e.householdId !== id),
    },
  });
}
