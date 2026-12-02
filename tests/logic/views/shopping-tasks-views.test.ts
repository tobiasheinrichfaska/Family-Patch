import { describe, expect, it } from 'vitest';
import { checkIntegrity } from '../../../src/logic/integrity.ts';
import { formatMoment, formatWindow } from '../../../src/logic/format.ts';
import type { FamilyData } from '../../../src/logic/model.ts';
import {
  defaultShoppingHousehold,
  goShoppingView,
  shoppingArchiveView,
  shoppingListView,
} from '../../../src/logic/views/shoppingView.ts';
import { tasksView } from '../../../src/logic/views/tasksView.ts';
import { person, task } from '../fixtures.ts';
import { family } from '../actions/helpers.ts';

const NOW = '2026-11-25T12:00';

function shop(): FamilyData {
  const d = family();
  return {
    ...d,
    shoppingGroups: [
      { id: 'rewe', name: 'Rewe', kind: 'store' },
      { id: 'dm', name: 'dm', kind: 'store' },
    ],
    shoppingItems: [
      {
        id: 'a',
        householdId: 'h1',
        text: 'Milch',
        groupId: 'rewe',
        addedBy: 'mama',
        addedAt: '2026-11-25T08:00',
      },
      {
        id: 'b',
        householdId: 'h1',
        text: 'Brot',
        groupId: 'rewe',
        addedBy: 'kind',
        addedAt: '2026-11-25T09:00',
        claimedBy: 'papa',
      },
      {
        id: 'c',
        householdId: 'h1',
        text: 'Zahnpasta',
        groupId: 'dm',
        quantity: '2',
        addedBy: 'mama',
        addedAt: '2026-11-25T07:00',
      },
      {
        id: 'd',
        householdId: 'h1',
        text: 'Batterien',
        addedBy: 'mama',
        addedAt: '2026-11-25T07:30',
      },
      {
        id: 'e',
        householdId: 'h1',
        text: 'Eier',
        addedBy: 'mama',
        addedAt: '2026-11-24T07:30',
        checkedBy: 'papa',
        checkedAt: '2026-11-25T10:00',
      },
      {
        id: 'f',
        householdId: 'h1',
        text: 'Butter',
        addedBy: 'mama',
        addedAt: '2026-11-20T07:30',
        checkedBy: 'mama',
        checkedAt: '2026-11-23T10:00',
      },
      {
        id: 'g',
        householdId: 'h2',
        text: 'Anderswo',
        addedBy: 'papa',
        addedAt: '2026-11-25T07:30',
      },
    ],
  };
}

describe('shoppingListView', () => {
  it('groups open items by group name, "Sonstiges" last, only this household', () => {
    const v = shoppingListView(shop(), 'h1', 'mama', NOW);
    expect(v.open.map((s) => [s.title, s.items.map((i) => i.text)])).toEqual([
      ['dm', ['Zahnpasta']],
      ['Rewe', ['Milch', 'Brot']],
      ['Sonstiges', ['Batterien']],
    ]);
  });
  it('shows the checked item inside the undo window, not the archived one', () => {
    const v = shoppingListView(shop(), 'h1', 'mama', NOW);
    expect(v.checked.map((i) => [i.text, i.checked?.byName])).toEqual([['Eier', 'papa']]);
  });
  it('knows who took what', () => {
    const v = shoppingListView(shop(), 'h1', 'papa', NOW);
    const brot = v.open.flatMap((s) => s.items).find((i) => i.id === 'b')!;
    expect(brot).toMatchObject({ claimedByName: 'papa', claimedByMe: true, quantity: null });
    expect(v.myOpenClaims).toBe(1);
    expect(shoppingListView(shop(), 'h1', 'mama', NOW).myOpenClaims).toBe(0);
  });
  it('suggests archived texts', () => {
    expect(shoppingListView(shop(), 'h1', 'mama', NOW).suggestions).toEqual(['Butter']);
  });
  it('items of a removed group fall under "Sonstiges" instead of vanishing', () => {
    const d = shop();
    d.shoppingGroups = [];
    const v = shoppingListView(d, 'h1', 'mama', NOW);
    expect(v.open).toHaveLength(1);
    expect(v.open[0]!.items).toHaveLength(4);
  });
  it('a guest or no identity may not edit; adults and children may', () => {
    const d = { ...shop(), persons: [...shop().persons, person('gast', 'guest')] };
    expect(shoppingListView(d, 'h1', 'gast', NOW).canEdit).toBe(false);
    expect(shoppingListView(d, 'h1', null, NOW).canEdit).toBe(false);
    expect(shoppingListView(d, 'h1', 'kind', NOW).canEdit).toBe(true);
  });
});

