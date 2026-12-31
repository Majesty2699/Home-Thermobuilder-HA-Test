# Öffentlicher Test von ThermoBuilder

Die erste öffentliche Stable-Ausgabe ist der reguläre Installationskanal. Das bedeutet nicht, dass die Software bereits in allen Gebäude- und HA-Konfigurationen erprobt oder fehlerfrei ist. Das Ziel ist, die Nutzung neben den automatischen Tests mit freiwilligen Rückmeldungen zu verbessern.

## Sicher anfangen

1. Bestehende eigene Projekte separat exportieren und sichern; mit dem [neutralen Beispielhaus](beispielhaus/Beispielhaus-Sonnenblick.json) beginnen.
2. [Installationsanleitung](ha-installation.md) und Projektformat beachten. Keine produktive Heizungsregelung allein auf Modellwerte stützen.
3. Grundriss, Objekte und Wärmedaten schrittweise prüfen; ohne vollständige Daten kann keine vollständige Wärmebilanz entstehen. Wärmebedarfswerte sind Modellwerte, keine Messung oder zertifizierte DIN-Normberechnung.
4. Live-Sensoren, Speichern, Neuladen und Darstellung auf verschiedenen Geräten ausprobieren. Fehlende Messwerte sind nicht mit 0 gleichzusetzen.
5. Fehler mit Version, Gerät, Reproduktionsschritten, erwartetem und tatsächlichem Verhalten [als Issue melden](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/issues/new/choose). Persönliche Daten und Grundrisse gehören nicht in öffentliche Meldungen.

## Wie Meldungen bearbeitet werden

Wir erfassen reproduzierbare Fehler als eigenständige Aufgaben, suchen die Ursache und schreiben einen Regressionstest. Danach prüfen wir gemeinsame Datenhaltung, Modulgrenzen, fachliche Logik und bestehende Nutzerabläufe. Fehlerkorrekturen werden erst nach dem Release-Gate veröffentlicht. Bekannte Einschränkungen stehen in der [Roadmap](../ROADMAP.md) und den Release-Notizen.
