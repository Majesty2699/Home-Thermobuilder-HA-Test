# Mitentwicklung an ThermoBuilder (Entwicklungsstandard)

## Eine Aufgabe, eine verantwortliche Person

Die Roadmap beschreibt Ziele, GitHub Issues sind die operative Aufgabenliste. Vor dem Programmieren immer nach vorhandenen Issues und Pull Requests suchen. Eine Aufgabe hat eine eindeutige Issue-Nummer, Akzeptanzkriterien, betroffene Module und genau eine koordinierende Person. Beiträge anderer sind willkommen, aber vor Beginn wird die Zuständigkeit im Issue abgesprochen und bestätigt. Ohne Schreibrechte genügt zunächst ein Kommentar mit Interesse und geplantem Umfang; die Projektleitung weist zu. Keine parallele Implementierung desselben Issues.

| Status | Bedeutung |
| --- | --- |
| Eingang | Fehler oder Idee gemeldet |
| Bereit | Reproduzierbar, abgegrenzt, Kriterien klar |
| In Arbeit | Zuständige Person und Branch festgehalten |
| Review | Entwurf/PR vorhanden; Prüfung ausstehend |
| Test / Abnahme | CI und fachliche Prüfung; ggf. echte Browser-/HA-Abnahme |
| Fertig | In developer integriert; Releasezuordnung dokumentiert |
| Blockiert | Ursache, Abhängigkeit und nächster Schritt dokumentiert |

Beim Überschneiden mehrerer Aufgaben klären die Verantwortlichen zuerst Schnittstellen und Reihenfolge. Kleine, getrennte Issues sind besser als unkoordinierte Komplettumbauten. Bei Abgabe einer Aufgabe den letzten Commit und verbleibende Punkte im Issue notieren. Keine persönlichen Grundrisse oder HA-Entitäten in Issues.

## Branches und Pull Requests

- `developer` ist der Integrationszweig. Pro Issue ein eigener Branch, etwa `fix/123-sensorstatus` oder `feature/124-nordausrichtung`, vom aktuellen `developer`. Kein direkter Push in geschützte Integrations- und Releasezweige durch Mitwirkende.
- Früh einen Draft-PR mit `Closes #123` und Beschreibung der geplanten Änderung öffnen. Auf Konflikte und betroffene Module hinweisen. Kein zweiter PR für dieselbe Funktion ohne Abstimmung.
- Der PR enthält Motivation, tatsächliche Änderungen, Abnahmekriterien, Tests mit Ergebnissen, Auswirkungen auf Daten/Format/API und ggf. Architekturvergleich. Keine generierten Binärdateien oder fremden Daten ungeprüft hinzufügen.
- Vor Merge: explizite fachliche Review durch eine andere Person (sobald mehrere Entwickler beteiligt sind); CI erfolgreich; offene Review-Kommentare geklärt. Änderungen an thermischen Formeln, Datenmigration, HA-Schreibzugriffen oder Sicherheitsgrenzen benötigen zusätzlich Freigabe der Projektleitung.
- Developer bündelt in der aktuellen Stabilisierungsphase 15 eigenständig geprüfte Struktur-, System- oder Fehlerkorrekturen. Beta friert einen exakt getesteten Stand ein, Stable wird ausschließlich nach gesonderter Freigabe der Projektleitung veröffentlicht. Versionsnummer/Artefakte müssen zum geprüften Commit passen. Keine eigenmächtige Veröffentlichung.

## Zuständigkeiten und Code

Die Projektleitung priorisiert Roadmap, akzeptiert Architektur-/Schnittstellenentscheidungen und verantwortet Releases. Für Fachgebiete können Maintainer benannt werden: Geometrie, Thermik, Studio/Rendering, HA-/Sensoradapter, QA/Release. Maintainer koordinieren Änderungen an gemeinsam genutzten Schnittstellen. Bei größeren Entscheidungen einen kurzen Entscheidungsvermerk mit Alternativen, Folgen und Datum einchecken.

Verbindlich: [Architekturstandard](docs/architekturstandard.md), [Entwicklung](docs/entwicklung.md), [Release-Qualität](docs/release-quality.md). Neue Module nach Model, View, Services, Adapter, Fachlogik und Validierung trennen; gemeinsame Teile in shared. Deutsche sprechende interne Namen, Einheiten und stabiler API-Vertrag; bestehende Pflichtpfade und öffentliche JSON-Felder nicht unkontrolliert ändern. Tests pro Änderung, neutrale Testdaten, gezielte Tests plus vollständiges Gate vor Release. Keine persönlichen HA-Daten, Zugangsdaten, IPs, realen Grundrisse oder ungeklärten Fremdcode veröffentlichen.

## Beiträge von Dritten

Der Projektkern steht unter der [GNU GPL Version 3 (GPL-3.0-only)](LICENSE). Eingereichte eigene Codebeiträge müssen unter dieser Lizenz nachweisbar bereitgestellt werden. Beim Einreichen eines Pull Requests bestätige bitte, dass du die dazu erforderlichen Rechte besitzt und den Beitrag unter dieser Lizenz freigibst. Drittanbieter-Code und -Daten müssen ausdrücklich gekennzeichnet sein, mit nachvollziehbarer Herkunft und GPL-kompatiblen Lizenzbedingungen oder einer nachgewiesenen separaten Lizenz. Ungeklärte Fremdcode-Beiträge werden nicht übernommen. Die Mitarbeit am offiziellen Repository wird koordiniert; die Nutzungs-, Änderungs- und Weitergaberechte der GPL bleiben davon unberührt. Fehlerberichte und Vorschläge können ohne private Inhalte eingereicht werden.

Repository-Schutz, Issue-Vorlagen und Rollen werden vor Öffnung für aktive externe Codebeiträge abgestimmt; keine Änderung an öffentlichen Repository-Einstellungen allein durch dieses Dokument.

### Öffentlicher Entwicklungspfad

Das HA-Repository ist das alleinige Hauptrepo. Developer-Quellen und neutrale Tests liegen auf `developer`; `main` bleibt dem geprüften Beta-/Stable-Auslieferungsstand vorbehalten. Versionsschema X.Y.Z: Stable-Generation, Beta-Zyklus, Developer-Ausgabe. Vor einem Beitrag zuerst bestehende Issues und Modulzuständigkeiten prüfen. Perspektivisch Rechtekette und Lizenz separat klären; die öffentliche Sichtbarkeit ist keine pauschale Lizenzfreigabe.

Neue Beiträge sollen die in [Architekturstandard](docs/architekturstandard.md) beschriebenen benannten Model-/Fachlogik-/View-Verträge nutzen. Private Pläne, Entitäten, Messwerte, Zugangsdaten und private Git-Historie sind verboten.
