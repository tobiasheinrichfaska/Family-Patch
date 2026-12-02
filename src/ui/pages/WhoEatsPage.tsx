// "Heute › Wer isst mit": for one day, who eats at each meal of the household, the headcount, and
// the late requests the cook decides.
import { useState } from 'react';
import { decideLateSignup } from '../../logic/actions/meals.ts';
import { formatDay } from '../../logic/format.ts';
import type { Id } from '../../logic/model.ts';
import { addDays, type Day } from '../../logic/time.ts';
import { mealsView, type MealRow } from '../../logic/views/mealsView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, ButtonRow, Card, ErrorText, Note, TextInput } from '../kit.tsx';
import { useNow, useToday } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';
import { MealSummary, PeopleLine } from './MealParts.tsx';

function MealPeople({ meal, meId }: { meal: MealRow; meId: Id }) {
  const { problem, run } = useRun();
  return (
    <Card>
      <MealSummary meal={meal} />
      <PeopleLine title="Isst mit" list={meal.eating} />
      <PeopleLine title="Vielleicht" list={meal.maybe} />
      <PeopleLine title="Isst nicht mit" list={meal.notEating} />
      {meal.pending.map((p) => (
        <div key={p.personId} role="group" aria-label={`Anfrage von ${p.name}`}>
          <p style={{ margin: '8px 0 4px', fontWeight: 600 }}>
            {p.name} fragt nach dem Anmeldeschluss an
            {p.guests > 0 ? ` (+${p.guests} ${p.guests === 1 ? 'Gast' : 'Gäste'})` : ''}.
          </p>
          {meal.canDecide ? (
            <ButtonRow>
              <Button
                variant="primary"
                aria-label={`Anfrage von ${p.name} annehmen`}
                onClick={() => run((d) => decideLateSignup(d, meal.id, p.personId, true, meId))}
              >
                Annehmen
              </Button>
              <Button
                variant="danger"
                aria-label={`Anfrage von ${p.name} ablehnen`}
                onClick={() => run((d) => decideLateSignup(d, meal.id, p.personId, false, meId))}
              >
                Ablehnen
              </Button>
            </ButtonRow>
          ) : (
            <Note>
              {meal.cookName
                ? `${meal.cookName} entscheidet.`
                : 'Eine erwachsene Person entscheidet.'}
            </Note>
          )}
        </div>
      ))}
      <ErrorText>{problem}</ErrorText>
    </Card>
  );
}

function DayBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const today = useToday();
  const now = useNow();
  const { data } = useFamily();
  const [day, setDay] = useState<Day>(today);
  const meals = mealsView(data, householdId, meId, day, 1, now).days[0]!.meals;

  return (
    <>
      <p style={{ margin: '4px 0', fontWeight: 600 }} aria-live="polite">
        {formatDay(day)}
        {day === today ? ' (heute)' : ''}
      </p>
      <ButtonRow>
        <Button onClick={() => setDay(addDays(day, -1))}>Vorheriger Tag</Button>
        <Button onClick={() => setDay(today)} disabled={day === today}>
          Heute
        </Button>
        <Button onClick={() => setDay(addDays(day, 1))}>Nächster Tag</Button>
      </ButtonRow>
      <TextInput
        label="Datum"
        type="date"
        value={day}
        onChange={(v) => {
          if (v) setDay(v);
        }}
      />
      {meals.length === 0 ? <p>An diesem Tag ist kein Essen geplant.</p> : null}
      {meals.map((m) => (
        <MealPeople key={m.id} meal={m} meId={meId ?? ''} />
      ))}
    </>
  );
}

export function WhoEatsPage() {
  return (
    <HouseholdFrame title="Wer isst mit">
      {(householdId, meId) => <DayBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
