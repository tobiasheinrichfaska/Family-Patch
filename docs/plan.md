# Family-Patch – Plan

Stand 2026-11-21, aus dem Planungs-Chat mit Tobias. Alles hier ist entschieden, außer unter „Offen“.

## 1. Ziel

Eine Gruppe (Familie) mit Mitgliedern, die auch Patchwork-Familien abbildet: Beziehungen, mehrere
Haushalte, wer wann in welchem Haushalt ist. Darauf: Aufgaben, Einkaufsliste je Haushalt, Anmeldung
zum Essen. Zuerst für die eigene Familie des Autors, später ggf. für andere.

## 2. Grundentscheidungen

| Entscheidung      | Wert                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Form              | PWA, eine HTML-Datei (React/Vite, vite-plugin-singlefile, strenge CSP), Hosting bei bunny |
| Daten             | dezentral, nur auf den Geräten; Gruppeneinladung per Einladungsablauf                     |
| Abgleich und Push | über den Treffpunkt (Repo `Treffpunkt`): Ende-zu-Ende verschlüsselt, nur RAM              |
| Geräte            | jedes Familienmitglied kann eine App haben, auch Zweitgeräte (Gerät = Person + Push-Abo)  |
| Navigation        | **die Rad-Navigation** („Reibräder“) (Paket `rad-navi`, 2026-11-21), siehe § 8            |
| Sprache           | Oberfläche Deutsch, Code/Kommentare/Commits Englisch                                      |

## 3. Datenmodell

Maßgeblich ist `docs/data-model.html` (erzeugt aus dem Quelltext). Kurzfassung:

- **Beziehungen** speichern nur Grundkanten: `parent_of` (mit `custodial` = sorgeberechtigt) und
  `partner`, je mit Gültigkeit von/bis. Geschwister, Halb-/Stiefgeschwister, Stiefeltern, Großeltern
  werden über eine Regeltabelle (`DERIVATION_RULES`) abgeleitet.
- **Haushalte und Anwesenheit:** Zugehörigkeit (`primary`/`regular`/`occasional`) mit Regel:
  Wochentag-Plan, n-Wochen-Zyklus mit Ankerdatum (der Wochentag des Ankers ist der Übergabetag),
  Ferienzeiträume. **Ausnahme** („Anmeldung“) schlägt jede Regel.
- **`whereabouts(person, tag)`** (Kern): Ausnahme → Regel (Ferien vor Zyklus vor Wochentag) →
  Hauptwohnsitz. Gleich spezifische, widersprüchliche Regeln werden als **Konflikt gemeldet**, nie
  still aufgelöst. Überlappende Ausnahmen: die spätere gewinnt. Abweichungen vom Plan werden
  ausgewiesen.
- **Kinder tragen ihre Ausnahmen selbst ein.** Sie gelten sofort und sind markiert; die
  Sorgeberechtigten bekommen einen Push und können zurücknehmen.
- **Rechte:** Erwachsene ändern Beziehungen, Haushalte, Zugehörigkeiten; Kinder dürfen Aufgaben
  übernehmen/melden, die Liste bedienen, sich zum Essen anmelden, eigene Ausnahmen eintragen; Gäste
  sehen nur ihre eigenen Aufgaben. Tabelle `ALLOWED_ROLES`.

## 4. Aufgaben

- Typen sind Daten (`TASK_TYPE_DEFAULTS`): einmalig, wiederkehrend, Zeitfenster, reihum.
- Zuständigkeit: zugewiesen / offen (**Erster gewinnt**) / Gruppe.
- Status (Tabelle `TRANSITIONS`): offen → übernommen → gemeldet → geprüft; abgelehnt (mit
  Begründung) → zurück auf übernommen. Ohne Prüfmodus ist „gemeldet“ sofort „geprüft“.
- Prüfung: keine / Auftraggeber / bestimmte Person / irgendein Erwachsener; **die prüfende Person ist
  nie die erledigende.**
- Reihum überspringt laut `whereabouts` Abwesende.
- Überfällige Pflichtaufgaben **eskalieren automatisch** an den Auftraggeber.
- Keine Punkte/Belohnung (bewusst weggelassen).

## 5. Einkauf

- Genau eine Liste je Haushalt; Posten mit Kategorie oder Laden (`ShoppingGroup`, `kind`).
- Jeder Posten ist ein eigener Datensatz (zusammenführbar). Doppeltes Abhaken zählt einmal.
- Abgehakt bleibt 24 h sichtbar (Rückgängig), dann Archiv; Schnellauswahl aus dem Archiv.
- „Ich gehe einkaufen“: Posten nach Laden/Kategorie oder einzeln übernehmen; die anderen sehen „wird
  besorgt“. Push nur dabei und bei Aufträgen, nicht beim normalen Hinzufügen.

## 6. Essen

- Mahlzeit (Haushalt, Tag, Slot, Gericht, Koch). Planung beliebig: Koch je Tag oder Wochenplanung,
  jeder darf anlegen.
- Anmeldung ja/nein/vielleicht + Gäste; **Vorbelegung** aus `whereabouts`.
- Anmeldeschluss **24 h vorher** (je Essen änderbar). Danach: Teilnahme **beantragen** (der Koch
  entscheidet) oder **absagen** (Info an den Koch) geht weiter.
- Zum Schluss Meldung mit der Endzahl an den Koch. Keine Verknüpfung Gericht → Einkauf (vorerst).

