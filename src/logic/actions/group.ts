// Group set-up: the first person and device, renaming. Every action returns a NEW FamilyData.
import type { FamilyData, Id } from '../model.ts';
import { fail, ok, type Result } from './result.ts';
import { cleanText, isId } from './validate.ts';

export interface CreateGroupInput {
  name: string;
  owner: { id: Id; name: string };
  device: { id: Id; name: string };
}

/** Only on an empty group: sets the name and creates the first adult and their first device. */
export function createGroup(data: FamilyData, input: CreateGroupInput): Result<FamilyData> {
  if (data.persons.length > 0) return fail('Die Gruppe existiert bereits.');
  const name = cleanText(input.name);
  if (!name) return fail('Der Gruppenname darf nicht leer sein.');
  const ownerName = cleanText(input.owner?.name);
  if (!ownerName) return fail('Der Name der ersten Person darf nicht leer sein.');
  const deviceName = cleanText(input.device?.name);
  if (!deviceName) return fail('Der Gerätename darf nicht leer sein.');
  if (!isId(input.owner.id)) return fail('Die erste Person braucht eine Kennung.');
  if (!isId(input.device.id)) return fail('Das Gerät braucht eine Kennung.');
  return ok({
    ...data,
    group: { ...data.group, name },
    persons: [{ id: input.owner.id, name: ownerName, role: 'adult', managedBy: [] }],
    devices: [{ id: input.device.id, personId: input.owner.id, name: deviceName }],
  });
}

export function renameGroup(data: FamilyData, name: string): Result<FamilyData> {
  const clean = cleanText(name);
  if (!clean) return fail('Der Gruppenname darf nicht leer sein.');
  return ok({ ...data, group: { ...data.group, name: clean } });
}
