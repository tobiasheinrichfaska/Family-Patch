import { addException } from '../../../src/logic/actions/exceptions.ts';
import { revokeException } from '../../../src/logic/actions/exceptions.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { householdsView } from '../../../src/logic/views/householdsView.ts';
import { personsView } from '../../../src/logic/views/personsView.ts';
import { relationsView } from '../../../src/logic/views/relationsView.ts';
import { whereaboutsView } from '../../../src/logic/views/whereaboutsView.ts';
import { task } from '../fixtures.ts';
import { family, succeeds } from '../actions/helpers.ts';

const MON = '2026-11-23'; // a Monday
const SAT = '2026-11-28';

/** family() plus: kind lives at mama (primary), is at papa on Saturdays (weekday rule). */
function world(): FamilyData {
  const d = family();
  return {
    ...d,
    persons: d.persons.map((p) =>
      p.id === 'papa' ? { ...p, displayLabels: { kind: 'Bonus-Papa' } } : p,
    ),
    presence: {
      memberships: [
        { id: 'm1', personId: 'kind', householdId: 'h1', kind: 'primary' },
        {
          id: 'm2',
          personId: 'kind',
          householdId: 'h2',
          kind: 'regular',
          rule: { type: 'weekdays', days: [6, 7] },
          validFrom: '2026-01-01',
        },
        { id: 'm3', personId: 'mama', householdId: 'h1', kind: 'primary' },
        { id: 'm4', personId: 'papa', householdId: 'h2', kind: 'occasional' },
      ],
      exceptions: [],
    },
  };
}

describe('personsView', () => {
  const rows = personsView(world(), MON);
  const row = (id: string) => rows.find((r) => r.id === id)!;

  it('one row per person with role label and manager names', () => {
    expect(rows.map((r) => r.id)).toEqual(['mama', 'papa', 'kind']);
    expect(row('kind').roleLabel).toBe('Kind');
    expect(row('kind').managerNames).toEqual(['mama']);
    expect(row('mama').managerNames).toEqual([]);
  });

  it('derived relations in the first-person wording; displayLabels override wins', () => {
    expect(row('mama').relations.map((r) => r.text)).toContain('Elternteil von kind');
    expect(row('kind').relations.map((r) => r.text)).toContain('Kind von mama');
    const papa = row('papa').relations.filter((r) => r.otherId === 'kind');
    expect(papa).toHaveLength(1); // one overridden entry, not one per derived kind
    expect(papa[0]).toMatchObject({ overridden: true, text: 'Bonus-Papa von kind' });
  });

  it('whereabouts depend on the day', () => {
    expect(row('kind').where).toMatchObject({
      status: 'known',
      label: 'Bei Mama',
      source: 'primary',
    });
    const sat = personsView(world(), SAT).find((r) => r.id === 'kind')!;
    expect(sat.where).toMatchObject({ status: 'known', label: 'Bei Papa', source: 'rule' });
  });

  it('canRemove is a dry run of removePerson, with its German reason', () => {
    expect(row('kind').canRemove).toBe(true);
    expect(row('kind').removeReason).toBeNull();
    const withTask: FamilyData = { ...world(), tasks: [task({ creatorId: 'papa' })] };
    const r = personsView(withTask, MON).find((x) => x.id === 'papa')!;
    expect(r.canRemove).toBe(false);
    expect(r.removeReason).toContain('Ersteller');
  });

  it('a live exception entered for someone else blocks removal (reason names the count)', () => {
    const d = succeeds(world(), (x) =>
      addException(
        x,
        {
          id: 'e1',
          personId: 'kind',
          householdId: 'h2',
          from: MON,
          to: MON,
          enteredBy: 'mama',
          createdAt: 1,
        },
        'mama',
      ),
    );
    const mama = personsView(d, MON).find((r) => r.id === 'mama')!;
    expect(mama.canRemove).toBe(false);
    expect(mama.removeReason).toContain('hat noch 1 Anmeldung für andere eingetragen');
  });

  it('is empty for no persons and never mutates its input', () => {
    const before = JSON.stringify(world());
    personsView(world(), MON);
    expect(JSON.stringify(world())).toBe(before);
    expect(personsView({ ...world(), persons: [] }, MON)).toEqual([]);
  });
});

describe('householdsView', () => {
  const rows = householdsView(world(), SAT);
  const h = (id: string) => rows.find((r) => r.id === id)!;

  it('groups members by kind with readable rule text and validity', () => {
    expect(h('h1').members.primary.map((m) => m.name)).toEqual(['kind', 'mama']);
    expect(h('h2').members.occasional.map((m) => m.name)).toEqual(['papa']);
    const regular = h('h2').members.regular[0]!;
    expect(regular).toMatchObject({
      name: 'kind',
      ruleText: 'Sa, So',
      validityText: 'ab 01.01.2026',
    });
    expect(regular.activeOnDay).toBe(true);
    expect(h('h1').members.primary[0]!.ruleText).toBeNull();
    expect(h('h1').members.primary[0]!.validityText).toBe('unbefristet');
  });

  it('activeOnDay respects the validity', () => {
    const early = householdsView(world(), '2025-06-07');
    expect(early.find((r) => r.id === 'h2')!.members.regular[0]!.activeOnDay).toBe(false);
  });

  it('who is present on the day', () => {
    expect(h('h2').presentNames).toEqual(['kind']);
    expect(h('h1').presentNames).toEqual(['mama']);
    const mon = householdsView(world(), MON);
    expect(mon.find((r) => r.id === 'h1')!.presentNames).toEqual(['mama', 'kind']);
  });

  it('reports a conflict instead of choosing', () => {
    const d = world();
    d.presence.memberships.push({
      id: 'm9',
      personId: 'kind',
      householdId: 'h1',
      kind: 'regular',
      rule: { type: 'weekdays', days: [6] },
    });
    const rows2 = householdsView(d, SAT);
    expect(rows2.find((r) => r.id === 'h1')!.conflictNames).toEqual(['kind']);
    expect(rows2.find((r) => r.id === 'h2')!.conflictNames).toEqual(['kind']);
    expect(rows2.find((r) => r.id === 'h2')!.presentNames).toEqual([]);
  });

  it('canRemove is a dry run of removeHousehold', () => {
    expect(h('h1').canRemove).toBe(true);
    const withTask: FamilyData = { ...world(), tasks: [task({ householdId: 'h1' })] };
    const r = householdsView(withTask, SAT).find((x) => x.id === 'h1')!;
    expect(r.canRemove).toBe(false);
    expect(r.removeReason).toContain('Müll rausbringen');
  });
});

