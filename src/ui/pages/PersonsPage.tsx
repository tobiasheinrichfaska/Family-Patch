// "Familie › Personen": the list with roles, managers, derived relations and today's place, plus
// add / edit / delete for adults. Rendering and dispatching only; rules live in src/logic.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addPerson, removePerson, updatePerson } from '../../logic/actions/persons.ts';
import type { Id, Role } from '../../logic/model.ts';
import { formatDay } from '../../logic/format.ts';
import { personsView, type PersonRow } from '../../logic/views/personsView.ts';
import { ROLE_OPTIONS, familyAccess, managerOptions } from '../../logic/views/access.ts';
import { useFamily } from '../FamilyProvider.tsx';
import {
  Button,
  ButtonRow,
  Card,
  Checkbox,
  ConfirmPanel,
  ErrorText,
  Note,
  SectionHeading,
  Select,
  TextInput,
} from '../kit.tsx';
import { Heading, PageBox } from '../parts.tsx';
import { useToday } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { WhereLine } from './WhereLine.tsx';

interface PersonFormProps {
  title: string;
  submitLabel: string;
  initial: { name: string; role: Role; managedBy: Id[] };
  /** Excludes this person from the manager choices. */
  personId?: Id;
  problem: string | null;
  onSubmit(value: { name: string; role: Role; managedBy: Id[] }): void;
  onCancel(): void;
}

function PersonForm({
  title,
  submitLabel,
  initial,
  personId,
  problem,
  onSubmit,
  onCancel,
}: PersonFormProps) {
  const { data } = useFamily();
  const [name, setName] = useState(initial.name);
  const [role, setRole] = useState<Role>(initial.role);
  const [managedBy, setManagedBy] = useState<Id[]>(initial.managedBy);
  const options = managerOptions(data, personId);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ name, role, managedBy });
  };
  return (
    <form onSubmit={submit} aria-label={title}>
      <TextInput label="Name" value={name} onChange={setName} autoComplete="off" />
      <Select
        label="Rolle"
        value={role}
        onChange={(v) => setRole(v as Role)}
        options={ROLE_OPTIONS}
      />
      {options.length > 0 ? (
        <fieldset style={{ border: 'none', padding: 0, margin: '0 0 16px' }}>
          <legend style={{ fontWeight: 600, padding: 0 }}>Verwaltet von</legend>
          {options.map((o) => (
            <Checkbox
              key={o.id}
              label={o.name}
              checked={managedBy.includes(o.id)}
              onChange={(on) =>
                setManagedBy((list) => (on ? [...list, o.id] : list.filter((x) => x !== o.id)))
              }
            />
          ))}
        </fieldset>
      ) : null}
      <ErrorText>{problem}</ErrorText>
      <ButtonRow>
        <Button type="submit" variant="primary">
          {submitLabel}
        </Button>
        <Button onClick={onCancel}>Abbrechen</Button>
      </ButtonRow>
    </form>
  );
}

function PersonCard({ row, canEdit }: { row: PersonRow; canEdit: boolean }) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view');
  const person = data.persons.find((p) => p.id === row.id)!;
  const reasonId = `remove-reason-${row.id}`;

  return (
    <Card>
      <h3 style={{ fontSize: 18, margin: '0 0 4px' }}>{row.name}</h3>
      <p style={{ margin: '0 0 4px' }}>{row.roleLabel}</p>
      {row.managerNames.length > 0 ? (
        <Note>Verwaltet von: {row.managerNames.join(', ')}</Note>
      ) : null}
      {row.relations.length > 0 ? (
        <ul style={{ margin: '8px 0', paddingLeft: 20 }}>
          {row.relations.map((r) => (
            <li key={`${r.kind}-${r.otherId}`}>{r.text}</li>
          ))}
        </ul>
      ) : null}
      <p style={{ margin: '8px 0' }}>
        Heute: <WhereLine where={row.where} />
      </p>

      {mode === 'edit' ? (
        <PersonForm
          title={`${row.name} bearbeiten`}
          submitLabel="Speichern"
          initial={{ name: person.name, role: person.role, managedBy: person.managedBy }}
          personId={row.id}
          problem={problem}
          onSubmit={(v) => {
            if (run((d) => updatePerson(d, row.id, v))) setMode('view');
          }}
          onCancel={() => {
            clear();
            setMode('view');
          }}
        />
      ) : null}

      {canEdit && mode === 'view' ? (
        <>
          <ButtonRow>
            <Button aria-label={`${row.name} bearbeiten`} onClick={() => setMode('edit')}>
              Bearbeiten
            </Button>
            <Button
              variant="danger"
              aria-label={`${row.name} löschen`}
              disabled={!row.canRemove}
              aria-describedby={row.canRemove ? undefined : reasonId}
              onClick={() => setMode('confirm')}
            >
              Löschen
            </Button>
          </ButtonRow>
          {!row.canRemove && row.removeReason ? (
            <Note id={reasonId}>Kann nicht gelöscht werden: {row.removeReason}</Note>
          ) : null}
        </>
      ) : null}

      {mode === 'confirm' ? (
        <ConfirmPanel
          text={`„${row.name}“ wirklich löschen? Beziehungen, Zugehörigkeiten und Geräte dieser Person werden mit gelöscht.`}
          confirmLabel="Ja, löschen"
          onConfirm={() => {
            if (!run((d) => removePerson(d, row.id))) setMode('view');
          }}
          onCancel={() => setMode('view')}
        />
      ) : null}
      {mode !== 'edit' ? <ErrorText>{problem}</ErrorText> : null}
    </Card>
  );
}

export function PersonsPage() {
  const { data, me } = useFamily();
  const today = useToday();
  const { problem, run, clear } = useRun();
  const [adding, setAdding] = useState(false);
  const access = familyAccess(data, me?.personId ?? null);
  const rows = personsView(data, today);

  return (
    <PageBox>
      <Heading>Personen</Heading>
      <Note>Stand: {formatDay(today)}</Note>
      {rows.map((row) => (
        <PersonCard key={row.id} row={row} canEdit={access.persons} />
      ))}
      {!access.persons ? <Note>Personen ändern können nur Erwachsene.</Note> : null}
      {access.persons ? (
        <>
          <SectionHeading>Person hinzufügen</SectionHeading>
          {adding ? (
            <PersonForm
              title="Person hinzufügen"
              submitLabel="Hinzufügen"
              initial={{ name: '', role: 'child', managedBy: [] }}
              problem={problem}
              onSubmit={(v) => {
                if (run((d) => addPerson(d, { id: newId(), ...v }))) setAdding(false);
              }}
              onCancel={() => {
                clear();
                setAdding(false);
              }}
            />
          ) : (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Person hinzufügen
            </Button>
          )}
        </>
      ) : null}
    </PageBox>
  );
}
