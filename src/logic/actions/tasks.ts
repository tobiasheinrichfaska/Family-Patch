// Tasks: create, take, hand back, report done, approve or reject, remove. The state machine and
// the review rules live in ../tasks.ts; these actions add who-may-do-it, validation and German reasons.
import type { Assignment, FamilyData, Id, Review, Task, TaskType } from '../model.ts';
import { can } from '../permissions.ts';
import { applyAction, TASK_TYPE_DEFAULTS, TRANSITIONS, type Action } from '../tasks.ts';
import { momentToMinutes, type Moment } from '../time.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, compact, isId, isValidMoment } from './validate.ts';

/** Task types the app can create today. Recurring and rotating tasks need a generator first. */
export const CREATABLE_TASK_TYPES: TaskType[] = ['once', 'window'];

export interface NewTask {
  id: Id;
  title: string;
  description?: string;
  type: TaskType;
  creatorId: Id;
  householdId?: Id;
  /** Deadline of a one-off task. */
  due?: Moment;
  /** Time window of a 'window' task. */
  window?: { from: Moment; to: Moment };
  /** Defaults to the type's default (a window task is mandatory). */
  mandatory?: boolean;
  assignment: Assignment;
  review: Review;
}

export function addTask(data: FamilyData, input: NewTask, actorId: Id): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  if (!can(actor, 'create_task')) return fail(`„${actor.name}“ darf keine Aufgaben anlegen.`);
  if (input.creatorId !== actorId) return fail('„Angelegt von“ muss die handelnde Person sein.');
  if (!isId(input.id)) return fail('Die Aufgabe braucht eine Kennung.');
  if (data.tasks.some((t) => t.id === input.id)) return fail('Diese Kennung ist schon vergeben.');
  const title = cleanText(input.title);
  if (!title) return fail('Die Aufgabe braucht einen Titel.');
  if (!(input.type in TASK_TYPE_DEFAULTS)) return fail('Unbekannte Aufgabenart.');
  if (!CREATABLE_TASK_TYPES.includes(input.type)) {
    return fail('Wiederkehrende und reihum wechselnde Aufgaben gibt es noch nicht.');
  }
  if (input.householdId !== undefined && !data.households.some((h) => h.id === input.householdId)) {
    return fail('Diesen Haushalt gibt es nicht.');
  }

  const problem = timeProblem(input);
  if (problem) return fail(problem);

  const personExists = (id: Id) => data.persons.some((p) => p.id === id);
  const a = input.assignment;
  if (a.mode === 'assigned' && !personExists(a.personId))
    return fail('Die zugewiesene Person gibt es nicht.');
  if (a.mode === 'group') {
    if (a.personIds.length === 0) return fail('Die Gruppe hat keine Personen.');
    if (!a.personIds.every(personExists)) return fail('Eine Person der Gruppe gibt es nicht.');
  }
  if (a.mode !== 'assigned' && a.mode !== 'open' && a.mode !== 'group') {
    return fail('Unbekannte Art der Zuständigkeit.');
  }
  const r = input.review;
  if (r.mode === 'person' && !personExists(r.personId))
    return fail('Die prüfende Person gibt es nicht.');
  if (!['none', 'creator', 'person', 'any_adult'].includes(r.mode))
    return fail('Unbekannte Art der Prüfung.');
  // A reviewer who is the only one who could do it would never be allowed to check it.
  if (r.mode === 'person' && a.mode === 'assigned' && a.personId === r.personId) {
    return fail('Die Person, die die Aufgabe erledigt, kann sie nicht selbst prüfen.');
  }

  const task = compact<Task>({
    id: input.id,
    title,
    description: cleanText(input.description) ?? undefined,
    type: input.type,
    creatorId: input.creatorId,
    householdId: input.householdId,
    due: input.due,
    window: input.window,
    mandatory: input.mandatory ?? TASK_TYPE_DEFAULTS[input.type].mandatory,
    assignment: a,
    status: 'open',
    review: r,
    reminders: [],
  });
  return ok({ ...data, tasks: [...data.tasks, task] });
}

