// The shopping list: one list per household, every item its own record. Groups are the stores or
// categories ("Rewe", "Obst"). Checked items stay (with undo) for 24 h, then they are the archive.
import type { FamilyData, Id, ShoppingGroup, ShoppingItem } from '../model.ts';
import { can } from '../permissions.ts';
import { checkItem, claimItems, isArchived, releaseClaims, uncheckItem } from '../shopping.ts';
import type { Moment } from '../time.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, compact, isId, isValidMoment } from './validate.ts';

type Refusal = string;

/** The acting person, or the reason there is none / they may not use the list. */
function shoppingActor(data: FamilyData, actorId: Id) {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return { error: 'Die handelnde Person gibt es nicht.' as Refusal };
  if (!can(actor, 'shopping')) {
    return { error: `„${actor.name}“ darf die Einkaufsliste nicht ändern.` as Refusal };
  }
  return { actor };
}

const nameOf = (data: FamilyData, id: Id | undefined) =>
  data.persons.find((p) => p.id === id)?.name ?? 'jemand';

// ---------- groups (stores and categories) ----------
export function addShoppingGroup(
  data: FamilyData,
  input: { id: Id; name: string; kind: ShoppingGroup['kind'] },
  actorId: Id,
): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  if (!isId(input.id)) return fail('Die Gruppe braucht eine Kennung.');
  if (data.shoppingGroups.some((g) => g.id === input.id))
    return fail('Diese Kennung ist schon vergeben.');
  if (input.kind !== 'store' && input.kind !== 'category')
    return fail('Unbekannte Art der Gruppe.');
  const name = cleanText(input.name);
  if (!name) return fail('Der Name darf nicht leer sein.');
  if (data.shoppingGroups.some((g) => g.name.toLowerCase() === name.toLowerCase())) {
    return fail(`Es gibt schon „${name}“.`);
  }
  return ok({
    ...data,
    shoppingGroups: [...data.shoppingGroups, { id: input.id, name, kind: input.kind }],
  });
}

/** Items of the removed group stay on the list, just without a group. */
export function removeShoppingGroup(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  if (!data.shoppingGroups.some((g) => g.id === id)) return fail('Diese Gruppe gibt es nicht.');
  return ok({
    ...data,
    shoppingGroups: data.shoppingGroups.filter((g) => g.id !== id),
    shoppingItems: data.shoppingItems.map((i) => {
      if (i.groupId !== id) return i;
      const next = { ...i };
      delete next.groupId;
      return next;
    }),
  });
}

// ---------- items ----------
export interface NewShoppingItem {
  id: Id;
  householdId: Id;
  text: string;
  quantity?: string;
  groupId?: Id;
  addedBy: Id;
  addedAt: Moment;
}

export function addShoppingItem(
  data: FamilyData,
  input: NewShoppingItem,
  actorId: Id,
): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  if (input.addedBy !== actorId) return fail('„Hinzugefügt von“ muss die handelnde Person sein.');
  if (!isId(input.id)) return fail('Der Eintrag braucht eine Kennung.');
  if (data.shoppingItems.some((i) => i.id === input.id))
    return fail('Diese Kennung ist schon vergeben.');
  if (!data.households.some((h) => h.id === input.householdId)) {
    return fail('Diesen Haushalt gibt es nicht.');
  }
  const text = cleanText(input.text);
  if (!text) return fail('Bitte sag, was gebraucht wird.');
  if (input.groupId !== undefined && !data.shoppingGroups.some((g) => g.id === input.groupId)) {
    return fail('Diesen Laden oder diese Kategorie gibt es nicht.');
  }
  if (!isValidMoment(input.addedAt)) return fail('Die Zeitangabe ist ungültig.');
  const item = compact<ShoppingItem>({
    id: input.id,
    householdId: input.householdId,
    text,
    quantity: cleanText(input.quantity) ?? undefined,
    groupId: input.groupId,
    addedBy: input.addedBy,
    addedAt: input.addedAt,
  });
  return ok({ ...data, shoppingItems: [...data.shoppingItems, item] });
}

