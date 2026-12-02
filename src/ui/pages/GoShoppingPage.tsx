// "Einkauf › Ich gehe einkaufen": take a whole store/category or single items, tick them off on
// the way, and give back what was not bought. The others see on the list who gets what.
import { useState } from 'react';
import { checkShoppingItem, endShopping, startShopping } from '../../logic/actions/shopping.ts';
import type { Id } from '../../logic/model.ts';
import { goShoppingView, type ShoppingItemRow } from '../../logic/views/shoppingView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, ButtonRow, Card, Checkbox, ErrorText, Note, SectionHeading } from '../kit.tsx';
import { useClock, useNow } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';

const label = (i: ShoppingItemRow) => (i.quantity ? `${i.text} (${i.quantity})` : i.text);

function GoBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const { data } = useFamily();
  const clock = useClock();
  const { problem, run } = useRun();
  const [picked, setPicked] = useState<Id[]>([]);
  const view = goShoppingView(data, householdId, meId, useNow());
  const me = meId ?? '';

  if (!view.canEdit) return <p>Du darfst die Einkaufsliste nicht ändern.</p>;

  const toggle = (id: Id) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const take = (input: { groupIds?: Id[]; ungrouped?: boolean; itemIds?: Id[] }) => {
    if (run((d) => startShopping(d, { householdId, ...input }, me))) setPicked([]);
  };

  return (
    <>
      <ErrorText>{problem}</ErrorText>

      {view.mine.length > 0 ? (
        <Card>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Du bist unterwegs</h2>
          <Note>Hake ab, was du im Korb hast.</Note>
          {view.mine.map((i) => (
            <Checkbox
              key={i.id}
              label={label(i)}
              checked={false}
              onChange={() => run((d) => checkShoppingItem(d, i.id, me, clock()))}
            />
          ))}
          <ButtonRow>
            <Button onClick={() => run((d) => endShopping(d, me))}>Einkauf beenden</Button>
          </ButtonRow>
          <Note>Beim Beenden gehen die nicht abgehakten Posten zurück an die anderen.</Note>
        </Card>
      ) : null}

      {view.byOthers.map((o) => (
        <Note key={o.name}>
          {o.name} besorgt schon {o.count} Posten.
        </Note>
      ))}

      {view.available.length === 0 ? (
        <p>Es gibt gerade nichts zu übernehmen.</p>
      ) : (
        <>
          <p>Was möchtest du besorgen?</p>
          {view.available.map((s) => (
            <section key={s.groupId ?? 'none'} aria-label={s.title}>
              <SectionHeading>{s.title}</SectionHeading>
              {s.items.map((i) => (
                <Checkbox
                  key={i.id}
                  label={label(i)}
                  checked={picked.includes(i.id)}
                  onChange={() => toggle(i.id)}
                />
              ))}
              <Button
                aria-label={`Alles aus ${s.title} übernehmen`}
                onClick={() =>
                  take(s.groupId === null ? { ungrouped: true } : { groupIds: [s.groupId] })
                }
              >
                Alles aus {s.title} übernehmen
              </Button>
            </section>
          ))}
          <ButtonRow>
            <Button
              variant="primary"
              disabled={picked.length === 0}
              onClick={() => take({ itemIds: picked })}
            >
              Auswahl übernehmen
            </Button>
          </ButtonRow>
        </>
      )}
    </>
  );
}

export function GoShoppingPage() {
  return (
    <HouseholdFrame title="Ich gehe einkaufen">
      {(householdId, meId) => <GoBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
