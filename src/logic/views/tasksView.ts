// View models of the task pages ("Meine", "Alle", "Zu prüfen"). Pure: "now" comes in. The rules
// (who may claim, who may review, what is overdue) are the ones in ../tasks.ts and ../permissions.ts.
import { formatMoment, formatWindow } from '../format.ts';
import { TASK_STATUS_LABELS } from '../labels.ts';
import type { FamilyData, Id, Person, Task, TaskStatus } from '../model.ts';
import { can } from '../permissions.ts';
import { canReview, canSeeTask, isAssignable, isOverdue } from '../tasks.ts';
import { momentToMinutes, type Moment } from '../time.ts';

export interface TaskRow {
  id: Id;
  title: string;
  description: string | null;
  status: TaskStatus;
  statusLabel: string;
  creatorName: string;
  assigneeName: string | null;
  /** 'Für alle' / 'Für Mama' / 'Für Mama, Papa' */
  forText: string;
  /** 'Bis 23.11.2026, 18:00' / 'Am 23.11.2026, 08:00–10:00' / null */
  whenText: string | null;
  overdue: boolean;
  mandatory: boolean;
  householdName: string | null;
  /** 'Wird nicht geprüft' / 'Prüft: Mama' / 'Prüft: eine erwachsene Person' */
  reviewText: string;
  rejection: { reason: string; byName: string } | null;
  canClaim: boolean;
  canRelease: boolean;
  canReport: boolean;
  /** Approve and reject are allowed for the same people. */
  canReview: boolean;
  canRemove: boolean;
}

const nameOf = (data: FamilyData, id: Id | undefined): string =>
  data.persons.find((p) => p.id === id)?.name ?? 'jemand';

function forText(data: FamilyData, task: Task): string {
  const a = task.assignment;
  if (a.mode === 'open') return 'Für alle';
  if (a.mode === 'assigned') return `Für ${nameOf(data, a.personId)}`;
  return `Für ${a.personIds.map((id) => nameOf(data, id)).join(', ')}`;
}

function reviewText(data: FamilyData, task: Task): string {
  const r = task.review;
  if (r.mode === 'none') return 'Wird nicht geprüft';
  if (r.mode === 'creator') return `Prüft: ${nameOf(data, task.creatorId)}`;
  if (r.mode === 'person') return `Prüft: ${nameOf(data, r.personId)}`;
  return 'Prüft: eine erwachsene Person';
}

function whenText(task: Task): string | null {
  if (task.window) return `Am ${formatWindow(task.window.from, task.window.to)}`;
  if (task.due) return `Bis ${formatMoment(task.due)}`;
  return null;
}

function toRow(data: FamilyData, task: Task, me: Person | undefined, now: Moment): TaskRow {
  const mayAct = me !== undefined && can(me, 'claim_task');
  const mine = me !== undefined && task.assigneeId === me.id;
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? null,
    status: task.status,
    statusLabel: TASK_STATUS_LABELS[task.status],
    creatorName: nameOf(data, task.creatorId),
    assigneeName: task.assigneeId === undefined ? null : nameOf(data, task.assigneeId),
    forText: forText(data, task),
    whenText: whenText(task),
    overdue: isOverdue(task, now),
    mandatory: task.mandatory,
    householdName: data.households.find((h) => h.id === task.householdId)?.name ?? null,
    reviewText: reviewText(data, task),
    rejection: task.rejection
      ? { reason: task.rejection.reason, byName: nameOf(data, task.rejection.by) }
      : null,
    canClaim: mayAct && task.status === 'open' && isAssignable(task, me.id),
    canRelease: mayAct && task.status === 'taken' && mine,
    canReport: mayAct && task.status === 'taken' && mine,
    canReview:
      me !== undefined && task.status === 'reported' && canReview(task, me.id, data.persons),
    canRemove: me !== undefined && task.creatorId === me.id,
  };
}

const END_OF_TIME = Number.MAX_SAFE_INTEGER;

/** Earliest deadline first, tasks without a time after those with one, then by title. */
function byUrgency(a: Task, b: Task): number {
  const end = (t: Task) => {
    const m = t.window?.to ?? t.due;
    return m === undefined ? END_OF_TIME : momentToMinutes(m);
  };
  return end(a) - end(b) || a.title.localeCompare(b.title, 'de');
}

export interface TasksView {
  /** Mine to do or for me and not yet taken; includes what came back rejected. */
  mine: TaskRow[];
  /** Everything the person may see that is not finished. */
  all: TaskRow[];
  /** Waiting for this person's review. */
  toReview: TaskRow[];
  /** Finished, newest deadline last in the list. */
  done: TaskRow[];
  canCreate: boolean;
}

export function tasksView(data: FamilyData, meId: Id | null, now: Moment): TasksView {
  const me = meId === null ? undefined : data.persons.find((p) => p.id === meId);
  const visible = (me ? data.tasks.filter((t) => canSeeTask(t, me)) : []).sort(byUrgency);
  const rows = visible.map((t) => ({ task: t, row: toRow(data, t, me, now) }));
  const unfinished = rows.filter((r) => r.task.status !== 'verified');
  const isMine = (t: Task) =>
    me !== undefined &&
    (t.assigneeId === me.id ||
      (t.status === 'open' && t.assignment.mode !== 'open' && isAssignable(t, me.id)));
  return {
    mine: unfinished.filter((r) => isMine(r.task)).map((r) => r.row),
    all: unfinished.map((r) => r.row),
    toReview: unfinished.filter((r) => r.row.canReview).map((r) => r.row),
    done: rows.filter((r) => r.task.status === 'verified').map((r) => r.row),
    canCreate: me !== undefined && can(me, 'create_task'),
  };
}
