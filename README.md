# Family-Patch

Familien-App für Patchwork-Familien: Haushalte und Anwesenheit, Aufgaben, Einkaufsliste je
Haushalt, Anmeldung zum Essen. Die Daten liegen nur auf den Geräten der Mitglieder; Abgleich und
Push laufen über den Treffpunkt. Navigation: die Rad-Navigation (Paket `rad-navi`).

**Stand: nicht sicherheitsgeprüft, noch kein Sync und kein Push, nicht für echte Familiendaten.**
Fertig sind Logikschicht und Seiten für Familie, Anwesenheit, Einkauf, Aufgaben und Essen (mit Tests). Plan: [docs/plan.md](docs/plan.md), Datenmodell:
[docs/data-model.html](docs/data-model.html).

```bash
npm install
npm test
npm run docs:model   # data model after every model change
```

## License

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](https://www.gnu.org/licenses/agpl-3.0)

This project is licensed under the **GNU Affero General Public License v3.0** (AGPLv3).
You are free to use, modify, and distribute this software under the terms of the AGPLv3.
If you use this software to provide a network service, you must make the full source code
of your modifications available to users of that service.

**Commercial License:** If you wish to use this software in a closed-source or proprietary
product, a commercial license is available. Contact: tobias.a.w.heinrich@gmail.com

See [LICENSE](LICENSE) for the full AGPLv3 text.
See [LICENSE_COMMERCIAL.md](LICENSE_COMMERCIAL.md) for commercial licensing terms.
