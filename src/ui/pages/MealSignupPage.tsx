// "Essen › Anmelden": answer yes / maybe / no for the coming meals, for yourself and for the
// people you answer for. The answer starts as a suggestion from "Wer ist wo".
import { useState } from 'react';
import { signUp } from '../../logic/actions/meals.ts';
import { ANSWER_LABELS } from '../../logic/labels.ts';
import type { Id, LateState, SignupAnswer } from '../../logic/model.ts';
import { addDays, type Day } from '../../logic/time.ts';
import { mealsView, type MealRow, type SignupSubject } from '../../logic/views/mealsView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, ButtonRow, Card, ErrorText, Note, TextInput } from '../kit.tsx';
import { useClock, useNow, useToday } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';
import { MealSummary, shortDay, WeekNav } from './MealParts.tsx';

const LATE_TEXT: Record<LateState, string> = {
  requested: 'Angefragt: wer kocht, entscheidet noch.',
  approved: 'Angenommen.',
  declined: 'Abgelehnt: du bist nicht dabei.',
};

const ANSWERS: SignupAnswer[] = ['yes', 'maybe', 'no'];

function statusText(s: SignupSubject): string {
  if (s.answer === null) {
    return `Noch keine Antwort. Vorschlag laut Plan: ${ANSWER_LABELS[s.suggestion]}.`;
  }
  const guests = s.guests > 0 ? `, ${s.guests} ${s.guests === 1 ? 'Gast' : 'Gäste'}` : '';
  return `Antwort: ${ANSWER_LABELS[s.answer]}${guests}`;
}

function SubjectAnswer({
  meal,
  subject,
  meId,
}: {
  meal: MealRow;
  subject: SignupSubject;
  meId: Id;
}) {
  const clock = useClock();
  const { problem, run } = useRun();
  const [guests, setGuests] = useState(String(subject.guests));
  const tag = `${subject.name} · ${meal.slotLabel} ${shortDay(meal.day)}`;

  const answer = (a: SignupAnswer) =>
    run((d) =>
      signUp(
        d,
        { mealId: meal.id, personId: subject.personId, answer: a, guests: Number(guests) },
        meId,
        clock(),
      ),
    );

  return (
    <div
      role="group"
      aria-label={tag}
      style={{ margin: '8px 0', borderTop: '1px solid #8883', paddingTop: 8 }}
    >
      <strong>{subject.name}</strong>
      <Note>{statusText(subject)}</Note>
      {subject.late ? <Note>{LATE_TEXT[subject.late]}</Note> : null}
      <TextInput
        label={`Gäste von ${subject.name}`}
        type="number"
        inputMode="numeric"
        min={0}
        value={guests}
        onChange={setGuests}
      />
      <ButtonRow>
        {ANSWERS.map((a) => (
          <Button
            key={a}
            aria-label={`${tag} · ${ANSWER_LABELS[a]}`}
            aria-pressed={subject.answer === a}
            variant={subject.answer === a ? 'primary' : 'secondary'}
            onClick={() => answer(a)}
          >
            {ANSWER_LABELS[a]}
          </Button>
        ))}
      </ButtonRow>
      <ErrorText>{problem}</ErrorText>
    </div>
  );
}

function SignupBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const today = useToday();
  const now = useNow();
  const { data } = useFamily();
  const [from, setFrom] = useState<Day>(today);
  const days = mealsView(data, householdId, meId, from, 7, now).days.filter(
    (d) => d.meals.length > 0,
  );

  return (
    <>
      <WeekNav
        onPrevious={() => setFrom(addDays(from, -7))}
        onThisWeek={() => setFrom(today)}
        onNext={() => setFrom(addDays(from, 7))}
        atStart={from === today}
      />
      {days.length === 0 ? (
        <p>In dieser Woche ist nichts geplant. Unter „Planung“ kannst du ein Essen anlegen.</p>
      ) : null}
      {days.map((d) => (
        <section key={d.day} aria-label={d.label}>
          <h2 style={{ fontSize: 18, margin: '20px 0 8px' }}>{d.label}</h2>
          {d.meals.map((m) => (
            <Card key={m.id}>
              <MealSummary meal={m} />
              {m.closed ? (
                <Note>
                  Der Anmeldeschluss ist vorbei: Eine Zusage ist jetzt eine Anfrage an den Koch,
                  Absagen gehen weiter.
                </Note>
              ) : null}
              {meId === null || m.subjects.length === 0 ? (
                <Note>Du darfst hier niemanden anmelden.</Note>
              ) : (
                m.subjects.map((s) => (
                  <SubjectAnswer key={s.personId} meal={m} subject={s} meId={meId} />
                ))
              )}
            </Card>
          ))}
        </section>
      ))}
    </>
  );
}

export function MealSignupPage() {
  return (
    <HouseholdFrame title="Zum Essen anmelden">
      {(householdId, meId) => <SignupBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
