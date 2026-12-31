# Downloadstatistik (optional, für Maintainer)

Der Planer selbst erfasst keine Nutzungsdaten. Das freiwillige Kommando liest nur bereits von GitHub bereitgestellte Summen aus:

```powershell
node tools/repo-analytics.mjs
node tools/repo-analytics.mjs --json
node tools/repo-analytics.mjs --repo OWNER/REPO
```

Benötigt Node.js (wie der Planer). Das Werkzeug verwendet eine bereits angemeldete GitHub CLI (`gh`) oder einen bereits im Prozess gesetzten `GH_TOKEN`/`GITHUB_TOKEN`. Es fordert keinen Login an, richtet keine Berechtigungen ein und speichert oder zeigt keine Tokens. Ohne vorhandenen API-Zugriff werden Daten als nicht verfügbar ausgegeben, nicht als Null. Keine automatische Ausführung, kein Upload, kein Tracking im Client, keine Datenbank, keine GitHub-Action.

## Was wird gezählt?

- **Release-Asset-Downloads:** GitHub liefert `download_count` für separat hochgeladene Assets. Ein archiviertes, tatsächlich an einem Release hochgeladenes Paket, z. B. `Home-Thermobuilder-1.0.0.zip`, hat einen eigenen Zähler. Die Ausgabe trennt ZIP/TAR/7z-Archivpakete von sonstigen Assets (z. B. Prüfsummendateien). Entwurf-Releases werden ausgelassen.
- **Automatisch erzeugte Archive:** Die normalen GitHub-Links „Source code (zip)/(tar.gz)“ und „Code → Download ZIP“ sind keine hochgeladenen Release-Assets. Sie verfügen in der dokumentierten Release-Asset-API nicht über einen eigenen `download_count`. Die Ausgabe kann deshalb keine vollständige Downloadzahl aller Wege liefern. Erst wenn ausdrücklich ein gebautes Paket als Release-Asset veröffentlicht wird, kann dessen Zähler von GitHub gelesen werden.
- **Repository-Traffic:** vollständige Git-Klone (keine Fetches), Seitenaufrufe und GitHubs jeweilige Unique-Zähler für die letzten 14 Tage. GitHub zählt nicht notwendigerweise verschiedene Personen oder tatsächlich gestartete Installationen. Keine Summierung der Tages-Unique-Zähler; der Bericht verwendet GitHubs Gesamtwert für das Zeitfenster.
- **Private Repositories:** Der normale Release-Zugriff setzt Leserecht voraus. Traffic ist bei privaten Repositories tarifabhängig (GitHub Pro, Team oder Enterprise Cloud) und setzt Push-Zugriff voraus. Fine-grained Tokens benötigen für Release-Assets „Contents: read“ und für Traffic „Administration: read“. Das Werkzeug erweitert bestehende Rechte nicht. Ein nicht erreichbarer API-Zweig wird getrennt gekennzeichnet.
- **Historie:** Release-Assets haben jeweils einen kumulativen Zähler, während Traffic nur rollierende 14 Tage abdeckt. Optional kann der Maintainer selbst einen JSON-Bericht außerhalb des Repositories speichern. Bei Vergleichen sind getrennte Assets und Monats-/Wochenzeitfenster zu berücksichtigen; Löschung/Ersetzung eines Assets kann einen neuen Zähler bedeuten. Keine personenbezogenen Daten werden im Bericht erfasst, kein automatisches Archivieren oder Übertragen.

Einfache Alternative: Im Repository unter **Insights → Traffic** dieselben GitHub-Verkehrsdaten ansehen, sofern verfügbar. Für Asset-Downloads muss ein hochgeladenes Release-Paket vorhanden sein.

## Test

```
node tools/test-repo-analytics.mjs
```

Diese Tests nutzen nur künstliche lokale Daten ohne API-Zugriff.

## Offizielle Quellen

- [GitHub: Repository-Traffic ansehen](https://docs.github.com/en/repositories/viewing-activity-and-data-for-your-repository/viewing-traffic-to-a-repository)
- [GitHub REST API: Repository-Traffic](https://docs.github.com/en/rest/metrics/traffic)
- [GitHub REST API: Release-Assets](https://docs.github.com/en/rest/releases/assets)
- [GitHub REST API: Releases, einschließlich Source-Archiv-URLs](https://docs.github.com/en/rest/releases/releases)
