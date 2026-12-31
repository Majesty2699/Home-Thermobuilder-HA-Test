# Entwicklung und Repository-Struktur

## Arbeitsablauf

- Neue Änderungen im Branch `developer` in einem separaten Checkout entwickeln. Persönliche Projekte, HA-Token, echte Entität-IDs und lokale Logs gehören nicht in Git.
- Quelle bearbeiten, dann mit `node build.mjs` die reproduzierbaren HTML-/HA-Artefakte erzeugen. Generierte Runtime nicht von Hand ändern.
- Neue Fachregeln mit neutralen Fixtures testen. Richtlinien: [Architekturstandard](architekturstandard.md) und [Qualitätssicherung](release-quality.md).

## Tests

Vollständiger Release-Gate aus einem sauberen eingecheckten Stand:

    node tools/verify-release.mjs

Benötigt Node.js, Python 3.10+ und Chromium/Chrome. Die unabhängigen JS-/Python-Prozesse laufen mit begrenzter Parallelität; Browser-, Update- und Revisionstests bleiben vollständig erhalten. Der Gate prüft den exakten Git-Stand, Build-Reproduzierbarkeit, private Daten und Vendor-Prüfsummen. Kein Release bei fehlgeschlagenen Prüfungen. Teilprüfungen sind keine Freigabe.

## Zielstruktur und schrittweise Bereinigung

Die vorhandenen Legacy-Dateien bleiben funktionstüchtig. Neue Funktionen folgen der Schichtenstruktur in [Architekturstandard](architekturstandard.md). Die ursprünglichen Root-Testdateien sind nach `tests/javascript/`, `tests/python/`, `tests/browser/`, `tests/integration/` und `tests/update/` gruppiert. Bestehende Studio-Tests bleiben in `tests/`. Alle Testbefehle vom Repository-Stamm aus starten; die Release-Prüfung kennt alte und neue Testpfade. Laufzeitdateien und HACS-/HA-Pflichtpfade bleiben unverändert, bis eine separate Migration geprüft ist.

## Release-Kanäle

Developer bündelt ab 1.1.55 zehn eigenständige getestete Punkte. Beta friert einen exakt getesteten Developer-Snapshot ein; Stable übernimmt den freigegebenen Beta-Stand. Bei Beta und Stable wird der visuelle Architektur- und Abhängigkeitsvergleich je Release erzeugt und geprüft. Änderungen und Kompatibilitätsgrenzen stehen im [Changelog](../CHANGELOG.md), nicht in der Projektstartseite.

- Optional für Repository-Verantwortliche: [Repository-Statistik](repo-analytics.md).
- Die bestehende Struktur der Publisher-Repositories wird erst nach gesonderter Datenschutz-, Lizenz- und Update-Analyse zusammengeführt.
