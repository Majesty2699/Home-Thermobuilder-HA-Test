# Projektformat und Sicherung

## Warum zwei Versionen?
Die Programmversion steuert Updates; `version` in der Projekt-JSON beschreibt die Struktur der Projektdaten. Version 3 wurde eingeführt, weil eine freie polygonale Kontur und ein Wandabstand mit tatsächlicher Wandstärke nicht mehr ausschließlich aus rechteckigen Teilflächen und Berührungslinien berechnet werden können. Ein altes Programm darf diese Daten nicht als normalen Rechteckraum interpretieren.

| Format | Inhalt | Ab 1.0.7 lesbar |
| --- | --- | --- |
| 1 | Räume als lichte Rechteck-Teilflächen (`rects`), Bauteile an Wandsegmenten | Ja |
| 2 | Format 1 plus unbeheizte Referenzzonen (Schacht/Kamin) | Ja |
| 4 | neue bauphysikalische Eingaben, Materialherkunft, Teilflächen | Ab 1.1.1 |
| 3 | zusätzlich freie Raumkontur (`points`) und explizite Wandstärke (`thickness`) | Ja |

`rects` bleibt für bestehende und rechteckbasierte Räume erhalten. `points` enthält die geordnete geschlossene *Kontur* (erster Punkt wird am Ende nicht wiederholt); Koordinatenpaare in Metern, maximal 60 Punkte. Wandsegmente freier Polygone heißen `p0`, `p1`, …; jedes Segment hat den Abstand in Metern entlang des Segments als Bauteilkoordinate. `thickness` liegt in Metern in den Eigenschaften des Wandsegments (`rooms[].walls[ID]`), nicht in der Raumfläche. Eine explizite Dicke darf zwischen 0,01 und 3,00 m liegen. Gemeinsame Gegenwände werden anhand Orientierung, Überdeckung und tatsächlichem Abstand erkannt. Berührende Altwände (symbolische Geometrie) werden unterstützt; eine Dickeinstellung allein verschiebt deren lichte Grenzen nicht ohne den entsprechenden ausdrücklichen Abstands-Befehl.

Seit Dev 1.0.9 speichert ein bewusst ausgeführtes magnetisches Andocken eines Raums die gemeinsame Wandstärke auf beiden Seiten. Die Werkzeugleiste bietet eine einstellbare Planungsvorgabe für bislang unbekannte Innenwände; das Raster darf den senkrechten Abstand zwischen lichten Raumgrenzen nicht verfälschen. Damit kann bereits das erstmalige Andocken ein älteres Projekt auf Format 3 hochstufen. Laden oder bloßes Ändern der Vorgabe ändert keine ältere Projektdatei.

Seit Dev 1.0.16 kann eine feste Fenstergruppe optional eine Gesamtbreitensperre speichern: `components[].groupWidthConstraint` ist das Außenmaß der Öffnungsgruppe in Metern. Alle Mitglieder einer festen Gruppe tragen denselben Wert. Bestehende Projekte bleiben unverändert; ältere Programmversionen kennen diese optionale Sperre nicht und berücksichtigen sie beim Bearbeiten nicht. Daher vor einem älteren Kanalwechsel eine JSON-Sicherung anlegen. Die gleichmäßige Rahmenberechnung nutzt die bestehenden Glasfelder.

Seit Dev 1.0.19 kann ein Projekt optional das boolesche Feld geometryLocked enthalten. Es speichert die globale Bearbeitungssperre der Raumgeometrie (Kontur, Position, Höhe, Wandstärken und Raumanzahl), nicht die einzelnen Maßsperren. Bauteile, Temperatur- und Materialwerte bleiben bearbeitbar. Die Sperre ist kein Zugriffsschutz; ältere Programmversionen ignorieren dieses optionale Feld. Importierte ältere Projekte sind standardmäßig entsperrt.

## Explizite Migrationsfreigabe (Developer 1.1.38)

Bei einer Bearbeitung, die eine höhere Formatnummer benötigt, erscheint oben ein Dialog mit altem und neuem Format, Grund und Hinweis auf ältere Leser. **Migrieren** übernimmt die Änderung in den Arbeitsstand; **Abbrechen** erhält den vorherigen Stand unverändert, auch im HA-Entwurf. Optional kann der bisherige Stand vor der Entscheidung als JSON heruntergeladen werden. In HA ist eine anschließende ausdrückliche Speicherung erforderlich. Bloßes Laden eines unterstützten Modells erhöht das Format nicht. Diese Änderung führt selbst kein neues Projektformat ein.