describe('shoppingArchiveView', () => {
  it('lists the archived items of the household, with group name and who bought', () => {
    expect(shoppingArchiveView(shop(), 'h1', NOW)).toEqual([
      {
        id: 'f',
        text: 'Butter',
        quantity: null,
        groupId: null,
        groupName: null,
        checkedByName: 'mama',
        checkedAt: '2026-11-23T10:00',
      },
    ]);
    expect(shoppingArchiveView(shop(), 'h2', NOW)).toEqual([]);
  });
});

describe('goShoppingView', () => {
  it('splits into available, mine and the others', () => {
    const v = goShoppingView(shop(), 'h1', 'mama', NOW);
    expect(v.available.flatMap((s) => s.items.map((i) => i.text))).toEqual([
      'Zahnpasta',
      'Milch',
      'Batterien',
    ]);
    expect(v.mine).toEqual([]);
    expect(v.byOthers).toEqual([{ name: 'papa', count: 1 }]);
    const papa = goShoppingView(shop(), 'h1', 'papa', NOW);
    expect(papa.mine.map((i) => i.text)).toEqual(['Brot']);
    expect(papa.byOthers).toEqual([]);
  });
});

describe('defaultShoppingHousehold', () => {
  it('is where the person is today, else the first household, else null', () => {
    const d = shop();
    d.presence = {
      memberships: [{ id: 'm', personId: 'papa', householdId: 'h2', kind: 'primary' }],
      exceptions: [],
    };
    expect(defaultShoppingHousehold(d, 'papa', '2026-11-25')).toBe('h2');
    expect(defaultShoppingHousehold(d, 'mama', '2026-11-25')).toBe('h1');
    expect(defaultShoppingHousehold(d, null, '2026-11-25')).toBe('h1');
    expect(defaultShoppingHousehold({ ...d, households: [] }, 'mama', '2026-11-25')).toBeNull();
  });
});

describe('tasksView', () => {
  const data = (): FamilyData => ({
    ...family(),
    persons: [...family().persons, person('gast', 'guest')],
    tasks: [
      task({ id: 'open', title: 'Offen', due: '2026-11-26T18:00' }),
      task({ id: 'late', title: 'Spät', mandatory: true, due: '2026-11-24T18:00' }),
      task({
        id: 'forkind',
        title: 'Für Kind',
        assignment: { mode: 'assigned', personId: 'kind' },
      }),
      task({ id: 'taken', title: 'Genommen', status: 'taken', assigneeId: 'kind' }),
      task({
        id: 'wait',
        title: 'Wartet',
        status: 'reported',
        assigneeId: 'kind',
        review: { mode: 'creator' },
      }),
      task({ id: 'done', title: 'Fertig', status: 'verified', assigneeId: 'kind' }),
      task({
        id: 'win',
        title: 'Fenster',
        window: { from: '2026-11-25T08:00', to: '2026-11-25T10:00' },
      }),
    ],
  });

  it('sorts by deadline, tasks without a time after the others', () => {
    expect(tasksView(data(), 'mama', NOW).all.map((r) => r.id)).toEqual([
      'late',
      'win',
      'open',
      'forkind',
      'taken',
      'wait',
    ]);
  });
  it('"mine" holds what the person does or was given, not open tasks for everyone', () => {
    expect(
      tasksView(data(), 'kind', NOW)
        .mine.map((r) => r.id)
        .sort(),
    ).toEqual(['forkind', 'taken', 'wait']);
    expect(tasksView(data(), 'mama', NOW).mine).toEqual([]);
  });
  it('"toReview" holds reported tasks the person may review, never their own', () => {
    expect(tasksView(data(), 'mama', NOW).toReview.map((r) => r.id)).toEqual(['wait']);
    expect(tasksView(data(), 'kind', NOW).toReview).toEqual([]);
    expect(tasksView(data(), 'papa', NOW).toReview).toEqual([]);
  });
  it('finished tasks are separate', () => {
    const v = tasksView(data(), 'mama', NOW);
    expect(v.done.map((r) => r.id)).toEqual(['done']);
    expect(v.all.map((r) => r.id)).not.toContain('done');
  });
  it('marks overdue, texts the time and the review rule', () => {
    const rows = Object.fromEntries(tasksView(data(), 'mama', NOW).all.map((r) => [r.id, r]));
    expect(rows.late).toMatchObject({
      overdue: true,
      mandatory: true,
      whenText: 'Bis 24.11.2026, 18:00',
    });
    expect(rows.open).toMatchObject({
      overdue: false,
      whenText: 'Bis 26.11.2026, 18:00',
      forText: 'Für alle',
    });
    expect(rows.win!.whenText).toBe('Am 25.11.2026, 08:00–10:00');
    expect(rows.wait!.reviewText).toBe('Prüft: mama');
    expect(rows.open!.reviewText).toBe('Wird nicht geprüft');
    expect(rows.forkind!.forText).toBe('Für kind');
  });
  it('buttons follow the rules', () => {
    const k = Object.fromEntries(tasksView(data(), 'kind', NOW).all.map((r) => [r.id, r]));
    expect(k.open).toMatchObject({
      canClaim: true,
      canRelease: false,
      canReport: false,
      canRemove: false,
    });
    expect(k.taken).toMatchObject({ canClaim: false, canRelease: true, canReport: true });
    expect(k.wait).toMatchObject({ canReview: false, canRelease: false });
    const p = Object.fromEntries(tasksView(data(), 'papa', NOW).all.map((r) => [r.id, r]));
    expect(p.forkind!.canClaim).toBe(false);
    expect(p.taken).toMatchObject({ canRelease: false, canReport: false });
    const m = Object.fromEntries(tasksView(data(), 'mama', NOW).all.map((r) => [r.id, r]));
    expect(m.wait).toMatchObject({ canReview: true, canRemove: true });
  });
  it('a guest sees only what is theirs; no identity sees nothing', () => {
    expect(tasksView(data(), 'gast', NOW).all.map((r) => r.id)).toEqual(['late', 'win', 'open']);
    expect(tasksView(data(), 'gast', NOW).canCreate).toBe(false);
    expect(tasksView(data(), null, NOW)).toMatchObject({ all: [], mine: [], canCreate: false });
  });
  it('a rejected task shows the reason and who rejected it', () => {
    const d = data();
    d.tasks = [
      task({
        status: 'taken',
        assigneeId: 'kind',
        rejection: { reason: 'Ecke fehlt', by: 'mama' },
      }),
    ];
    expect(tasksView(d, 'kind', NOW).mine[0]!.rejection).toEqual({
      reason: 'Ecke fehlt',
      byName: 'mama',
    });
  });
});

