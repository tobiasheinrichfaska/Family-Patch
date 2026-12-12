# CLAUDE.md — Family-Patch

> Workspace-wide conventions (language, git, build, architecture, testing, collaboration):
> [`c:\skripte\private\general stuff\CLAUDE.md`](../../private/general%20stuff/CLAUDE.md)

---

## Project overview

Family app that also covers patchwork families: members of a group with relations, several
households, who is regularly or occasionally in which household; tasks (take or be assigned,
reminders, optional review of the result), a shopping list per household and meal signup.
Decentralised: data only on the members' devices, group invitation, sync and push through the
Treffpunkt (repo `Treffpunkt`). Planned 2026-11-21; **plan with every
decision:** [`docs/plan.md`](docs/plan.md) (German).

**Platform:** web — one HTML file (PWA), hosted at bunny
**Language:** TypeScript + React
**Architecture:** Vite 8 + vite-plugin-singlefile. `src/logic/` is pure (no UI, no I/O, no clock;
days are `YYYY-MM-DD`, moments naive local `YYYY-MM-DDTHH:MM`, "now" is passed in); `src/ui/` renders
only. Behaviour is data: rule tables (`DERIVATION_RULES`, `SPECIFICITY`, `TRANSITIONS`,
`TASK_TYPE_DEFAULTS`, `ALLOWED_ROLES`, `RECIPIENT_RULES`, `SLOT_TIMES`). No backend of our own: the
Treffpunkt relays encrypted messages and content-free pushes.

**Navigation (Tobias 2026-11-21): the wheel navigation („Reibräder“), now the shared package
`rad-navi`** (public repo `tobiasheinrichfaska/rad-navi`, `public/rad-navi/`), taken by Git tag
(`"rad-navi": "github:tobiasheinrichfaska/rad-navi#v0.1.0"`; its `prepare` script builds `dist`).
The tree of areas and pages is data in `src/nav/tree.ts` (plan § 8), `src/ui/App.tsx` mounts
`WheelNav`. Real pages (registered in `src/ui/pages.tsx`, no `planned` in the tree): Meine Daten,
Personen, Haushalte, Beziehungen, Wer ist wo, Liste, Ich gehe einkaufen, Archiv, Meine, Alle, Zu prüfen, Planung, Anmelden, Wer isst mit; the other 4 (Heute, Wünsche, Mitteilungen, Geräte) are placeholders. Update the package by
changing the tag. The wheel remembers the open page for 4 hours (`src/logic/location.ts`,
`src/io/location.ts`, key `fp-location`).

**Encrypted local storage (Tobias 2026-11-21): the shared package `local-vault`** (public repo
`tobiasheinrichfaska/local-vault`, `public/local-vault/`), same design as the vault of the author's other apps:
device key + data key in IndexedDB, optional password lock, gate. Taken by Git tag
(`"local-vault": "github:tobiasheinrichfaska/local-vault#v0.1.0"`). `src/vault.ts` is the app's config
(prefix `fp`, slot `data` → `fp-data`, German `VAULT_TEXTS`), `src/io/store.ts` keeps `FamilyData` in
the slot (a strict parser `src/logic/data.ts`; saving refuses until a load succeeded), `src/main.tsx`
wraps the app in `VaultGate`. The lock settings (`LockSettings`) are on the page Ich › Meine Daten.
A second slot `me` (`fp-me`) holds which person/device this is (`src/logic/me.ts`, `src/io/me.ts`).

