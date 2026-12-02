// Only parent_of and partner are stored. Everything else is derived by a rule table.
import type { Id, Person, Relation } from './model.ts';
import { inRange, type Day } from './time.ts';

export type DerivedKind =
  | 'parent'
  | 'child'
  | 'partner'
  | 'sibling'
  | 'half_sibling'
  | 'step_sibling'
  | 'step_parent'
  | 'step_child'
  | 'grandparent'
  | 'grandchild';

export interface Graph {
  parents(id: Id): Set<Id>;
  children(id: Id): Set<Id>;
  partners(id: Id): Set<Id>;
}

export function buildGraph(relations: Relation[], day?: Day): Graph {
  const live = relations.filter((r) => day === undefined || inRange(day, r.validFrom, r.validTo));
  const get = (pick: (r: Relation) => [Id, Id] | null) => (id: Id) => {
    const out = new Set<Id>();
    for (const r of live) {
      const edge = pick(r);
      if (edge && edge[0] === id) out.add(edge[1]);
    }
    return out;
  };
  const parentsOf = get((r) => (r.kind === 'parent_of' ? [r.to, r.from] : null));
  const childrenOf = get((r) => (r.kind === 'parent_of' ? [r.from, r.to] : null));
  const partnersA = get((r) => (r.kind === 'partner' ? [r.from, r.to] : null));
  const partnersB = get((r) => (r.kind === 'partner' ? [r.to, r.from] : null));
  return {
    parents: parentsOf,
    children: childrenOf,
    partners: (id) => new Set([...partnersA(id), ...partnersB(id)]),
  };
}

const intersects = (a: Set<Id>, b: Set<Id>) => [...a].some((x) => b.has(x));
const sameSet = (a: Set<Id>, b: Set<Id>) => a.size === b.size && [...a].every((x) => b.has(x));

/** "a is the <kind> of b". One row per derived kind; adding a kind means adding a row. */
export const DERIVATION_RULES: { kind: DerivedKind; test: (g: Graph, a: Id, b: Id) => boolean }[] =
  [
    { kind: 'parent', test: (g, a, b) => g.parents(b).has(a) },
    { kind: 'child', test: (g, a, b) => g.parents(a).has(b) },
    { kind: 'partner', test: (g, a, b) => g.partners(a).has(b) },
    {
      kind: 'sibling',
      test: (g, a, b) => {
        const pa = g.parents(a);
        return pa.size > 0 && sameSet(pa, g.parents(b));
      },
    },
    {
      kind: 'half_sibling',
      test: (g, a, b) => {
        const pa = g.parents(a);
        const pb = g.parents(b);
        return intersects(pa, pb) && !sameSet(pa, pb);
      },
    },
    {
      kind: 'step_sibling',
      test: (g, a, b) => {
        const pa = g.parents(a);
        const pb = g.parents(b);
        if (intersects(pa, pb)) return false;
        return [...pa].some((p) => [...g.partners(p)].some((q) => pb.has(q)));
      },
    },
    {
      kind: 'step_parent',
      test: (g, a, b) =>
        !g.parents(b).has(a) && [...g.parents(b)].some((p) => g.partners(p).has(a)),
    },
    {
      kind: 'step_child',
      test: (g, a, b) =>
        !g.parents(a).has(b) && [...g.parents(a)].some((p) => g.partners(p).has(b)),
    },
    {
      kind: 'grandparent',
      test: (g, a, b) => [...g.parents(b)].some((p) => g.parents(p).has(a)),
    },
    {
      kind: 'grandchild',
      test: (g, a, b) => [...g.parents(a)].some((p) => g.parents(p).has(b)),
    },
  ];

export function derivedKinds(graph: Graph, a: Id, b: Id): DerivedKind[] {
  if (a === b) return [];
  return DERIVATION_RULES.filter((r) => r.test(graph, a, b)).map((r) => r.kind);
}

export interface DerivedRelation {
  from: Id;
  to: Id;
  kind: DerivedKind;
}

export function allDerived(persons: Person[], relations: Relation[], day?: Day): DerivedRelation[] {
  const graph = buildGraph(relations, day);
  const out: DerivedRelation[] = [];
  for (const a of persons) {
    for (const b of persons) {
      for (const kind of derivedKinds(graph, a.id, b.id)) out.push({ from: a.id, to: b.id, kind });
    }
  }
  return out;
}

/** Custodial parents of a child (parent_of with custodial = true) plus explicit managers. */
export function guardiansOf(person: Person, relations: Relation[], day?: Day): Id[] {
  const live = relations.filter((r) => day === undefined || inRange(day, r.validFrom, r.validTo));
  const custodial = live
    .filter((r) => r.kind === 'parent_of' && r.to === person.id && r.custodial)
    .map((r) => r.from);
  return [...new Set([...custodial, ...person.managedBy])];
}
