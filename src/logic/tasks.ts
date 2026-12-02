// Task state machine, review rules, recurrence, rotation and escalation. All pure.
import type { Id, Person, Recurrence, Task, TaskStatus, TaskType } from './model.ts';
import {
  addMinutes,
  dayToNumber,
  isoWeekday,
  momentToMinutes,
  type Day,
  type Moment,
} from './time.ts';

export type Action =
  | { type: 'claim'; actorId: Id }
  | { type: 'release'; actorId: Id }
  | { type: 'report'; actorId: Id }
  | { type: 'approve'; actorId: Id }
  | { type: 'reject'; actorId: Id; reason: string };

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

/** Defaults per task type. A new type is a new row. */
export const TASK_TYPE_DEFAULTS: Record<TaskType, { mandatory: boolean; needsDue: boolean }> = {
  once: { mandatory: false, needsDue: false },
  recurring: { mandatory: false, needsDue: false },
  window: { mandatory: true, needsDue: false },
  rotation: { mandatory: true, needsDue: false },
};

/** The state machine as data: [from status, action] -> to status. */
export const TRANSITIONS: Record<string, TaskStatus> = {
  'open:claim': 'taken',
  'taken:release': 'open',
  'taken:report': 'reported',
  'reported:approve': 'verified',
  'reported:reject': 'taken',
};

const fail = (error: string): Result<Task> => ({ ok: false, error });

export function isAssignable(task: Task, personId: Id): boolean {
  const a = task.assignment;
  if (a.mode === 'open') return true;
  if (a.mode === 'assigned') return a.personId === personId;
  return a.personIds.includes(personId);
}

export function canReview(task: Task, personId: Id, people: Person[]): boolean {
  if (personId === task.assigneeId) return false; // never the one who did it
  const r = task.review;
  switch (r.mode) {
    case 'none':
      return false;
    case 'creator':
      return personId === task.creatorId;
    case 'person':
      return personId === r.personId;
    case 'any_adult':
      return people.some((p) => p.id === personId && p.role === 'adult');
  }
}

/**
 * Applies an action. Returns the new task or an error with a reason.
 * "First wins" for claiming is enforced here: a task that is no longer open refuses a second claim.
 */
export function applyAction(task: Task, action: Action, people: Person[]): Result<Task> {
  const target = TRANSITIONS[`${task.status}:${action.type}`];
  if (!target) return fail(`Aktion ${action.type} ist im Status ${task.status} nicht möglich.`);

  switch (action.type) {
    case 'claim': {
      if (!isAssignable(task, action.actorId)) return fail('Diese Aufgabe ist nicht für dich.');
      return {
        ok: true,
        value: { ...stripRejection(task), status: target, assigneeId: action.actorId },
      };
    }
    case 'release': {
      if (task.assigneeId !== action.actorId)
        return fail('Nur wer die Aufgabe hat, kann sie abgeben.');
      const next: Task = { ...task, status: target };
      delete next.assigneeId;
      return { ok: true, value: next };
    }
    case 'report': {
      if (task.assigneeId !== action.actorId)
        return fail('Nur wer die Aufgabe hat, kann sie erledigt melden.');
      const status: TaskStatus = task.review.mode === 'none' ? 'verified' : target;
      return { ok: true, value: { ...stripRejection(task), status } };
    }
    case 'approve': {
      if (!canReview(task, action.actorId, people))
        return fail('Du darfst diese Aufgabe nicht prüfen.');
      return { ok: true, value: { ...task, status: target } };
    }
    case 'reject': {
      if (!canReview(task, action.actorId, people))
        return fail('Du darfst diese Aufgabe nicht prüfen.');
      if (!action.reason.trim()) return fail('Bitte eine Begründung angeben.');
      return {
        ok: true,
        value: {
          ...task,
          status: target,
          rejection: { reason: action.reason.trim(), by: action.actorId },
        },
      };
    }
  }
}

function stripRejection(task: Task): Task {
  const next = { ...task };
  delete next.rejection;
  return next;
}

// ---------- visibility ----------
/** Guests see only their own tasks; everyone else sees all. */
export function canSeeTask(task: Task, person: Person): boolean {
  if (person.role !== 'guest') return true;
  // Only a still-open task is "theirs to take"; once someone else has it, it is not the guest's.
  return (
    task.assigneeId === person.id ||
    (task.status === 'open' && isAssignable(task, person.id)) ||
    task.creatorId === person.id
  );
}

// ---------- overdue and escalation ----------
export function isOverdue(task: Task, now: Moment): boolean {
  if (task.status === 'verified') return false;
  const end = task.window?.to ?? task.due;
  return end !== undefined && momentToMinutes(now) > momentToMinutes(end);
}

/** Overdue mandatory tasks escalate to the creator, once the assignee has been told. */
export function escalationTarget(task: Task, now: Moment): Id | null {
  if (!task.mandatory || !isOverdue(task, now)) return null;
  return task.creatorId;
}

// ---------- recurrence ----------
export function occursOn(recurrence: Recurrence, day: Day): boolean {
  if (recurrence.type === 'weekdays') return recurrence.days.includes(isoWeekday(day));
  const since = dayToNumber(day) - dayToNumber(recurrence.anchor);
  return since >= 0 && recurrence.n >= 1 && since % recurrence.n === 0;
}

// ---------- rotation ----------
/**
 * Next person in the rotation after `last`, skipping people who are not present.
 * Returns null when nobody is present.
 */
export function nextInRotation(
  rotation: Id[],
  last: Id | undefined,
  isPresent: (id: Id) => boolean,
): Id | null {
  if (rotation.length === 0) return null;
  const start = last === undefined ? 0 : (rotation.indexOf(last) + 1) % rotation.length;
  for (let i = 0; i < rotation.length; i++) {
    const candidate = rotation[(start + i) % rotation.length]!;
    if (isPresent(candidate)) return candidate;
  }
  return null;
}

// ---------- reminders ----------
export function reminderMoment(task: Task, time: Task['reminders'][number]['time']): Moment | null {
  if (time.type === 'at') return time.at;
  const end = task.due ?? task.window?.from;
  return end ? addMinutes(end, -time.minutes) : null;
}
