// The "Neue Aufgabe" form as data: which task types it offers, the choices for who does it and who
// checks it, and how the form state becomes a NewTask. No React, so it is testable without a screen.
import type { NewTask } from '../actions/tasks.ts';
import { CREATABLE_TASK_TYPES } from '../actions/tasks.ts';
import type { FamilyData, Id, Review, TaskType } from '../model.ts';
import { TASK_TYPE_DEFAULTS } from '../tasks.ts';

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  once: 'Einmalig',
  recurring: 'Wiederkehrend',
  window: 'Zeitfenster',
  rotation: 'Reihum',
};

export const TASK_TYPE_OPTIONS: { value: TaskType; label: string }[] = CREATABLE_TASK_TYPES.map(
  (value) => ({ value, label: TASK_TYPE_LABELS[value] }),
);

export interface TaskFormState {
  title: string;
  description: string;
  type: TaskType;
  /** Deadline of a one-off task, '' = none. */
  due: string;
  /** Window of a 'window' task. */
  from: string;
  to: string;
  mandatory: boolean;
  /** '' = everyone (first come, first served), else a person id. */
  assignee: string;
  /** '' = none. */
  householdId: string;
  /** 'none' | 'creator' | 'any_adult' | 'person:<id>' */
  review: string;
}

export const ASSIGNEE_EVERYONE = '';

export function emptyTaskForm(type: TaskType = 'once'): TaskFormState {
  return {
    title: '',
    description: '',
    type,
    due: '',
    from: '',
    to: '',
    mandatory: TASK_TYPE_DEFAULTS[type].mandatory,
    assignee: ASSIGNEE_EVERYONE,
    householdId: '',
    review: 'none',
  };
}

/** Switching the type applies that type's default for "Pflicht" (data, TASK_TYPE_DEFAULTS). */
export function withType(form: TaskFormState, type: TaskType): TaskFormState {
  return { ...form, type, mandatory: TASK_TYPE_DEFAULTS[type].mandatory };
}

export function assigneeOptions(data: FamilyData): { value: string; label: string }[] {
  return [
    { value: ASSIGNEE_EVERYONE, label: 'Alle (wer zuerst kommt)' },
    ...data.persons.map((p) => ({ value: p.id, label: p.name })),
  ];
}

/** Who checks: nobody, the creator, any adult, or one named adult. */
export function reviewOptions(
  data: FamilyData,
  meId: Id | null,
): { value: string; label: string }[] {
  const me = data.persons.find((p) => p.id === meId);
  return [
    { value: 'none', label: 'Wird nicht geprüft' },
    { value: 'creator', label: me ? `Ich prüfe selbst (${me.name})` : 'Ich prüfe selbst' },
    { value: 'any_adult', label: 'Eine erwachsene Person prüft' },
    ...data.persons
      .filter((p) => p.role === 'adult')
      .map((p) => ({ value: `person:${p.id}`, label: `${p.name} prüft` })),
  ];
}

function reviewOf(value: string): Review {
  if (value.startsWith('person:')) return { mode: 'person', personId: value.slice(7) };
  if (value === 'creator' || value === 'any_adult') return { mode: value };
  return { mode: 'none' };
}

/** Form state -> action input. Empty optional fields are left out; the action validates the rest. */
export function newTaskFrom(form: TaskFormState, id: Id, creatorId: Id): NewTask {
  const task: NewTask = {
    id,
    title: form.title,
    type: form.type,
    creatorId,
    mandatory: form.mandatory,
    assignment:
      form.assignee === ASSIGNEE_EVERYONE
        ? { mode: 'open' }
        : { mode: 'assigned', personId: form.assignee },
    review: reviewOf(form.review),
  };
  if (form.description.trim()) task.description = form.description;
  if (form.householdId) task.householdId = form.householdId;
  if (form.type === 'window') task.window = { from: form.from, to: form.to };
  else if (form.due) task.due = form.due;
  return task;
}