## Sicheres Arbeiten beim Update oder Kanalwechsel

1. Vor dem Update und insbesondere vor der ersten v3-Geometrieänderung auf **JSON speichern** klicken. Die Datei umbenennen, z. B. `Wohnung_vor_1.0.7.json`, und lokal sichern.
2. Programm im Dev-Kanal aktualisieren. Die Formate 1 und 2 werden weiterhin geladen, ohne beim Laden Messwerte zu runden oder das Projektformat zu erhöhen.
3. Eine freie Polygonkontur oder explizite Dicke bewusst anlegen. Diese Änderung migriert den aktuellen Arbeitsstand auf Format 3. Die neue JSON getrennt speichern, z. B. `Wohnung_Format3.json`.
4. Beim Wechsel zu einer älteren Programmversion die vorherige JSON-Sicherung verwenden. Dev ≤1.0.6 sowie die aktuellen Stable-/Beta-Stände können Format 3 nicht allein durch Änderung der JSON-Versionsnummer lesen. Es gibt keine automatische verlustbehaftete Rückkonvertierung.
5. Stable (Port 8766), Beta (8767) und Dev (8768) nutzen getrennte Browser-Speicher. Daten nur bewusst exportieren/importieren; keine Projektdateien oder exportierten privaten HA-Karten ins Repository committen.

Die Vorlagenbibliothek ist eine separate lokale Browser-Speicherung, kein Bestandteil des Git-Repositories und keine synchrone Cloud-Bibliothek. Unter HA unverändert nur vorhandene freigegebene Sensordaten lesen; keine Installation oder Steuerung durch die Migration. Reine Modelltests sind erfolgreich, die tatsächliche Home-Assistant-Installation bleibt ein separater noch nicht abgenommener Schritt.

## Grenzen im Entwicklerstand
- Keine automatische Aussparung in bereits freier Polygonkontur; diese muss explizit gezeichnet werden. Rechteck-Teilflächen unterstützen auch innere Aussparungen.
- Uneindeutige Teilverbindungen bei Wandverschiebung/Dickenänderung werden blockiert, nicht stillschweigend geometrisch verzogen.
- Die Wärmeberechnung ist eine stationäre Modellnäherung; kein zertifiziertes Norm-Rechenprogramm und keine direkte Wärmestrommessung.
- Die neuen CAD- und Formatfunktionen sind im Developer-Kanal verfügbar. Beta-/Stable-Veröffentlichung erst nach gesonderter Abnahme.

## Projektformat 4 (ab Dev 1.1.1)

Die ersten neuen bauphysikalischen Daten benötigen Format 4, damit ältere Versionen keine unvollständige Heizlast anzeigen. Die Migration ändert **nicht** das Aufmaß oder alte Zahlenwerte. Erst ein erfolgreicher Bearbeitungsschritt mit neuen Daten hebt das Format an; bloßes Laden eines älteren Modells ändert nichts.

- Neue optionale Felder: Materialherkunft (uConstruction, ceilConstruction, floorConstruction), Mehrscheibenfenster (panes), Rollladen-Widerstandsmodell (shutterThermal), thermische Referenzbereiche (thermalZones, ceilRef, floorRef und Wandreferenzen), Dämm-Teilflächen (ceilPatches, floorPatches, walls[].patches).
- Ab Dev 1.1.2 zusätzlich ventilation, radiatorReference, fanCurve und hydraulic. Nicht vorhandene Optionen verwenden weiterhin die alten Berechnungswege.
- Vor der ersten Umstellung wird der vorherige Stand separat im lokalen Browserspeicher abgelegt; „Migrationssicherung“ exportiert die letzte Sicherung als JSON. Im HA-Panel liegt sie bis zum Neuladen in der Editor-Sitzung: vor dem Speichern in HA die alte JSON exportieren. Der ursprüngliche Projektdatei-Export wird nicht überschrieben.
- Format 4 bleibt bei Geometrieänderungen bestehen. Rückgängig des ersten neuen Bearbeitungsschritts kann zum alten Format zurückkehren. Ein älterer Kanal kann Format 4 nicht lesen; die separate vorherige JSON verwenden. Keine automatische verlustbehaftete Rückkonvertierung.
- Im entwicklungsoffenen Format 4 können später weitere Felder ergänzt werden. Dev 1.1.1 weist neue Lüftungs-/Heizkörperdaten aus 1.1.2 ausdrücklich ab; deshalb vor jedem Update eine Sicherung anlegen.

