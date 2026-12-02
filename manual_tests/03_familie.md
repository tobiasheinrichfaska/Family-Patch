# 03 — Familie: Personen, Haushalte, Beziehungen, „Wer ist wo“

Die Seiten „Familie › Personen / Haushalte / Beziehungen“ und „Heute › Wer ist wo“ sind echte
Seiten. Die Abläufe bauen aufeinander auf: **MT-19 bis MT-27 in dieser Reihenfolge** durchgehen,
ohne zwischendurch die Browserdaten zu löschen (außer MT-28). Nur erfundene Namen verwenden.

Die Logik (Regeln, Fehlermeldungen, Wechselmodell-Rechnung) ist automatisch getestet; hier prüft ein
Mensch, was nur am Bildschirm sichtbar ist: Bedienung mit dem Finger, Lesbarkeit, Eingabefelder,
Neuladen. Benachrichtigungen an Sorgeberechtigte gibt es noch nicht — die Seiten versprechen sie
auch nicht.

In dieser Anleitung heißt: Erwachsene „Mama“ (du selbst), „Papa“; Kind „Kim“; Haushalte „Bei Mama“
und „Bei Papa“. „Heute“ ist der Tag, an dem du testest.

## MT-19: Erster Start legt die Familie an

**Voraussetzungen:** Browserdaten geleert, keine App-Sperre.

1. App öffnen. Es erscheint „Familie anlegen“.
2. „Name der Familie“: `Testfamilie`. „Dein Name“: `Mama`. „Name dieses Geräts“ so lassen.
3. „Familie anlegen“ antippen.

**Erwartet:** Das Rad erscheint (Bereich „Heute“). Nicht offensichtlich: Der Name „Mama“ ist jetzt
die erste erwachsene Person und diese Person ist dieses Gerät. Ohne Namen wäre „Familie anlegen“
mit einer roten Meldung abgelehnt worden.

## MT-20: Partner und Kind hinzufügen

**Voraussetzungen:** MT-19 erledigt.

1. Bereich „Familie“, Seite „Personen“ öffnen. Es steht eine Karte „Mama“ mit „Erwachsene/r“ und
   „Heute: Unbekannt“.
2. „Person hinzufügen“ antippen. „Name“: `Papa`, „Rolle“: `Erwachsene/r`. „Hinzufügen“ antippen.
3. Wieder „Person hinzufügen“. „Name“: `Kim`, „Rolle“: `Kind`. Bei „Verwaltet von“ das Kästchen
   `Mama` ankreuzen. „Hinzufügen“ antippen.

**Erwartet:** Nach Schritt 2 und 3 schließt das Formular und die Karten „Papa“ und „Kim“ erscheinen.
Auf „Kim“ steht „Verwaltet von: Mama“. Unter „Verwaltet von“ stehen nur Erwachsene zur Auswahl,
nie das Kind. Beim Tippen auf ein Feld zoomt das iPhone nicht ins Bild. Alle Schaltflächen lassen
sich mit dem Finger sicher treffen.

## MT-21: Beziehungen eintragen

**Voraussetzungen:** MT-20 erledigt.

1. Seite „Beziehungen“ öffnen. Es steht „Noch keine Beziehung eingetragen.“
2. „Beziehung hinzufügen“ antippen. „Person A“: `Mama`, „Art der Beziehung“: `ist Elternteil von`,
   „Person B“: `Kim`. Das Kästchen „Sorgeberechtigt“ ankreuzen. „Beziehung speichern“ antippen.
3. Das Gleiche mit `Papa` als Person A (ebenfalls „Sorgeberechtigt“).
4. „Beziehung hinzufügen“, `Mama` — `ist Partner/in von` — `Papa`. Nicht offensichtlich: Das Kästchen
   „Sorgeberechtigt“ verschwindet, sobald „Partner/in“ gewählt ist. „Beziehung speichern“.
5. Noch einmal `Mama` — `ist Elternteil von` — `Kim` eintragen und speichern.
6. Seite „Personen“ öffnen und die Karte „Kim“ ansehen.

