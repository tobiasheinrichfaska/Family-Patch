// Shared set-up of the jsdom page tests: a small family with readable names, a provider with a
// spy store and a fixed "today", and the latest saved data.
import { fireEvent, render } from '@testing-library/react';
import { vi } from 'vitest';
import type { FamilyData, Id } from '../../src/logic/model.ts';
import { FamilyProvider } from '../../src/ui/FamilyProvider.tsx';
import { TodayProvider } from '../../src/ui/TodayContext.tsx';
import { family } from '../logic/actions/helpers.ts';

/** A Wednesday. */
export const TODAY = '2026-11-25';
/** Midday of TODAY, the fixed "now" of the page tests. */
export const NOW = '2026-11-25T12:00';

const NAMES: Record<string, string> = { mama: 'Mama', papa: 'Papa', kind: 'Kind' };

/**
 * Mama (adult, guards Kind), Papa (adult, guards Kind), Kind (child, managed by Mama);
 * households "Bei Mama" and "Bei Papa". No memberships unless `withMemberships`.
 */
export function world(withMemberships = false): FamilyData {
  const d = family();
  return {
    ...d,
    persons: d.persons.map((p) => ({ ...p, name: NAMES[p.id] ?? p.name })),
    presence: withMemberships
      ? {
          memberships: [
            { id: 'm-mama', personId: 'mama', householdId: 'h1', kind: 'primary' },
            { id: 'm-papa', personId: 'papa', householdId: 'h2', kind: 'primary' },
            { id: 'm-kind', personId: 'kind', householdId: 'h1', kind: 'primary' },
          ],
          exceptions: [],
        }
      : d.presence,
  };
}

export function mountPage(
  page: React.ReactElement,
  options: { data?: FamilyData; meId?: Id | null; today?: string; now?: string } = {},
) {
  const data = options.data ?? world();
  const meId = options.meId === undefined ? 'mama' : options.meId;
  const saveData = vi.fn(async (_d: FamilyData) => {});
  const me = meId === null ? null : { personId: meId, deviceId: `d-${meId}` };
  const view = render(
    <TodayProvider day={options.today ?? TODAY} now={options.now ?? NOW}>
      <FamilyProvider
        initial={{ data, me }}
        store={{ loadData: async () => data, saveData }}
        meStore={{ loadMe: async () => me, saveMe: async () => {} }}
      >
        {page}
      </FamilyProvider>
    </TodayProvider>,
  );
  return {
    ...view,
    saveData,
    /** The data as last saved (the initial data when nothing was saved). */
    saved: (): FamilyData => saveData.mock.calls.at(-1)?.[0] ?? data,
  };
}

/** A date input is set directly: typing into type="date" differs between browsers. */
export function setValue(element: HTMLElement, value: string) {
  fireEvent.change(element, { target: { value } });
}
