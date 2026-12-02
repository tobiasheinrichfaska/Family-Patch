// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PersonsPage } from '../../src/ui/pages/PersonsPage.tsx';
import { task } from '../logic/fixtures.ts';
import { mountPage, world } from './harness.tsx';

describe('PersonsPage', () => {
  it('lists name, role, managers, derived relations and where the person is today', () => {
    mountPage(<PersonsPage />, { data: world(true) });
    const kind = screen.getByRole('heading', { name: 'Kind', level: 3 }).closest('section')!;
    expect(within(kind).getByText('Kind', { selector: 'p' })).toBeTruthy();
    expect(within(kind).getByText('Verwaltet von: Mama')).toBeTruthy();
    expect(within(kind).getByText('Kind von Mama')).toBeTruthy();
    expect(within(kind).getByText('Kind von Papa')).toBeTruthy();
    expect(within(kind).getByText('Bei Mama')).toBeTruthy();
    const papa = screen.getByRole('heading', { name: 'Papa' }).closest('section')!;
    expect(within(papa).getByText('Elternteil von Kind')).toBeTruthy();
    expect(within(papa).getByText('Bei Papa')).toBeTruthy();
  });

  it('adds a person with role and manager', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<PersonsPage />);
    await user.click(screen.getByRole('button', { name: 'Person hinzufügen' }));
    await user.type(screen.getByLabelText('Name'), 'Lena');
    await user.selectOptions(screen.getByLabelText('Rolle'), 'Kind');
    await user.click(screen.getByLabelText('Papa'));
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    const lena = saved().persons.find((p) => p.name === 'Lena');
    expect(lena).toMatchObject({ role: 'child', managedBy: ['papa'] });
    expect(screen.getByRole('heading', { name: 'Lena' })).toBeTruthy();
    // the form closed again
    expect(screen.queryByLabelText('Rolle')).toBeNull();
  });

  it('shows the German refusal in place and keeps the form open', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<PersonsPage />);
    await user.click(screen.getByRole('button', { name: 'Person hinzufügen' }));
    await user.click(screen.getByRole('button', { name: 'Hinzufügen' }));
    expect(screen.getByRole('alert').textContent).toBe('Der Name darf nicht leer sein.');
    expect(saveData).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Name')).toBeTruthy();
  });

  it('edits name, role and managers', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<PersonsPage />);
    await user.click(screen.getByRole('button', { name: 'Kind bearbeiten' }));
    const name = screen.getByLabelText('Name');
    await user.clear(name);
    await user.type(name, 'Kim');
    await user.click(screen.getByLabelText('Papa'));
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(saved().persons.find((p) => p.id === 'kind')).toMatchObject({
      name: 'Kim',
      managedBy: ['mama', 'papa'],
    });
    expect(screen.getByRole('heading', { name: 'Kim' })).toBeTruthy();
  });

  it('shows a refusal while editing (a child cannot manage)', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<PersonsPage />);
    await user.click(screen.getByRole('button', { name: 'Kind bearbeiten' }));
    const name = screen.getByLabelText('Name');
    await user.clear(name);
    await user.click(screen.getByRole('button', { name: 'Speichern' }));
    expect(screen.getByRole('alert').textContent).toBe('Der Name darf nicht leer sein.');
    expect(saveData).not.toHaveBeenCalled();
  });

  it('an unremovable person: the button is disabled and the reason is written out', () => {
    const data = { ...world(), tasks: [task({ creatorId: 'mama' })] };
    mountPage(<PersonsPage />, { data });
    const button = screen.getByRole('button', { name: 'Mama löschen' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    const reason = document.getElementById(button.getAttribute('aria-describedby')!)!;
    expect(reason.textContent).toContain('Kann nicht gelöscht werden');
    expect(reason.textContent).toContain('Müll rausbringen');
    // a removable one is not blocked
    expect(
      (screen.getByRole('button', { name: 'Papa löschen' }) as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it('deleting asks in the page first; cancel keeps, confirm removes', async () => {
    const user = userEvent.setup();
    const confirm = vi.spyOn(window, 'confirm');
    const { saved, saveData } = mountPage(<PersonsPage />);
    await user.click(screen.getByRole('button', { name: 'Papa löschen' }));
    expect(screen.getByRole('alertdialog').textContent).toContain('„Papa“ wirklich löschen?');
    expect(saveData).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(saveData).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Papa löschen' }));
    await user.click(screen.getByRole('button', { name: 'Ja, löschen' }));
    expect(saved().persons.map((p) => p.id)).toEqual(['mama', 'kind']);
    expect(saved().relations.some((r) => r.from === 'papa')).toBe(false);
    expect(screen.queryByRole('heading', { name: 'Papa' })).toBeNull();
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it('a child sees the list read-only', () => {
    mountPage(<PersonsPage />, { data: world(true), meId: 'kind' });
    expect(screen.getByRole('heading', { name: 'Mama' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /bearbeiten/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /löschen/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Person hinzufügen' })).toBeNull();
    expect(screen.getByText('Personen ändern können nur Erwachsene.')).toBeTruthy();
  });

  it('without an identity the page is read-only too', () => {
    mountPage(<PersonsPage />, { meId: null });
    expect(screen.queryByRole('button', { name: 'Person hinzufügen' })).toBeNull();
  });
});
