# 02 — Rad-Navigation und „letzte Seite merken“

Das Rad besteht aus Gesten und Animationen; sie lassen sich nur am Gerät prüfen. Alle Seiten außer
„Ich › Meine Daten“ sind noch Platzhalter („Hier kommt die Seite … hin.“ oder „Diese Seite ist
geplant …“).

## MT-10: Das Rad startet im Bereich „Heute“

**Voraussetzungen:** Erster Start, Browserdaten geleert, keine App-Sperre gesetzt.

1. App öffnen.
2. Auf den Bildschirm schauen.

**Erwartet:** Das Rad zeigt die sechs Bereiche Heute, Aufgaben, Einkauf, Essen, Familie, Ich. Der
Bereich „Heute“ steht am Berührpunkt. Nicht offensichtlich: Das Zahnrad-Gewirr im Hintergrund ist
gewollt und dreht mit.

## MT-11: Seite öffnen und zurück

**Voraussetzungen:** MT-10 erledigt.

1. Auf den Bereich „Einkauf“ tippen.
2. Auf die Seite „Liste“ tippen.
3. Unten rechts auf das kleine Rad tippen.

**Erwartet:** Nach Schritt 1 dreht sich das Rad, „Einkauf“ steht am Berührpunkt. Nach Schritt 2 füllt
die Seite den Bildschirm und sagt, dass sie geplant ist. Nach Schritt 3 ist das Rad wieder zu sehen.

## MT-12: Wischen zur Nachbarseite

**Voraussetzungen:** Seite „Liste“ im Bereich „Einkauf“ ist offen.

1. Mit dem Finger von rechts nach links über die Seite wischen.
2. Mit dem Finger von links nach rechts wischen.

**Erwartet:** Erst öffnet sich die Seite „Archiv“ (rechts neben „Liste“), dann wieder „Liste“. Am
Ende des Bereichs geht es nicht weiter (kein Sprung in den nächsten Bereich).

## MT-13: Zurück-Geste

**Voraussetzungen:** Eine Seite ist offen.

1. Die Zurück-Geste des Geräts ausführen (Android: Zurück; iPhone: von links wischen) oder im
   Browser auf „Zurück“.

**Erwartet:** Die Seite schließt und das Rad ist zu sehen. Die App wird **nicht** verlassen. Ein
zweiter Zurück-Schritt verlässt die App normal.

## MT-14: Die letzte Seite wird gemerkt

**Voraussetzungen:** Seite „Liste“ im Bereich „Einkauf“ ist offen.

1. Die App komplett schließen (aus der App-Übersicht wegwischen) beziehungsweise den Tab neu laden.
2. Die App sofort wieder öffnen.

**Erwartet:** Die App öffnet direkt auf der Seite „Liste“, nicht auf dem Rad.

## MT-15: Nach mehr als 4 Stunden startet das Rad wieder neu

**Voraussetzungen:** Seite „Liste“ ist offen und gemerkt (MT-14).

1. In den Entwicklerwerkzeugen des Browsers den Speicher öffnen (Anwendung › Lokaler Speicher).
2. Beim Eintrag `fp-location` die Zahl nach `"at":` um mindestens 5 Stunden verkleinern (rund
   18 000 000 abziehen) und speichern.
3. Seite neu laden.

**Erwartet:** Das Rad ist zu sehen, im Bereich „Heute“, nicht die Seite „Liste“. Nicht offensichtlich:
Sobald man eine Seite öffnet, wird der Eintrag wieder erneuert.

## MT-16: Beschädigter Eintrag stört nicht

**Voraussetzungen:** Wie MT-15, Schritt 1.

1. Den Wert von `fp-location` durch `kaputt` ersetzen.
2. Seite neu laden.

**Erwartet:** Die App startet normal auf dem Rad, ohne Fehlermeldung.

## MT-17: Hell und Dunkel, reduzierte Bewegung

**Voraussetzungen:** Ein Gerät, das Dunkelmodus kennt.

1. Das Gerät auf den Dunkelmodus stellen, App öffnen.
2. Am Gerät „Bewegung reduzieren“ einschalten, Rad drehen.

**Erwartet:** Das Rad nutzt dunkle Flächen; Seiten stehen auf einem hellen Blatt mit dunkler Schrift.
Mit reduzierter Bewegung gibt es keine langen Animationen. Keine eckigen Tipp-Kästen um Radstücke
(besonders auf dem iPhone achten).

## MT-18: „Meine Daten“ ist eine echte Seite

**Voraussetzungen:** App geöffnet, Rad zeigt die Bereiche.

1. Bereich „Ich“ öffnen, dann die Seite „Meine Daten“ wählen.

**Erwartet:** Es erscheint die Überschrift „Meine Daten“ mit der Karte „Schutz auf diesem Gerät“ und darunter „App-Sperre“ — kein Platzhalter („Hier kommt die Seite …“ oder „Diese Seite ist geplant …“). Die Seiten „Mitteilungen“ und „Geräte“ im selben Bereich zeigen weiter den Platzhalter.
