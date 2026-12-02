// The two set-up flows as plain functions over the family API (no React), so they are testable
// without a DOM. Ids come in as a parameter; the screens pass newId.
import { addDevice } from '../logic/actions/devices.ts';
import { createGroup } from '../logic/actions/group.ts';
import type { Result } from '../logic/actions/result.ts';
import type { Me } from '../logic/me.ts';
import type { Id } from '../logic/model.ts';
import type { FamilyContextValue } from './FamilyProvider.tsx';

type Api = Pick<FamilyContextValue, 'apply' | 'setMe'>;

export interface OnboardingForm {
  familyName: string;
  ownerName: string;
  deviceName: string;
}

export const DEFAULT_DEVICE_NAME = 'Dieses Gerät';

/** First start: creates the group with its first adult and this device, then remembers "me". */
export function startFamily(api: Api, form: OnboardingForm, makeId: () => Id): Result<Me> {
  const owner = { id: makeId(), name: form.ownerName };
  const device = { id: makeId(), name: form.deviceName };
  const result = api.apply((d) => createGroup(d, { name: form.familyName, owner, device }));
  if (!result.ok) return result;
  const me = { personId: owner.id, deviceId: device.id };
  api.setMe(me);
  return { ok: true, value: me };
}

/** Data exists but this device has no identity: adds a device for the chosen person, remembers it. */
export function claimPerson(
  api: Api,
  personId: Id,
  deviceName: string,
  makeId: () => Id,
): Result<Me> {
  const deviceId = makeId();
  const result = api.apply((d) => addDevice(d, { id: deviceId, personId, name: deviceName }));
  if (!result.ok) return result;
  const me = { personId, deviceId };
  api.setMe(me);
  return { ok: true, value: me };
}
