# ThermoBuilder für Home Assistant

**2D-/3D-Gebäudeplaner und digitaler Zwilling für Raumklima, Wärmeplanung und Smart Home.**

ThermoBuilder verbindet die maßstäbliche Planung einer Wohnung oder eines Gebäudes mit einer nachvollziehbaren raumweisen Wärmebilanz und aktuellen Home-Assistant-Messdaten. Die Planung und Datenhaltung erfolgen lokal.

[Versionen und Änderungen](https://github.com/Majesty2699/Smarthome-Thermobuilder/releases) · [Fehler melden](https://github.com/Majesty2699/Smarthome-Thermobuilder/issues/new/choose) · [Mitentwickeln](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/CONTRIBUTING.md)

## Beispielhaus Sonnenblick

![Fiktives Beispielhaus: Grundriss und 3D-Innenansicht](https://raw.githubusercontent.com/Majesty2699/Smarthome-Thermobuilder/beta/docs/beispielhaus/thermobuilder-beispielhaus.svg)

Das neutrale Beispielprojekt zeigt, wie Grundrisse, Bauteile und Wärmeplanung zusammenhängen. Alle Maße und Kennwerte sind Beispielannahmen; es enthält keine privaten Grundrisse, Messwerte oder Home-Assistant-Zuordnungen.

- [Beispielprojekt](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/docs/beispielhaus/Beispielhaus-Sonnenblick.json)
- [Einrichtungsübung](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json)
- [Schritt-für-Schritt-Anleitung](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/docs/einrichtung-schritt-fuer-schritt.md)

## Was kann ThermoBuilder?

| Bereich | Beschreibung |
| --- | --- |
| Grundriss | Maßstäbliche Räume, freie Konturen, Wandstärken, Außenbereiche und interaktive 3D-Ansicht. |
| Objekte | Fenster, Türen, Heizkörper, Lüftung und zugehörige Maße. |
| Thermo | Raumweise U-Werte, Referenztemperaturen, Lüftung, Heizkörperkennlinien und modellierte Wärmebilanzen. |
| Prüfung | Geometrie, Objekte und Wärmedaten schrittweise prüfen und getrennt freigeben. |
| Studio | 3D-Hausansicht, Raumfokus, Klima- und Wärmedarstellung, Tageslicht und optionaler Zeitverlauf. |
| Home Assistant | Explizite Sensorzuordnungen, native Dashboardkarten und lokale Modellspeicherung. Keine Geräte-Steuerbefehle. |

Die Berechnungen sind Modellnäherungen, keine zertifizierte DIN-Heizlastberechnung oder unmittelbare Wärmestrommessung. Fehlende Messwerte werden nicht als echte Werte ausgegeben.

## Installieren

> **Aktuell verfügbar: [Beta 1.2.0](https://github.com/Majesty2699/Smarthome-Thermobuilder/releases/tag/1.2.0)** – öffentliche Testversion. Eine Stable-Version wurde noch nicht freigegeben.

<!-- ha-marketplace:exclude-start -->
[![In Home Assistant aus Link hinzufügen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Majesty2699&repository=Smarthome-Thermobuilder&category=integration)
<!-- ha-marketplace:exclude-end -->

1. Home Assistant öffnen und das Repository über **Einstellungen → Marketplace → Aus Link hinzufügen** als Integration hinzufügen.
2. Vorabversionen einbeziehen und eine aktuelle **Beta** auf der [Release-Seite](https://github.com/Majesty2699/Smarthome-Thermobuilder/releases) auswählen.
3. Integration installieren, den erforderlichen Home-Assistant-Neustart bewusst durchführen und den Browser neu laden.
4. Über **Einstellungen → Geräte & Dienste → Integration hinzufügen** ThermoBuilder einrichten.

Weitere Hinweise: [Home-Assistant-Installation](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/docs/ha-installation.md). Eine offizielle Katalogaufnahme ist noch nicht erfolgt.

## Release-Kanäle

| Kanal | Zweck |
| --- | --- |
| Beta | Öffentliche, geprüfte Testversionen; Rückmeldungen willkommen. |
| Stable | Für den regulären Einsatz vorgesehen, derzeit noch nicht freigegeben. |
| Developer | Entwicklungsstände zum gezielten Testen einzelner Änderungen. |

Die aktuellen Versionen und konkreten Änderungen stehen in den [GitHub-Releases](https://github.com/Majesty2699/Smarthome-Thermobuilder/releases) und im [Changelog](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/CHANGELOG.md). Der oben verlinkte Beta-/Stable-Stand wird bei jeder Freigabe aktualisiert.

## Dashboard

| Ansicht | Kartentyp |
| --- | --- |
| Studio | `custom:thermobuilder-dashboard-card` |
| 3D-Hausansicht und Aktivität | `custom:thermobuilder-live-card` |
| Wärmedaten und Raumwerte | `custom:thermobuilder-thermal-card` |

## Mitmachen

ThermoBuilder wird offen entwickelt. Die veröffentlichte Beta steht unter der [GNU GPL-3.0](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/LICENSE). Fehlerberichte, reproduzierbare Testfälle, Ideen und Beiträge zur Entwicklung sind willkommen. Die Nutzung ist kostenlos; Unterstützung ist freiwillig.

- [Issues](https://github.com/Majesty2699/Smarthome-Thermobuilder/issues)
- [Entwicklungsrichtlinien](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/CONTRIBUTING.md)
- [Architektur](https://github.com/Majesty2699/Smarthome-Thermobuilder/blob/beta/docs/architekturstandard.md)

Bitte keine echten Wohnungsskizzen, Zugangsdaten, IP-Adressen, persönlichen Sensordaten oder andere private Informationen in Issues oder Pull Requests veröffentlichen.
