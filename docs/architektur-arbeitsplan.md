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

### Unabhängige Sperren und Feldzuständigkeit
Bei der bereits vorhandenen dreistufigen Prüfung sind Sperren nun einzeln lösbar und erneut setzbar: Geometrie, Objekte und Thermo behalten jeweils ihren eigenen Status. Neue Freigaben erfolgen weiterhin in fachlicher Reihenfolge; eine fehlende Sperre oder offene Prüfung unterbricht die Raumheizlast. Kein zusätzliches Modellfeld, keine automatische Formatmigration; Altprüfungen behalten ihr bisheriges Schutzverhalten. Die Objekt- und Thermo-Signaturen vergleichen relevante Eingaben statt beliebig gekoppelte abgeleitete Raumhöhe, Fläche und Wärmeleistung. Gemeinsame Gegenwand-, Wärme- und Öffnungsdaten bleiben geschützt. Eine physische Änderung kann die Bestätigung einer manuellen Heizkörperleistung invalidieren, aber weder QN/n ändern noch eine andere Sperre löschen; eine unpassende Herstellerreferenz bleibt als Prüfbedarf sichtbar. Neu bestätigte Objektmaße allein dürfen keine veralteten Nennwerte freigeben. Objektgruppen- und Maßsperrmetadaten sind explizite Objektfelder.
Ein gemeinsamer Feldkatalog steuert die Arbeitsansichten und das Sperren von Eingaben. Raumgeometrie nur im Grundriss, Objektmaße und Verteilung nur unter Objekte, Wärme/-Material-/Hydraulikoptionen in Thermo. Live-Sensorzuordnung und das reine Auswählen eines Bauteils stehen unabhängig von der Sperre zur Verfügung. Wenige fachlich notwendige Konvertierungen (z.B. Glas/Platte) sind als Vorgang mit beiden betroffenen Datenbereichen erkennbar. Solche Konvertierungen und geometrische Neuordnungen, die tatsächlich gespeicherte thermische Felder verändern, erfordern weiterhin eine bewusste Freigabe. Die neuen Zustandskombinationen erfordern diese Developer-Version und sind nicht als Downgrade auf ältere Versionen geeignet. JS/Python-Übergangsprüfungen und Browserfixtures sichern auch Legacy-Schutz und explizite separate HA-Speicherbestätigung; Browser-/HA-Praxisprüfung ausstehend.

### Gemeinsame Messwert-Skalen (Feuchte und CO₂)
Luftfeuchte und CO₂ erhalten unabhängig konfigurierbare Farbverläufe mit eigenen Grenzwerten (% bzw. ppm), eingebauten Vorgaben, Paletten, Vorschau, Abbrechen und Wiederherstellen. Der gemeinsame Editor verwendet die tatsächlichen Messwert-Skalen: drei Feuchtepunkte, vier CO₂-Punkte (einschließlich der bisherigen grünen Plateau-Zone). Ein reiner Anzeigenadapter liefert identische Anker/Interpolationen an Studio SVG, WebGL und Legende. Keine bestehende Temperaturskala, Kamera, Objekt- oder Zuordnungsdatei wird überschrieben. In HA werden die beiden privaten Ansichtsfelder separat revisionsgeschützt gespeichert; standalone lokal. Die kompakte native Karte hat weiterhin nur ihren bestehenden Wärme-Overlay-Modus; keine neuen Feuchte-/CO₂-Schalter dort. Die Option erscheint nur bei vorhandener Messzuordnung oder expliziten Demo-Daten. Fehlende, unplausible oder offline Werte behalten Statusfarben und werden nicht als gültige Messung eingefärbt. Browserfixtures für Vorschau, F5, unabhängige HA-Speicherung und Nicht-Schreiben von Modellwerten vorbereitet; echte Browserprüfung weiterhin offen.


## Developer 1.1.65: fünf zusätzliche Code-/Architekturoptimierungen (Abnahme)

Die fünf Punkte sind zusätzlich zu den zehn funktionalen Änderungen ausgeführt. Die Prüfergebnisse der vollständigen Freigabe und der exakte Graph-Vergleich werden separat für den finalen Commit dokumentiert.

