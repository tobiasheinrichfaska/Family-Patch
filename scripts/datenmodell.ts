// Generates docs/data-model.html from the source (src/logic/*.ts). Run: npm run docs:model
// tests/build/datenmodell.test.ts fails when the committed file is out of date.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { SLOT_TIMES, DEFAULT_DEADLINE_MINUTES } from '../src/logic/meals.ts';
import { ALLOWED_ROLES, RECIPIENT_RULES } from '../src/logic/permissions.ts';
import { DERIVATION_RULES } from '../src/logic/relations.ts';
import { SPECIFICITY } from '../src/logic/presence.ts';
import { TASK_TYPE_DEFAULTS, TRANSITIONS } from '../src/logic/tasks.ts';
import { REGISTER_WINDOW_MINUTES } from '../src/logic/reminders.ts';
import { UNDO_WINDOW_MINUTES } from '../src/logic/shopping.ts';

const root = new URL('../', import.meta.url);
const read = (p: string) => readFileSync(new URL(p, root), 'utf8').replace(/\r\n/g, '\n');
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

interface Field {
  name: string;
  optional: boolean;
  type: string;
  doc: string;
}
interface Entity {
  name: string;
  fields: Field[];
}

function parseModel(src: string): { entities: Entity[]; types: { name: string; body: string }[] } {
  const entities: Entity[] = [];
  for (const m of src.matchAll(/export interface (\w+) \{\n([\s\S]*?)\n\}/g)) {
    const fields: Field[] = [];
    let doc = '';
    for (const line of m[2]!.split('\n')) {
      const t = line.trim();
      if (t.startsWith('/**')) doc = t.replace(/^\/\*\*\s*|\s*\*\/$/g, '');
      else if (t.startsWith('//')) doc = t.replace(/^\/\/\s*/, '');
      else if (/^[\w]+\??:/.test(t)) {
        const f = /^(\w+)(\?)?:\s*(.*?);?$/.exec(t)!;
        fields.push({ name: f[1]!, optional: !!f[2], type: f[3]!, doc });
        doc = '';
      }
    }
    entities.push({ name: m[1]!, fields });
  }
  const types = [...src.matchAll(/export type (\w+) =\n?([\s\S]*?);\n/g)].map((m) => ({
    name: m[1]!,
    body: m[2]!.replace(/\s*\n\s*/g, ' ').trim(),
  }));
  return { entities, types };
}

interface Fn {
  file: string;
  name: string;
  signature: string;
  doc: string;
}

