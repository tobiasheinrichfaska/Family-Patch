import {
  applyAction,
  canReview,
  canSeeTask,
  escalationTarget,
  isOverdue,
  nextInRotation,
  occursOn,
  reminderMoment,
} from '../../src/logic/tasks.ts';
import { person, task } from './fixtures.ts';

const people = [person('mama'), person('papa'), person('kim', 'child'), person('gast', 'guest')];
const ok = (r: ReturnType<typeof applyAction>) => {
  if (!r.ok) throw new Error(r.error);
  return r.value;
};

describe('claiming', () => {
  it('takes an open task', () => {
    const t = ok(applyAction(task(), { type: 'claim', actorId: 'kim' }, people));
    expect(t).toMatchObject({ status: 'taken', assigneeId: 'kim' });
  });

  it('refuses a second claim: first wins', () => {
    const first = ok(applyAction(task(), { type: 'claim', actorId: 'kim' }, people));
    const second = applyAction(first, { type: 'claim', actorId: 'papa' }, people);
    expect(second.ok).toBe(false);
    expect(first.assigneeId).toBe('kim');
  });

  it('refuses a claim by someone it is not assigned to', () => {
    const t = task({ assignment: { mode: 'assigned', personId: 'mama' } });
    expect(applyAction(t, { type: 'claim', actorId: 'kim' }, people).ok).toBe(false);
    expect(applyAction(t, { type: 'claim', actorId: 'mama' }, people).ok).toBe(true);
  });

  it('lets only group members claim a group task', () => {
    const t = task({ assignment: { mode: 'group', personIds: ['mama', 'kim'] } });
    expect(applyAction(t, { type: 'claim', actorId: 'papa' }, people).ok).toBe(false);
    expect(applyAction(t, { type: 'claim', actorId: 'kim' }, people).ok).toBe(true);
  });

  it('lets the assignee release the task, nobody else', () => {
    const taken = ok(applyAction(task(), { type: 'claim', actorId: 'kim' }, people));
    expect(applyAction(taken, { type: 'release', actorId: 'papa' }, people).ok).toBe(false);
    const released = ok(applyAction(taken, { type: 'release', actorId: 'kim' }, people));
    expect(released.status).toBe('open');
    expect(released.assigneeId).toBeUndefined();
  });
});

describe('reporting and review', () => {
  const taken = (review = task().review) =>
    ok(applyAction(task({ review }), { type: 'claim', actorId: 'kim' }, people));

  it('verifies at once when no review is required', () => {
    expect(
      ok(applyAction(taken({ mode: 'none' }), { type: 'report', actorId: 'kim' }, people)).status,
    ).toBe('verified');
  });

  it('waits for the review when one is required', () => {
    expect(
      ok(applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'kim' }, people))
        .status,
    ).toBe('reported');
  });

  it('refuses a report by someone else', () => {
    expect(
      applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'papa' }, people).ok,
    ).toBe(false);
  });

  it('lets only the creator approve in creator mode', () => {
    const reported = ok(
      applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'kim' }, people),
    );
    expect(applyAction(reported, { type: 'approve', actorId: 'papa' }, people).ok).toBe(false);
    expect(ok(applyAction(reported, { type: 'approve', actorId: 'mama' }, people)).status).toBe(
      'verified',
    );
  });

  it('never lets the assignee review, even in any_adult mode', () => {
    const t = task({ review: { mode: 'any_adult' }, assigneeId: 'papa', status: 'reported' });
    expect(canReview(t, 'papa', people)).toBe(false);
    expect(canReview(t, 'mama', people)).toBe(true);
    expect(canReview(t, 'kim', people)).toBe(false); // a child is no adult
  });

  it('accepts a named reviewer only', () => {
    const t = task({
      review: { mode: 'person', personId: 'papa' },
      assigneeId: 'kim',
      status: 'reported',
    });
    expect(canReview(t, 'papa', people)).toBe(true);
    expect(canReview(t, 'mama', people)).toBe(false);
  });

  it('sends a rejected task back to taken with the reason, kept for the assignee', () => {
    const reported = ok(
      applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'kim' }, people),
    );
    const back = ok(
      applyAction(
        reported,
        { type: 'reject', actorId: 'mama', reason: ' Tonne fehlt noch ' },
        people,
      ),
    );
    expect(back).toMatchObject({
      status: 'taken',
      assigneeId: 'kim',
      rejection: { reason: 'Tonne fehlt noch', by: 'mama' },
    });
  });

  it('requires a reason to reject', () => {
    const reported = ok(
      applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'kim' }, people),
    );
    expect(
      applyAction(reported, { type: 'reject', actorId: 'mama', reason: '   ' }, people).ok,
    ).toBe(false);
  });

  it('clears the old rejection when the task is reported again', () => {
    const reported = ok(
      applyAction(taken({ mode: 'creator' }), { type: 'report', actorId: 'kim' }, people),
    );
    const back = ok(
      applyAction(reported, { type: 'reject', actorId: 'mama', reason: 'nochmal' }, people),
    );
    const again = ok(applyAction(back, { type: 'report', actorId: 'kim' }, people));
    expect(again.rejection).toBeUndefined();
  });

  it('refuses impossible transitions', () => {
    expect(applyAction(task(), { type: 'report', actorId: 'kim' }, people).ok).toBe(false);
    expect(
      applyAction(task({ status: 'verified' }), { type: 'claim', actorId: 'kim' }, people).ok,
    ).toBe(false);
  });
});