**Sync bridge (step 1 of `docs/sync-plan.md`, 2026-11-22):** the package `device-sync` is a dependency
pinned by commit (`github:tobiasheinrichfaska/device-sync#a93fe68…`; its `prepare` runs `tsc` plus a
declaration rewrite, nothing else). `src/logic/sync/` maps `FamilyData` to the package's change log:
every collection is a log collection, every item a record (id = `id`; group: fixed id `group`; signup:
length-prefixed `mealId`+`personId`), every model field a log field. Nested values (`managedBy`,
`displayLabels`, `rule`, `assignment`, `review`, `window`, `recurrence`, `rotation`, `rejection`,
`reminders`) are ONE field of plain JSON, so last-writer-wins applies to the whole value. A removed
optional field is written as `null`. `diffToChanges(before, after)` gives the operations (changed fields
only), `applyOperations(replica, ops, origin, options)` writes them unsigned (all or nothing, failures
are the log's codes), `signLocalChanges` signs afterwards (async, keys), `dataFromReplica(replica)` reads
back with a report of unreadable records. A removal hides the record by default (`removal: 'hidden'`,
undoable; `'final'` needs receivers that allow final deletion). Lists come back in record-id order
(`canonicalData`). Log limits that bind us: ids/names without control characters, NFC, ≤ 200/120
characters, no `__proto__`/`constructor`/`prototype`; text ≤ 2000 characters, a field ≤ 16000 characters
of JSON, depth ≤ 6, ≤ 200 entries per list/object, ≤ 40 fields per change; the field name `deleted` is
reserved by the log. Nothing in the UI uses it yet.

**Architecture of the app layer:** pure actions change the data (`src/logic/actions/*`, every one
returns `Result<FamilyData>` with a German refusal reason; `checkIntegrity` in `src/logic/integrity.ts`
must be empty after each), pure view models prepare what a page shows (`src/logic/views/*`), the UI
only renders and dispatches (`src/ui/*`: `FamilyProvider`/`useFamily()` → `apply(action)`, the kit in
`src/ui/kit.tsx`). Randomness and the clock exist only in `src/io/ids.ts` and `src/io/today.ts`
(tests inject a fixed day through `TodayProvider`). First start: `Onboarding` ("Familie anlegen")
instead of the wheel; persons but no `me`: `DevicePicker`.

Decision 2026-11-22: deleting is two-stage (hide, then final delete, both for every record kind).
**Public on GitHub since 2026-12-02** (`tobiasheinrichfaska/Family-Patch`, one neutral start commit, "not reviewed";
the earlier history and the internal handover notes are in the private companion `Family-Patch-privat`).
**Branches:** own branch → `test` → `main`; nothing else goes into `main`. Never name the author's private
projects in this repo.

## Division of work: cloud sessions and the PC (Tobias 2026-12-12)

Edited in **cloud sessions (claude.ai/code)** via branches and pull requests on GitHub (check „Tests“ in
`.github/workflows/tests.yml`; a cloud session may merge into `test` once it is green, `test` → `main` only on
Tobias' instruction). The **PC** only does what the cloud cannot: hosting and upload at bunny (the release then
needs `sw.js` as a second file, see `docs/sync-plan.md` § 9), tests on real devices (Safari storage, wheel
gestures, iPhone push) and the app id `fam` at the Treffpunkt. Local sessions do not change code unless asked.
Internal notes (handover, orders) live in the private companion `Family-Patch-privat` and are not needed for
the code work.

## Key rules

- Domain words are English in code; product text is German.
- Never silently resolve a conflict in presence rules: report it (`status: 'conflict'`).
- A reviewer is never the person who did the task; first claim wins.
- The data model changes → `npm run docs:model` (a test fails when `docs/data-model.html` is stale).
- Reminders: see plan § 7; the Treffpunkt cannot ring on a timer yet (request
  filed with the Treffpunkt).
- Development with invented data only; real family data stays on the members' devices.

---

## Project Directory

| File/Folder                                                              | Purpose                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLAUDE.md`                                                              | Project documentation and conventions                                                                                                                                                                                                                                                                                                                                                       |
| `README.md`                                                              | Short description, commands, license section                                                                                                                                                                                                                                                                                                                                                |
| `FEATURES_REQUIRED.md`                                                   | Critical user paths the audit validates                                                                                                                                                                                                                                                                                                                                                     |
| `docs/plan.md`                                                           | Plan with all decisions (German)                                                                                                                                                                                                                                                                                                                                                            |
| `docs/sync-plan.md`                                                      | Plan (German, 2026-11-22) for sync, devices and push on the package `device-sync`: scope of version 1, log as truth, conflicts, trust, relay, push, steps, decisions for Tobias                                                                                                                                                                                                             |
| `docs/data-model.html`                                                   | Data model reference, **generated** by `scripts/datenmodell.ts`                                                                                                                                                                                                                                                                                                                             |
| `manual_tests/`                                                          | Human-tester instructions (German)                                                                                                                                                                                                                                                                                                                                                          |
| `index.html`, `src/main.tsx`                                             | Vite entry; wraps the app in the vault gate                                                                                                                                                                                                                                                                                                                                                 |
| `src/vault.ts`                                                           | The app's vault: prefix `fp`, slot `data`, German `VAULT_TEXTS` (package `local-vault`)                                                                                                                                                                                                                                                                                                     |
| `src/io/store.ts`, `src/logic/data.ts`                                   | `FamilyData` in the vault slot (`loadData`/`saveData`/`subscribe`); strict parser, empty data                                                                                                                                                                                                                                                                                               |
| `src/logic/location.ts`, `src/io/location.ts`                            | Where the app was (open page, 4 h validity, strict parse) and its localStorage (`fp-location`)                                                                                                                                                                                                                                                                                              |
| `src/ui/App.tsx`, `src/ui/pages.tsx`                                     | Provider + shell (loading, onboarding, device chooser, wheel); the page registry (data table)                                                                                                                                                                                                                                                                                               |
| `src/ui/FamilyProvider.tsx`, `TodayContext.tsx`, `useRun.ts`, `flows.ts` | State layer (`useFamily`), injectable "today", running an action with in-place errors, flows                                                                                                                                                                                                                                                                                                |
| `src/ui/Onboarding.tsx`, `src/ui/kit.tsx`, `src/ui/parts.tsx`            | First-run screens; form/UI kit (Button, Field, Chip, ConfirmPanel …); page box and headings                                                                                                                                                                                                                                                                                                 |
| `src/ui/pages/`                                                          | Pages: `MyDataPage` (lock), `PersonsPage`, `HouseholdsPage` (+`RuleEditor`), `RelationsPage`, `WhereaboutsPage` (+`WhereLine`), `ShoppingListPage`/`GoShoppingPage`/`ShoppingArchivePage` (+`ShoppingFrame`), `TasksPages` (+`TaskCard`, `TaskForm`), `MealPlanPage`, `MealSignupPage`, `WhoEatsPage` (+`MealParts`); `HouseholdFrame` is the household choice shared by shopping and meals |
| `src/ui/householdChoice.ts`                                              | Which household's list the shopping pages show (in memory for the session, default = where the person is today)                                                                                                                                                                                                                                                                             |
| `src/logic/actions/`                                                     | Pure actions: group, persons, households, relations, memberships, exceptions, devices, **shopping, tasks, meals**; `Result`                                                                                                                                                                                                                                                                 |
| `src/logic/integrity.ts`                                                 | `checkIntegrity(data)`: every reference and invariant, German texts                                                                                                                                                                                                                                                                                                                         |
| `src/logic/sync/`                                                        | **Sync bridge** (pure): `collections.ts` (`COLLECTIONS` table, typed against `model.ts`), `diff.ts` (`diffToChanges`, `canonicalData`), `replica.ts` (`applyOperations`, `initialLog`, `dataFromReplica`, `signLocalChanges`); tests in `tests/logic/sync/`                                                                                                                                 |
| `src/logic/views/`                                                       | View models: persons, households, relations, whereabouts, **shopping, tasks, meals, task form (choices + form → action input)**, `describeRule`, access flags, rule form                                                                                                                                                                                                                    |
| `src/logic/labels.ts`, `format.ts`, `me.ts`                              | German labels (relation kinds as data), date formatting, the device identity parser                                                                                                                                                                                                                                                                                                         |
| `src/io/me.ts`, `ids.ts`, `today.ts`                                     | `me` in the vault; the only places for randomness and the clock                                                                                                                                                                                                                                                                                                                             |
| `src/nav/tree.ts`                                                        | The navigation tree as data (6 areas × 3 pages, German names, `PAGES` table, wheel texts)                                                                                                                                                                                                                                                                                                   |
| `tests/nav/tree.test.ts`, `tests/ui/app.test.tsx`                        | Tree is complete (18 unique pages, names ≤ 10 letters); the app renders with the areas                                                                                                                                                                                                                                                                                                      |
| `src/logic/time.ts`                                                      | Days and naive moments, ISO weekdays, ranges                                                                                                                                                                                                                                                                                                                                                |
| `src/logic/model.ts`                                                     | The data model (types only)                                                                                                                                                                                                                                                                                                                                                                 |
| `src/logic/presence.ts`                                                  | `whereabouts` (exception > rule > primary), `presentIn`, rule matchers                                                                                                                                                                                                                                                                                                                      |
| `src/logic/relations.ts`                                                 | Graph of base edges, derived relations by rule table, `guardiansOf`                                                                                                                                                                                                                                                                                                                         |
| `src/logic/tasks.ts`                                                     | State machine, review rules, visibility, overdue/escalation, recurrence, rotation                                                                                                                                                                                                                                                                                                           |
| `src/logic/shopping.ts`                                                  | Check/undo, archive, suggestions, "Ich gehe einkaufen" claims, grouping                                                                                                                                                                                                                                                                                                                     |
| `src/logic/meals.ts`                                                     | Deadline, suggestions from presence, late signup/cancel, headcount                                                                                                                                                                                                                                                                                                                          |
| `src/logic/permissions.ts`                                               | Who may do what, who is told about which event                                                                                                                                                                                                                                                                                                                                              |
| `src/logic/reminders.ts`                                                 | Which devices ring and when (`ringPlan`), what to register at the Treffpunkt                                                                                                                                                                                                                                                                                                                |
| `scripts/datenmodell.ts`                                                 | Generates `docs/data-model.html` from the source                                                                                                                                                                                                                                                                                                                                            |
| `tests/logic/`                                                           | Unit tests of the logic layer; `fixtures.ts` shared builders                                                                                                                                                                                                                                                                                                                                |
| `tests/build/datenmodell.test.ts`                                        | Guard: the data-model file is up to date                                                                                                                                                                                                                                                                                                                                                    |
| `tests/build/storage-names.test.ts`                                      | Guard: every store name starts with `fp-`; the vault slot is `fp-data`                                                                                                                                                                                                                                                                                                                      |
| `tests/io/`, `tests/logic/location.test.ts`, `tests/logic/data.test.ts`  | Store (corrupt slot never overwritten, closed vault), location, parser                                                                                                                                                                                                                                                                                                                      |
| `vite.config.ts`, `tsconfig.json`, `.prettierrc.json`                    | Build, types, format                                                                                                                                                                                                                                                                                                                                                                        |
| `.gitattributes`, `.gitignore`                                           | LF line endings; ignore rules                                                                                                                                                                                                                                                                                                                                                               |
| `LICENSE`, `LICENSE_COMMERCIAL.md`, `CONTRIBUTING.md`                    | AGPLv3 + commercial                                                                                                                                                                                                                                                                                                                                                                         |

---

## Data Model

Authoritative reference: [`docs/data-model.html`](docs/data-model.html). Regenerate with
`npm run docs:model` whenever `src/logic/model.ts` or a logic signature changes.

## Tests

```bash
npm install
npm run typecheck
npm test
npm run format:check
```

## Manual tests

`manual_tests/` (German): `01_schutz.md` (vault, lock, via Ich › Meine Daten, MT-01 to MT-09),
`02_navigation.md` (wheel, back gesture, last page, MT-10 to MT-18), `03_familie.md` (first start,
persons, relations, households with Wechselmodell, Wer ist wo, MT-19 to MT-30), `04_einkauf.md` (MT-31 to MT-38), `05_aufgaben.md` (MT-39 to MT-47), `06_essen.md` (MT-48 to MT-55). The wheel's gestures,
the vault and the forms in a real browser can only be checked on a device and are **not yet done**.

## Known Limitations

- **Family, shopping, task and meal pages built, rest not** (plan § 9): Heute, Essen › Wünsche and the
  "Ich" pages Mitteilungen/Geräte are placeholders; **no sync, no push** (nothing reaches another
  device yet).
- **Sync bridge built, nothing syncs yet:** the app still keeps `FamilyData` as one blob; the log (`fp-log`),
  migration, merge and devices come in steps 2 to 5 of `docs/sync-plan.md`. Known limits of the bridge: lists
  come back sorted by id (the UI must sort by what it shows, not by array order); nested fields conflict as a
  whole (two devices editing `managedBy` or a rule: one wins); enum values and the inner shape of JSON fields
  are not checked when reading (only the kind: string/number/boolean/list/object); ids that the app accepts
  (`isId`) but the log refuses (control characters, non-NFC, > 200 characters) fail with a code; the removed
  data of a hidden record stays in the log.
- **Tasks:** only the types "Einmalig" and "Zeitfenster" can be created; recurring and rotating tasks
  are refused (nothing generates the single tasks yet). No reminders in the form (`Task.reminders` stays
  empty), no edit of a task after creating it, no escalation message (an overdue task is only marked
  red). A finished task stays until its creator deletes it. Task text is not searchable or filterable.
- **Meals:** no wish dishes (the model has none); the deadline is always 24 h before the start (the
  field `deadlineMinutesBefore` exists but the form does not offer it); no headcount message to the cook
  at the end and the cook is not told of late requests (push later) — they see them on "Wer isst mit".
  A meal cannot move to another day or household (delete and plan again). Guests per signup are a
  number only, max 20.
- **Shopping:** the archive grows without bound and has no "delete" yet; the checked/claimed state of
  an item is last-writer on one device (merge of two devices comes with sync). The household choice is
  not remembered across restarts. Quantities are free text; no price or unit logic.
- **One device = one person.** Testing as a child needs a second browser profile/device that is that
  child; a way to join an existing family by invitation does not exist yet ("kommt später").
- **Notifications:** when a child enters an exception the guardians are not told yet (push later).
- **`createdAt` of an exception** is "highest + 1" (`nextCreatedAt`): fine on one device; for sync it
  will be replaced by a timestamp plus device tie-break.
- A person who is still referenced by tasks, meals or shopping items (or has entered live exceptions
  for others) cannot be deleted; there is no "reassign" flow yet.
- The app lock buttons come from the `local-vault` package and are smaller than 44 px (fix needs a
  new package version).
- **The `rad-navi` and `local-vault` dependencies are built on install** (`prepare` runs `tsc`); npm
  may warn about install scripts. A change in a package reaches this app only by a new tag.
- **Browser-only:** IndexedDB persistence of the device key across reloads, a CryptoKey in IndexedDB
  on iOS Safari/PWA (Safari wipes storage after 7 days without use unless the PWA is on the home
  screen), the real PBKDF2 time on a phone, the 5-minute lock in the background.
- **Time-scheduled reminders need a Treffpunkt extension** (request not merged); until then only
  event pushes and `.ics` export are possible. After a Treffpunkt restart waiting reminders are lost
  until a device registers them again.
- **iPhone push works only for the PWA on the home screen.**
- **Wechselmodell:** weekday plan and n-week cycle only; patterns like 2-2-3 are not modelled.
- **Overlapping presence exceptions:** the later one wins (no conflict report).
- Time zones are not modelled: all moments are naive local time.

_Last updated: 2026-11-22 (tests: 680 in 53 files)_
