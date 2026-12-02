// Who may do what (a table) and who is told about which event (a table).
import type { Id, Person, Relation, Task } from './model.ts';
import { guardiansOf } from './relations.ts';

export type PermissionAction =
  | 'edit_relations'
  | 'edit_households'
  | 'edit_memberships'
  | 'create_task'
  | 'claim_task'
  | 'shopping'
  | 'signup'
  | 'plan_meal'
  | 'add_exception';

/** Roles allowed per action. For 'add_exception' see canAddException (subject matters). */
export const ALLOWED_ROLES: Record<PermissionAction, Person['role'][]> = {
  edit_relations: ['adult'],
  edit_households: ['adult'],
  edit_memberships: ['adult'],
  create_task: ['adult', 'child'],
  claim_task: ['adult', 'child', 'guest'],
  shopping: ['adult', 'child'],
  signup: ['adult', 'child', 'guest'],
  plan_meal: ['adult', 'child'],
  add_exception: ['adult', 'child'],
};

export function can(actor: Person, action: PermissionAction): boolean {
  return ALLOWED_ROLES[action].includes(actor.role);
}

/** Children enter their own exceptions; adults enter their own and those of persons they manage. */
export function canAddException(actor: Person, subject: Person, relations: Relation[]): boolean {
  if (actor.id === subject.id) return can(actor, 'add_exception');
  return actor.role === 'adult' && guardiansOf(subject, relations).includes(actor.id);
}

/** Who answers a meal signup for whom: anyone for themselves, an adult also for those they guard. */
export function canSignUpFor(actor: Person, subject: Person, relations: Relation[]): boolean {
  if (actor.id === subject.id) return can(actor, 'signup');
  return actor.role === 'adult' && guardiansOf(subject, relations).includes(actor.id);
}

// ---------- notifications ----------
export type EventKind =
  | 'task_assigned'
  | 'task_reported'
  | 'task_rejected'
  | 'task_overdue'
  | 'exception_by_child'
  | 'shopping_started'
  | 'meal_late_request'
  | 'meal_late_cancel';

export interface EventContext {
  actorId: Id;
  task?: Task;
  subject?: Person;
  relations: Relation[];
  persons: Person[];
  cookId?: Id;
  /** Present in the household that goes shopping. */
  householdMemberIds?: Id[];
}

type Recipients = (ctx: EventContext) => Id[];

/** event -> who gets a (content-free) push. Never the actor. */
export const RECIPIENT_RULES: Record<EventKind, Recipients> = {
  task_assigned: (c) => (c.task?.assigneeId ? [c.task.assigneeId] : assignedPersons(c.task)),
  task_reported: (c) => (c.task ? reviewers(c.task, c.persons) : []),
  task_rejected: (c) => (c.task?.assigneeId ? [c.task.assigneeId] : []),
  task_overdue: (c) => (c.task ? [c.task.creatorId] : []),
  exception_by_child: (c) => (c.subject ? guardiansOf(c.subject, c.relations) : []),
  shopping_started: (c) => c.householdMemberIds ?? [],
  meal_late_request: (c) => (c.cookId ? [c.cookId] : []),
  meal_late_cancel: (c) => (c.cookId ? [c.cookId] : []),
};

function assignedPersons(task: Task | undefined): Id[] {
  if (!task) return [];
  if (task.assignment.mode === 'assigned') return [task.assignment.personId];
  if (task.assignment.mode === 'group') return task.assignment.personIds;
  return [];
}

/** Who is asked to review: never the person who did the task. */
function reviewers(task: Task, persons: Person[]): Id[] {
  const r = task.review;
  const ids =
    r.mode === 'creator'
      ? [task.creatorId]
      : r.mode === 'person'
        ? [r.personId]
        : r.mode === 'any_adult'
          ? persons.filter((p) => p.role === 'adult').map((p) => p.id)
          : [];
  return ids.filter((id) => id !== task.assigneeId);
}

export function recipientsFor(event: EventKind, ctx: EventContext): Id[] {
  return [...new Set(RECIPIENT_RULES[event](ctx))].filter((id) => id !== ctx.actorId);
}
