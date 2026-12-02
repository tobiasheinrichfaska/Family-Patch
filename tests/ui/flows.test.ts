import { createGroup } from '../../src/logic/actions/group.ts';
import type { Result } from '../../src/logic/actions/result.ts';
import { emptyFamilyData } from '../../src/logic/data.ts';
import type { Me } from '../../src/logic/me.ts';
import type { FamilyData } from '../../src/logic/model.ts';
import { claimPerson, startFamily } from '../../src/ui/flows.ts';
import { family } from '../logic/actions/helpers.ts';

/** A fake of the provider API over a plain variable. */
function fakeApi(start: FamilyData) {
  const state = { data: start, me: null as Me | null, applied: 0 };
  return {
    state,
    apply(action: (d: FamilyData) => Result<FamilyData>) {
      state.applied++;
      const r = action(state.data);
      if (r.ok) state.data = r.value;
      return r;
    },
    setMe(me: Me) {
      state.me = me;
    },
  };
}

const counter = () => {
  let n = 0;
  return () => `id${++n}`;
};
const form = { familyName: ' Muster ', ownerName: 'Tobi', deviceName: 'Handy' };

describe('startFamily', () => {
  it('creates group, first adult and device from the generated ids and remembers me', () => {
    const api = fakeApi(emptyFamilyData());
    const r = startFamily(api, form, counter());
    expect(r).toEqual({ ok: true, value: { personId: 'id1', deviceId: 'id2' } });
    expect(api.state.me).toEqual({ personId: 'id1', deviceId: 'id2' });
    expect(api.state.data.group.name).toBe('Muster');
    expect(api.state.data.persons).toEqual([
      { id: 'id1', name: 'Tobi', role: 'adult', managedBy: [] },
    ]);
    expect(api.state.data.devices).toEqual([{ id: 'id2', personId: 'id1', name: 'Handy' }]);
  });

  it('shows the German validation error and saves no identity', () => {
    for (const [bad, text] of [
      [{ ...form, familyName: ' ' }, 'Gruppenname'],
      [{ ...form, ownerName: '' }, 'Name der ersten Person'],
      [{ ...form, deviceName: '' }, 'Gerätename'],
    ] as const) {
      const api = fakeApi(emptyFamilyData());
      const r = startFamily(api, bad, counter());
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.error).toContain(text);
      expect(api.state.me).toBeNull();
      expect(api.state.data.persons).toEqual([]);
    }
  });

  it('refuses when the group already exists', () => {
    const api = fakeApi(family());
    const r = startFamily(api, form, counter());
    expect(r).toEqual({ ok: false, error: 'Die Gruppe existiert bereits.' });
    expect(api.state.me).toBeNull();
  });

  it('matches what createGroup does directly', () => {
    const api = fakeApi(emptyFamilyData());
    startFamily(api, form, counter());
    const direct = createGroup(emptyFamilyData(), {
      name: form.familyName,
      owner: { id: 'id1', name: form.ownerName },
      device: { id: 'id2', name: form.deviceName },
    });
    expect(direct.ok && direct.value).toEqual(api.state.data);
  });
});

describe('claimPerson', () => {
  it('adds a device for the chosen person and remembers me', () => {
    const api = fakeApi(family());
    const r = claimPerson(api, 'papa', 'Tablet', counter());
    expect(r).toEqual({ ok: true, value: { personId: 'papa', deviceId: 'id1' } });
    expect(api.state.me).toEqual({ personId: 'papa', deviceId: 'id1' });
    expect(api.state.data.devices.at(-1)).toEqual({ id: 'id1', personId: 'papa', name: 'Tablet' });
  });
  it('unknown person or empty device name: German error, no identity', () => {
    const api = fakeApi(family());
    expect(claimPerson(api, 'nobody', 'Tablet', counter()).ok).toBe(false);
    const r = claimPerson(api, 'papa', ' ', counter());
    expect(r.ok).toBe(false);
    expect(api.state.me).toBeNull();
    expect(api.state.data.devices).toHaveLength(1);
  });
});
