import {
  addHousehold,
  removeHousehold,
  renameHousehold,
} from '../../../src/logic/actions/households.ts';
import { task } from '../fixtures.ts';
import { family, refuses, succeeds } from './helpers.ts';

describe('addHousehold / renameHousehold', () => {
  it('adds and renames with trimming', () => {
    let data = succeeds(family(), (d) => addHousehold(d, { id: 'h3', name: ' Oma ' }));
    expect(data.households.at(-1)).toEqual({ id: 'h3', name: 'Oma' });
    data = succeeds(data, (d) => renameHousehold(d, 'h3', ' Omas Haus '));
    expect(data.households.at(-1)!.name).toBe('Omas Haus');
  });
  it('refuses duplicate/empty id, empty name, unknown household', () => {
    refuses(family(), (d) => addHousehold(d, { id: 'h1', name: 'x' }), 'schon vergeben');
    refuses(family(), (d) => addHousehold(d, { id: ' ', name: 'x' }), 'Kennung');
    refuses(family(), (d) => addHousehold(d, { id: 'h3', name: ' ' }), 'Name');
    refuses(family(), (d) => renameHousehold(d, 'zz', 'x'), 'gibt es nicht');
    refuses(family(), (d) => renameHousehold(d, 'h1', ' '), 'Name');
  });
});

describe('removeHousehold', () => {
  it('cascades memberships and exceptions of the household only', () => {
    const base = family();
    const data = {
      ...base,
      presence: {
        memberships: [
          { id: 'm1', personId: 'kind', householdId: 'h1', kind: 'primary' as const },
          { id: 'm2', personId: 'kind', householdId: 'h2', kind: 'occasional' as const },
        ],
        exceptions: [
          {
            id: 'e1',
            personId: 'kind',
            householdId: 'h1',
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'kind',
            createdAt: 1,
          },
          {
            id: 'e2',
            personId: 'kind',
            householdId: 'h2',
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'kind',
            createdAt: 2,
          },
          {
            id: 'e3',
            personId: 'kind',
            householdId: null,
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'kind',
            createdAt: 3,
          },
        ],
      },
    };
    const out = succeeds(data, (d) => removeHousehold(d, 'h1'));
    expect(out.households.map((h) => h.id)).toEqual(['h2']);
    expect(out.presence.memberships.map((m) => m.id)).toEqual(['m2']);
    expect(out.presence.exceptions.map((e) => e.id)).toEqual(['e2', 'e3']);
  });
  it('refuses an unknown household', () => {
    refuses(family(), (d) => removeHousehold(d, 'zz'), 'gibt es nicht');
  });
  it('refuses while a task, a meal or a shopping item belongs to it', () => {
    refuses(
      { ...family(), tasks: [task({ householdId: 'h1' })] },
      (d) => removeHousehold(d, 'h1'),
      'Aufgabe „Müll rausbringen“',
    );
    refuses(
      { ...family(), meals: [{ id: 'm', householdId: 'h1', day: '2026-01-01', slot: 'dinner' }] },
      (d) => removeHousehold(d, 'h1'),
      'Mahlzeit',
    );
    refuses(
      {
        ...family(),
        shoppingItems: [
          {
            id: 'i',
            householdId: 'h1',
            text: 'Brot',
            addedBy: 'mama',
            addedAt: '2026-01-01T10:00',
          },
        ],
      },
      (d) => removeHousehold(d, 'h1'),
      'Einkaufseintrag „Brot“',
    );
  });
});