**Erwartet:** Nach Schritt 2 bis 4 stehen drei Karten („Mama: Elternteil von Kim“ mit
„Sorgeberechtigt“, „Papa: Elternteil von Kim“, „Mama: Partner/in von Papa“), jeweils „Gültig:
unbefristet“. Schritt 5 wird **abgelehnt**: Eine rote Meldung „Diese Beziehung zwischen „Mama“ und
„Kim“ gibt es schon.“ erscheint im Formular, das Formular bleibt offen, nichts wird doppelt
gespeichert („Abbrechen“ schließt es). Sind „Person A“ oder „Person B“ nicht gewählt, weist der Browser auf das leere Feld hin und
speichert nichts. In Schritt 6 steht bei „Kim“: „Kind von Mama“, „Kind von Papa“; bei „Mama“:
„Elternteil von Kim“ und „Partner/in von Papa“. Diese abgeleiteten Zeilen stehen **nur** bei den
Personen, nicht bei den Beziehungen.

## MT-22: Haushalte anlegen, Hauptwohnsitz setzen

**Voraussetzungen:** MT-21 erledigt.

1. Seite „Haushalte“ öffnen. Es steht „Es gibt noch keinen Haushalt.“
2. „Haushalt hinzufügen“ antippen, `Bei Mama` eingeben, „Hinzufügen“. Dasselbe mit `Bei Papa`.
3. „Zugehörigkeit hinzufügen“ antippen. „Person“: `Mama`, „Haushalt“: `Bei Mama`, „Art“:
   `Hauptwohnsitz`. „Zugehörigkeit speichern“. Dasselbe für `Papa` in `Bei Papa`.
4. Wieder „Zugehörigkeit hinzufügen“: „Person“: `Kim`, „Haushalt“: `Bei Mama`, „Art“:
   `Hauptwohnsitz`, „Zugehörigkeit speichern“.

**Erwartet:** Die Karten „Bei Mama“ und „Bei Papa“ zeigen unter „Hauptwohnsitz“ die Mitglieder, mit
„unbefristet“ und „Heute da: …“ (Mama und Kim bei „Bei Mama“, Papa bei „Bei Papa“). Ein Haushalt
ohne Namen wird mit einer roten Meldung abgelehnt. Nicht offensichtlich: Bei „Art“ =
„Hauptwohnsitz“ gibt es nur das Feld „Ab (optional)“, keine Regel; bei „Gelegentlich“ keine Regel
und „Gültig von/bis“.

## MT-23: Wechselmodell einrichten (Zyklus-Regel)

**Voraussetzungen:** MT-22 erledigt. Wähle als Übergabetag einen Wochentag der kommenden Tage (im
Folgenden: Der Tag, den du als „Anker“ wählst, ist **der Übergabetag**). Notiere dir das Datum des
**nächsten Freitags** als Anker, z. B. `2026-11-27`.

1. „Zugehörigkeit hinzufügen“ antippen. „Person“: `Kim`, „Haushalt“: `Bei Papa`, „Art“:
   `Regelmäßig`.
2. „Art der Regel“ steht auf `Feste Wochentage`. Die Kürzel `Mo` bis `So` antippen: ein angetippter
   Tag zeigt ein Häkchen, nochmaliges Antippen nimmt es weg. Alle Tage abgewählt lassen und
   „Zugehörigkeit speichern“ antippen.
3. „Art der Regel“ auf `Wechselmodell (n Wochen)` stellen.
4. Beim Feld „Anker (erster Tag von Woche 1)“ das Datum des nächsten Freitags wählen.
5. „Länge in Wochen“ auf `2` lassen. „Woche 1“ antippen (Häkchen). „Zugehörigkeit speichern“.

