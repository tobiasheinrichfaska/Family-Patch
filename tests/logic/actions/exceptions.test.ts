import {
  addException,
  canRevokeException,
  nextCreatedAt,
  revokeException,
} from '../../../src/logic/actions/exceptions.ts';
import { whereabouts } from '../../../src/logic/presence.ts';
import { family, refuses, succeeds } from './helpers.ts';

const exc = (over: object = {}) => ({
  id: 'e1',
  personId: 'kind',
  householdId: 'h2' as string | null,
  from: '2026-03-01',
  to: '2026-03-03',
  enteredBy: 'kind',
  createdAt: 1,
  ...over,
});

describe('addException', () => {
  it('a child enters one for themselves; trimmed note; revoked not set', () => {
    const d = succeeds(family(), (x) => addException(x, exc({ note: '  Geburtstag ' }), 'kind'));
    expect(d.presence.exceptions[0]).toEqual({ ...exc(), note: 'Geburtstag' });
    expect(whereabouts(d.presence, 'kind', '2026-03-02')).toMatchObject({
      status: 'known',
      householdId: 'h2',
      source: 'exception',
    });
  });
  it('omits an empty note and supports "away" (household null)', () => {
    const d = succeeds(family(), (x) =>
      addException(x, exc({ householdId: null, note: '  ' }), 'kind'),
    );
    expect('note' in d.presence.exceptions[0]!).toBe(false);
    expect(whereabouts(d.presence, 'kind', '2026-03-02')).toMatchObject({ status: 'away' });
  });
  it('a guardian adult enters one for the child; an adult for themselves', () => {
    succeeds(family(), (x) => addException(x, exc({ enteredBy: 'mama' }), 'mama'));
    succeeds(family(), (x) => addException(x, exc({ enteredBy: 'papa' }), 'papa')); // custodial parent_of
    succeeds(family(), (x) =>
      addException(x, exc({ personId: 'mama', enteredBy: 'mama' }), 'mama'),
    );
  });
  it('refuses an actor who is not allowed (child for another, adult for a non-ward, guest)', () => {
    refuses(
      family(),
      (x) => addException(x, exc({ personId: 'mama', enteredBy: 'kind' }), 'kind'),
      'darf für „mama“ keine Anmeldung',
    );
    const noRel = {
      ...family(),
      relations: [],
      persons: family().persons.map((p) => ({ ...p, managedBy: [] })),
    };
    refuses(noRel, (x) => addException(x, exc({ enteredBy: 'mama' }), 'mama'), 'darf für „kind“');
    const withGuest = {
      ...family(),
      persons: [
        ...family().persons,
        { id: 'g1', name: 'Gast', role: 'guest' as const, managedBy: [] },
      ],
    };
    refuses(
      withGuest,
      (x) => addException(x, exc({ personId: 'g1', enteredBy: 'g1' }), 'g1'),
      'darf für „Gast“',
    );
  });
  it('refuses unknown actor, enteredBy mismatch, duplicate/empty id, unknown subject/household', () => {
    refuses(family(), (x) => addException(x, exc(), 'zz'), 'handelnde Person');
    refuses(
      family(),
      (x) => addException(x, exc({ enteredBy: 'mama' }), 'kind'),
      'Eingetragen von',
    );
    refuses(family(), (x) => addException(x, exc({ id: ' ' }), 'kind'), 'Kennung');
    const d = succeeds(family(), (x) => addException(x, exc(), 'kind'));
    refuses(d, (x) => addException(x, exc({ createdAt: 2 }), 'kind'), 'schon vergeben');
    refuses(family(), (x) => addException(x, exc({ personId: 'zz' }), 'kind'), '„zz“');
    refuses(family(), (x) => addException(x, exc({ householdId: 'zz' }), 'kind'), '„zz“');
  });
  it('refuses bad dates, inverted range, bad or non-increasing createdAt', () => {
    refuses(family(), (x) => addException(x, exc({ from: '2026-02-30' }), 'kind'), 'ungültig');
    refuses(family(), (x) => addException(x, exc({ to: 'morgen' }), 'kind'), 'ungültig');
    refuses(family(), (x) => addException(x, exc({ from: '2026-03-04' }), 'kind'), 'nach „bis“');
    refuses(family(), (x) => addException(x, exc({ createdAt: -1 }), 'kind'), 'ungültig');
    refuses(family(), (x) => addException(x, exc({ createdAt: 1.5 }), 'kind'), 'ungültig');
    const d = succeeds(family(), (x) => addException(x, exc(), 'kind'));
    refuses(d, (x) => addException(x, exc({ id: 'e2', createdAt: 1 }), 'kind'), 'höher sein');
    succeeds(d, (x) => addException(x, exc({ id: 'e2', createdAt: 2 }), 'kind'));
  });
  it('a later exception wins over an earlier overlapping one', () => {
    let d = succeeds(family(), (x) => addException(x, exc(), 'kind'));
    d = succeeds(d, (x) =>
      addException(x, exc({ id: 'e2', householdId: 'h1', createdAt: 2 }), 'kind'),
    );
    expect(whereabouts(d.presence, 'kind', '2026-03-02')).toMatchObject({ householdId: 'h1' });
  });
});