- Ab Dev 1.1.3: optionale Raum-Entity-IDs targetSensor (sensor/climate) und humiditySensor (sensor). Keine Live-Werte, Zeitreihen oder Wetterdaten im Projekt; Norm-/Simulationswerte unverändert. Kopien übernehmen keine HA-Zuordnungen.

- Ab Dev 1.1.4: Typ ventilation (rein visuell, keine Flächen-/Heizlaständerung) und contactSensor, hinge, openDirection, ventStatus, ventDirectionSensor, ventDirection, ventTempSensor. Neue Felder/Typ erfordern Format 4. Keine Messwerte gespeichert; Kopien übernehmen die örtlichen Entity-IDs nicht.

- Ab Dev 1.1.5: optionale lokale Grundrissvorlage (underlay, komprimiertes JPEG, maximal 250.000 Zeichen, 2.200 px Kantenlänge und 4 MP; Position, Drehung, Maßstab, Deckkraft, Sichtbarkeit/Kalibrierung). Format 4 erst beim bewussten erfolgreichen Import; bestehende Geometrie und Heizlast bleiben unverändert. Projekte mit Vorlage sind in JS/Python auf 800.000 UTF-8-Bytes begrenzt. Ältere Dev-4-Leser kennen die Bildvorlage nicht; vor einem Kanalwechsel einen benannten Sicherungspunkt oder JSON-Export erstellen. Keine automatische Rückkonvertierung. Die Vorlage ist in einem explizit gespeicherten Projekt/HA-Modell enthalten, aber weder in der statisch exportierten HA-Karte eingebettet noch in der nativen Dashboardkarte sichtbar.
- Lokale Projektverwaltung: benannte Sicherungspunkte (max. 8) getrennt vom automatisch begrenzten Verlauf (max. 12, 700.000 Zeichen Verlauf); geschützte Punkte niemals still löschen. Das Recovery-Format ist separat zur Projekt-JSON. Bei defekten Rohdaten oder Speicherlimit wird ein sichtbarer Hinweis angezeigt. Vor Kanalwechsel bzw. Neustart ungesicherte Änderungen oder Rohdaten exportieren und Download prüfen. HA-Sicherungspunkte bleiben in der Editorsitzung; dauerhaftes HA-Speichern nur bewusst.

## Projektformat 5 (ab Dev 1.1.23)

Format 5 schützt vor Fehlinterpretation neuer Einbauvarianten von Rollladenkästen und vor scheinbar vollständigen Wärmedaten aus neuen reinen Geometrieimporten.

- `shutterVariant`: `aufsatz` (innen), `sturz` (in der Wand), `vorbau` (außen); optionale `shutterDepth` (0,01–0,80 m) für Aufsatz/Vorbau; 0,18 m ist nur die vorläufige 3D-Darstellung, kein bestätigtes Aufmaß. Altbauteile ohne diese Felder behalten die bisherige Berechnung. Innen-/Sturzkästen ersetzen ihre eigene Wandteilfläche mit eingegebenem U-Wert bzw. Widerstandsmodell. Ein außen vorgebauter Kasten ist eine geometrische Darstellung ohne separaten Durchgangsverlust oder doppelte Wand-/Fensterflächenabzüge; ein tatsächlich vorhandener Wanddurchbruch oder eine Wärmebrücke muss ausdrücklich separat modelliert werden.
- Ein vorhandener Format-1–4-Grundriss wird beim Öffnen nicht automatisch umgestellt. Erst eine erfolgreiche, bewusste Nutzung der neuen Kastenbauart/-tiefe hebt das Format an. Die separate Migrationssicherung vor Format 5 wird zusätzlich zur bisherigen Format-4-Sicherung verwahrt; Format-5-Kastenvorlagen liegen separat, damit ältere Versionen sie nicht falsch interpretieren; vor HA-Speicherung als JSON exportieren. Alte Formate bleiben lesbar.
- Neue lokale NeoPlan3D-Geometriekonvertierungen erzeugen direkt Format 5, `geometryOnly:true`, `geometryImportNotes` und explizit unbestätigte thermische Platzhalter. Sie enthalten keine importierten Home-Assistant-Zuordnungen. Alte reine Geometrieprojekte der Formate 3/4 bleiben lesbar; es wird kein scheinbar gültiger Wärmebedarf ausgewiesen. Thermische Berichte, Wärmestrom-Overlay und statischer HA-Kartenexport sind gesperrt. Geometrie bleibt bearbeitbar. Die ausdrückliche vollständige thermische Freigabe ist noch ein eigenständiges Roadmap-Thema.
- Ältere Kanalstände müssen Format 5 ablehnen. Bei Rückkehr zu Beta/Stable die separat exportierte ursprüngliche Datei oder die vor der Formatmigration gesicherte JSON öffnen. Kein automatischer verlustbehafteter Downgrade. Private Importdateien, Quell-Backups und Entitätsdaten bleiben lokal.

