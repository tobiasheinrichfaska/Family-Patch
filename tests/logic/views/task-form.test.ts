import { describe, expect, it } from 'vitest';
import { addTask } from '../../../src/logic/actions/tasks.ts';
import {
  assigneeOptions,
  emptyTaskForm,
  newTaskFrom,
  reviewOptions,
  TASK_TYPE_OPTIONS,
  withType,
} from '../../../src/logic/views/taskForm.ts';
import { person } from '../fixtures.ts';
import { family, succeeds } from '../actions/helpers.ts';

describe('task form data', () => {
  it('offers only the types that can be created', () => {
    expect(TASK_TYPE_OPTIONS).toEqual([
      { value: 'once', label: 'Einmalig' },
      { value: 'window', label: 'Zeitfenster' },
    ]);
  });
  it('every offered type is accepted by addTask (the form cannot offer what the action refuses)', () => {
    for (const { value } of TASK_TYPE_OPTIONS) {
      const form = {
        ...withType(emptyTaskForm(), value),
        title: 'x',
        from: '2026-11-25T08:00',
        to: '2026-11-25T09:00',
      };
      succeeds(family(), (d) => addTask(d, newTaskFrom(form, 't', 'mama'), 'mama'));
    }
  });
  it('switching the type applies its default for "Pflicht"', () => {
    expect(emptyTaskForm().mandatory).toBe(false);
    expect(withType(emptyTaskForm(), 'window').mandatory).toBe(true);
    expect(withType(withType(emptyTaskForm(), 'window'), 'once').mandatory).toBe(false);
  });
  it('assignee choices: everyone first, then each person', () => {
    expect(assigneeOptions(family()).map((o) => o.label)).toEqual([
      'Alle (wer zuerst kommt)',
      'mama',
      'papa',
      'kind',
    ]);
  });
  it('review choices: none, self, any adult, and each adult by name (never a child)', () => {
    const d = { ...family(), persons: [...family().persons, person('gast', 'guest')] };
    expect(reviewOptions(d, 'mama')).toEqual([
      { value: 'none', label: 'Wird nicht geprüft' },
      { value: 'creator', label: 'Ich prüfe selbst (mama)' },
      { value: 'any_adult', label: 'Eine erwachsene Person prüft' },
      { value: 'person:mama', label: 'mama prüft' },
      { value: 'person:papa', label: 'papa prüft' },
    ]);
    expect(reviewOptions(d, null)[1]!.label).toBe('Ich prüfe selbst');
  });
});

describe('newTaskFrom', () => {
  const base = { ...emptyTaskForm(), title: 'Müll' };
  it('leaves empty optional fields out', () => {
    expect(newTaskFrom(base, 't1', 'mama')).toEqual({
      id: 't1',
      title: 'Müll',
      type: 'once',
      creatorId: 'mama',
      mandatory: false,
      assignment: { mode: 'open' },
      review: { mode: 'none' },
    });
  });
  it('maps assignee, review, household, description and deadline', () => {
    const t = newTaskFrom(
      {
        ...base,
        description: 'sofort',
        assignee: 'kind',
        householdId: 'h1',
        due: '2026-11-26T18:00',
        review: 'person:papa',
      },
      't1',
      'mama',
    );
    expect(t).toMatchObject({
      description: 'sofort',
      assignment: { mode: 'assigned', personId: 'kind' },
      householdId: 'h1',
      due: '2026-11-26T18:00',
      review: { mode: 'person', personId: 'papa' },
    });
    expect(newTaskFrom({ ...base, review: 'creator' }, 't', 'mama').review).toEqual({
      mode: 'creator',
    });
    expect(newTaskFrom({ ...base, review: 'any_adult' }, 't', 'mama').review).toEqual({
      mode: 'any_adult',
    });
    expect(newTaskFrom({ ...base, review: 'bogus' }, 't', 'mama').review).toEqual({ mode: 'none' });
  });
  it('a window task carries the window and ignores a leftover deadline', () => {
    const t = newTaskFrom(
      {
        ...withType(base, 'window'),
        due: '2026-11-30T10:00',
        from: '2026-11-25T08:00',
        to: '2026-11-25T09:00',
      },
      't',
      'mama',
    );
    expect(t.window).toEqual({ from: '2026-11-25T08:00', to: '2026-11-25T09:00' });
    expect('due' in t).toBe(false);
  });
});