function parseFunctions(file: string): Fn[] {
  const lines = read(`src/logic/${file}`).split('\n');
  const out: Fn[] = [];
  for (let i = 0; i < lines.length; i++) {
    const start = /^export function (\w+)/.exec(lines[i]!);
    if (!start) continue;
    let sig = lines[i]!;
    let j = i;
    while (!/\{\s*$/.test(sig) && j + 1 < lines.length) sig += ' ' + lines[++j]!.trim();
    sig = sig
      .replace(/^export function /, '')
      .replace(/\s*\{\s*$/, '')
      .replace(/\(\s+/g, '(')
      .replace(/,?\s*\)/g, ')');
    const doc: string[] = [];
    for (
      let k = i - 1;
      k >= 0 && /^(\/\/|\/\*\*| \*)/.test(lines[k]!.trimEnd().replace(/^\s+/, ' '));
      k--
    ) {
      doc.unshift(
        lines[k]!.replace(/^\s*(\/\*\*|\*\/|\*|\/\/)\s?/, '')
          .replace(/\*\/\s*$/, '')
          .trim(),
      );
    }
    out.push({ file, name: start[1]!, signature: sig, doc: doc.filter(Boolean).join(' ') });
  }
  return out;
}

// ---------- relationships (authoritative table; top-level fields are verified against the model) ----------
type Kind = 'person' | 'household' | 'other';
interface Rel {
  from: string;
  field: string;
  to: string;
  card: string;
  kind: Kind;
  verify?: boolean;
}
const RELATIONS: Rel[] = [
  { from: 'Person', field: 'managedBy', to: 'Person', card: 'n : m', kind: 'person', verify: true },
  { from: 'Device', field: 'personId', to: 'Person', card: 'n : 1', kind: 'person', verify: true },
  { from: 'Relation', field: 'from', to: 'Person', card: 'n : 1', kind: 'person', verify: true },
  { from: 'Relation', field: 'to', to: 'Person', card: 'n : 1', kind: 'person', verify: true },
  {
    from: 'Membership',
    field: 'personId',
    to: 'Person',
    card: 'n : 1',
    kind: 'person',
    verify: true,
  },
  {
    from: 'Membership',
    field: 'householdId',
    to: 'Household',
    card: 'n : 1',
    kind: 'household',
    verify: true,
  },
  {
    from: 'PresenceException',
    field: 'personId',
    to: 'Person',
    card: 'n : 1',
    kind: 'person',
    verify: true,
  },
  {
    from: 'PresenceException',
    field: 'householdId',
    to: 'Household',
    card: 'n : 0..1 (null = away)',
    kind: 'household',
    verify: true,
  },
  {
    from: 'PresenceException',
    field: 'enteredBy',
    to: 'Person',
    card: 'n : 1',
    kind: 'person',
    verify: true,
  },
  { from: 'Task', field: 'creatorId', to: 'Person', card: 'n : 1', kind: 'person', verify: true },
  {
    from: 'Task',
    field: 'assigneeId',
    to: 'Person',
    card: 'n : 0..1',
    kind: 'person',
    verify: true,
  },
  {
    from: 'Task',
    field: 'householdId',
    to: 'Household',
    card: 'n : 0..1',
    kind: 'household',
    verify: true,
  },
  {
    from: 'Task',
    field: 'reminders',
    to: 'Reminder',
    card: '1 : n (embedded)',
    kind: 'other',
    verify: true,
  },
  { from: 'Reminder', field: 'personId', to: 'Person', card: 'n : 1', kind: 'person' },
  { from: 'Reminder', field: 'deviceId', to: 'Device', card: 'n : 0..1', kind: 'other' },
  {
    from: 'ShoppingItem',
    field: 'householdId',
    to: 'Household',
    card: 'n : 1',
    kind: 'household',
    verify: true,
  },
  {
    from: 'ShoppingItem',
    field: 'groupId',
    to: 'ShoppingGroup',
    card: 'n : 0..1',
    kind: 'other',
    verify: true,
  },
  {
    from: 'ShoppingItem',
    field: 'addedBy / checkedBy / claimedBy',
    to: 'Person',
    card: 'n : 1 / 0..1 / 0..1',
    kind: 'person',
  },
  {
    from: 'Meal',
    field: 'householdId',
    to: 'Household',
    card: 'n : 1',
    kind: 'household',
    verify: true,
  },
  { from: 'Meal', field: 'cookId', to: 'Person', card: 'n : 0..1', kind: 'person', verify: true },
  { from: 'Signup', field: 'mealId', to: 'Meal', card: 'n : 1', kind: 'other', verify: true },
  { from: 'Signup', field: 'personId', to: 'Person', card: 'n : 1', kind: 'person', verify: true },
];

const COLORS: Record<Kind, string> = { person: '#2563eb', household: '#16a34a', other: '#6b7280' };
const KIND_LABEL: Record<Kind, string> = {
  person: 'verweist auf eine Person',
  household: 'verweist auf einen Haushalt',
  other: 'sonstiger Verweis',
};

const BOX_W = 200;
const BOX_H = 44;
const POS: Record<string, [number, number]> = {
  Device: [30, 30],
  Person: [380, 30],
  Household: [730, 30],
  Relation: [30, 170],
  Membership: [380, 170],
  PresenceException: [730, 170],
  Task: [30, 310],
  ShoppingItem: [380, 310],
  Meal: [730, 310],
  Reminder: [30, 450],
  ShoppingGroup: [380, 450],
  Signup: [730, 450],
  Group: [380, 580],
};

function edgePoint(name: string, towards: [number, number]): [number, number] {
  const [x, y] = POS[name]!;
  const cx = x + BOX_W / 2;
  const cy = y + BOX_H / 2;
  const dx = towards[0] - cx;
  const dy = towards[1] - cy;
  const s = Math.min(
    dx === 0 ? Infinity : BOX_W / 2 / Math.abs(dx),
    dy === 0 ? Infinity : BOX_H / 2 / Math.abs(dy),
  );
  return [cx + dx * s, cy + dy * s];
}

function svg(): string {
  const center = (n: string): [number, number] => [POS[n]![0] + BOX_W / 2, POS[n]![1] + BOX_H / 2];
  const pairs = new Map<string, Rel>();
  for (const r of RELATIONS) pairs.set(`${r.from}>${r.to}`, r);
  const lines: string[] = [];
  for (const r of pairs.values()) {
    const a = edgePoint(r.from, center(r.to));
    const b = edgePoint(r.to, center(r.from));
    lines.push(
      `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${COLORS[r.kind]}" stroke-width="1.5" marker-end="url(#a-${r.kind})"/>`,
    );
  }
  const boxes = Object.entries(POS).map(
    ([n, [x, y]]) =>
      `<rect x="${x}" y="${y}" width="${BOX_W}" height="${BOX_H}" rx="6" fill="#fff" stroke="#334155"/><text x="${x + BOX_W / 2}" y="${y + BOX_H / 2 + 5}" text-anchor="middle" font-size="14" font-weight="600" fill="#0f172a">${n}</text>`,
  );
  const markers = (Object.keys(COLORS) as Kind[])
    .map(
      (k) =>
        `<marker id="a-${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${COLORS[k]}"/></marker>`,
    )
    .join('');
  const legend = (Object.keys(COLORS) as Kind[])
    .map(
      (k, i) =>
        `<line x1="30" y1="${520 + i * 22}" x2="70" y2="${520 + i * 22}" stroke="${COLORS[k]}" stroke-width="2"/><text x="78" y="${524 + i * 22}" font-size="12" fill="#0f172a">${KIND_LABEL[k]}</text>`,
    )
    .join('');
  return `<svg viewBox="0 0 960 640" role="img" aria-label="Entity-Relationship-Karte" xmlns="http://www.w3.org/2000/svg"><defs>${markers}</defs>${lines.join('')}${boxes.join('')}<text x="${380 + BOX_W + 14}" y="605" font-size="12" fill="#475569">Group enthält alle Datensätze der Gruppe (Wurzel, keine Verweisfelder)</text>${legend}</svg>`;
}

export function render(): string {
  const { entities, types } = parseModel(read('src/logic/model.ts'));
  const byName = new Map(entities.map((e) => [e.name, e]));
  for (const r of RELATIONS) {
    if (!byName.has(r.from) || !byName.has(r.to))
      throw new Error(`unknown entity in relation ${r.from}>${r.to}`);
    if (r.verify && !byName.get(r.from)!.fields.some((f) => f.name === r.field))
      throw new Error(`field ${r.from}.${r.field} not in model`);
  }
  const fnFiles = [
    'time.ts',
    'presence.ts',
    'relations.ts',
    'tasks.ts',
    'shopping.ts',
    'meals.ts',
    'permissions.ts',
    'reminders.ts',
    // the actions that change the data (each returns a Result and keeps checkIntegrity clean)
    'actions/group.ts',
    'actions/persons.ts',
    'actions/devices.ts',
    'actions/households.ts',
    'actions/relations.ts',
    'actions/memberships.ts',
    'actions/exceptions.ts',
    'actions/shopping.ts',
    'actions/tasks.ts',
  ];
  const fns = fnFiles.flatMap(parseFunctions);

  const entityHtml = entities
    .map(
      (e) =>
        `<h3 id="e-${e.name}">${e.name}</h3><table><tr><th>Feld</th><th>Typ</th><th>Pflicht</th><th>Bedeutung</th></tr>${e.fields
          .map(
            (f) =>
              `<tr><td><code>${f.name}</code></td><td><code>${esc(f.type)}</code></td><td>${f.optional ? 'optional' : 'ja'}</td><td>${esc(f.doc)}</td></tr>`,
          )
          .join('')}</table>`,
    )
    .join('');
  const typeHtml = types
    .map((t) => `<tr><td><code>${t.name}</code></td><td><code>${esc(t.body)}</code></td></tr>`)
    .join('');
  const fnHtml = fnFiles
    .map(
      (f) =>
        `<h3>${f}</h3><table><tr><th>Signatur</th><th>Zweck</th></tr>${fns
          .filter((x) => x.file === f)
          .map((x) => `<tr><td><code>${esc(x.signature)}</code></td><td>${esc(x.doc)}</td></tr>`)
          .join('')}</table>`,
    )
    .join('');
  const relHtml = RELATIONS.map(
    (r) =>
      `<tr><td>${r.from}</td><td><code>${r.field}</code></td><td>${r.to}</td><td>${r.card}</td><td style="color:${COLORS[r.kind]}">${KIND_LABEL[r.kind]}</td></tr>`,
  ).join('');
  const kv = (o: object) => `<code>${esc(JSON.stringify(o))}</code>`;

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Family-Patch – Datenmodell</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:1000px;margin:0 auto;padding:16px;color:#0f172a}
table{border-collapse:collapse;width:100%;margin:8px 0 20px}th,td{border:1px solid #cbd5e1;padding:4px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9}
code{font-size:13px;word-break:break-word}h1,h2{border-bottom:1px solid #cbd5e1}svg{width:100%;height:auto;border:1px solid #cbd5e1;border-radius:8px}
.note{background:#fef9c3;padding:8px 12px;border-radius:6px}</style></head><body>
<h1>Family-Patch – Datenmodell</h1>
<p class="note">Erzeugt aus <code>src/logic/model.ts</code> und den Logikmodulen mit <code>npm run docs:model</code>. Bei jeder Änderung am Modell neu erzeugen; ein Test schlägt fehl, wenn die Datei veraltet ist.</p>

<h2>1. Wurzel (persistierte Form)</h2>
${entityHtml.match(/<h3 id="e-FamilyData">[\s\S]*?<\/table>/)?.[0] ?? ''}

<h2>2. Entitäten</h2>
${entityHtml.replace(/<h3 id="e-FamilyData">[\s\S]*?<\/table>/, '')}

<h2>3. Aufzählungs- und Hilfstypen</h2>
<table><tr><th>Typ</th><th>Werte</th></tr>${typeHtml}</table>

<h2>4. Entity-Relationship-Karte</h2>
${svg()}
<h3>Beziehungstabelle (maßgeblich)</h3>
<table><tr><th>Von</th><th>Feld</th><th>Nach</th><th>Kardinalität</th><th>Art</th></tr>${relHtml}</table>
<p>Abgeleitete Beziehungen (Geschwister, Halb-, Stiefgeschwister, Stiefeltern, Großeltern) werden nicht gespeichert, sondern aus <code>parent_of</code> und <code>partner</code> berechnet.</p>

<h2>5. Methoden der Datenverarbeitung</h2>
<p>Alle Funktionen sind rein (keine UI, kein I/O, keine Uhr). Zustandsübergänge von Aufgaben stehen als Tabelle in <code>TRANSITIONS</code>.</p>
${fnHtml}

<h2>6. Werkseinstellungen</h2>
<p><b>Keine Nutzerdaten werden vorgegeben.</b> Fest einkompiliert sind nur Referenztabellen, die die Logik steuert; sie sind (noch) nicht vom Nutzer änderbar und gelten ab dem ersten Start auf jedem Gerät:</p>
<table><tr><th>Tabelle</th><th>Inhalt</th></tr>
<tr><td><code>SLOT_TIMES</code></td><td>${kv(SLOT_TIMES)} (ein Essen kann <code>time</code> überschreiben)</td></tr>
<tr><td><code>DEFAULT_DEADLINE_MINUTES</code></td><td>${DEFAULT_DEADLINE_MINUTES} (Anmeldeschluss vor dem Essen; je Essen änderbar)</td></tr>
<tr><td><code>SPECIFICITY</code></td><td>${kv(SPECIFICITY)} (höher gewinnt)</td></tr>
<tr><td><code>DERIVATION_RULES</code></td><td>${esc(DERIVATION_RULES.map((r) => r.kind).join(', '))}</td></tr>
<tr><td><code>TASK_TYPE_DEFAULTS</code></td><td>${kv(TASK_TYPE_DEFAULTS)}</td></tr>
<tr><td><code>TRANSITIONS</code></td><td>${kv(TRANSITIONS)}</td></tr>
<tr><td><code>ALLOWED_ROLES</code></td><td>${kv(ALLOWED_ROLES)}</td></tr>
<tr><td><code>RECIPIENT_RULES</code></td><td>Ereignisse: ${esc(Object.keys(RECIPIENT_RULES).join(', '))}</td></tr>
<tr><td><code>REGISTER_WINDOW_MINUTES</code></td><td>${REGISTER_WINDOW_MINUTES} (Erinnerungen beim Treffpunkt anmelden; unter 24 h wegen VAPID-Token)</td></tr>
<tr><td><code>UNDO_WINDOW_MINUTES</code></td><td>${UNDO_WINDOW_MINUTES} (abgehakte Posten bleiben sichtbar)</td></tr></table>
</body></html>
`;
}

if (
  process.argv[1] &&
  fileURLToPath(import.meta.url) ===
    fileURLToPath(new URL(`file://${process.argv[1].replace(/\\/g, '/')}`))
) {
  writeFileSync(new URL('docs/data-model.html', root), render());
  console.log('docs/data-model.html written');
}