describe('relationsView', () => {
  it('lists the base edges with labels, custodial flag and validity', () => {
    const d = world();
    d.relations.push({
      id: 'pt',
      kind: 'partner',
      from: 'mama',
      to: 'papa',
      validTo: '2026-12-31',
    });
    const rows = relationsView(d);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({
      id: 'mama>kind',
      label: 'Elternteil von',
      text: 'mama: Elternteil von kind',
      custodial: true,
      validityText: 'unbefristet',
    });
    expect(rows[2]).toMatchObject({
      label: 'Partner/in von',
      custodial: false,
      validityText: 'bis 31.12.2026',
    });
  });
  it('a non-custodial parent edge is not custodial', () => {
    const d = world();
    d.relations = [{ id: 'x', kind: 'parent_of', from: 'mama', to: 'kind' }];
    expect(relationsView(d)[0]!.custodial).toBe(false);
  });
});

describe('whereaboutsView', () => {
  const withException = () =>
    succeeds(world(), (x) =>
      addException(
        x,
        {
          id: 'e1',
          personId: 'kind',
          householdId: 'h2',
          from: MON,
          to: MON,
          note: 'Geburtstag',
          enteredBy: 'mama',
          createdAt: 1,
        },
        'mama',
      ),
    );
  const row = (rows: ReturnType<typeof whereaboutsView>, id: string) =>
    rows.find((r) => r.personId === id)!;

  it('status, source and the deciding exception with who entered it', () => {
    const k = row(whereaboutsView(withException(), MON, 'mama'), 'kind');
    expect(k.where).toMatchObject({
      status: 'known',
      label: 'Bei Papa',
      source: 'exception',
      deviatesFromPlan: true,
    });
    expect(k.exception).toEqual({
      id: 'e1',
      note: 'Geburtstag',
      enteredById: 'mama',
      enteredByName: 'mama',
      from: MON,
      to: MON,
    });
    expect(row(whereaboutsView(withException(), MON, 'mama'), 'mama').exception).toBeNull();
  });

  it('away, conflict and unknown give their labels', () => {
    const d = world();
    d.presence.exceptions.push({
      id: 'e2',
      personId: 'mama',
      householdId: null,
      from: MON,
      to: MON,
      enteredBy: 'mama',
      createdAt: 1,
    });
    const rows = whereaboutsView(d, MON, 'mama');
    expect(row(rows, 'mama').where).toMatchObject({ status: 'away', label: 'Unterwegs' });
    expect(row(rows, 'papa').where).toMatchObject({ status: 'unknown', label: 'Unbekannt' });
    d.presence.memberships.push(
      { id: 'a', personId: 'papa', householdId: 'h1', kind: 'primary' },
      { id: 'b', personId: 'papa', householdId: 'h2', kind: 'primary' },
    );
    expect(row(whereaboutsView(d, MON, 'mama'), 'papa').where).toMatchObject({
      status: 'conflict',
      label: 'Unklar: Bei Mama oder Bei Papa',
      conflictHouseholdIds: ['h1', 'h2'],
    });
  });

  it('canEnterException follows permissions: guardian yes, other adult no, child only own', () => {
    const rows = whereaboutsView(world(), MON, 'kind');
    expect(row(rows, 'kind').canEnterException).toBe(true);
    expect(row(rows, 'mama').canEnterException).toBe(false);
    const asMama = whereaboutsView(world(), MON, 'mama');
    expect(row(asMama, 'kind').canEnterException).toBe(true);
    expect(row(asMama, 'papa').canEnterException).toBe(false);
  });

  it('canRevoke follows the revoke rule; nothing to revoke without an exception', () => {
    const d = withException();
    expect(row(whereaboutsView(d, MON, 'mama'), 'kind').canRevoke).toBe(true); // entered it
    expect(row(whereaboutsView(d, MON, 'papa'), 'kind').canRevoke).toBe(true); // custodial parent
    expect(row(whereaboutsView(d, MON, 'kind'), 'kind').canRevoke).toBe(false); // child, not enterer
    expect(row(whereaboutsView(d, MON, 'mama'), 'mama').canRevoke).toBe(false);
  });

  it('a revoked exception no longer decides', () => {
    const d = succeeds(withException(), (x) => revokeException(x, 'e1', 'mama'));
    const k = row(whereaboutsView(d, MON, 'mama'), 'kind');
    expect(k.exception).toBeNull();
    expect(k.where.source).toBe('primary');
    expect(k.canRevoke).toBe(false);
  });

  it('without a known me nothing is allowed', () => {
    for (const me of [null, 'nobody']) {
      for (const r of whereaboutsView(withException(), MON, me)) {
        expect(r.canEnterException).toBe(false);
        expect(r.canRevoke).toBe(false);
      }
    }
  });
});