describe('revokeException', () => {
  const base = () => succeeds(family(), (x) => addException(x, exc(), 'kind'));
  it('the one who entered it can revoke; it is marked, not deleted, and stops counting', () => {
    const d = succeeds(base(), (x) => revokeException(x, 'e1', 'kind'));
    expect(d.presence.exceptions).toHaveLength(1);
    expect(d.presence.exceptions[0]!.revoked).toBe(true);
    expect(whereabouts(d.presence, 'kind', '2026-03-02').status).toBe('unknown');
  });
  it("a guardian (custodial parent / manager) can revoke the child's exception", () => {
    succeeds(base(), (x) => revokeException(x, 'e1', 'mama'));
    succeeds(base(), (x) => revokeException(x, 'e1', 'papa'));
  });
  it('refuses strangers, unknown ids and double revoking', () => {
    refuses(base(), (x) => revokeException(x, 'e1', 'zz'), 'handelnde Person');
    refuses(base(), (x) => revokeException(x, 'zz', 'kind'), 'gibt es nicht');
    const stranger = {
      ...base(),
      persons: [
        ...base().persons,
        { id: 'o', name: 'Onkel', role: 'adult' as const, managedBy: [] },
      ],
    };
    refuses(stranger, (x) => revokeException(x, 'e1', 'o'), 'darfst du nicht');
    const revoked = succeeds(base(), (x) => revokeException(x, 'e1', 'kind'));
    refuses(revoked, (x) => revokeException(x, 'e1', 'kind'), 'schon zurückgezogen');
  });
  it('an adult subject may revoke, a non-adult subject who did not enter it may not', () => {
    const adultSubject = {
      ...family(),
      presence: {
        memberships: [],
        exceptions: [
          {
            id: 'x',
            personId: 'papa',
            householdId: null,
            from: '2026-03-01',
            to: '2026-03-02',
            enteredBy: 'mama',
            createdAt: 1,
          },
        ],
      },
    };
    succeeds(adultSubject, (x) => revokeException(x, 'x', 'papa'));
    const childSubject = {
      ...family(),
      presence: {
        memberships: [],
        exceptions: [
          {
            id: 'x',
            personId: 'kind',
            householdId: null,
            from: '2026-03-01',
            to: '2026-03-02',
            enteredBy: 'mama',
            createdAt: 1,
          },
        ],
      },
    };
    refuses(childSubject, (x) => revokeException(x, 'x', 'kind'), 'darfst du nicht');
  });
});

describe('nextCreatedAt', () => {
  it('is 1 without exceptions, else highest + 1 (revoked ones count too)', () => {
    expect(nextCreatedAt(family())).toBe(1);
    const d = succeeds(family(), (x) => addException(x, exc({ createdAt: 5 }), 'kind'));
    expect(nextCreatedAt(d)).toBe(6);
    const r = succeeds(d, (x) => revokeException(x, 'e1', 'kind'));
    expect(nextCreatedAt(r)).toBe(6);
  });
  it('its value is always accepted by addException', () => {
    const d = succeeds(family(), (x) => addException(x, exc({ createdAt: 3 }), 'kind'));
    succeeds(d, (x) => addException(x, exc({ id: 'e2', createdAt: nextCreatedAt(x) }), 'kind'));
  });
});

describe('canRevokeException', () => {
  const base = () =>
    succeeds(family(), (x) =>
      addException(x, exc({ enteredBy: 'mama', personId: 'kind' }), 'mama'),
    );
  it('entering person, guardian, adult subject yes; others and revoked no', () => {
    const d = base();
    const e = d.presence.exceptions[0]!;
    expect(canRevokeException(d, e, 'mama')).toBe(true);
    expect(canRevokeException(d, e, 'papa')).toBe(true); // custodial parent
    expect(canRevokeException(d, e, 'kind')).toBe(false); // child subject, not the enterer
    expect(canRevokeException(d, e, 'unknown')).toBe(false);
    expect(canRevokeException(d, { ...e, revoked: true }, 'mama')).toBe(false);
    expect(canRevokeException(d, { ...e, personId: 'papa' }, 'papa')).toBe(true); // adult subject
  });
  it('agrees with revokeException', () => {
    const d = base();
    for (const actor of ['mama', 'papa', 'kind']) {
      const allowed = canRevokeException(d, d.presence.exceptions[0]!, actor);
      expect(revokeException(d, 'e1', actor).ok).toBe(allowed);
    }
  });
});
