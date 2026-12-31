# Interne Architektur und Einsteiger-Bedienung

## Ausgangslage (Developer 1.1.64)

Exakter Ausgangspunkt: Tag 1.1.64, Git `d59fca1cfb72f36dc44e9e29482ee62cb96f3043`. Der vorhandene Architekturgraph zählt 135 Knoten, 255 statische Kanten; keine statische Import-/Reexport-Schleife bei der DFS-Prüfung. Das belegt **nicht**, dass es zur Laufzeit keine Kopplung gibt. Die größten Quellmodule sind `core.js` (316.905 Byte), `ui.js` (247.912 Byte), `studio/main.mjs` (138.595 Byte), `studio/scene.mjs` (50.152 Byte). `studio/main.mjs` besitzt 22 ausgehende statische Abhängigkeiten, `studio/scene.mjs` 12.

Konkrete Kopplungen:

- `ui.js` `render` berechnet die Wärmebilanz erneut und baut sämtliche globalen Optionen, Raumliste, Inspektor, Vorlagen und beide Ansichten neu auf. `selectRoom`, `selectWall`, `selectComp` rufen denselben Ablauf auf, obwohl sie das Modell nicht verändern. Eingabeentwürfe können beim Auswählen eines Bauteils verschwinden.
- `radiatorControls` zeigt `rad-kind` in Objekte **und** Thermo. `disableRoomReviewFields` sperrt es in beiden Bereichen; `setRadiatorKind` ändert zugleich Bautiefe und Referenz/Nennwertbestätigung. `applyRadiatorReference` ändert bei Badheizkörpern zugleich die reale Objektgeometrie. Das ist eine Zuständigkeitsverletzung, keine bloße Darstellungsfrage.
- `roomReviewShape` in JS und `room_review_shape` in Python fassen physische und thermische Angaben teilweise wiederholt zusammen. Feldzuordnung im Inspektor basiert noch auf ID-Regeln, Überschriften-Heuristik und mehreren getrennten Sperrlisten. Änderungen müssen in mehreren Listen synchron nachvollzogen werden.
- Studio hat bereits erste getrennte Module für Modell, Messwerte, Zeitachse und Szene sowie persistente Overlay-Materialien. `scene.update` vergleicht aber Modell-/Ansichtszustände einschließlich serialisierten Komponenten-Live-Daten; Auswahl, Geometrie, Materialänderung, Warnung und Animation müssen weiterhin ausdrücklich als unterschiedliche Änderungsarten geführt werden.

## Zielarchitektur

| Schicht | Zuständigkeit |
| --- | --- |
| Model/shared | Geometrie, Objektkonstruktion, thermische Daten, Sensorzuordnungen als kanonische Daten. Keine GUI oder HA-Kommunikation. |
| Fachlogik/Validierung | Je Modul ein Vertrag aus Eingabe, geprüftem Änderungskandidaten, betroffenen Abhängigkeiten und begründeten Prüfpunkten. JS/Python mit gemeinsamen neutralen Referenzfällen. |
| Services/Adapter | Einheitlicher Modelländerungsdienst, Vorschau, Undo, Speicherung und HA-Bestätigung. Keine geometrische Berechnung oder DOM-Heuristik. |
| View/layout-planer | Grundriss für Raumkontur/Wände; Objekte für reale Maße, Position und physische Bauart; Thermo für thermische Eigenschaften und Leistungsreferenzen. Sensoranbindung eigenständig. Einrichtungsassistent navigiert zu realen Bedienelementen; er setzt keine Sperren. |
| View/shared / Studio | Gemeinsam genutzte Sichtmodelle für Werte, Farben, Warnungen und Auswahl. Renderadapter beziehen kanonische Geometrie lesend. |
| 3D-Renderer | Szenengeometrie bei echten geometrischen Änderungen aktualisieren; Kamera, Farboverlay, Auswahl, Animation, Licht und Labels getrennt. WebGL und SVG müssen bei gleichem Zustand semantisch dasselbe zeigen. |

## Etappen und Abnahmekriterien

