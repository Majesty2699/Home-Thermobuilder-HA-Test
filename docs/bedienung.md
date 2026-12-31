# Bedienung und Projektverwaltung

## Layout-Arbeitsansichten (Dev in Entwicklung)

- Grundriss: lichte Raum- und Wandgeometrie, Maße, Konturen und Anschlüsse.
- Objekte: Fenster, Türen, Glasfelder, Heizkörper, andere Bauteile sowie ihre Positionen und Sensorzuordnungen.
- Thermo: U-Werte, Temperaturen, Lüftung, Referenzbereiche, Leistung und Wärmebilanz; die globale Berechnung befindet sich links.
- Prüfung & Freigabe: raumweiser Fortschritt, bestätigte Öffnungsmaße und Heizkörper-Nenndaten, Konflikte, offene Eingaben, gezielte Sprünge und ausdrücklich zu bestätigende Sperren.

Die Arbeitsansicht trennt die Bedienfelder, nicht das Projekt. Umschalten ändert weder die ausgewählte Geometrie noch den gespeicherten Grundriss. Die Kameraansichten 2D/3D sind separat.

## Planen

- Räume als Rechtecke oder freie Kontur zeichnen; lichte Innenmaße und Wandstärken getrennt eingeben. Teilräume, einrastende Gegenwände und Schachtaussparungen fachlich prüfen. Maßsperren, Undo/Redo und wiederverwendbare Vorlagen helfen bei der Geometrie.
- Bauteile aus der Palette auf eine Wand setzen. Abstände und Breiten numerisch in m oder cm bearbeiten. Fenstergruppen, Pfosten/Riegel, feste Glasfelder und Flügel getrennt bearbeiten; opake Felder sind keine Glasflächen. Türen: Einbauebene, Anschlag und Öffnungsrichtung separat.
- 2D: Mausrad zoomt, rechte oder mittlere Maustaste verschiebt, Klick wählt aus. 3D: Mausrad zoomt, linke Maustaste dreht, rechte/mittlere verschiebt. In der direkten Bauteilansicht können auswählbare Profile oder Objekte bewegt werden; Maß- und Geometriesperren beachten.

## Heizlast und Freigabe

1. Raumform, lichte Maße und angrenzende Wände prüfen; Geometrie bestätigen und sperren.
2. Objektpositionen und Maße aller Bauteile bestätigen und separat sperren (ab Developer 1.1.62). U-Werte und Referenztemperaturen für Wände, Boden, Decke und Fenster angeben. Teilflächen werden separat gerechnet; Öffnungen reduzieren die Wandrestfläche.
3. Lüftungsmodell und Heizkörper-Nenndaten prüfen. Ein Detail-U-Wert ersetzt den pauschalen Wert. Nennleistung und Exponent sind Modellparameter, keine Messdaten.
4. Thermo bestätigen und sperren, wenn Geometrie und Objekte bereits gesperrt sind. Bei einem älteren Projekt zunächst den ausdrücklichen Dialog „Dreistufige Prüfung aktivieren“ verwenden. Die Geometriefreigabe bleibt erhalten; Objekt- und Thermofreigaben werden neu geprüft. In HA jede notwendige Entsperrung separat speichern und Bestätigung abwarten. Raumweise Wärmebilanz und Wärmepfeile werden erst bei vollständigen, plausiblen, freigegebenen Eingaben angezeigt. Gesamtberichte erst bei vollständigem Projekt.

## Studio und Home Assistant

Studio zeigt die Hausübersicht zunächst außen und wechselt bei Raumfokus oder Annäherung fließend nach innen. In den Szeneneinstellungen zwischen Auto, Innen und Außen wechseln. Unter Gebäude & Umgebung eine schematische Vorlage (Ein-, Mehrfamilien- oder Hochhaus) wählen; Anzahl und Lage der Geschosse sowie Umgebungselemente bewusst bearbeiten. Die Umgebung ist eine private, projektbezogene Ansicht, keine thermische Gebäudeerweiterung. Im HA-Studio wird sie nach Speicherbestätigung geräteübergreifend im Ansichtsprofil gespeichert. Eine frühere rein lokale Umgebung kann bei fehlendem HA-Eintrag ausdrücklich geprüft und übernommen werden. Standalone bleibt die Einstellung lokal. Studio zeigt nur die Messansichten der tatsächlich zugeordneten Rollen; fehlende oder ungültige Werte zugeordneter Sensoren werden nicht ersetzt. Ein Klick wählt einen Raum aus, Doppelklick öffnet seine Details. Zuordnungen je Raum und Objekt ausdrücklich wählen und speichern; optional nicht vorgesehene Funktionen erzeugen keine fehlende-Sensor-Warnung. Zugeordnete, ungültige Zustände bleiben erkennbar. Siehe [HA-Installation](ha-installation.md).

