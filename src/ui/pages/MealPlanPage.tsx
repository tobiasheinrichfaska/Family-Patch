// "Essen › Planung": a week of meals per household; anyone who may plan adds, edits and removes.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addMeal, removeMeal, updateMeal } from '../../logic/actions/meals.ts';
import { formatRange } from '../../logic/format.ts';
import { SLOT_LABELS } from '../../logic/labels.ts';
import { SLOT_TIMES } from '../../logic/meals.ts';
import type { Id } from '../../logic/model.ts';
import { addDays, type Day } from '../../logic/time.ts';
import { mealsView, type MealRow } from '../../logic/views/mealsView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import {
  Button,
  ButtonRow,
  Card,
  ConfirmPanel,
  ErrorText,
  SectionHeading,
  Select,
  TextInput,
} from '../kit.tsx';
import { useNow, useToday } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';
import { MealSummary, shortDay, WeekNav } from './MealParts.tsx';

const NO_COOK = '';

/** New meal (slot chosen) or edit (slot fixed): dish, cook and a different start time. */
function MealForm({
  householdId,
  day,
  meal,
  meId,
  takenSlots,
  onDone,
}: {
  householdId: Id;
  day: Day;
  meal?: MealRow;
  meId: Id;
  takenSlots: string[];
  onDone(): void;
}) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const free = Object.keys(SLOT_TIMES).filter((s) => !takenSlots.includes(s));
  const [slot, setSlot] = useState(meal?.slot ?? free[0] ?? '');
  const [dish, setDish] = useState(meal?.dish ?? '');
  const [cook, setCook] = useState(meal?.cookId ?? NO_COOK);
  const [time, setTime] = useState(meal?.time ?? '');
  const what = meal ? `${meal.slotLabel} bearbeiten` : 'Neue Mahlzeit';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = run((d) =>
      meal
        ? updateMeal(
            d,
            meal.id,
            { dish, cookId: cook === NO_COOK ? null : cook, time: time === '' ? null : time },
            meId,
          )
        : addMeal(
            d,
            {
              id: newId(),
              householdId,
              day,
              slot,
              ...(time ? { time } : {}),
              ...(dish.trim() ? { dish } : {}),
              ...(cook !== NO_COOK ? { cookId: cook } : {}),
            },
            meId,
          ),
    );
    if (ok) onDone();
  };

  return (
    <form onSubmit={submit} aria-label={what}>
      {meal ? null : (
        <Select
          label="Mahlzeit"
          value={slot}
          onChange={setSlot}
          options={free.map((s) => ({ value: s, label: SLOT_LABELS[s] ?? s }))}
        />
      )}
      <TextInput label="Gericht (optional)" value={dish} onChange={setDish} autoComplete="off" />
      <Select
        label="Wer kocht?"
        value={cook}
        onChange={setCook}
        placeholder="— noch offen —"
        options={data.persons.map((p) => ({ value: p.id, label: p.name }))}
      />
      <TextInput
        label="Andere Uhrzeit (optional)"
        type="time"
        value={time}
        onChange={setTime}
        hint="Leer lassen, dann gilt die übliche Zeit der Mahlzeit."
      />
      <ErrorText>{problem}</ErrorText>
      <ButtonRow>
        <Button type="submit" variant="primary">
          Speichern
        </Button>
        <Button
          onClick={() => {
            clear();
            onDone();
          }}
        >
          Abbrechen
        </Button>
      </ButtonRow>
    </form>
  );
}

function PlannedMeal({
  meal,
  householdId,
  day,
  meId,
}: {
  meal: MealRow;
  householdId: Id;
  day: Day;
  meId: Id;
}) {
  const { problem, run } = useRun();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  return (
    <Card>
      <MealSummary meal={meal} />
      {editing ? (
        <MealForm
          householdId={householdId}
          day={day}
          meal={meal}
          meId={meId}
          takenSlots={[]}
          onDone={() => setEditing(false)}
        />
      ) : removing ? (
        <ConfirmPanel
          text={`${meal.slotLabel} am ${shortDay(day)} löschen? Die Anmeldungen dazu gehen mit.`}
          confirmLabel="Mahlzeit löschen"
          onConfirm={() => run((d) => removeMeal(d, meal.id, meId))}
          onCancel={() => setRemoving(false)}
        />
      ) : meal.canPlan ? (
        <ButtonRow>
          <Button
            aria-label={`${meal.slotLabel} ${shortDay(day)} bearbeiten`}
            onClick={() => setEditing(true)}
          >
            Bearbeiten
          </Button>
          <Button
            variant="danger"
            aria-label={`${meal.slotLabel} ${shortDay(day)} löschen`}
            onClick={() => setRemoving(true)}
          >
            Löschen
          </Button>
        </ButtonRow>
      ) : null}
      <ErrorText>{problem}</ErrorText>
    </Card>
  );
}

function PlanBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const today = useToday();
  const now = useNow();
  const { data } = useFamily();
  const [from, setFrom] = useState<Day>(today);
  const [adding, setAdding] = useState<Day | null>(null);
  const view = mealsView(data, householdId, meId, from, 7, now);
  const move = (days: number) => {
    setFrom(addDays(from, days));
    setAdding(null);
  };

  return (
    <>
      <p style={{ margin: '4px 0', fontWeight: 600 }} aria-live="polite">
        {formatRange(from, addDays(from, 6))}
      </p>
      <WeekNav
        onPrevious={() => move(-7)}
        onThisWeek={() => {
          setFrom(today);
          setAdding(null);
        }}
        onNext={() => move(7)}
        atStart={from === today}
      />
      {view.days.map((d) => (
        <section key={d.day} aria-label={d.label}>
          <SectionHeading>{d.label}</SectionHeading>
          {d.meals.length === 0 ? <p style={{ margin: '4px 0' }}>Nichts geplant.</p> : null}
          {d.meals.map((m) => (
            <PlannedMeal
              key={m.id}
              meal={m}
              householdId={householdId}
              day={d.day}
              meId={meId ?? ''}
            />
          ))}
          {view.canPlan && meId !== null ? (
            adding === d.day ? (
              <Card>
                <MealForm
                  householdId={householdId}
                  day={d.day}
                  meId={meId}
                  takenSlots={d.meals.map((m) => m.slot)}
                  onDone={() => setAdding(null)}
                />
              </Card>
            ) : d.meals.length < Object.keys(SLOT_TIMES).length ? (
              <Button aria-label={`Essen am ${d.label} planen`} onClick={() => setAdding(d.day)}>
                Essen planen
              </Button>
            ) : null
          ) : null}
        </section>
      ))}
    </>
  );
}

export function MealPlanPage() {
  return (
    <HouseholdFrame title="Essen planen">
      {(householdId, meId) => <PlanBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
