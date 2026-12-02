# 06 — Essen: planen, anmelden, wer isst mit

Die Seiten „Essen › Planung / Anmelden“ und „Heute › Wer isst mit“ sind echte Seiten („Wünsche“ und
„Heute › Heute“ sind noch Platzhalter). **Voraussetzung für alle Fälle:** MT-19 bis MT-27 sind erledigt
(Familie „Testfamilie“ mit Mama, Papa, Kim, Haushalte „Bei Mama“ und „Bei Papa“, Kim wohnt bei Mama; du
bist Mama). Nur erfundene Namen verwenden.

Die Regeln (24 Stunden Anmeldeschluss, Anfrage statt Zusage danach, Absage geht immer, wer
entscheiden darf, Zählung) sind automatisch getestet. Hier prüft ein Mensch, was nur am Bildschirm
sichtbar ist.

**Was es noch nicht gibt:** Es gibt keinen Abgleich zwischen Geräten und keine Benachrichtigung. Der
Koch erfährt von einer späten Anfrage nur, wenn er die Seite „Wer isst mit“ öffnet. Ein zweites Gerät
sieht nichts. Du kannst allein nicht als Koch (Papa) antworten: „Anfrage annehmen oder ablehnen“ ist
von Hand erst mit dem Abgleich zu prüfen, bis dahin nur automatisch getestet. Wunschgerichte gibt es
noch nicht.

## MT-48: Essen planen

**Voraussetzungen:** MT-19 bis MT-27; „Bei Mama“ ist der gewählte Haushalt.

1. Bereich „Essen“, Seite „Planung“ öffnen. Oben steht der Zeitraum der kommenden sieben Tage.
2. Beim morgigen Tag „Essen planen“ antippen.
3. „Mahlzeit“ `Abendessen`, „Gericht“ `Nudeln`, „Wer kocht?“ `Mama`. „Speichern“ antippen.

**Erwartet:** Das Formular schließt. Unter dem morgigen Tag steht „Nudeln“ mit „Abendessen 18:30 · kocht:
Mama“, „Anmeldung bis <heute>, 18:30“ und „Voraussichtlich … Personen“. Nicht offensichtlich: Die Zahl
kommt aus „Wer ist wo“: Wer laut Plan morgen bei Mama ist, zählt als „dabei“, auch ohne Antwort.

## MT-49: Andere Uhrzeit und zweite Mahlzeit

**Voraussetzungen:** MT-48.

1. Beim selben Tag noch einmal „Essen planen“. In der Auswahl „Mahlzeit“ fehlt `Abendessen`.
2. `Mittagessen` wählen, bei „Andere Uhrzeit (optional)“ `13:15` eintragen, „Speichern“ antippen.

**Erwartet:** Das Mittagessen steht vor dem Abendessen, mit „Mittagessen 13:15“. Die Anmeldefrist
richtet sich nach der neuen Uhrzeit (24 Stunden vorher). Auf dem Gerät öffnet das Zeitfeld die
Uhrzeit-Auswahl des Geräts.

## MT-50: Bearbeiten und Löschen

**Voraussetzungen:** MT-48.

1. Beim Abendessen „Bearbeiten“ antippen. Das gespeicherte Gericht und der Koch sind eingetragen.
2. Das Gericht löschen, „Wer kocht?“ auf `— noch offen —` stellen, „Speichern“ antippen.
3. „Löschen“ antippen, in der Rückfrage zuerst „Abbrechen“, dann noch einmal „Löschen“ und
   „Mahlzeit löschen“.

**Erwartet:** Nach Schritt 2 steht „Noch kein Gericht“ und „noch kein Koch“. Nach dem Abbrechen bleibt
die Mahlzeit, danach ist sie weg. Die Rückfrage erscheint in der Seite, nicht als Browser-Fenster.

## MT-51: Anmelden und Gäste

**Voraussetzungen:** MT-48.

1. Bereich „Essen“, Seite „Anmelden“ öffnen. Es erscheint nur der Tag mit dem Essen.
2. Unter „Mama“ steht „Noch keine Antwort. Vorschlag laut Plan: Ja.“ Darunter dasselbe für „Kim“.
3. Bei „Gäste von Mama“ `2` eintragen und „Ja“ antippen.
4. Bei „Kim“ „Nein“ antippen.

**Erwartet:** Unter „Mama“ steht „Antwort: Ja, 2 Gäste“, „Ja“ ist hervorgehoben (blau). Unter „Kim“ steht
„Antwort: Nein“. Nicht offensichtlich: Du antwortest hier auch für Kim, weil du Kims Elternteil bist;
ein Kind sieht nur sich selbst. Eine Gästezahl über 20 wird mit einer roten Meldung abgelehnt.

## MT-52: Nach dem Anmeldeschluss (nur mit echter Zeit prüfbar)

**Voraussetzungen:** Ein Essen, dessen Anmeldeschluss vorbei ist (Essen für heute Abend planen, wenn
es weniger als 24 Stunden vorher ist).

1. Seite „Anmelden“ öffnen. Bei dem Essen steht „Anmeldung bis …“ mit „(vorbei)“ und der Hinweis „Der
   Anmeldeschluss ist vorbei“.
2. Als jemand, der noch nicht „Ja“ gesagt hat, „Ja“ antippen.
3. Danach „Nein“ antippen.

**Erwartet:** Nach Schritt 2 steht „Angefragt: wer kocht, entscheidet noch.“ Die Zusage zählt noch nicht
mit. Nach Schritt 3 gilt die Absage sofort und die Anfrage ist weg.

## MT-53: Wer isst mit

**Voraussetzungen:** MT-51.

1. Bereich „Heute“, Seite „Wer isst mit“ öffnen. Mit „Nächster Tag“ zum Tag mit dem Essen blättern.
2. Auf die Zeilen „Isst mit“, „Vielleicht“, „Isst nicht mit“ achten.

**Erwartet:** Unter „Isst mit“ steht „Mama (+2 Gäste)“, unter „Isst nicht mit“ „Kim“ und „Papa“ (Papa
wohnt laut Plan woanders; steht mit dem Zusatz „(Vorschlag)“, weil er nicht geantwortet hat). Die Zeile
„Voraussichtlich …“ passt dazu. Für einen Tag ohne Essen steht „An diesem Tag ist kein Essen
geplant.“. Die Datumsfelder und Tagesknöpfe verhalten sich wie auf „Wer ist wo“.

## MT-54: Zwei Haushalte

**Voraussetzungen:** Die Haushalte „Bei Mama“ und „Bei Papa“ gibt es.

1. Auf einer der drei Essensseiten bei „Haushalt“ `Bei Papa` wählen.
2. Zu einer anderen Essensseite und zur Einkaufsliste wechseln.

**Erwartet:** Es erscheinen die Mahlzeiten von „Bei Papa“ (anfangs keine). Die Wahl bleibt auch auf den
anderen Essens- und den Einkaufsseiten erhalten, bis die App neu startet.

## MT-55: Aussehen und Bedienung auf dem Telefon

**Voraussetzungen:** Telefon, Hell- und Dunkelmodus, mehrere Mahlzeiten.

1. Die drei Essensseiten öffnen, Antworten tippen, ein Essen planen.

**Erwartet:** Schaltflächen sind mit dem Finger sicher zu treffen (mindestens 44 Punkte), nichts muss
seitlich gescrollt werden, das iPhone zoomt beim Tippen in ein Feld nicht, die Seiten stehen auf
einem hellen Blatt mit dunkler Schrift. Der Zeitraum „Vorherige Woche / Ab heute / Nächste Woche“ ist
bedienbar.
