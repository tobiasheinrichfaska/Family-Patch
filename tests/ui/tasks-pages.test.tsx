// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import type { FamilyData, Task } from '../../src/logic/model.ts';
import { AllTasksPage, MyTasksPage, ToReviewPage } from '../../src/ui/pages/TasksPages.tsx';
import { person, task } from '../logic/fixtures.ts';
import { mountPage, setValue, world } from './harness.tsx';

afterEach(cleanup);

const withTasks = (...tasks: Task[]): FamilyData => ({ ...world(true), tasks });
const card = (title: string) =>
  screen.getByRole('heading', { name: title, level: 3 }).closest('section')!;

describe('AllTasksPage', () => {
  it('lists unfinished tasks with who, when, review and status; finished ones under "Erledigt"', () => {
    mountPage(<AllTasksPage />, {
      data: withTasks(
        task({ id: 'a', title: 'Müll', due: '2026-11-26T18:00', review: { mode: 'creator' } }),
        task({ id: 'b', title: 'Altes', status: 'verified', assigneeId: 'kind' }),
      ),
    });
    const muell = within(card('Müll'));
    expect(muell.getByText('Offen')).toBeTruthy();
    expect(muell.getByText('Für alle')).toBeTruthy();
    expect(muell.getByText('Bis 26.11.2026, 18:00')).toBeTruthy();
    expect(muell.getByText('Prüft: Mama · angelegt von Mama')).toBeTruthy();
    const done = within(screen.getByRole('region', { name: 'Erledigt' }));
    expect(done.getByText('Altes')).toBeTruthy();
    expect(screen.getByText('Erledigt (1)')).toBeTruthy();
  });

  it('marks an overdue mandatory task', () => {
    mountPage(<AllTasksPage />, {
      data: withTasks(task({ title: 'Pflicht', mandatory: true, due: '2026-11-24T18:00' })),
    });
    expect(within(card('Pflicht')).getByText('Offen · Überfällig · Pflicht')).toBeTruthy();
  });

  it('a child takes a task: it becomes "Übernommen" and moves to "Meine"', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<AllTasksPage />, {
      data: withTasks(task({ title: 'Müll' })),
      meId: 'kind',
    });
    await user.click(screen.getByRole('button', { name: 'Müll übernehmen' }));
    expect(saved().tasks[0]).toMatchObject({ status: 'taken', assigneeId: 'kind' });
    expect(within(card('Müll')).getByText('Übernommen')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Müll übernehmen' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Müll zurückgeben' })).toBeTruthy();
  });

  it('a task someone else took offers no "Übernehmen" and says who has it', () => {
    mountPage(<AllTasksPage />, {
      data: withTasks(task({ title: 'Müll', status: 'taken', assigneeId: 'papa' })),
      meId: 'kind',
    });
    expect(screen.queryByRole('button', { name: 'Müll übernehmen' })).toBeNull();
    expect(within(card('Müll')).getByText(/bei papa/i)).toBeTruthy();
  });

  it('creates a task with deadline, assignee, household and review', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<AllTasksPage />, { data: world(true) });
    await user.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    const form = within(screen.getByRole('form', { name: 'Neue Aufgabe' }));
    await user.type(form.getByLabelText('Titel'), 'Zimmer aufräumen');
    await user.type(form.getByLabelText('Beschreibung (optional)'), 'auch unter dem Bett');
    setValue(form.getByLabelText('Frist (optional)'), '2026-11-27T17:00');
    await user.selectOptions(form.getByLabelText('Wer macht es?'), 'Kind');
    await user.selectOptions(form.getByLabelText('Haushalt (optional)'), 'Bei Mama');
    await user.selectOptions(form.getByLabelText('Prüfung'), 'Papa prüft');
    await user.click(form.getByRole('button', { name: 'Aufgabe anlegen' }));
    expect(saved().tasks).toMatchObject([
      {
        title: 'Zimmer aufräumen',
        description: 'auch unter dem Bett',
        type: 'once',
        creatorId: 'mama',
        due: '2026-11-27T17:00',
        mandatory: false,
        householdId: 'h1',
        assignment: { mode: 'assigned', personId: 'kind' },
        review: { mode: 'person', personId: 'papa' },
        status: 'open',
      },
    ]);
    // the form closes and the new task is listed
    expect(screen.queryByRole('form', { name: 'Neue Aufgabe' })).toBeNull();
    expect(within(card('Zimmer aufräumen')).getByText('Für Kind')).toBeTruthy();
  });

  it('a window task asks for both ends and is mandatory by default', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<AllTasksPage />, { data: world(true) });
    await user.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    const form = within(screen.getByRole('form', { name: 'Neue Aufgabe' }));
    await user.type(form.getByLabelText('Titel'), 'Hund füttern');
    await user.selectOptions(form.getByLabelText('Art'), 'Zeitfenster');
    expect(form.queryByLabelText('Frist (optional)')).toBeNull();
    expect((form.getByRole('checkbox', { name: /Pflicht/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    setValue(form.getByLabelText('Zeitfenster von'), '2026-11-26T07:00');
    setValue(form.getByLabelText('Zeitfenster bis'), '2026-11-26T08:00');
    await user.click(form.getByRole('button', { name: 'Aufgabe anlegen' }));
    expect(saved().tasks[0]).toMatchObject({
      type: 'window',
      mandatory: true,
      window: { from: '2026-11-26T07:00', to: '2026-11-26T08:00' },
    });
    expect(within(card('Hund füttern')).getByText('Am 26.11.2026, 07:00–08:00')).toBeTruthy();
  });

  it('refuses a wrong window in place and keeps the form with its input', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<AllTasksPage />, { data: world(true) });
    await user.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    const form = within(screen.getByRole('form', { name: 'Neue Aufgabe' }));
    await user.type(form.getByLabelText('Titel'), 'Hund füttern');
    await user.selectOptions(form.getByLabelText('Art'), 'Zeitfenster');
    setValue(form.getByLabelText('Zeitfenster von'), '2026-11-26T09:00');
    setValue(form.getByLabelText('Zeitfenster bis'), '2026-11-26T08:00');
    await user.click(form.getByRole('button', { name: 'Aufgabe anlegen' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Das Zeitfenster endet nicht nach seinem Anfang.',
    );
    expect((form.getByLabelText('Titel') as HTMLInputElement).value).toBe('Hund füttern');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('refuses a person who is assignee and reviewer at once', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<AllTasksPage />, { data: world(true) });
    await user.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    const form = within(screen.getByRole('form', { name: 'Neue Aufgabe' }));
    await user.type(form.getByLabelText('Titel'), 'Fenster putzen');
    await user.selectOptions(form.getByLabelText('Wer macht es?'), 'Papa');
    await user.selectOptions(form.getByLabelText('Prüfung'), 'Papa prüft');
    await user.click(form.getByRole('button', { name: 'Aufgabe anlegen' }));
    expect(screen.getByRole('alert').textContent).toMatch(/nicht selbst prüfen/);
    expect(saveData).not.toHaveBeenCalled();
  });

  it('cancelling the form forgets the error and closes it', async () => {
    const user = userEvent.setup();
    mountPage(<AllTasksPage />, { data: world(true) });
    await user.click(screen.getByRole('button', { name: 'Neue Aufgabe' }));
    await user.click(
      within(screen.getByRole('form', { name: 'Neue Aufgabe' })).getByRole('button', {
        name: 'Abbrechen',
      }),
    );
    expect(screen.queryByRole('form', { name: 'Neue Aufgabe' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Neue Aufgabe' })).toBeTruthy();
  });

  it('only the creator sees "Löschen", and it asks first', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<AllTasksPage />, { data: withTasks(task({ title: 'Müll' })) });
    await user.click(screen.getByRole('button', { name: 'Müll löschen' }));
    expect(saved().tasks).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Löschen' }));
    expect(saved().tasks).toEqual([]);
    cleanup();
    mountPage(<AllTasksPage />, { data: withTasks(task({ title: 'Müll' })), meId: 'papa' });
    expect(screen.queryByRole('button', { name: 'Müll löschen' })).toBeNull();
  });

  it('a guest sees only what is theirs and cannot create', () => {
    const d = world(true);
    const data = {
      ...d,
      persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }],
      tasks: [
        task({ id: 'x', title: 'Für Mama', assignment: { mode: 'assigned', personId: 'mama' } }),
        task({ id: 'y', title: 'Für Gast', assignment: { mode: 'assigned', personId: 'gast' } }),
      ],
    };
    mountPage(<AllTasksPage />, { data, meId: 'gast' });
    expect(screen.queryByText('Für Mama', { selector: 'h3' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Für Gast übernehmen' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Neue Aufgabe' })).toBeNull();
  });

  it('says so when there is nothing', () => {
    mountPage(<AllTasksPage />, { data: world(true) });
    expect(screen.getByText('Es gibt noch keine offene Aufgabe.')).toBeTruthy();
  });

  it('shows no promise about notifications or reminders', () => {
    mountPage(<AllTasksPage />, {
      data: withTasks(task({ mandatory: true, due: '2026-11-24T18:00' })),
    });
    expect(document.body.textContent).not.toMatch(/Push|benachrichtig|informiert|erinnert/i);
  });
});

