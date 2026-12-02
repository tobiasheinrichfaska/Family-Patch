// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FamilyData, ShoppingItem } from '../../src/logic/model.ts';
import { resetHouseholdChoice } from '../../src/ui/householdChoice.ts';
import { GoShoppingPage } from '../../src/ui/pages/GoShoppingPage.tsx';
import { ShoppingArchivePage } from '../../src/ui/pages/ShoppingArchivePage.tsx';
import { ShoppingListPage } from '../../src/ui/pages/ShoppingListPage.tsx';
import { person } from '../logic/fixtures.ts';
import { mountPage, NOW, world } from './harness.tsx';

beforeEach(resetHouseholdChoice);
afterEach(cleanup);

const item = (id: string, text: string, extra: Partial<ShoppingItem> = {}): ShoppingItem => ({
  id,
  householdId: 'h1',
  text,
  addedBy: 'mama',
  addedAt: '2026-11-25T08:00',
  ...extra,
});

function shop(items: ShoppingItem[], withGroups = true): FamilyData {
  return {
    ...world(true),
    shoppingGroups: withGroups
      ? [
          { id: 'rewe', name: 'Rewe', kind: 'store' },
          { id: 'obst', name: 'Obst', kind: 'category' },
        ]
      : [],
    shoppingItems: items,
  };
}

const section = (name: string) => screen.getByRole('region', { name });

