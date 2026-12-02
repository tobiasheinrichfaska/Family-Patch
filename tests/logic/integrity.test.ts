import {
  checkIntegrity,
  findPrimaryOverlap,
  rangesOverlap,
  taskPersonRefs,
} from '../../src/logic/integrity.ts';
import { emptyFamilyData } from '../../src/logic/data.ts';
import type { FamilyData } from '../../src/logic/model.ts';
import { family } from './actions/helpers.ts';
import { partnerOf, task } from './fixtures.ts';

/** A valid family that uses every collection and every reference once. */
function full(): FamilyData {
  const base = family();
  return {
    ...base,
    devices: [...base.devices, { id: 'd-kind', personId: 'kind', name: 'Tablet' }],
    relations: [...base.relations, partnerOf('mama', 'papa')],
    presence: {
      memberships: [
        { id: 'm1', personId: 'kind', householdId: 'h1', kind: 'primary' },
        {
          id: 'm2',
          personId: 'kind',
          householdId: 'h2',
          kind: 'regular',
          rule: { type: 'weekdays', days: [5] },
        },
        { id: 'm3', personId: 'kind', householdId: 'h2', kind: 'occasional' },
      ],
      exceptions: [
        {
          id: 'e1',
          personId: 'kind',
          householdId: 'h2',
          from: '2026-03-01',
          to: '2026-03-02',
          enteredBy: 'kind',
          createdAt: 1,
        },
      ],
    },
    tasks: [
      task({
        creatorId: 'mama',
        assigneeId: 'kind',
        householdId: 'h1',
        assignment: { mode: 'group', personIds: ['kind', 'papa'] },
        review: { mode: 'person', personId: 'papa' },
        rotation: ['kind', 'papa'],
        rejection: { reason: 'x', by: 'papa' },
        reminders: [
          {
            personId: 'kind',
            time: { type: 'before_due', minutes: 5 },
            target: 'this',
            deviceId: 'd-kind',
          },
        ],
      }),
    ],
    shoppingGroups: [{ id: 'sg', name: 'Obst', kind: 'category' }],
    shoppingItems: [
      {
        id: 'i1',
        householdId: 'h1',
        text: 'Milch',
        groupId: 'sg',
        addedBy: 'mama',
        addedAt: '2026-01-01T10:00',
        checkedBy: 'papa',
        checkedAt: '2026-01-01T11:00',
        claimedBy: 'kind',
      },
    ],
    meals: [{ id: 'ml', householdId: 'h1', day: '2026-01-01', slot: 'dinner', cookId: 'mama' }],
    signups: [{ mealId: 'ml', personId: 'kind', answer: 'yes', guests: 0 }],
  };
}

const problems = (mutate: (d: FamilyData) => void): string[] => {
  const d = structuredClone(full());
  mutate(d);
  return checkIntegrity(d);
};
const expectProblem = (mutate: (d: FamilyData) => void, text: string | RegExp) => {
  const list = problems(mutate);
  expect(list.length).toBeGreaterThan(0);
  expect(list.join('\n')).toMatch(text instanceof RegExp ? text : new RegExp(text));
};

describe('checkIntegrity: valid data', () => {
  it('empty data and the full sample are fine', () => {
    expect(checkIntegrity(emptyFamilyData())).toEqual([]);
    expect(checkIntegrity(full())).toEqual([]);
  });
});