1. Gemeinsame globale Außentemperaturquelle statt separater Auswertung in Layout, kompakter HA-Karte und Studio; Python-Paritätsvertrag, 12 neutrale gemeinsame Referenzfälle, Fehlerstatus und historische Werte erhalten. Kein neuer Sensor, kein stiller Ersatz. Commit 7c37eb1.
2. Heizkörper-Fachmodell und Sensorrollen aus GUI-Inspector herausgelöst; HA-Bridge, Studio und Raumzuordnung importieren das Modell direkt. Bestehende Kompatibilitätsexporte delegieren. Inspector-/HA-Bridge-/Quellentests. Commit dec1d21.
3. Pro Live- oder Archivaufnahme wird dieselbe HA-Entität genau einmal aufgelöst. Neutraler tatsächlicher Getter-Test: vorher vier Zugriffe, nachher einer; nächste Aufnahme neu, offline kein Zugriff. Kein dauerhafter Cache. Commit e3a2e42.
4. Außenbereichsvalidierung und Import getrennt von Darstellung: reine Fachmodelldatei und Importservice; Modell und Import hängen nicht mehr von der SVG-/3D-Datei ab, bisherige Exporte delegieren. 11 Außenbereichs- und 11 Importtests. Commit 16f114e.
5. Einheitliche Heizkörper-Leseansicht: kanonische Objekt-ID und Konfiguration, explizite Sensorrollen, Daten derselben Aufnahme, Messquellen und gemeinsame Leistungsberechnung. Studio-Inspector und historischer Bericht verwenden denselben Lesevertrag. Keine neuen persistierten Messwertkopien; keine Solltemperatur als Ersatz. Inspector-/Energie-Referenztests. Commit b1daaf7.

Die zusätzlich überarbeitete Graphanalyse zählt eindeutige Quellimporte getrennt vom vollständigen Datei-/Build-Graph und erkennt zirkuläre Importgruppen. Sie zählt nicht als einer der fünf Produktoptimierungen. Eine Verringerung der Dateianzahl ist kein Selbstzweck; entscheidend sind nicht mehr benötigte Querbeziehungen und gemeinsame fachliche Verantwortung.
### Wandversatz mit seitlichen Anschlusswänden

Der neue, reine Vorschau-Befehl in `src/fachlogik/grundriss/wandversatz.js` arbeitet auf einem separaten Kandidaten. Er versetzt nur einen gewählten Abschnitt der Raumwand, inklusive der darauf liegenden Objekte; Restwände und Nachbarräume bleiben an ihrer bisherigen Position. Zwei neue Anschlusswände übernehmen nur die bewusst eingestellte Stärke. Ihr U-Wert 0 und die unbestimmte Gegenseite werden im dreistufigen Projektformat ausdrücklich als offene Thermo-Prüfpunkte behandelt, nicht als freigegebene Wärmebilanz. Eine unabhängige Gegenwand, übergreifende Öffnung, Wandflächen-/Maßsperre, Kollision (auch Wandstärke) oder nicht eindeutig remappbare Mess-/Importdaten führen zur Ablehnung. Der bestehende Maßvorschau-/Undo-Pfad bestätigt den Entwurf atomar. Eine bereits physisch gemeinsame Wand muss zuerst bewusst getrennt bzw. abgestimmt werden; kein implizites Verschieben des Nachbarraums.

### Atomarer Abgleich neuer gemeinsamer Wandkontakte

Bei einer neuen physischen gemeinsamen Wand mit unterschiedlichen U-Werten, Gruppen oder ausdrücklich hinterlegten unterschiedlichen Materialaufbauten wird eine getrennte Kandidatenvorschau erstellt. Die vorhandene Kontaktteilung in Core wird dabei innerhalb eines abgeschlossenen, nicht speicherbaren Zwischenschritts genutzt; die endgültige Auswertung prüft alle Wandgruppen, Maße, Prüfsperren, Bauteile und gemeinsamen Referenzen erneut. Die UI bietet nur die ausdrücklich vorhandenen Quellen, zeigt die tatsächliche Kontaktlänge und betroffenen Maße; Abbruch oder geänderter HA-Projektstand verwerfen die Auswahl vollständig. Übernommen werden nur die zwei abgegrenzten Kontaktflächen, nicht der Gruppen-U-Wert für das restliche Gebäude. Unterschiedliche Geschosshöhen, mehrere gleichzeitig uneindeutige Kontakte, fehlende physische Wandabstände, Teilflächen oder nicht lösbare Maß-/Importkonflikte bleiben bewusst einzeln zu prüfen.


## Developer 1.1.66: fünf weitere zusätzliche Code-/Architekturoptimierungen

