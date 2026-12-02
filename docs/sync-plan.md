# Family-Patch – Plan für Abgleich, Geräte und Push (Version 1)

Stand 2026-11-22. Ergänzt `docs/plan.md` § 7 und § 9 (Schritte 2 und 5). Grundlage ist das öffentliche Paket
`device-sync` (`public/device-sync/`, alle Schichten gebaut, **noch ohne menschliche Sicherheitsprüfung**).
Alles hier ist ein Vorschlag, bis Tobias „ja“ sagt; offene Entscheidungen stehen in § 9.

## 1. Zuschnitt von Version 1

**Drin:**

- Mehrere Geräte einer Familie gleichen ihre Daten ab (Personen, Haushalte, Beziehungen, Zugehörigkeiten,
  Ausnahmen, Aufgaben, Einkauf, Essen).
- Gruppeneinladung: ein neues Gerät wird per Einladung (Text/QR) aufgenommen; Gerät entfernen.
- Seite „Ich › Geräte“ (Liste, Einladen, Entfernen, Abgleich-Status) und „Ich › Mitteilungen“
  (Konflikthinweise, „schon übernommen“, Rücknahmen).
- Ereignis-Push (inhaltsfrei) über den Treffpunkt nach `RECIPIENT_RULES`; `.ics`-Export für Erinnerungen.
- Rechte aus `ALLOWED_ROLES` auch beim Eintreffen von Änderungen anderer Geräte durchsetzen.

**Nicht drin (später):** zeitgesteuerte Erinnerungen (Treffpunkt-Erweiterung fehlt), Direktübertragung per
QR-Fountain/Ton/WebRTC (`transfer`; die Einladung per Text/QR reicht), Gruppenschlüssel (nicht nötig, siehe § 4),
wiederkehrende/reihum-Aufgaben erzeugen (eigener Schritt, unabhängig vom Abgleich), Wunschgerichte.

## 2. Grundidee: das Änderungsprotokoll ist die Wahrheit

Heute ist `FamilyData` ein Ganzes im Vault-Slot `fp-data`, und jede Aktion liefert ein neues `FamilyData`.
Für den Abgleich ändern wir das **nicht** in den Aktionen, sondern darunter:

- **Records:** jede Sammlung von `FamilyData` (persons, households, relations, memberships, exceptions, devices,
  tasks, meals, signups, shopping items, …) ist eine Sammlung des Protokolls; jeder Eintrag ein Record mit
  seiner `id`; jedes Feld ein Feld (Last-Writer-Wins je Feld, Lamport-Uhr, Gerät als Tie-Break; so macht es
  `device-sync/log`).
- **Dünne Brücke (rein, ohne UI, ohne Uhr):**
  - `diffToChanges(vorher, nachher)` → welche Records/Felder sich geändert haben (set/delete),
  - `dataFromReplica(replica)` → `FamilyData` für die Anzeige (Zwischenspeicher, jederzeit neu ableitbar),
  - eine Zuordnungstabelle `COLLECTIONS` als Daten (Sammlung → Feldnamen → Typ), geprüft gegen `model.ts`.
- **Speicher:** das Protokoll (Replica) liegt im Vault (neuer Slot `fp-log`), `FamilyData` bleibt als
  abgeleiteter Zwischenspeicher. Die vorhandene Prüfung `checkIntegrity` läuft nach jedem Zusammenführen.
- **Migration:** beim ersten Start nach dem Update wird das vorhandene `FamilyData` einmal als Anfangsprotokoll
  des Gründergeräts geschrieben.
- **Dangling-Referenzen:** zwei Geräte können gleichzeitig „Person löschen“ und „Aufgabe für diese Person
  anlegen“. Nach dem Zusammenführen meldet `checkIntegrity` das. Entscheidung: **nicht ablehnen, sondern
  anzeigen und reparieren lassen** (Mitteilung an Erwachsene, Aufgabe als „Zuständige Person fehlt“ markiert),
  nie still löschen.
- **Häufige Schreibvorgänge** wie `Device.lastActiveAt` nur höchstens alle 10 Minuten ins Protokoll, damit es
  nicht von Kleinigkeiten wächst.

## 3. Konflikte (je Fachregel)