describe('checkIntegrity: dangling references (one case each)', () => {
  it('Person.managedBy', () =>
    expectProblem(
      (d) => (d.persons[2]!.managedBy = ['zz']),
      /verwaltet von unbekannter Person „zz“/,
    ));
  it('Person.managedBy must be an adult', () =>
    expectProblem(
      (d) =>
        (d.persons[2]!.managedBy = ['kind2']) &&
        d.persons.push({ id: 'kind2', name: 'K2', role: 'child', managedBy: [] }),
      /nicht erwachsen/,
    ));
  it('Person.managedBy self', () =>
    expectProblem((d) => (d.persons[2]!.managedBy = ['kind']), /sich selbst/));
  it('Person.displayLabels key', () =>
    expectProblem((d) => (d.persons[0]!.displayLabels = { zz: 'x' }), /unbekannte Person „zz“/));
  it('Device.personId', () =>
    expectProblem((d) => (d.devices[0]!.personId = 'zz'), /Gerät „d-mama“: unbekannte Person/));
  it('Relation.from', () =>
    expectProblem(
      (d) => (d.relations[0]!.from = 'zz'),
      /Beziehung „mama>kind“: unbekannte Person „zz“/,
    ));
  it('Relation.to', () =>
    expectProblem(
      (d) => (d.relations[0]!.to = 'zz'),
      /Beziehung „mama>kind“: unbekannte Person „zz“/,
    ));
  it('Membership.personId', () =>
    expectProblem(
      (d) => (d.presence.memberships[0]!.personId = 'zz'),
      /Zugehörigkeit „m1“: unbekannte Person/,
    ));
  it('Membership.householdId', () =>
    expectProblem(
      (d) => (d.presence.memberships[0]!.householdId = 'zz'),
      /Zugehörigkeit „m1“: unbekannter Haushalt/,
    ));
  it('PresenceException.personId', () =>
    expectProblem(
      (d) => (d.presence.exceptions[0]!.personId = 'zz'),
      /Anmeldung „e1“: unbekannte Person/,
    ));
  it('PresenceException.householdId (non-null)', () =>
    expectProblem(
      (d) => (d.presence.exceptions[0]!.householdId = 'zz'),
      /Anmeldung „e1“: unbekannter Haushalt/,
    ));
  it('PresenceException.householdId null is fine', () =>
    expect(problems((d) => (d.presence.exceptions[0]!.householdId = null))).toEqual([]));
  it('PresenceException.enteredBy', () =>
    expectProblem(
      (d) => (d.presence.exceptions[0]!.enteredBy = 'zz'),
      /Anmeldung „e1“: unbekannte Person/,
    ));
  it('Task.creatorId', () =>
    expectProblem((d) => (d.tasks[0]!.creatorId = 'zz'), /\(Ersteller\): unbekannte Person/));
  it('Task.assigneeId', () =>
    expectProblem((d) => (d.tasks[0]!.assigneeId = 'zz'), /\(Bearbeiter\)/));
  it('Task.householdId', () =>
    expectProblem((d) => (d.tasks[0]!.householdId = 'zz'), /Aufgabe „t1“: unbekannter Haushalt/));
  it('Task.assignment (assigned)', () =>
    expectProblem(
      (d) => (d.tasks[0]!.assignment = { mode: 'assigned', personId: 'zz' }),
      /\(Zugewiesen an\)/,
    ));
  it('Task.assignment (group)', () =>
    expectProblem(
      (d) => (d.tasks[0]!.assignment = { mode: 'group', personIds: ['kind', 'zz'] }),
      /\(Zugewiesen an\)/,
    ));
  it('Task.review person', () =>
    expectProblem((d) => (d.tasks[0]!.review = { mode: 'person', personId: 'zz' }), /\(Prüfer\)/));
  it('Task.rotation', () =>
    expectProblem((d) => (d.tasks[0]!.rotation = ['zz']), /\(Reihenfolge\)/));
  it('Task.rejection.by', () =>
    expectProblem((d) => (d.tasks[0]!.rejection = { reason: 'x', by: 'zz' }), /\(Ablehnender\)/));
  it('Task.reminders[].personId', () =>
    expectProblem((d) => (d.tasks[0]!.reminders[0]!.personId = 'zz'), /\(Erinnerter\)/));
  it('Task.reminders[].deviceId', () =>
    expectProblem(
      (d) => (d.tasks[0]!.reminders[0]!.deviceId = 'zz'),
      /\(Erinnerung\): unbekanntes Gerät „zz“/,
    ));
  it('ShoppingItem.householdId', () =>
    expectProblem(
      (d) => (d.shoppingItems[0]!.householdId = 'zz'),
      /Einkaufseintrag „i1“: unbekannter Haushalt/,
    ));
  it('ShoppingItem.groupId', () =>
    expectProblem((d) => (d.shoppingItems[0]!.groupId = 'zz'), /unbekannte Gruppe „zz“/));
  it('ShoppingItem.addedBy', () =>
    expectProblem(
      (d) => (d.shoppingItems[0]!.addedBy = 'zz'),
      /Einkaufseintrag „i1“: unbekannte Person/,
    ));
  it('ShoppingItem.checkedBy', () =>
    expectProblem(
      (d) => (d.shoppingItems[0]!.checkedBy = 'zz'),
      /Einkaufseintrag „i1“: unbekannte Person/,
    ));
  it('ShoppingItem.claimedBy', () =>
    expectProblem(
      (d) => (d.shoppingItems[0]!.claimedBy = 'zz'),
      /Einkaufseintrag „i1“: unbekannte Person/,
    ));
  it('Meal.householdId', () =>
    expectProblem((d) => (d.meals[0]!.householdId = 'zz'), /Mahlzeit „ml“: unbekannter Haushalt/));
  it('Meal.cookId', () =>
    expectProblem((d) => (d.meals[0]!.cookId = 'zz'), /Mahlzeit „ml“ \(Koch\)/));
  it('Signup.mealId', () =>
    expectProblem((d) => (d.signups[0]!.mealId = 'zz'), /unbekannte Mahlzeit „zz“/));
  it('Signup.personId', () =>
    expectProblem((d) => (d.signups[0]!.personId = 'zz'), /Zusage „ml\/zz“: unbekannte Person/));
});

