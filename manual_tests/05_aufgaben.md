# 05 — Aufgaben: anlegen, übernehmen, melden, prüfen

Die Seiten „Aufgaben › Meine / Alle / Zu prüfen“ sind echte Seiten. **Voraussetzung für alle Fälle:**
MT-19 bis MT-27 sind erledigt (Familie „Testfamilie“ mit Mama, Papa, Kim und den Haushalten „Bei Mama“
und „Bei Papa“; du bist Mama). Nur erfundene Namen verwenden.

Die Regeln (erster gewinnt, wer prüfen darf, Ablehnung mit Begründung, was als überfällig gilt, wer
einen Gast sieht) sind automatisch getestet. Hier prüft ein Mensch, was nur am Bildschirm sichtbar ist.

**Was sich von Hand noch nicht prüfen lässt:** Ein Gerät gehört genau einer Person, und es gibt noch
keinen Abgleich zwischen Geräten. Deshalb kannst du allein nicht die Rolle des Kindes oder von Papa
einnehmen: „Aufgabe wird von jemand anderem geprüft“, „Ablehnen mit Begründung“ und „zwei Personen
greifen zugleich zu“ sind nur durch die automatischen Tests abgedeckt und werden hier erst mit dem
Abgleich testbar. Es gibt keine Erinnerungen und keine Benachrichtigungen; wiederkehrende und
reihum wechselnde Aufgaben gibt es noch nicht (die Auswahl „Art“ kennt nur „Einmalig“ und
„Zeitfenster“).

## MT-39: Aufgabe anlegen

**Voraussetzungen:** MT-19 bis MT-27.

1. Bereich „Aufgaben“, Seite „Alle“ öffnen. Es steht „Es gibt noch keine offene Aufgabe.“.
2. „Neue Aufgabe“ antippen.
3. „Titel“: `Altglas wegbringen`. „Frist (optional)“: ein Zeitpunkt morgen 18:00.
4. „Wer macht es?“ auf `Alle (wer zuerst kommt)` lassen. „Prüfung“ auf `Wird nicht geprüft` lassen.
5. „Aufgabe anlegen“ antippen.

**Erwartet:** Das Formular schließt, die Karte „Altglas wegbringen“ erscheint mit „Offen“, „Für alle“,
„Bis <morgen>, 18:00“, „Wird nicht geprüft · angelegt von Mama“ und den Schaltflächen „Übernehmen“ und
„Löschen“. Nicht offensichtlich: Die Datumsfelder zeigen je nach Gerät ein eigenes Auswahlfenster;
der Zeitpunkt muss mit Datum und Uhrzeit eingegeben werden.

## MT-40: Übernehmen, melden, erledigt

**Voraussetzungen:** MT-39.

1. Bei „Altglas wegbringen“ „Übernehmen“ antippen.
2. Zur Seite „Meine“ wechseln.
3. „Erledigt melden“ antippen.
4. Zur Seite „Alle“ wechseln.

**Erwartet:** Nach Schritt 1 steht die Karte auf „Übernommen“ (und „bei Mama“) mit „Zurückgeben“ und
„Erledigt melden“. Die Seite „Meine“ zeigt die Aufgabe. Nach Schritt 3 verschwindet sie von „Meine“.
Auf „Alle“ steht sie unter „Erledigt (1)“ mit „Erledigt“. Nicht offensichtlich: Weil die Aufgabe
nicht geprüft wird, ist sie mit „Erledigt melden“ sofort fertig.

## MT-41: Zurückgeben

**Voraussetzungen:** Eine neue Aufgabe `Küche kehren` (wie MT-39, ohne Frist).

1. „Übernehmen“ antippen, dann „Zurückgeben“.

**Erwartet:** Die Karte steht wieder auf „Offen“, „Für alle“ und „Übernehmen“ ist wieder da.

## MT-42: Zeitfenster und Pflicht

**Voraussetzungen:** Seite „Alle“ geöffnet.

1. „Neue Aufgabe“. „Titel“: `Hund füttern`. „Art“ auf `Zeitfenster` stellen.
2. Es gibt jetzt „Zeitfenster von“ und „Zeitfenster bis“ statt „Frist (optional)“, und „Pflicht“ ist
   angekreuzt.
