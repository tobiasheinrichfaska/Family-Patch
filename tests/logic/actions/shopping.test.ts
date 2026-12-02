import { describe, expect, it } from 'vitest';
import {
  addShoppingGroup,
  addShoppingItem,
  checkShoppingItem,
  endShopping,
  removeShoppingGroup,
  removeShoppingItem,
  startShopping,
  uncheckShoppingItem,
  type NewShoppingItem,
} from '../../../src/logic/actions/shopping.ts';
import { removeHousehold } from '../../../src/logic/actions/households.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { person } from '../fixtures.ts';
import { family, refuses, sequence, succeeds } from './helpers.ts';

const NOW = '2026-11-25T12:00';

const item = (id: string, extra: Partial<NewShoppingItem> = {}): NewShoppingItem => ({
  id,
  householdId: 'h1',
  text: `Posten ${id}`,
  addedBy: 'mama',
  addedAt: NOW,
  ...extra,
});

function withGroups(): FamilyData {
  return sequence(family(), [
    (d) => addShoppingGroup(d, { id: 'rewe', name: 'Rewe', kind: 'store' }, 'mama'),
    (d) => addShoppingGroup(d, { id: 'obst', name: 'Obst', kind: 'category' }, 'mama'),
  ]);
}

describe('shopping groups', () => {
  it('adds a store and a category', () => {
    expect(withGroups().shoppingGroups.map((g) => g.name)).toEqual(['Rewe', 'Obst']);
  });
  it('refuses an empty name, a duplicate name (any case), an unknown kind and a taken id', () => {
    const d = withGroups();
    refuses(d, (x) => addShoppingGroup(x, { id: 'x', name: '  ', kind: 'store' }, 'mama'), 'Name');
    refuses(
      d,
      (x) => addShoppingGroup(x, { id: 'x', name: 'REWE', kind: 'store' }, 'mama'),
      'schon',
    );
    refuses(
      d,
      (x) => addShoppingGroup(x, { id: 'x', name: 'Aldi', kind: 'zoo' as 'store' }, 'mama'),
      'Art',
    );
    refuses(
      d,
      (x) => addShoppingGroup(x, { id: 'rewe', name: 'Aldi', kind: 'store' }, 'mama'),
      'Kennung',
    );
  });
  it('a guest may not change the list', () => {
    const d = { ...family(), persons: [...family().persons, person('gast', 'guest')] };
    refuses(
      d,
      (x) => addShoppingGroup(x, { id: 'g', name: 'Aldi', kind: 'store' }, 'gast'),
      'darf',
    );
  });
  it('removing a group keeps its items, now without a group', () => {
    const d = succeeds(withGroups(), (x) =>
      addShoppingItem(x, item('i1', { groupId: 'rewe' }), 'mama'),
    );
    const after = succeeds(d, (x) => removeShoppingGroup(x, 'rewe', 'mama'));
    expect(after.shoppingGroups.map((g) => g.id)).toEqual(['obst']);
    expect(after.shoppingItems[0]).not.toHaveProperty('groupId');
    refuses(after, (x) => removeShoppingGroup(x, 'rewe', 'mama'), 'gibt es nicht');
  });
});

describe('addShoppingItem', () => {
  it('adds an item with trimmed text and optional quantity and group', () => {
    const d = succeeds(withGroups(), (x) =>
      addShoppingItem(
        x,
        item('i1', { text: '  Milch ', quantity: ' 2 l ', groupId: 'rewe' }),
        'mama',
      ),
    );
    expect(d.shoppingItems[0]).toEqual({
      id: 'i1',
      householdId: 'h1',
      text: 'Milch',
      quantity: '2 l',
      groupId: 'rewe',
      addedBy: 'mama',
      addedAt: NOW,
    });
  });
  it('omits an empty quantity (no explicit undefined in the data)', () => {
    const d = succeeds(family(), (x) => addShoppingItem(x, item('i1', { quantity: '  ' }), 'mama'));
    expect('quantity' in d.shoppingItems[0]!).toBe(false);
  });
  it('a child may add, in their own name only', () => {
    succeeds(family(), (x) => addShoppingItem(x, item('i1', { addedBy: 'kind' }), 'kind'));
    refuses(
      family(),
      (x) => addShoppingItem(x, item('i1', { addedBy: 'mama' }), 'kind'),
      'handelnde',
    );
  });
  it('refuses empty text, unknown household/group, bad moment, taken id, unknown actor', () => {
    const d = succeeds(family(), (x) => addShoppingItem(x, item('i1'), 'mama'));
    refuses(d, (x) => addShoppingItem(x, item('i2', { text: ' ' }), 'mama'), 'was gebraucht');
    refuses(d, (x) => addShoppingItem(x, item('i2', { householdId: 'zz' }), 'mama'), 'Haushalt');
    refuses(d, (x) => addShoppingItem(x, item('i2', { groupId: 'zz' }), 'mama'), 'Laden');
    refuses(
      d,
      (x) => addShoppingItem(x, item('i2', { addedAt: '2026-11-25' }), 'mama'),
      'Zeitangabe',
    );
    refuses(
      d,
      (x) => addShoppingItem(x, item('i2', { addedAt: '2026-11-25T25:00' }), 'mama'),
      'Zeitangabe',
    );
    refuses(d, (x) => addShoppingItem(x, item('i1'), 'mama'), 'Kennung');
    refuses(
      d,
      (x) => addShoppingItem(x, item('i2', { addedBy: 'zz' }), 'zz'),
      'handelnde Person gibt es nicht',
    );
  });
});

