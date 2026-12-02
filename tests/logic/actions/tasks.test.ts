import { describe, expect, it } from 'vitest';
import {
  addTask,
  approveTask,
  claimTask,
  rejectTask,
  releaseTask,
  removeTask,
  reportTask,
  type NewTask,
} from '../../../src/logic/actions/tasks.ts';
import { removePerson } from '../../../src/logic/actions/persons.ts';
import { person } from '../fixtures.ts';
import { family, refuses, sequence, succeeds } from './helpers.ts';

const base = (extra: Partial<NewTask> = {}): NewTask => ({
  id: 't1',
  title: 'Müll raus',
  type: 'once',
  creatorId: 'mama',
  assignment: { mode: 'open' },
  review: { mode: 'creator' },
  ...extra,
});

describe('addTask', () => {
  it('creates an open task; a one-off task is not mandatory', () => {
    const d = succeeds(family(), (x) => addTask(x, base({ title: '  Müll raus ' }), 'mama'));
    expect(d.tasks[0]).toEqual({
      id: 't1',
      title: 'Müll raus',
      type: 'once',
      creatorId: 'mama',
      mandatory: false,
      assignment: { mode: 'open' },
      status: 'open',
      review: { mode: 'creator' },
      reminders: [],
    });
  });
  it('a window task is mandatory by default and carries its window', () => {
    const d = succeeds(family(), (x) =>
      addTask(
        x,
        base({ type: 'window', window: { from: '2026-11-25T08:00', to: '2026-11-25T10:00' } }),
        'mama',
      ),
    );
    expect(d.tasks[0]).toMatchObject({ mandatory: true, window: { from: '2026-11-25T08:00' } });
  });
  it('the creator can overrule the default', () => {
    const d = succeeds(family(), (x) =>
      addTask(x, base({ mandatory: true, due: '2026-11-26T18:00' }), 'mama'),
    );
    expect(d.tasks[0]).toMatchObject({ mandatory: true, due: '2026-11-26T18:00' });
  });
  it('a child may create a task, a guest may not', () => {
    succeeds(family(), (x) => addTask(x, base({ creatorId: 'kind' }), 'kind'));
    const d = { ...family(), persons: [...family().persons, person('gast', 'guest')] };
    refuses(d, (x) => addTask(x, base({ creatorId: 'gast' }), 'gast'), 'darf keine Aufgaben');
  });
  it('refuses a missing title, a taken id, a foreign creator, an unknown actor', () => {
    const d = succeeds(family(), (x) => addTask(x, base(), 'mama'));
    refuses(d, (x) => addTask(x, base({ id: 't2', title: ' ' }), 'mama'), 'Titel');
    refuses(d, (x) => addTask(x, base(), 'mama'), 'Kennung');
    refuses(d, (x) => addTask(x, base({ id: 't2', creatorId: 'papa' }), 'mama'), 'handelnde');
    refuses(d, (x) => addTask(x, base({ id: 't2', creatorId: 'zz' }), 'zz'), 'gibt es nicht');
  });
  it('recurring and rotating tasks are refused with a reason (no generator yet)', () => {
    refuses(family(), (x) => addTask(x, base({ type: 'recurring' }), 'mama'), 'noch nicht');
    refuses(family(), (x) => addTask(x, base({ type: 'rotation' }), 'mama'), 'noch nicht');
    refuses(family(), (x) => addTask(x, base({ type: 'x' as 'once' }), 'mama'), 'Unbekannte');
  });
  it('time fields: window needs both ends in order, a due date must be a real moment', () => {
    const win = (w?: NewTask['window'], due?: string) =>
      base({ type: 'window', ...(w ? { window: w } : {}), ...(due ? { due } : {}) });
    refuses(family(), (x) => addTask(x, win(), 'mama'), 'braucht Anfang');
    refuses(
      family(),
      (x) => addTask(x, win({ from: '2026-11-25T10:00', to: '2026-11-25T10:00' }), 'mama'),
      'endet nicht',
    );
    refuses(
      family(),
      (x) => addTask(x, win({ from: '2026-11-25', to: '2026-11-25T10:00' }), 'mama'),
      'ungültig',
    );
    refuses(
      family(),
      (x) =>
        addTask(
          x,
          win({ from: '2026-11-25T08:00', to: '2026-11-25T10:00' }, '2026-11-25T09:00'),
          'mama',
        ),
      'keine einzelne Frist',
    );
    refuses(family(), (x) => addTask(x, base({ due: 'morgen' }), 'mama'), 'Frist');
    refuses(
      family(),
      (x) =>
        addTask(x, base({ window: { from: '2026-11-25T08:00', to: '2026-11-25T10:00' } }), 'mama'),
      'Zeitfenster',
    );
  });
  it('checks the people and the household it refers to', () => {
    refuses(family(), (x) => addTask(x, base({ householdId: 'zz' }), 'mama'), 'Haushalt');
    refuses(
      family(),
      (x) => addTask(x, base({ assignment: { mode: 'assigned', personId: 'zz' } }), 'mama'),
      'zugewiesene',
    );
    refuses(
      family(),
      (x) => addTask(x, base({ assignment: { mode: 'group', personIds: [] } }), 'mama'),
      'keine Personen',
    );
    refuses(
      family(),
      (x) => addTask(x, base({ assignment: { mode: 'group', personIds: ['kind', 'zz'] } }), 'mama'),
      'Gruppe',
    );
    refuses(
      family(),
      (x) => addTask(x, base({ review: { mode: 'person', personId: 'zz' } }), 'mama'),
      'prüfende',
    );
  });
  it('the only possible doer cannot also be the reviewer', () => {
    refuses(
      family(),
      (x) =>
        addTask(
          x,
          base({
            assignment: { mode: 'assigned', personId: 'kind' },
            review: { mode: 'person', personId: 'kind' },
          }),
          'mama',
        ),
      'selbst prüfen',
    );
  });
});

