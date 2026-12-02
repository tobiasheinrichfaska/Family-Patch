import type { Device, Person, Relation, Task } from '../../src/logic/model.ts';

export const person = (
  id: string,
  role: Person['role'] = 'adult',
  managedBy: string[] = [],
): Person => ({
  id,
  name: id,
  role,
  managedBy,
});

export const parentOf = (from: string, to: string, extra: Partial<Relation> = {}): Relation => ({
  id: `${from}>${to}`,
  kind: 'parent_of',
  from,
  to,
  ...extra,
});

export const partnerOf = (a: string, b: string): Relation => ({
  id: `${a}&${b}`,
  kind: 'partner',
  from: a,
  to: b,
});

export const device = (id: string, personId: string, lastActiveAt?: string): Device => ({
  id,
  personId,
  name: id,
  ...(lastActiveAt ? { lastActiveAt } : {}),
});

export const task = (extra: Partial<Task> = {}): Task => ({
  id: 't1',
  title: 'Müll rausbringen',
  type: 'once',
  creatorId: 'mama',
  mandatory: false,
  assignment: { mode: 'open' },
  status: 'open',
  review: { mode: 'none' },
  reminders: [],
  ...extra,
});