describe('checkIntegrity: invariants', () => {
  it('unique ids per collection', () => {
    expectProblem(
      (d) => d.persons.push({ ...d.persons[0]! }),
      /Personen: Kennung „mama“ kommt doppelt/,
    );
    expectProblem((d) => d.devices.push({ ...d.devices[0]! }), /Geräte: Kennung/);
    expectProblem((d) => d.relations.push({ ...d.relations[0]! }), /Beziehungen: Kennung/);
    expectProblem((d) => d.households.push({ ...d.households[0]! }), /Haushalte: Kennung/);
    expectProblem(
      (d) => d.presence.memberships.push({ ...d.presence.memberships[2]! }),
      /Zugehörigkeiten: Kennung/,
    );
    expectProblem(
      (d) => d.presence.exceptions.push({ ...d.presence.exceptions[0]! }),
      /Anmeldungen: Kennung/,
    );
    expectProblem((d) => d.tasks.push({ ...d.tasks[0]! }), /Aufgaben: Kennung/);
    expectProblem(
      (d) => d.shoppingGroups.push({ ...d.shoppingGroups[0]! }),
      /Einkaufsgruppen: Kennung/,
    );
    expectProblem(
      (d) => d.shoppingItems.push({ ...d.shoppingItems[0]! }),
      /Einkaufseinträge: Kennung/,
    );
    expectProblem((d) => d.meals.push({ ...d.meals[0]! }), /Mahlzeiten: Kennung/);
    expectProblem((d) => d.signups.push({ ...d.signups[0]! }), /Zusagen: Kennung/);
  });
  it('empty ids and names', () => {
    expectProblem((d) => (d.persons[0]!.id = ' '), /leere Kennung/);
    expectProblem((d) => (d.persons[0]!.name = ' '), /Name ist leer/);
    expectProblem((d) => (d.households[0]!.name = ''), /Haushalt „h1“: Name ist leer/);
  });
  it('at least one adult once the group has persons', () => {
    expectProblem(
      (d) => d.persons.forEach((p) => ((p.role = 'child'), (p.managedBy = []))),
      /keine erwachsene Person/,
    );
    expect(checkIntegrity({ ...emptyFamilyData() })).toEqual([]);
  });
  it('no self relation', () =>
    expectProblem((d) => (d.relations[0]!.to = 'mama'), /mit sich selbst/));
  it('unknown relation kind', () =>
    expectProblem((d) => (d.relations[0]!.kind = 'x' as never), /unbekannte Art/));
  it('custodial only on parent_of', () =>
    expectProblem((d) => (d.relations[2]!.custodial = true), /nur bei Eltern-Kind/));
  it('relation validFrom <= validTo and valid dates', () => {
    expectProblem(
      (d) => ((d.relations[0]!.validFrom = '2026-05-02'), (d.relations[0]!.validTo = '2026-05-01')),
      /Beziehung „mama>kind“: „von“ liegt nach „bis“/,
    );
    expectProblem(
      (d) => (d.relations[0]!.validFrom = '2026-02-30'),
      /„von“ ist kein gültiges Datum/,
    );
    expectProblem((d) => (d.relations[0]!.validTo = 'x'), /„bis“ ist kein gültiges Datum/);
  });
  it('duplicate relation (partner unordered)', () => {
    expectProblem(
      (d) => d.relations.push({ id: 'dup', kind: 'parent_of', from: 'mama', to: 'kind' }),
      /doppelt vorhanden/,
    );
    expectProblem(
      (d) => d.relations.push({ id: 'dup', kind: 'partner', from: 'papa', to: 'mama' }),
      /doppelt vorhanden/,
    );
  });
  it('no parent_of cycle (direct and long)', () => {
    expectProblem(
      (d) => d.relations.push({ id: 'back', kind: 'parent_of', from: 'kind', to: 'mama' }),
      /Kreis/,
    );
    expectProblem(
      (d) =>
        d.relations.push(
          { id: 'b1', kind: 'parent_of', from: 'kind', to: 'papa' },
          { id: 'b2', kind: 'parent_of', from: 'papa', to: 'mama' },
          { id: 'b3', kind: 'parent_of', from: 'mama', to: 'kind' },
        ),
      /Kreis/,
    );
  });
  it('a partner loop is not a cycle', () =>
    expect(
      problems((d) => d.relations.push({ id: 'x', kind: 'partner', from: 'kind', to: 'papa' })),
    ).toEqual([]));
  it('membership validity range', () =>
    expectProblem(
      (d) => (
        (d.presence.memberships[2]!.validFrom = '2026-02-02'),
        (d.presence.memberships[2]!.validTo = '2026-02-01')
      ),
      /Zugehörigkeit „m3“: „von“ liegt nach/,
    ));
  it('regular membership needs a valid rule; other kinds have none', () => {
    expectProblem((d) => delete d.presence.memberships[1]!.rule, /ohne Regel/);
    expectProblem(
      (d) => (d.presence.memberships[1]!.rule = { type: 'weekdays', days: [9] }),
      /zwischen 1/,
    );
    expectProblem(
      (d) => (d.presence.memberships[2]!.rule = { type: 'weekdays', days: [1] }),
      /nicht regelmäßig/,
    );
  });
  it('two overlapping primary memberships of one person', () => {
    expectProblem(
      (d) =>
        d.presence.memberships.push({
          id: 'm9',
          personId: 'kind',
          householdId: 'h2',
          kind: 'primary',
        }),
      /überlappende Hauptwohnungen/,
    );
  });
  it('non-overlapping primaries and primaries of different persons are fine', () => {
    expect(
      problems((d) => {
        d.presence.memberships[0]!.validTo = '2026-02-28';
        d.presence.memberships.push({
          id: 'm9',
          personId: 'kind',
          householdId: 'h2',
          kind: 'primary',
          validFrom: '2026-03-01',
        });
        d.presence.memberships.push({
          id: 'm10',
          personId: 'mama',
          householdId: 'h1',
          kind: 'primary',
        });
      }),
    ).toEqual([]);
  });
  it('exception from <= to and valid dates', () => {
    expectProblem(
      (d) => (
        (d.presence.exceptions[0]!.from = '2026-03-05'),
        (d.presence.exceptions[0]!.to = '2026-03-01')
      ),
      /Anmeldung „e1“: „von“ liegt nach „bis“/,
    );
    expectProblem((d) => (d.presence.exceptions[0]!.to = '2026-02-30'), /ungültiges Datum/);
  });
});

