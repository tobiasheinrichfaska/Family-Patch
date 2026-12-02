# 04 — Einkauf: Liste, Läden, „Ich gehe einkaufen“, Archiv

Die Seiten „Einkauf › Liste / Ich gehe einkaufen / Archiv“ sind echte Seiten. **Voraussetzung für
alle Fälle:** MT-19 bis MT-27 sind erledigt (Familie „Testfamilie“ mit Mama, Papa, Kim und den
Haushalten „Bei Mama“ und „Bei Papa“; du bist Mama). Nur erfundene Namen und Waren verwenden.

Die Regeln (24 Stunden Rückgängig, wer zuerst abhakt, Mehrfach-Übernahme, Zuordnung zu Haushalten)
sind automatisch getestet. Hier prüft ein Mensch, was nur am Bildschirm sichtbar ist.

**Was es noch nicht gibt:** Es gibt keinen Abgleich zwischen Geräten und keine Benachrichtigung. Ein
zweites Gerät sieht die Liste also nicht, und niemand wird informiert, wenn du „Ich gehe einkaufen“
antippst. Die Seiten versprechen das auch nicht.

## MT-31: Posten aufschreiben und abhaken

**Voraussetzungen:** MT-19 bis MT-27.

1. Bereich „Einkauf“, Seite „Liste“ öffnen. Unter der Überschrift steht „Haushalt: …“ oder, bei
   mehreren Haushalten, eine Auswahl „Haushalt“.
2. Bei „Was wird gebraucht?“ `Milch` eintippen, bei „Menge (optional)“ `2 l`. „Hinzufügen“ antippen.
3. Noch einen Posten: `Brot`, ohne Menge. „Hinzufügen“ antippen.
4. Das Kästchen vor „Milch (2 l)“ antippen.

**Erwartet:** Nach Schritt 2 und 3 stehen die Posten unter „Sonstiges“, die Eingabefelder sind wieder
leer. Nach Schritt 4 wandert „Milch (2 l)“ unter „Zuletzt abgehakt“ und das Kästchen ist angekreuzt.
Dort steht „Abgehakt von Mama, <Datum>, <Uhrzeit>“; Datum und Uhrzeit sind die von jetzt. Nicht
offensichtlich: Der Posten ist nicht gelöscht, er bleibt 24 Stunden sichtbar.

## MT-32: Abhaken rückgängig machen

**Voraussetzungen:** MT-31.

1. Unter „Zuletzt abgehakt“ das angekreuzte Kästchen vor „Milch (2 l)“ antippen.

**Erwartet:** „Milch (2 l)“ steht wieder unter „Sonstiges“, nicht mehr abgehakt. Der Bereich „Zuletzt
abgehakt“ verschwindet, wenn er leer ist.

## MT-33: Läden und Kategorien

**Voraussetzungen:** MT-31.

1. Auf der Seite „Liste“ ganz nach unten zur Karte „Läden und Kategorien“ blättern.
2. Bei „Name“ `Rewe` eintippen, „Art“ auf `Laden` lassen, „Anlegen“ antippen.
3. Noch einmal `rewe` (klein geschrieben) eintippen und „Anlegen“ antippen.
4. Nach oben zum Formular „Neuer Posten“. Es gibt jetzt die Auswahl „Laden oder Kategorie
   (optional)“. `Rewe` wählen, `Eier` aufschreiben, „Hinzufügen“ antippen.
5. „Rewe entfernen“ antippen, dann in der Rückfrage noch einmal „Rewe entfernen“.

**Erwartet:** Nach Schritt 2 steht „Rewe“ mit „Laden“ in der Karte. Nach Schritt 3 erscheint eine rote
Meldung „Es gibt schon „rewe“.“ und nichts wird doppelt angelegt. Nach Schritt 4 steht „Eier“ in
einem eigenen Abschnitt „Rewe“; die Auswahl „Rewe“ bleibt für den nächsten Posten gewählt. Nach
Schritt 5 verschwindet der Abschnitt „Rewe“, „Eier“ bleibt aber auf der Liste (unter „Sonstiges“).
Die Rückfrage erscheint in der Seite, nicht als Fenster des Browsers.

## MT-34: „Ich gehe einkaufen“

**Voraussetzungen:** MT-33 (mindestens „Milch“ und „Eier“ offen; legt sie sonst neu an).

1. Auf der Seite „Liste“ einen Posten `Apfel` mit der Kategorie `Rewe` aufschreiben (Laden neu
   anlegen, falls entfernt).