### Optionale Fensterbauart und Türspiegelung
- `windowWings` ist eine optionale Liste mit einem bis drei Öffnungsarten (`unknown`, `fixed`, `turnLeft`, `turnRight`, `tilt`, `tiltTurnLeft`, `tiltTurnRight`). Sie beschreibt die schematische Bauart, nicht eine gemessene Glasscheibe oder den Live-Zustand. Format 5 bleibt erforderlich; bestehende Pläne werden erst bei einer bewusst gewählten Flügelzahl angehoben.
- Ohne ausdrücklich übernommene `panes` bleibt der vorhandene Uw unverändert. Eine ausdrückliche Übernahme der schematischen Flügelteilung in echte Glasflächen aktiviert das bisherige Detailmodell. Vorhandene vermessene Glasflächen werden nie durch eine Bauartänderung überschrieben. Binäre Kontakte geben keine Flügel- oder Kippstellung vor.
- Türspiegelung verändert nur die vorhandenen Felder `hinge` / `openDirection`; Wand, Maße, Position und Heizlast bleiben unverändert.

## Format 6 – benannte Wandgruppen mit gemeinsamem U-Wert

Nur das Anlegen einer Wandgruppe (oder das Laden eines schon vorhandenen Format-6-Projektes) nutzt das neue Format. Optionales Feld `wallGroups` auf Projektebene: eine Liste von maximal 50 Objekten `{id,name,u}`, mit eindeutiger ID (`wg-…`) und eindeutigem Namen. `rooms[].walls[WAND_ID].wallGroup` verweist auf eine solche Gruppe. Die bisherigen, physikalisch relevanten `u`-Werte bleiben in allen Mitgliedswänden materialisiert. Die Heizlastformeln und die Flächenzählung ändern sich nicht; Dämm-Teilflächen bleiben separat.

Beim Zuweisen oder Aktualisieren werden gemeinsame physische Gegenwände (auch über mehrere Kontaktflächen) zusammen behandelt. Ein Konflikt mit einer anderen Gruppe wird bei einer globalen Gruppenänderung nicht automatisch überschrieben; die Zuordnung ist zuerst ausdrücklich abzugleichen. Die direkte Wahl „Einzelwert“ löst die Verknüpfung auf beiden Seiten einer gemeinsamen Wand, behält den letzten U-Wert und lässt ihn unabhängig ändern. Aufgelöste Gruppen hinterlassen keine Referenzen und ändern keine U-Werte; die Modellversion wird nicht automatisch zurückgestuft. Eine einzelne Wand kann nicht gleichzeitig einen Gruppenwert und eine eigene Materialberechnung führen; die Gruppe löst vorhandene Materialannahmen aus der U-Wert-Bibliothek ab.

Leser, die Format 6 nicht unterstützen, lehnen die Projektdatei ab. Obwohl die U-Werte materialisiert sind, könnte ein älterer Editor eine Gruppenverknüpfung nicht korrekt pflegen; ein stilles Bearbeiten ist daher absichtlich nicht gestattet. Vor dem ersten Formatwechsel hält der Editor eine JSON-Sicherung des unmittelbar vorherigen Stands bereit („Sicherung vor Format 6“). Beim HA-Editor steht sie im laufenden Tab zum Download bereit; lokal auch nach erneutem Öffnen. Keine automatische Rückkonvertierung oder Änderung an vorhandenen HA-Entitäten.

## Format 7 - echte opake Felder in Pfosten-Riegel-Fenstern

