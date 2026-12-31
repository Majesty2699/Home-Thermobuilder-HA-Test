# GitHub-Workflows und Sicherheitsprüfungen

Die Prüfungen laufen auf isolierten GitHub-Runnern und greifen nicht auf ein echtes Home-Assistant-System oder Benutzerprojekte zu. Die sechs Workflows sind bewusst unabhängig: Ein Fehler im Marketplace ist kein Fachrechenfehler, und eine erfolgreiche Codeanalyse ersetzt keine Browser- oder Heizlastprüfung.

| Workflow | Zweck | Abnahme |
| --- | --- | --- |
| Quality Gate | Reproduzierbarer Build, JS/Python, echte Browser, Update- und Kanaltests, Datenschutz | Vollständiger exakter Kandidat; alle Tests bestanden |
| hassfest | Offizielle HA-Integrationsprüfung | Keine Fehler |
| Marketplace validation | Offizielle Repository-/Marketplace-Anforderungen | Katalogstatus und echte Fehler ausdrücklich dokumentieren |
| Security – CodeQL source | GitHub CodeQL, JavaScript/TypeScript und Python, Security-Extended-Regeln | Beide Analysen erfolgreich, Befunde ausgewertet |
| Security – vendored dependencies | OSV-Abfrage der genau dokumentierten npm-Versionen: PDF.js, Three.js, SunCalc | Kein ungeklärter Treffer; Datenbankfehler ist kein PASS |
| Security – privacy and integrity | Schneller gemeinsamer Release-Teilgate, exakte Vendor-/GPL-/Quellarchiv-/Demo-Hashes, Gitleaks der veröffentlichten Git-Historie | Beide Jobs erfolgreich; Funde privat untersuchen |

Die übrigen Prüfungen bleiben erhalten. Die neue schnelle lokale Prüfung `node tools/verify-release.mjs --security-only` nutzt dieselben Git-Blob-, Datenschutz- und Integritätsregeln wie der Vollgate, ohne Browser- oder fachliche Tests erneut zu starten. Sie meldet ausdrücklich `full:false` und darf nicht als vollständiges Release-Gate gelten. `node tools/security-dependencies.mjs` sendet ausschließlich die öffentlichen Paketnamen und Versionen an OSV; kein Modell und keine HA-Daten verlassen das Gerät. Eingebettete CMaps, Schriften, WASM-Unterkomponenten und die HA-Hostinstallation sind nicht vollständig durch diese npm-Abfrage erfasst.

CodeQL scannt die ursprünglichen JS-/Python-Quellen; generierte identische HA-Kopien und vendorte Bibliotheken werden dort nicht doppelt analysiert, sondern durch den reproduzierbaren Build, Integrität und OSV überprüft. Die Git-Historienprüfung nutzt Gitleaks mit einer fest verifizierten offiziellen Binärprüfsumme; keine gefundenen Zugangsdaten, Rohlogs oder unredigierten Reports werden in CI veröffentlicht. Alle externen GitHub-Actions sind an vollständige Commit-SHAs gebunden. Schreibberechtigung erhält nur der CodeQL-Job für GitHubs Code-Scanning-Ergebnisse; keine Geräte- oder Repository-Inhaltsänderungen.

## Auslösen und Release-Abnahme

Push und Pull Request nach `developer` führen die Prüfungen aus; `security/automation` ist die separate Sicherheits-Erprobungsbranch. Kein `pull_request_target` mit fremdem Code. Manuelle Starts sind in der Workflowdefinition vorgesehen; GitHub verlangt für den manuellen Start/zeitgesteuerte Läufe die Workflowdatei auf dem Standardbranch. Bis zur ausdrücklichen Stable-Freigabe wird Main nicht um Programm- oder Workflowdateien erweitert. Die exakten Prüfungen müssen daher für den veröffentlichten Developer-Quellcommit und die unveränderte Beta-/Stable-Laufzeit mit dem vorhandenen Promotions-/Release-Gate nachvollziehbar sein.

Ergebnis jeder Prüfung mit tatsächlichem SHA und Run-Link dokumentieren. Eine grüne CodeQL-Ausführung allein ist nicht gleichbedeutend mit null Schwachstellen: die Analyseergebnisse und offenen Befunde zusätzlich kontrollieren. Kritische/dokumentierte Sicherheitsbefunde erst gezielt bewerten, privat behandeln und vor Freigabe beheben; keine Garantien absoluter Sicherheit.

## Erste verifizierte Erprobung (31.12.2026)

Die drei neuen Sicherheitsworkflows wurden ausschließlich auf dem bereits veröffentlichten Developer-Quellstand mit separaten Sicherheitsdateien ausgeführt: Commit `96472b85e636ebcd6626315a34a6fc8b00c4e8f9` auf `security/automation`.

- [CodeQL](https://github.com/Majesty2699/Smarthome-Thermobuilder/actions/runs/52983331684): zwei erfolgreiche Jobs, 103 JS- plus 50 Python-Regeln, 0 Ergebnisse / 0 offene Alerts auf diesem Prüfcommit.
- [OSV](https://github.com/Majesty2699/Smarthome-Thermobuilder/actions/runs/52983331699): erfolgreich, 0 bekannte Advisory-IDs für die drei überprüften Versionen.
- [Datenschutz, Integrität und Gitleaks](https://github.com/Majesty2699/Smarthome-Thermobuilder/actions/runs/52983331943): beide Jobs erfolgreich, gemeinsamer lokaler Teilgate 600 getrackte Dateien geprüft.

Dieser Nachweis bezieht sich ausschließlich auf den genannten Prüfcommit; neuere Entwicklungsstände müssen erneut geprüft werden. Keine Stable-/Beta-Promotion oder Produktivinstallation erfolgte.

Quellen: [GitHub CodeQL](https://docs.github.com/en/code-security/code-scanning), [OSV API](https://google.github.io/osv.dev/api/), [Gitleaks](https://github.com/gitleaks/gitleaks).
