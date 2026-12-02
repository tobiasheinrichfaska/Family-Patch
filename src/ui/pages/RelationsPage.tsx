// "Familie › Beziehungen": the stored base relations (parent_of, partner) with add / end / remove
// for adults. The derived ones (siblings, step-parents ...) are shown on the persons page.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addRelation, endRelation, removeRelation } from '../../logic/actions/relations.ts';
import type { RelationKind } from '../../logic/model.ts';
import { RELATION_KIND_OPTIONS, familyAccess } from '../../logic/views/access.ts';
import { relationsView, type RelationRow } from '../../logic/views/relationsView.ts';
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
import { useRun } from '../useRun.ts';

function RelationCard({ row, canEdit }: { row: RelationRow; canEdit: boolean }) {
  const { problem, run, clear } = useRun();
  const [mode, setMode] = useState<'view' | 'end' | 'confirm'>('view');
  const [endDay, setEndDay] = useState('');

  return (
    <Card>
      <p style={{ margin: '0 0 4px', fontWeight: 600 }}>{row.text}</p>
      {row.custodial ? <p style={{ margin: '0 0 4px' }}>Sorgeberechtigt</p> : null}
      <Note>Gültig: {row.validityText}</Note>

      {mode === 'end' ? (
        <form
          aria-label="Beziehung beenden"
          onSubmit={(e) => {
            e.preventDefault();
            if (run((d) => endRelation(d, row.id, endDay))) setMode('view');
          }}
        >
          <TextInput
            label="Beendet am (letzter Tag)"
            type="date"
            required
            value={endDay}
            onChange={setEndDay}
          />
          <ErrorText>{problem}</ErrorText>
          <ButtonRow>
            <Button type="submit" variant="primary">
              Beenden bestätigen
            </Button>
            <Button
              onClick={() => {
                clear();
                setMode('view');
              }}
            >
              Abbrechen
            </Button>
          </ButtonRow>
        </form>
      ) : null}

      {canEdit && mode === 'view' ? (
        <ButtonRow>
          <Button aria-label={`${row.text} beenden`} onClick={() => setMode('end')}>
            Beenden
          </Button>
          <Button
            variant="danger"
            aria-label={`${row.text} entfernen`}
            onClick={() => setMode('confirm')}
          >
            Entfernen
          </Button>
        </ButtonRow>
      ) : null}

      {mode === 'confirm' ? (
        <ConfirmPanel
          text={`Beziehung „${row.text}“ wirklich entfernen?`}
          confirmLabel="Ja, entfernen"
          onConfirm={() => {
            if (!run((d) => removeRelation(d, row.id))) setMode('view');
          }}
          onCancel={() => setMode('view')}
        />
      ) : null}
      {mode !== 'end' ? <ErrorText>{problem}</ErrorText> : null}
    </Card>
  );
}

function RelationForm({ onDone }: { onDone(): void }) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [fromId, setFromId] = useState('');
  const [kind, setKind] = useState<RelationKind>('parent_of');
  const [toId, setToId] = useState('');
  const [custodial, setCustodial] = useState(false);
  const [validFrom, setValidFrom] = useState('');
  const [validTo, setValidTo] = useState('');
  const persons = data.persons.map((p) => ({ value: p.id, label: p.name }));
  const asksCustodial = RELATION_KIND_OPTIONS.find((o) => o.value === kind)?.asksCustodial ?? false;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ok = run((d) =>
      addRelation(d, {
        id: newId(),
        kind,
        from: fromId,
        to: toId,
        ...(asksCustodial ? { custodial } : {}),
        ...(validFrom ? { validFrom } : {}),
        ...(validTo ? { validTo } : {}),
      }),
    );
    if (ok) onDone();
  };

  return (
    <form onSubmit={submit} aria-label="Beziehung hinzufügen">
      <Select
        label="Person A"
        value={fromId}
        onChange={setFromId}
        placeholder="— wählen —"
        required
        options={persons}
      />
      <Select
        label="Art der Beziehung"
        value={kind}
        onChange={(v) => setKind(v as RelationKind)}
        options={RELATION_KIND_OPTIONS.map((o) => ({ value: o.value, label: o.label }))}
      />
      <Select
        label="Person B"
        value={toId}
        onChange={setToId}
        placeholder="— wählen —"
        required
        options={persons}
      />
      {asksCustodial ? (
        <Checkbox label="Sorgeberechtigt" checked={custodial} onChange={setCustodial} />
      ) : null}
      <TextInput label="Von (optional)" type="date" value={validFrom} onChange={setValidFrom} />
      <TextInput label="Bis (optional)" type="date" value={validTo} onChange={setValidTo} />
      <ErrorText>{problem}</ErrorText>
      <ButtonRow>
        <Button type="submit" variant="primary">
          Beziehung speichern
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

export function RelationsPage() {
  const { data, me } = useFamily();
  const [adding, setAdding] = useState(false);
  const access = familyAccess(data, me?.personId ?? null);
  const rows = relationsView(data);

  return (
    <PageBox>
      <Heading>Beziehungen</Heading>
      <Note>
        Hier stehen nur die eingetragenen Beziehungen. Geschwister, Stiefeltern und Ähnliches werden
        daraus abgeleitet und stehen bei den Personen.
      </Note>
      {rows.length === 0 ? <p>Noch keine Beziehung eingetragen.</p> : null}
      {rows.map((row) => (
        <RelationCard key={row.id} row={row} canEdit={access.relations} />
      ))}
      {!access.relations ? <Note>Beziehungen ändern können nur Erwachsene.</Note> : null}
      {access.relations ? (
        <>
          <SectionHeading>Beziehung hinzufügen</SectionHeading>
          {adding ? (
            <RelationForm onDone={() => setAdding(false)} />
          ) : (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Beziehung hinzufügen
            </Button>
          )}
        </>
      ) : null}
    </PageBox>
  );
}
