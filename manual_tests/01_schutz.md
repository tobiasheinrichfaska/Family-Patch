# 01 — Verschlüsselter Speicher und App-Sperre

Prüft, was nur ein Mensch am Bildschirm bestätigen kann: dass die Daten das Gerät nur verschlüsselt
berühren und die Sperre im echten Browser funktioniert. Die Verschlüsselung selbst ist automatisch
getestet (im Paket `local-vault`: `tests/logic/vault.test.ts`, `tests/io/vault.test.ts`; hier: `tests/io/store.test.ts`).

**Hinweis:** Die Einstellungen der Sperre stehen im Rad unter **Ich › Meine Daten**, Karte
„App-Sperre“ (unterhalb der Karte „Schutz auf diesem Gerät“). „Seite ‚App-Sperre‘ sichtbar“ heißt
in den Fällen unten immer: Rad › Bereich „Ich“ › Seite „Meine Daten“ geöffnet.

Alle Fälle nur mit erfundenen Daten.

## MT-01: Erster Start ohne Sperre

**Voraussetzungen:** Frischer Browser oder privates Fenster, App noch nie geöffnet.

1. App öffnen.
2. Kurz auf den Bildschirm schauen.

**Erwartet:** Die Rad-Navigation erscheint ohne Passwortabfrage. Möglicherweise blitzt für einen
Moment „Öffne die Daten …“ auf — das ist normal. Es erscheint keine Fehlermeldung.

3. Seite neu laden.

**Erwartet:** Wieder direkt die App, ohne Abfrage.

## MT-02: Sperre einschalten

**Voraussetzungen:** App geöffnet, Ich › Meine Daten geöffnet, Karte „App-Sperre“ sichtbar, Sperre
ist aus (Text „Die Sperre ist aus …“).

1. Bei „Passwort“ `Test-Passwort-1` eingeben.
2. Bei „Passwort wiederholen“ dasselbe eingeben.
3. „Sperre einschalten“ drücken.

**Erwartet:** Kurz „Einen Moment …“ (die Passwort-Ableitung braucht auf einem Handy etwa eine
Sekunde), dann „Die Sperre ist eingeschaltet.“ Der Text darüber wechselt auf „Die Sperre ist an …“,
und es erscheinen „Sperre ausschalten“ und „Jetzt sperren“.

4. Probe: Passwort `abc` und `abc` eingeben, „Sperre einschalten“ drücken (bei ausgeschalteter
   Sperre, siehe MT-07).

**Erwartet:** Rote Meldung „Mindestens 6 Zeichen …“; nichts wird verändert.

5. Probe: Passwort `Test-Passwort-1`, Wiederholung `Test-Passwort-2`.

**Erwartet:** Rote Meldung „Die beiden Eingaben sind verschieden.“

## MT-03: Neu laden fragt nach dem Passwort

**Voraussetzungen:** Sperre ist an (MT-02).

1. Seite neu laden.

**Erwartet:** Es erscheint nur der Titel „Family-Patch“ und die Karte „Gesperrt“ mit dem Feld
„Passwort“. Von der App ist nichts zu sehen, auch nicht kurz.

2. `Test-Passwort-1` eingeben, „Entsperren“ drücken.

**Erwartet:** Der Knopf zeigt kurz „Öffne …“, dann erscheint die App mit denselben Daten wie vorher.

## MT-04: Falsches Passwort wird abgelehnt

**Voraussetzungen:** Karte „Gesperrt“ ist zu sehen.

1. `falsch-123` eingeben, „Entsperren“ drücken.

**Erwartet:** Rote Meldung „Falsches Passwort.“ Das Eingabefeld ist wieder leer. Die App bleibt
gesperrt. Ein zweiter Versuch mit dem richtigen Passwort funktioniert.

## MT-05: „Jetzt sperren“ und Sperre nach 5 Minuten im Hintergrund

