// "Einkauf › Archiv": what was bought more than a day ago, with "put it on the list again".
import { newId } from '../../io/ids.ts';
import { addShoppingItem } from '../../logic/actions/shopping.ts';
import { formatMoment } from '../../logic/format.ts';
import type { Id } from '../../logic/model.ts';
import { shoppingArchiveView } from '../../logic/views/shoppingView.ts';
import { can } from '../../logic/permissions.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { Button, Card, ErrorText, Note } from '../kit.tsx';
import { useClock, useNow } from '../TodayContext.tsx';
import { useRun } from '../useRun.ts';
import { HouseholdFrame } from './HouseholdFrame.tsx';

function ArchiveBody({ householdId, meId }: { householdId: Id; meId: Id | null }) {
  const { data } = useFamily();
  const clock = useClock();
  const { problem, run } = useRun();
  const rows = shoppingArchiveView(data, householdId, useNow());
  const me = data.persons.find((p) => p.id === meId);
  const editor = me !== undefined && can(me, 'shopping');

  if (rows.length === 0) {
    return <p>Noch nichts im Archiv. Abgehakte Posten kommen nach 24 Stunden hierher.</p>;
  }
  return (
    <>
      <ErrorText>{problem}</ErrorText>
      {rows.map((r) => (
        <Card key={r.id}>
          <strong>{r.quantity ? `${r.text} (${r.quantity})` : r.text}</strong>
          <Note>
            Gekauft: {formatMoment(r.checkedAt)}, abgehakt von {r.checkedByName}
            {r.groupName ? ` · ${r.groupName}` : ''}
          </Note>
          {editor ? (
            <Button
              aria-label={`${r.text} nochmal auf die Liste`}
              onClick={() =>
                run((d) =>
                  addShoppingItem(
                    d,
                    {
                      id: newId(),
                      householdId,
                      text: r.text,
                      ...(r.quantity ? { quantity: r.quantity } : {}),
                      ...(r.groupId ? { groupId: r.groupId } : {}),
                      addedBy: me.id,
                      addedAt: clock(),
                    },
                    me.id,
                  ),
                )
              }
            >
              Nochmal auf die Liste
            </Button>
          ) : null}
        </Card>
      ))}
    </>
  );
}

export function ShoppingArchivePage() {
  return (
    <HouseholdFrame title="Einkaufs-Archiv">
      {(householdId, meId) => <ArchiveBody householdId={householdId} meId={meId} />}
    </HouseholdFrame>
  );
}