/** Why the time fields do not fit the task type, or null. */
function timeProblem(input: NewTask): string | null {
  if (input.type === 'window') {
    const w = input.window;
    if (!w) return 'Ein Zeitfenster braucht Anfang und Ende.';
    if (!isValidMoment(w.from) || !isValidMoment(w.to))
      return 'Das Zeitfenster hat eine ungültige Zeitangabe.';
    if (momentToMinutes(w.from) >= momentToMinutes(w.to))
      return 'Das Zeitfenster endet nicht nach seinem Anfang.';
    if (input.due !== undefined) return 'Ein Zeitfenster hat keine einzelne Frist.';
    return null;
  }
  if (input.window !== undefined) return 'Nur eine Aufgabe mit Zeitfenster hat ein Zeitfenster.';
  if (input.due !== undefined && !isValidMoment(input.due))
    return 'Die Frist ist keine gültige Zeitangabe.';
  return null;
}

/** What to tell when an action does not fit the current status (data, German). */
const NOT_POSSIBLE: Record<Action['type'], string> = {
  claim: 'Diese Aufgabe hat schon jemand übernommen oder sie ist erledigt.',
  release: 'Diese Aufgabe ist gerade nicht übernommen.',
  report: 'Diese Aufgabe ist gerade nicht übernommen, also kannst du sie nicht erledigt melden.',
  approve: 'Diese Aufgabe wartet nicht auf eine Prüfung.',
  reject: 'Diese Aufgabe wartet nicht auf eine Prüfung.',
};

/** Roles checked per action: everyone who may claim may also hand back and report; review is by rule. */
function act(
  data: FamilyData,
  id: Id,
  actorId: Id,
  make: (actorId: Id) => Action,
): Result<FamilyData> {
  const actor = data.persons.find((p) => p.id === actorId);
  if (!actor) return fail('Die handelnde Person gibt es nicht.');
  if (!can(actor, 'claim_task')) return fail(`„${actor.name}“ darf Aufgaben nicht bearbeiten.`);
  const task = data.tasks.find((t) => t.id === id);
  if (!task) return fail('Diese Aufgabe gibt es nicht.');
  const action = make(actorId);
  if (!TRANSITIONS[`${task.status}:${action.type}`]) return fail(NOT_POSSIBLE[action.type]);
  const result = applyAction(task, action, data.persons);
  if (!result.ok) return fail(result.error);
  return ok({ ...data, tasks: data.tasks.map((t) => (t.id === id ? result.value : t)) });
}

export function claimTask(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  return act(data, id, actorId, (a) => ({ type: 'claim', actorId: a }));
}
export function releaseTask(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  return act(data, id, actorId, (a) => ({ type: 'release', actorId: a }));
}
export function reportTask(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  return act(data, id, actorId, (a) => ({ type: 'report', actorId: a }));
}
export function approveTask(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  return act(data, id, actorId, (a) => ({ type: 'approve', actorId: a }));
}
export function rejectTask(
  data: FamilyData,
  id: Id,
  actorId: Id,
  reason: string,
): Result<FamilyData> {
  return act(data, id, actorId, (a) => ({ type: 'reject', actorId: a, reason }));
}

/** Only whoever created the task removes it (a finished task stays as the record until then). */
export function removeTask(data: FamilyData, id: Id, actorId: Id): Result<FamilyData> {
  const task = data.tasks.find((t) => t.id === id);
  if (!task) return fail('Diese Aufgabe gibt es nicht.');
  if (task.creatorId !== actorId)
    return fail('Nur wer die Aufgabe angelegt hat, kann sie löschen.');
  return ok({ ...data, tasks: data.tasks.filter((t) => t.id !== id) });
}
