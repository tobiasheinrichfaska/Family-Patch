# Critical User Paths — Family-Patch

**Purpose:** Core workflows that must not break. Audit validates these end-to-end.
Status 2026-11-21: the logic layer and the pages for family, presence, shopping and tasks exist; sync, push and meals do not.

## Logic layer (covered by unit tests)

- [x] **Where is a person on a day?** — exception > rule (holidays > cycle > weekdays) > primary; conflicts are reported
- [x] **Patchwork relations** — half, step and full siblings, step parents, grandparents derived from `parent_of` + `partner`
- [x] **Task lifecycle** — first claim wins; reviewer is never the doer; rejection returns the task with its reason
- [x] **Shopping list** — double check counts once; 24 h undo; claims by store/category or single item
- [x] **Meals** — 24 h deadline; late join is a request, late cancel informs the cook; headcount
- [x] **Reminders** — device choice (all / this / last used / staggered); register only ≤ 23 h ahead

## App (not built yet)

- [ ] **Join a group by invitation** — a second device sees the same data after sync
- [ ] **Wheel navigation** — every page reachable, system back goes one level back (shell built with rad-navi 2026-11-21; gestures only checkable on a device)
- [ ] **A child enters "bei Papa 3 Tage"** — shows at once, a guardian gets a push and can revoke
- [ ] **Shopping list syncs between two devices of a household**
- [x] **A task is reported done and checked** by the creator or chosen person — pages Aufgaben › Meine / Alle / Zu prüfen (`tests/ui/tasks-pages.test.tsx`); the two-person path is only covered by automatic tests until sync exists
- [x] **A shopping list per household** — add, check off with undo, stores/categories, "Ich gehe einkaufen", archive (`tests/ui/shopping-pages.test.tsx`); syncing between devices is still open
- [x] **Meal signup is prefilled from presence** — Essen › Anmelden shows the suggestion from "Wer ist wo"; after the deadline a yes is a request the cook decides (`tests/ui/meal-pages.test.tsx`); telling the cook needs the push and is open
- [ ] **A reminder rings** on the chosen device (event push; timed push after the Treffpunkt extension)
- [ ] **No console errors on load**

| Path                     | Impact                             | Audit Check                             |
| ------------------------ | ---------------------------------- | --------------------------------------- |
| Presence (`whereabouts`) | drives meals, rotation, visibility | `tests/logic/presence.test.ts` green    |
| Data model file          | docs lie otherwise                 | `tests/build/datenmodell.test.ts` green |
