// Referential integrity and invariants of FamilyData, as German messages (empty list = fine).
// The actions in ./actions/ must leave this list empty; a test runs it after every action.
import type { FamilyData, Id, Membership, Task } from './model.ts';
import { SLOT_TIMES } from './meals.ts';
import { isValidDay, isValidMoment, isValidTime, validateRule } from './actions/validate.ts';

/** Every person reference of a task with the role it plays (for checks and refusal reasons). */
export function taskPersonRefs(task: Task): { role: string; id: Id }[] {
  const refs: { role: string; id: Id }[] = [{ role: 'Ersteller', id: task.creatorId }];
  if (task.assigneeId !== undefined) refs.push({ role: 'Bearbeiter', id: task.assigneeId });
  if (task.assignment.mode === 'assigned') {
    refs.push({ role: 'Zugewiesen an', id: task.assignment.personId });
  } else if (task.assignment.mode === 'group') {
    for (const id of task.assignment.personIds) refs.push({ role: 'Zugewiesen an', id });
  }
  if (task.review.mode === 'person') refs.push({ role: 'Prüfer', id: task.review.personId });
  for (const id of task.rotation ?? []) refs.push({ role: 'Reihenfolge', id });
  if (task.rejection) refs.push({ role: 'Ablehnender', id: task.rejection.by });
  for (const r of task.reminders) refs.push({ role: 'Erinnerter', id: r.personId });
  return refs;
}

/** True when two optional-bounded day ranges share at least one day. */
export function rangesOverlap(
  a: { validFrom?: string | undefined; validTo?: string | undefined },
  b: { validFrom?: string | undefined; validTo?: string | undefined },
): boolean {
  const aStartsBeforeBEnds =
    a.validFrom === undefined || b.validTo === undefined || a.validFrom <= b.validTo;
  const bStartsBeforeAEnds =
    b.validFrom === undefined || a.validTo === undefined || b.validFrom <= a.validTo;
  return aStartsBeforeBEnds && bStartsBeforeAEnds;
}

/** Two primary memberships of one person that overlap in time (the ids of the first such pair). */
export function findPrimaryOverlap(memberships: Membership[]): [Id, Id] | null {
  const primaries = memberships.filter((m) => m.kind === 'primary');
  for (let i = 0; i < primaries.length; i++) {
    for (let j = i + 1; j < primaries.length; j++) {
      const a = primaries[i]!;
      const b = primaries[j]!;
      if (a.personId === b.personId && rangesOverlap(a, b)) return [a.id, b.id];
    }
  }
  return null;
}

/** True when `target` can be reached from `start` over parent -> child edges. */
function reaches(children: Map<Id, Id[]>, start: Id, target: Id): boolean {
  const seen = new Set<Id>();
  const stack = [start];
  while (stack.length > 0) {
    const current = stack.pop()!;
    if (current === target) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    stack.push(...(children.get(current) ?? []));
  }
  return false;
}