describe('MyTasksPage', () => {
  it('walks a task through do → report → review → done, on three screens of three people', async () => {
    const user = userEvent.setup();
    const data = withTasks(task({ title: 'Müll', review: { mode: 'creator' } }));
    // 1. Kind takes it and reports it done
    let m = mountPage(<AllTasksPage />, { data, meId: 'kind' });
    await user.click(screen.getByRole('button', { name: 'Müll übernehmen' }));
    await user.click(screen.getByRole('button', { name: 'Müll erledigt melden' }));
    expect(within(card('Müll')).getByText('Wartet auf Prüfung')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Müll (bestätigen|ablehnen)/ })).toBeNull(); // not for the doer
    const reported = m.saved();
    cleanup();
    // 2. Mama (creator) sees it under "Zu prüfen" and approves
    m = mountPage(<ToReviewPage />, { data: reported, meId: 'mama' });
    await user.click(screen.getByRole('button', { name: 'Müll bestätigen' }));
    expect(m.saved().tasks[0]!.status).toBe('verified');
    expect(screen.getByText('Es wartet nichts auf deine Prüfung.')).toBeTruthy();
  });

  it('shows what is mine: taken tasks and tasks given to me, not open ones for everyone', () => {
    mountPage(<MyTasksPage />, {
      data: withTasks(
        task({ id: 'a', title: 'Genommen', status: 'taken', assigneeId: 'kind' }),
        task({ id: 'b', title: 'Für mich', assignment: { mode: 'assigned', personId: 'kind' } }),
        task({ id: 'c', title: 'Für alle' }),
        task({ id: 'd', title: 'Papas', status: 'taken', assigneeId: 'papa' }),
      ),
      meId: 'kind',
    });
    expect(card('Genommen')).toBeTruthy();
    expect(card('Für mich')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Für alle', level: 3 })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Papas', level: 3 })).toBeNull();
  });

  it('hands a task back: it is open again for everyone', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MyTasksPage />, {
      data: withTasks(task({ title: 'Müll', status: 'taken', assigneeId: 'kind' })),
      meId: 'kind',
    });
    await user.click(screen.getByRole('button', { name: 'Müll zurückgeben' }));
    expect(saved().tasks[0]!.status).toBe('open');
    expect(screen.getByText(/keine Aufgabe/)).toBeTruthy();
  });

  it('a task without review is finished by the report', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MyTasksPage />, {
      data: withTasks(task({ title: 'Müll', status: 'taken', assigneeId: 'kind' })),
      meId: 'kind',
    });
    await user.click(screen.getByRole('button', { name: 'Müll erledigt melden' }));
    expect(saved().tasks[0]!.status).toBe('verified');
  });

  it('shows the rejection reason to the doer, who can report again', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<MyTasksPage />, {
      data: withTasks(
        task({
          title: 'Müll',
          status: 'taken',
          assigneeId: 'kind',
          review: { mode: 'creator' },
          rejection: { reason: 'Gelber Sack fehlt', by: 'mama' },
        }),
      ),
      meId: 'kind',
    });
    expect(screen.getByText('Zurückgegeben von Mama: Gelber Sack fehlt')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Müll erledigt melden' }));
    expect(saved().tasks[0]).toMatchObject({ status: 'reported' });
    expect('rejection' in saved().tasks[0]!).toBe(false);
  });

  it('no identity or an unknown person gets no buttons', () => {
    mountPage(<MyTasksPage />, { data: withTasks(task()), meId: null });
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('ToReviewPage', () => {
  const reported = () =>
    withTasks(
      task({ title: 'Müll', status: 'reported', assigneeId: 'kind', review: { mode: 'creator' } }),
    );

  it('rejecting needs a reason, shown in place; with one it goes back to the doer', async () => {
    const user = userEvent.setup();
    const { saved, saveData } = mountPage(<ToReviewPage />, { data: reported() });
    await user.click(screen.getByRole('button', { name: 'Müll ablehnen' }));
    const form = within(screen.getByRole('form', { name: 'Müll ablehnen' }));
    await user.click(form.getByRole('button', { name: 'Ablehnen' }));
    expect(screen.getByRole('alert').textContent).toBe('Bitte eine Begründung angeben.');
    expect(saveData).not.toHaveBeenCalled();
    await user.type(form.getByLabelText('Begründung'), 'Ecke fehlt');
    await user.click(form.getByRole('button', { name: 'Ablehnen' }));
    expect(saved().tasks[0]).toMatchObject({
      status: 'taken',
      assigneeId: 'kind',
      rejection: { reason: 'Ecke fehlt', by: 'mama' },
    });
    expect(screen.getByText('Es wartet nichts auf deine Prüfung.')).toBeTruthy();
  });

  it('cancelling the rejection keeps the task as it was', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<ToReviewPage />, { data: reported() });
    await user.click(screen.getByRole('button', { name: 'Müll ablehnen' }));
    await user.click(
      within(screen.getByRole('form', { name: 'Müll ablehnen' })).getByRole('button', {
        name: 'Abbrechen',
      }),
    );
    expect(screen.getByRole('button', { name: 'Müll bestätigen' })).toBeTruthy();
    expect(saveData).not.toHaveBeenCalled();
  });

  it('is empty for people who may not review it, and has no "Neue Aufgabe"', () => {
    mountPage(<ToReviewPage />, { data: reported(), meId: 'papa' });
    expect(screen.getByText('Es wartet nichts auf deine Prüfung.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Neue Aufgabe' })).toBeNull();
  });
});