Format 7 wird erst bei ausdrücklichem Einbau einer opaken Platte in einem detaillierten Fenster benötigt. Die Geometrie in `components[].panes[]` bleibt ein Rechteck (left, bottom, width, height in m). Glasfelder ohne Materialkennzeichen behalten die bisherige Ug-/Ψ-Berechnung. Ein opakes Feld enthält zwingend `kind:"panel"`, `up` in W/(m²K), `panelPsi` in W/(mK). Beide Werte sind unabhängig von der Glaskennlinie ausdrücklich anzugeben; Ug/Ψ im selben Feld sind verboten. Alte Standardwerte werden nicht auf die Platte übertragen.

Die Gesamtfläche besteht aus Ag (Glas), Ap (opak) und Af = A − Ag − Ap (Rahmen). Uw = (Σ Ag·Ug + Σ Ap·Up + Af·Uf + Σ l·Ψ) / A. Die thermische Randlänge gehört jeweils zum realen Feld; keine Doppelzählung der Plattenfläche als Glas oder Rahmen. Keine Veränderung der Wandabzugsfläche. Ein gemeinsamer Fensterkontakt kann ohne individuelle Flügelzuordnung nicht das gesamte Feldmodell bewegen.

Der Builder legt vor einer expliziten Formatumstellung die bisherige JSON-Sicherung an (im lokalen Browser gespeichert oder in HA im laufenden Tab exportierbar), erreichbar über den Knopf **Sicherung vor Format 7**. Bestehende Modelle werden nicht beim Laden hochgestuft; Leser bis Format 6 lehnen Format 7 ab. Für einen Rückwechsel den originalen JSON-Stand exportieren; nicht nur die Versionszahl ändern. Vorlagen mit opaken Feldern werden getrennt im lokalen Vorlagenschlüssel v7 abgelegt.

## Projektformat 8 – Tür-Einbauebene (Developer 1.1.32)

Das optionale doorMount-Feld an Türen (room, center, opposite) legt die Zarge relativ zur zugeordneten Raumseite fest. Es ändert weder Wanddicke noch Öffnungsmaße oder thermische Bilanz. Die alte Darstellung bleibt ohne Feld erhalten; beim Setzen wird der bisherige JSON-Stand unter Sicherung vor Format 8 angeboten. Ältere Versionen lesen dieses Format nicht: vor Rückwechsel die ursprüngliche Sicherung verwenden. Vorlagen mit dieser Einstellung bleiben separat.

## Format 9 (Developer 1.1.33) – selbstständige Fassadenflügel

Optionales `components[].panes[].leaf` mit lokaler stabiler ID, Rolle `window` oder `door`, Öffnungsart `turnLeft`, `turnRight`, `tilt`, `tiltTurnLeft` oder `tiltTurnRight`, Richtung `inward` oder `outward` und eigenem binären `contactSensor` (oder leer). Türen verwenden Drehflügel. Opaque Platten und Glas ohne Leaf bleiben unbeweglich. Kein Sensor und keine ID darf innerhalb einer Fassade mehrfach zugeordnet sein. Der bisherige Gesamtkontakt wird nur durch eine ausdrückliche Zuordnung übertragen. Das thermische Flächenmodell bleibt unverändert. Beim erstmaligen bewussten Speichern eines Feldflügels entsteht Format 9; Button **Sicherung vor Format 9** exportiert den vorherigen Stand. Ältere Projekte bleiben beim Laden unverändert. Versionen vor 1.1.33 müssen Format 9 ablehnen; zur Rückkehr die Sicherung verwenden, niemals die Formatnummer ändern. Vorlagen in separatem Format-9-Schlüssel ohne Sensorbindung; Spiegeln tauscht die Scharnierseite.


### Optional schematic radiator thermostat mount (Developer 1.1.41)

A radiator may carry a purely visual `thermostatMount` object with exactly three keys: `side` (`left` or `right`, viewed from inside the room), `level` (`top` or `bottom`), and `axis` (`vertical`, `room`, or `along`). No binding, entity, valve, heat output or measured clearance is encoded. Removing the object restores the legacy depiction. No automatic migration or format bump: earlier readers may show the former schematic head without changing thermal semantics. The editor and Studio share the same world-coordinate pose, also for rotated walls. Mounting is schematic, not a measured collision envelope.


## Format 10 (Developer 1.1.48) – raumweise Freigabe

