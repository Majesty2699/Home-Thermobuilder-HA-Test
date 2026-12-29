# ThermoBuilder für Home Assistant

**2D-/3D-Gebäudeplaner und digitaler Zwilling für Raumklima, Heizlast und Smart Home.**

> **Developer 1.1.54 · experimenteller HA-Teststand** – noch keine HA-Stable-Freigabe.

[**Aktuelle Vorabversion 1.1.54**](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/releases/tag/1.1.54) · [**Alle Versionen und Release Notes**](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/releases) · [Fehler melden](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/issues)

## Funktionen

- Maßstäbliche Grundrisse, Raumkonturen, Wände, Türen, Fenster, Heizkörper und Außenbereiche im Layout Builder.
- Raumweise modellierte Wärmebilanzen, U-Werte, Öffnungsflächen, Lüftung und Heizkörperauslegung mit expliziter Prüfung und Freigabe.
- Studio mit interaktiver 3D-Ansicht, Raumfokus, mehreren Darstellungsstilen, Messwerten, Fensterkontakten und optionaler 24-Stunden-Zeitachse.
- Native Home-Assistant-Integration: Sensorfunktionen ausdrücklich zuordnen, Modell lokal speichern, keine Geräte- oder Heizungssteuerbefehle.

Berechnungen sind Modellwerte, keine zertifizierte Norm-Heizlastberechnung oder unmittelbare Wärmestrommessung.

## Installation

1. Home Assistant **2026.12.0 oder neuer**; vor Änderungen den bisherigen Projektstand und bei Bedarf HA sichern.
2. Unter **Einstellungen → Marketplace → Aus Link hinzufügen** dieses [Repository](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test) als Integration hinzufügen.
3. Im Marketplace die Vorabversionen einbeziehen und eine nummerierte Version auswählen. Installieren, erforderlichen Core-Neustart bewusst durchführen, Browser vollständig neu laden.
4. Unter **Einstellungen → Geräte & Dienste → Integration hinzufügen** ThermoBuilder auswählen, sofern noch nicht eingerichtet. Der Planer ist für Administratoren verfügbar.
5. Mit dem neutralen Beispielmodell beginnen, anschließend eigene Planung laden und bewusst in HA speichern.

## Dashboard

Die Integration registriert die nativen Dashboardkarten automatisch; keine zusätzliche manuelle JavaScript-Ressource erforderlich.

| Ansicht | Kartentyp |
| --- | --- |
| Vollflächiges Studio (Layout Panel: eine Karte) | `custom:thermobuilder-dashboard-card` |
| 3D-Hausansicht und Aktivität | `custom:thermobuilder-live-card` |
| Wärmedaten und Raumwerte | `custom:thermobuilder-thermal-card` |

Beispiel für eine manuelle Karte:

```yaml
type: custom:thermobuilder-dashboard-card
```

Statische Exportkarten sind weiterhin möglich. Sie enthalten das eigene Projektmodell und dürfen nicht öffentlich geteilt werden. Weitere Hinweise: [frühere HA-Dokumentation](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/blob/50709f18dcc54e5e3d11b4b574357d1ace3517e0/README.md).

## Updates und Release-Kanäle

| Kanal | Bedeutung |
| --- | --- |
| Developer | Geprüfte Entwicklungspakete (aktuelle HA-Teststände) |
| Beta | Eingefrorener, intensiver getesteter Stand (geplant) |
| Stable | Freigegebener Produktivstand (für HA noch nicht verfügbar) |

Im [HA-Marketplace](https://www.home-assistant.io/integrations/marketplace/#keeping-installations-up-to-date) sind Vorabversionen nur bei entsprechender Einstellung für die Aktualisierung vorgesehen. GitHub zeigt sie im [Releasearchiv](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/releases), auch wenn die Startseite rechts noch keine Stable-Version hervorhebt. Ein eigener fein abgestufter Kanal-Wähler ist geplant. Updates, Projektformatmigrationen und Neustarts erfolgen nicht ohne die jeweils erforderliche Benutzeraktion.

Änderungen und Prüfergebnisse sind in den einzelnen Releases beschrieben, nicht in der Projektstartseite. Historische Hinweise sind weiterhin in der [bisherigen Dokumentation vom Stand 1.1.53](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/blob/50709f18dcc54e5e3d11b4b574357d1ace3517e0/README.md) erhalten.

## Datenschutz und Lizenz

Keine echten Wohnungen, Zugangsdaten, Nutzerprojekte, Sensorzuordnungen oder Entwicklungs-Tests im veröffentlichten HA-Testpaket. Keine Telemetrie oder externe Laufzeit-CDN. Persönliche Projektdaten bitte nicht öffentlich in Issues hochladen.

ThermoBuilder soll für private Nutzung kostenlos bleiben. Das Lizenzkonzept für den eigenen Kern, mögliche kommerzielle Lizenzen und eine separat lizenzierte Add-on-Schnittstelle wird vorbereitet; dies ist keine neue Lizenzvergabe. Drittanbieter-Lizenzen bleiben unverändert: [Three.js](custom_components/thermobuilder/www/three/LICENSE) und [PDF.js](custom_components/thermobuilder/www/pdfjs/LICENSE), weitere Lizenzhinweise in den jeweiligen Bibliotheksordnern.