describe('the task life cycle', () => {
  const withTask = (extra: Partial<NewTask> = {}) =>
    succeeds(family(), (x) => addTask(x, base(extra), 'mama'));

  it('open → taken → reported → verified, with review by the creator', () => {
    const d = sequence(withTask(), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => reportTask(x, 't1', 'kind'),
      (x) => approveTask(x, 't1', 'mama'),
    ]);
    expect(d.tasks[0]).toMatchObject({ status: 'verified', assigneeId: 'kind' });
  });
  it('without a review a report finishes the task at once', () => {
    const d = sequence(withTask({ review: { mode: 'none' } }), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => reportTask(x, 't1', 'kind'),
    ]);
    expect(d.tasks[0]!.status).toBe('verified');
  });
  it('first claim wins: the second gets a German reason', () => {
    const d = succeeds(withTask(), (x) => claimTask(x, 't1', 'kind'));
    refuses(d, (x) => claimTask(x, 't1', 'papa'), 'schon jemand übernommen');
  });
  it('an assigned task can only be taken by the assigned person', () => {
    const d = withTask({ assignment: { mode: 'assigned', personId: 'kind' } });
    refuses(d, (x) => claimTask(x, 't1', 'papa'), 'nicht für dich');
    succeeds(d, (x) => claimTask(x, 't1', 'kind'));
  });
  it('a group task can be taken by a member only', () => {
    const d = withTask({ assignment: { mode: 'group', personIds: ['kind', 'papa'] } });
    refuses(d, (x) => claimTask(x, 't1', 'mama'), 'nicht für dich');
    succeeds(d, (x) => claimTask(x, 't1', 'papa'));
  });
  it('handing back reopens it for everyone entitled', () => {
    const d = sequence(withTask(), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => releaseTask(x, 't1', 'kind'),
    ]);
    expect(d.tasks[0]!.status).toBe('open');
    expect('assigneeId' in d.tasks[0]!).toBe(false);
    refuses(d, (x) => releaseTask(x, 't1', 'kind'), 'nicht übernommen');
  });
  it('only the doer hands back or reports', () => {
    const d = succeeds(withTask(), (x) => claimTask(x, 't1', 'kind'));
    refuses(d, (x) => releaseTask(x, 't1', 'papa'), 'Nur wer');
    refuses(d, (x) => reportTask(x, 't1', 'papa'), 'Nur wer');
  });
  it('reporting an open task is refused with a reason', () => {
    refuses(withTask(), (x) => reportTask(x, 't1', 'kind'), 'nicht übernommen');
  });
  it('the doer never approves their own work', () => {
    const d = sequence(withTask({ review: { mode: 'any_adult' } }), [
      (x) => claimTask(x, 't1', 'mama'),
      (x) => reportTask(x, 't1', 'mama'),
    ]);
    refuses(d, (x) => approveTask(x, 't1', 'mama'), 'nicht prüfen');
    succeeds(d, (x) => approveTask(x, 't1', 'papa'));
  });
  it('a child cannot review when the review is for an adult', () => {
    const d = sequence(withTask({ review: { mode: 'any_adult' } }), [
      (x) => claimTask(x, 't1', 'papa'),
      (x) => reportTask(x, 't1', 'papa'),
    ]);
    refuses(d, (x) => approveTask(x, 't1', 'kind'), 'nicht prüfen');
  });
  it('rejecting needs a reason, sends it back to the doer and keeps the reason', () => {
    const reported = sequence(withTask(), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => reportTask(x, 't1', 'kind'),
    ]);
    refuses(reported, (x) => rejectTask(x, 't1', 'mama', '  '), 'Begründung');
    const d = succeeds(reported, (x) => rejectTask(x, 't1', 'mama', ' Ecke fehlt '));
    expect(d.tasks[0]).toMatchObject({
      status: 'taken',
      assigneeId: 'kind',
      rejection: { reason: 'Ecke fehlt', by: 'mama' },
    });
  });
  it('reporting again clears the old rejection', () => {
    const d = sequence(withTask(), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => reportTask(x, 't1', 'kind'),
      (x) => rejectTask(x, 't1', 'mama', 'nochmal'),
      (x) => reportTask(x, 't1', 'kind'),
    ]);
    expect('rejection' in d.tasks[0]!).toBe(false);
    expect(d.tasks[0]!.status).toBe('reported');
  });
  it('approving or rejecting a task that waits for nothing is refused', () => {
    refuses(withTask(), (x) => approveTask(x, 't1', 'mama'), 'nicht auf eine Prüfung');
    refuses(withTask(), (x) => rejectTask(x, 't1', 'mama', 'x'), 'nicht auf eine Prüfung');
  });
  it('a finished task cannot be taken again', () => {
    const d = sequence(withTask({ review: { mode: 'none' } }), [
      (x) => claimTask(x, 't1', 'kind'),
      (x) => reportTask(x, 't1', 'kind'),
    ]);
    refuses(d, (x) => claimTask(x, 't1', 'papa'), 'erledigt');
  });
  it('unknown task / unknown actor', () => {
    refuses(withTask(), (x) => claimTask(x, 'zz', 'kind'), 'gibt es nicht');
    refuses(withTask(), (x) => claimTask(x, 't1', 'zz'), 'handelnde');
  });
  it('a guest may take a task meant for them', () => {
    const d = {
      ...family(),
      persons: [...family().persons, person('gast', 'guest')],
    };
    const withIt = succeeds(d, (x) =>
      addTask(x, base({ assignment: { mode: 'assigned', personId: 'gast' } }), 'mama'),
    );
    succeeds(withIt, (x) => claimTask(x, 't1', 'gast'));
  });
  it('only the creator removes a task', () => {
    const d = withTask();
    refuses(d, (x) => removeTask(x, 't1', 'papa'), 'angelegt');
    expect(succeeds(d, (x) => removeTask(x, 't1', 'mama')).tasks).toEqual([]);
    refuses(d, (x) => removeTask(x, 'zz', 'mama'), 'gibt es nicht');
  });
  it('a person that works on a task cannot be removed meanwhile', () => {
    const d = sequence(withTask(), [(x) => claimTask(x, 't1', 'kind')]);
    refuses(d, (x) => removePerson(x, 'kind'), 'Aufgabe');
  });
});