| Fall                                     | Regel                                                                                                                                                                                                                                 |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aufgabe übernehmen (zwei gleichzeitig)   | **Erster gewinnt:** gewinnt die Änderung mit der kleineren Lamport-Zeit, bei Gleichstand die kleinere Geräte-Kennung; die andere Person bekommt „schon übernommen“ (Mitteilung). Rein, getestet, auf allen Geräten gleiches Ergebnis. |
| Einkaufsposten                           | Jeder Posten ein Record; gleichzeitiges Abhaken zählt einmal; Rückgängig = späteres Feld.                                                                                                                                             |
| Ausnahme (Anwesenheit)                   | `createdAt` („höchste + 1“) wird durch Lamport-Zeit + Geräte-Tie-Break ersetzt; spätere gewinnt wie bisher.                                                                                                                           |
| Gleiche Felder gleichzeitig (sonst)      | LWW je Feld; das Protokoll liefert Konflikthinweise (reine Ableitung aus dem Protokoll, reihenfolgeunabhängig).                                                                                                                       |
| Beziehungen/Zugehörigkeiten gleichzeitig | Wie sonst; die Anwesenheits-Konflikte (`status: 'conflict'`) bleiben sichtbar, nie still aufgelöst.                                                                                                                                   |

## 4. Geräte, Vertrauen, Verschlüsselung

- **Gründer:** das Gerät, das „Familie anlegen“ ausführt, ist das erste Gerät (Treffen zu zweit entfällt).
- **Einladung:** ein Erwachsener erzeugt eine Einladung (Text, auch als QR); das neue Gerät antwortet, beide
  vergleichen den Prüfcode (`device-sync/trust`, Einladung mit HMAC-Beweis). Eine Einladung gilt für eine
  bestimmte Person (`personId`) und eine Rolle; Kinder ohne eigenes Gerät sind `managedBy` und brauchen keine.
- **Wer darf einladen/bürgen:** Strategie `vouchRoles` mit der Rolle Erwachsener (Kinder und Gäste dürfen
  nicht bürgen).
- **Entfernen** (Handy verloren): ein Erwachsener entfernt das Gerät. Das Gerät bleibt prüfbar (seine früheren
  Änderungen gelten), bekommt aber **keine neuen Umschläge mehr** (das ist die Wirkung: „Schlüssel
  tauschen“ entfällt, weil jede Nachricht einzeln an die vertrauten Geräte versiegelt wird). Wieder
  aufnehmen = neue Geräte-Kennung.
- **Kein Gruppenschlüssel nötig:** Familien sind klein (≤ 64 Geräte je Umschlag, tatsächlich < 15). Jede
  Änderungsgruppe wird als versiegelter Umschlag (`sealEnvelope`) an alle vertrauten Geräte gesendet.
- **Rechte beim Eintreffen:** die Prüfung `mayWrite` bekommt Sammlung, Record und Feld; sie sieht nur das
  **aus dem Protokoll abgeleitete** Rollen-Bild (Person des Geräts, Rolle) und die Tabelle `ALLOWED_ROLES`.
  Kind-Geräte dürfen nur: Aufgaben übernehmen/melden, Einkaufsposten, Essensanmeldungen, **eigene**
  Ausnahmen. Verletzt eine Änderung das, wird sie als „abgelehnt, Grund“ angezeigt, nicht still verworfen.
  Hinweis aus dem Paket: Hooks, die auf Zustand schauen, können auf zwei Geräten verschieden antworten; deshalb
  nur Rolle und Person des Geräts verwenden, beide stehen unveränderlich im Protokoll (Gerätelisten-Eintrag).
- **Ehrlich zur Grenze:** das Paket verhindert nicht, dass ein bösartiges Mitglied selbst Unfug schreibt; es
  verhindert, dass Unbefugte schreiben und dass Änderungen verfälscht werden. In einer Familie reicht das; die
  Ausnahme- und Rücknahme-Regeln (Sorgeberechtigte werden informiert) bleiben die Absicherung gegen Streit.

## 5. Transport über den Treffpunkt

- **Anbindung:** `RelayClient` (Schicht `relay`), Protokoll Version 1; ein Zugang je Gerät (Schlüssel und
  Zugangsdaten im IndexedDB-Schlüsselspeicher der Schicht `browser`).
- **App-Kennung:** der Treffpunkt braucht einen Eintrag für Family-Patch (`fam`, Herkunft, Zulassung). Das ist
  ein Auftrag an die Treffpunkt-Sitzung (§ 8).
