// "Heute › Wer ist wo": where every person is on a chosen day, what decides it, and the
// "Anmelden" / "Zurücknehmen" of presence exceptions for those this device's person may handle.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addException, nextCreatedAt, revokeException } from '../../logic/actions/exceptions.ts';
import { formatDay, formatRange } from '../../logic/format.ts';
import { addDays, type Day } from '../../logic/time.ts';
import { whereaboutsView, type WhereaboutsRow } from '../../logic/views/whereaboutsView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, ButtonRow, Card, ErrorText, Note, Select, TextInput } from '../kit.tsx';
import { Heading, PageBox } from '../parts.tsx';
import { useToday } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { WhereLine } from './WhereLine.tsx';

const AWAY = '__away__';

function ExceptionForm({
  row,
  day,
  enteredBy,
  onDone,
}: {
  row: WhereaboutsRow;
  day: Day;
  enteredBy: string;
  onDone(): void;
}) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [householdId, setHouseholdId] = useState('');
  const [from, setFrom] = useState<string>(day);
  const [to, setTo] = useState<string>(day);
  const [note, setNote] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = run((d) =>
      addException(
        d,
        {
          id: newId(),
          personId: row.personId,
          householdId: householdId === AWAY ? null : householdId,
          from,
          to,
          ...(note.trim() ? { note } : {}),
          enteredBy,
          createdAt: nextCreatedAt(d),
        },
        enteredBy,
      ),
    );
    if (ok) onDone();
  };

  return (
    <form onSubmit={submit} aria-label={`${row.name} anmelden`}>
      <Select
        label="Haushalt"
        value={householdId}
        onChange={setHouseholdId}
        placeholder="— wählen —"
        required
        options={[
          ...data.households.map((h) => ({ value: h.id, label: h.name })),
          { value: AWAY, label: 'Nicht da' },
        ]}
      />
      <TextInput label="Von" type="date" required value={from} onChange={setFrom} />
      <TextInput label="Bis" type="date" required value={to} onChange={setTo} />
      <TextInput label="Notiz (optional)" value={note} onChange={setNote} autoComplete="off" />
      <ErrorText>{problem}</ErrorText>
      <ButtonRow>
        <Button type="submit" variant="primary">
          Anmeldung speichern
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

function PersonWhere({
  row,
  day,
  meId,
  open,
  onOpen,
}: {
  row: WhereaboutsRow;
  day: Day;
  meId: string;
  open: boolean;
  onOpen(open: boolean): void;
}) {
  const { problem, run } = useRun();
  const e = row.exception;
  return (
    <Card style={row.where.status === 'conflict' ? { border: '2px solid #b3261e' } : undefined}>
      <h3 style={{ fontSize: 18, margin: '0 0 4px' }}>{row.name}</h3>
      <p style={{ margin: '4px 0' }}>
        <WhereLine where={row.where} />
      </p>
      {e ? (
        <Note>
          Anmeldung {formatRange(e.from, e.to)}
          {e.note ? `: ${e.note}` : ''} · eingetragen von {e.enteredByName}
        </Note>
      ) : null}

      {open ? (
        <ExceptionForm row={row} day={day} enteredBy={meId} onDone={() => onOpen(false)} />
      ) : (
        <ButtonRow>
          {row.canEnterException ? (
            <Button aria-label={`${row.name} anmelden`} onClick={() => onOpen(true)}>
              Anmelden
            </Button>
          ) : null}
          {row.canRevoke && e ? (
            <Button
              variant="danger"
              aria-label={`Anmeldung von ${row.name} zurücknehmen`}
              onClick={() => run((d) => revokeException(d, e.id, meId))}
            >
              Zurücknehmen
            </Button>
          ) : null}
        </ButtonRow>
      )}
      {!open ? <ErrorText>{problem}</ErrorText> : null}
    </Card>
  );
}

export function WhereaboutsPage() {
  const { data, me } = useFamily();
  const today = useToday();
  const [day, setDay] = useState<Day>(today);
  const [openFor, setOpenFor] = useState<string | null>(null);
  const rows = whereaboutsView(data, day, me?.personId ?? null);

  const go = (next: Day) => {
    setDay(next);
    setOpenFor(null);
  };

  return (
    <PageBox>
      <Heading>Wer ist wo</Heading>
      <p style={{ margin: '4px 0', fontWeight: 600 }} aria-live="polite">
        {formatDay(day)}
        {day === today ? ' (heute)' : ''}
      </p>
      <ButtonRow>
        <Button onClick={() => go(addDays(day, -1))}>Vorheriger Tag</Button>
        <Button onClick={() => go(today)} disabled={day === today}>
          Heute
        </Button>
        <Button onClick={() => go(addDays(day, 1))}>Nächster Tag</Button>
      </ButtonRow>
      <TextInput
        label="Datum"
        type="date"
        value={day}
        onChange={(v) => {
          if (v) go(v);
        }}
      />

      {rows.length === 0 ? <p>Es gibt noch keine Personen.</p> : null}
      {rows.map((row) => (
        <PersonWhere
          key={row.personId}
          row={row}
          day={day}
          meId={me?.personId ?? ''}
          open={openFor === row.personId}
          onOpen={(o) => setOpenFor(o ? row.personId : null)}
        />
      ))}
    </PageBox>
  );
}