1. Feld-/Befehlsschnittstellen nach Verantwortung extrahieren, zuerst Heizkörper: physischer Typ in Objekten, thermische Leistungsreferenz unabhängig in Thermo, keine heimliche Tiefen-/Positionsänderung. Tests für die drei Prüfsperren, HA-Bestätigung und echte Browserwege. Bestehende Daten nicht ohne Zustimmung migrieren.
2. Fenster-U-Vorgaben als separates Thermo-Fachmodul, globale Vorschau und explizite Übernahme; keine echte Geometrieänderung und kein Überschreiben bereits gesperrter Daten. Gleichbleibende U-Rechnung.
3. Nur relevante Einstellungen anzeigen. Standardbedienung mit sinnvollen Beschriftungen, fachlich begründeten Vorschlägen und Hinweisen unmittelbar am betroffenen Objekt. Erweiterten Bereich bewusst öffnen; keine doppelt vorhandenen Einstellungen und keine nicht anwendbaren Sensoroptionen. Geführter Ablauf Gebäude → Grundriss → Objekte → Thermo → HA → Prüfung, optional wieder aufrufbar. Kurze Hilfen und danach Videos mit neutralem Modell und tatsächlicher GUI.
4. Reine Selektion darf globale Formularfelder und nicht betroffene Berechnungsergebnisse nicht zurücksetzen. Bei Modelldaten-/Modus-/Messwertänderungen sicher neu berechnen. Sichtbare Ansichten bevorzugen; Geometrie- und Farbpuffer nicht bei bloßen Messwert-/Kamerawechseln erneuern.
5. Messen: getrennt Bauzeit, Modell-/Fachlogikzeit, DOM-/Szenenaktualisierung und Interaktionslatenz auf identischem neutralem Modell; Browser/WebGL/Desktop und Mobil-Browser später real bestätigen. Kein FPS-Versprechen aus einem Node-Test. Bestehende volle Qualitätsprüfung beibehalten, zusätzliche Nutzerabläufe aufnehmen, Architekturgraph je Freigabe und vor/nach Umbau vergleichen.

Die Überarbeitung erfolgt inkrementell in Developer. Der öffentliche Release wird erst nach vollständig bestandener Local-/CI-/Datenschutzprüfung freigegeben. Die bestehende Interoperabilität mit älteren Projekten und die Rechen-/Prüfqualität bleiben erhalten.

### Vertikaler Schnitt: Heizkörper
Bauart, Bautiefe und Montage sind Objektbefehle; QN, Exponent und Katalogreferenz sind Thermobefehle. Die Katalogreihe liest nur die vorhandenen Maße. Die Übernahme exakter Badheizkörper-Nennwerte darf deshalb weder die Bautiefe noch die Position oder deren Bestätigung verändern; die Katalog-Bautiefe ist bei Bedarf eine separate Objektaktion. Die gespeicherten Nenndaten werden bei einer Objektbearbeitung nicht gelöscht. Abweichende Bauart bzw. Maße werden als erneuter thermischer Prüfbedarf behandelt (JS und HA-Python). Format-12-Objektsperren bleiben bei der Referenzübernahme unverändert.
Noch nicht abgeschlossen: unabhängige Freigabestatus für alle drei Arbeitsbereiche, insbesondere die bestehenden Übergangsregeln und gemeinsame Wand-/Öffnungskontakte; manuelle Nennwertbestätigung ohne Referenz braucht einen eigenen nachvollziehbaren Prüfbezug. Die realen Browser-/HA-Prüfungen folgen vor Veröffentlichung.

### Ansichtsprofil und kompaktes Raum-Infomenü
Die private Ansichtspräferenz speichert jetzt Kamera, Temperaturfarbskala oder Raum-Thermostatverweise einzeln unter einer gemeinsamen Revision. Schreibzugriff erfordert genau ein Feld; das Backend erhält alle anderen bereits gespeicherten Werte, bestätigt die Revision, und das Studio wendet den neuen Wert erst bei passender Bestätigung an. Modell- und Sensorzuordnungsdaten bleiben unberührt. Keine stillen Fallback-Schreibvorgänge bei HA-Konflikten. Alte Kamera-Profile bleiben lesbar, lokale Projekte nutzen weiterhin den Browserspeicher.
Das kompakte Ereignisfenster verwendet nur reale Zustände des angezeigten Zeitpunkts und passende, aufgezeichnete Raumereignisse. Nicht zugeordnete optionale Sensoren gelten nie als offline. Der Thermostatverweis ist ein bewusst hinterlegter interner HA-Dashboard-Ansichtspfad, keine nachgebaute Karte und keine automatische Installation. Navigation ist auf einen vom Backend bestätigten Raumverweis beschränkt. Auf schmalen Geräten wird das Ereignisfenster unter die 3D-Ansicht gesetzt. Die realen Browser-/HA-Prüfungen, insbesondere Mobilansicht, Ortswechsel, F5 und Linknavigation, sind vor Freigabe offen.
