// "Einkauf › Liste": the open items by store/category, quick-pick from the archive, what was just
// checked (with undo), and the stores/categories themselves.
import { useState, type FormEvent } from 'react';
import { newId } from '../../io/ids.ts';
import {
  addShoppingGroup,
  addShoppingItem,
  checkShoppingItem,
  removeShoppingGroup,
  removeShoppingItem,
  uncheckShoppingItem,
} from '../../logic/actions/shopping.ts';
import { formatMoment } from '../../logic/format.ts';
import type { Id } from '../../logic/model.ts';
import { shoppingListView, type ShoppingItemRow } from '../../logic/views/shoppingView.ts';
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
import { useClock, useNow } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';

const label = (i: ShoppingItemRow) => (i.quantity ? `${i.text} (${i.quantity})` : i.text);

function ItemLine({
  item,
  editable,
  onToggle,
  onRemove,
}: {
  item: ShoppingItemRow;
  editable: boolean;
  onToggle(): void;
  onRemove(): void;
}) {
  return (
    <li style={{ listStyle: 'none', borderBottom: '1px solid #8883', padding: '2px 0' }}>
      <Checkbox
        label={label(item)}
        checked={item.checked !== null}
        disabled={!editable}
        onChange={onToggle}
      />
      <div style={{ paddingLeft: 36 }}>
        {item.checked ? (
          <Note>
            Abgehakt von {item.checked.byName}, {formatMoment(item.checked.at)}
          </Note>
        ) : item.claimedByName ? (
          <Note>
            {item.claimedByMe ? 'Das besorgst du.' : `${item.claimedByName} besorgt das.`}
          </Note>
        ) : null}
        <Note>Aufgeschrieben von {item.addedByName}</Note>
        {editable ? (
          <Button aria-label={`${item.text} löschen`} variant="danger" onClick={onRemove}>
            Löschen
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function AddForm({ householdId, meId }: { householdId: Id; meId: Id }) {
  const { data } = useFamily();
  const clock = useClock();
  const { problem, run } = useRun();
  const [text, setText] = useState('');
  const [quantity, setQuantity] = useState('');
  const [groupId, setGroupId] = useState('');
  const view = shoppingListView(data, householdId, meId, useNow());

  const add = (itemText: string, itemQuantity: string): boolean =>
    run((d) =>
      addShoppingItem(
        d,
        {
          id: newId(),
          householdId,
          text: itemText,
          ...(itemQuantity.trim() ? { quantity: itemQuantity } : {}),
          ...(groupId ? { groupId } : {}),
          addedBy: meId,
          addedAt: clock(),
        },
        meId,
      ),
    );

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (add(text, quantity)) {
      setText('');
      setQuantity('');
    }
  };

  return (
    <Card>
      <form onSubmit={submit} aria-label="Neuer Posten">
        <TextInput
          label="Was wird gebraucht?"
          value={text}
          onChange={setText}
          autoComplete="off"
          required
        />
        <TextInput
          label="Menge (optional)"
          value={quantity}
          onChange={setQuantity}
          autoComplete="off"
        />
        {view.groups.length > 0 ? (
          <Select
            label="Laden oder Kategorie (optional)"
            value={groupId}
            onChange={setGroupId}
            placeholder="— keine —"
            options={view.groups.map((g) => ({ value: g.id, label: g.name }))}
          />
        ) : null}
        <ErrorText>{problem}</ErrorText>
        <Button type="submit" variant="primary">
          Hinzufügen
        </Button>
      </form>
      {view.suggestions.length > 0 ? (
        <div role="group" aria-label="Schnellauswahl">
          <Note>Schnellauswahl aus dem Archiv:</Note>
          <ButtonRow>
            {view.suggestions.slice(0, 8).map((s) => (
              <Button key={s} aria-label={`${s} hinzufügen`} onClick={() => add(s, '')}>
                {s}
              </Button>
            ))}
          </ButtonRow>
        </div>
      ) : null}
    </Card>
  );
}

function GroupsCard({ meId }: { meId: Id }) {
  const { data } = useFamily();
  const { problem, run, clear } = useRun();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<'store' | 'category'>('store');
  const [removing, setRemoving] = useState<Id | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (run((d) => addShoppingGroup(d, { id: newId(), name, kind }, meId))) setName('');
  };

  return (
    <Card>
      <h2 style={{ fontSize: 18, marginTop: 0 }}>Läden und Kategorien</h2>
      {data.shoppingGroups.length === 0 ? (
        <Note>
          Noch keine. Mit Läden oder Kategorien (zum Beispiel „Rewe“ oder „Obst“) wird die Liste
          übersichtlicher.
        </Note>
      ) : (
        <ul style={{ padding: 0, margin: 0 }}>
          {data.shoppingGroups.map((g) => (
            <li key={g.id} style={{ listStyle: 'none', margin: '8px 0' }}>
              {g.name} <Note>{g.kind === 'store' ? 'Laden' : 'Kategorie'}</Note>
              {removing === g.id ? (
                <ConfirmPanel
                  text={`„${g.name}“ entfernen? Die Posten bleiben auf der Liste, nur ohne Zuordnung.`}
                  confirmLabel={`${g.name} entfernen`}
                  onConfirm={() => {
                    run((d) => removeShoppingGroup(d, g.id, meId));
                    setRemoving(null);
                  }}
                  onCancel={() => setRemoving(null)}
                />
              ) : (
                <Button aria-label={`${g.name} entfernen`} onClick={() => setRemoving(g.id)}>
                  Entfernen
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} aria-label="Laden oder Kategorie anlegen">
        <TextInput label="Name" value={name} onChange={setName} autoComplete="off" required />
        <Select
          label="Art"
          value={kind}
          onChange={(v) => setKind(v === 'category' ? 'category' : 'store')}
          options={[
            { value: 'store', label: 'Laden' },
            { value: 'category', label: 'Kategorie' },
          ]}
        />
        <ErrorText>{problem}</ErrorText>
        <ButtonRow>
          <Button type="submit" onClick={clear}>
            Anlegen
          </Button>
        </ButtonRow>
      </form>
    </Card>
  );
}

function ListBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const { data } = useFamily();
  const clock = useClock();
  const { problem, run } = useRun();
  const view = shoppingListView(data, householdId, meId, useNow());
  const editor = view.canEdit && meId !== null;
  const empty = view.open.length === 0 && view.checked.length === 0;

  const toggle = (item: ShoppingItemRow) =>
    run((d) =>
      item.checked
        ? uncheckShoppingItem(d, item.id, meId ?? '', clock())
        : checkShoppingItem(d, item.id, meId ?? '', clock()),
    );

  return (
    <>
      {editor ? (
        <AddForm householdId={householdId} meId={meId} />
      ) : (
        <Note>Du darfst die Liste ansehen, aber nicht ändern.</Note>
      )}
      <ErrorText>{problem}</ErrorText>
      {empty ? <p>Die Liste ist leer.</p> : null}
      {view.open.map((s) => (
        <section key={s.groupId ?? 'none'} aria-label={s.title}>
          <SectionHeading>{s.title}</SectionHeading>
          <ul style={{ padding: 0, margin: 0 }}>
            {s.items.map((i) => (
              <ItemLine
                key={i.id}
                item={i}
                editable={editor}
                onToggle={() => toggle(i)}
                onRemove={() => run((d) => removeShoppingItem(d, i.id, meId ?? ''))}
              />
            ))}
          </ul>
        </section>
      ))}
      {view.checked.length > 0 ? (
        <section aria-label="Zuletzt abgehakt">
          <SectionHeading>Zuletzt abgehakt</SectionHeading>
          <Note>
            Abgehakte Posten bleiben 24 Stunden hier (zum Rückgängigmachen), dann liegen sie im
            Archiv.
          </Note>
          <ul style={{ padding: 0, margin: 0 }}>
            {view.checked.map((i) => (
              <ItemLine
                key={i.id}
                item={i}
                editable={editor}
                onToggle={() => toggle(i)}
                onRemove={() => run((d) => removeShoppingItem(d, i.id, meId ?? ''))}
              />
            ))}
          </ul>
        </section>
      ) : null}
      {editor ? <GroupsCard meId={meId} /> : null}
    </>
  );
}

export function ShoppingListPage() {
  return (
    <HouseholdFrame title="Einkaufsliste">
      {(householdId, meId) => <ListBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