describe('checking, undoing, removing', () => {
  const base = () => succeeds(family(), (x) => addShoppingItem(x, item('i1'), 'mama'));

  it('checks an item with who and when', () => {
    const d = succeeds(base(), (x) => checkShoppingItem(x, 'i1', 'papa', '2026-11-25T13:00'));
    expect(d.shoppingItems[0]).toMatchObject({ checkedBy: 'papa', checkedAt: '2026-11-25T13:00' });
  });
  it('first check wins: the second phone is told who was faster', () => {
    const d = succeeds(base(), (x) => checkShoppingItem(x, 'i1', 'papa', '2026-11-25T13:00'));
    refuses(
      d,
      (x) => checkShoppingItem(x, 'i1', 'mama', '2026-11-25T13:01'),
      'schon papa abgehakt',
    );
  });
  it('undo inside 24 h removes the check', () => {
    const d = sequence(base(), [
      (x) => checkShoppingItem(x, 'i1', 'papa', '2026-11-25T13:00'),
      (x) => uncheckShoppingItem(x, 'i1', 'mama', '2026-11-26T12:59'),
    ]);
    expect('checkedAt' in d.shoppingItems[0]!).toBe(false);
    expect('checkedBy' in d.shoppingItems[0]!).toBe(false);
  });
  it('undo after 24 h is refused: the item is in the archive', () => {
    const d = succeeds(base(), (x) => checkShoppingItem(x, 'i1', 'papa', '2026-11-25T13:00'));
    refuses(d, (x) => uncheckShoppingItem(x, 'i1', 'mama', '2026-11-26T13:01'), 'Archiv');
  });
  it('undo of an unchecked item is refused', () => {
    refuses(base(), (x) => uncheckShoppingItem(x, 'i1', 'mama', NOW), 'nicht abgehakt');
  });
  it('unknown item and unknown actor', () => {
    refuses(base(), (x) => checkShoppingItem(x, 'zz', 'mama', NOW), 'gibt es nicht');
    refuses(base(), (x) => checkShoppingItem(x, 'i1', 'zz', NOW), 'handelnde');
  });
  it('removes an item', () => {
    expect(succeeds(base(), (x) => removeShoppingItem(x, 'i1', 'kind')).shoppingItems).toEqual([]);
    refuses(base(), (x) => removeShoppingItem(x, 'zz', 'mama'), 'gibt es nicht');
  });
  it('a household with items cannot be removed (the list would lose its owner)', () => {
    refuses(base(), (x) => removeHousehold(x, 'h1'), 'Einkaufseintrag');
  });
});

describe('Ich gehe einkaufen', () => {
  function listed(): FamilyData {
    return sequence(withGroups(), [
      (d) => addShoppingItem(d, item('milch', { groupId: 'rewe' }), 'mama'),
      (d) => addShoppingItem(d, item('brot', { groupId: 'rewe' }), 'mama'),
      (d) => addShoppingItem(d, item('apfel', { groupId: 'obst' }), 'mama'),
      (d) => addShoppingItem(d, item('batterie'), 'mama'),
      (d) => addShoppingItem(d, item('anders', { householdId: 'h2' }), 'mama'),
    ]);
  }
  const claimed = (d: FamilyData) =>
    d.shoppingItems.filter((i) => i.claimedBy !== undefined).map((i) => `${i.id}:${i.claimedBy}`);

  it('takes a whole store', () => {
    const d = succeeds(listed(), (x) =>
      startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
    );
    expect(claimed(d)).toEqual(['milch:papa', 'brot:papa']);
  });
  it('takes single items and the ungrouped ones', () => {
    const d = succeeds(listed(), (x) =>
      startShopping(x, { householdId: 'h1', itemIds: ['apfel'], ungrouped: true }, 'papa'),
    );
    expect(claimed(d)).toEqual(['apfel:papa', 'batterie:papa']);
  });
  it('never takes items of another household', () => {
    const d = listed();
    refuses(
      d,
      (x) => startShopping(x, { householdId: 'h1', itemIds: ['anders'] }, 'papa'),
      'nichts',
    );
  });
  it('items someone else took stay with them', () => {
    const d = sequence(listed(), [
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['rewe', 'obst'] }, 'mama'),
    ]);
    expect(claimed(d)).toEqual(['milch:papa', 'brot:papa', 'apfel:mama']);
  });
  it('checked items cannot be taken; nothing to take is a refusal, not a silent no-op', () => {
    const d = sequence(listed(), [(x) => checkShoppingItem(x, 'apfel', 'mama', NOW)]);
    refuses(
      d,
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['obst'] }, 'papa'),
      'nichts',
    );
    refuses(d, (x) => startShopping(x, { householdId: 'h1' }, 'papa'), 'nichts');
  });
  it('taking the same things twice changes nothing and is refused', () => {
    const d = succeeds(listed(), (x) =>
      startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
    );
    refuses(
      d,
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
      'nichts',
    );
  });
  it('unknown household', () => {
    refuses(
      listed(),
      (x) => startShopping(x, { householdId: 'zz', groupIds: ['rewe'] }, 'papa'),
      'Haushalt',
    );
  });
  it('ending gives the items back', () => {
    const d = sequence(listed(), [
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
      (x) => endShopping(x, 'papa'),
    ]);
    expect(claimed(d)).toEqual([]);
    refuses(d, (x) => endShopping(x, 'papa'), 'nichts übernommen');
  });
  it('ending only releases the own items', () => {
    const d = sequence(listed(), [
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['rewe'] }, 'papa'),
      (x) => startShopping(x, { householdId: 'h1', groupIds: ['obst'] }, 'mama'),
      (x) => endShopping(x, 'papa'),
    ]);
    expect(claimed(d)).toEqual(['apfel:mama']);
  });
});