export function checkIntegrity(data: FamilyData): string[] {
  const out: string[] = [];
  const bad = (text: string) => out.push(text);

  const personIds = new Set(data.persons.map((p) => p.id));
  const adultIds = new Set(data.persons.filter((p) => p.role === 'adult').map((p) => p.id));
  const deviceIds = new Set(data.devices.map((d) => d.id));
  const householdIds = new Set(data.households.map((h) => h.id));
  const mealIds = new Set(data.meals.map((m) => m.id));
  const groupIds = new Set(data.shoppingGroups.map((g) => g.id));
  const person = (where: string, id: Id | undefined) => {
    if (id !== undefined && !personIds.has(id)) bad(`${where}: unbekannte Person „${id}“.`);
  };
  const household = (where: string, id: Id | undefined) => {
    if (id !== undefined && !householdIds.has(id)) bad(`${where}: unbekannter Haushalt „${id}“.`);
  };
  const days = (where: string, from: unknown, to: unknown) => {
    for (const [label, day] of [
      ['von', from],
      ['bis', to],
    ] as const) {
      if (day !== undefined && !isValidDay(day))
        bad(`${where}: „${label}“ ist kein gültiges Datum.`);
    }
    if (isValidDay(from) && isValidDay(to) && from > to) bad(`${where}: „von“ liegt nach „bis“.`);
  };

  // unique ids per collection
  const unique = (label: string, ids: Id[]) => {
    const seen = new Set<Id>();
    for (const id of ids) {
      if (id.trim() === '') bad(`${label}: leere Kennung.`);
      else if (seen.has(id)) bad(`${label}: Kennung „${id}“ kommt doppelt vor.`);
      seen.add(id);
    }
  };
  unique(
    'Personen',
    data.persons.map((p) => p.id),
  );
  unique(
    'Geräte',
    data.devices.map((d) => d.id),
  );
  unique(
    'Beziehungen',
    data.relations.map((r) => r.id),
  );
  unique(
    'Haushalte',
    data.households.map((h) => h.id),
  );
  unique(
    'Zugehörigkeiten',
    data.presence.memberships.map((m) => m.id),
  );
  unique(
    'Anmeldungen',
    data.presence.exceptions.map((e) => e.id),
  );
  unique(
    'Aufgaben',
    data.tasks.map((t) => t.id),
  );
  unique(
    'Einkaufsgruppen',
    data.shoppingGroups.map((g) => g.id),
  );
  unique(
    'Einkaufseinträge',
    data.shoppingItems.map((i) => i.id),
  );
  unique(
    'Mahlzeiten',
    data.meals.map((m) => m.id),
  );
  unique(
    'Zusagen',
    data.signups.map((s) => `${s.mealId}/${s.personId}`),
  );

  // persons and devices
  if (data.persons.length > 0 && adultIds.size === 0)
    bad('Die Gruppe hat keine erwachsene Person.');
  for (const p of data.persons) {
    if (p.name.trim() === '') bad(`Person „${p.id}“: Name ist leer.`);
    for (const m of p.managedBy) {
      if (m === p.id) bad(`Person „${p.id}“: verwaltet sich selbst.`);
      else if (!personIds.has(m)) bad(`Person „${p.id}“: verwaltet von unbekannter Person „${m}“.`);
      else if (!adultIds.has(m))
        bad(`Person „${p.id}“: verwaltet von „${m}“, die nicht erwachsen ist.`);
    }
    for (const key of Object.keys(p.displayLabels ?? {})) {
      person(`Person „${p.id}“ (Bezeichnung)`, key);
    }
  }
  for (const h of data.households) {
    if (h.name.trim() === '') bad(`Haushalt „${h.id}“: Name ist leer.`);
  }
  for (const d of data.devices) person(`Gerät „${d.id}“`, d.personId);

  // relations
  const children = new Map<Id, Id[]>();
  const keys = new Set<string>();
  for (const r of data.relations) {
    const where = `Beziehung „${r.id}“`;
    person(where, r.from);
    person(where, r.to);
    if (r.from === r.to) bad(`${where}: verbindet eine Person mit sich selbst.`);
    if (r.kind !== 'parent_of' && r.kind !== 'partner') bad(`${where}: unbekannte Art.`);
    if (r.custodial !== undefined && r.kind !== 'parent_of') {
      bad(`${where}: „sorgeberechtigt“ gibt es nur bei Eltern-Kind.`);
    }
    days(where, r.validFrom, r.validTo);
    const key =
      r.kind === 'partner'
        ? `partner|${[r.from, r.to].sort().join('|')}`
        : `${r.kind}|${r.from}|${r.to}`;
    if (keys.has(key)) bad(`${where}: doppelt vorhanden.`);
    keys.add(key);
    if (r.kind === 'parent_of') children.set(r.from, [...(children.get(r.from) ?? []), r.to]);
  }
  for (const r of data.relations) {
    if (r.kind === 'parent_of' && r.from !== r.to && reaches(children, r.to, r.from)) {
      bad(`Beziehung „${r.id}“: Eltern-Kind-Kreis (jemand wäre sein eigener Vorfahre).`);
    }
  }

  // presence
  for (const m of data.presence.memberships) {
    const where = `Zugehörigkeit „${m.id}“`;
    person(where, m.personId);
    household(where, m.householdId);
    days(where, m.validFrom, m.validTo);
    if (m.kind === 'regular') {
      if (!m.rule) bad(`${where}: regelmäßig, aber ohne Regel.`);
      else {
        const problem = validateRule(m.rule);
        if (problem) bad(`${where}: ${problem}`);
      }
    } else if (m.rule) bad(`${where}: hat eine Regel, ist aber nicht regelmäßig.`);
  }
  const overlap = findPrimaryOverlap(data.presence.memberships);
  if (overlap) {
    bad(
      `Zugehörigkeiten „${overlap[0]}“ und „${overlap[1]}“: zwei überlappende Hauptwohnungen einer Person.`,
    );
  }
  for (const e of data.presence.exceptions) {
    const where = `Anmeldung „${e.id}“`;
    person(where, e.personId);
    person(where, e.enteredBy);
    if (e.householdId !== null) household(where, e.householdId);
    if (!isValidDay(e.from) || !isValidDay(e.to)) bad(`${where}: ungültiges Datum.`);
    else if (e.from > e.to) bad(`${where}: „von“ liegt nach „bis“.`);
  }

  // tasks
  for (const t of data.tasks) {
    const where = `Aufgabe „${t.id}“`;
    household(where, t.householdId);
    for (const ref of taskPersonRefs(t)) person(`${where} (${ref.role})`, ref.id);
    for (const r of t.reminders) {
      if (r.deviceId !== undefined && !deviceIds.has(r.deviceId)) {
        bad(`${where} (Erinnerung): unbekanntes Gerät „${r.deviceId}“.`);
      }
    }
    if ((t.status === 'taken' || t.status === 'reported') && t.assigneeId === undefined) {
      bad(
        `${where}: ist ${t.status === 'taken' ? 'übernommen' : 'gemeldet'}, aber ohne Bearbeiter.`,
      );
    }
    if (t.due !== undefined && !isValidMoment(t.due)) bad(`${where}: die Frist ist ungültig.`);
    if (t.window !== undefined) {
      if (!isValidMoment(t.window.from) || !isValidMoment(t.window.to)) {
        bad(`${where}: das Zeitfenster ist ungültig.`);
      } else if (t.window.from >= t.window.to) {
        bad(`${where}: das Zeitfenster endet nicht nach seinem Anfang.`);
      }
    }
  }

  // shopping
  for (const i of data.shoppingItems) {
    const where = `Einkaufseintrag „${i.id}“`;
    household(where, i.householdId);
    person(where, i.addedBy);
    person(where, i.checkedBy);
    person(where, i.claimedBy);
    if (!isValidMoment(i.addedAt)) bad(`${where}: die Zeit des Hinzufügens ist ungültig.`);
    if ((i.checkedAt === undefined) !== (i.checkedBy === undefined)) {
      bad(`${where}: „abgehakt von“ und „abgehakt um“ gehören zusammen.`);
    } else if (i.checkedAt !== undefined && !isValidMoment(i.checkedAt)) {
      bad(`${where}: die Zeit des Abhakens ist ungültig.`);
    }
    if (i.groupId !== undefined && !groupIds.has(i.groupId)) {
      bad(`${where}: unbekannte Gruppe „${i.groupId}“.`);
    }
  }

  // meals
  for (const m of data.meals) {
    const where = `Mahlzeit „${m.id}“`;
    household(where, m.householdId);
    person(`${where} (Koch)`, m.cookId);
    if (!isValidDay(m.day)) bad(`${where}: das Datum ist ungültig.`);
    if (!(m.slot in SLOT_TIMES)) bad(`${where}: unbekannte Mahlzeit „${m.slot}“.`);
    if (m.time !== undefined && !isValidTime(m.time)) bad(`${where}: die Uhrzeit ist ungültig.`);
    if (
      m.deadlineMinutesBefore !== undefined &&
      !(Number.isInteger(m.deadlineMinutesBefore) && m.deadlineMinutesBefore >= 0)
    ) {
      bad(`${where}: der Anmeldeschluss ist ungültig.`);
    }
  }
  for (const s of data.signups) {
    const where = `Zusage „${s.mealId}/${s.personId}“`;
    if (!mealIds.has(s.mealId)) bad(`${where}: unbekannte Mahlzeit „${s.mealId}“.`);
    person(where, s.personId);
    if (!['yes', 'no', 'maybe'].includes(s.answer)) bad(`${where}: unbekannte Antwort.`);
    if (!Number.isInteger(s.guests) || s.guests < 0)
      bad(`${where}: die Zahl der Gäste ist ungültig.`);
    if (s.late !== undefined && !['requested', 'approved', 'declined'].includes(s.late)) {
      bad(`${where}: unbekannter Stand der späten Anfrage.`);
    }
  }

  return out;
}
