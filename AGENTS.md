# ThermoBuilder – Entwicklungsregeln für Beiträge

Der verbindliche Projektstandard steht in [docs/architekturstandard.md](docs/architekturstandard.md), die Release-Prüfung in [docs/release-quality.md](docs/release-quality.md).

- Neue Fachfunktionen nach Model, Fachlogik, Validierung, Services, Schnittstellen, Adapter und View trennen. Vorhandene Monolithen nur schrittweise auflösen; keine umfassenden Umbenennungen oder Frameworkwechsel ohne geprüften Nutzen.
- Spreche interne Klassen, Dateien, Funktionen und Variablen auf Deutsch mit ASCII-Umschreibung und klaren Einheiten an; JS camelCase, Python snake_case, Klassen PascalCase. HA-Pflichtdateien, öffentliche JSON-Felder und API-Befehle unverändert lassen.
- Gemeinsame Datenobjekte in `src/model/shared`, wiederverwendbare GUI-Elemente in `src/view/shared`. Pure Regeln ohne DOM, HA-Kommunikation oder Speichereffekte; I/O nur über Adapter und Verträge. Keine zyklischen Schichtenabhängigkeiten.
- Tests zu jedem geänderten Verhalten; thermische Regeln mit neutralen gemeinsamen Referenzfällen in JS/Python. Keine realen Entitäten, Pläne oder Zugangsdaten in Git. Generierte Runtime aus der Quelle bauen, nicht manuell bearbeiten.
- Jeder Beta-/Stable-Stand braucht exakten generierten Architekturvergleich und vollständige lokale/CI-Prüfung. Bei Formatmigration ausdrückliche Bestätigung, bei Daten-/HA-Änderungen die jeweilige Nutzerfreigabe.
