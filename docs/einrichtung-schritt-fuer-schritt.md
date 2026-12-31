# Mit ThermoBuilder starten

Du brauchst weder ein Home-Assistant-System noch Vorkenntnisse in Heizlastberechnungen, um einen Grundriss zu zeichnen. Miss zuerst die lichten Innenmaße, also die Abstände zwischen den Innenflächen der Wände.

## Einen ersten Raum selbst zeichnen

1. Im Layout Builder über **Einrichtungsassistent → Gebäude → Neues leeres Projekt** eine eigene leere Planung anlegen und den Wechsel ausdrücklich bestätigen. Anschließend **Grundriss → Rechteck ziehen** wählen. In einer freien Stelle des Grundrisses ein Rechteck aufziehen (zum Üben etwa 4 × 3 m).
2. Den Raum anklicken, im rechten Bereich einen Namen vergeben, die lichte Länge/Breite sowie Raumhöhe kontrollieren. Die Wandstärke separat angeben. Wenn du dich vertan hast, kannst du **Rückgängig** wählen.
3. Unter **Objekte** ein Fenster, eine Tür oder einen Heizkörper auswählen und an einer Wand platzieren. Objekt anklicken und Größe, Abstand vom Wandanfang und Unterkante anpassen.
4. Über **Einrichtungsassistent** jederzeit die nächsten Schritte öffnen. Für Nicht-Rechtecke ist im Grundriss die **Freie Kontur** verfügbar. Klicke nacheinander auf die Ecken; ein Klick auf den Startpunkt schließt die Kontur.

Der vorinstallierte Beispielraum ist nur ein Muster, kein echter Datensatz. Für eine reale Planung ein eigenes Projekt anlegen oder laden.

## Sechs Schritte am Beispielhaus üben

[Einrichtungsübung herunterladen](beispielhaus/Beispielhaus-Sonnenblick-Uebung.json) und in Layout Builder über **Projekt laden** öffnen. Das ist eine separate Übungsdatei im Projektformat 12. Sie basiert auf dem fiktiven Beispielhaus Sonnenblick aus der README. Alle Maße, U-Werte und Heizkörperwerte stammen aus diesem neutralen Beispiel; **keine Freigabe ist bereits bestätigt**. Keine tatsächlichen Messwerte oder HA-Zuordnungen werden vorausgesetzt.

| Schritt | Aufgabe | Was du danach siehst |
| --- | --- | --- |
| 1 Gebäude | Raumübersicht prüfen, Nordrichtung bei Bedarf festlegen | Grundriss und 3D-Ansicht |
| 2 Grundriss | Raumform, lichte Maße, Höhe und Wandstärken überprüfen. Über den konkreten Prüfpunkt zur Raumkontur springen, erst dann bestätigen. | Bestätigte Raumkonturen, getrennt von Objekten und Thermo |
| 3 Objekte | Fenster, Türen und Heizkörper nacheinander anklicken und Maße/Position überprüfen. In **Prüfung & Freigabe** können geprüfte Objektpositionen des Raumes gemeinsam bestätigt werden. | Objektpositionen bestätigt; Nenndaten noch nicht bestätigt |
| 4 Thermo | U-Werte, Referenztemperaturen, Lüftung und QN/n der Heizkörper prüfen. Unbekannte Werte offen lassen, Beispielannahmen als solche einordnen. | Konkrete offene Wärmedaten und Heizlast-Prüfpunkte |
| 5 Home Assistant (freiwillig) | Für die Übung überspringen. Im eigenen Projekt können vorhandene Sensoren oder Thermostatverweise im Studio zugeordnet werden. | Ohne HA keine erfundenen Live-Messwerte |
| 6 Prüfung & Freigabe | Je Raum in dieser Reihenfolge Geometrie, Objekte und Thermo bestätigen beziehungsweise sperren. Der Assistent springt zu offenen Angaben. | Erst vollständig freigegebene Räume erhalten eine freigegebene Heizlast. |

Die fertige [Beispielhaus-Datei](beispielhaus/Beispielhaus-Sonnenblick.json) ist die ältere, vollständig geprüfte Musterdatei für einen direkten Blick auf die Wärmebilanz; für die Übung verwende die getrennte, offene Variante. Das Übungshaus hat 70,90 m² beheizte Fläche. Werden alle bereitgestellten Modellannahmen überprüft und die Freigaben vollständig ausgeführt, entspricht das Ergebnis des Modellansatzes etwa 2,65 kW bei −9,4 °C. Das ist keine Normberechnung und keine Messung.

## Studio ausprobieren

Öffne **Zum Studio**. Klicke einen Raum an, um ihn näher anzusehen. Die Ereignisübersicht zeigt nur vorhandene relevante Zustände; ohne Home Assistant bleiben echte Ereignisse und Messwerte unbekannt. Die Demo-Ansicht nutzt ausdrücklich simulierte Werte. In **Einstellungen** lassen sich Startperspektive, Darstellung und verfügbare Farbskalen wählen.

![Studio-Tageslicht am fiktiven Beispielhaus, simulierte Messwerte](beispielhaus/studio-tageslicht.png)

Die Beispielbilder zeigen den echten Renderer der früheren Demo-Version. Kurze Bildschirmaufnahmen der neuen geführten Einrichtung und des Grundrissaufbaus folgen nach der Browser-Abnahme dieser Version.