- **Ablauf:** `post`-Schicht: Umschläge in den Briefkasten, Abholen im Takt (aktiv: ≈ 30 s im Vordergrund, sonst
  nur bei Push oder Öffnen), Quittungen, Einmal-Austausch pro Tag mit dem Stand. **Ein Lauscher pro Tab**
  (`createSingleListener`).
- **Status:** die Seite „Geräte“ zeigt je Gerät: zuletzt gesehen, offene Änderungen, „nicht abgeglichen seit …“.
- **Fehler werden gezeigt:** jeder Fehlercode der Schichten (abgelehnt, nicht prüfbar, Relay voll …) bekommt
  einen deutschen Text und erscheint in „Mitteilungen“, nichts wird still übergangen.

## 6. Push (Ereignisse)

- **Wer wird informiert:** `RECIPIENT_RULES` (bereits vorhanden) → Empfängergeräte.
- **Technik:** Gerät meldet sein Push-Abo beim Relay an (Schicht `push` baut die Klingel-Anfrage, `RelayClient.ring`
  sendet sie). Der Push ist **inhaltsfrei**; der Service Worker (Vorlage `buildServiceWorkerSource`) baut den
  Text lokal aus einer Tabelle („Neue Aufgabe“, „Es wird eingekauft“, „Ausnahme eingetragen“ …) und öffnet beim
  Tippen die App; danach holt die App die Umschläge ab.
- **Service Worker braucht eine eigene Datei** (`sw.js` neben `index.html`, gleiche Herkunft). Die App ist heute
  eine einzige HTML-Datei; die Freigabe muss `sw.js` mit hochladen (§ 9, Entscheidung 3).
- **iPhone:** Push nur für die PWA auf dem Home-Bildschirm (bekannt, steht in den Known Limitations).
- **`.ics`-Export** (Kalender erinnert) als Rückfall, rein und testbar.

## 7. Schritte (je mit Tests, kleine Abschnitte)

1. **Brücke und Zuordnung:** `COLLECTIONS`-Tabelle, `diffToChanges`, `dataFromReplica`, Test: Round-trip über alle
   bestehenden Fixtures; jede Aktion erzeugt genau die erwarteten Änderungen; Zuordnung gegen `model.ts` geprüft.
   **Erledigt 2026-11-22** (`src/logic/sync/`, `tests/logic/sync/`). Abweichungen und Entscheidungen:
   - Verschachtelte Werte (`managedBy`, `displayLabels`, `rule`, `assignment`, `review`, `window`, `recurrence`,
     `rotation`, `rejection`, `reminders`) sind je **ein** Feld mit JSON; ein entferntes optionales Feld wird als `null` geschrieben.
   - Die Listen in `FamilyData` kommen aus dem Protokoll **nach Kennung sortiert** zurück (ein Protokoll kennt keine
     Reihenfolge); Anzeigen müssen selbst sortieren (Schritt 2 prüfen). Tests vergleichen mit `canonicalData`.
   - Löschen = **Ausblenden** (`softDelete`, rückgängig, Kennung wiederverwendbar, von allen Empfängern angenommen);
     endgültiges Löschen ist als Option `removal: 'final'` da, setzt aber voraus, dass die Empfänger es zulassen
     (`allowFinalDelete`). **Entschieden 2026-11-22: beides, zweistufig** (siehe § 9, Punkt 4).
   - Anmeldungen (`Signup`) haben keine eigene Kennung: Record-Kennung = Längenpräfix + `mealId` + `personId`.
     Die Gruppe ist ein Record mit fester Kennung `group` (ihre `id` ist ein gewöhnliches Feld).
   - Signieren ist ein eigener Schritt (`signLocalChanges`); das Paket schreibt lokal ohne Signatur.
   - Beim Einbau gefunden und mit Test gesichert: die leere Gruppe wird als „noch nicht vorhanden“ behandelt, sonst
     fehlte nach `createGroup` das Feld `id` im Record.
   - `docs/data-model.html` bleibt unverändert (aus `model.ts` erzeugt; das Modell hat sich nicht geändert).
2. **Lokales Protokoll statt Blob:** Vault-Slot `fp-log`, Migration, alle bisherigen 607 Tests unverändert grün,
   Seiten unverändert. Hier **noch kein** Netz.
