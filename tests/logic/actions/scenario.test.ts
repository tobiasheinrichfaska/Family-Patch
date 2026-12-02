// A patchwork family built only through actions; integrity is asserted after every single step.
import {
  addException,
  addHousehold,
  addPerson,
  addRegularMembership,
  addRelation,
  createGroup,
  endRelation,
  removePerson,
  revokeException,
  setPrimaryHousehold,
} from '../../../src/logic/actions/index.ts';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import { recipientsFor } from '../../../src/logic/permissions.ts';
import { allDerived } from '../../../src/logic/relations.ts';
import { whereabouts } from '../../../src/logic/presence.ts';
import { sequence } from './helpers.ts';

describe('patchwork scenario', () => {
  const data = sequence(emptyFamilyData(), [
    (d) =>
      createGroup(d, {
        name: 'Patchwork',
        owner: { id: 'mama', name: 'Mama' },
        device: { id: 'dm', name: 'Handy' },
      }),
    (d) => addPerson(d, { id: 'papa', name: 'Papa', role: 'adult', managedBy: [] }),
    (d) => addPerson(d, { id: 'kind', name: 'Kim', role: 'child', managedBy: ['mama'] }),
    (d) => addHousehold(d, { id: 'h-mama', name: 'Bei Mama' }),
    (d) => addHousehold(d, { id: 'h-papa', name: 'Bei Papa' }),
    // parents together first, then separated
    (d) => addRelation(d, { id: 'pt1', kind: 'partner', from: 'mama', to: 'papa' }),
    (d) =>
      addRelation(d, { id: 'pm', kind: 'parent_of', from: 'mama', to: 'kind', custodial: true }),
    (d) =>
      addRelation(d, { id: 'pp', kind: 'parent_of', from: 'papa', to: 'kind', custodial: true }),
    (d) => endRelation(d, 'pt1', '2026-01-31'),
    // new partners and a step sibling
    (d) => addPerson(d, { id: 'neu-m', name: 'Neuer Partner', role: 'adult', managedBy: [] }),
    (d) => addPerson(d, { id: 'neu-p', name: 'Neue Partnerin', role: 'adult', managedBy: [] }),
    (d) => addPerson(d, { id: 'stief', name: 'Stefan', role: 'child', managedBy: ['neu-p'] }),
    (d) =>
      addRelation(d, {
        id: 'pt2',
        kind: 'partner',
        from: 'mama',
        to: 'neu-m',
        validFrom: '2026-02-01',
      }),
    (d) =>
      addRelation(d, {
        id: 'pt3',
        kind: 'partner',
        from: 'papa',
        to: 'neu-p',
        validFrom: '2026-02-01',
      }),
    (d) =>
      addRelation(d, { id: 'ps', kind: 'parent_of', from: 'neu-p', to: 'stief', custodial: true }),
    // presence: primary + Wechselmodell cycle + holidays
    (d) => setPrimaryHousehold(d, { id: 'pr1', personId: 'kind', householdId: 'h-mama' }),
    (d) =>
      addRegularMembership(d, {
        id: 'wm',
        personId: 'kind',
        householdId: 'h-papa',
        rule: { type: 'cycle', anchor: '2026-02-02', lengthWeeks: 2, presentWeeks: [1] },
        validFrom: '2026-02-02',
      }),
    (d) =>
      addRegularMembership(d, {
        id: 'fe',
        personId: 'kind',
        householdId: 'h-papa',
        rule: { type: 'holidays', ranges: [{ from: '2026-08-01', to: '2026-08-15' }] },
      }),
    // the child enters an exception itself
    (d) =>
      addException(
        d,
        {
          id: 'ex1',
          personId: 'kind',
          householdId: 'h-papa',
          from: '2026-03-05',
          to: '2026-03-06',
          enteredBy: 'kind',
          createdAt: 1,
        },
        'kind',
      ),
  ]);

  it('derives the patchwork relations', () => {
    const derived = allDerived(data.persons, data.relations, '2026-03-01');
    expect(derived).toContainEqual({ from: 'kind', to: 'stief', kind: 'step_sibling' });
    expect(derived).toContainEqual({ from: 'neu-p', to: 'kind', kind: 'step_parent' });
  });

  it('plans the child: cycle week 0 mama, week 1 papa, holidays win, exception wins', () => {
    expect(whereabouts(data.presence, 'kind', '2026-02-03')).toMatchObject({
      householdId: 'h-mama',
    });
    expect(whereabouts(data.presence, 'kind', '2026-02-10')).toMatchObject({
      householdId: 'h-papa',
      source: 'rule',
    });
    expect(whereabouts(data.presence, 'kind', '2026-08-03')).toMatchObject({
      householdId: 'h-papa',
    });
    expect(whereabouts(data.presence, 'kind', '2026-03-05')).toMatchObject({
      source: 'exception',
      householdId: 'h-papa',
    });
  });

  it("notifies the guardians (not the child) about the child's exception", () => {
    const subject = data.persons.find((p) => p.id === 'kind')!;
    const to = recipientsFor('exception_by_child', {
      actorId: 'kind',
      subject,
      relations: data.relations,
      persons: data.persons,
    });
    expect(to.sort()).toEqual(['mama', 'papa']);
  });

  it('then revoking and removing people keeps integrity', () => {
    sequence(data, [
      (d) => revokeException(d, 'ex1', 'mama'),
      (d) => removePerson(d, 'stief'),
      (d) => removePerson(d, 'neu-p'),
      (d) => removePerson(d, 'kind'),
    ]);
  });
});
