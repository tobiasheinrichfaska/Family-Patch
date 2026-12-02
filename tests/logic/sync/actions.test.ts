// Every action of the app, applied to a start state: diffToChanges -> applied to a replica built from
// the start state -> dataFromReplica must equal the action's own result. A new action must be added
// to ACTIONS (the completeness test fails otherwise).
import { describe, expect, it } from 'vitest';
import * as actions from '../../../src/logic/actions/index.ts';
import type { Result } from '../../../src/logic/actions/result.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import {
  canonicalData,
  canonicalJson,
  dataFromReplica,
  diffToChanges,
} from '../../../src/logic/sync/index.ts';
import { family, succeeds } from '../actions/helpers.ts';
import { change, replicaOf, world } from './helpers.ts';

type Step = (d: FamilyData) => Result<FamilyData>;
interface Case {
  start: () => FamilyData;
  run: Step;
}

const NOW = '2026-11-25T12:00';
const withMore =
  (...steps: Step[]) =>
  () =>
    steps.reduce((d, s) => succeeds(d, s), family());
const taskIn =
  (extra: Partial<actions.NewTask> = {}): Step =>
  (d) =>
    actions.addTask(
      d,
      {
        id: 't1',
        title: 'Müll',
        type: 'once',
        creatorId: 'mama',
        assignment: { mode: 'open' },
        review: { mode: 'creator' },
        ...extra,
      },
      'mama',
    );
const meal: Step = (d) =>
  actions.addMeal(d, { id: 'm1', householdId: 'h1', day: '2026-11-26', slot: 'dinner' }, 'mama');
const item: Step = (d) =>
  actions.addShoppingItem(
    d,
    { id: 'si1', householdId: 'h1', text: 'Milch', addedBy: 'mama', addedAt: '2026-11-20T09:00' },
    'mama',
  );
const regular: Step = (d) =>
  actions.addRegularMembership(d, {
    id: 'ms2',
    personId: 'kind',
    householdId: 'h2',
    rule: { type: 'weekdays', days: [1, 2] },
  });
const exception: Step = (d) =>
  actions.addException(
    d,
    {
      id: 'x1',
      personId: 'kind',
      householdId: 'h2',
      from: '2026-12-01',
      to: '2026-12-03',
      note: 'Ferien',
      enteredBy: 'mama',
      createdAt: 1,
    },
    'mama',
  );

