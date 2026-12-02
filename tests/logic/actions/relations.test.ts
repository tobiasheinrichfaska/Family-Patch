import {
  addRelation,
  endRelation,
  removeRelation,
  updateRelation,
} from '../../../src/logic/actions/relations.ts';
import { emptyFamilyData } from '../../../src/logic/data.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import { person } from '../fixtures.ts';
import { family, refuses, succeeds } from './helpers.ts';

// Three generations without relations: oma -> mama -> kind candidates.
const people = (): FamilyData => ({
  ...emptyFamilyData(),
  persons: [person('oma'), person('mama'), person('kind', 'child'), person('neu')],
});
const parent = (id: string, from: string, to: string, extra = {}) => ({
  id,
  kind: 'parent_of' as const,
  from,
  to,
  ...extra,
});

describe('addRelation', () => {
  it('adds parent_of with custodial and validity, omitting unset optionals', () => {
    const data = succeeds(people(), (d) =>
      addRelation(
        d,
        parent('r1', 'mama', 'kind', {
          custodial: true,
          validFrom: '2020-01-01',
          validTo: '2030-01-01',
        }),
      ),
    );
    expect(data.relations[0]).toEqual({
      id: 'r1',
      kind: 'parent_of',
      from: 'mama',
      to: 'kind',
      custodial: true,
      validFrom: '2020-01-01',
      validTo: '2030-01-01',
    });
    const plain = succeeds(people(), (d) => addRelation(d, parent('r1', 'mama', 'kind')));
    expect(Object.keys(plain.relations[0]!)).toEqual(['id', 'kind', 'from', 'to']);
  });
  it('refuses duplicate/empty id, unknown kind, unknown persons, self', () => {
    const withR = succeeds(people(), (d) => addRelation(d, parent('r1', 'mama', 'kind')));
    refuses(withR, (d) => addRelation(d, parent('r1', 'oma', 'mama')), 'schon vergeben');
    refuses(people(), (d) => addRelation(d, parent(' ', 'oma', 'mama')), 'Kennung');
    refuses(
      people(),
      (d) => addRelation(d, { ...parent('r', 'oma', 'mama'), kind: 'sibling' as never }),
      'Unbekannte Art',
    );
    refuses(people(), (d) => addRelation(d, parent('r', 'zz', 'mama')), '„zz“');
    refuses(people(), (d) => addRelation(d, parent('r', 'oma', 'zz')), '„zz“');
    refuses(people(), (d) => addRelation(d, parent('r', 'oma', 'oma')), 'mit sich selbst');
  });
  it('refuses custodial on a partner relation', () => {
    refuses(
      people(),
      (d) => addRelation(d, { id: 'r', kind: 'partner', from: 'oma', to: 'mama', custodial: true }),
      'nur bei Eltern-Kind',
    );
  });
  it('refuses bad validity', () => {
    refuses(
      people(),
      (d) => addRelation(d, parent('r', 'oma', 'mama', { validFrom: '2026-02-30' })),
      'gültiges Datum',
    );
    refuses(
      people(),
      (d) =>
        addRelation(
          d,
          parent('r', 'oma', 'mama', { validFrom: '2026-03-02', validTo: '2026-03-01' }),
        ),
      'liegt nach',
    );
  });
  it('refuses exact duplicates; partner is unordered; parent_of is ordered', () => {
    const p = succeeds(people(), (d) =>
      addRelation(d, { id: 'p1', kind: 'partner', from: 'oma', to: 'mama' }),
    );
    refuses(
      p,
      (d) => addRelation(d, { id: 'p2', kind: 'partner', from: 'mama', to: 'oma' }),
      'gibt es schon',
    );
    refuses(
      p,
      (d) => addRelation(d, { id: 'p2', kind: 'partner', from: 'oma', to: 'mama' }),
      'gibt es schon',
    );
    const c = succeeds(people(), (d) => addRelation(d, parent('r1', 'mama', 'kind')));
    refuses(c, (d) => addRelation(d, parent('r2', 'mama', 'kind')), 'gibt es schon');
  });
  it('refuses cycles: direct reverse, and grandchild as ancestor', () => {
    const c = succeeds(people(), (d) => addRelation(d, parent('r1', 'mama', 'kind')));
    refuses(c, (d) => addRelation(d, parent('r2', 'kind', 'mama')), 'Kreis');
    const g = succeeds(c, (d) => addRelation(d, parent('r2', 'oma', 'mama')));
    refuses(g, (d) => addRelation(d, parent('r3', 'kind', 'oma')), 'Kreis');
  });
  it('does not limit the number of parents (patchwork) and allows partner next to parent_of', () => {
    let d = succeeds(people(), (x) => addRelation(x, parent('r1', 'mama', 'kind')));
    d = succeeds(d, (x) => addRelation(x, parent('r2', 'oma', 'kind')));
    d = succeeds(d, (x) => addRelation(x, parent('r3', 'neu', 'kind')));
    succeeds(d, (x) => addRelation(x, { id: 'p', kind: 'partner', from: 'mama', to: 'oma' }));
  });
});