**Voraussetzungen:** Sperre ist an, App entsperrt, Ich › Meine Daten geöffnet.

1. „Jetzt sperren“ drücken.

**Erwartet:** Die Seite lädt neu und zeigt die Karte „Gesperrt“.

2. Entsperren. App in den Hintergrund legen (anderen Tab oder andere App öffnen), nach weniger als
   5 Minuten zurückkehren.

**Erwartet:** Die App ist noch offen, keine Abfrage.

3. Erneut in den Hintergrund legen und mindestens 5 Minuten warten, dann zurückkehren.

**Erwartet:** Die Seite lädt neu und zeigt „Gesperrt“. Nicht offensichtlich: Das Sperren geschieht
erst beim Zurückkehren, nicht schon während des Wartens; manche Browser frieren Hintergrund-Tabs ein,
das Ergebnis beim Zurückkehren ist dasselbe.

## MT-06: Passwort ändern

**Voraussetzungen:** Sperre ist an, App entsperrt, Ich › Meine Daten geöffnet (Karte „App-Sperre“).

1. Bei „Bisheriges Passwort“ ein falsches Passwort, bei „Neues Passwort“ und „Passwort wiederholen“
   `Neues-Passwort-2` eingeben, „Passwort ändern“ drücken.

**Erwartet:** Rote Meldung „Das bisherige Passwort stimmt nicht.“ Das alte Passwort gilt weiter.

2. Jetzt das richtige bisherige Passwort eingeben, „Passwort ändern“ drücken.

**Erwartet:** „Das Passwort wurde geändert.“ Die Felder sind leer.

3. Seite neu laden, mit dem alten Passwort versuchen.

**Erwartet:** „Falsches Passwort.“ Mit `Neues-Passwort-2` öffnet die App, die Daten sind unverändert da
(sie werden beim Ändern nicht neu verschlüsselt).

## MT-07: Sperre ausschalten

**Voraussetzungen:** Sperre ist an, App entsperrt, Ich › Meine Daten geöffnet.

1. Bei „Bisheriges Passwort“ das Passwort eingeben, „Sperre ausschalten“ drücken.

**Erwartet:** „Die Sperre ist ausgeschaltet.“ Der Text wechselt auf „Die Sperre ist aus …“, „Jetzt
sperren“ verschwindet.

2. Seite neu laden.

**Erwartet:** Die App öffnet ohne Passwortabfrage, Daten sind noch da.

## MT-08: Passwort vergessen — „Neu beginnen“

**Voraussetzungen:** Sperre ist an, Seite neu geladen, Karte „Gesperrt“ sichtbar; es gibt Testdaten.

1. Lesen, was unter dem Passwortfeld steht („Passwort vergessen: …“).
2. „Neu beginnen“ drücken.

**Erwartet:** Ein Bestätigungsdialog „Alle Daten dieses Geräts verwerfen und das Gerät neu
einrichten?“. Bei „Abbrechen“ passiert nichts, die Karte „Gesperrt“ bleibt.

3. „Neu beginnen“ erneut drücken und bestätigen.

**Erwartet:** Die Seite lädt neu und öffnet ohne Passwort. Die Testdaten sind unwiderruflich weg, die
App ist leer, die Sperre ist aus.

## MT-09: Daten lassen sich nicht öffnen (nur mit Entwicklerwerkzeugen)

**Voraussetzungen:** App einmal gestartet; Entwicklerwerkzeuge (Reiter „Anwendung“ / „Speicher“).

1. Im lokalen Speicher den Eintrag `fp-data` durch beliebigen Text ersetzen. Seite neu laden.

**Erwartet:** Karte „Daten nicht geöffnet“ mit roter Meldung („… lassen sich … nicht öffnen …
Nichts wurde überschrieben.“). Der Eintrag `fp-data` ist danach unverändert. Die App wird nicht
gezeigt. „Neu beginnen“ (mit Bestätigung) ist der einzige Weg weiter.
