// German labels as DATA (product text). Wording is from the first person's perspective and
// gender-neutral: "Elternteil von" reads "<this person> ist Elternteil von <other>".
import type { DerivedKind } from './relations.ts';
import type { SignupAnswer, MembershipKind, RelationKind, Role, TaskStatus } from './model.ts';

export const RELATION_LABELS: Record<DerivedKind, string> = {
  parent: 'Elternteil von',
  child: 'Kind von',
  partner: 'Partner/in von',
  sibling: 'Geschwister von',
  half_sibling: 'Halbgeschwister von',
  step_sibling: 'Stiefgeschwister von',
  step_parent: 'Stiefelternteil von',
  step_child: 'Stiefkind von',
  grandparent: 'Großelternteil von',
  grandchild: 'Enkelkind von',
};

/** The two stored kinds, read from `from` to `to`. */
export const BASE_RELATION_LABELS: Record<RelationKind, string> = {
  parent_of: 'Elternteil von',
  partner: 'Partner/in von',
};

export const ROLE_LABELS: Record<Role, string> = {
  adult: 'Erwachsene/r',
  child: 'Kind',
  guest: 'Gast',
};

export const MEMBERSHIP_KIND_LABELS: Record<MembershipKind, string> = {
  primary: 'Hauptwohnsitz',
  regular: 'Regelmäßig',
  occasional: 'Gelegentlich',
};

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  open: 'Offen',
  taken: 'Übernommen',
  reported: 'Wartet auf Prüfung',
  verified: 'Erledigt',
};

/** Meal slots by their key in SLOT_TIMES (meals.ts). */
export const SLOT_LABELS: Record<string, string> = {
  breakfast: 'Frühstück',
  lunch: 'Mittagessen',
  dinner: 'Abendessen',
};

export const ANSWER_LABELS: Record<SignupAnswer, string> = {
  yes: 'Ja',
  maybe: 'Vielleicht',
  no: 'Nein',
};