- Native Wärmebilanz folgt ausschließlich Modell und den Eingaben für Core.calc. Im realen Kartenmodul-Test bleibt das Ergebnisobjekt bei bloßem Feuchtewechsel identisch; Temperaturänderung und Modellrevision erzwingen Neubewertung (bcca0ef).
- HA-Snapshot über Objekt-IDs statt mehrfacher linearer Suche: neutraler Recorder-Test vorher elf Suchen in elf Aufnahmen, nachher keine erneute Suche pro Aufnahme; identische Quellzuordnung und Leistungseingaben (3651979).
- Thermische Messquelle vereinheitlicht Raum-, Thermostat-, Solltemperatur und Feuchte zwischen Studio, LiveData und Python zusätzlich zur globalen Außentemperatur. Acht weitere gemeinsame Fälle inklusive Klima-Einheit und Feuchte 0 (3d35557).
- Ausdrücklich gespeicherte Attributquellen werden für Raumrollen und Lüftungs-Isttemperatur in derselben JS-Leseschnittstelle genutzt; das Backend verwendet das validierte aktuelle Projektprofil für Raum-Messwerte. Fünf weitere Referenzfälle, einschließlich nicht vorhandener Attribute und alter Sensorzuordnung; kein Ersatz durch state bei gültiger expliziter Quelle (077f496). Native HA-Frontend/Backend-Praxis weiterhin getrennt.
- Native Szenenaktualisierung und Aktivitätsanzeige entkoppelt: bloße Feuchteänderung 1 auf 0 Szenenaufrufe im Regressionstest, echte Unverfügbarkeit weiterhin sofort sichtbar, thermische/bauliche und Profiländerungen nicht unterdrückt (f853972).

Neutraler Dateiname thermische-messquelle.mjs beschreibt nun den erweiterten gemeinsamen Vertrag (7029fb4); die Umbenennung ist kein sechster Architekturpunkt.

## Developer 1.1.67: vorbereitete Optimierungen

### Berechnungsgebundene Kontaktgeometrie

Die Wärmerechnung verwendet pro synchronem, unverändertem Modell-Lesevorgang einen eigenen kurzlebigen Geometrie- und Kontaktkontext. Die Raumgeometrie entsteht einmal je Raum, die physischen Gegenwandkontakte einmal je Wand und werden von Wärmedatenprüfung, Öffnungsanschluss und Flächenberechnung gemeinsam gelesen. Außerhalb dieser Berechnung bleiben Editor-, Vorschau- und Validierungsbefehle bewusst ungecached. Ein neuer Aufruf nach jeder Änderung baut einen eigenen Kontext auf. Beim neutralen Beispielhaus (sechs Räume, sieben abwechselnde CPU-Messbatches à 100 Aufrufe) sank der Median der reinen JS-Wärmeberechnung von 375,85 ms auf 40,30 ms; Ausgaben für Auslegung, Simulation und Live exakt gleich. Keine Browser-/FPS-Prognose.

### Rendergebundener Wand- und Bauteilindex

Der gemeinsame SVG-/WebGL-Flächengenerator nutzt pro Aufruf einen lokalen Index der Bauteile je Raum/Wand und erzeugt die physischen Wandabschnitte sowie Wandstärken nur einmal pro tatsächlich dargestellter Wand. Fensteröffnungen, Sturz, Tür-Gegenwand, Rollladen und Wandraster greifen auf denselben temporären Kontext zu. Keine global gespeicherten Wanddaten, keine Änderung an Kamerasteuerung, Animation, Modelldaten oder Geometriequalität. Im neutralen Sechsraum-Beispiel waren SVG-Ausgaben und Weltflächen für 32 Varianten exakt gleich. CPU-Median aus sieben abwechselnden Batches à 60 Außenansicht-Weltflächenerzeugungen: 458,81 ms → 54,52 ms. Das ist keine GPU-, Browser- oder FPS-Messung.

### Raumprüfung als eigener vertikaler Schnitt

`src/view/layout-planer/raumpruefung.js` verwaltet ausschließlich die sichtbare Raumprüfungsoberfläche und Navigation. Die ausgewählten Freigabe- und Sammelprüfbefehle liegen in `src/fachlogik/einrichtung/raumpruef-befehl.js`: aktuelle Raum-ID auflösen, konkreten Befehl und Freigabe-/Fachvoraussetzungen prüfen, nur den zuständigen Prüfbereich ändern. Der bestehende zentrale Änderungs-, Undo-, Migrations- und HA-Revisionspfad bleibt die einzige Schreibgrenze. Das View-Modul kennt weder HA-Persistenz noch den globalen UI-Zustand. Neutrale Befehls- und DOM-Adaptertests decken die unabhängige Freigabereihenfolge, Altformatmigration, Ablehnung ohne Teiländerung und unveränderte Nachbarräume ab. Die echte Browserprüfung bleibt zusätzlich erforderlich.


