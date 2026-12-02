// Pieces shared by the three meal pages: the summary of a meal, the people lists and the buttons
// that move a range of days.
import type { ReactNode } from 'react';
import { formatDateShort } from '../../logic/format.ts';
import type { MealRow, Participant } from '../../logic/views/mealsView.ts';
import { Button, ButtonRow, Note } from '../kit.tsx';

/** "Nudeln · Abendessen 18:30 · kocht: Mama" and the deadline and headcount underneath. */
export function MealSummary({ meal }: { meal: MealRow }) {
  const { headcount: h } = meal;
  return (
    <>
      <h3 style={{ fontSize: 18, margin: '0 0 4px' }}>{meal.dish ?? 'Noch kein Gericht'}</h3>
      <p style={{ margin: '4px 0', fontWeight: 600 }}>
        {meal.slotLabel} {meal.timeText}
        {meal.cookName ? ` · kocht: ${meal.cookName}` : ' · noch kein Koch'}
      </p>
      <Note>
        {meal.deadlineText}
        {meal.closed ? ' (vorbei)' : ''}
      </Note>
      <Note>
        Voraussichtlich {h.persons} {h.persons === 1 ? 'Person' : 'Personen'}
        {h.guests > 0 ? ` und ${h.guests} ${h.guests === 1 ? 'Gast' : 'Gäste'}` : ''}
        {h.pendingRequests > 0
          ? ` · ${h.pendingRequests} ${h.pendingRequests === 1 ? 'Anfrage wartet' : 'Anfragen warten'}`
          : ''}
      </Note>
    </>
  );
}

/** "Mama, Papa (+2 Gäste)"; a name from a suggestion only gets "(Vorschlag)". */
function names(list: Participant[]): string {
  return list
    .map(
      (p) =>
        `${p.name}${p.guests > 0 ? ` (+${p.guests} ${p.guests === 1 ? 'Gast' : 'Gäste'})` : ''}${p.explicit ? '' : ' (Vorschlag)'}`,
    )
    .join(', ');
}

export function PeopleLine({ title, list }: { title: string; list: Participant[] }): ReactNode {
  if (list.length === 0) return null;
  return (
    <p style={{ margin: '4px 0' }}>
      <strong>{title}:</strong> {names(list)}
    </p>
  );
}

/** Short date for labels that must tell two days apart: "26.11." */
export const shortDay = formatDateShort;

/** Moves a window of days by a week. */
export function WeekNav({
  onPrevious,
  onThisWeek,
  onNext,
  atStart,
}: {
  onPrevious(): void;
  onThisWeek(): void;
  onNext(): void;
  atStart: boolean;
}) {
  return (
    <ButtonRow>
      <Button onClick={onPrevious}>Vorherige Woche</Button>
      <Button onClick={onThisWeek} disabled={atStart}>
        Ab heute
      </Button>
      <Button onClick={onNext}>Nächste Woche</Button>
    </ButtonRow>
  );
}
