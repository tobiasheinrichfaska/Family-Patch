// "Aufgaben › Meine / Alle / Zu prüfen": three cuts of the same task list.
import type { ReactNode } from 'react';
import { tasksView, type TaskRow } from '../../logic/views/tasksView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Note, SectionHeading } from '../kit.tsx';
import { Heading, PageBox } from '../parts.tsx';
import { useNow } from '../TodayContext.tsx';
import { NewTask } from './TaskForm.tsx';
import { TaskCard } from './TaskCard.tsx';

function TasksFrame({
  title,
  empty,
  pick,
  withForm = true,
  children,
}: {
  title: string;
  empty: string;
  pick: (v: ReturnType<typeof tasksView>) => TaskRow[];
  withForm?: boolean;
  children?: (v: ReturnType<typeof tasksView>, meId: string) => ReactNode;
}) {
  const { data, me } = useFamily();
  const view = tasksView(data, me?.personId ?? null, useNow());
  const meId = me?.personId ?? '';
  const rows = pick(view);
  return (
    <PageBox>
      <Heading>{title}</Heading>
      {withForm && view.canCreate ? <NewTask meId={meId} /> : null}
      {rows.length === 0 ? <p>{empty}</p> : null}
      {rows.map((r) => (
        <TaskCard key={r.id} row={r} meId={meId} />
      ))}
      {children?.(view, meId)}
    </PageBox>
  );
}

export function MyTasksPage() {
  return (
    <TasksFrame
      title="Meine Aufgaben"
      empty="Du hast gerade keine Aufgabe. Unter „Alle“ findest du Aufgaben, die du übernehmen kannst."
      pick={(v) => v.mine}
    />
  );
}

export function AllTasksPage() {
  return (
    <TasksFrame
      title="Alle Aufgaben"
      empty="Es gibt noch keine offene Aufgabe."
      pick={(v) => v.all}
    >
      {(v, meId) =>
        v.done.length > 0 ? (
          <section aria-label="Erledigt">
            <SectionHeading>Erledigt ({v.done.length})</SectionHeading>
            <Note>Erledigte Aufgaben bleiben stehen, bis sie jemand löscht.</Note>
            {v.done.map((r) => (
              <TaskCard key={r.id} row={r} meId={meId} />
            ))}
          </section>
        ) : null
      }
    </TasksFrame>
  );
}

export function ToReviewPage() {
  return (
    <TasksFrame
      title="Zu prüfen"
      empty="Es wartet nichts auf deine Prüfung."
      pick={(v) => v.toReview}
      withForm={false}
    />
  );
}
