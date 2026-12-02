// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { FamilyData, PresenceException } from '../../src/logic/model.ts';
import { WhereaboutsPage } from '../../src/ui/pages/WhereaboutsPage.tsx';
import { person } from '../logic/fixtures.ts';
import { TODAY, mountPage, setValue, world } from './harness.tsx';

const card = (name: string) => screen.getByRole('heading', { name, level: 3 }).closest('section')!;

/** Kind enters Papa's household for today, entered by Kind. */
const KIND_AT_PAPA: PresenceException = {
  id: 'e1',
  personId: 'kind',
  householdId: 'h2',
  from: TODAY,
  to: TODAY,
  note: 'Fußball',
  enteredBy: 'kind',
  createdAt: 1,
};

function withException(e: PresenceException): FamilyData {
  const d = world(true);
  return { ...d, presence: { ...d.presence, exceptions: [e] } };
}

describe('WhereaboutsPage', () => {
  it('shows where everyone is on the chosen day', () => {
    mountPage(<WhereaboutsPage />, { data: world(true) });
    expect(screen.getByText('Mi., 25.11.2026 (heute)')).toBeTruthy();
    expect(within(card('Mama')).getByText('Bei Mama')).toBeTruthy();
    expect(within(card('Papa')).getByText('Bei Papa')).toBeTruthy();
    expect(within(card('Kind')).getByText('Bei Mama')).toBeTruthy();
  });

  it('shows "Unbekannt" for someone without any household', () => {
    mountPage(<WhereaboutsPage />);
    expect(within(card('Kind')).getByText('Unbekannt')).toBeTruthy();
  });

  it('navigates days: previous, next, today and the date field', async () => {
    const user = userEvent.setup();
    mountPage(<WhereaboutsPage />);
    const heute = screen.getByRole('button', { name: 'Heute' }) as HTMLButtonElement;
    expect(heute.disabled).toBe(true);
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }));
    expect(screen.getByText('Do., 26.11.2026')).toBeTruthy();
    expect(heute.disabled).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Vorheriger Tag' }));
    await user.click(screen.getByRole('button', { name: 'Vorheriger Tag' }));
    expect(screen.getByText('Di., 24.11.2026')).toBeTruthy();
    setValue(screen.getByLabelText('Datum'), '2026-12-24');
    expect(screen.getByText('Do., 24.12.2026')).toBeTruthy();
    await user.click(heute);
    expect(screen.getByText('Mi., 25.11.2026 (heute)')).toBeTruthy();
  });

  it('a Wechselmodell shows the household on both sides of the handover day', async () => {
    const user = userEvent.setup();
    const d = world(true);
    // Kind: primary at Mama; every 2nd week at Papa from Friday 2026-11-20 (week 1 = 20.-26.11.)
    const data: FamilyData = {
      ...d,
      presence: {
        ...d.presence,
        memberships: [
          ...d.presence.memberships,
          {
            id: 'c',
            personId: 'kind',
            householdId: 'h2',
            kind: 'regular',
            rule: { type: 'cycle', anchor: '2026-11-20', lengthWeeks: 2, presentWeeks: [0] },
          },
        ],
      },
    };
    mountPage(<WhereaboutsPage />, { data, today: '2026-11-26' });
    expect(within(card('Kind')).getByText('Bei Papa')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }));
    expect(within(card('Kind')).getByText('Bei Mama')).toBeTruthy();
  });

  it('marks an exception: "weicht vom Plan ab", who entered it and the note', () => {
    mountPage(<WhereaboutsPage />, { data: withException(KIND_AT_PAPA) });
    const kind = card('Kind');
    expect(within(kind).getByText('Bei Papa')).toBeTruthy();
    expect(within(kind).getByText(/weicht vom Plan ab/)).toBeTruthy();
    expect(
      within(kind).getByText(/Anmeldung 25\.11\.2026: Fußball · eingetragen von Kind/),
    ).toBeTruthy();
    // others do not deviate
    expect(within(card('Papa')).queryByText(/weicht vom Plan ab/)).toBeNull();
  });

  it('"Nicht da" shows "Unterwegs"', () => {
    mountPage(<WhereaboutsPage />, {
      data: withException({
        id: 'e2',
        personId: 'kind',
        householdId: null,
        from: TODAY,
        to: TODAY,
        enteredBy: 'kind',
        createdAt: 1,
      }),
    });
    expect(within(card('Kind')).getByText('Unterwegs')).toBeTruthy();
  });

  it('shows a conflict instead of choosing', () => {
    const rule = { type: 'weekdays' as const, days: [3] };
    const d = world();
    const data: FamilyData = {
      ...d,
      presence: {
        exceptions: [],
        memberships: [
          { id: 'a', personId: 'kind', householdId: 'h1', kind: 'regular', rule },
          { id: 'b', personId: 'kind', householdId: 'h2', kind: 'regular', rule },
        ],
      },
    };
    mountPage(<WhereaboutsPage />, { data });
    expect(within(card('Kind')).getByText('Unklar: Bei Mama oder Bei Papa')).toBeTruthy();
    expect(within(card('Kind')).getByText(/Konflikt/)).toBeTruthy();
  });

  it('a child registers themselves for the selected day', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<WhereaboutsPage />, { data: world(true), meId: 'kind' });
    await user.click(screen.getByRole('button', { name: 'Nächster Tag' }));
    await user.click(screen.getByRole('button', { name: 'Kind anmelden' }));
    // the dates default to the selected day
    expect((screen.getByLabelText('Von') as HTMLInputElement).value).toBe('2026-11-26');
    expect((screen.getByLabelText('Bis') as HTMLInputElement).value).toBe('2026-11-26');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.type(screen.getByLabelText('Notiz (optional)'), 'Fußball');
    await user.click(screen.getByRole('button', { name: 'Anmeldung speichern' }));
    expect(saved().presence.exceptions).toMatchObject([
      {
        personId: 'kind',
        householdId: 'h2',
        from: '2026-11-26',
        to: '2026-11-26',
        note: 'Fußball',
        enteredBy: 'kind',
        createdAt: 1,
      },
    ]);
    expect(within(card('Kind')).getByText('Bei Papa')).toBeTruthy();
    expect(within(card('Kind')).getByText(/weicht vom Plan ab/)).toBeTruthy();
  });

  it('a child can say "Nicht da"', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<WhereaboutsPage />, { data: world(true), meId: 'kind' });
    await user.click(screen.getByRole('button', { name: 'Kind anmelden' }));
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Nicht da');
    await user.click(screen.getByRole('button', { name: 'Anmeldung speichern' }));
    expect(saved().presence.exceptions[0]).toMatchObject({ householdId: null });
    expect(within(card('Kind')).getByText('Unterwegs')).toBeTruthy();
  });

  it('refuses from after to, in place', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<WhereaboutsPage />, { data: world(true), meId: 'kind' });
    await user.click(screen.getByRole('button', { name: 'Kind anmelden' }));
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    setValue(screen.getByLabelText('Bis'), '2026-11-20');
    await user.click(screen.getByRole('button', { name: 'Anmeldung speichern' }));
    expect(screen.getByRole('alert').textContent).toBe('„Von“ liegt nach „bis“.');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('a child has no button for a sibling or a parent', () => {
    const d = world(true);
    const data: FamilyData = {
      ...d,
      persons: [...d.persons, { ...person('schwester', 'child', ['mama']), name: 'Schwester' }],
    };
    mountPage(<WhereaboutsPage />, { data, meId: 'kind' });
    expect(screen.getByRole('button', { name: 'Kind anmelden' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Schwester anmelden' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Mama anmelden' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Papa anmelden' })).toBeNull();
  });

  it('an adult registers themselves and the child they guard, but not another adult', () => {
    mountPage(<WhereaboutsPage />, { data: world(true), meId: 'mama' });
    expect(screen.getByRole('button', { name: 'Mama anmelden' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Kind anmelden' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Papa anmelden' })).toBeNull();
  });

  it('a guest cannot register anyone', () => {
    const d = world(true);
    const data = { ...d, persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }] };
    mountPage(<WhereaboutsPage />, { data, meId: 'gast' });
    expect(screen.queryByRole('button', { name: /anmelden/ })).toBeNull();
  });

  it('an adult revokes the child entry: back to the plan, entry kept as revoked', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<WhereaboutsPage />, {
      data: withException(KIND_AT_PAPA),
      meId: 'mama',
    });
    await user.click(screen.getByRole('button', { name: 'Anmeldung von Kind zurücknehmen' }));
    expect(saved().presence.exceptions[0]).toMatchObject({ id: 'e1', revoked: true });
    expect(within(card('Kind')).getByText('Bei Mama')).toBeTruthy();
    expect(within(card('Kind')).queryByText(/weicht vom Plan ab/)).toBeNull();
    expect(screen.queryByRole('button', { name: /zurücknehmen/ })).toBeNull();
  });

  it('a guest gets no revoke button', () => {
    const d = withException(KIND_AT_PAPA);
    const data = { ...d, persons: [...d.persons, { ...person('gast', 'guest'), name: 'Gast' }] };
    mountPage(<WhereaboutsPage />, { data, meId: 'gast' });
    expect(screen.queryByRole('button', { name: /zurücknehmen/ })).toBeNull();
  });

  it('shows no promise about notifications', () => {
    mountPage(<WhereaboutsPage />, { data: withException(KIND_AT_PAPA), meId: 'mama' });
    expect(document.body.textContent).not.toMatch(/Push|benachrichtig|informiert/i);
  });
});
