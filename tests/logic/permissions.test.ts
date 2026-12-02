import { can, canAddException, recipientsFor } from '../../src/logic/permissions.ts';
import { parentOf, person, task } from './fixtures.ts';

const mama = person('mama');
const papa = person('papa');
const kim = person('kim', 'child');
const gast = person('gast', 'guest');
const relations = [parentOf('mama', 'kim', { custodial: true })];

describe('permissions', () => {
  it('lets only adults change relations, households and memberships', () => {
    for (const a of ['edit_relations', 'edit_households', 'edit_memberships'] as const) {
      expect(can(mama, a)).toBe(true);
      expect(can(kim, a)).toBe(false);
      expect(can(gast, a)).toBe(false);
    }
  });

  it('lets children take tasks, use the list and sign up for meals', () => {
    expect(can(kim, 'claim_task')).toBe(true);
    expect(can(kim, 'shopping')).toBe(true);
    expect(can(kim, 'signup')).toBe(true);
  });

  it('keeps guests away from the shopping list', () => {
    expect(can(gast, 'shopping')).toBe(false);
    expect(can(gast, 'claim_task')).toBe(true);
  });

  it("lets a child enter their own exception, not another child's", () => {
    const lea = person('lea', 'child');
    expect(canAddException(kim, kim, relations)).toBe(true);
    expect(canAddException(kim, lea, relations)).toBe(false);
  });

  it('lets only a guardian enter an exception for a child', () => {
    expect(canAddException(mama, kim, relations)).toBe(true);
    expect(canAddException(papa, kim, relations)).toBe(false);
    expect(canAddException(papa, person('kim', 'child', ['papa']), relations)).toBe(true);
  });
});

describe('who is told', () => {
  const ctxBase = { relations, persons: [mama, papa, kim, gast] };

  it('tells the guardians when a child enters an exception, not the child', () => {
    expect(
      recipientsFor('exception_by_child', { ...ctxBase, actorId: 'kim', subject: kim }),
    ).toEqual(['mama']);
  });

  it('tells the assignee about a new assignment, unless they assigned it themselves', () => {
    const t = task({ assignment: { mode: 'assigned', personId: 'kim' } });
    expect(recipientsFor('task_assigned', { ...ctxBase, actorId: 'mama', task: t })).toEqual([
      'kim',
    ]);
    expect(recipientsFor('task_assigned', { ...ctxBase, actorId: 'kim', task: t })).toEqual([]);
  });

  it('asks every adult to review in any_adult mode, but not the person who did it', () => {
    const t = task({ review: { mode: 'any_adult' }, assigneeId: 'papa', status: 'reported' });
    expect(recipientsFor('task_reported', { ...ctxBase, actorId: 'papa', task: t })).toEqual([
      'mama',
    ]);
  });

  it('asks the named reviewer and the creator in their modes', () => {
    const named = task({ review: { mode: 'person', personId: 'papa' }, assigneeId: 'kim' });
    expect(recipientsFor('task_reported', { ...ctxBase, actorId: 'kim', task: named })).toEqual([
      'papa',
    ]);
    const creator = task({ review: { mode: 'creator' }, assigneeId: 'kim' });
    expect(recipientsFor('task_reported', { ...ctxBase, actorId: 'kim', task: creator })).toEqual([
      'mama',
    ]);
  });

  it('tells the assignee about a rejection and the creator about an overdue task', () => {
    const t = task({ assigneeId: 'kim', creatorId: 'mama' });
    expect(recipientsFor('task_rejected', { ...ctxBase, actorId: 'mama', task: t })).toEqual([
      'kim',
    ]);
    expect(recipientsFor('task_overdue', { ...ctxBase, actorId: 'system', task: t })).toEqual([
      'mama',
    ]);
  });

  it('tells the cook about late meal changes', () => {
    expect(
      recipientsFor('meal_late_request', { ...ctxBase, actorId: 'kim', cookId: 'papa' }),
    ).toEqual(['papa']);
    expect(
      recipientsFor('meal_late_cancel', { ...ctxBase, actorId: 'papa', cookId: 'papa' }),
    ).toEqual([]);
  });

  it('tells the household when someone goes shopping, without duplicates or the actor', () => {
    expect(
      recipientsFor('shopping_started', {
        ...ctxBase,
        actorId: 'mama',
        householdMemberIds: ['mama', 'papa', 'papa', 'kim'],
      }),
    ).toEqual(['papa', 'kim']);
  });
});
