# ThermoBuilder

**Ein lokal betriebener 2D-/3D-Gebäudeplaner für raumweise Wärmebilanzen und die Visualisierung von Home-Assistant-Messdaten.**

[Bedienung](docs/bedienung.md) · [Home Assistant](docs/ha-installation.md) · [Architektur](docs/architekturstandard.md) · [Roadmap](ROADMAP.md) · [Changelog](CHANGELOG.md)

**Beta 1.2.0 — öffentliche Testversion unter GPL-3.0.** ThermoBuilder ist kostenlos und offen für freiwillige Mit-Tests und Beiträge. Stable folgt separat erst nach weiterer Praxis- und Qualitätsprüfung. Die Modellrechnung ist nicht DIN-zertifiziert. Bitte zunächst das neutrale Beispielprojekt verwenden: [Öffentlich mit-testen](docs/oeffentlicher-test.md) · [Fehler melden](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/issues/new/choose).

## Beispielhaus Sonnenblick

![Beispielhaus Sonnenblick – maßstäblicher Grundriss und 3D-Innenansicht](docs/beispielhaus/thermobuilder-beispielhaus.svg)

Das fiktive, eingeschossige Beispielhaus zeigt die Arbeitsweise von ThermoBuilder: sechs beheizte Räume mit insgesamt 70,90 m², Fenster, Türen, Heizkörper, dezentrale Lüftung und eine Südterrasse. Die Beispielrechnung ergibt eine modellierte Auslegungs-Heizlast von 2,65 kW bei −9,4 °C Außentemperatur. Alle Maße und thermischen Kennwerte sind frei gewählte Beispielannahmen, keine Messdaten oder Normauslegung.

**Ausprobieren:** [Beispielprojekt herunterladen](docs/beispielhaus/Beispielhaus-Sonnenblick.json), im Layout Builder auf „Projekt laden“ klicken und die JSON-Datei auswählen. Das Beispiel benötigt Developer 1.1.60 oder einen kompatiblen neueren Stand (Projektformat 10). Die Geometrie und Wärmedaten sind im Beispiel als geprüft angelegt. Zum Bearbeiten können die jeweiligen Daten im Planer entsperrt werden. Das Modell enthält keine Home-Assistant-Zuordnungen und kann unabhängig von Home Assistant verwendet werden.

**Schritt für Schritt lernen:** [Einrichtungsübung im Projektformat 12](docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json) mit absichtlich offenen Freigaben und [Anleitung für den Einrichtungsassistenten](docs/einrichtung-schritt-fuer-schritt.md).

| Planung | Visualisierung |
| --- | --- |
| [Maßstäblicher Grundriss](docs/beispielhaus/01-grundriss.svg) | [3D-Innenansicht](docs/beispielhaus/02-3d-innenansicht.svg) |
| [Modellierte Wärmeströme](docs/beispielhaus/03-waermestroeme.svg) | [3D-Neonvorschau](docs/beispielhaus/04-neon.svg) |

**Studio-Ansichten (simulierte Messwerte)**

| Neon | Tageslicht · Temperatur |
| --- | --- |
| ![Studio Neon, Beispielhaus mit simulierten Temperaturen](docs/beispielhaus/studio-neon.png) | ![Studio Temperaturfarben, fiktives Beispielhaus](docs/beispielhaus/studio-tageslicht.png) |

Weitere echte Studio-Ansichten: [Luftfeuchtigkeit](docs/beispielhaus/studio-feuchte.png) · [Wärmeströme](docs/beispielhaus/studio-waermestroeme.png) · [Sonnen- und Mondbahn](docs/beispielhaus/studio-tageslauf-himmel.png) (simulierter Beispielstandort Greenwich).

*Alle Abbildungen wurden mit dem echten ThermoBuilder-Renderer beziehungsweise im lokalen Studio in einer isolierten Demo-Sitzung erzeugt. Die Studio-Messwerte und Sensorzuordnungen sind simuliert. Das herunterladbare Modell enthält bewusst keine Home-Assistant-Zuordnungen, privaten Grundrisse oder Messdaten.*

## Was kann ThermoBuilder?