export const ACTIONS: Record<string, Case> = {
  createGroup: {
    start: () => ({
      ...family(),
      group: { id: '', name: '' },
      persons: [],
      devices: [],
      relations: [],
      households: [],
    }),
    run: (d) =>
      actions.createGroup(d, {
        name: 'Patchwork',
        owner: { id: 'mama', name: 'Mama' },
        device: { id: 'dm', name: 'Handy' },
      }),
  },
  renameGroup: { start: family, run: (d) => actions.renameGroup(d, 'Neue Familie') },
  addPerson: {
    start: family,
    run: (d) => actions.addPerson(d, { id: 'oma', name: 'Oma', role: 'guest', managedBy: [] }),
  },
  updatePerson: {
    start: family,
    run: (d) => actions.updatePerson(d, 'kind', { name: 'Kim K.', managedBy: ['mama', 'papa'] }),
  },
  removePerson: {
    start: withMore((d) =>
      actions.addPerson(d, { id: 'oma', name: 'Oma', role: 'guest', managedBy: [] }),
    ),
    run: (d) => actions.removePerson(d, 'oma'),
  },
  addDevice: {
    start: family,
    run: (d) => actions.addDevice(d, { id: 'd-papa', personId: 'papa', name: 'Tablet' }),
  },
  addHousehold: { start: family, run: (d) => actions.addHousehold(d, { id: 'h3', name: 'Oma' }) },
  renameHousehold: { start: family, run: (d) => actions.renameHousehold(d, 'h1', 'Zuhause') },
  removeHousehold: {
    start: withMore(regular, (d) => actions.addHousehold(d, { id: 'h3', name: 'Oma' })),
    run: (d) => actions.removeHousehold(d, 'h2'),
  },
  addRelation: {
    start: family,
    run: (d) =>
      actions.addRelation(d, {
        id: 'pt',
        kind: 'partner',
        from: 'mama',
        to: 'papa',
        validFrom: '2020-01-01',
      }),
  },
  updateRelation: {
    start: family,
    run: (d) => actions.updateRelation(d, 'mama>kind', { custodial: false, validTo: '2030-01-01' }),
  },
  endRelation: { start: family, run: (d) => actions.endRelation(d, 'mama>kind', '2026-10-31') },
  removeRelation: { start: family, run: (d) => actions.removeRelation(d, 'mama>kind') },
  setPrimaryHousehold: {
    start: withMore((d) =>
      actions.setPrimaryHousehold(d, { id: 'ms1', personId: 'kind', householdId: 'h1' }),
    ),
    run: (d) =>
      actions.setPrimaryHousehold(d, {
        id: 'ms9',
        personId: 'kind',
        householdId: 'h2',
        from: '2026-12-01',
      }),
  },
  addRegularMembership: { start: family, run: regular },
  addOccasionalMembership: {
    start: family,
    run: (d) =>
      actions.addOccasionalMembership(d, {
        id: 'ms3',
        personId: 'kind',
        householdId: 'h2',
        validFrom: '2026-01-01',
      }),
  },
  updateMembershipRule: {
    start: withMore(regular),
    run: (d) =>
      actions.updateMembershipRule(d, 'ms2', {
        type: 'cycle',
        anchor: '2026-11-06',
        lengthWeeks: 2,
        presentWeeks: [0],
      }),
  },
  updateMembershipValidity: {
    start: withMore(regular),
    run: (d) =>
      actions.updateMembershipValidity(d, 'ms2', {
        validFrom: '2026-01-01',
        validTo: '2027-01-01',
      }),
  },
  removeMembership: { start: withMore(regular), run: (d) => actions.removeMembership(d, 'ms2') },
  addException: { start: family, run: exception },
  revokeException: {
    start: withMore(exception),
    run: (d) => actions.revokeException(d, 'x1', 'mama'),
  },
  addShoppingGroup: {
    start: family,
    run: (d) => actions.addShoppingGroup(d, { id: 'sg1', name: 'Rewe', kind: 'store' }, 'mama'),
  },
  removeShoppingGroup: {
    start: withMore(
      (d) => actions.addShoppingGroup(d, { id: 'sg1', name: 'Rewe', kind: 'store' }, 'mama'),
      item,
    ),
    run: (d) => actions.removeShoppingGroup(d, 'sg1', 'mama'),
  },
  addShoppingItem: { start: family, run: item },
  checkShoppingItem: {
    start: withMore(item),
    run: (d) => actions.checkShoppingItem(d, 'si1', 'papa', NOW),
  },
  uncheckShoppingItem: {
    start: withMore(item, (d) => actions.checkShoppingItem(d, 'si1', 'papa', NOW)),
    run: (d) => actions.uncheckShoppingItem(d, 'si1', 'papa', NOW),
  },
  removeShoppingItem: {
    start: withMore(item),
    run: (d) => actions.removeShoppingItem(d, 'si1', 'mama'),
  },
  startShopping: {
    start: withMore(item),
    run: (d) => actions.startShopping(d, { householdId: 'h1', ungrouped: true }, 'papa'),
  },
  endShopping: {
    start: withMore(item, (d) =>
      actions.startShopping(d, { householdId: 'h1', ungrouped: true }, 'papa'),
    ),
    run: (d) => actions.endShopping(d, 'papa'),
  },
  addTask: {
    start: family,
    run: taskIn({
      description: 'Gelbe Tonne',
      due: '2026-11-30T18:00',
      assignment: { mode: 'group', personIds: ['kind', 'papa'] },
    }),
  },
  claimTask: { start: withMore(taskIn()), run: (d) => actions.claimTask(d, 't1', 'papa') },
  releaseTask: {
    start: withMore(taskIn(), (d) => actions.claimTask(d, 't1', 'papa')),
    run: (d) => actions.releaseTask(d, 't1', 'papa'),
  },
  reportTask: {
    start: withMore(taskIn(), (d) => actions.claimTask(d, 't1', 'papa')),
    run: (d) => actions.reportTask(d, 't1', 'papa'),
  },
  approveTask: {
    start: withMore(
      taskIn(),
      (d) => actions.claimTask(d, 't1', 'papa'),
      (d) => actions.reportTask(d, 't1', 'papa'),
    ),
    run: (d) => actions.approveTask(d, 't1', 'mama'),
  },
  rejectTask: {
    start: withMore(
      taskIn(),
      (d) => actions.claimTask(d, 't1', 'papa'),
      (d) => actions.reportTask(d, 't1', 'papa'),
    ),
    run: (d) => actions.rejectTask(d, 't1', 'mama', 'Nicht fertig'),
  },
  removeTask: { start: withMore(taskIn()), run: (d) => actions.removeTask(d, 't1', 'mama') },
  addMeal: { start: family, run: meal },
  updateMeal: {
    start: withMore(meal),
    run: (d) =>
      actions.updateMeal(d, 'm1', { dish: 'Nudeln', cookId: 'papa', time: '19:00' }, 'mama'),
  },
  removeMeal: {
    start: withMore(meal, (d) =>
      actions.signUp(
        d,
        { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 1 },
        'mama',
        '2026-11-25T12:00',
      ),
    ),
    run: (d) => actions.removeMeal(d, 'm1', 'mama'),
  },
  signUp: {
    start: withMore(meal),
    run: (d) =>
      actions.signUp(
        d,
        { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 1 },
        'mama',
        '2026-11-25T12:00',
      ),
  },
  decideLateSignup: {
    start: withMore(meal, (d) =>
      actions.signUp(
        d,
        { mealId: 'm1', personId: 'kind', answer: 'yes', guests: 1 },
        'mama',
        '2026-11-25T19:00',
      ),
    ),
    run: (d) => actions.decideLateSignup(d, 'm1', 'kind', true, 'mama'),
  },
};