3. **Simulation mehrerer Geräte (ohne Netz):** drei Geräte, zufällige Abläufe, Zusammenführen in beliebiger
   Reihenfolge ⇒ alle Geräte zeigen dasselbe `FamilyData` und `checkIntegrity` bleibt leer oder meldet nur die
   dokumentierten Fälle; „Erster gewinnt“ auf allen gleich; Rechte-Prüfung mit feindlichen Änderungen.
4. **Geräte und Einladung:** Seite „Geräte“, Einladen/Beitreten/Entfernen (Text und QR), Prüfcode-Abgleich.
5. **Abgleich über das Relay:** Zugang, Umschläge, Abholen, Status; zuerst gegen den Referenzserver des
   Pakets, dann gegen den Treffpunkt-Testbereich.
6. **Mitteilungen:** Konflikt-, Ablehnungs- und Fehlerhinweise; Rücknahme von Kind-Ausnahmen.
7. **Push und `.ics`:** Abo, Klingeln, Service Worker, Texttabelle, Export.
8. **Gerätetests und Freigabe:** `manual_tests/07_geraete.md` (zwei Geräte, Kind-Gerät, verlorenes Gerät,
   iPhone-PWA, Neustart des Treffpunkts), Hosting bei bunny, Upload über Freigabe.
9. **Später:** Zeit-Push, sobald der Treffpunkt ihn kann; Übergabe der Erinnerungen in den Pool.

Jeder Schritt endet mit: Tests grün (ganze Suite gelesen), `docs/data-model.html` aktualisiert, `CLAUDE.md`
und `manual_tests/` nachgezogen, Commit und Push.

## 8. Aufträge an andere

- **Treffpunkt-Sitzung:** App-Kennung `fam` (Herkunft der gehosteten App, Zulassung), später das Zeit-Klingeln.
  Der Konformanzlauf des Pakets gegen den Server steht ohnehin an.
- **device-sync:** nur Fehler, die beim Einbau auffallen, werden dort behoben (mit Regressionstest); nichts
  Familienspezifisches kommt in das öffentliche Paket.

## 9. Entscheidungen

Entschieden von Tobias am 2026-11-22:

1. **Einbindung von `device-sync`:** per **Commit-Kennung** festpinnen (`github:tobiasheinrichfaska/device-sync#<sha>`),
   kein Tag; der Hinweis „nicht sicherheitsgeprüft“ im Paket bleibt.
2. **Einladen und Entfernen:** **alle Erwachsenen** dürfen einladen, bürgen und Geräte entfernen.
3. **Reihenfolge:** zuerst die Schritte 1–3 (Brücke, lokales Protokoll, Simulation) ohne Netz, dann Relay und Push.
4. **Löschen ist zweistufig:** Stufe 1 **Ausblenden** (rückgängig, Daten bleiben im Protokoll), Stufe 2 **Endgültig
   löschen** (nicht rückgängig, Inhalt wird aus dem Protokoll geschwärzt). Endgültiges Löschen muss für **jede**
   Art von Datensatz möglich sein, nicht nur für Personen; alle Geräte müssen es annehmen (`allowFinalDelete`).
   Die Oberfläche bietet es als zweiten, bewusst bestätigten Schritt an (zuerst ausblenden, dann endgültig löschen).
5. **GitHub:** seit 2026-12-02 öffentliches Repo (Stand: „nicht geprüft“, nicht für echte Familiendaten).

Noch offen:

3. **Service Worker:** `sw.js` als zweite Datei neben `index.html` hochladen (nötig für Push); die Freigabe muss
   dafür eine Datei mehr kennen. Wird vor Schritt 7 entschieden.
4. **Menschliche Sicherheitsprüfung:** Family-Patch speichert Familiendaten von Kindern; vor dem Einsatz mit
   echten Daten sollte die Prüfung des Pakets durch einen Menschen (Prüfleitfaden liegt vor) entschieden werden.

## 10. Bekannte Grenzen von Version 1 (schon jetzt festgehalten)

- Nach einem Neustart des Treffpunkts sind wartende Nachrichten weg (gewollt); der nächste Abgleich holt alles
  über den Stand nach.
- Ein Gerät, das lange offline war, bekommt beim Zurückkommen viele Änderungen in Teilen (Teilsitzungen).
- Kein Gruppenschlüssel: wer ein Gerät entfernt, schützt nur die Zukunft; was das Gerät schon hatte, hat es.
- Das Paket ist nicht von einem Menschen sicherheitsgeprüft (siehe README des Pakets).