`rooms[].review` ist optional, mit exakt den Pflichtfeldern `geometry` und `thermal` (Boolean); optional `noRadiator` (Boolean, explizit kein Heizkörper vorgesehen). `thermal:true` setzt `geometry:true` voraus. Format 10 entsteht nur durch explizite Bestätigung des Migrationsdialogs. Alte Projekte (1–9) behalten ihr bisheriges Verhalten. Beim Rückwechsel die ursprüngliche JSON-Datei benutzen, niemals nur die Versionszahl ändern.

Die Geometriesperre schützt Maße, Wandanschlüsse und Öffnungsgeometrie. Die Wärmesperre schützt bestätigte Wärmedaten, gemeinsame Wandwerte, Bauteil-Nenndaten und relevante Auslegungs-Referenzen. Änderungen an bestätigten gemeinsamen Bauteilen benötigen zuvor die ausdrückliche Entsperrung der betreffenden Räume; in HA muss dieser Vorgang separat bestätigt gespeichert werden. Namen, Zuordnungen und Live-Sensorwerte sind keine gesperrten Fachwerte. Kopierte Vorlagen übernehmen die Freigabe nicht.

`components[].radiatorNominalConfirmed:true` bestätigt QN bei 75/65/20 °C und Exponent n; der Modellansatz benutzt weiterhin 50 K mittlere Übertemperatur. Katalogübernahme ist ausdrücklich, Maße/Nennwerte müssen danach bei Änderungen erneut bestätigt werden. Widerspruch zwischen `noRadiator:true` und vorhandenem Heizkörper blockiert Freigabe. Physikalisch berechenbare, aber noch nicht freigegebene Heizlast wird getrennt als vorläufige Modelllast gekennzeichnet. Bei Format 10 sind Studio-Heizlast und Wärmepfeile pro freigegebenem Raum aktiv, die Gesamtauswertung erst bei allen beheizten Räumen. Keine fehlenden Messwerte durch 0 ersetzen. Bilanzierte Referenzzonen und gemeinsame Wand-Dämmteilflächen sind bis zur weiteren Fachvalidierung Freigabe-Blocker; zusätzliche Gebäude-Wärmebrücken sind nicht als eigener Zuschlag modelliert. Kein DIN-Konformitätsnachweis.

### Optionale Nordausrichtung für die Visualisierung

`northAzimuthDegrees` ist die Richtung von geografisch Nord im gezeichneten Grundriss, im Uhrzeigersinn ab Plan-oben (0° = oben, 90° = rechts). Erlaubt sind endliche Zahlen in [0, 360). Fehlt das Feld, ist Nord unbekannt. Die Angabe beeinflusst ausschließlich die Darstellung; Raumkoordinaten, Grenzen, Flächen, Maße und Wärmeberechnungen unverändert. Kein automatischer Geometriedreh.

`badheizkoerperReferenz` speichert optional den Katalogtyp (`flores2025` oder `santoriniM2025`) sowie die exakten Referenzmaße `height` und `length` in m. QN/n und physische Tiefe bleiben in den bestehenden Feldern. Alte Leser können die Zusatzherkunft ignorieren und die bereits gespeicherten Werte weiter berechnen; bestehende Plattenheizkörper-Referenzen bleiben unverändert. Bei geänderten Maßen ist die Referenz nicht mehr freigegeben.

Optionale `wallMaterialDefaults` pro Wandart (inside, outside, neighbor): Materialname, Wärmeleitfähigkeit `lambda` und Herkunft `provenance`. Die U-Werte sind weiterhin vollständig im bisherigen `u`-Feld und der vorhandenen `uConstruction` gespeichert. `uProvenance` unterscheidet measured, derived, estimated; `uThicknessLinked` kennzeichnet nur einschichtige, explizit mit der vorhandenen Dicke verknüpfte Konstruktionen. `uMaterialGroup` verbindet diese mit einer globalen Materialvorgabe, nicht mit einer Gruppe gleicher U-Werte. Bei tatsächlicher Dickenänderung wird der verknüpfte U-Wert neu berechnet. Geometrie, individuelle Werte, Teilflächen und bestätigte Wärmedaten werden durch eine reine Materialänderung nicht verändert.

### Außenbereiche im Layout (Format 5 und höher)