describe('visibility', () => {
  it('shows a guest only their own tasks', () => {
    const guest = people[3]!;
    expect(canSeeTask(task({ assignment: { mode: 'assigned', personId: 'mama' } }), guest)).toBe(
      false,
    );
    expect(canSeeTask(task({ assignment: { mode: 'assigned', personId: 'gast' } }), guest)).toBe(
      true,
    );
    expect(canSeeTask(task({ assigneeId: 'gast', status: 'taken' }), guest)).toBe(true);
  });

  it('regression: a guest does not see an open-for-all task once someone else took it', () => {
    const guest = people[3]!;
    expect(canSeeTask(task(), guest)).toBe(true); // still open: the guest could take it
    expect(canSeeTask(task({ status: 'taken', assigneeId: 'kim' }), guest)).toBe(false);
    expect(canSeeTask(task({ status: 'reported', assigneeId: 'kim' }), guest)).toBe(false);
  });

  it('shows everything to adults and children', () => {
    expect(
      canSeeTask(task({ assignment: { mode: 'assigned', personId: 'mama' } }), people[2]!),
    ).toBe(true);
  });
});

describe('overdue and escalation', () => {
  const due = task({
    due: '2026-11-21T18:00',
    mandatory: true,
    status: 'taken',
    assigneeId: 'kim',
  });

  it('is overdue only after the due moment and while not verified', () => {
    expect(isOverdue(due, '2026-11-21T18:00')).toBe(false);
    expect(isOverdue(due, '2026-11-21T18:01')).toBe(true);
    expect(isOverdue({ ...due, status: 'verified' }, '2026-11-22T00:00')).toBe(false);
  });

  it('uses the end of a window', () => {
    const w = task({ window: { from: '2026-11-21T15:00', to: '2026-11-21T16:00' } });
    expect(isOverdue(w, '2026-11-21T15:30')).toBe(false);
    expect(isOverdue(w, '2026-11-21T16:30')).toBe(true);
  });

  it('is never overdue without a time', () => {
    expect(isOverdue(task(), '2030-01-01T00:00')).toBe(false);
  });

  it('escalates only mandatory overdue tasks, to the creator', () => {
    expect(escalationTarget(due, '2026-11-21T19:00')).toBe('mama');
    expect(escalationTarget({ ...due, mandatory: false }, '2026-11-21T19:00')).toBeNull();
    expect(escalationTarget(due, '2026-11-21T17:00')).toBeNull();
  });
});

describe('recurrence', () => {
  it('matches weekdays', () => {
    expect(occursOn({ type: 'weekdays', days: [1, 4] }, '2026-11-23')).toBe(true); // Monday
    expect(occursOn({ type: 'weekdays', days: [1, 4] }, '2026-11-24')).toBe(false);
  });

  it('matches every n days from the anchor, never before it', () => {
    const r = { type: 'every_days', anchor: '2026-11-21', n: 3 } as const;
    expect(occursOn(r, '2026-11-21')).toBe(true);
    expect(occursOn(r, '2026-11-24')).toBe(true);
    expect(occursOn(r, '2026-11-23')).toBe(false);
    expect(occursOn(r, '2026-11-18')).toBe(false);
  });

  it('never matches an invalid interval', () => {
    expect(occursOn({ type: 'every_days', anchor: '2026-11-21', n: 0 }, '2026-11-21')).toBe(false);
  });
});

describe('rotation', () => {
  const rot = ['anna', 'ben', 'cem'];

  it('starts with the first present person', () => {
    expect(nextInRotation(rot, undefined, () => true)).toBe('anna');
  });

  it('goes on after the last one and wraps around', () => {
    expect(nextInRotation(rot, 'anna', () => true)).toBe('ben');
    expect(nextInRotation(rot, 'cem', () => true)).toBe('anna');
  });

  it('skips absent persons', () => {
    expect(nextInRotation(rot, 'anna', (id) => id !== 'ben')).toBe('cem');
  });

  it('returns null when nobody is present or the rotation is empty', () => {
    expect(nextInRotation(rot, 'anna', () => false)).toBeNull();
    expect(nextInRotation([], undefined, () => true)).toBeNull();
  });

  it('starts at the beginning when the last person left the rotation', () => {
    expect(nextInRotation(rot, 'gone', () => true)).toBe('anna');
  });
});

describe('reminder moments', () => {
  it('uses the absolute time or counts back from the due moment', () => {
    const t = task({ due: '2026-11-21T18:00' });
    expect(reminderMoment(t, { type: 'at', at: '2026-11-21T09:00' })).toBe('2026-11-21T09:00');
    expect(reminderMoment(t, { type: 'before_due', minutes: 90 })).toBe('2026-11-21T16:30');
  });

  it('has no moment for before_due without a due time', () => {
    expect(reminderMoment(task(), { type: 'before_due', minutes: 10 })).toBeNull();
  });
});
