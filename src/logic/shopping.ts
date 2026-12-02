// One list per household. Each item is its own record, so concurrent edits merge without loss.
import type { Id, ShoppingItem } from './model.ts';
import { momentToMinutes, type Moment } from './time.ts';

/** Checked items stay visible (with undo) for this long, then move to the archive. */
export const UNDO_WINDOW_MINUTES = 24 * 60;

/** Checking an already checked item keeps the first check: two phones tapping at once count once. */
export function checkItem(item: ShoppingItem, by: Id, at: Moment): ShoppingItem {
  if (item.checkedAt !== undefined) return item;
  return { ...item, checkedBy: by, checkedAt: at };
}

export function uncheckItem(item: ShoppingItem, now: Moment): ShoppingItem {
  if (item.checkedAt === undefined) return item;
  if (momentToMinutes(now) - momentToMinutes(item.checkedAt) > UNDO_WINDOW_MINUTES) return item;
  const next = { ...item };
  delete next.checkedBy;
  delete next.checkedAt;
  return next;
}

export function isArchived(item: ShoppingItem, now: Moment): boolean {
  return (
    item.checkedAt !== undefined &&
    momentToMinutes(now) - momentToMinutes(item.checkedAt) > UNDO_WINDOW_MINUTES
  );
}

export function visibleItems(items: ShoppingItem[], householdId: Id, now: Moment): ShoppingItem[] {
  return items.filter((i) => i.householdId === householdId && !isArchived(i, now));
}

export function archivedItems(items: ShoppingItem[], householdId: Id, now: Moment): ShoppingItem[] {
  return items.filter((i) => i.householdId === householdId && isArchived(i, now));
}

/** Quick-pick suggestions: archived texts, most often bought first. */
export function suggestions(items: ShoppingItem[], householdId: Id, now: Moment): string[] {
  const counts = new Map<string, number>();
  for (const i of archivedItems(items, householdId, now)) {
    const key = i.text.trim().toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([t]) => t);
}

export interface ClaimSelector {
  groupIds?: Id[];
  itemIds?: Id[];
}

/** "Ich gehe einkaufen": takes open, unclaimed items by group (store/category) and/or one by one. */
export function claimItems(
  items: ShoppingItem[],
  personId: Id,
  selector: ClaimSelector,
): ShoppingItem[] {
  return items.map((item) => {
    if (item.checkedAt !== undefined || item.claimedBy !== undefined) return item;
    const byGroup = item.groupId !== undefined && (selector.groupIds ?? []).includes(item.groupId);
    const byId = (selector.itemIds ?? []).includes(item.id);
    return byGroup || byId ? { ...item, claimedBy: personId } : item;
  });
}

export function releaseClaims(items: ShoppingItem[], personId: Id): ShoppingItem[] {
  return items.map((item) => {
    if (item.claimedBy !== personId) return item;
    const next = { ...item };
    delete next.claimedBy;
    return next;
  });
}

/** Items grouped for display; items without a group come last under null. */
export function groupItems(items: ShoppingItem[]): Map<Id | null, ShoppingItem[]> {
  const out = new Map<Id | null, ShoppingItem[]>();
  const ordered = [...items].sort((a, b) => (a.groupId ?? '￿').localeCompare(b.groupId ?? '￿'));
  for (const i of ordered) {
    const key = i.groupId ?? null;
    out.set(key, [...(out.get(key) ?? []), i]);
  }
  return out;
}