describe('integrity helpers', () => {
  it('rangesOverlap handles open and closed bounds, touching days', () => {
    expect(rangesOverlap({}, {})).toBe(true);
    expect(rangesOverlap({ validTo: '2026-01-01' }, { validFrom: '2026-01-01' })).toBe(true);
    expect(rangesOverlap({ validTo: '2026-01-01' }, { validFrom: '2026-01-02' })).toBe(false);
    expect(rangesOverlap({ validFrom: '2026-01-02' }, { validTo: '2026-01-01' })).toBe(false);
  });
  it('findPrimaryOverlap returns the pair or null', () => {
    const m = (id: string, personId: string, kind: 'primary' | 'regular' = 'primary') => ({
      id,
      personId,
      householdId: 'h1',
      kind,
    });
    expect(findPrimaryOverlap([m('a', 'p'), m('b', 'q'), m('c', 'p', 'regular')])).toBeNull();
    expect(findPrimaryOverlap([m('a', 'p'), m('b', 'p')])).toEqual(['a', 'b']);
  });
  it('taskPersonRefs lists every role', () => {
    const roles = taskPersonRefs(full().tasks[0]!).map((r) => r.role);
    expect(roles).toEqual([
      'Ersteller',
      'Bearbeiter',
      'Zugewiesen an',
      'Zugewiesen an',
      'Prüfer',
      'Reihenfolge',
      'Reihenfolge',
      'Ablehnender',
      'Erinnerter',
    ]);
    expect(taskPersonRefs(task()).map((r) => r.role)).toEqual(['Ersteller']);
  });
});
