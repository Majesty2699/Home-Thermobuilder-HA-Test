# ThermoBuilder – experimentelle Home-Assistant-Testintegration

> Temporärer Funktionstest, keine Stable-Freigabe. Die Testversion ist kostenlos. Vor einer produktiven Nutzung ist eine praktische Abnahme erforderlich.

Der lokale 2D-/3D-Planer visualisiert eine modellierte raumweise Heizlast, Heizkörper, Temperaturen, Wärmeflüsse, Fensterkontakte und Lüftung. Er steuert keine Heizgeräte oder anderen HA-Entitäten. Das Projektmodell wird lokal in Home Assistant gespeichert; nur Administratoren erhalten Zugriff auf den Editor und das gespeicherte Modell. Die integrierte Wärmeberechnung ersetzt keine geprüfte Fachplanung.

## Installation (Home Assistant 2026.12.x)

1. Vollständiges HA-Backup und vorhandenes Planerprojekt sichern.
2. Einstellungen → Marketplace → Aus Link hinzufügen → https://github.com/Majesty2699/Home-Thermobuilder-HA-Test. Kategorie Integration wählen, falls erforderlich.
3. ThermoBuilder-Testintegration installieren und Home Assistant Core zu einem geeigneten Zeitpunkt neu starten.
4. Einstellungen → Geräte & Dienste → Integration hinzufügen → ThermoBuilder. Als Administrator öffnet sich die Planer-Seitenleiste.
5. Zunächst mit einem neutralen Testprojekt prüfen, dann erst private Projekte importieren.

## Dashboard

Ressource als JavaScript-Modul: /thermobuilder-assets/native-card.js?v=1.1.6

    type: custom:thermobuilder-live-card
    title: ThermoBuilder – Wärmeströme

## Datenschutz und Testhinweise

Dieses Repository enthält ausschließlich die Integrationsdateien und ihre notwendigen Bibliotheken. Kein gespeicherter echter Grundriss, keine Zugangsdaten, keine realen Sensorzuordnungen und keine Entwicklungstests. Private Projektdateien und HA-Konfigurationen nicht in öffentliche Issues hochladen. Keine automatische Routerfreigabe. Der Editor benötigt Adminrechte; die angezeigten Modellwerte sind keine Messdaten.

PDF.js: beiliegende unveränderte Vendor-Dateien, Lizenzhinweise im Verzeichnis custom_components/thermobuilder/www/pdfjs/.

Version: 1.1.6 (isolierter Teststand, keine Freigabe zur produktiven Nutzung).

## Änderungen 1.1.6

- Korrigiert die Höhe des eingebetteten HA-Panels (vorher nur 85 % der Fensterhöhe). Nutzt den verfügbaren sichtbaren Bereich in Desktop- und Mobilansicht. Die Browserprüfung und die bestehenden HA-Frontend-Prüfungen waren erfolgreich. Keine Modelländerung.