/** Exported by the actions index but not actions: helpers, constants, predicates. */
const NOT_ACTIONS = [
  'ok',
  'fail',
  'isValidDay',
  'isValidMoment',
  'isValidTime',
  'cleanText',
  'isId',
  'compact',
  'rangeError',
  'validateRule',
  'nextCreatedAt',
  'canRevokeException',
  'canDecideLate',
  'MAX_GUESTS',
  'CREATABLE_TASK_TYPES',
];

describe('every action through the log', () => {
  it('the table lists every exported action (and nothing else)', () => {
    const exported = Object.keys(actions).filter((n) => !NOT_ACTIONS.includes(n));
    expect(Object.keys(ACTIONS).sort()).toEqual(exported.sort());
  });

  for (const [name, { start, run }] of Object.entries(ACTIONS)) {
    it(name, () => {
      const before = start();
      const result = run(before);
      if (!result.ok) throw new Error(`action refused: ${result.error}`);
      const after = result.value;
      const ops = diffToChanges(before, after);
      expect(ops.length).toBeGreaterThan(0);
      const replica = change(replicaOf(before), after);
      const read = dataFromReplica(replica);
      expect(read.problems).toEqual([]);
      expect(canonicalJson(read.data)).toBe(canonicalJson(canonicalData(after)));
    });
  }

  it('the world fixture survives a no-op action diff (no operations)', () => {
    expect(diffToChanges(world(), structuredClone(world()))).toEqual([]);
  });
});