Balkone, Terrassen, Gärten und weitere Außenflächen werden als eigenständige `outdoorAreas`-Polygone gezeichnet. Der Layout-Editor und Studio verwenden dieselbe Konturprüfung. Konturen dürfen Raum- oder Außenbereichskanten berühren, aber keine Innenräume oder einander flächig überdecken. Optionale Höhenlage und Plattendicke bleiben bei fehlender Angabe unbekannt. Außenflächen werden niemals als beheizte Räume, Wärmeübertragungsfläche oder HA-Gerätezuordnung gezählt. Der Grundriss-Schutz umfasst ihre Geometrie; Änderungen sind über denselben Undo-/Redo- und Migrationsdialog wie Raumkonturen nachvollziehbar.

Automatische rechteckige Schachtaussparungen an rechtwinkligen freien Polygonen behalten die verbleibende einfache Kontur und alle unabhängigen Raum-/Bauteildaten. Schneidet die neue Zone eine Öffnung, eine gesperrte/verbundene Wand, eine thermische Teilfläche oder würde sie Innenlöcher, getrennte Räume, Diagonalen oder zu schmale Bereiche erzeugen, wird die Änderung atomar abgelehnt. Ein vollständig innenliegender Polygonschacht wird nicht stillschweigend in eine andere Raumdarstellung umgewandelt; in diesem Sonderfall ist eine bewusst bearbeitete Rechteck-Teilflächenstruktur nötig.


## Format 11 (Developer 1.1.61) – dynamische Außenreferenz

Die Felder `rooms[].ceilRef` und `rooms[].floorRef` können den eindeutigen Wert `outside` tragen. Er verweist im Normmodus auf die Norm-Außentemperatur, in der Simulation auf die simulierte Außentemperatur und im Livebetrieb auf den tatsächlich verfügbaren Außenmesswert. Unbekannte Messwerte bleiben unbekannt. Die bisherigen festen oder benannten Referenztemperaturen bleiben unverändert; die Auswahl ändert nicht automatisch Schichten, U-Werte oder Maße.

## Format 12 (Developer 1.1.62) – eigenständige Objektprüfung

Die neue dreistufige Prüfung wird durch `rooms[].review.objects` (Boolean) gekennzeichnet. Bei vorhandener Objektprüfung gilt: `objects:true` setzt `geometry:true` voraus; `thermal:true` setzt beide voraus. Weitere Pflichtfelder und die optionale Angabe `noRadiator` bleiben wie in Format 10. Das neue Feld ist nur ab Format 12 zulässig. Format 12 darf weiterhin unveränderte Räume mit dem alten Freigabevertrag enthalten.

Die Geometriesperre schützt Raumkontur, Wandstärken und tatsächliche Grenzgeometrie, die Objektsperre Positionen, Maße, Bestätigungen und physische Öffnungs-/Flügeldaten einschließlich relevanter gemeinsamer Wandseiten. Die Thermosperre schützt die thermischen Eingaben. Sensorzuordnungen und Istwerte bleiben unabhängig. Beim Entsperren einer Stufe werden die abhängigen Folgestufen gelöst; in HA erfolgt die notwendige Entsperrung als bestätigter eigener Speichervorgang. Alte Zwei-Stufen-Sperren werden nicht beim Laden geändert. Nur der ausdrückliche Umstellungsdialog pro Raum erhält die Geometriefreigabe und setzt die Objekt- und Thermofreigabe zur erneuten Prüfung zurück. Kein bloßes Zurückschreiben der Versionsnummer.

Gebäudevorlage und gestaltete Studio-Umgebung sind getrennte projektbezogene Ansichtsdaten (in HA im revisionsgeprüften Ansichtsprofil, im Standalone-Studio lokal im Browser); sie werden nicht in die Modell-/Wärmedaten exportiert, setzen kein neues Projektformat voraus und verändern weder beheizte Flächen noch thermische Randbedingungen. Darstellung unbekannter umliegender Geschosse und Umgebung ist ausschließlich schematisch.

### Globale Fensterwerte

Optionale projektweite `windowThermalDefaults: {uf, ug}` in W/(m²K), beide strikt positiv und höchstens 20. Neue Fenster und verglaste Balkontüren übernehmen die Werte als Ausgangswerte. Bestehende Fenster werden ausschließlich über die ausdrückliche Vorschau und Übernahme in Thermo geändert; Objektdaten, opake Felder, Ψ und Bestätigungen bleiben unverändert. Separate Ug-Werte eines Glasfeldes werden nur mit ausdrücklicher zusätzlicher Auswahl zurückgesetzt. Gesperrte Wärmedaten und betroffene gesperrte Gegenräume sind geschützt. Ohne vorhandene Glasabmessungen gilt weiter der gespeicherte pauschale Uw; keine Glasfläche wird angenommen. Die Werte werden in den einzelnen Fenstern materialisiert, sodass der bestehende Uw-Rechenweg in JS sowie Python gilt. Älteres Projektformat bleibt ohne neue Vorgaben unverändert.

