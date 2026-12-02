// "Familie › Haushalte": households with their members grouped by kind, today's presence and
// conflicts, and (for adults) add/rename/delete households and edit memberships.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import { addHousehold, removeHousehold, renameHousehold } from '../../logic/actions/households.ts';
import {
  addOccasionalMembership,
  addRegularMembership,
  removeMembership,
  setPrimaryHousehold,
} from '../../logic/actions/memberships.ts';
import type { FamilyData, Id, MembershipKind } from '../../logic/model.ts';
import type { Result } from '../../logic/actions/result.ts';
import { formatDay } from '../../logic/format.ts';
import { MEMBERSHIP_KIND_LABELS } from '../../logic/labels.ts';
import { familyAccess } from '../../logic/views/access.ts';
import {
  MEMBER_KINDS,
  householdsView,
  type HouseholdRow,
} from '../../logic/views/householdsView.ts';
import { buildRule, emptyRuleForm, type RuleForm } from '../../logic/views/ruleForm.ts';
import { useFamily } from '../FamilyProvider.tsx';
import {
  Button,
  ButtonRow,
  Card,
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
import { RuleEditor } from './RuleEditor.tsx';

function HouseholdCard({
  row,
  canEdit,
  canEditMembers,
}: {
  row: HouseholdRow;
  canEdit: boolean;
  canEditMembers: boolean;
}) {
  const { problem, run, clear } = useRun();
  const [mode, setMode] = useState<'view' | 'rename' | 'confirm'>('view');
  const [name, setName] = useState(row.name);
  const reasonId = `remove-reason-${row.id}`;

  return (
    <Card>
      <h3 style={{ fontSize: 18, margin: '0 0 4px' }}>{row.name}</h3>
      <p style={{ margin: '4px 0' }}>
        Heute da: {row.presentNames.length > 0 ? row.presentNames.join(', ') : 'niemand'}
      </p>
      {row.conflictNames.length > 0 ? (
        <p
          style={{
            margin: '4px 0',
            fontWeight: 700,
            border: '2px solid #b3261e',
            borderRadius: 8,
            padding: '4px 8px',
          }}
        >
          Konflikt heute: {row.conflictNames.join(', ')} (die Regeln widersprechen sich)
        </p>
      ) : null}

      {MEMBER_KINDS.map((kind) =>
        row.members[kind].length > 0 ? (
          <div key={kind}>
            <h4 style={{ fontSize: 16, margin: '12px 0 4px' }}>{MEMBERSHIP_KIND_LABELS[kind]}</h4>
            <ul style={{ margin: 0, paddingLeft: 20 }}>
              {row.members[kind].map((m) => (
                <li key={m.membershipId} style={{ marginBottom: 8 }}>
                  <strong>{m.name}</strong>
                  {m.ruleText ? ` · ${m.ruleText}` : ''}
                  {` · ${m.validityText}`}
                  {m.activeOnDay ? '' : ' · heute nicht gültig'}
                  {canEditMembers ? (
                    <div>
                      <Button
                        aria-label={`Zugehörigkeit von ${m.name} (${MEMBERSHIP_KIND_LABELS[kind]}) in ${row.name} entfernen`}
                        onClick={() => run((d) => removeMembership(d, m.membershipId))}
                      >
                        Entfernen
                      </Button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}

      {mode === 'rename' ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (run((d) => renameHousehold(d, row.id, name))) setMode('view');
          }}
          aria-label={`${row.name} umbenennen`}
        >
          <TextInput label="Neuer Name" value={name} onChange={setName} autoComplete="off" />
          <ButtonRow>
            <Button type="submit" variant="primary">
              Speichern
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
        <>
          <ButtonRow>
            <Button
              aria-label={`${row.name} umbenennen`}
              onClick={() => {
                setName(row.name);
                setMode('rename');
              }}
            >
              Umbenennen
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
          text={`Haushalt „${row.name}“ wirklich löschen? Seine Zugehörigkeiten und Anmeldungen werden mit gelöscht.`}
          confirmLabel="Ja, löschen"
          onConfirm={() => {
            if (!run((d) => removeHousehold(d, row.id))) setMode('view');
          }}
          onCancel={() => setMode('view')}
        />
      ) : null}
      {mode !== 'rename' ? <ErrorText>{problem}</ErrorText> : null}
    </Card>
  );
}

interface MembershipInput {
  personId: Id;
  householdId: Id;
  validFrom?: string;
  validTo?: string;
  rule: RuleForm;
}

// One dispatcher per kind (data, like the rule tables of the logic layer).
const MEMBERSHIP_ACTIONS: Record<
  MembershipKind,
  (id: Id, i: MembershipInput) => (d: FamilyData) => Result<FamilyData>
> = {
  primary: (id, i) => (d) =>
    setPrimaryHousehold(d, {
      id,
      personId: i.personId,
      householdId: i.householdId,
      ...(i.validFrom ? { from: i.validFrom } : {}),
    }),
  regular: (id, i) => (d) =>
    addRegularMembership(d, {
      id,
      personId: i.personId,
      householdId: i.householdId,
      rule: buildRule(i.rule),
      ...(i.validFrom ? { validFrom: i.validFrom } : {}),
      ...(i.validTo ? { validTo: i.validTo } : {}),
    }),
  occasional: (id, i) => (d) =>
    addOccasionalMembership(d, {
      id,
      personId: i.personId,
      householdId: i.householdId,
      ...(i.validFrom ? { validFrom: i.validFrom } : {}),
      ...(i.validTo ? { validTo: i.validTo } : {}),
    }),
};

const KIND_OPTIONS = (Object.keys(MEMBERSHIP_KIND_LABELS) as MembershipKind[]).map((k) => ({
  value: k,
  label: MEMBERSHIP_KIND_LABELS[k],
}));

function MembershipForm({ onDone }: { onDone(): void }) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [personId, setPersonId] = useState('');
  const [householdId, setHouseholdId] = useState('');
  const [kind, setKind] = useState<MembershipKind>('regular');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [rule, setRule] = useState<RuleForm>(emptyRuleForm());

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input: MembershipInput = {
      personId,
      householdId,
      rule,
      ...(from ? { validFrom: from } : {}),
      ...(to ? { validTo: to } : {}),
    };
    if (run(MEMBERSHIP_ACTIONS[kind](newId(), input))) onDone();
  };

  return (
    <form onSubmit={submit} aria-label="Zugehörigkeit hinzufügen">
      <Select
        label="Person"
        value={personId}
        onChange={setPersonId}
        placeholder="— wählen —"
        required
        options={data.persons.map((p) => ({ value: p.id, label: p.name }))}
      />
      <Select
        label="Haushalt"
        value={householdId}
        onChange={setHouseholdId}
        placeholder="— wählen —"
        required
        options={data.households.map((h) => ({ value: h.id, label: h.name }))}
      />
      <Select
        label="Art"
        value={kind}
        onChange={(v) => setKind(v as MembershipKind)}
        options={KIND_OPTIONS}
        hint={
          kind === 'primary'
            ? 'Der Hauptwohnsitz gilt, wenn keine Regel oder Anmeldung etwas anderes sagt. Ein früherer Hauptwohnsitz endet am Tag davor.'
            : kind === 'occasional'
              ? 'Gelegentlich: nur durch eine Anmeldung ist die Person hier.'
              : undefined
        }
      />
      {kind === 'regular' ? <RuleEditor form={rule} onChange={setRule} /> : null}
      <TextInput
        label={kind === 'primary' ? 'Ab (optional)' : 'Gültig von (optional)'}
        type="date"
        value={from}
        onChange={setFrom}
      />
      {kind !== 'primary' ? (
        <TextInput label="Gültig bis (optional)" type="date" value={to} onChange={setTo} />
      ) : null}
      <ErrorText>{problem}</ErrorText>
      <ButtonRow>
        <Button type="submit" variant="primary">
          Zugehörigkeit speichern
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

export function HouseholdsPage() {
  const { data, me } = useFamily();
  const today = useToday();
  const { problem, run, clear } = useRun();
  const [adding, setAdding] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [name, setName] = useState('');
  const access = familyAccess(data, me?.personId ?? null);
  const rows = householdsView(data, today);

  return (
    <PageBox>
      <Heading>Haushalte</Heading>
      <Note>Stand: {formatDay(today)}</Note>
      {rows.length === 0 ? <p>Es gibt noch keinen Haushalt.</p> : null}
      {rows.map((row) => (
        <HouseholdCard
          key={row.id}
          row={row}
          canEdit={access.households}
          canEditMembers={access.memberships}
        />
      ))}
      {!access.households ? <Note>Haushalte ändern können nur Erwachsene.</Note> : null}

      {access.households ? (
        <>
          <SectionHeading>Haushalt hinzufügen</SectionHeading>
          {adding ? (
            <form
              aria-label="Haushalt hinzufügen"
              onSubmit={(e) => {
                e.preventDefault();
                if (run((d) => addHousehold(d, { id: newId(), name }))) {
                  setName('');
                  setAdding(false);
                }
              }}
            >
              <TextInput
                label="Name des Haushalts"
                value={name}
                onChange={setName}
                autoComplete="off"
              />
              <ErrorText>{problem}</ErrorText>
              <ButtonRow>
                <Button type="submit" variant="primary">
                  Hinzufügen
                </Button>
                <Button
                  onClick={() => {
                    clear();
                    setAdding(false);
                  }}
                >
                  Abbrechen
                </Button>
              </ButtonRow>
            </form>
          ) : (
            <Button variant="primary" onClick={() => setAdding(true)}>
              Haushalt hinzufügen
            </Button>
          )}
        </>
      ) : null}

      {access.memberships && rows.length > 0 ? (
        <>
          <SectionHeading>Zugehörigkeit</SectionHeading>
          {addingMember ? (
            <MembershipForm onDone={() => setAddingMember(false)} />
          ) : (
            <Button variant="primary" onClick={() => setAddingMember(true)}>
              Zugehörigkeit hinzufügen
            </Button>
          )}
        </>
      ) : null}
    </PageBox>
  );
}