3. „Zeitfenster von“ auf morgen 08:00 stellen, „Zeitfenster bis“ auf morgen **07:00**.
4. „Aufgabe anlegen“ antippen.
5. „Zeitfenster bis“ auf morgen 09:00 ändern, „Aufgabe anlegen“ antippen.

**Erwartet:** Nach Schritt 4 erscheint eine rote Meldung „Das Zeitfenster endet nicht nach seinem
Anfang.“; das Formular bleibt offen und der Titel ist noch eingetragen. Nach Schritt 5 erscheint die
Karte mit „Offen · Pflicht“ und „Am <morgen>, 08:00–09:00“.

## MT-43: Prüfung durch eine andere Person

**Voraussetzungen:** Seite „Alle“ geöffnet.

1. „Neue Aufgabe“. „Titel“: `Zimmer aufräumen`. „Prüfung“: `Papa prüft`. „Aufgabe anlegen“.
2. „Übernehmen“ antippen, dann „Erledigt melden“.
3. Zur Seite „Zu prüfen“ wechseln.

**Erwartet:** Nach Schritt 2 steht die Karte auf „Wartet auf Prüfung“, sie ist nicht erledigt. Dabei gibt
es **keine** Schaltflächen „Bestätigen“ oder „Ablehnen“, denn du hast sie selbst erledigt. Auf „Zu
prüfen“ steht „Es wartet nichts auf deine Prüfung.“. Nicht offensichtlich: Papa würde die Aufgabe auf
seinem Gerät unter „Zu prüfen“ finden; das lässt sich erst mit dem Abgleich ausprobieren.

## MT-44: Prüfung und gleiche Person

**Voraussetzungen:** Seite „Alle“ geöffnet.

1. „Neue Aufgabe“. „Titel“: `Fenster putzen`. „Wer macht es?“: `Papa`. „Prüfung“: `Papa prüft`.
2. „Aufgabe anlegen“ antippen.

**Erwartet:** Eine rote Meldung sagt, dass die Person, die die Aufgabe erledigt, sie nicht selbst
prüfen kann. Es wird nichts angelegt.

## MT-45: Aufgabe löschen

**Voraussetzungen:** Eine selbst angelegte Aufgabe.

1. Bei der Aufgabe „Löschen“ antippen.
2. In der Rückfrage zuerst „Abbrechen“ antippen, dann noch einmal „Löschen“ und in der Rückfrage
   „Löschen“.

**Erwartet:** Nach dem Abbrechen bleibt die Aufgabe. Nach der Bestätigung ist sie weg. Die Rückfrage
erscheint in der Seite, nicht als Fenster des Browsers.

## MT-46: Überfällig fällt auf

**Voraussetzungen:** Eine neue Aufgabe mit Frist **gestern** oder einem Zeitfenster, das schon
vorbei ist, und angekreuztem „Pflicht“.

1. Seite „Alle“ öffnen.

**Erwartet:** Die Karte hat einen roten Rahmen und die Zeile „Offen · Überfällig · Pflicht“. Nicht
offensichtlich: Auch eine Aufgabe ohne „Pflicht“ bekommt den roten Rahmen und „Überfällig“, wenn die
Frist vorbei ist; nur der Zusatz „Pflicht“ fehlt dann. Der Auftraggeber wird noch nicht
benachrichtigt; die Seite sagt das auch nicht.

## MT-47: Aussehen und Bedienung auf dem Telefon

**Voraussetzungen:** Telefon, Hell- und Dunkelmodus, mehrere Aufgaben.

1. Die Seiten „Meine“, „Alle“ und „Zu prüfen“ öffnen und die Schaltflächen mit dem Finger bedienen.
2. Das Formular „Neue Aufgabe“ öffnen und in die Felder tippen.

**Erwartet:** Schaltflächen sind mit dem Finger sicher zu treffen, die Karten lassen sich ohne
seitliches Scrollen lesen, das iPhone zoomt beim Tippen in ein Feld nicht, die Auswahl „Zeitfenster
von“ öffnet das Auswahlfenster des Geräts.