## Format 13 (Entwicklungsstand) – Fenster-Wertmethode und Bestands-U-Wert-Herkunft

Das globale Feld `windowThermalMode` ist optional und nur in Format 13 zulässig (ohne Feld bleibt die bisherige Fensterlogik gültig): `pauschal` verwendet ausschließlich den positiven gespeicherten `components[].u` (Uw), `detail` ausschließlich den vollständig belegten Wert aus Glas-/Rahmen-/Plattenflächen und zugehörigen Koeffizienten einschließlich Randverbund. Beide Eingabewertsätze bleiben getrennt erhalten. Fehlende aktive Werte sind unbekannt, niemals ein Ersatz durch die inaktive Methode. Türen ohne Verglasungsmodell und Rollladenkästen bleiben unverändert. Format 1–12 behalten ihren bisherigen Berechnungsvertrag ohne automatische Migration. Ältere Leser müssen Format 13 ablehnen statt vermeintlich korrekte, aber abweichende Wärmebilanzen zu liefern. Die explizite Moduswahl zählt zur Thermofreigabe jedes tatsächlich betroffenen Raums einschließlich gemeinsamer Öffnungen; Geometrie- und Objektfreigaben bleiben unabhängig. Eine Umstellung erfordert die ausdrückliche Formatbestätigung und zuvor gelöste betroffene Thermosperren.

Bei expliziter Fenster-Wertmethode ab Format 13 können bei einer opaken Fassadenplatte die Detailkoeffizienten `up` und `panelPsi` einzeln noch fehlen (Schlüssel nicht vorhanden). Dadurch ist die reine Geometrie im pauschalen Fenstermodus modellierbar, ohne erfundene Detailwerte. Im Detailmodus bleibt Uw bis zur bewussten Eingabe beider Werte unbekannt; ein ausdrücklich eingetragener Randwert von 0 ist zulässig. Ohne explizite Methode sind weiterhin nur vollständig definierte Plattenkoeffizienten zulässig.

Für frei gespeicherte positive Wand-U-Werte unterscheidet Format 13 zusätzlich `uProvenance: confirmed` (vom Nutzer als Bestandswert bestätigt, kein Mess- oder Materialnachweis) und `manufacturer` (vom Nutzer bestätigte Herstellerangabe). Kein U-Wert und keine Geometrie werden dadurch geändert. Es ist keine Fenster-Moduswahl nötig. Die vorhandenen Herkunftskategorien bleiben erhalten; Gruppenvorlagen, Konstruktionen und Teilflächen können nicht als freie Einzelwerte umetikettiert werden. Änderung der thermischen Daten löscht die Herkunft des geänderten U-Werts wie bisher.

Eine Nennwanddicken-Vorlage (`wg-standard-dicke-{inside|outside|neighbor}-{mm}`) darf in Format 13 optional `material: {name,lambda,provenance}` enthalten. `lambda` in W/(m·K), Herkunft `derived` (Material und λ belegt) oder `estimated` (Annahme). Die vorhandene Gruppen-ID und der materialisierte Gruppen-U-Wert bleiben einzige Zuordnung. Der U-Wert ist aus dem Nennmaß berechnet: U = 1/(0,13 + d/λ + 0,04) bei Außenwänden, für Innen-/Nachbarwände vereinfachend 0,13 + d/λ + 0,13 (homogene Wand). Werte werden auf sechs Dezimalstellen gerundet und in JS/Python validiert; kein Nachweis mehrschichtiger Konstruktionen. Direkte U-Wert-Vorlagen behalten die bisherige Form ohne Materialfeld. Die Quellendaten unterliegen derselben raumweisen Thermosperre wie U; individuelle Konstruktionen, Teilflächen und bestätigte Werte bleiben geschützt. Eine eindeutige Vorlage innerhalb ±1 mm der gespeicherten Wanddicke kann thermisch zugeordnet werden, ohne Geometrie zu ändern; konkurrierende Nennmaße bleiben offen. Der Einrichtungsdialog schlägt nur vorhandene, eindeutig eingegebene Dicken vor, ohne U oder Material zu erfinden.