function findItem(data: FamilyData, id: Id): ShoppingItem | string {
  return data.shoppingItems.find((i) => i.id === id) ?? 'Diesen Eintrag gibt es nicht.';
}

const replaceItem = (data: FamilyData, next: ShoppingItem): FamilyData => ({
  ...data,
  shoppingItems: data.shoppingItems.map((i) => (i.id === next.id ? next : i)),
});

/** First check wins: a second phone tapping the same item gets told who was faster. */
export function checkShoppingItem(
  data: FamilyData,
  id: Id,
  actorId: Id,
  at: Moment,
): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  const item = findItem(data, id);
  if (typeof item === 'string') return fail(item);
  if (!isValidMoment(at)) return fail('Die Zeitangabe ist ungültig.');
  if (item.checkedAt !== undefined) {
    return fail(`„${item.text}“ hat schon ${nameOf(data, item.checkedBy)} abgehakt.`);
  }
  return ok(replaceItem(data, checkItem(item, actorId, at)));
}

export function uncheckShoppingItem(
  data: FamilyData,
  id: Id,
  actorId: Id,
  now: Moment,
): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  const item = findItem(data, id);
  if (typeof item === 'string') return fail(item);
  if (!isValidMoment(now)) return fail('Die Zeitangabe ist ungültig.');
  if (item.checkedAt === undefined) return fail(`„${item.text}“ ist nicht abgehakt.`);
  if (isArchived(item, now)) {
    return fail(`„${item.text}“ ist im Archiv. Setze es von dort neu auf die Liste.`);
  }
  return ok(replaceItem(data, uncheckItem(item, now)));
}

export function removeShoppingItem(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  const item = findItem(data, id);
  if (typeof item === 'string') return fail(item);
  return ok({ ...data, shoppingItems: data.shoppingItems.filter((i) => i.id !== id) });
}

// ---------- "Ich gehe einkaufen" ----------
export interface StartShopping {
  householdId: Id;
  /** Take every open, unclaimed item of these groups ... */
  groupIds?: Id[];
  /** ... and these single items. */
  itemIds?: Id[];
  /** True: also items that belong to no group ("Sonstiges"). */
  ungrouped?: boolean;
}

/**
 * The person announces that they go shopping and takes items. Items someone else has already
 * taken stay with them. Refuses when nothing would be taken, so a tap never silently does nothing.
 */
export function startShopping(
  data: FamilyData,
  input: StartShopping,
  actorId: Id,
): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  if (!data.households.some((h) => h.id === input.householdId)) {
    return fail('Diesen Haushalt gibt es nicht.');
  }
  const own = data.shoppingItems.filter((i) => i.householdId === input.householdId);
  const ungroupedIds = input.ungrouped
    ? own.filter((i) => i.groupId === undefined).map((i) => i.id)
    : [];
  const itemIds = [...(input.itemIds ?? []), ...ungroupedIds].filter((id) =>
    own.some((i) => i.id === id),
  );
  const claimed = claimItems(own, actorId, { groupIds: input.groupIds ?? [], itemIds });
  const taken = claimed.filter((c, n) => c.claimedBy === actorId && own[n]!.claimedBy !== actorId);
  if (taken.length === 0) {
    return fail(
      'Es gibt nichts, was du übernehmen kannst: alles ist abgehakt oder schon übernommen.',
    );
  }
  const byId = new Map(claimed.map((c) => [c.id, c]));
  return ok({ ...data, shoppingItems: data.shoppingItems.map((i) => byId.get(i.id) ?? i) });
}

/** Back from shopping (or changed their mind): the unchecked items return to the others. */
export function endShopping(data: FamilyData, actorId: Id): Result<FamilyData> {
  const a = shoppingActor(data, actorId);
  if ('error' in a) return fail(a.error);
  if (!data.shoppingItems.some((i) => i.claimedBy === actorId)) {
    return fail('Du hast gerade nichts übernommen.');
  }
  return ok({ ...data, shoppingItems: releaseClaims(data.shoppingItems, actorId) });
}
