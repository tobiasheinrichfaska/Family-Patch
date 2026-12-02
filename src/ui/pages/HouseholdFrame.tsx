// What the shopping and meal pages share: the page frame with its heading and the choice of which
// household's list is shown (the list of where the person is today opens first).
import type { ReactNode } from 'react';
import type { Id } from '../../logic/model.ts';
import { defaultShoppingHousehold } from '../../logic/views/shoppingView.ts';
import { useFamily } from '../FamilyProvider.tsx';
import { useHouseholdChoice } from '../householdChoice.ts';
import { Note, Select } from '../kit.tsx';
import { Heading, PageBox } from '../parts.tsx';
import { useToday } from '../TodayContext.tsx';

export function HouseholdFrame({
  title,
  children,
}: {
  title: string;
  children(householdId: Id, meId: Id | null): ReactNode;
}) {
  const { data, me } = useFamily();
  const today = useToday();
  const [householdId, choose] = useHouseholdChoice(
    data,
    defaultShoppingHousehold(data, me?.personId ?? null, today),
  );

  return (
    <PageBox>
      <Heading>{title}</Heading>
      {householdId === null ? (
        <p>Es gibt noch keinen Haushalt. Lege ihn zuerst unter „Familie › Haushalte“ an.</p>
      ) : (
        <>
          {data.households.length > 1 ? (
            <Select
              label="Haushalt"
              value={householdId}
              onChange={choose}
              options={data.households.map((h) => ({ value: h.id, label: h.name }))}
            />
          ) : (
            <Note>Haushalt: {data.households[0]?.name}</Note>
          )}
          {children(householdId, me?.personId ?? null)}
        </>
      )}
    </PageBox>
  );
}
