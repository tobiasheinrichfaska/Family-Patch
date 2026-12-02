// @vitest-environment jsdom
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { FamilyData } from '../../src/logic/model.ts';
import { RelationsPage } from '../../src/ui/pages/RelationsPage.tsx';
import { person } from '../logic/fixtures.ts';
import { mountPage, setValue, world } from './harness.tsx';

/** world() plus Oma (adult) with no relation yet. */
function withOma(): FamilyData {
  const d = world();
  return { ...d, persons: [...d.persons, { ...person('oma'), name: 'Oma' }] };
}

async function fill(user: ReturnType<typeof userEvent.setup>, a: string, kind: string, b: string) {
  await user.click(screen.getByRole('button', { name: 'Beziehung hinzufügen' }));
  await user.selectOptions(screen.getByLabelText('Person A'), a);
  await user.selectOptions(screen.getByLabelText('Art der Beziehung'), kind);
  await user.selectOptions(screen.getByLabelText('Person B'), b);
}

describe('RelationsPage', () => {
  it('lists the stored relations with the custodial mark and validity', () => {
    mountPage(<RelationsPage />);
    expect(screen.getByText('Mama: Elternteil von Kind')).toBeTruthy();
    expect(screen.getByText('Papa: Elternteil von Kind')).toBeTruthy();
    expect(screen.getAllByText('Sorgeberechtigt')).toHaveLength(2);
    expect(screen.getAllByText('Gültig: unbefristet')).toHaveLength(2);
  });

  it('adds a custodial parent', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<RelationsPage />, { data: withOma() });
    await fill(user, 'Oma', 'ist Elternteil von', 'Mama');
    await user.click(screen.getByLabelText('Sorgeberechtigt'));
    await user.click(screen.getByRole('button', { name: 'Beziehung speichern' }));
    expect(saved().relations.at(-1)).toMatchObject({
      kind: 'parent_of',
      from: 'oma',
      to: 'mama',
      custodial: true,
    });
    expect(screen.getByText('Oma: Elternteil von Mama')).toBeTruthy();
  });

  it('refuses a duplicate with the German error and keeps the form', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<RelationsPage />);
    await fill(user, 'Mama', 'ist Elternteil von', 'Kind');
    await user.click(screen.getByRole('button', { name: 'Beziehung speichern' }));
    expect(screen.getByRole('alert').textContent).toBe(
      'Diese Beziehung zwischen „Mama“ und „Kind“ gibt es schon.',
    );
    expect(saveData).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Person A')).toBeTruthy();
  });

  it('a partner relation has no "Sorgeberechtigt" and stores no custodial flag', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<RelationsPage />);
    await fill(user, 'Mama', 'ist Partner/in von', 'Papa');
    expect(screen.queryByLabelText('Sorgeberechtigt')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Beziehung speichern' }));
    const added = saved().relations.at(-1)!;
    expect(added).toMatchObject({ kind: 'partner', from: 'mama', to: 'papa' });
    expect('custodial' in added).toBe(false);
    expect(screen.getByText('Mama: Partner/in von Papa')).toBeTruthy();
  });

  it('requires both persons before anything is sent', async () => {
    const user = userEvent.setup();
    const { saveData } = mountPage(<RelationsPage />);
    await user.click(screen.getByRole('button', { name: 'Beziehung hinzufügen' }));
    await user.click(screen.getByRole('button', { name: 'Beziehung speichern' }));
    expect(saveData).not.toHaveBeenCalled();
  });

  it('refuses a person with themselves', async () => {
    const user = userEvent.setup();
    mountPage(<RelationsPage />);
    await fill(user, 'Mama', 'ist Partner/in von', 'Mama');
    await user.click(screen.getByRole('button', { name: 'Beziehung speichern' }));
    expect(screen.getByRole('alert').textContent).toContain('mit sich selbst');
  });

  it('ends a relation on a day', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<RelationsPage />);
    await user.click(screen.getByRole('button', { name: 'Papa: Elternteil von Kind beenden' }));
    setValue(screen.getByLabelText('Beendet am (letzter Tag)'), '2026-10-31');
    await user.click(screen.getByRole('button', { name: 'Beenden bestätigen' }));
    expect(saved().relations.find((r) => r.from === 'papa')!.validTo).toBe('2026-10-31');
    expect(screen.getByText('Gültig: bis 31.10.2026')).toBeTruthy();
  });

  it('removes a relation after asking in the page', async () => {
    const user = userEvent.setup();
    const { saved } = mountPage(<RelationsPage />);
    await user.click(screen.getByRole('button', { name: 'Papa: Elternteil von Kind entfernen' }));
    await user.click(screen.getByRole('button', { name: 'Abbrechen' }));
    expect(saved().relations).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Papa: Elternteil von Kind entfernen' }));
    await user.click(screen.getByRole('button', { name: 'Ja, entfernen' }));
    expect(saved().relations.map((r) => r.from)).toEqual(['mama']);
  });

  it('a child sees the relations read-only', () => {
    mountPage(<RelationsPage />, { meId: 'kind' });
    expect(screen.getByText('Mama: Elternteil von Kind')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Beziehungen ändern können nur Erwachsene.')).toBeTruthy();
  });
});