2. Bereich „Einkauf“, Seite „Ich gehe einkaufen“ öffnen.
3. „Alles aus Rewe übernehmen“ antippen.
4. In der Karte „Du bist unterwegs“ das Kästchen vor „Apfel“ antippen.
5. „Einkauf beenden“ antippen.
6. Zur Seite „Liste“ wechseln.

**Erwartet:** Nach Schritt 3 steht eine Karte „Du bist unterwegs“ mit den Posten des Ladens; der
Abschnitt „Rewe“ unter „Was möchtest du besorgen?“ ist weg. Nach Schritt 4 verschwindet „Apfel“ aus der
Karte (er ist abgehakt). Nach Schritt 5 verschwindet die Karte, nicht abgehakte Posten sind wieder
zur Übernahme da. Auf der Liste (Schritt 6) steht „Apfel“ unter „Zuletzt abgehakt“. Nicht
offensichtlich: Solange die Karte „Du bist unterwegs“ stand, stand auf der Liste bei den Posten „Das
besorgst du.“.

## MT-35: Auswahl einzelner Posten

**Voraussetzungen:** Mindestens zwei offene Posten.

1. Seite „Ich gehe einkaufen“ öffnen. „Auswahl übernehmen“ ist abgeblendet und lässt sich nicht antippen.
2. Zwei Kästchen vor Posten ankreuzen.
3. „Auswahl übernehmen“ antippen.

**Erwartet:** Die beiden gewählten Posten stehen in „Du bist unterwegs“, die anderen bleiben bei den
Angeboten. Nach Schritt 2 ist die Schaltfläche bedienbar.

## MT-36: Zwei Haushalte, zwei Listen

**Voraussetzungen:** Die Haushalte „Bei Mama“ und „Bei Papa“ gibt es.

1. Seite „Liste“ öffnen. Bei „Haushalt“ `Bei Papa` wählen.
2. `Bier` aufschreiben.
3. Zu einer anderen Seite des Bereichs „Einkauf“ wechseln und zurück zur Seite „Liste“.
4. Bei „Haushalt“ `Bei Mama` wählen.

**Erwartet:** Nach Schritt 2 steht „Bier“ auf der Liste von „Bei Papa“. Nach Schritt 3 ist weiterhin
„Bei Papa“ gewählt (die Wahl bleibt über die drei Einkaufsseiten erhalten, bis die App neu startet).
Nach Schritt 4 steht „Bier“ nicht mehr da, sondern die Posten von „Bei Mama“. Beim ersten Öffnen nach
einem Neustart ist der Haushalt gewählt, in dem du heute laut Plan bist.

## MT-37: Archiv (am Folgetag prüfen)

**Voraussetzungen:** Ein Posten wurde abgehakt (MT-31) und **mehr als 24 Stunden** sind vergangen.

1. Seite „Liste“ öffnen. Der abgehakte Posten steht nicht mehr unter „Zuletzt abgehakt“.
2. Seite „Archiv“ öffnen.
3. Bei dem Posten „Nochmal auf die Liste“ antippen.
4. Zur Seite „Liste“ wechseln.

**Erwartet:** Im Archiv steht der Posten mit „Gekauft: <Datum>, <Uhrzeit>, abgehakt von Mama“ und,
falls vorhanden, dem Laden. Nach Schritt 3 steht er (mit Menge und Laden) wieder offen auf der Liste;
im Archiv bleibt der alte Eintrag. Auf der Liste gibt es jetzt unter dem Formular eine
„Schnellauswahl“ mit dem Namen; ein Tipp darauf schreibt ihn sofort wieder auf. Nicht
offensichtlich: Diese Prüfung geht nur mit echter Wartezeit; im Test mit einem Rechner lässt sich die
Uhr nicht verstellen, ohne die Daten zu verfälschen.

## MT-38: Aussehen und Bedienung auf dem Telefon

**Voraussetzungen:** Telefon, Hell- und Dunkelmodus.

1. Alle drei Einkaufsseiten öffnen, die Liste mit mindestens 10 Posten.
2. Mit dem Finger die Kästchen, „Löschen“ und „Alles aus … übernehmen“ antippen.
3. Das Gerät auf Dunkelmodus stellen, die Seiten erneut ansehen.

**Erwartet:** Kästchen und Schaltflächen sind mit dem Finger sicher zu treffen (mindestens 44 Punkte
hoch), die Liste lässt sich ohne seitliches Scrollen lesen. Die Seiten stehen auf einem hellen Blatt
mit dunkler Schrift, auch im Dunkelmodus. Beim Tippen in ein Eingabefeld zoomt das iPhone nicht.