## Developer 1.1.67: fünf zusätzliche Code-/Architekturoptimierungen

- Gemeinsame Objekt-Sensorrollen aus dem Empfehlungs-/Editormodul extrahiert; HA-Quelle greift direkt auf das Fachmodell zu. Reale Messquellen-/Polaritätsprüfung: vorher drei Raum-Sensorfeldzugriffe, jetzt zwei (Mapping und gemeinsame Rollenaufnahme); Zuordnungswechsel bleiben aktuell (fa2d52f).
- Raumobjekt-Inventar für Detail- und globale Zuordnungsansicht: gleicher Statusvertrag, gebündelte Rollen und alle Objekte, auch solche ohne Sensorrolle. Vergleichstest: sechs Rollenprojektionen für einen Raum und fünf Objekte gegenüber einer gemeinsamen (9d11d9e).
- Explizite semantische Raumgruppen und eigene Modul-Sperrkommandos. Ursprüngliches Browserproblem reproduziert: Thermo-Überschrift im Grundriss sichtbar. Nachher keine übergreifenden Felder; echte Mausaktionen für jede Sperre unabhängig, alte Prüfverfahren nur explizit migrieren, HA-Bestätigung und vollständige Prüfgrenze erhalten (b515fdc).
- Revisioniertes Kartenmodell als einziger statischer Kontext für Mapping, zugehörige Entitätsmenge, Raum-/Objektindex und Labelposition. VM-Kartentest zeigt null statt einer erneuten Mapping-Erstellung bei bloßer Feuchteänderung, genau eine bei neuer Modellrevision, neue Messquelle korrekt; echter Chromium-Test bestanden (ce998d3).
- Kontakt-Messquelle gemeinsam in klassischem LiveData, Studio/Recorder und Zuordnungsvalidierung. Reale Abweichung malformed Polarität invertierte zuvor nur native Karten; acht gemeinsame Fälle für getrennte Zustände, korrekte und fehlerhafte Zuordnung, veraltete Entität und Offline/Unknown aus gebautem klassischen Modul, Studio und Archiv exakt gleich (a01c384).

Zusätzlicher Startreihenfolgen-Fix: die HA-Karte wartet auf einen ersten Zustandsbestand, ohne einen fiktiven Offline- oder Wiederverfügbarkeitsvorfall zu erzeugen. Tatsächliche Nichtverfügbarkeit bleibt erkennbar. Kein sechster Architekturpunkt.

## Developer 1.1.68: fünf zusätzliche Code-/Architekturoptimierungen

- Importprüfung: aktueller fachlicher Befund, Ziel und Beschreibung als eine synchrone Projektion für Hauptansicht, Liste und Szene. 15 neutrale Prüfzeilen: 45 → 1 Geometrieabfragen, gleiche Markierungen; nach Modellbearbeitung neuer Befund (`a87e7b8`).
- Kanonische Sensorrollenzuordnung: einmaliger Index je Raum anstelle wiederholter Durchläufe. 12 Räume: Bauteile 720 → 60, Marker 288 → 24 Eigentumsabfragen, identische Rollen (`122c22d`).
- Gemeinsame konfigurationsbasierte Messansicht-Verfügbarkeit für Miniinfo, Dashboard und Szene. 8 Räume + Gesamtansicht: 153 → 17 Temperatur-Zugriffe, identische Verfügbarkeit bei fehlenden Livewerten (`653919e`).
- Gemeinsame exportierte Ansichtsfeldliste und Messansicht-Arten: Panel-Transport nutzt Modellvertrag statt separater Whitelist. Kein zweiter HA-Datenspeicher; validierte, revisionsgebundene Änderungen ausschließlich am privaten Ansichtsprofil (`3a773c1`).
- Wandgruppen-/Dicken-Vorschau nutzt denselben lokalen Kontakt-/Geometrie-Lesekontext wie Fachberechnung. 8 Räume, 32 Entscheidungen: 904 → 8 Geometrieabfragen, gleiche Ergebnisse, keine Zwischenspeicherung über Modelländerungen hinweg (`e36cedc`).

Geometrie und Wärmedaten bleiben getrennt: Fenster-Geometrieoperationen schreiben keine fiktiven Ug-/Uf-/Ψ-Werte; die fachliche Freigabe und unabhängige Python-Validierung erkennen fehlende Werte (`ff6133e`). Planer-Ansichtsprofil nur lokal; Studio-Darstellungswunsch im bestehenden privaten HA-Profil, unabhängig von Szene und Präsentationsrotation. Keine Änderung der Projektsperren oder Sensorzuordnungen.