describe('formatting', () => {
  it('formats a moment and a window', () => {
    expect(formatMoment('2026-11-25T08:05')).toBe('25.11.2026, 08:05');
    expect(formatWindow('2026-11-25T08:00', '2026-11-25T10:00')).toBe('25.11.2026, 08:00–10:00');
    expect(formatWindow('2026-11-25T22:00', '2026-11-26T06:00')).toBe(
      '25.11.2026, 22:00 – 26.11.2026, 06:00',
    );
  });
});

describe('integrity of tasks and items', () => {
  const problems = (mutate: (d: FamilyData) => void) => {
    const d = structuredClone(shop());
    d.tasks = [task()];
    mutate(d);
    return checkIntegrity(d);
  };
  it('a valid state is clean', () => expect(problems(() => {})).toEqual([]));
  it('a taken or reported task needs an assignee', () => {
    expect(problems((d) => (d.tasks[0]!.status = 'taken'))).toEqual([
      expect.stringMatching(/übernommen, aber ohne Bearbeiter/),
    ]);
    expect(problems((d) => (d.tasks[0]!.status = 'reported'))).toEqual([
      expect.stringMatching(/gemeldet, aber ohne Bearbeiter/),
    ]);
  });
  it('time fields must be real', () => {
    expect(problems((d) => (d.tasks[0]!.due = '2026-13-01T10:00'))).toEqual([
      expect.stringMatching(/Frist ist ungültig/),
    ]);
    expect(
      problems((d) => (d.tasks[0]!.window = { from: '2026-11-25T10:00', to: '2026-11-25T08:00' })),
    ).toEqual([expect.stringMatching(/endet nicht nach/)]);
    expect(problems((d) => (d.tasks[0]!.window = { from: 'x', to: '2026-11-25T08:00' }))).toEqual([
      expect.stringMatching(/Zeitfenster ist ungültig/),
    ]);
  });
  it('items: checkedBy and checkedAt belong together, times are real', () => {
    expect(problems((d) => delete d.shoppingItems[4]!.checkedBy)).toEqual([
      expect.stringMatching(/gehören zusammen/),
    ]);
    expect(problems((d) => (d.shoppingItems[4]!.checkedAt = 'gestern'))).toEqual([
      expect.stringMatching(/Abhakens ist ungültig/),
    ]);
    expect(problems((d) => (d.shoppingItems[0]!.addedAt = ''))).toEqual([
      expect.stringMatching(/Hinzufügens ist ungültig/),
    ]);
  });
});
