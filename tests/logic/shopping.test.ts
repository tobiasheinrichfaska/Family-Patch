import type { ShoppingItem } from '../../src/logic/model.ts';
import {
  archivedItems,
  checkItem,
  claimItems,
  groupItems,
  releaseClaims,
  suggestions,
  uncheckItem,
  visibleItems,
} from '../../src/logic/shopping.ts';

const item = (id: string, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id,
  householdId: 'A',
  text: id,
  addedBy: 'mama',
  addedAt: '2026-11-20T10:00',
  ...extra,
});

describe('checking', () => {
  it('keeps the first check when two devices tap at once', () => {
    const first = checkItem(item('milch'), 'mama', '2026-11-21T10:00');
    const second = checkItem(first, 'papa', '2026-11-21T10:00');
    expect(second.checkedBy).toBe('mama');
  });

  it('allows undo within 24 hours only', () => {
    const checked = checkItem(item('milch'), 'mama', '2026-11-21T10:00');
    expect(uncheckItem(checked, '2026-11-22T10:00').checkedAt).toBeUndefined();
    expect(uncheckItem(checked, '2026-11-22T10:01').checkedAt).toBe('2026-11-21T10:00');
  });

  it('leaves an unchecked item alone on undo', () => {
    const i = item('milch');
    expect(uncheckItem(i, '2026-11-21T10:00')).toBe(i);
  });
});

describe('visibility and archive', () => {
  const items = [
    item('offen'),
    item('frisch', { checkedAt: '2026-11-21T09:00', checkedBy: 'mama' }),
    item('alt', { checkedAt: '2026-11-19T09:00', checkedBy: 'mama' }),
    item('fremd', { householdId: 'B' }),
  ];
  const now = '2026-11-21T12:00';

  it('shows open and recently checked items of the household', () => {
    expect(visibleItems(items, 'A', now).map((i) => i.id)).toEqual(['offen', 'frisch']);
  });

  it('moves items checked more than 24 h ago to the archive', () => {
    expect(archivedItems(items, 'A', now).map((i) => i.id)).toEqual(['alt']);
  });

  it('keeps households apart', () => {
    expect(visibleItems(items, 'B', now).map((i) => i.id)).toEqual(['fremd']);
  });

  it('suggests archived texts, most often bought first', () => {
    const arch = [
      item('1', { text: 'Milch', checkedAt: '2026-11-01T10:00' }),
      item('2', { text: 'milch', checkedAt: '2026-11-05T10:00' }),
      item('3', { text: 'Brot', checkedAt: '2026-11-02T10:00' }),
    ];
    expect(suggestions(arch, 'A', now)).toEqual(['milch', 'brot']);
  });
});

describe('"Ich gehe einkaufen"', () => {
  const items = [
    item('a', { groupId: 'rewe' }),
    item('b', { groupId: 'rewe' }),
    item('c', { groupId: 'dm' }),
    item('d'),
    item('e', { groupId: 'rewe', claimedBy: 'papa' }),
    item('f', { groupId: 'rewe', checkedAt: '2026-11-21T09:00' }),
  ];

  it('claims whole groups', () => {
    const out = claimItems(items, 'mama', { groupIds: ['rewe'] });
    expect(out.filter((i) => i.claimedBy === 'mama').map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('claims single items, also without a group', () => {
    const out = claimItems(items, 'mama', { itemIds: ['c', 'd'] });
    expect(out.filter((i) => i.claimedBy === 'mama').map((i) => i.id)).toEqual(['c', 'd']);
  });

  it('never takes over an item somebody else already claims, or a checked one', () => {
    const out = claimItems(items, 'mama', { groupIds: ['rewe'] });
    expect(out.find((i) => i.id === 'e')?.claimedBy).toBe('papa');
    expect(out.find((i) => i.id === 'f')?.claimedBy).toBeUndefined();
  });

  it('releases only the own claims', () => {
    const out = releaseClaims(claimItems(items, 'mama', { groupIds: ['rewe'] }), 'mama');
    expect(out.find((i) => i.id === 'a')?.claimedBy).toBeUndefined();
    expect(out.find((i) => i.id === 'e')?.claimedBy).toBe('papa');
  });
});

describe('grouping', () => {
  it('puts items without a group last', () => {
    const grouped = groupItems([
      item('x'),
      item('y', { groupId: 'dm' }),
      item('z', { groupId: 'dm' }),
    ]);
    expect([...grouped.keys()]).toEqual(['dm', null]);
    expect(grouped.get('dm')?.length).toBe(2);
  });
});