**Erwartet:** Schritt 2 wird abgelehnt mit „Es ist kein Wochentag gewählt.“ (rot, im Formular).
Nach Schritt 3 erscheinen Datumsfeld, „Länge in Wochen“ und die Wochen-Knöpfe. Unter dem Datumsfeld
steht: „Der Anker ist der erste Tag von Woche 1 — sein Wochentag ist der Übergabetag.“ Nach Schritt 4
steht „Übergabetag: Freitag“. Wird „Länge in Wochen“ auf `4` gestellt, erscheinen vier Knöpfe „Woche
1“ bis „Woche 4“; zurück auf `2` verschwinden gewählte Wochen jenseits der Länge. Ohne gewählte
Woche in Schritt 5 gäbe es die Ablehnung „Es ist keine Woche des Wechselmodells gewählt.“. Nach dem
Speichern steht in der Karte „Bei Papa“ unter „Regelmäßig“: „Kim · jede 2. Woche ab (Anker) (Woche

1. · unbefristet“. Das Datumsfeld des Browsers kann je nach Gerät anders aussehen (iPhone: Rad,
   Android: Kalender); es muss in jedem Fall bedienbar sein.

## MT-24: „Wer ist wo“ an der Übergabe und beiderseits davon

**Voraussetzungen:** MT-23 erledigt. Der Anker liegt in der Zukunft oder in der Vergangenheit;
rechne vom Anker aus: Der Anker-Tag und die folgenden 6 Tage sind Woche 1 (Kim bei Papa), die 7
Tage danach Woche 2 (Kim bei Mama).

1. Bereich „Heute“, Seite „Wer ist wo“ öffnen. Oben steht das heutige Datum mit „(heute)“.
2. Mit „Nächster Tag“ / „Vorheriger Tag“ und dem Feld „Datum“ zum **Übergabetag** (Anker) gehen.
3. Einen Tag **davor** und den Übergabetag selbst ansehen, dann den Tag **am Ende von Woche 1**
   (Anker + 6) und den Tag **danach** (Anker + 7).
4. „Heute“ antippen.

**Erwartet:** Am Tag vor dem Anker steht bei „Kim“ „Bei Mama“, am Übergabetag und bis Anker + 6
„Bei Papa“, am Tag Anker + 7 wieder „Bei Mama“. Bei „Mama“ und „Papa“ ändert sich nichts. „Heute“
ist ausgegraut, solange das heutige Datum gewählt ist. Es steht **nicht** „weicht vom Plan ab“ —
das Wechselmodell **ist** der Plan. Neben dem Datum steht der Wochentag (z. B. „Fr., 27.11.2026“).

## MT-25: Ein Kind meldet sich selbst an (Ausnahme)

**Voraussetzungen:** MT-24 erledigt. Das Gerät läuft als Mama. Der Teil „als Kind“ am Ende
braucht ein zweites Gerät oder Profil, das als Kim angemeldet ist (sonst weglassen).

1. Als Mama: „Wer ist wo“ öffnen, zu **morgen** gehen. Bei der Karte „Kim“ „Anmelden“ antippen.
2. „Haushalt“: `Bei Papa`. „Von“ und „Bis“ stehen schon auf dem gewählten Tag (kontrollieren).
   „Notiz (optional)“: `Fußball`. „Anmeldung speichern“.
3. Bei der Karte „Mama“ „Anmelden“ antippen, „Haushalt“: `Nicht da`, „Anmeldung speichern“.
4. Bei der Karte „Papa“ nachsehen.

**Erwartet:** Nach Schritt 2 steht bei „Kim“ der Haushalt `Bei Papa` mit „weicht vom Plan ab“ und
darunter „Anmeldung <Datum>: Fußball · eingetragen von Mama“. Nach Schritt 3 steht bei „Mama“
„Unterwegs“ (nicht „Unbekannt“), ebenfalls „weicht vom Plan ab“. Bei der Karte „Papa“ gibt es
**keine** Schaltfläche „Anmelden“ — Mama darf für ihn nichts eintragen. Ein „Von“, das nach „Bis“
liegt, wird mit der roten Meldung „„Von“ liegt nach „bis“.“ abgelehnt. Wenn das Gerät Kim ist
(zweites Profil): Kim sieht „Anmelden“ **nur bei der eigenen Karte**, nicht bei Mama, Papa oder
Geschwistern; die Anmeldung gilt sofort. Es erscheint kein Hinweis, dass jemand benachrichtigt
wird (Benachrichtigungen kommen später).

## MT-26: Anmeldung zurücknehmen

**Voraussetzungen:** MT-25 erledigt (Anmeldung für Kim und Mama besteht).

1. Auf „Wer ist wo“ bei „Kim“ „Zurücknehmen“ antippen.
2. Bei „Mama“ „Zurücknehmen“ antippen.

**Erwartet:** Bei „Kim“ steht wieder der Haushalt aus dem Plan („Bei Mama“ oder „Bei Papa“, je nach
Wechselmodell) und der Hinweis „weicht vom Plan ab“ ist weg; die Zeile „Anmeldung …“ und die
Schaltfläche „Zurücknehmen“ sind verschwunden. Bei „Mama“ steht wieder „Bei Mama“. Nicht
offensichtlich: Die Anmeldung wird nicht gelöscht, sondern als zurückgenommen gespeichert; sie
taucht nicht wieder auf.

## MT-27: Eine Person lässt sich nicht löschen (und eine schon)

**Voraussetzungen:** MT-22 erledigt.

1. Auf „Wer ist wo“ eine Anmeldung für Kim als Mama eintragen (wie MT-25, Schritt 1 und 2).
2. Seite „Personen“ öffnen. Bei „Mama“ „Löschen“ ansehen.
3. Zurück auf „Wer ist wo“, die Anmeldung bei „Kim“ mit „Zurücknehmen“ zurücknehmen (MT-26), dann
   auf „Personen“ bei „Mama“ „Löschen“ erneut ansehen. **Nicht** antippen.
4. Bei „Papa“ „Löschen“ antippen, dann „Abbrechen“.
5. Bei „Papa“ nochmals „Löschen“, dann „Ja, löschen“.
6. Die Seiten „Beziehungen“ und „Haushalte“ ansehen.

**Erwartet:** In Schritt 2 ist „Löschen“ bei „Mama“ **ausgegraut**, darunter steht der Grund:
„Kann nicht gelöscht werden: „Mama“ hat noch 1 Anmeldung für andere eingetragen. Bitte zuerst
zurücknehmen.“ Nach dem Zurücknehmen (MT-26) ist die Schaltfläche wieder bedienbar, die letzte
erwachsene Person lässt sich dennoch nie löschen. Schritt 3: Es erscheint **im Seitenbereich** (kein
Browser-Dialog) eine Rückfrage „„Papa“ wirklich löschen? …“; „Abbrechen“ lässt alles unverändert.
Schritt 5 entfernt „Papa“. Nicht offensichtlich: Mit ihm verschwinden seine Beziehungen
(„Papa: Elternteil von Kim“, „Mama: Partner/in von Papa“) und seine Zugehörigkeit; die Karte
„Bei Papa“ bleibt ohne Mitglied bestehen.

## MT-28: Alles bleibt nach dem Neuladen

**Voraussetzungen:** MT-19 bis MT-27 erledigt, **keine** App-Sperre.

1. Die App komplett schließen und neu öffnen (bzw. Seite neu laden).
2. Die Seiten „Personen“, „Haushalte“, „Beziehungen“ und „Wer ist wo“ ansehen.
3. Browserdaten für die Seite löschen („Websitedaten löschen“), App neu öffnen.

**Erwartet:** Nach Schritt 1 und 2 sind alle Personen, Haushalte, Beziehungen und Anmeldungen noch da
(Kim weiter beim Wechselmodell). Nach Schritt 3 beginnt die App wieder bei „Familie anlegen“ — die
Daten liegen nur auf diesem Gerät. Nicht offensichtlich: Mit gesetzter App-Sperre kommt vor Schritt 2
die Passwort-Abfrage (siehe `01_schutz.md`).

## MT-29: Kind und Gast sehen nur (Lesemodus)

**Voraussetzungen:** Ein Gerät, dessen Person ein Kind ist (z. B. über „Wer bist du auf diesem
Gerät?“ nach Wiederherstellung der Daten), oder ein Gerät einer Person mit Rolle „Gast“.

1. Seite „Personen“ öffnen.
2. Seiten „Haushalte“ und „Beziehungen“ öffnen.
3. Seite „Wer ist wo“ öffnen.

**Erwartet:** Auf „Personen“, „Haushalte“ und „Beziehungen“ steht der Inhalt, aber es gibt **keine**
Schaltflächen zum Hinzufügen, Bearbeiten, Entfernen oder Beenden; ein Hinweis nennt, dass nur
Erwachsene ändern können. Auf „Wer ist wo“ hat ein Kind „Anmelden“ nur bei der eigenen Karte; ein
Gast bei keiner.

## MT-30: Lesbarkeit auf hellem Blatt, Hell- und Dunkelmodus, Bedienung

**Voraussetzungen:** Seiten aus MT-19 bis MT-27 mit Inhalt.

1. Das Gerät auf den **Dunkelmodus** stellen, die vier Seiten ansehen.
2. Die Schrift mit der Systemschriftgröße „groß“ ansehen.
3. Mit einer **Tastatur** (Computer): mit der Tab-Taste durch ein Formular gehen; mit Leertaste ein
   Kästchen, mit Enter eine Schaltfläche bedienen.

**Erwartet:** Die Seiten stehen auf einem hellen Blatt mit dunkler Schrift; alle Texte, Felder,
Schaltflächen und rote Meldungen sind lesbar, auch im Dunkelmodus (keine hellgraue Schrift auf
weißem Grund, keine weiße Schrift auf hellem Grund). Wochentag- und Wochen-Knöpfe: ein gewählter
Knopf ist blau mit Häkchen, ein nicht gewählter hell; der Unterschied ist auch ohne Farbe am Häkchen
erkennbar. Felder und Knöpfe haben beim Tab-Durchgang einen **sichtbaren Rahmen** (Fokus). Alle
Schaltflächen sind mindestens fingerbreit.