| Arbeitsbereich | Funktionen im Entwicklungsstand |
| --- | --- |
| Layout Builder | Maßstäbliche 2D-Grundrisse, freie Raumkonturen, Wandstärken, Türen, Fenster, Heizkörper, Außenbereiche und 3D-Ansicht. |
| Thermische Planung | Raumweise U-Werte, Fenster-Teilflächen, angrenzende Referenztemperaturen, Lüftung, Heizkörperkennlinien und berechnete Wärmebilanzen. |
| Prüfung & Freigabe | Geometrie, Objekte und Wärmedaten in dieser Reihenfolge prüfen und separat sperren (dreistufige Prüfung ab Format 12). Unvollständige Räume liefern keine scheinbar gültigen Ergebnisse. |
| Studio | Interaktive Haus- und Raumansichten mit automatisch fließendem Außen-/Innenwechsel, konfigurierten Messrollen, optionaler Zeitachse und mehreren 3D-Stilen. Gebäudevorlagen und individuell gestaltbare, lokal gespeicherte schematische Umgebung. |
| Home Assistant | Experimentelle native Integration und Dashboardkarten, explizite Sensorzuordnungen und private Modellspeicherung. Keine Geräte-Steuerbefehle. |

Die Berechnung ist eine stationäre Modellnäherung (U · A · ΔT, Lüftungs- und Heizkörpermodell), keine zertifizierte DIN-Heizlastberechnung oder unmittelbare Wärmestrommessung. Siehe [Modellgrenzen](docs/thermal-validation.md).

## Schnellstart

1. Node.js und Git installieren; den gewünschten Branch in einem separaten Arbeitsordner auschecken oder mit GitHub Desktop klonen.
2. Unter Windows die entsprechende Startdatei ausführen. Der lokale Server bindet ausschließlich an Loopback (`127.0.0.1`); keine Cloud-Datenbank oder Portfreigabe erforderlich.
3. Mit dem neutralen Beispiel starten oder die eigene Projekt-JSON bewusst laden. Eigene Projekte separat sichern; nur Programmcode in Git aufnehmen.

| Kanal | Branch | Startdatei | Lokaler Port |
| --- | --- | --- | --- |
| Stable | `main` | `Start_ThermoPlan.cmd` | 8766 |
| Beta | `beta` | `Start_ThermoBuilder_Beta.cmd` | 8767 |
| Developer | `developer` | `Start_ThermoBuilder_Dev.cmd` | 8768 |

Die Startdateien und der lokale Updater prüfen ausschließlich ihren zugehörigen Kanal. Bei lokalen Änderungen oder Konflikten werden keine Dateien überschrieben. Ohne Server kann der generierte Planer direkt über `index.html` geöffnet werden.

## Home Assistant

