import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { renameGroup } from '../../src/logic/actions/group.ts';
import { fail } from '../../src/logic/actions/result.ts';
import type { FamilyData } from '../../src/logic/model.ts';
import {
  FamilyProvider,
  useFamily,
  type FamilyContextValue,
} from '../../src/ui/FamilyProvider.tsx';
import { family } from '../logic/actions/helpers.ts';

/** Renders the provider once and hands back what a page would see. */
function mount(
  props: { saveData?: (d: FamilyData) => Promise<void>; saveMe?: () => Promise<void> } = {},
) {
  const saveData = vi.fn(props.saveData ?? (async () => {}));
  const saveMe = vi.fn(props.saveMe ?? (async () => {}));
  let seen!: FamilyContextValue;
  function Probe() {
    seen = useFamily();
    return null;
  }
  renderToString(
    <FamilyProvider
      initial={{ data: family(), me: null }}
      store={{ loadData: async () => family(), saveData }}
      meStore={{ loadMe: async () => null, saveMe }}
    >
      <Probe />
    </FamilyProvider>,
  );
  return { get: () => seen, saveData, saveMe };
}

describe('FamilyProvider / useFamily', () => {
  it('seeded: ready, data and me available', () => {
    const { get } = mount();
    expect(get().ready).toBe(true);
    expect(get().me).toBeNull();
    expect(get().data.group.name).toBe('Familie');
    expect(get().error).toBeUndefined();
  });

  it('apply: success saves the new data and returns it', () => {
    const { get, saveData } = mount();
    const r = get().apply((d) => renameGroup(d, 'Neu'));
    expect(r.ok).toBe(true);
    expect(saveData).toHaveBeenCalledTimes(1);
    expect(saveData.mock.calls[0]![0].group.name).toBe('Neu');
  });

  it('apply: two actions in a row build on each other', () => {
    const { get, saveData } = mount();
    get().apply((d) => renameGroup(d, 'Eins'));
    get().apply((d) => {
      expect(d.group.name).toBe('Eins');
      return renameGroup(d, 'Zwei');
    });
    expect(saveData.mock.calls.at(-1)![0].group.name).toBe('Zwei');
  });

  it('apply: a refusal returns the German error and saves nothing', () => {
    const { get, saveData } = mount();
    const r = get().apply((d) => renameGroup(d, '  '));
    expect(r).toEqual({ ok: false, error: 'Der Gruppenname darf nicht leer sein.' });
    expect(saveData).not.toHaveBeenCalled();
    const r2 = get().apply(() => fail('Nein.'));
    expect(r2.ok).toBe(false);
    expect(saveData).not.toHaveBeenCalled();
  });

  it('setMe saves the identity', () => {
    const { get, saveMe } = mount();
    get().setMe({ personId: 'mama', deviceId: 'd-mama' });
    expect(saveMe).toHaveBeenCalledWith({ personId: 'mama', deviceId: 'd-mama' });
  });

  it('a rejected save is not swallowed (no unhandled rejection)', async () => {
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    const { get } = mount({ saveData: () => Promise.reject(new Error('Nicht gespeichert: voll')) });
    get().apply((d) => renameGroup(d, 'X'));
    await new Promise((r) => setTimeout(r, 10));
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });

  it('useFamily outside a provider throws', () => {
    function Bad() {
      useFamily();
      return null;
    }
    expect(() => renderToString(<Bad />)).toThrow(/FamilyProvider/);
  });
});