## 7. Sync und Erinnerungen

- **Sync:** Änderungsprotokoll je Gerät (Paket `device-sync`); Aufgaben-Übernahme: Erster gewinnt;
  Liste: zusammenführen.
- **Ereignis-Push:** ein Gerät klingelt andere an (inhaltsfrei), Regeltabelle `RECIPIENT_RULES`.
- **Erinnerungen** liegen im verschlüsselten Gruppen-Datenpool. Jedes Gerät, das Kontakt zum
  Treffpunkt hat, meldet die in den nächsten ~23 h fälligen an (idempotent über eine Kennung);
  mindestens ein Gerät der Gruppe hat innerhalb von 24 h Kontakt. Der Push ist inhaltsfrei, den
  Text baut der Service Worker lokal. Das Gerät signiert mit seinem eigenen VAPID-Schlüssel
  (Token ≤ 24 h), der Treffpunkt braucht keinen eigenen.
- **Welche Geräte erinnern** (Einstellung je Nutzer, `ringPlan`): alle / nur dieses / zuletzt
  benutztes / gestaffelt (erst eines, dann die übrigen, bis eines quittiert).
- Der Treffpunkt kann das noch nicht: eine Anfrage „zeitgesteuert klingeln“ ist beim Treffpunkt
  gestellt (noch nicht entschieden).
- Version 1 darf mit Ereignis-Push und `.ics`-Export (Kalender erinnert) starten.

## 8. Navigation: die Rad-Navigation

Entscheidung 2026-11-21: Family-Patch nutzt die **Reibräder** (Paket `rad-navi`; zwei
gekoppelte Räder: unten Bereiche, oben Seiten; Wischen zur Nachbarseite; Rückgeste führt eine Ebene
zurück; merkt sich die zuletzt geöffnete Seite).

Das Rad wird von einem **Baum als Daten** angetrieben. Vorschlag für Family-Patch (Bereiche =
Situationen, je drei Seiten, die meistgenutzte in der Mitte):

| Bereich  | Seiten                                      |
| -------- | ------------------------------------------- |
| Heute    | Wer ist wo · Heute (Mitte) · Wer isst mit   |
| Aufgaben | Meine · Alle (Mitte) · Zu prüfen            |
| Einkauf  | Liste (Mitte) · Ich gehe einkaufen · Archiv |
| Essen    | Anmelden (Mitte) · Planung · Wünsche        |
| Familie  | Personen · Haushalte · Beziehungen          |
| Ich      | Meine Daten · Mitteilungen · Geräte         |

Startbereich nach Uhrzeit (`startBereich`): z. B. morgens „Heute“, abends „Essen“.
**Wie das Rad hierher kommt, ist offen** (siehe unten): Code kopieren oder zu einem gemeinsamen
Paket herauslösen.

## 9. Schritte

1. ✅ Logikschicht (Zeit, Modell, Anwesenheit, Beziehungen, Aufgaben, Einkauf, Essen, Rechte,
   Erinnerungen) mit Tests; `docs/data-model.html` erzeugt.
2. Sync-Schicht: Änderungsprotokoll, Gruppeneinladung, Verschlüsselung über das öffentliche Paket `device-sync` — **Plan: `docs/sync-plan.md`** (Vorschlag, Entscheidungen offen).
3. ✅ Rad-Navigation einbauen (Baum aus § 8): Paket `rad-navi` (v0.1.0), Seiten noch Platzhalter; die Rad-Navigation merkt sich die letzte Seite (4 h).
   3a. ✅ Verschlüsselter lokaler Speicher: Paket `local-vault` (v0.1.0), `FamilyData` im Slot `fp-data`; `LockSettings` noch nicht eingebunden.
4. Seiten: ✅ Familie (Personen/Haushalte/Beziehungen), Heute › Wer ist wo (Anwesenheit), Erst-Einrichtung, ✅ Einkauf (Liste, Ich gehe einkaufen, Archiv) und ✅ Aufgaben (Meine, Alle, Zu prüfen; Arten „Einmalig“ und „Zeitfenster“), ✅ Essen (Planung, Anmelden) und Heute › Wer isst mit; offen: Heute, Essen › Wünsche (das Datenmodell kennt noch keine Wunschgerichte), Mitteilungen, Geräte sowie wiederkehrende und reihum wechselnde Aufgaben (es fehlt das Erzeugen der Einzelaufgaben).
5. Push: Ereignis-Push über den Treffpunkt; `.ics`-Export.
6. Zeit-Push, sobald der Treffpunkt ihn kann.
7. Hosting bei bunny, Freigabe, Gerätetests (iPhone: nur als Home-Bildschirm-PWA).

## 10. Offen

- ~~Rad-Navigation: kopieren oder Paket?~~ Entschieden 2026-11-21: gemeinsames öffentliches Paket `rad-navi`, per Git-Tag eingebunden.
- ~~Sync und Verschlüsselung~~ Entschieden 2026-11-21: gemeinsames Paket `device-sync`; Zuschnitt und Schritte in `docs/sync-plan.md` § 9 offen.
- Treffpunkt: Pull Request „zeitgesteuert klingeln“ und die Antwort der Cloud-Sitzung.
- Komplexere Wechselmodell-Muster (z. B. 2-2-3) bei Bedarf.
- Ob der Treffpunkt eine eigene App-Kennung (`fam`) bekommt (`konfiguration/apps.json`).
