import { addPerson, removePerson, updatePerson } from '../../../src/logic/actions/persons.ts';
import { revokeException } from '../../../src/logic/actions/exceptions.ts';
import { checkIntegrity } from '../../../src/logic/integrity.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import { task } from '../fixtures.ts';
import { family, refuses, succeeds } from './helpers.ts';

const newKid = { id: 'k2', name: ' Ben ', role: 'child' as const, managedBy: ['mama'] };

describe('addPerson', () => {
  it('adds a trimmed person and dedupes managers', () => {
    const data = succeeds(family(), (d) =>
      addPerson(d, { ...newKid, managedBy: ['mama', 'mama'] }),
    );
    expect(data.persons.at(-1)).toEqual({
      id: 'k2',
      name: 'Ben',
      role: 'child',
      managedBy: ['mama'],
    });
  });
  it('refuses duplicate id, empty id, empty name, unknown role', () => {
    refuses(family(), (d) => addPerson(d, { ...newKid, id: 'kind' }), 'schon vergeben');
    refuses(family(), (d) => addPerson(d, { ...newKid, id: ' ' }), 'Kennung');
    refuses(family(), (d) => addPerson(d, { ...newKid, name: ' ' }), 'Name');
    refuses(family(), (d) => addPerson(d, { ...newKid, role: 'dog' as never }), 'Unbekannte Rolle');
  });
  it('refuses unknown, non-adult and self managers', () => {
    refuses(family(), (d) => addPerson(d, { ...newKid, managedBy: ['x'] }), 'gibt es nicht');
    refuses(family(), (d) => addPerson(d, { ...newKid, managedBy: ['kind'] }), 'nicht erwachsen');
    refuses(family(), (d) => addPerson(d, { ...newKid, managedBy: ['k2'] }), 'nicht selbst');
  });
  it('the first person of an empty group must be an adult', () => {
    refuses(
      emptyFamilyData(),
      (d) => addPerson(d, { ...newKid, managedBy: [] }),
      'muss erwachsen sein',
    );
    succeeds(emptyFamilyData(), (d) =>
      addPerson(d, { id: 'a', name: 'A', role: 'adult', managedBy: [] }),
    );
  });
  it('a child without a manager is allowed', () => {
    succeeds(family(), (d) => addPerson(d, { ...newKid, managedBy: [] }));
  });
});

describe('updatePerson', () => {
  it('changes name, role and managers', () => {
    let data = succeeds(family(), (d) => updatePerson(d, 'kind', { name: ' Kim ' }));
    expect(data.persons.find((p) => p.id === 'kind')!.name).toBe('Kim');
    data = succeeds(data, (d) => updatePerson(d, 'kind', { role: 'guest' }));
    data = succeeds(data, (d) => updatePerson(d, 'kind', { managedBy: ['papa', 'mama'] }));
    expect(data.persons.find((p) => p.id === 'kind')).toMatchObject({
      role: 'guest',
      managedBy: ['papa', 'mama'],
    });
  });
  it('refuses unknown person, empty name, unknown role, bad managers', () => {
    refuses(family(), (d) => updatePerson(d, 'x', { name: 'A' }), 'gibt es nicht');
    refuses(family(), (d) => updatePerson(d, 'kind', { name: ' ' }), 'Name');
    refuses(family(), (d) => updatePerson(d, 'kind', { role: 'x' as never }), 'Unbekannte Rolle');
    refuses(family(), (d) => updatePerson(d, 'kind', { managedBy: ['kind'] }), 'nicht selbst');
    refuses(family(), (d) => updatePerson(d, 'kind', { managedBy: ['nobody'] }), 'gibt es nicht');
  });
  it('refuses demoting the last adult, allows it when another adult exists', () => {
    const one: FamilyData = { ...family(), persons: [family().persons[0]!], relations: [] };
    refuses(one, (d) => updatePerson(d, 'mama', { role: 'child' }), 'letzte erwachsene');
    const kidless = {
      ...family(),
      persons: family().persons.map((p) => ({ ...p, managedBy: [] })),
    };
    succeeds(kidless, (d) => updatePerson(d, 'papa', { role: 'guest' }));
  });
  it('refuses demoting an adult who still manages someone', () => {
    refuses(family(), (d) => updatePerson(d, 'mama', { role: 'child' }), 'verwaltet noch');
  });
  it('promoting a child to adult is fine', () => {
    succeeds(family(), (d) => updatePerson(d, 'kind', { role: 'adult' }));
  });
});

