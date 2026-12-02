// Devices: a device belongs to one person. Needed when a restored or joined device has no identity yet.
import type { Device, FamilyData, Id } from '../model.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, isId } from './validate.ts';

export function addDevice(
  data: FamilyData,
  input: { id: Id; personId: Id; name: string },
): Result<FamilyData> {
  if (!isId(input.id)) return fail('Das Gerät braucht eine Kennung.');
  if (data.devices.some((d) => d.id === input.id)) return fail('Diese Kennung ist schon vergeben.');
  if (!data.persons.some((p) => p.id === input.personId))
    return fail('Diese Person gibt es nicht.');
  const name = cleanText(input.name);
  if (!name) return fail('Der Gerätename darf nicht leer sein.');
  const device: Device = { id: input.id, personId: input.personId, name };
  return ok({ ...data, devices: [...data.devices, device] });
}
