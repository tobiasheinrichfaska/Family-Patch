// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { FamilyData } from '../../src/logic/model.ts';
import { HouseholdsPage } from '../../src/ui/pages/HouseholdsPage.tsx';
import { mountPage, setValue, world } from './harness.tsx';

async function openMembershipForm(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: 'Zugehörigkeit hinzufügen' }));
}

describe('HouseholdsPage', () => {
  it('lists members by kind with rule text, validity and who is there today', () => {
    const data: FamilyData = {
      ...world(true),
      presence: {
        exceptions: [],
        memberships: [
          ...world(true).presence.memberships,
          {
            id: 'm-w',
            personId: 'kind',
            householdId: 'h2',
            kind: 'regular',
            rule: { type: 'weekdays', days: [5, 6] },
            validFrom: '2026-01-01',
          },
          { id: 'm-o', personId: 'kind', householdId: 'h2', kind: 'occasional' },
        ],
      },
    };
    mountPage(<HouseholdsPage />, { data });
    const papa = screen.getByRole('heading', { name: 'Bei Papa', level: 3 }).closest('section')!;
    expect(within(papa).getByText('Hauptwohnsitz')).toBeTruthy();
    expect(within(papa).getByText('Regelmäßig')).toBeTruthy();
    expect(within(papa).getByText('Gelegentlich')).toBeTruthy();
    expect(within(papa).getByText(/Fr, Sa · ab 01\.01\.2026/)).toBeTruthy();
    // Wednesday: Papa lives there, Kind is not there today
    expect(within(papa).getByText('Heute da: Papa')).toBeTruthy();
    const mama = screen.getByRole('heading', { name: 'Bei Mama', level: 3 }).closest('section')!;
    expect(within(mama).getByText('Heute da: Mama, Kind')).toBeTruthy();
  });

  it('highlights a conflict (never resolved silently)', () => {
    const rule = { type: 'weekdays' as const, days: [3] };
    const data: FamilyData = {
      ...world(true),
      presence: {
        exceptions: [],
        memberships: [
          { id: 'a', personId: 'kind', householdId: 'h1', kind: 'regular', rule },
          { id: 'b', personId: 'kind', householdId: 'h2', kind: 'regular', rule },
        ],
      },
    };
    mountPage(<HouseholdsPage />, { data });
    expect(screen.getAllByText(/Konflikt heute: Kind/)).toHaveLength(2);
  });

  it('adds a household, refuses an empty name, renames and deletes', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await user.click(screen.getByRole('button', { name: 'Haushalt hinzufügen' }));
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Der Name des Haushalts darf nicht leer sein.',
    );
    await user.type(screen.getByLabelText('Name des Haushalts'), 'Bei Oma');
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(saved().households.map((h) => h.name)).toEqual(['Bei Mama', 'Bei Papa', 'Bei Oma']);

    await user.click(screen.getByRole('button', { name: 'Bei Oma umbenennen' }));
    const name = screen.getByLabelText('Neuer Name');
    await user.clear(name);
    await user.type(name, 'Oma und Opa');
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(saved().households.at(-1)!.name).toBe('Oma und Opa');

    await user.click(screen.getByRole('button', { name: 'Oma und Opa löschen' }));
    expect(screen.getByRole('alertdialog')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Ja, löschen' }));
    expect(saved().households.map((h) => h.name)).toEqual(['Bei Mama', 'Bei Papa']);
  });

  it('a household in use cannot be deleted: disabled with the reason', () => {
    const data: FamilyData = {
      ...world(),
      shoppingItems: [{ id: 'i', householdId: 'h1', text: 'Milch', addedBy: 'mama', addedAt: 'x' }],
    };
    mountPage(<HouseholdsPage />, { data });
    const button = screen.getByRole('button', { name: 'Bei Mama löschen' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(
      document.getElementById(button.getAttribute('aria-describedby')!)!.textContent,
    ).toContain('Milch');
  });

  it('sets the primary household', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art'), 'Hauptwohnsitz');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(saved().presence.memberships).toMatchObject([
      { personId: 'kind', householdId: 'h2', kind: 'primary' },
    ]);
    const papa = screen.getByRole('heading', { name: 'Bei Papa', level: 3 }).closest('section')!;
    expect(within(papa).getByText(/^· unbefristet/)).toBeTruthy();
  });

  it('adds a regular membership with weekday chips', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    const fr = screen.getByRole('button', { name: 'Fr' });
    expect(fr.getAttribute('aria-pressed')).toBe('false');
    await user.click(fr);
    await user.click(screen.getByRole('button', { name: 'Sa' }));
    expect(screen.getByRole('button', { name: 'Fr' }).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(saved().presence.memberships).toMatchObject([
      { kind: 'regular', rule: { type: 'weekdays', days: [5, 6] } },
    ]);
    expect(screen.getByText(/Fr, Sa · unbefristet/)).toBeTruthy();
  });

  it('refuses a weekday rule without a weekday, in place', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(screen.getByRole('alert').textContent).toBe('Es ist kein Wochentag gewählt.');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('adds a cycle rule and explains the anchor', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art der Regel'), 'Wechselmodell (n Wochen)');
    expect(
      screen.getByText(
        'Der Anker ist der erste Tag von Woche 1 — sein Wochentag ist der Übergabetag.',
      ),
    ).toBeTruthy();
    setValue(screen.getByLabelText('Anker (erster Tag von Woche 1)'), '2026-11-27');
    expect(screen.getByText('Übergabetag: Freitag')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Woche 1' }));
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(saved().presence.memberships).toMatchObject([
      {
        kind: 'regular',
        rule: { type: 'cycle', anchor: '2026-11-27', lengthWeeks: 2, presentWeeks: [0] },
      },
    ]);
    expect(screen.getByText(/jede 2\. Woche ab 27\.11\.2026 \(Woche 1\)/)).toBeTruthy();
  });

  it('a longer cycle offers one chip per week and drops chosen weeks when shortened', async () => {
    const user = userEvent.setup();
    mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Art der Regel'), 'Wechselmodell (n Wochen)');
    const length = screen.getByLabelText('Länge in Wochen');
    setValue(length, '4');
    expect(screen.getAllByRole('button', { name: /^Woche \d$/ })).toHaveLength(4);
    await user.click(screen.getByRole('button', { name: 'Woche 4' }));
    setValue(length, '2');
    expect(screen.getAllByRole('button', { name: /^Woche \d$/ })).toHaveLength(2);
    for (const chip of screen.getAllByRole('button', { name: /^Woche \d$/ })) {
      expect(chip.getAttribute('aria-pressed')).toBe('false');
    }
  });

  it('shows the validator error for a cycle without weeks', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art der Regel'), 'Wechselmodell (n Wochen)');
    setValue(screen.getByLabelText('Anker (erster Tag von Woche 1)'), '2026-11-23');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Es ist keine Woche des Wechselmodells gewählt.',
    );
    expect(saveData).not.toHaveBeenCalled();
  });

  it('holidays: adds and removes date ranges, then saves', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art der Regel'), 'Ferien');
    await user.click(screen.getByRole('button', { name: 'Zeitraum hinzufügen' }));
    await user.click(screen.getByRole('button', { name: 'Zeitraum hinzufügen' }));
    await user.click(screen.getByRole('button', { name: 'Ferien 2 entfernen' }));
    setValue(screen.getByLabelText('Ferien 1 von'), '2026-12-21');
    setValue(screen.getByLabelText('Ferien 1 bis'), '2027-01-02');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(saved().presence.memberships).toMatchObject([
      { rule: { type: 'holidays', ranges: [{ from: '2026-12-21', to: '2027-01-02' }] } },
    ]);
    expect(screen.getByText(/Ferien: 21\.12\.–02\.01\./)).toBeTruthy();
  });

  it('an occasional membership with validity dates', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art'), 'Gelegentlich');
    setValue(screen.getByLabelText('Gültig von (optional)'), '2026-01-01');
    setValue(screen.getByLabelText('Gültig bis (optional)'), '2026-12-31');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(saved().presence.memberships).toMatchObject([
      { kind: 'occasional', validFrom: '2026-01-01', validTo: '2026-12-31' },
    ]);
  });

  it('shows the action refusal for a wrong validity range', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<HouseholdsPage />);
    await openMembershipForm(user);
    await user.selectOptions(screen.getByLabelText('Person'), 'Kind');
    await user.selectOptions(screen.getByLabelText('Haushalt'), 'Bei Papa');
    await user.selectOptions(screen.getByLabelText('Art'), 'Gelegentlich');
    setValue(screen.getByLabelText('Gültig von (optional)'), '2026-12-31');
    setValue(screen.getByLabelText('Gültig bis (optional)'), '2026-01-01');
    await user.click(screen.getByRole('button', { name: 'Zugehörigkeit speichern' }));
    expect(screen.getByRole('alert').textContent).toContain('„von“ liegt nach „bis“');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('removes a membership', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<HouseholdsPage />, { data: world(true) });
    await user.click(
      screen.getByRole('button', {
        name: 'Zugehörigkeit von Papa (Hauptwohnsitz) in Bei Papa entfernen',
      }),
    );
    expect(saved().presence.memberships.map((m) => m.id)).toEqual(['m-mama', 'm-kind']);
  });

  it('a child sees it read-only', () => {
    mountPage(<HouseholdsPage />, { data: world(true), meId: 'kind' });
    expect(screen.getByRole('heading', { name: 'Bei Mama', level: 3 })).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /hinzufügen|entfernen|löschen|umbenennen/ }),
    ).toBeNull();
    expect(screen.getByText('Haushalte ändern können nur Erwachsene.')).toBeTruthy();
  });
});