<!-- ha-marketplace:exclude-start -->
[![Im Home-Assistant-Marketplace öffnen](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Majesty2699&repository=Home-Thermobuilder-HA-Test&category=integration)

Alternativ: In Home Assistant **Einstellungen → Marketplace → Aus Link hinzufügen** wählen und `https://github.com/Majesty2699/Home-Thermobuilder-HA-Test` eintragen. Dazu einmalig GitHub mit dem Marketplace verbinden. [Offizielle Anleitung](https://www.home-assistant.io/integrations/marketplace#custom-repositories).
<!-- ha-marketplace:exclude-end -->

Die native Integration befindet sich in `custom_components/thermobuilder/`. Sie wird experimentell als HA-Teststand veröffentlicht; noch keine allgemeine Stable-Freigabe. Die Installation ist aus dem bestehenden [HA-Test-Repository](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test) möglich.

- Installation, Dashboardkarte und Einrichtung: [HA-Installationsanleitung](docs/ha-installation.md).
- Marketplace-Updates und Frontend-Neuladen: [HA-Marketplace](docs/ha-marketplace.md).
- Persönliche Projekte und Sensordaten bleiben lokal in HA. Die manuell exportierte statische HA-Karte enthält das eigene Modell und gehört nicht ins Repository.

## Architektur und Dateistruktur

| Bestandteil | Aufgabe |
| --- | --- |
| `core.js` | Geometrie, thermisches Rechenmodell, fachliche Validierung und SVG-Projektion |
| `ui.js`, `index-template.html` | Layout Builder und Bedienlogik |
| `studio/` | Studio-Ansicht, Sensorzuordnungen, Verlauf und Präsentation |
| `custom_components/thermobuilder/` | Python-/HA-Adapter und generierte Frontend-Runtime |
| `tools/`, `tests/` | Entwicklerwerkzeuge und automatisierte Prüfungen |
| `docs/` | Fach-, Bedienungs-, Architektur- und Release-Dokumentation |

Die Struktur wird schrittweise nach dem [Architekturstandard](docs/architekturstandard.md) in Model, Services, Adapter, Validierung und Views überführt. Der [Entwicklungsleitfaden](docs/entwicklung.md) beschreibt Build, Tests und Freigabe.

## Releases und Mitarbeit

- **Developer:** geprüfte Entwicklungspakete; in der aktuellen Stabilisierungsphase 15 eigenständige Struktur-, System- oder Fehlerkorrekturen je Patch.
- **Beta:** eingefrorener, vollständig getesteter Developer-Stand.
- **Stable:** ausdrücklich freigegebener Beta-Snapshot; kein ungeprüfter Dev-Code.

Das öffentliche HA-Repository ist das alleinige Hauptrepo. `developer` enthält aktive Entwicklung, Quellen und neutrale Tests. `main` enthält freigegebene Beta-/Stable-Stände ohne Entwickler-Tests. Dev und Beta werden als GitHub Pre-Release veröffentlicht, Stable als reguläres Release. Versionsschema X.Y.Z: X Stable-Generation, Y Beta-Zyklus, Z laufende Developer-Ausgabe; nächste Beta erhöht Y und setzt Z auf 0, nächste Stable erhöht X und setzt Y/Z auf 0. Home Assistant unterscheidet Stable von Vorabversionen (Beta und Dev). Ein eigener Update-Kanal-Wähler für die gezielte Anzeige des passenden Releases ist geplant. Numerische Bestandsreleases bleiben unverändert; die Version im HA-Manifest stimmt mit dem jeweiligen Release-Tag überein. Eine Stable-Freigabe des lokalen Planers ist nicht automatisch eine Stable-Freigabe der HA-Integration.

Aktuelle Änderungen stehen ausschließlich im [Changelog](CHANGELOG.md), offene Aufgaben in der [Roadmap](ROADMAP.md). Ein Fehlerbericht sollte die Version, reproduzierbare Schritte und erwartetes Verhalten enthalten – bitte ohne echte Sensor-IDs, Wohnungspläne oder Zugangsdaten.

## Datenschutz und Lizenz

ThermoBuilder benötigt für die lokale Planung keine Registrierung. HA-Zuordnungen werden nur nach ausdrücklicher Auswahl gespeichert; Messwerte ohne gültige Quelle bleiben unbekannt. Projektdateien und HA-Daten sind von Code und Testdaten getrennt.

**Open Source: [GNU General Public License, Version 3 (GPL-3.0-only)](LICENSE).** ThermoBuilder ist kostenlos nutzbar, auch gewerblich. Der eigene Kern darf unter den GPL-Bedingungen genutzt, verändert und weitergegeben werden. Wer eine geänderte Kernversion weitergibt, muss den entsprechenden Quelltext unter den GPL-Bedingungen zugänglich machen. Eigene unabhängige Inhalte bleiben davon unberührt. Die mitgelieferten Bibliotheken und Schriften behalten ihre [jeweiligen Original-Lizenzen und Quellen](THIRD_PARTY_NOTICES.md). Siehe [Lizenz- und Copyright-Hinweise](COPYRIGHT.md).

**Freiwillige Unterstützung:** Eine finanzielle Unterstützung ist willkommen, aber weder für die Installation noch für Funktionen erforderlich. Ein offizieller Unterstützungslink wird hier ergänzt, sobald ein verifizierter Zahlungsweg eingerichtet ist. Auch Fehlerberichte, Dokumentationsverbesserungen und Codebeiträge helfen dem Projekt.
