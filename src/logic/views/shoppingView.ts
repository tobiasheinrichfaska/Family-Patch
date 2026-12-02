// View models of the shopping pages ("Liste", "Archiv", "Ich gehe einkaufen") for one household.
// Pure: "now" comes in. Who may change the list is `can(me, 'shopping')`, not decided here.
import type { FamilyData, Id, ShoppingGroup, ShoppingItem } from '../model.ts';
import { can } from '../permissions.ts';
import { whereabouts } from '../presence.ts';
import { archivedItems, suggestions, visibleItems } from '../shopping.ts';
import type { Day, Moment } from '../time.ts';

export const UNGROUPED_TITLE = 'Sonstiges';

/** The quick-pick keys are lower case; German item names start with a capital. */
const capitalizeFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The household whose list opens first: where the person is today, else the first household. */
export function defaultShoppingHousehold(data: FamilyData, meId: Id | null, today: Day): Id | null {
  if (meId !== null) {
    const w = whereabouts(data.presence, meId, today);
    if (w.status === 'known' && data.households.some((h) => h.id === w.householdId)) {
      return w.householdId;
    }
  }
  return data.households[0]?.id ?? null;
}

const nameOf = (data: FamilyData, id: Id | undefined): string =>
  data.persons.find((p) => p.id === id)?.name ?? 'jemand';

export interface ShoppingItemRow {
  id: Id;
  text: string;
  quantity: string | null;
  groupId: Id | null;
  addedByName: string;
  claimedById: Id | null;
  claimedByName: string | null;
  claimedByMe: boolean;
  /** Set when checked (and still inside the undo window). */
  checked: { byName: string; at: Moment } | null;
}

function row(data: FamilyData, item: ShoppingItem, meId: Id | null): ShoppingItemRow {
  return {
    id: item.id,
    text: item.text,
    quantity: item.quantity ?? null,
    groupId: item.groupId ?? null,
    addedByName: nameOf(data, item.addedBy),
    claimedById: item.claimedBy ?? null,
    claimedByName: item.claimedBy === undefined ? null : nameOf(data, item.claimedBy),
    claimedByMe: item.claimedBy !== undefined && item.claimedBy === meId,
    checked:
      item.checkedAt === undefined
        ? null
        : { byName: nameOf(data, item.checkedBy), at: item.checkedAt },
  };
}

export interface ShoppingSection {
  groupId: Id | null;
  title: string;
  kind: ShoppingGroup['kind'] | null;
  items: ShoppingItemRow[];
}

/** Groups by name (German order), the items without a group last. Empty sections are dropped. */
function sections(data: FamilyData, rows: ShoppingItemRow[]): ShoppingSection[] {
  const groups = [...data.shoppingGroups].sort((a, b) => a.name.localeCompare(b.name, 'de'));
  const out: ShoppingSection[] = groups.map((g) => ({
    groupId: g.id,
    title: g.name,
    kind: g.kind,
    items: rows.filter((r) => r.groupId === g.id),
  }));
  out.push({
    groupId: null,
    title: UNGROUPED_TITLE,
    kind: null,
    items: rows.filter((r) => r.groupId === null || !groups.some((g) => g.id === r.groupId)),
  });
  return out.filter((s) => s.items.length > 0);
}

const byAddedThenText = (a: ShoppingItem, b: ShoppingItem) =>
  a.addedAt.localeCompare(b.addedAt) || a.text.localeCompare(b.text, 'de');

export interface ShoppingListView {
  canEdit: boolean;
  /** Not yet checked, by group. */
  open: ShoppingSection[];
  /** Checked within the undo window, newest first. */
  checked: ShoppingItemRow[];
  /** Archived texts, most often bought first. */
  suggestions: string[];
  groups: ShoppingGroup[];
  /** Items the person has taken and not yet checked. */
  myOpenClaims: number;
}

export function shoppingListView(
  data: FamilyData,
  householdId: Id,
  meId: Id | null,
  now: Moment,
): ShoppingListView {
  const me = meId === null ? undefined : data.persons.find((p) => p.id === meId);
  const visible = visibleItems(data.shoppingItems, householdId, now);
  const open = visible.filter((i) => i.checkedAt === undefined).sort(byAddedThenText);
  const checked = visible
    .filter((i) => i.checkedAt !== undefined)
    .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!));
  return {
    canEdit: me !== undefined && can(me, 'shopping'),
    open: sections(
      data,
      open.map((i) => row(data, i, meId)),
    ),
    checked: checked.map((i) => row(data, i, meId)),
    suggestions: suggestions(data.shoppingItems, householdId, now).map(capitalizeFirst),
    groups: data.shoppingGroups,
    myOpenClaims: open.filter((i) => i.claimedBy !== undefined && i.claimedBy === meId).length,
  };
}

export interface ShoppingArchiveRow {
  id: Id;
  text: string;
  quantity: string | null;
  groupId: Id | null;
  groupName: string | null;
  checkedByName: string;
  checkedAt: Moment;
}

/** Archived items, newest first. */
export function shoppingArchiveView(
  data: FamilyData,
  householdId: Id,
  now: Moment,
): ShoppingArchiveRow[] {
  return archivedItems(data.shoppingItems, householdId, now)
    .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!))
    .map((i) => ({
      id: i.id,
      text: i.text,
      quantity: i.quantity ?? null,
      groupId: i.groupId ?? null,
      groupName: data.shoppingGroups.find((g) => g.id === i.groupId)?.name ?? null,
      checkedByName: nameOf(data, i.checkedBy),
      checkedAt: i.checkedAt!,
    }));
}

export interface GoShoppingView {
  canEdit: boolean;
  /** Unclaimed open items by group: what the person can take. */
  available: ShoppingSection[];
  /** What the person has already taken and not yet checked. */
  mine: ShoppingItemRow[];
  /** Taken by others, as "Name: n Posten". */
  byOthers: { name: string; count: number }[];
}

export function goShoppingView(
  data: FamilyData,
  householdId: Id,
  meId: Id | null,
  now: Moment,
): GoShoppingView {
  const me = meId === null ? undefined : data.persons.find((p) => p.id === meId);
  const open = visibleItems(data.shoppingItems, householdId, now)
    .filter((i) => i.checkedAt === undefined)
    .sort(byAddedThenText);
  const counts = new Map<Id, number>();
  for (const i of open) {
    if (i.claimedBy !== undefined && i.claimedBy !== meId) {
      counts.set(i.claimedBy, (counts.get(i.claimedBy) ?? 0) + 1);
    }
  }
  return {
    canEdit: me !== undefined && can(me, 'shopping'),
    available: sections(
      data,
      open.filter((i) => i.claimedBy === undefined).map((i) => row(data, i, meId)),
    ),
    mine: open.filter((i) => i.claimedBy === meId).map((i) => row(data, i, meId)),
    byOthers: [...counts.entries()].map(([id, count]) => ({ name: nameOf(data, id), count })),
  };
}