describe('removePerson', () => {
  it('refuses an unknown person and the last adult', () => {
    refuses(family(), (d) => removePerson(d, 'x'), 'gibt es nicht');
    const one: FamilyData = { ...family(), persons: [family().persons[0]!], relations: [] };
    refuses(one, (d) => removePerson(d, 'mama'), 'letzte erwachsene');
  });

  it('removes an adult when another adult remains (managedBy of others is cleaned)', () => {
    const data = succeeds(family(), (d) => removePerson(d, 'mama'));
    expect(data.persons.find((p) => p.id === 'kind')!.managedBy).toEqual([]);
  });

  it('cascades devices, relations, memberships, exceptions (subject and enteredBy), signups, labels', () => {
    const base = family();
    const full: FamilyData = {
      ...base,
      persons: base.persons.map((p) =>
        p.id === 'papa' ? { ...p, displayLabels: { kind: 'Mein Schatz', mama: 'Ex' } } : p,
      ),
      devices: [...base.devices, { id: 'd-kind', personId: 'kind', name: 'Tablet' }],
      presence: {
        memberships: [
          { id: 'm1', personId: 'kind', householdId: 'h1', kind: 'primary' },
          { id: 'm2', personId: 'mama', householdId: 'h1', kind: 'primary' },
        ],
        exceptions: [
          {
            id: 'e1',
            personId: 'kind',
            householdId: 'h2',
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'kind',
            createdAt: 1,
          },
          {
            id: 'e2',
            personId: 'papa',
            householdId: null,
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'kind',
            createdAt: 2,
            revoked: true,
          },
          {
            id: 'e3',
            personId: 'papa',
            householdId: null,
            from: '2026-02-01',
            to: '2026-02-02',
            enteredBy: 'mama',
            createdAt: 3,
          },
        ],
      },
      meals: [{ id: 'ml', householdId: 'h1', day: '2026-01-01', slot: 'dinner' }],
      signups: [
        { mealId: 'ml', personId: 'kind', answer: 'yes', guests: 0 },
        { mealId: 'ml', personId: 'papa', answer: 'no', guests: 0 },
      ],
    };
    expect(checkIntegrity(full)).toEqual([]);
    const data = succeeds(full, (d) => removePerson(d, 'kind'));
    expect(data.devices.map((d) => d.id)).toEqual(['d-mama']);
    expect(data.relations.map((r) => r.id)).toEqual([]);
    expect(data.presence.memberships.map((m) => m.id)).toEqual(['m2']);
    expect(data.presence.exceptions.map((e) => e.id)).toEqual(['e3']);
    expect(data.signups.map((s) => s.personId)).toEqual(['papa']);
    expect(data.persons.find((p) => p.id === 'papa')!.displayLabels).toEqual({ mama: 'Ex' });
  });

  it('refuses while the person entered a live exception for someone else, naming the count', () => {
    const exc = (id: string, createdAt: number, extra: object = {}) => ({
      id,
      personId: 'papa',
      householdId: null,
      from: '2026-01-01',
      to: '2026-01-02',
      enteredBy: 'mama',
      createdAt,
      ...extra,
    });
    const one: FamilyData = {
      ...family(),
      presence: { memberships: [], exceptions: [exc('a', 1)] },
    };
    refuses(
      one,
      (d) => removePerson(d, 'mama'),
      '„mama“ hat noch 1 Anmeldung für andere eingetragen. Bitte zuerst zurücknehmen.',
    );
    const two: FamilyData = {
      ...family(),
      presence: {
        memberships: [],
        exceptions: [exc('a', 1), exc('b', 2), exc('c', 3, { revoked: true })],
      },
    };
    refuses(two, (d) => removePerson(d, 'mama'), 'hat noch 2 Anmeldungen für andere');
    // after revoking them the removal works and nothing dangles
    const done = succeeds(two, (d) => {
      const r1 = revokeException(d, 'a', 'mama');
      if (!r1.ok) return r1;
      const r2 = revokeException(r1.value, 'b', 'mama');
      return r2.ok ? removePerson(r2.value, 'mama') : r2;
    });
    expect(done.presence.exceptions).toEqual([]);
  });

  it('exceptions about the removed person go with them even when others entered them', () => {
    const data: FamilyData = {
      ...family(),
      presence: {
        memberships: [],
        exceptions: [
          {
            id: 'x',
            personId: 'kind',
            householdId: 'h1',
            from: '2026-01-01',
            to: '2026-01-02',
            enteredBy: 'mama',
            createdAt: 1,
          },
        ],
      },
    };
    expect(succeeds(data, (d) => removePerson(d, 'kind')).presence.exceptions).toEqual([]);
  });

  it('refuses while a task references the person, naming the role', () => {
    const withTask = (extra: object) => ({ ...family(), tasks: [task(extra)] });
    refuses(
      withTask({}),
      (d) => removePerson(d, 'mama'),
      'Ersteller der Aufgabe „Müll rausbringen“',
    );
    refuses(
      withTask({ creatorId: 'papa', assigneeId: 'kind' }),
      (d) => removePerson(d, 'kind'),
      'Bearbeiter',
    );
    refuses(
      withTask({ creatorId: 'papa', assignment: { mode: 'assigned', personId: 'kind' } }),
      (d) => removePerson(d, 'kind'),
      'Zugewiesen an',
    );
    refuses(
      withTask({ creatorId: 'papa', assignment: { mode: 'group', personIds: ['kind'] } }),
      (d) => removePerson(d, 'kind'),
      'Zugewiesen an',
    );
    refuses(
      withTask({ creatorId: 'papa', review: { mode: 'person', personId: 'kind' } }),
      (d) => removePerson(d, 'kind'),
      'Prüfer',
    );
    refuses(
      withTask({ creatorId: 'papa', rotation: ['kind'] }),
      (d) => removePerson(d, 'kind'),
      'Reihenfolge',
    );
    refuses(
      withTask({ creatorId: 'papa', rejection: { reason: 'x', by: 'kind' } }),
      (d) => removePerson(d, 'kind'),
      'Ablehnender',
    );
    refuses(
      withTask({
        creatorId: 'papa',
        reminders: [{ personId: 'kind', time: { type: 'before_due', minutes: 5 }, target: 'all' }],
      }),
      (d) => removePerson(d, 'kind'),
      'Erinnerter',
    );
  });

  it('refuses while a meal has the person as cook', () => {
    const data = {
      ...family(),
      meals: [{ id: 'ml', householdId: 'h1', day: '2026-01-01', slot: 'dinner', cookId: 'kind' }],
    };
    refuses(data, (d) => removePerson(d, 'kind'), 'kocht');
  });

  it('refuses while a shopping item references the person (added, checked, claimed)', () => {
    const item = {
      id: 'i',
      householdId: 'h1',
      text: 'Milch',
      addedBy: 'mama',
      addedAt: '2026-01-01T10:00',
    };
    for (const extra of [{ addedBy: 'kind' }, { checkedBy: 'kind' }, { claimedBy: 'kind' }]) {
      refuses(
        { ...family(), shoppingItems: [{ ...item, ...extra }] },
        (d) => removePerson(d, 'kind'),
        'Einkaufseintrag „Milch“',
      );
    }
  });
});