describe('updateRelation / endRelation / removeRelation', () => {
  const withEdge = () =>
    succeeds(family(), (d) =>
      addRelation(d, { id: 'pt', kind: 'partner', from: 'mama', to: 'papa' }),
    );
  it('updates custodial and validity; null clears a bound', () => {
    let d = succeeds(family(), (x) =>
      updateRelation(x, 'mama>kind', {
        custodial: false,
        validFrom: '2020-01-01',
        validTo: '2025-01-01',
      }),
    );
    expect(d.relations[0]).toMatchObject({
      custodial: false,
      validFrom: '2020-01-01',
      validTo: '2025-01-01',
    });
    d = succeeds(d, (x) => updateRelation(x, 'mama>kind', { validTo: null }));
    expect('validTo' in d.relations[0]!).toBe(false);
    expect(d.relations[0]!.validFrom).toBe('2020-01-01');
  });
  it('refuses unknown id, custodial on partner, bad dates, range inversion against the existing bound', () => {
    refuses(family(), (d) => updateRelation(d, 'zz', {}), 'gibt es nicht');
    refuses(withEdge(), (d) => updateRelation(d, 'pt', { custodial: true }), 'nur bei Eltern-Kind');
    refuses(
      family(),
      (d) => updateRelation(d, 'mama>kind', { validTo: '2026-13-01' }),
      'gültiges Datum',
    );
    const bounded = succeeds(family(), (x) =>
      updateRelation(x, 'mama>kind', { validFrom: '2026-05-01' }),
    );
    refuses(
      bounded,
      (d) => updateRelation(d, 'mama>kind', { validTo: '2026-04-30' }),
      'liegt nach',
    );
  });
  it('endRelation sets validTo, refuses invalid or too-early dates', () => {
    const d = succeeds(withEdge(), (x) => endRelation(x, 'pt', '2026-06-30'));
    expect(d.relations.find((r) => r.id === 'pt')!.validTo).toBe('2026-06-30');
    refuses(withEdge(), (x) => endRelation(x, 'pt', '2026-02-30'), 'gültiges Datum');
    refuses(withEdge(), (x) => endRelation(x, 'zz', '2026-06-30'), 'gibt es nicht');
    const started = succeeds(withEdge(), (x) =>
      updateRelation(x, 'pt', { validFrom: '2026-05-01' }),
    );
    refuses(started, (x) => endRelation(x, 'pt', '2026-04-01'), 'liegt nach');
  });
  it('removeRelation removes only that one', () => {
    const d = succeeds(family(), (x) => removeRelation(x, 'mama>kind'));
    expect(d.relations.map((r) => r.id)).toEqual(['papa>kind']);
    refuses(family(), (x) => removeRelation(x, 'zz'), 'gibt es nicht');
  });
});
