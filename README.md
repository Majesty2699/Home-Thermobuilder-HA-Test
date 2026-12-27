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

### Native Live-Karte (empfohlen, kein manueller Datei-Upload)

Im Planer Sensoren zuordnen und das Modell ausdrücklich in HA speichern. In Einstellungen → Dashboards → Ressourcen (ggf. erweiterter Modus) die folgende Ressource als JavaScript-Modul registrieren: /thermobuilder-assets/native-card.js?v=1.1.7. Danach Browser neu laden und eine manuelle Karte hinzufügen:

    type: custom:thermobuilder-live-card
    title: ThermoBuilder – Wärmeströme

### Alternative: manuell exportierte statische Karte

1. JavaScript-Modul aus dem Planer exportieren.
2. Im File Editor zum Konfigurationsordner wechseln (technisch /config/, häufig als homeassistant/ angezeigt). Im www/community/-Ordner den eigenen Unterordner thermobuilder-manual anlegen.
3. thermoplan-card.js in homeassistant/www/community/thermobuilder-manual/ ablegen. Die passende Ressourcen-URL lautet /local/community/thermobuilder-manual/thermoplan-card.js (Typ JavaScript-Modul).
4. Frontend neu laden und folgende manuelle Karte anlegen:

    type: custom:thermoplan-card
    title: ThermoBuilder – Wärmeströme

Die Datei enthält das private Modell; nicht öffentlich teilen. Bei Geometrieänderungen erneut exportieren, die Datei ersetzen und Browser neu laden. Vorhandene Ressourcen unter anderen Pfaden bleiben nutzbar, wenn die Datei dort liegt. Native und statische Karte haben unterschiedliche Kartentypen und Ressourcen-URLs.

## Datenschutz und Testhinweise

Dieses Repository enthält ausschließlich die Integrationsdateien und ihre notwendigen Bibliotheken. Kein gespeicherter echter Grundriss, keine Zugangsdaten, keine realen Sensorzuordnungen und keine Entwicklungstests. Private Projektdateien und HA-Konfigurationen nicht in öffentliche Issues hochladen. Keine automatische Routerfreigabe. Der Editor benötigt Adminrechte; die angezeigten Modellwerte sind keine Messdaten.

PDF.js: beiliegende unveränderte Vendor-Dateien, Lizenzhinweise im Verzeichnis custom_components/thermobuilder/www/pdfjs/.

Version: 1.1.7 (isolierter Teststand, keine Freigabe zur produktiven Nutzung).

## Änderungen 1.1.6

- Korrigiert die Höhe des eingebetteten HA-Panels (vorher nur 85 % der Fensterhöhe). Nutzt den verfügbaren sichtbaren Bereich in Desktop- und Mobilansicht. Die Browserprüfung und die bestehenden HA-Frontend-Prüfungen waren erfolgreich. Keine Modelländerung.

## Änderungen 1.1.7

- Anleitung für native und statische Karte korrigiert: eigener Unterordner für manuellen Export und passende Ressourcen-URL. Die native Karte benötigt keinen zusätzlichen Datei-Upload. Keine Berechnungs- oder Modelländerung.