## Projekte, Import und Sicherungen

- JSON-Export für die eigene Planung lokal sichern; keine Projektdateien in Git.
- Ausgewählte NeoPlan3D-Exporte und PDF-/Bildgrundrisse sind als Planungshilfen importierbar. Importhinweise und Maße überprüfen; thermische Daten und Sensorzuordnungen werden nicht geraten.
- Formatänderungen müssen ausdrücklich bestätigt werden. Vor Migration oder Kanalwechsel die bisherige JSON-Datei sichern, um den vorherigen Stand wiederherstellen zu können. [Projektformat und Migration](../PROJECT_FORMAT.md).

### Tageslauf (HA-Sonne & Wetter)

Im Layout unter Nordausrichtung geografisch Nord relativ zur Planoberkante setzen. In Studio → HA-Zuordnung → Wetter und Sonnenstand eine Wetterentität und die Sonnenentität ausdrücklich auswählen und privat speichern. Die Ansicht Tageslauf verwendet die von HA für die konfigurierte Position und den jeweiligen Zeitpunkt gelieferten Höhen- und Azimutwerte. Im Verlauf bleiben Sonnenstand und Wetter die Werte des gewählten Recorder-Zeitpunkts, nicht der aktuellen Uhrzeit. Die realistische WebGL-Beleuchtung berücksichtigt den Sonnenwinkel, gemeldete Bewölkung oder ausdrücklich als Modellannahme gedämpftes Licht anhand des Wetterzustands; weiche Lichtübergänge ändern keine Geometrie. Bei fehlender Orientierung oder Azimut kein gerichteter Schatten; bei fehlendem Sonnenstand neutrales diffuses Licht und Hinweis. Nacht ohne direkten Sonnenschatten. SVG-Fallback zeigt schematischen Himmel statt erfundener physischer Schatten. Die Tageslaufansicht speichert sich wie die übrigen Stile als persönliche Browserpräferenz.

### Badheizkörper

Für exakt gemessene Höhe und Breite sind 36 Größen aus Purmo Flores/Flores M und Santorini M hinterlegt. Im Layout Herstellerreihe auswählen, dann QN, Exponent und Bautiefe ausdrücklich übernehmen; der Rückseitenabstand bleibt erhalten. Bei nicht aufgeführter Größe oder anderer Oberfläche manuell eingeben. QN gilt für den kompletten Heizkörper, 75/65/20 °C, EN 442. Keine Interpolation. Die Nennwerte stammen aus [Purmo Technische Spezifikation Badheizkörper 1/2025](https://www.purmo.com/public/prod/bcd2c0f2-6156-46c6-99cd-ddcde7354507/17740/44cdf737d58b79b2d5ccb7176b106c64/de-de-files-p_tec_bad-hk_1-2025_de_241201_web.pdf), S. 40 und 50, lackierte Standardausführung.

### Maßketten prüfen

Bei numerischer Wandlänge, Wandversatz, Dicke oder angrenzender Wandlänge zeigt der Planer vor dem Speichern die betroffenen Räume, Wandabschnitte, gemeinsamen Kontaktflächen in m² und bewegten Bauteile. Bestätigte Räume und Konflikte stehen zuerst; bei gesperrten unzulässigen Änderungen wird der Entwurf zurückgewiesen. Ziehen mit Folgen für andere Raummaße oder bestätigte Nachbarn fordert ebenfalls Bestätigung. Verwerfen erhält das Projekt exakt; eine inzwischen geänderte Revision verlangt erneute Vorschau. Die Bestätigung ersetzt keine gegebenenfalls nötige Formatmigration oder Wärmeprüfung.

### Studio-Startansicht (Developer 1.1.63)

Beim Öffnen startet die Hausübersicht außen und mit der gespeicherten Startperspektive. Die Präsentation wechselt verfügbare Messansichten nach zehn Sekunden Inaktivität; Bedienung hält die aktuelle Ansicht, bewusstes Ausschalten bleibt auf diesem Browser gespeichert. Unter **Einstellungen → Startperspektive** kann die Blickrichtung mit Winkel und Neigung gewählt und ausdrücklich gespeichert werden. In Home Assistant wird nur das private, projektbezogene Ansichtsprofil gespeichert; andere Geräte und die native Karte übernehmen es beim nächsten Öffnen. Ohne unterstütztes Backend bleibt die Einstellung lokal. Die Wärmeplanung und der Grundriss bleiben unverändert. Ohne zugeordnete Messdaten erscheinen keine erfundenen Sensorwerte; ein gültiger Standort und Nordrichtung sind Voraussetzung für den astronomischen Tagesverlauf.
