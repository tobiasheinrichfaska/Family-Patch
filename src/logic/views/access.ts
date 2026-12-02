// What the family pages let this device's person edit, and the option lists of their forms.
// Data tables, not branching: a page asks `familyAccess`, never checks a role itself. No React.
import { ROLE_LABELS } from '../labels.ts';
import type { FamilyData, Id, RelationKind, Role } from '../model.ts';
import { can, type PermissionAction } from '../permissions.ts';

export interface FamilyAccess {
  persons: boolean;
  households: boolean;
  memberships: boolean;
  relations: boolean;
}

/** Which permission gates which part of the family pages. */
export const ACCESS_ACTIONS: Record<keyof FamilyAccess, PermissionAction> = {
  // Persons and their managers define who guards whom, so they follow the relations permission.
  persons: 'edit_relations',
  households: 'edit_households',
  memberships: 'edit_memberships',
  relations: 'edit_relations',
};

/** No identity or an unknown person: read-only everywhere. */
export function familyAccess(data: FamilyData, meId: Id | null): FamilyAccess {
  const me = meId === null ? undefined : data.persons.find((p) => p.id === meId);
  const allowed = (key: keyof FamilyAccess) => me !== undefined && can(me, ACCESS_ACTIONS[key]);
  return {
    persons: allowed('persons'),
    households: allowed('households'),
    memberships: allowed('memberships'),
    relations: allowed('relations'),
  };
}

/** Roles in the order the form offers them. */
export const ROLE_OPTIONS: { value: Role; label: string }[] = (
  Object.entries(ROLE_LABELS) as [Role, string][]
).map(([value, label]) => ({ value, label }));

/** The two stored relation kinds as form choices; `custodial` is only asked where it exists. */
export const RELATION_KIND_OPTIONS: {
  value: RelationKind;
  label: string;
  asksCustodial: boolean;
}[] = [
  { value: 'parent_of', label: 'ist Elternteil von', asksCustodial: true },
  { value: 'partner', label: 'ist Partner/in von', asksCustodial: false },
];

/** Who may be chosen as a manager: the adults, never the person themselves. */
export function managerOptions(data: FamilyData, personId?: Id): { id: Id; name: string }[] {
  return data.persons
    .filter((p) => p.role === 'adult' && p.id !== personId)
    .map((p) => ({ id: p.id, name: p.name }));
}