describe('ShoppingListPage', () => {
  it('shows open items by store, with quantity and a claim note', () => {
    mountPage(<ShoppingListPage />, {
      data: shop([
        item('a', 'Milch', { groupId: 'rewe', quantity: '2 l' }),
        item('b', 'Brot', { groupId: 'rewe', claimedBy: 'papa' }),
        item('c', 'Batterien'),
      ]),
    });
    const rewe = within(section('Rewe'));
    expect(rewe.getByRole('checkbox', { name: 'Milch (2 l)' })).toBeTruthy();
    expect(rewe.getByText('Papa besorgt das.')).toBeTruthy();
    expect(within(section('Sonstiges')).getByRole('checkbox', { name: 'Batterien' })).toBeTruthy();
  });

  it('adds an item with quantity and store, saves it with who and when', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, { data: shop([]) });
    expect(screen.getByText('Die Liste ist leer.')).toBeTruthy();
    await user.type(screen.getByLabelText('Was wird gebraucht?'), '  Milch ');
    await user.type(screen.getByLabelText('Menge (optional)'), '2 l');
    await user.selectOptions(screen.getByLabelText('Laden oder Kategorie (optional)'), 'Rewe');
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(saved().shoppingItems).toMatchObject([
      {
        householdId: 'h1',
        text: 'Milch',
        quantity: '2 l',
        groupId: 'rewe',
        addedBy: 'mama',
        addedAt: NOW,
      },
    ]);
    // the form is ready for the next item, the store stays chosen
    expect((screen.getByLabelText('Was wird gebraucht?') as HTMLInputElement).value).toBe('');
    expect(
      (screen.getByLabelText('Laden oder Kategorie (optional)') as HTMLSelectElement).value,
    ).toBe('rewe');
    expect(within(section('Rewe')).getByRole('checkbox', { name: 'Milch (2 l)' })).toBeTruthy();
  });

  it('checks an item off (who and when) and lists it under "Zuletzt abgehakt"', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, {
      data: shop([item('a', 'Milch')]),
      meId: 'kind',
    });
    await user.click(screen.getByRole('checkbox', { name: 'Milch' }));
    expect(saved().shoppingItems[0]).toMatchObject({ checkedBy: 'kind', checkedAt: NOW });
    const recent = within(section('Zuletzt abgehakt'));
    expect((recent.getByRole('checkbox', { name: 'Milch' }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(recent.getByText(/Abgehakt von Kind, 25\.11\.2026, 12:00/)).toBeTruthy();
  });

  it('undoes a check inside the 24 h window', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, {
      data: shop([item('a', 'Milch', { checkedBy: 'papa', checkedAt: '2026-11-25T09:00' })]),
    });
    await user.click(within(section('Zuletzt abgehakt')).getByRole('checkbox', { name: 'Milch' }));
    expect('checkedAt' in saved().shoppingItems[0]!).toBe(false);
    expect(screen.queryByRole('region', { name: 'Zuletzt abgehakt' })).toBeNull();
  });

  it('an item checked more than 24 h ago is not on the list any more', () => {
    mountPage(<ShoppingListPage />, {
      data: shop([item('a', 'Milch', { checkedBy: 'papa', checkedAt: '2026-11-24T11:59' })]),
    });
    expect(screen.queryByRole('checkbox', { name: 'Milch' })).toBeNull();
    expect(screen.getByText('Die Liste ist leer.')).toBeTruthy();
  });

  it('removes an item', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, { data: shop([item('a', 'Milch')]) });
    await user.click(screen.getByRole('button', { name: 'Milch löschen' }));
    expect(saved().shoppingItems).toEqual([]);
  });

  it('quick pick: archived texts come back with one tap, into the chosen store', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, {
      data: shop([item('old', 'Butter', { checkedBy: 'mama', checkedAt: '2026-11-20T10:00' })]),
    });
    const quick = within(screen.getByRole('group', { name: 'Schnellauswahl' }));
    await user.selectOptions(screen.getByLabelText('Laden oder Kategorie (optional)'), 'Rewe');
    await user.click(quick.getByRole('button', { name: 'Butter hinzufügen' }));
    expect(saved().shoppingItems.at(-1)).toMatchObject({
      text: 'Butter',
      groupId: 'rewe',
      addedAt: NOW,
    });
  });

  it('refuses a blank text in place and saves nothing', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<ShoppingListPage />, { data: shop([]) });
    await user.type(screen.getByLabelText('Was wird gebraucht?'), '   ');
    // the field is required, so reach the action's own refusal by submitting without the browser check
    (screen.getByRole('form', { name: 'Neuer Posten' }) as HTMLFormElement).noValidate = true;
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByRole('alert').textContent).toBe('Bitte sag, was gebraucht wird.');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('adds a store or category, refuses a name twice, removes it after asking', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, { data: shop([], false) });
    expect(screen.getByText(/Noch keine\./)).toBeTruthy();
    const form = within(screen.getByRole('form', { name: 'Laden oder Kategorie anlegen' }));
    await user.type(form.getByLabelText('Name'), 'Rewe');
    await user.click(form.getByRole('button', { name: 'Anlegen' }));
    expect(saved().shoppingGroups).toMatchObject([{ name: 'Rewe', kind: 'store' }]);
    await user.type(form.getByLabelText('Name'), 'rewe');
    await user.click(form.getByRole('button', { name: 'Anlegen' }));
    expect(screen.getByRole('alert').textContent).toBe('Es gibt schon „rewe“.');
    await user.click(screen.getByRole('button', { name: 'Rewe entfernen' }));
    // asked first: nothing removed yet
    expect(saved().shoppingGroups).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Rewe entfernen' }));
    expect(saved().shoppingGroups).toEqual([]);
  });

  it('removing a store keeps its items on the list under "Sonstiges"', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingListPage />, {
      data: shop([item('a', 'Milch', { groupId: 'rewe' })]),
    });
    await user.click(screen.getByRole('button', { name: 'Rewe entfernen' }));
    await user.click(screen.getByRole('button', { name: 'Rewe entfernen' }));
    expect(saved().shoppingItems[0]).not.toHaveProperty('groupId');
    expect(within(section('Sonstiges')).getByRole('checkbox', { name: 'Milch' })).toBeTruthy();
  });

  it('a guest sees the list but has no controls', () => {
    const d = shop([item('a', 'Milch')]);
    const data = { ...d, persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }] };
    mountPage(<ShoppingListPage />, { data, meId: 'gast' });
    expect((screen.getByRole('checkbox', { name: 'Milch' }) as HTMLInputElement).disabled).toBe(
      true,
    );
    expect(screen.queryByRole('button', { name: /löschen|Hinzufügen/ })).toBeNull();
    expect(screen.getByText(/nicht ändern/)).toBeTruthy();
  });

  it('opens on the household where the person is today and can switch', async () => {
    const user = userEvent.setup();
    const data = shop([item('a', 'Milch'), item('b', 'Bier', { householdId: 'h2' })]);
    mountPage(<ShoppingListPage />, { data, meId: 'papa' }); // papa's primary household is h2
    expect(screen.getByRole('checkbox', { name: 'Bier' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Milch' })).toBeNull();
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Mama');
    expect(screen.getByRole('checkbox', { name: 'Milch' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Bier' })).toBeNull();
  });

  it('without any household it says where to create one', () => {
    mountPage(<ShoppingListPage />, { data: { ...world(), households: [] } });
    expect(screen.getByText(/noch keinen Haushalt/)).toBeTruthy();
  });
});

describe('ShoppingArchivePage', () => {
  const archived = item('old', 'Butter', {
    groupId: 'rewe',
    quantity: '250 g',
    checkedBy: 'papa',
    checkedAt: '2026-11-20T10:00',
  });

  it('lists archived items with date and who bought', () => {
    mountPage(<ShoppingArchivePage />, { data: shop([archived, item('open', 'Milch')]) });
    expect(screen.getByText('Butter (250 g)')).toBeTruthy();
    expect(screen.getByText(/Gekauft: 20\.11\.2026, 10:00, abgehakt von Papa · Rewe/)).toBeTruthy();
    expect(screen.queryByText('Milch')).toBeNull();
  });

  it('puts an item on the list again, with quantity and store, as a new record', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<ShoppingArchivePage />, { data: shop([archived]) });
    await user.click(screen.getByRole('button', { name: 'Butter nochmal auf die Liste' }));
    expect(saved().shoppingItems).toHaveLength(2);
    expect(saved().shoppingItems[1]).toMatchObject({
      text: 'Butter',
      quantity: '250 g',
      groupId: 'rewe',
      addedBy: 'mama',
      addedAt: NOW,
    });
    expect('checkedAt' in saved().shoppingItems[1]!).toBe(false);
  });

  it('says so when there is nothing', () => {
    mountPage(<ShoppingArchivePage />, { data: shop([]) });
    expect(screen.getByText(/Noch nichts im Archiv/)).toBeTruthy();
  });
});

describe('GoShoppingPage', () => {
  const data = () =>
    shop([
      item('a', 'Milch', { groupId: 'rewe' }),
      item('b', 'Brot', { groupId: 'rewe' }),
      item('c', 'Äpfel', { groupId: 'obst' }),
      item('d', 'Batterien'),
    ]);
  const claimed = (items: ShoppingItem[], by: string) =>
    items.filter((i) => i.claimedBy === by).map((i) => i.id);

  it('takes everything from one store', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<GoShoppingPage />, { data: data(), meId: 'mama' });
    await user.click(screen.getByRole('button', { name: 'Alles aus Rewe übernehmen' }));
    expect(claimed(saved().shoppingItems, 'mama')).toEqual(['a', 'b']);
    const out = within(
      screen.getByRole('heading', { name: 'Du bist unterwegs' }).closest('section')!,
    );
    expect(out.getByRole('checkbox', { name: 'Milch' })).toBeTruthy();
    expect(out.getByRole('checkbox', { name: 'Brot' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Alles aus Rewe übernehmen' })).toBeNull();
  });

  it('takes the items without a store', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<GoShoppingPage />, { data: data(), meId: 'mama' });
    await user.click(screen.getByRole('button', { name: 'Alles aus Sonstiges übernehmen' }));
    expect(claimed(saved().shoppingItems, 'mama')).toEqual(['d']);
  });

  it('takes a hand-picked selection; the button waits for a choice', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<GoShoppingPage />, { data: data(), meId: 'mama' });
    const go = screen.getByRole('button', { name: 'Auswahl übernehmen' }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    await user.click(screen.getByRole('checkbox', { name: 'Milch' }));
    await user.click(screen.getByRole('checkbox', { name: 'Äpfel' }));
    expect(go.disabled).toBe(false);
    await user.click(go);
    expect(claimed(saved().shoppingItems, 'mama')).toEqual(['a', 'c']);
  });

  it('ticks items off on the way, then ends: the rest goes back', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<GoShoppingPage />, { data: data(), meId: 'mama' });
    await user.click(screen.getByRole('button', { name: 'Alles aus Rewe übernehmen' }));
    await user.click(screen.getByRole('checkbox', { name: 'Milch' }));
    expect(saved().shoppingItems[0]).toMatchObject({ checkedBy: 'mama', checkedAt: NOW });
    await user.click(screen.getByRole('button', { name: 'Einkauf beenden' }));
    expect(claimed(saved().shoppingItems, 'mama')).toEqual([]); // every claim ends ...
    expect(saved().shoppingItems[0]).toMatchObject({ checkedBy: 'mama' }); // ... the check stays
    expect(screen.queryByRole('heading', { name: 'Du bist unterwegs' })).toBeNull();
    // Brot is available again, Milch is checked and not offered
    expect(screen.getByRole('checkbox', { name: 'Brot' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Milch' })).toBeNull();
  });

  it('what others have taken is not offered again, but mentioned', () => {
    const d = shop([item('a', 'Milch', { claimedBy: 'papa' }), item('b', 'Brot')]);
    mountPage(<GoShoppingPage />, { data: d, meId: 'mama' });
    expect(screen.queryByRole('checkbox', { name: 'Milch' })).toBeNull();
    expect(screen.getByText('Papa besorgt schon 1 Posten.')).toBeTruthy();
  });

  it('says so when there is nothing to take', () => {
    mountPage(<GoShoppingPage />, { data: shop([]) });
    expect(screen.getByText('Es gibt gerade nichts zu übernehmen.')).toBeTruthy();
  });

  it('a guest cannot go shopping', () => {
    const d = data();
    const withGuest = {
      ...d,
      persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }],
    };
    mountPage(<GoShoppingPage />, { data: withGuest, meId: 'gast' });
    expect(screen.getByText(/nicht ändern/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /übernehmen/ })).toBeNull();
  });

  it('shows no promise about notifications', () => {
    mountPage(<GoShoppingPage />, { data: data(), meId: 'mama' });
    expect(document.body.textContent).not.toMatch(/Push|benachrichtig|informiert/i);
  });
});
