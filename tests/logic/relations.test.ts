import { allDerived, buildGraph, derivedKinds, guardiansOf } from '../../src/logic/relations.ts';
import { parentOf, partnerOf, person } from './fixtures.ts';

// Patchwork: Mama + Papa have Lena. Mama + Stefan have Tom. Papa + Julia have Mia. Stefan's child Kai (other mother).
const relations = [
  parentOf('mama', 'lena'),
  parentOf('papa', 'lena'),
  parentOf('mama', 'tom'),
  parentOf('stefan', 'tom'),
  parentOf('papa', 'mia'),
  parentOf('julia', 'mia'),
  parentOf('stefan', 'kai'),
  partnerOf('mama', 'stefan'),
];
const g = buildGraph(relations);

describe('derived relations', () => {
  it('derives parent and child both ways', () => {
    expect(derivedKinds(g, 'mama', 'lena')).toContain('parent');
    expect(derivedKinds(g, 'lena', 'mama')).toContain('child');
  });

  it('treats partner as symmetric from one stored edge', () => {
    expect(derivedKinds(g, 'stefan', 'mama')).toContain('partner');
    expect(derivedKinds(g, 'mama', 'stefan')).toContain('partner');
  });

  it('derives full siblings only with identical parent sets', () => {
    const full = buildGraph([
      parentOf('m', 'a'),
      parentOf('p', 'a'),
      parentOf('m', 'b'),
      parentOf('p', 'b'),
    ]);
    expect(derivedKinds(full, 'a', 'b')).toEqual(['sibling']);
  });

  it('derives half siblings with one shared parent', () => {
    expect(derivedKinds(g, 'lena', 'tom')).toEqual(['half_sibling']); // shared mother
    expect(derivedKinds(g, 'lena', 'mia')).toEqual(['half_sibling']); // shared father
  });

  it('derives step siblings from parents who are partners without a shared parent', () => {
    // Kai (Stefan's child) and Lena (Mama's child): Mama and Stefan are partners
    expect(derivedKinds(g, 'kai', 'lena')).toEqual(['step_sibling']);
    expect(derivedKinds(g, 'lena', 'kai')).toEqual(['step_sibling']);
  });

  it('derives step parents and step children, but not for real parents', () => {
    expect(derivedKinds(g, 'stefan', 'lena')).toContain('step_parent');
    expect(derivedKinds(g, 'lena', 'stefan')).toContain('step_child');
    expect(derivedKinds(g, 'stefan', 'tom')).not.toContain('step_parent');
  });

  it('derives grandparents', () => {
    const gg = buildGraph([parentOf('oma', 'mama'), parentOf('mama', 'lena')]);
    expect(derivedKinds(gg, 'oma', 'lena')).toEqual(['grandparent']);
    expect(derivedKinds(gg, 'lena', 'oma')).toEqual(['grandchild']);
  });

  it('gives nothing for unrelated persons or the same person', () => {
    expect(derivedKinds(g, 'julia', 'kai')).toEqual([]);
    expect(derivedKinds(g, 'mama', 'mama')).toEqual([]);
  });

  it('honours validity: after a separation the step relation is gone', () => {
    const rels = [
      parentOf('m', 'a'),
      parentOf('s', 'b'),
      { ...partnerOf('m', 's'), validTo: '2026-06-30' },
    ];
    expect(derivedKinds(buildGraph(rels, '2026-06-30'), 'a', 'b')).toEqual(['step_sibling']);
    expect(derivedKinds(buildGraph(rels, '2026-07-01'), 'a', 'b')).toEqual([]);
  });

  it('lists all derived relations for a group', () => {
    const persons = ['mama', 'lena', 'tom'].map((id) => person(id));
    const out = allDerived(persons, relations);
    expect(out).toContainEqual({ from: 'lena', to: 'tom', kind: 'half_sibling' });
    expect(out).toContainEqual({ from: 'tom', to: 'lena', kind: 'half_sibling' });
  });
});

describe('guardiansOf', () => {
  it('uses custodial parents and explicit managers, once each', () => {
    const lena = person('lena', 'child', ['papa']);
    const rels = [
      parentOf('mama', 'lena', { custodial: true }),
      parentOf('papa', 'lena', { custodial: true }),
      parentOf('oma', 'lena'),
    ];
    expect(guardiansOf(lena, rels).sort()).toEqual(['mama', 'papa']);
  });

  it('ignores a custody that has ended', () => {
    const lena = person('lena', 'child');
    const rels = [parentOf('mama', 'lena', { custodial: true, validTo: '2026-01-01' })];
    expect(guardiansOf(lena, rels, '2026-11-21')).toEqual([]);
  });
});
