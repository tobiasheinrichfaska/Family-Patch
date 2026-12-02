# Manuelle Tests — Family-Patch

Anleitung für Menschen am Bildschirm, ohne Entwicklerwissen. Ergänzt die automatischen Tests
(`npm test`) und ersetzt sie nicht. Nur erfundene Daten verwenden.

## Stand

Die App zeigt die Rad-Navigation, den verschlüsselten Speicher, die Familien-Seiten („Personen“,
„Haushalte“, „Beziehungen“, „Wer ist wo“), die Einkaufsseiten („Liste“, „Ich gehe einkaufen“,
„Archiv“), die Aufgabenseiten („Meine“, „Alle“, „Zu prüfen“) und die Essensseiten („Planung“,
„Anmelden“, „Wer isst mit“); alle anderen Seiten sind noch
Platzhalter. Weitere Testfälle entstehen mit den weiteren Seiten (Plan § 9).

| Datei              | Bereich                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------- |
| `01_schutz.md`     | Verschlüsselter Speicher, App-Sperre, Passwort vergessen (MT-01 bis MT-09)                   |
| `02_navigation.md` | Rad-Navigation, Zurück-Geste, letzte Seite merken                                            |
| `03_familie.md`    | Personen, Haushalte, Beziehungen, Wechselmodell, „Wer ist wo“, Anmeldungen (MT-19 bis MT-30) |
| `04_einkauf.md`    | Liste, Läden, „Ich gehe einkaufen“, Haushaltswahl, Archiv (MT-31 bis MT-38)                  |
| `05_aufgaben.md`   | Aufgabe anlegen, übernehmen, melden, prüfen, löschen (MT-39 bis MT-47)                       |
| `06_essen.md`      | Essen planen, anmelden, Anmeldeschluss, späte Anfrage, wer isst mit (MT-48 bis MT-55)        |

## Umgebung

Ein Telefon oder Tablet (iPhone und Android) und ein Computer-Browser. Die App läuft lokal mit
`npm run dev` (Adresse `http://<Rechner-IP>:5178`) oder als gebaute Datei (`npm run build`, dann
`dist/index.html`) aus einer Testversion. Der Speicher des Browsers wird für die Tests mehrfach
geleert („Websitedaten löschen“).
