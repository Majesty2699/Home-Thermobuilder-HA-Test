# Roadmap – Home-Thermobuilder

Ziel: Ein einfach bedienbarer 2D-/3D-Gebäudeplaner für die raumweise Heizlast, anschließend eine native Home-Assistant-Integration zur Visualisierung realer Gebäudezustände. Die Roadmap ist eine Priorisierung, kein verbindlicher Terminplan. Entwicklungsarbeit und Tests liegen im öffentlichen HA-Repo auf `developer`; nur die ausdrücklich freigegebene Beta und Stable gelangen nach `main`.

## Aktueller Stand (30.12.2026)

| Bereich | Stand |
| --- | --- |
| Stable | 1.0.0 – stabiler Planer wie 0.3.4 plus geprüftes Kanalmenü (einmaliger Backport) |
| Beta | 1.1.0 – eingefrorener Dev-Stand 1.0.19; Praxistest ausstehend |
| Development | 1.1.63 – zehn Studio-Punkte lokal umgesetzt und gezielt geprüft; Vollgate und CI ausstehend |
| HA-Test | 1.1.62 als Developer-Vorabversion veröffentlicht (lokales Gate und GitHub-CI bestanden); praktische HA-Abnahme separat, installierte Version nicht automatisch voraussetzen. |

## Developer-Schwerpunkt 1.1.63 – Studio (30.12., 16:55–17:01)

- [x] Einheitliche Ansichtssteuerung: zentrale, nachvollziehbare Zustände für Haus/Raum, Innen/Außen/Auto, Live/Archiv, aktive Messansicht sowie manuelle und automatisch gesteuerte Präsentation. Keine konkurrierenden Resets beim Laden, bei Live-Werten oder bei der Kamerabewegung. Lokal: zentrale reine Zustandsübergänge; keine doppelte Raumfokussierung; tatsächliche Studio-/HA-/F5-Tests inkl. Live/Archiv, 10 Sekunden, Raum- und Ansichtswechsel PASS.
- [x] Präsentation als Standard einschalten (10 s echte Inaktivität; bewusstes Aus und manuelle Eingaben respektieren), nur verfügbare Ansichten und gültige Daten, Pausieren bei Raumfokus/Details/Archiv und verborgenem Tab. Lokal umgesetzt; echter SVG-Browser mit F5, 10-s-Timer, Eingabepause und ausdrücklichem Aus bestanden; Vollabnahme ausstehend.
- [x] Projektweit geräteübergreifend synchronisierte Startperspektive: ausdrückliches Speichern in privater HA-Ansichtskonfiguration (keine Änderung des Grundrisses oder der thermischen Freigaben), Winkel/Neigung/Koordinatenkonvention; Studio und native Karte lesen denselben Startzustand. Zwei getrennte Browserprofile und Konflikt/ACK testen. Lokal: privater HA-Store ohne Modell-/Bindungswrite, unabhängige Desktop-/Mobilprofile, Standardwinkel, Konfliktschutz, echte F5 und native Karte PASS; Backend-Neustart/Umbenennung im Fixture PASS.
- [x] Gebäudeumgebung und geschlossene Wohnung darunter konsistent zur gewählten Hausvorlage und Geschosslage. Keine spontane Anzeigeänderung durch Live- oder Farbwechsel; eindeutiger Innen-/Außenübergang, manuelles Ausblenden bleibt möglich. Lokal: WebGL/SVG untere geschlossene Etagen bleiben im Haus-Schnitt und in drei Messansichten sichtbar; nur oben verdeckende Flächen blenden aus; gezielter Browsertest PASS.
- [x] Sichtbarkeit von Sonne/Mond-Orbits in dynamischer Ansicht unabhängig vom Lade- und Aktualisierungstiming, korrekte Zeitzone, Live- und Archivzeit; Einstellung respektieren und fehlende Eingaben ehrlich anzeigen. Lokal: HA-Standort unabhängig vom verzögerten Sensorprofil, Wiederherstellung bei gültigem Ort, SVG-Reprojektion bei Desktop-/Mobil-Resize; echte Browsertests PASS.
- [x] Mondbahn fachlich und visuell überprüfen: unabhängige NASA/JPL-Ephemeriden für einen neutralen Beispielstandort am 30.12.2026, Azimut und Höhe, Mondphase, Orientierung und Projektion; tatsächliche Tagesbahn (nicht fälschlich geschlossener 24-h-Orbit), Horizontschnitt und Mitternacht. Kein Export realer Standortdaten. Lokal: JPL-Referenz, 23/25-h-Zeitumstellung, kontinuierlicher Horizontschnitt, echte SVG-Kamera und Archivwiedergabe bestanden; Vollabnahme ausstehend.
- [x] Fließender Übergang zwischen Temperatur-, Feuchte-, Wärme- und weiteren verfügbaren Messansichten einschließlich manueller Wechsel sowie synchroner Legende; keine unnötigen geometrischen Neuerzeugungen. Lokal: gemeinsame persistente Farb- und Pfeilebene bei manuellen und automatisch gesteuerten Ansichten, reale Browserprüfungen einschließlich deaktivierter Präsentation und reduzierter Bewegung PASS.
- [x] Animierte Wärmepfeile entsprechend gültigem, vorzeichenrichtigem Wärmestrom, keine Animation bei 0 oder fehlenden Daten; zugängliche statische Darstellung bei reduzierter Bewegung, WebGL/SVG. Lokal: richtungstreue instanzierte Marker für positive/negative Ströme, SVG-Bewegung entlang berechneter Pfeile, keine Animation ohne Wärmeansicht oder bei reduzierter Bewegung; echter WebGL/SVG-Test PASS.
- [x] Leicht transparente Innenwände in der Innenansicht mit weiterhin erkennbaren Konturen und sichtbarer Bodenfarbe in engen Bädern/Fluren. Deckkraft passend zum Schnitt, Außenfassade und Nachbarwohnungen geschlossen; keine Geometrie-/Thermoänderung. Lokal: gemeinsame Wandflächen und Stärke transparent, Außenflächen und Nachbarhöhen opak; echte WebGL/SVG-Tests in Neon/Tageslicht und Kernregression bestanden.
- [x] Studio-Renderlast begrenzen: keine unnötige Neuberechnung unveränderter Geometrie oder Daueranimation im Hintergrund; tatsächliches Desktop-/Mobilviewport- und Software-Rendering mit Wiederholungen, Messzeit und reduzierter Bewegung. Umfassende Stable-Ressourcenoptimierung und reale Handy-Abnahme getrennt. Lokal: fünf Analogwertänderungen ohne Geometrie-Neuaufbau, physische Kontaktänderung bleibt korrekt; RTX 4070 Desktop p95 18,1 ms und SwiftShader p95 50,1 ms, je 0 Buffer-Neuaufbauten und keine Long Tasks; echte mobile Touch-Gesten, ausgeblendete Szene 0 Draws, reduzierte Bewegung PASS.
## Erweiterte Standardansicht-Abnahme (Nutzerwunsch 30.12., 19:07)

- [x] Frischer Einstieg ohne gespeicherte Einstellungen, ohne Sensorzuordnung und mit teilweiser Zuordnung, echte Desktop-/Handy-Viewports, gleiche Startperspektive, intuitive Einstellungen und Zurück zur Gesamtansicht, keine falschen Offline-Meldungen, nur verfügbare Messansichten. Ladezustände und F5 im realen Browser, inklusive Tastatur und Touch. In Studio-Punkte Zustandssteuerung, Startkamera und Renderlast einbezogen: getrennte Browserprofile, echte mobile Touch-Eingaben (Raum/Zurück), nicht konfigurierte Messansichten ausgeblendet; Raumknöpfe bleiben bei Live-Daten bestehen. Synthetische HA-Teilzuordnung und Ladezustände in separaten Browser-Regressionen PASS; praktische Geräteabnahme bleibt offen.

## Nächster Dev-Geometriepunkt

- [ ] Wandversatz mit Tür: gesamter Wandabschnitt mit Tür parallel zur Flurwand um einen einstellbaren Abstand (Beispiel 0,80 m) verschieben, seitliche Anschlüsse als tatsächliche Wandstücke erzeugen bzw. anpassen. Tür bleibt zugeordnet; lichte Raumkontur, Kontakte und thermische Flächen, gesperrte Nachbarn, 2D/3D sowie Undo schützen. Keine automatische Änderung eines bestehenden Grundrisses.

## Nächster Dev-Updatepunkt

- [ ] Eigene kanalabhängige, ressourcenschonende Release-Erkennung in ThermoBuilder. HACS fragt manuell hinzugefügte Repositories laut offiziellem Quellcode alle 48 Stunden ab; Release-Hinweis anhand offizieller GitHub-Metadaten gecacht, keine HACS-Interna/Entitäten manipulieren, keine Installation, kein versteckter Netzwerk- oder Datenzugriff. Developer, Beta und Stable unterscheiden; keine Downgrade-Empfehlungen und ungültige/ausgefallene Abfrage ehrlich kennzeichnen. 

## Neue Developer-Aufträge vom 30.12.2026

- [x] Dynamische Tageslaufansicht: Sonne und Mond mit ihrer astronomisch berechneten Himmelsposition und dezenten Tagesbahnen (über/unter dem Horizont unterscheiden, Mondphase sichtbar) um das ausgerichtete Gebäude; Ein-/Ausblenden ohne Änderung des Gebäudemodells. Zeitbezug Live- bzw. Archiv-Zeitstempel in der HA-Zeitzone, Nordausrichtung und lokaler HA-Standort; fehlende Eingaben ehrlich anzeigen. Koordinaten weder exportieren noch veröffentlichen, keine externen Standortabfragen. Berechnung lokal, zwischengespeicherter Tagesbogen, keine Geometrie-Neuaufbauten beim Kameraschwenk, WebGL/SVG und reduzierte Bewegung. Vergleich mit neutralen astronomischen Referenzfällen inkl. Sommer/Winter, Mondauf-/untergang, Zeitzonenwechsel, Mitternacht und Polarregionen; Screenshot-Abnahme. Lokal umgesetzt, Referenzpositionen und echte WebGL/SVG-Ansicht bestanden. Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Dashboard-Startperspektive: im Ansichtsmenü Nord/Ost/Süd/West, eigener Kompasswinkel [0,360), Kameraneigung und Standard; ausdrückliche Auswahl speichern, optional aktuelle Blickrichtung übernehmen. Himmelsrichtung relativ zum geografischen Norden (bei unbekannter Nordausrichtung keine falsche Bezeichnung). Startposition bei erneutem Öffnen/F5 wiederherstellen, nicht während Live-Aktualisierung, Präsentation oder manueller Rotation zurückspringen. Einpassen behält aktuelle Orientierung, Standard kann bewusst zurückgesetzt werden. Lokale Ansichtseinstellung unabhängig vom thermischen Modell; Studio und kompakte HA-Karte konsistent; 2D/SVG-Ersatz, WebGL, Reload, ungültige Eingaben und unabhängige Projekte im echten Browser testen. Lokal umgesetzt; reine Richtungslogik, native Karte und tatsächliches Studio-F5/WebGL/SVG bestanden. Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Hausübersicht startet grundsätzlich mit geschlossener Außenfassade. Bei Raumauswahl oder Annäherung per Mausrad/Touch kontinuierlicher Übergang in die Innen-/Schnittansicht; beim Herauszoomen stufenlos zurück. Kein binäres Umschalten, kein Kamerasprung oder Zoom-Reset, Schwellwertbereich mit monotoner weicher Deckkraft und dynamischer Schnittregel; keine Mesh-Neuerzeugung je Frame. Innenobjekte und Rauminformationen erst im Schnitt sinnvoll sichtbar, Nachbargeschoss dauerhaft geschlossen. WebGL und SVG-Ersatz, Auswahl/Abwahl, langsamer und schneller Zoom, Rotation während Übergang, reduzierte Bewegung, Touch/Mausrad über Raumschild sowie manuelle Ansichtseinstellung prüfen.
- [x] Störenden dauerhaften Hinweis zur Wohnung darunter aus der 3D-Szene entfernen; sachliche Erklärung nur als Titel der Ansichtsoption erhalten, Gebäude-Geometrie unverändert und Browserregression prüfen. Browserregression (WebGL-Ersatz, F5, unveränderter Gebäude-Kontext) bestanden; Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Zeitachse: beim ersten Öffnen letzten 24-h-Recorder-Verlauf automatisch abrufen; gemeinsamer Cache mit Hausgrafik, keine Mehrfachanfragen, Live-Modus unverändert, manuelle Aktualisierung und Zuordnungswechsel prüfen. JS 10/10 und echter isolierter HA-Panel-Browser-Test für automatischen Recorder-Abruf/Live-/Cache-Modus bestanden; Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] 3D-Fensterflügel: Öffnungsanimation mit räumlicher Profil- und Glastiefe, festen Feldern und Zarge. Dreh-/Kippstellung und historische Kontakte auf Bauteil-Ebene, keine flache Platte, kein Rahmenverschwinden. Vermessungsneutrale räumliche Profil- und Glastiefe, 9 Rotations-Zwischenposen in Legacy und Einzelkontakt. JS 12/12, Kontakt-/Vent-Test und realer WebGL-/SVG-Studio-Browser-Test bestanden; Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Live-Fensterkontakt: gemeldete Öffnungs-/Schließflanken auch innerhalb des 1-s-Analogwertlimits unmittelbar über HA-Brücke senden; unveränderte Werte weiterhin begrenzen, alte Generationen und Profilwechsel verwerfen. Praktischen konkreten Fensterfall separat abgleichen. HA-Brücke: geänderte Kontakte sofort auch innerhalb des Analogwertlimits; alter Nutzer/Modell/Profil verworfen. Echter isolierter HA-Panel-Browser-Test bestanden; Nutzerfall nicht direkt bestätigt, Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Kompakte Farbskalen im dynamischen Studio: Temperatur entsprechend gewählter Klassen/Verlaufsskala, Feuchte und CO₂ kontinuierliche identische Farbzuordnung und exakte Grenzwerte; kategoriale Symbole für Gerätezustände; weicher Wechsel ohne DOM-/Geometriedaueraufbau. Lokal umgesetzt; gemeinsame kontinuierliche Farbzuordnung, tatsächliche Palette-/Studio-Browser-Regression und visuelle Demo-Screenshots bestanden. Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Alle bisherigen Szenenoptionen unter dem links oben schwebenden Menü Einstellungen gruppieren, störende Toolbar-Höhe entfallen lassen, alle Desktop-/Touch-Kontrollen und die Ansichtsvorschau erhalten. Lokal umgesetzt; fünf Desktop-/Mobil-Viewports samt echtem Menü-/Touch-Test bestanden. Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Öffentliche Projekt-README mit datenschutzgeprüftem, rein fiktivem Beispielhaus Sonnenblick, Originalbildern, Beispielprojekt und Import-Schritten aktualisieren; keine realen Modell-/HA-Daten. Lokal umgesetzt; Sonnenblick 6 Räume/70,90 m² und 2,65 kW Modelllast, Original-SVGs, vier tatsächlich im isolierten Browser erstellte und visuell geprüfte Studio-Screenshots, exakte SHA256-Dateien. Paketgate und Veröffentlichung 1.1.61 bestanden.

- [x] **Priorität:** Außenluft (dynamisch) direkt als thermischen Referenzbereich für Decke/Boden auswählen; Norm-, Simulations- und tatsächliche HA-Außentemperatur verwenden, fehlende Messwerte nicht durch feste Werte ersetzen. Expliziter Formatwechsel und alte Referenzen unverändert. JS/Python exakte Vorzeichen-, Teilflächen-, 0-Grad-/Ausfall- und Sperrtests, echter Browser mit Migration/Abbruch und isoliertem HA-Speichern sowie Studio-Format-11-Laden bestanden. Paketgate und Veröffentlichung 1.1.61 bestanden.
- [x] Boden-/Deckenaufbau aus eigener Materialbibliothek (z. B. Betonflachdach, Geschossdecke, Kellerdecke und Bodenplatte), Schichtdicke und U-Wert gemeinsam nachvollziehbar, Quellen und unbestätigte Annahmen markieren.
- [x] Vollständige Raumwärmebilanz inklusive Wärmegewinn, Verlust, Lüftung, Decke und Boden; alle Teilwerte einmal vorzeichenrichtig summieren. Fehlende/Null-Werte ausdrücklich kennzeichnen, keine erfundenen Pfeile. Nachweis der Übereinstimmung in allen Ansichten.

- [x] Live-Ansichten und Auswahlmenüs (Studio, HA-Karte, Details, Präsentation, Historie) anhand tatsächlich konfigurierter Messrollen dynamisch filtern: ohne CO₂-Sensor keine CO₂-Ansicht, ohne Fensterkontakt keine Fenster-Livezustandsansicht, Heizleistung nur aus gültig zugeordneten erforderlichen Messrollen oder direkter Leistungsquelle; Modell-Heizlast bleibt separat. Zugeordnete offline/ungültige Sensoren nicht verstecken, sondern eindeutig warnen; ausdrücklich vorgesehene fehlende Sensoren weiterhin als Prüfpunkt melden. Konfigurationsansicht bleibt vollständig; keine automatisch erzeugten oder entfernten Zuordnungen. Gemischte Räume und Hausübersicht, Mapping-Wechsel, F5, verfügbare/unverfügbare Zustände, Replay und Präsentation in echten Browsern prüfen.

- [x] Layout-Arbeitsansichten vollständig auf das vereinbarte Schema prüfen: U-Wert-Bibliothek, Wandmaterial/Herkunft, alle thermisch relevanten Material- oder Leistungswerte ausschließlich unter Thermo, Maße und Wandstärken im Grundriss, Geräte-/Bauteilzuordnungen unter Objekte, Prüf- und Freigabezustände unter Prüfung. Auch dynamisch nachträglich eingehängte Inspector-Elemente korrekt einsortieren; sämtliche Bauteilarten, Ansichtwechsel, direkte Prüfsprünge und Mobilbreite im echten Browser prüfen.

- [x] Einzelne Wandabschnitte im Wandeditor direkt entfernen: explizite Vorschau, welcher der angrenzenden Eckpunkte entfernt bzw. wie der geschlossene Raum verbunden wird. Maße, U-Werte, Bauteile, gesperrte Nachbarn, echte Schrägen, Polygonvalidität und Undo schützen; keine offene Raumkontur oder automatische Geometrieänderung beim Laden. Bestehende Eckpunktlöschung bleibt verfügbar.

- [x] Winkel-/Flucht-Einrasthilfe für direkt anschließende Polygonwandstücke: bei aktivem Magnet nahe einer tatsächlichen Geraden exakt auf deren Verlängerung projizieren, Maß-/Sperr- und Kollisionsregeln respektieren. Erkennbare Vorschau, bewusstes Einrasten und Rückgängig; absichtliche Knicke/Schrägen und thermisch unterschiedliche Teilflächen nicht automatisch vereinigen. Browser-Nutzerprüfung mit mehreren Annäherungswinkeln und deaktiviertem Magnet.

- [x] **Priorität: dreistufige Raumfreigabe.** Geometrie → Objekte → Thermo: Grundriss und Wandkontur zuerst separat bestätigen und sperren, danach Objektpositionen und Maße (Heizkörper, Fenster, Türen, Lüftung usw.) prüfen, bestätigen und separat sperren; erst dann Wärmeplanung bestätigen. Geometriesperre darf Objektbestätigung nicht behindern. Vorhandene thermische Sperren und alte Projektformate nicht still verändern; explizite Umstellung mit verständlicher Vorschau und Wiederprüfung, höhere abhängige Stufen bei notwendiger Entsperrung ausdrücklich lösen. Sensorzuordnungen und Live-Daten unabhängig. JS/Python-Gleichheit, gesperrte Nachbarflächen, Objektzustand und tatsächlicher HA-Speicher-/ACK-Browser prüfen.
- [x] Wandmaterial-Vorgaben: gemeinsamen Baustoffkatalog direkt auswählen, z. B. Stahlbeton 1 %/2 % Bewehrung, λ anzeigen und individuelle Eingabe erlauben. Vorhandene Wanddicke als lichte Geometrieeigenschaft verwenden, bei neuer Dicke explizit über Grundriss ändern. U = 1/(Rsi + d/λ + Rse) mit tatsächlicher Grenzlage ausrechnen; Vorschau und ausdrückliche Übernahme, keine ungefragte Änderung bestätigter U-Werte und keine falsche Bestätigung der Materialannahme. Globale und individuelle Auswahl konsistent.

- [x] Studio-Gebäudevorlagen und Umgebung: Einfamilienhaus, Mehrfamilienhaus und Hochhaus als ausdrücklich auswählbare, schematische Darstellung; Geschossanzahl, Geschosshöhe und Lage der eigenen Wohnung bewusst konfigurieren, keine geratenen realen Geschosse. Optionale frei gestaltbare Umgebung mit platzierbaren Boden-/Grünflächen, Wegen, einfacher Vegetation und Nachbarkörpern, Auswahl, Bearbeiten, Entfernen, Undo und expliziter Übernahme; keine Vermischung mit thermischem Modell. Tageslicht-/Wetterstil harmonisch übernehmen, Neigung/Nordrichtung beachten und Umgebung nur in Haus-/Außenansicht zeigen. Keine erfundenen realen Gebäude, keine externer Standortabfrage, keine zusätzliche Heizfläche oder Änderung der thermischen Bilanz. Schaltbar, mobile sparsame Geometrie, SVG und WebGL; keine Geometrie-Neuaufbauten beim Kameraschwenk, keine unnötigen Schatten/Animationen auf Mobilgeräten.

## Veröffentlichtes Zehnerpaket Dev 1.1.55

Priorisierung: zuerst reproduzierbare Bedienungs- und Live-Datenfehler, dann universelle Messrollen und Fachfunktionen. Jeder Punkt benötigt einen eigenen konkreten Abnahmetest; unfertige Punkte werden nicht als erledigt gezählt. Formatänderungen nur explizit; keine produktive Datenänderung durch Tests.

1. [x] Lade-Reihenfolge der Sensorprofile und Live-Werte in beiden Richtungen geprüft und korrigiert: reproduzierter roter Fehlalarm vor erster Live-Aufnahme beseitigt; MutationObserver ab Navigation, echte Warnung bei Ausfall und Recovery, optionale Rollen ruhig. Einzeltests bestanden; kompakte native HA-Karte liest dasselbe Sensorprofil und nutzt die gemeinsame Erwartungslogik; Browser-Regression mit verzögerter Profilantwort, optionalem/erwartetem Kontakt, unveränderter Modellrevision und zugeordnetem Offline-Kontakt bestanden. Gemeinsame Freigabeprüfung bestanden.
2. [x] Quellen-/Einheitenvalidierung numerischer Studio-Messwerte vereinheitlicht (Live, Verlauf und Heizkörper): gemeinsame reine Umrechnung, Einheiten-Vorschläge, explizite Klima-Einheit, unbekannte/ungültige Werte bleiben unbekannt. Gezielte Fach- und Browserregressionen bestanden; Vollprüfung des Gesamtpakets bestanden.
3. [x] Sensorzustand oder ausdrücklich gewähltes numerisches Attribut als Messquelle an bestehender Zuordnung; kompatible Einheiten, numerische Vorschau, separates privates Profil, Rückkehr zur Standardquelle. F5, fehlende historische Attribute, Quellenwechsel, Backend-Validierung und alte Zuordnungen gezielt geprüft; gemeinsame Vollprüfung bestanden.
4. [x] Explizite Kontaktpolarität je Zuordnung: normal/invertiert, unbekannte Zustände nicht als offen/geschlossen erfinden; einzelne Flügel separat. Zeitmarken und historische GUI exakt synchronisieren: beobachtete Kontaktzeit innerhalb eines Abtastintervalls, eindeutige Raum-/Objekt-/Flügelbezeichnung und Zustandswechsel; keine vorgetäuschten Zwischenmesswerte. Hausübersicht-Grafik lädt beim ersten Öffnen den Recorder-Verlauf automatisch und zwischengespeichert, ohne Wiedergabemodus oder Datenbank-Schreibzugriff; Exakte Kontaktwechsel inklusive kurzer Öffnung zwischen Abtastungen, normal/invertiert je gespeicherten Kontakt oder Flügel, fehlende Sensorwerte bleiben unbekannt. Gezielte JS-/Python-, echte Inspector-, Reload- und native HA-Karten-Tests bestanden; gemeinsames Paketgate bestanden.
5. [x] Legacy-Sensorstandard auf optional umstellen: nativen Bestätigungsdialog (in HA-Iframe blockiert) durch sichtbaren App-Dialog ersetzen. Abbrechen ohne Schreibzugriff, ausdrückliche Bestätigung, veraltete Profilvorschau ablehnen, Fehler sichtbar und erneuter Versuch möglich, Zuordnungen und Geometrie erhalten. Echter sandboxed HA-Panel-Browsertest ohne confirm-Mock bestanden, einschließlich Abbrechen, veralteter Vorschau und fehlgeschlagener Speicherung mit erneutem Versuch. Paketprüfung bestanden.
6. [x] Wärmebilanz-Beschriftung: tatsächliche Wandrestfläche und Öffnungen separat nach Modellwerten ausweisen; vollständig bedeckte Wand keine falsche 0-W-Beschriftung, Tür/Fenster mit eigenen U-Werten, Vorzeichen und unbekannte Werte respektieren. Bei Detail-U-Modell pauschalen inaktiven Wert ausblenden und raumbezogenen Freigabestatus richtig anzeigen. Fachtests JS/Python, 2D/3D, schmale und geteilte Türen, negativer Wärmestrom, unterdrückte unfreigegebene Werte und echter Inspector-Browsertest bestanden; gemeinsame Paketprüfung bestanden.
7. [x] Unveränderte Modell-/Profil- und Sensormeldungen vermeiden: revisionssichere No-op-Quittung ohne Store-Schreibvorgang oder Refresh; HA-Koordinator `always_update=False`, je Sensor auch unveränderte Attribute und Verfügbarkeit vergleichen. 52 unveränderte Modell-/Metadaten- und 50 Profilanfragen verursachten im isolierten Test null Store-Writes; 100 ausschließlich andere Räume betreffende Updates verursachten null erneute Sensorpublikationen, echte Messwert-/Attribut-/Offline-/Recovery-Wechsel jeweils genau eine. Keine Recorder-Historie gelöscht; tatsächliche VM-Disk-I/O erst nach Installation separat messen. Vollständiges Paketgate bestanden.
8. [x] Schematische Wohnung unterhalb: separates Modul `studio/gebaeudekontext.mjs`, Außenkontur, geschlossene Fassade mit undurchsichtigen Fenstern/Profilen, Balkon und Geländer aus dem modellierten Geschoss abgeleitet; kein Raum-Einblick, keine Live-Daten, Auswahl oder Wärmebilanzänderung. Neutraler L-Grundriss und echte WebGL/SVG-Rotation mit undurchsichtigen Depth-Write-Materialien bestanden; vollständiges Paketgate bestanden.
9. [x] Präsentationsmodus: nach 10 Sekunden Inaktivität starten, Eingabe hält die aktuelle Ansicht, nach erneut 10 Sekunden weiterlaufen. Persistente Raumfarbebene mit 500-ms-Farb-/Deckkraftübergang; WebGL- und SVG-Browsertest über Temperatur, Licht und Wärme mit unverändertem Modellaufbau, sofortiger Wechsel bei reduzierter Bewegung und realem Inaktivitätstest bestanden. Wärme-Pfeile bleiben eigener Overlay-Layer. Vollständiges Paketgate bestanden.
10. [x] Layout Builder in vier Arbeitsansichten Grundriss, Objekte, Thermo und Prüfung & Freigabe unterteilen; kontextabhängiger rechter Inspector, Auswahl und ungeänderte Eingaben beim Umschalten erhalten. Prüfung & Freigabe zeigt je Raum alle bestätigten, offenen, widersprüchlichen und gesperrten Angaben (Geometrie, Öffnungsmaße, thermische Daten, Heizkörper und Referenzen), Fortschritt und direkte Sprünge zum zuständigen Feld oder Objekt; bewusst bestätigen/entsperren, keine pauschale Bestätigung ungeprüfter Daten. Zentrale Validierung und Speicherlogik beibehalten; echte Nutzerabläufe, bestehende Sperren und Reload prüfen. Gezielte reale Browser-Nutzertests (vier Reiter, direkter Prüfsprung, unveränderte Auswahl und Speicherung, HA-Revisionsschutz, Fenster-/Wand-/Heizkörper-Regression) bestanden; vollständiges Paketgate bestanden.

## Veröffentlichtes Zehnerpaket Dev 1.1.56

1. [x] Einheitliche Gerätemeldungen: Importprüfung gelb dauerhaft (auch Konflikt mit genauer Ursache), tatsächliche HA-Gerätediagnose wie niedrige Batterie gelb blinkend, erwarteter fehlender Sensor rot dauerhaft, nicht verfügbarer/offline zugeordneter Sensor rot blinkend. Tatsächliche Entitäts-/Gerätelinks aus HA-Registry, keine Namensheuristiken; optionale Rollen neutral, Offline > fehlende Zuordnung > Gerätewarnung > Importprüfung. Gemeinsames Statusmodul; Studio- und native Browserwarnung, Recovery, Ladefolge und kein Schreibzugriff gezielt geprüft; vollständiger isolierter Zwischenstand 104/104 bestanden (180,004 s; Laufzeitziel knapp überschritten).
2. [x] Frei benennbare zusätzliche Sensor-Messrollen an Raum/Gebäude/Bauteil getrennt von Standardrollen, ohne doppelte Kontaktzählung. Strikte private Profilvalidierung, explizite numerische Zustands-/Attributquelle, optionale Zuordnung, Einheitenprüfung, Recorder-Verlauf und Raum-/Hausanzeige; echte Browser-Speicherung und Reload ohne Modelländerung, JS/Python gezielt bestanden.
3. [x] Separate private Studio-Zuordnungsprofile importieren/exportieren, Konfliktvorschau mit standardmäßig ungewählten Gruppen, ausdrückliche Entwurfsübernahme und anschließend separate Speicherung; keine Projektgeometrieänderung. Basissensoren im Planmodell bleiben bewusst im Grundriss. Fachtests und echter Browserimport geprüft; vollständiges Paketgate ausstehend.
4. [x] Temperaturansicht: editierbare Temperaturgrenzen und Farbskala mit passender Legende, persistent; unbekannte/nicht verfügbare Messwerte nicht einfärben, dieselbe Skala in 3D/SVG, Vorschau und Wiederherstellung des Standards prüfen.
5. [x] Nordausrichtung/Azimut des Geschosses explizit eingeben und eindeutig im Grundriss anzeigen; unbekannt bleibt unbekannt, Geometrie unverändert.
6. [x] Sonnenstand und eigener realistischer Tageslichtmodus abhängig von verifizierter Orientierung, Ort und Uhrzeit (Live und Verlauf); drehbarer Nordpfeil im Grundriss, dynamische Schatten und weiche Übergänge zu Abend/Nacht; explizit zugeordnete HA-Wetterentität zur Beleuchtung bei Wolken/Dämmerung, transparente Modellannahmen, kein erfundener Wetterwert.
7. [x] Badheizkörper-Auswahl um dokumentierte Hersteller-Katalogdaten ergänzen; exakte Baugröße, Nennleistung, Exponent und Tiefe nur aus belegten Quellen, manuelle Werte bleiben möglich.
8. [x] Wandmaterial/-aufbau als gemeinsame Vorgabe und individuelle Dicke mit abgeleitetem U-Wert; Herkunft gemessen, abgeleitet oder geschätzt unterscheiden, keine unbeabsichtigte Änderung vorhandener lichter Maße.
9. [x] Maßketten und angrenzende Wandkonturen: sichere Vorschau betroffener Wände, Kontaktflächen und Bauteile bei Maßkorrektur, zuerst Konflikte und bestätigte Räume anzeigen; keine stillen Änderungen fremder Raummaße.
10. [x] Architektur: einen konkreten bestehenden Geometrie- und Anzeige-/Statuspfad in verständliche deutsche Fach-/Model/Service/View-Module zerlegen, bestehende Modulabhängigkeiten/Tests und Entwicklerleitfaden aktualisieren, öffentliche Adapter und Projektformate unverändert lassen.

## Veröffentlichtes Zehnerpaket Dev 1.1.57

Vollständig verifiziert: 104/104 Tests in 177,637 s, exakte GitHub-CI erfolgreich und Developer-Vorabversion veröffentlicht.

1. [x] Fester Blendrahmen/Fassadenprofile bleiben stehen, unabhängig beweglicher Gläser und Flügelrahmen. Sammelkontakt mit nur schematischer Flügelaufteilung kennzeichnet die Flügelposition als unbekannt, statt Öffnung zu behaupten. Feste Rahmenmarken auch im Live-Grundriss und sichtseitiger Rahmenversatz außen. Tatsächlicher Studio-WebGL-/SVG- und nativer HA-Karten-Browsertest einschließlich Kontextverlust bestanden; thermische Maße unverändert.
2. [x] Beleuchtung: tatsächlich von der zugeordneten HA-Entität gemeldete Helligkeit, RGB-Farbe und Kelvin-Wert im aktuellen und Recorder-Zustand, sichtbarer RGB-Farbpunkt am platzierten Leuchtenobjekt (WebGL und SVG), kontrastreiche Textlabels; Aus/fehlende Werte ohne erfundene Farbe oder Helligkeit. Alte Archive kompatibel, ungültige Attribute abgelehnt. Live-/Recorder-Fachtests sowie echte Studio- und Timeline-Browsertests bestanden.
3. [x] Lüftung: Betrieb, Richtung und Lufttemperatur als getrennte Live-/Recorder-Zustände lesen. Unbekannte Richtung erzeugt keinen Pfeil, unbekannte Temperatur neutraler Pfeil bei bekannter Richtung, bekannter Lüfterbetrieb bleibt sichtbar. Tatsächliche Temperaturfarbwerte in WebGL (alle vier Themen) und SVG identisch; Luftstrom-Overlay hat keinen Einfluss auf Picking/Kamera, weniger Allokationen bei reduzierter Bewegung. Native Datenquelle, Recorder und echte Browser-Regression bestanden.
4. [x] Ereignisnavigation: eigene klickbare Zeitmarkenspur, separater Regler, eindeutige Auswahl auch mehrerer gleichzeitiger Ereignisse, Ereignisliste ermöglicht Sprung zum tatsächlichen Zeitpunkt und Raum; explizit aufgezeichnete Geräteposition oder Komponente/Flügel farblich fokussieren, Kamera auf betreffende Wand, keine HA-Zuordnungsänderung. Exakte Kontaktübergänge bleiben synchron, andere Messwerte behalten ihren ausgewiesenen Stichprobenzeitpunkt; Demo erzeugt nur synthetische Zustandswechsel. Fachtests, echter mobiler Timeline-Klick, Studio-Raumsprung und exakte Flügelmarkierung in WebGL/SVG bestanden.
5. [x] Private Zuordnungsprofile versionierte lokale Datei mit Quellraum-/Bauteil-/Flügelbezeichnungen (keine Raumgeometrie/Messdaten, alte v1-Dateien lesbar). Fremdprojekt mit standardmäßig ungewählten, ausdrücklich passenden und eindeutigen Zielen; Raumfilter, Heizkörper, Geräte, freie Rollen und gültige Sensorlogik remappen. Zielbestand bleibt bei nicht ausgewählten Räumen erhalten, Konflikte/ungültige Positionen werden angezeigt, Gruppen vor Entwurfsübernahme gemeinsam validiert. Basis-Sensoren im Planmodell nicht verändert. Fachtests und tatsächlicher HA-Studio-Dateiimport mit expliziter Raumzuordnung, unverändertem Modell und separatem Speichern bestanden.
6. [x] Tages-, Wochen- und Monatsenergie: rollierende letzte vollständige 24/168/720 Stunden aus ausschließlich ausdrücklich zugeordneten Energiezählern der HA-Langzeitstatistik. Gefilterte Metadaten, kWh-Einheit und Stunden-Summen; nur aufeinanderfolgende vollständige Stunden zählen, Lücken/negative Differenzen nicht überbrücken. Teilabdeckung, Quelle und Zeitgrenze je Zähler/Verbraucher sichtbar, keine künstliche Ergänzung mit W, keine Doppelzählung, expliziter read-only Abruf und kein Recorder-Schreibzugriff. Reale Panel-Fixture und Fachtests bestanden. [Offizielle Recorder-WebSocket-Schnittstelle](https://github.com/home-assistant/core/blob/dev/homeassistant/components/recorder/websocket_api.py).
7. [x] Testlaufzeit optimiert: exakt 104 identische Qualitätsprüfungen, Browser ohne WebGL mit frischem Profil/Port begrenzt zu zweit überlappt, reale 10-s-Präsentation unverändert; GPU-/Performance-/Update-Tests weiterhin einzeln. Vergleich desselben Sechserstands: 183,873 s seriell → 174,944 s, 8,929 s / 4,86 % schneller, beide vollständig bestanden. Browser-Gruppenlaufzeit jetzt einzeln im Gate dokumentiert.
8. [x] Raumfreigabe fachlich erneut geprüft: nur wirklich vorhandene opake Wand-/Materialrestfläche verlangt U-Wert; vollständig belegte Fassade und Materialteilflächen kein erfundener Rest-U. Positive Restfläche bleibt bei fehlendem U gesperrt. 21 JS/Python-Freigabefälle, 15 Sperrentscheidungen, 7 Freigabetests sowie Vorzeichen, Wand-/Öffnungsabzug und echte Browser-/Backend-Prüfung. Roadmap-Altstatus korrigiert; Wärmebrücken, komplexe Referenzzonen, DIN-Nachweis und reale HA-Abnahme ausdrücklich offen.
9. [x] Desktop-Zeitleiste endet vor der rechten Detailleiste; auf schmalen Bildschirmen jeweils nur eine Leiste aufklappen, vorher geöffnete Zeitleiste beim Schließen der Details wiederherstellen, genaues Objekt und Archivzustand bleiben. Eigener Inspector-Scroll ohne Dokumentüberlauf, lange Profilwerte umbrechen. Reale Chromium-Tests 1850/1280/390/740 px, kurze Mobilansicht, genaues Objekt, native Karte und Ladefolge in beiden Richtungen bestanden.
10. [x] Bestehende Archiv-/Zeitleisten- und Recorder-Codepfade wirklich in Model/Archiv, Model/Shared, View/Zeitleiste und Service/HA-Recorder aufgeteilt. Gemeinsame numerische Messwerte/Energie-Zählerrichtungen und Stundenstatistik ohne doppelte Implementierungen; öffentliche Legacy-Einstiegspunkte und Projektformate unverändert. Neue Studio-Schichten in Abhängigkeits-/Zyklusprüfung, Build-/Versandpfade, echte Browser und Fachtests geprüft; finaler visueller Vergleich zum Release-Commit folgt.

Die ausdrücklich für Stable reservierten Funktionen folgen separat. Eine Beta wird erst nach Bearbeitung der gesamten Entwicklerliste sowie überprüfbarer Qualität und HA-Praxistest freigegeben.

## Zehnerpaket Dev 1.1.58 – vor der Beta

1. [x] Oventrop AQ Herstellerkennlinie 10–170 l/h, Druckgrenzen und sichere Auslegung; exakt belegte Tabelle, JS/Python-, vorhandene Inspector-/Berichtsregression bestanden.
2. [x] Explizite lesende HA-Zeitplan-/Automationsanzeige und historische gemeldete Attribute, klare Unterscheidung aktiv/laufend; JS/Python, Dashboard und echtes isoliertes HA-Panel mit expliziter Profiländerung bestanden.
3. [x] Exakte Licht-/Rollladen-/Lüftungs-/Klima-Geräteereignisse zwischen Abtastungen, strikte Archivvalidierung, keine nachträgliche Temperaturinterpolation; Fachtests und echter Ereignisklick bestanden.
4. [x] Manuelle sichere Außenkontur inklusive L-Form, exakte Bearbeitung, optionale Vertikalmaße, Formatmigration, Überschneidungs-/Sperrprüfung, Undo und thermische Neutralität; Fachtests JS/Python und tatsächlicher Layout-Browser bestanden.
5. [x] Orthogonale Polygon-Randaussparung für rechteckige Schächte, Öffnungs-/Wand-/Sperrprüfung und klare Grenzen für Innenlöcher, Diagonalen und Konflikte; JS/Python und echter Platzierungs-/Undo-Test bestanden.
6. [x] Klickbare Wärmefluss-Details für Layout, Studio und kompakte HA-Karte mit tatsächlicher Modellzeile und Vorzeichen; Tastatur, WebGL-Klick, SVG-Ersatz und native Browserregression bestanden.
7. [x] Heizenergie je Heizkörper und Raum: gemessene Wasserleistung integriert oder passive Modellschätzung getrennt, Datenquellenidentität, Coverage und doppelte Quellen abgesichert; Fach-, Archiv- und Dashboard-Browser-Prüfung bestanden.
8. [x] Universelle freie Messrollen direkt aus der Geräteübersicht und am Objekt, präzise Änderung/Entfernung, Druck-Einheitenfamilie, keine stillen Zuordnungen oder Wärme-/Energiesummen; Fachtests und realer isolierter HA-Panel-Nutzerablauf bestanden.
9. [x] Energieflussrichtung und Bewegungspräferenz sichtbar, null/unbekannt/unplausibel nicht animiert; tatsächlicher Browser und reduzierte Bewegung bestanden.
10. [x] Tatsächliche Geräte-/Marker- und Heizkörperlogik als reine Model/Shared-Module herausgelöst, HA-Recorder-Adapter und Views getrennt; gezielte Fach- und Browserregression bestanden, Architekturvergleich und vollständiger Paketgate vor Veröffentlichung.

### Abnahme vor der nächsten Beta (keine Stable-Erweiterungen vorziehen)

- Die konkreten Punkte der Entwicklungsrunden 1.1.55–1.1.58 sind implementiert und in isolierten Fach-/Browserabläufen geprüft; das gemeinsame Gate für 1.1.58 ist bestanden; die reale HA-Abnahme steht noch aus. Bestehende Fehlermeldungen am realen Grundriss erst nach gesonderter Nutzerinstallation nachstellen, nicht als behoben behaupten.
- Reale Abnahme: Aktualisierung aus dem Developer-Kanal, nötigen Frontend-Neustart und native Karte, F5-Ladereihenfolge, Sensorstandard/Zuordnungen, mobile und schnelle Kameragesten, Wetter/Sonnenentität und Nordausrichtung, Präsentation, Recorder-Ergebnisse und tatsächliche HA-VM-Schreiblast.
- Reale Wohnungsgeometrie separat prüfen (Kontaktfläche großes Bad/großes Schlafzimmer, versetzte Wand und Schachtmaße, Fenster-/Türabstände). Keine Maße, thermischen Freigaben oder Sensorzuordnungen ohne explizite Bestätigung ändern. Vollständige Norm-/Wärmebrückenvalidierung, komplexe Referenz-/Mehrgeschossmodelle, Modbus/Steuerung, eigene Hardware, HD/Möbel/KI und Lizenz-/Vertriebsstrategie bleiben separate Stable-Arbeit.
- Erst nach der praktischen Abnahme und ausdrücklicher Freigabe den eingefrorenen Developer-Stand als nächste Beta 1.2.0 nach main übernehmen. Developer-Tests bleiben in developer; exakter Architekturvergleich und vollständige Kandidatentests bleiben Pflicht.

## Zehnerpaket Developer 1.1.59 (Freigabeprüfung)

1. [x] Tageslauf: räumlicher Farbverlauf, wetter-/tageszeitabhängige Grundfarbe, dezentes Bodenraster; Raumauswahl im Layout blendet Außenflächen im 3D-Innenschnitt aus, Hausansicht und 2D erhalten sie; WebGL/SVG-Regression.
2. [x] Raumschilder: echte Raumtemperatur in Zuhause/Temperatur, optionale fehlende Sensoren neutral ohne Text, echte Warnungen erhalten; WebGL/SVG-Regression.
3. [x] Vier vorgeschlagene Farbpaletten mit Blau-Rot, fließendem Verlauf oder bisherigen drei Klassen, individuelle Grenzen und Farben, lokales Speichern; Fach- und Browserregression.
4. [x] Farbeingabe: sofortiger leichter Farbstreifen, auf 180 ms Ruhe verzögerte 3D-Vorschau, 60 Eingabeereignisse ohne synchronen Dashboard-Neuaufbau; reale HA-Panel-Fixture.
5. [x] Kompakter kontrastreicher Nordkompass mit Winkelmarken und unbekanntem Status, Auswahl per Klick oder Zahl als Entwurf, ausdrückliches Speichern; 72 px, F5, Sperre und unveränderte Geometrie im echten Layout-Test.
6. [x] Kontrast und lesbare Beschriftung: klarere Raumetiketten in 2D und hellen 3D-Stilen, dunklere semi-transparente Hausinfo ohne Unschärfe; falsch codierte Raumprüfungs-Umlaute repariert, UTF-8-Buildprüfung und exakte Browser-Texte.
7. [x] Haus-HA-Zuordnung: Wetterbereich zeigt bestehende Außentemperatur-Entität und direkten Layout-Zugang zur manuellen/Live-Eingabe, getrennt von Normwert; Schutz nicht gespeicherter Profilentwürfe, keine doppelte Datenquelle.

8. [x] Wetterentität als explizite Außentemperaturquelle: Attribut temperature und temperature_unit, Celsius/Fahrenheit, Offline/fehlende Werte unbekannt, Layout, native Karte, Backend, Studio und Recorder; keine automatische Zuordnung oder Formatmigration.
9. [x] Thermo-Kennzahlen und Live-Temperaturdetails ausschließlich im Thermo-Arbeitsbereich, geometrische Kennzahlen weiter sichtbar; echte Arbeitsansichten ohne Speicherung.

10. [x] Linke Projektleiste entlasten: globale Gebäude-/Thermo-Einstellungen im aufklappbaren zentralen Thermo-Bereich, Temperaturmodus kompakt, Standard-Innenwandstärke nur unter globalen Grundriss-Vorgaben, responsive Eingaben ohne horizontalen Überlauf und direkter Link aus dem Wetterbereich; keine Modelländerung.

Punktmarkierungen bedeuten Umsetzung, nicht Freigabe; zehn Punkte komplett prüfen.

## Zehnerpaket Developer 1.1.60 (Freigabeprüfung)

1. [x] Fenster-Teilfelder: eindeutige Feldnummer und Material-/Flügelart, im Thermo-Reiter nur die zum jeweiligen Glas bzw. Plattenfeld gehörigen Koeffizienten; Materialumwandlung im Objekt-Reiter.
2. [x] Außenflächen und Balkone sind mit Maus oder Touch direkt auswählbar. Eine Verschiebegeste bleibt eine Kamerabewegung, Auswahl ohne Änderung der Geometrie.
3. [x] Offene Bestands- und Planungsangaben je Raum sichtbar, mit direktem Sprung zum relevanten Objekt/Feld. Automatische Vorgaben, fehlende Maße und nicht festgelegte Bauarten sind nicht still bestätigt.
4. [x] Live-Außentemperatur: explizite Wetterentitäten und kompatible Sensoren in der Auswahlliste, Wetter zuerst auch bei großen HA-Registries; manuelle Eingabe bleibt möglich. Keine automatische Zuordnung oder Änderung des Normwerts.
5. [x] Kompakte HA-Karte: Quellenname und tatsächlicher HA-Verfügbarkeitszustand im Aktivitätsfeed, alte Meldungen nicht als aktuell, fehlende Außentemperatur begründet unvollständige Wärmeansicht.
6. [x] Native 3D-Wärmepfeile vollständig sichtbar und anklickbar oberhalb der Geometrie, vorzeichenrichtige Modellwerte, keine Änderung der Berechnung oder gefälschte Messwerte.
7. [x] Wandkontaktübersicht: Bruttofläche, eindeutig zugeordnete, verbleibende und mehrdeutige Teilflächen getrennt in m², tatsächliche Lage/Höhe und genaue Gegenräume. Nicht zugeordnet bedeutet nicht automatisch Außenluft; keine automatische Modelländerung.
8. [x] Gegenüberliegende, eindeutig geometrisch zugeordnete Fenster/Türen direkt in der Wand-Objektansicht auflisten; Objektname, Raum, Breite, Lage; Auswahl öffnet exakt das Originalobjekt ohne kopierte Bauteile. Die Wandkontakt- und Objektanzeige in einem deutsch benannten lesenden View-Modul gekapselt.
9. [x] Inkompatible Messwerte/Einheiten führen bei erreichbarer HA-Entität zur gelben Datenwarnung statt fälschlichem Offline-Hinweis. Getrennte Wiederherstellung, tatsächliche HA-Unverfügbarkeit rot; die optionalen Gründe über Live- und Archivdaten ohne Änderung des bisherigen Statusvertrags erhalten.
10. [x] Flügelkontakte und Renderstil: dieselbe optionale/erwartete Behandlung in Grundriss und Schnitt, keine rote Meldung während des Profilaufbaus; zugeordneter ungültiger Messwert gelb, Offline rot, fehlende erwartete Zuordnung rot. WebGL berücksichtigt explizite Warnart und verwendet zugehörigen Konturfarbton.

Gezielte Fach-/Browserabnahmen, vollständige lokale und GitHub-CI-Gates vor Veröffentlichung.

## Ergänzungen zur nächsten Entwicklungsrunde

- Geometrie: durchgehende logisch zusammengehörige Wandfluchten mit vollständiger lichter Gesamtlänge, gemeinsame Verschiebung, tatsächliche Gegenwandzuordnung und sichere automatische Vereinigung nach einer echten Geometrieänderung. Unterschiedliche thermische Teilabschnitte, Bauteile, Maßsperren sowie bestätigte Nachbarräume schützen. Exakte Ausrichtung einer Polygonstufe darf eine Nullkante entfernen, ohne Öffnungen zu verlieren. Keine automatische Änderung beim Laden; echte Browser- und Fachtests.

- Verbindlicher gemeinsamer Meldungsstandard in Studio, Layout und kompakter HA-Karte: gelb dauerhaft = Importprüfung; gelb blinkend = Gerätewarnung (z. B. tatsächlich gemeldeter niedriger Batteriestand); rot dauerhaft = vorgesehener, nicht zugeordneter Sensor; rot blinkend = zugeordneter Sensor bzw. Gerät offline. Nicht vorgesehene Rollen neutral. Priorität Offline, fehlende Zuordnung, Gerätewarnung, Importprüfung; alle Ursachen im Detailfenster. Blinken bei reduzierter Bewegung durch statische Farbe plus Text ersetzen. Keine geratenen Batteriewarnungen; nur belegte HA-Diagnose/Verfügbarkeit. Zentrale Statusklassifikation und gemeinsame View-Komponente, Browserprüfung aller vier Zustände und Laden/Reconnection ohne falsche Meldung.

- Vorzeichenbehaftete Netto-Wärmebilanz getrennt von nichtnegativem Raum-Heizbedarf summieren; interne Verluste/Gewinne heben sich in der Netto-Gebäudebilanz auf. JS/Python-Gegenfall +20/-20 W, Pfeilrichtung und unbekannte Werte gezielt bestanden. Falsche Flucht-Hilfslinien nur nach tatsächlicher Koordinatenprüfung anzeigen; versetzte parallele Wände nicht beschriften. Gezielte Geometrie- und Browser-nahe UI-Tests bestanden. Vollständiges Paketgate ausstehend.
- Kamerarotation und Mausrad: lokaler WebGL- und SVG-Einpassmaßstab winkelunabhängig, Mindestzoom 80 % des Einpassmaßstabs, Mausrad auch über verschieblichen Raumschildern, Klick bleibt erhalten. Gezielte reale Browser-Nutzerprüfungen (Drehung, Zoom-Gegenschritte, Begrenzung, direkter Mausrad-Event über Label, SVG-Ersatz, native Karte und WebGL) bestanden; vollständige Paketprüfung ausstehend.
- Verbindliche Entwicklerkoordination ([CONTRIBUTING](CONTRIBUTING.md)): eine Issue-Zuständigkeit, ein Branch, Draft-PR, Konfliktabstimmung, Review und CI. Externe Codebeiträge und Repository-Schutz erst nach Rechteklärung/gesonderter Freigabe.

- Globale, projektbezogene U-Wert-Vorgaben für automatisch erkannte Wandarten, ohne fest kodierten Außenwandwert für konfigurierte Projekte. Explizite individuelle Wandwerte und bestätigte/gesperrte Daten beibehalten, gemeinsame Wände beidseitig synchronisieren. Teilkontakte und unbekannte Grenzen gesondert prüfen, keine fehlende Geometrie als echte Außenluft annehmen. JS und Python identisch.
- Türen auf gegenüberliegenden Seiten einer gemeinsamen Wand: beide Öffnungen in der direkten Wandansicht zeigen. Symmetrische Positionierung wahlweise vom Wandsegment oder der vollständigen Raumspanne; Zwischenabstand eingeben, Maßgrenzen prüfen, Zentimeterrundung transparent zeigen. Keine Bauteile erzeugen oder unbeabsichtigt verschieben.
- Architekturstandard verbindlich für neue Funktionen; bestehende Monolithen bereits im Developer-Kanal schrittweise in deutsche, sprechende Model-/Fachlogik-/Validierungs-/Services-/Adapter-/View-Module und echte Shared-Bausteine zerlegen. Pro Umzug menschlich verständliche Einstiegspunkte, Abhängigkeiten, kurze Modulverantwortung und unveränderte Nutzer-/API-Tests. Kein großer Umbruch oder KI-Wissen als Voraussetzung. Automatisierter Architekturvergleich je Beta/Stable; Stable-Freigabe separat.

## Universelle Sensorintegration (neuer verbindlicher Schwerpunkt)

- Hersteller- und protokollunabhängig: HA-Entität, Geräte-/Bereichs-/Label-Metadaten, Modellobjekt und fachliche Messrolle getrennt halten. HA ist zunächst ein Adapter, nicht das Datenmodell. Spätere Modbus-/ESPHome-/weitere Adapter müssen dieselben Messrollen bereitstellen können.
- Zentrales Register für Messrollen und Fähigkeiten (Temperatur, Feuchte, CO₂, Druck, Volumenstrom, Leistung, Energie, Öffnungszustand, Stellgrad, Betriebszustand usw.) mit kanonischen Einheiten, Wertebereich und erlaubter Zustands-/Attributquelle. Frei benennbare zusätzliche Sensoren an Raum, Gebäude oder Bauteil. Mehrere Messrollen desselben Geräts getrennt zuordnen.
- HA-Entitäten nach tatsächlicher Einheit, Geräteklasse und Attributfähigkeit vorschlagen, nicht nach Hersteller oder Namensmuster. Manuelle Auswahl bei fehlenden Metadaten mit expliziter Bedeutung/Einheit/Zustandspolarität und Messwertvorschau; inkompatible bzw. Diagnosewerte nicht still als Fachmessung interpretieren. Bereits verwendete Entitäten mit genauem Verwendungsort anzeigen; bewusste Mehrfachnutzung sinnvoller Referenzwerte erlauben, physische Kontakte nicht doppelt zählen.
- Einheitliche Lese- und Validierungsschicht für aktuelle Messung und Verlauf, Einheitenumrechnung, unavailable/unknown, Zeitstempel, Datenlücken und Vorzeichen; keine erfundenen Messwerte. Fachliche Heizlast und Geometrie unverändert. Eingabe und Anzeige zentral sowie am jeweiligen Modellobjekt, explizit speichern/ändern/entfernen/nicht vorgesehen, ohne Gerätebefehl. Formatwechsel nur nach Zustimmung, vorhandene Zuordnungen verlustfrei erhalten.
- Abnahme: neutrale Sensoren mindestens zweier verschiedener Hersteller- und Entitätsstrukturen, GA-/Bereichs-/Label-Funde, generischer Sensor mit eigener Rolle, Zustands-/Attributquelle, Einheiten und invertierter Kontakt, Offline/Reload, Verlauf und verbotene Doppelzählung; standardisierte JS/Python- und Browser-Nutzerprüfungen. Kein Zugriff auf produktive HA-Geräte ohne Freigabe.

## Verbindliche Arbeits- und Abnahmeliste (29.12.)

Diese Liste ist die zusammengeführte Übersicht aus den bisherigen Absprachen. Die Einzelanforderungen und Nachweise stehen in den nachfolgenden Abschnitten. `Implementiert` bedeutet nicht automatisch in HA praktisch abgenommen; ein fehlender Bestandteil bleibt offen. Erst bestehende Funktionen fachlich und praktisch stabilisieren, dann neue Stable-Funktionen hinzufügen. Reihenfolge der Erfassung und Anzeige: **Geschoss → Räume/Wände → Fenster/Türen → Heizung → Sensoren/Zuordnung**. Geometrie und Wärmedaten getrennt von laufenden Messdaten.

| Gruppe | Noch zu tun / Abnahmekriterien | Ziel |
| --- | --- | --- |
| 1. Geschoss und Ausrichtung | Lichte Maße, Geschosshöhen, Boden-/Deckenstärken, Nordausrichtung/Azimut, Sonnenstand und Lichteinfall abhängig von Ort/Zeit; gesamte Etagen kopieren/spiegeln, fremde Wohnbereiche als Referenz, Außenansicht oben/unten, Außenbereiche und Balkongeländer | Dev-Stabilisierung / Stable-Mehrgeschossigkeit |
| 2. Räume und Wände | Magnetisches Einrasten und Importversatz, echte gemeinsame Wandabschnitte, konsistente Wandstärke und beidseitige U-Werte, Türzugehörigkeit, Textzentrierung in konkaven Räumen, Materialbibliothek, Wärmeübergänge und Referenztemperaturen; raumweise Geometrie-/Thermik-Freigabe und Sperren (siehe unten) | nächster Dev-Schwerpunkt |
| 3. Fenster / Türen | Glas-/Platten-/Rahmenflächen, automatische Pfosten-/Sprossenbreiten, freie Feldwahl mit Nummer/Hervorhebung und passendem Inspector, Dreh-/Kipp-/Festglas und Türen mit korrekt normierter Griff-/Anschlag-/Öffnungsrichtung in 2D/3D, Rahmen sichtbar bei Öffnung, unabhängige Kontakte und korrekte Zuordnung zu Wand/Raum; einzelne Flügel bewegen, nicht ganze Front. Varianten für Rollladenkasten, dreifache Verglasung und physische Rollläden praktisch prüfen | Dev-Regression / Stable |
| 4. Heizung | Heizkörper- und Badheizkörperkatalog vervollständigen, korrekte Länge/Höhe/Tiefe/Nennleistung und Exponent; Zentrierung zur Platte, Wand-/Eckkollision, Thermostatposition/-ausrichtung, getrennte Plan- und Live-Daten. Heizkörperauslegung mit Raumlast, Vor-/Rücklauf, Volumenstrom und hydraulischem Abgleich; Hersteller-Ventile einschließlich druckunabhängiger Varianten, Lüfterkennlinien; keine erfundenen Katalogdaten | Dev-Wärme / Stable |
| 5. Raumweise Wärmefreigabe | Norm-/Ist-Rechenmodell, Eingabeprüfung nach Fachstandard, teilfertige Wohnung bereits raumweise auswertbar, fehlende Einzelwerte als Prüfaufgaben, Wärmepfeile nur für belastbare freigegebene Grenzflächen; Auslegung und Heizkörperdeckung getrennt, Gesamtsumme nur vollständig bzw. klar als Teilsumme | nächster Dev-Schwerpunkt |
| 6. Raumweise Objekt- und HA-Zuordnung | Grundfunktion implementiert und in echten Browser-Nutzerabläufen geprüft (Bereiche/Labels, Gerät/Entität/Objekt, genaue Rolle, direktes Bearbeiten, Speichern/Entfernen und Wiederherstellen, optionale Sensoren, keine ungefragte Zuordnung). Universelle frei benennbare Messrollen auch direkt am Objekt, Kontaktpolarität und Profilimport/-export umgesetzt; vollständige reale HA-/Stable-Praxisabnahme offen. | Grundfunktion und Erweiterungen implementiert; reale HA-Abnahme offen |
| 7. Studio und Bedienung | Kompaktes responsives Dashboard ohne Seiten-Scrollen, lokale Details ohne Überdeckung, Planer nur für Maße/Nenndaten, Studio für Nutzung; vollständige Raumnamen, korrekte Rotation und schnelle echte Browserbewegungen (1.1.45), Zeitleiste standardmäßig verborgen; verbleibende Fenster-/Türdarstellung und mobile Bedienung testen. Klare Fehleranzeige, F5/Frontend-Hinweis und zuverlässiges Speichern bei Ansichtwechsel | Dev-Praxisabnahme |
| 8. Live, Energie und Historie | Begrenzter Recorder-Verlauf, 24h-Playback synchron für Sensoren/Fenster/Heizung/Lüftung/Rollläden/Licht/Wetter/Sonne, reale vs. hypothetische Werte unterscheiden, Temperatur-/Feuchte-/CO2-/Energie-/Tarif-/Verbrauchsübersichten, Wärmeströme historisch nur bei belastbaren Daten. HA-VM-Schreiblast messen und unnötige unveränderte Writes reduzieren | Dev-Optimierung / Stable |
| 9. Heizungssteuerung und eigene Sensoren | Modbus TCP/RTU und dokumentierte Herstellerbusse (eBUS/EMS/KNX über geeignete Bridge); gerätebezogene Registerprofile, Istwerte, freigegebene Vorlauf-/Heizkurven-Sollwerte mit Grenzwerten, Rücklesen und Fehlerverhalten; keine konkurrierende Regelung. ESPHome-/Matter-over-Thread-Sensormodul für abgeglichene Vor-/Rücklauftemperatur, optional Volumenstrom. Erst Simulation und ausdrückliche reale Freigabe | Stable |
| 10. Architektur, Qualität, Release | Model/View/Shared/Services/Validierung nach vereinbarter Struktur, sprechende deutsche Dateinamen und Variablen; visuelle Architektur + Diff für jede Beta/Stable exakt zum Commit. Automatisierte Standard-Nutzerabläufe, vollständige Tests/Datenschutz/Vendorprüfung, Laufzeitziel, Migration nur nach Bestätigung, reale HA-/Beta-Abnahme und verlässlicher Marketplace; dauerhaft kostenlos, freiwillige Unterstützung separat | verbindlich vor Stable |
| 11. KI-Raumdesigner und HD | Vorschläge für maßstäbliche Einrichtung und vorhandene Möbel mit Kollisions-/Öffnungs-/Laufweg-/Heizkörperfreiraumprüfung, bearbeitbare Varianten nur nach ausdrücklicher Übernahme. Realistische Material-/Möbel-/Lichtdarstellung nach stabiler Funktion; lokale Daten bevorzugen | Stable |

### Raumweise Freigabe: Heizlast und Wärmepfeile (verbindlich)

**Stand Developer 1.1.57:** Zwei Sperren, explizite Formatmigration, vorläufige Modelllast, Heizkörper-Nennwertprüfung, raumweise Wärmefreigabe und gerichtete Pfeile in neutralen JS/Python-, Chromium- sowie HA-Panel-Tests umgesetzt. 1.1.57 veröffentlicht nach 104/104 Tests und GitHub-CI; praktische HA-Abnahme am eigenen Grundriss separat. Vollständig verglaste Wand und vollständig belegte Materialflächen ohne künstlichen Grund-U-Wert freigeben, solange keine reale Restfläche besteht. Separate Gebäude-Wärmebrückenzuschläge, vollständige Normdaten und bilanzierte/komplexe Referenzzonen bleiben Fachvalidierungspunkte; kein Normnachweis.

- [x] Für jeden Raum zwei separat bestätigbare Stufen: **Geometrie geprüft** und **Wärmedaten geprüft**. Raumbezogene Prüfliste mit fehlenden, widersprüchlichen oder unplausiblen Einzelwerten und Sprung zum betroffenen Bauteil. Freigabe ist ausdrücklich, nicht still beim ersten Eingeben.
- [x] Vollständige lichte Geometrie, Raum-Auslegungstemperatur und relevante Randtemperaturen, alle angesetzten Wand-/Boden-/Decken-/Fenster-/Tür-/Platten-/Rahmen-U-Werte und Randverbünde, Wärmebrücken- und Lüftungsdaten; freigegebener Heizkörper-Nennwert (Nennleistung, Referenztemperaturen, Exponent) für jeden vorgesehenen Heizkörper bzw. ausdrücklich kein Heizkörper vorgesehen. Fehlende Werte nicht mit 0 oder Messwerten erfinden.
- [x] Berechnete Raum-Normheizlast physikalisch unabhängig von der Heizkörperleistung: nachvollziehbare vorläufige Berechnung bei vollständiger Wärmebilanz; endgültige Raumfreigabe und Anzeige in Studio erst, wenn alle erforderlichen thermischen Eingaben und vorgesehenen Heizkörper-Nenndaten bestätigt sind. Nenn-/aktuelle Heizleistung und Deckung getrennt anzeigen. Live-Wärmebedarf benötigt zusätzlich gültige zeitgleiche Temperaturen; fehlende Live-Sensoren bedeuten unbekannt, nicht null.
- [x] Wärmepfeile pro freigegebenem Raum bzw. physischer Grenzfläche nur mit ausreichend bestätigten Flächen, U-Wert und beidseitigen Temperaturen. Pfeilrichtung/Vorzeichen konsistent, Innenwand in beiden Ansichten dasselbe Bauteil, keine doppelte Bilanzierung. Fertige Räume bleiben nutzbar, wenn andere Räume noch unvollständig sind. Gesamtgebäude bis zur Vollständigkeit gesperrt oder unmissverständliche Teilsumme mit Zahl der freigegebenen Räume.
- [x] Bestätigte Geometrie/Wärmedaten für den einzelnen Raum sperren. Änderungen an gemeinsamem Bauteil betreffen beide Seiten und dürfen bestätigte Räume nicht verdeckt verändern; explizit entsperren, dann bearbeiten, erneut validieren und bestätigen. HA-Sensorzuordnung und Live-Messwerte bleiben unabhängig nutzbar.
- [x] JS/Python-Gleichheit, neutrale Referenzrechnungen, unvollständiges Mehrraum-Projekt, entgegengesetzte Wärmeflüsse, gemeinsame Wand, Pfeile, fehlende/ungültige Nenndaten, Sperre und Wiederfreigabe im echten Browser testen. Keine behauptete DIN-Konformität ohne belegte vollständige Prüfung.

## Meilenstein S - Wartbare Systemstruktur (verbindlich vor Stable)

Architekturziel: [Architekturstandard](docs/architekturstandard.md). Dieser Meilenstein gilt neben der fachlichen und praktischen Abnahme.

- [x] Zielstruktur und Namensregeln vereinbart: model, view, services, validierung; model/shared und view/shared fuer tatsaechlich gemeinsam genutzte Klassen und Module. Groessere zusammengesetzte Datenobjekte erhalten eigene Unterordner.
- [ ] Datenobjekte (Geschoss, Raum, Wand, Fenster/Feld/Fluegel, Heizung usw.) unter model in fachlich zusammenhaengende Klassen/Module zerlegen; keine Abhaengigkeit zu UI oder HA-Kommunikation.
- [ ] Layout Builder, Studio und Dashboards unter view trennen; wiederverwendbare Anzeigeelemente und Statusdarstellung in view/shared einmal implementieren.
- [ ] API-, Speicher-, Import- und Berechnungsdienste unter services kapseln; Validierung zentral und konsistent in JS/Python.
- [ ] Eigene Dateien deutsch und selbstbeschreibend benennen; Variablen aussagekraeftig und Einheiten eindeutig, Einbuchstaben nur fuer begruendete mathematische Notation/Indizes.
- [ ] Bestehende Projektformate, HA-API und Integrations-Einstiegspunkte ueber Adapter kompatibel halten; generierte Dateien und Drittanbieter unveraendert gemaess Build-/Vendor-Vertrag.
- [x] Automatischer Architektur-/Abhängigkeitsvergleich je Beta/Stable (HTML/SVG/JSON und Prüfsummen; exakter Commit und Vorversion, neue src-Schichten ohne unerlaubte Abhängigkeiten/Zyklen). Artefakte privat bereitstellen.
- [ ] Architekturabnahme: klare Schichtabhaengigkeiten ohne Zyklen, keine doppelte Darstellung/Fachlogik, bestehende Rechen- und Nutzertests sowie praktischer HA-Test gruen. Erst dann Stable-Freigabe.

## Meilenstein A – Grundriss und belastbare Heizlast (vor Stable-Freigabe)

### Priority: thermal validation, explicit migration and room locking

- [ ] Normative scope and reference test matrix: [thermal validation audit](docs/thermal-validation.md).
- [ ] Raumweise thermische Freigabe und belastbare Wärmepfeile gemäß obenstehender verbindlicher Prüfliste.
- [ ] Cross-runtime JS/Python validation and reference cases; no unverified compliance claims.
- [x] Explizite Formatmigration (Dev 1.1.38): aktuelle/Zielversion, Grund, Bestätigen/Abbrechen und optionaler Export. Praxisabnahme und neue Formate prüfen. Keine Routinebackups.
- [ ] Individual room lock for geometry, components and thermal inputs with explicit unlock. Shared-wall changes must respect both rooms' locks; preserve live sensors and bindings.
- [x] HA-Frontend-Neuladehinweis (Dev 1.1.39): Versionen vergleichen, Entwurf erhalten; reale Update-/Core-Praxisabnahme offen.


- [x] Räume aus lichten Innenmaßen, zusammengesetzte Grundrisse, Bauteile per Drag-and-drop.
- [x] Wände verschieben, fluchtende Teilwände verbinden, gemeinsame Wandabschnitte und Öffnungseinheiten erkennen.
- [x] Bemaßung, magnetische Ausrichtung, aufklappbare Objekte, 3D-Direktansicht und hervorgehobene Bauteile.
- [x] Norm- und Ist-Simulation, Wärmeübergänge zwischen Räumen, Fenster aus Ug/Uf/Glas-/Rahmenfläche/Randverbund, Heizkörper-Nennleistung und JSON-/CSV-Export.
- [ ] Beta-Praxistest an mehreren realistischen Grundrissen mit L-Formen, unterschiedlichen Raumhöhen, gemeinsamen Wänden und Öffnungen.
- [x] Wandstärken im Grundrissmodell explizit berücksichtigen; lichte Raummaße bleiben maßgeblich. (Dev 1.0.7)
- [ ] Nachbarschaften und Bauteilflächen auf Teilüberdeckungen und Sonderfälle prüfen; fehlende oder widersprüchliche Eingaben deutlich kennzeichnen.
- [ ] Stable-Freigabe nach erfolgreicher Beta-Abnahme.

### CAD-Paket A (freigegeben)

- [x] A1: Getrennte Kamerastellungen und Direktansicht (automatisierte und Browser-Tests; Anwenderabnahme offen).
- [x] A2/A3: Absolute Wandmaße, Maßketten und Konflikt-geprüfte Sperren.
- [x] A4/A5: Undo/Redo und explizite Bauteilgruppen.
- [x] A6–A8: Wandstärke/gemeinsame Wand, automatische Schachtaussparung in rechteckbasierten Räumen und freie Polygone. Rand-Aussparung in orthogonalen Polygonen seit 1.1.58 umgesetzt; Innenlöcher, diagonale oder komplexe Teilverbindungen als sichere Sonderfälle weiterhin explizit abgelehnt.
- [x] A9/A10: Kopien/Vorlagen/Spiegelung und flexible Maßeingabe.

### Mehrgeschossiges Gebäude und fremde Wohnbereiche (Ziel: nächste Stable-Freigabe)

- [ ] **Ganze Etagen kopieren und spiegeln:** bestehenden Grundriss auf eine weitere Etage oberhalb oder unterhalb übertragen; wahlweise als identische oder horizontal/vertikal gespiegelte Kopie. Auch innerhalb derselben Etage eine vollständige Etage bzw. ausgewählte zusammengehörige Bereiche entlang einer frei wählbaren Spiegelachse spiegeln. Etagenhöhe, Decken-/Bodenstärken, Orientierung und lichter Abstand bleiben korrekt; Original unverändert, Kopie erhält neue Objekt-IDs. Keine HA-Entity-Zuordnungen aus anderen Wohnungen automatisch übernehmen.
- [ ] **Geltungsbereich der eigenen Wohnung festlegen:** Etagen, Räume oder Raumgruppen als „Eigene Wohnung“ oder „Fremder Referenzbereich“ markieren. Fremde Bereiche bleiben in 2D/3D sichtbar, können bei Bedarf ein-/ausgeblendet werden, zählen aber weder zur eigenen beheizten Fläche noch zu deren Raumanzahl, Heizlast, Heizkörperleistung oder Lüftungslast. Auch beheizte fremde Wohnungen sind Referenzbereiche, nicht automatisch unbeheizt.
- [ ] **Wärmeübergänge korrekt berechnen:** an jeder tatsächlichen gemeinsamen Wand-, Decken- oder Boden-Teilfläche die passende Bauteildicke, den U-Wert und die Referenztemperatur je Bereich für Norm und Ist nutzen. Für die eigene Wohnung nur den Wärmestrom über die Grenzfläche (Q = U · A · ΔT) berücksichtigen, nicht die Heizlast des fremden Gebäudeteils. Unter-/Obergeschoss geometrisch über Überdeckung zuordnen; kein künstlicher Wärmestrom bei bloßem Kontakt ohne Fläche. Fehlende Temperaturen/U-Werte als unbestätigt anzeigen, keine stillen Annahmen.
- [ ] **Abnahme vor Stable:** gespiegelte Nachbarwohnung auf derselben Etage und kopierte Wohnung darüber/darunter mit unterschiedlicher Temperatur. Eigene Fläche und Heizlast bleiben auf die markierten eigenen Räume beschränkt; nur die tatsächlichen gemeinsamen Grenzflächen beeinflussen die Bilanz. Spiegelachsen, Teilüberdeckung, mehrere fremde Bereiche, Referenztemperaturen sowie Rückgängig/Wiederholen, Speichern/Laden und HA-Ausgabe prüfen. Migration bestehender Projekte ohne unerwartete Änderung der Heizlast; ältere Projekte behalten standardmäßig ihren bisherigen eigenen Geltungsbereich.

## Meilenstein B – Native HA-Integration

- [x] Separater HA-Editor als Seitenleistenpanel, Speicherung des Gebäudemodells in HA und berechnete Raum-/Gesamtwärmebedarfe als Sensoren im Entwicklerstand.
- [x] C20: Zuordnung von Raumtemperatur, Thermostat-Ist, Solltemperatur, Luftfeuchte und Außentemperatur; Entität-Vorschläge, Status und geprüfte Einheiten, berechnete Live-Wärmeströme.
- [x] C23: gerichtete Wärmestrompfeile mit Vorzeichen/Modellleistung für Wände, Öffnungen, Decke und Boden (2D/3D).
- [x] C24: flüchtiger Temperaturverlauf, Fühlerabweichung und vorsichtig begrenzte Trendfortschreibung.
- [x] C25: native dynamische HA-Dashboardkarten für Admins; Modell/Revision aus der Integration, erste Installation in echtem HA durchgeführt; weitere Praxisabnahme offen.
- [x] Erste HA-Testinstallation und Panelanzeige erfolgreich.
- [ ] Aktuellen HA-Teststand in echtem HA abnehmen: native Karten, Marketplace-Update und Neustart, Laden/Speichern, Entity-Zuordnung, Wiederherstellung.
- [x] **Einheitliche Statusfarben aller HA-Live-Bauteile (Fenster, Türen, Lüftung usw.; Browser mit simulierten Zuständen geprüft):**
  - Gelb hinterlegt: erforderliche Sensor-/Status-Entität noch nicht zugeordnet.
  - Rot hinterlegt: Entität zugeordnet, aber nicht vorhanden, offline, `unavailable`, `unknown` oder Wert unplausibel. Fehlergrund anzeigen und keine Live-Bewegung vortäuschen.
  - Normale Darstellung: gültige Zustandsdaten; passende Animation aktiv. Statusfarbe von Wärme-/Lufttemperaturfarben eindeutig unterscheiden (Rahmen, Symbol oder Hintergrund); Farbzustand zusätzlich textlich kennzeichnen.
  - Im reinen Offline-Planer keine Warnfärbung erzwingen, solange kein HA-Live-Modus aktiv ist.
- [x] **C21 – Fenster- und Türkontaktsensoren einbinden (Dev 1.1.4):** Jedem Fenster oder jeder Tür kann ein geeigneter HA-Binärsensor zugeordnet werden.
  - Geschlossen: normale Darstellung; offen: Fenster-/Türflügel animiert öffnen. Bei Schließen zurückanimieren.
  - Offline, `unavailable`, `unknown`, fehlende Entität oder unplausibler Zustand: betroffene Öffnung rot markieren und Fehlergrund anzeigen. Unbekannt nicht als geschlossen interpretieren.
  - Nicht zugeordnete Entität gelb als „nicht verknüpft“ kennzeichnen; keine künstlichen Zustände erfinden.
  - Öffnungstyp, Scharnierseite und Öffnungsrichtung für die Visualisierung festlegen; bei reinem Kontaktsensor keinen exakten Öffnungswinkel behaupten.
  - Ausschließlich Sensorwerte lesen, keine Tür-, Fenster- oder Heizungssteuerbefehle senden.
  - Abnahme: geschlossener, geöffneter, wieder geschlossener, offline und fehlerhafter Zustand korrekt angezeigt.
- [x] **C22 – Dezentrale Lüftungsgeräte im Planer und HA visualisieren (Dev 1.1.4):**
  - Als eigenes Bauteil im Grundriss platzieren, schematisches Lüftermodell in der 3D-Ansicht anzeigen; Position, Richtung und Abmessungen im Planer bearbeiten.
  - Im HA-Modus vorhandene Lüfter-/Status-Entität zuordnen und lesend auswerten. Bei bestätigtem Betrieb Lüfterrotation und Luftstrom animieren; bei ausgeschaltetem Gerät Animation anhalten.
  - Ein- und Ausströmrichtung getrennt darstellen, bei reversiblen Geräten einen gemeldeten Richtungswechsel berücksichtigen. Keine nicht gemessene Strömungsrichtung oder Drehzahl vortäuschen.
  - Fehlende Zuordnung gelb, zugeordnete aber fehlerhafte/offline/unplausible Entität rot kennzeichnen; niemals laufenden Lüfter vortäuschen.
  - **Ausbaustufe:** Zu- und/oder Ablufttemperatur-Entitäten zuordnen und die Luftanimation mit einer verständlichen Temperaturskala einfärben (kühl blau, warm rot), Temperaturwert und Messrichtung anzeigen. Bei fehlendem Messwert neutrale Farbe.
  - Optional später: gemeldeten Volumenstrom und tatsächliche Temperaturen zur Lüftungswärmebilanz nutzen; Wärmerückgewinnung und Bemessung klar als eigene Ausbaustufe behandeln.
  - Abnahme: an/aus, verfügbar/nicht verfügbar, Richtungswechsel (wenn unterstützt) und unterschiedliche gültige/fehlende Temperaturen testbar; keine Steuerbefehle senden.

- [x] Live-Dashboard inklusive 3D-Wärmestromdarstellung, Raum-Ist-/Solltemperatur und Ausfallindikatoren im isolierten Browser prüfen; realer HA-Praxistest weiterhin offen.
- [ ] Lokal installierbare Integration samt Installations- und Update-Anleitung als Beta freigeben, bevor sie in Stable gelangt.

## Kostenlose Nutzung und freiwillige Unterstützung (Entscheidung 26.12.2026)

- Home-Thermobuilder soll für private Nutzung dauerhaft kostenlos nutzbar sein; eine spätere separate kommerzielle Lizenz bleibt vorbehalten. Keine Lizenzgebühr, keine Freischaltung per Token, kein Lizenzserver, keine Kontopflicht, keine gesperrten Funktionen und kein verpflichtender Beitrag. Freiwillige Unterstützung und Zugang zur Software bleiben vollständig getrennt.
- [ ] Kleiner, neutraler, wegklickbarer Hinweis am oberen Rand beim Start: „Home-Thermobuilder ist kostenlos. Wenn dir der Planer gefällt, kannst du die Weiterentwicklung gerne freiwillig unterstützen.“ Kein Pflichtdialog und keine Unterbrechung der Arbeit; Wegklicken lokal speichern, keine Netzwerkverbindung oder Tracking für den Hinweis.
- [ ] Nach Wahl und Bestätigung eines echten Unterstützungslinks den Hinweis optional verlinken; bis dahin keine falschen Zahlungslinks oder Zahlungsaufforderungen. Auch offline und ohne Unterstützung bleibt die gesamte Anwendung nutzbar.
- [ ] Kostenlose Beta mit freiwilligem Feedback; die Entwicklung erfolgt auf dem öffentlichen Developer-Zweig. Keine automatische Zulassung und keine breite öffentliche Freigabe vor stabiler Version und HA-Praxistest.
- [ ] Vor öffentlicher Verteilung Nutzungs-/Weitergaberechte eindeutig dokumentieren; die Entscheidung gegen Lizenzschlüssel ist keine automatische Open-Source-Lizenz.


## Stable: Lizenz, öffentliche Projektstrategie, Add-ons und Vertrieb (29.12.2026)

Zielentscheidung: private Nutzung des offiziellen ThermoBuilder-Kerns kostenlos, transparentes Source-Available-Modell nach juristischer Freigabe, kommerzielle Verwertung des eigenen Kerns durch die Rechteinhaber vorbehalten. Keine MIT-/GPL-Freigabe des Kerns als Zwischenlösung; bereits eingeräumte Rechte werden nicht rückwirkend entzogen. Die Entwicklung erfolgt im öffentlichen HA-Repository auf einem neuen, geprüften Developer-Zweig ohne private Historie; bestehende HA-Releasehistorie bleibt erhalten. Die Lizenzentscheidung bedeutet keinen Lizenzschlüssel, keine Kontopflicht, keine gesperrten Kernfunktionen für Privatnutzer und keinen Lizenzserver.

- [ ] **Rechtekette vor Stable:** eigener schutzfähiger Code, menschliche Entwicklungsentscheidungen und Beiträge, KI-unterstützte Teile und Fremdcode nachvollziehbar trennen. Drittanbieter-Lizenzen, Urhebervermerke, Quell-/NOTICE-Pflichten und Markenbilder prüfen; Rechte an Beiträgen für spätere kommerzielle Angebote vertraglich klären. Keine privaten Namen, E-Mail-Adressen oder Projektdaten in öffentlichen Prüfnachweisen.
- [ ] **Core-Nutzungslizenz:** juristisch geprüfter deutscher und ggf. englischer Source-Available-Text für genau benannte Releases. Kostenlose private Nutzung, keine unautorisierte Weitergabe modifizierter Core-Derivate oder kommerzielle Verwertung, separate kommerzielle Genehmigung möglich, zwingende gesetzliche Rechte und GitHub-Plattformrechte unberührt. Keine technische Unkopierbarkeit behaupten. Interner Lizenzentwurf (`docs/lizenz-entwurf.md`) ist ausdrücklich noch keine Lizenzfreigabe und bleibt privat.
- [ ] **Offene Add-on-Schnittstelle:** versionierte, dokumentierte API/SDK für unabhängige Sensor-/Modbus-Adapter, Visualisierungen und weitere Module; getrennt vom Core, eigener Lizenzumfang (MIT für eigenständig freigegebenes SDK als Vorschlag), klare Kompatibilitäts- und Sicherheitsregeln. Add-ons dürfen offen oder separat lizenziert sein; keine ungeprüften Schreib-/Steuerschnittstellen.
- [ ] **Offizielle Builds:** eindeutige Version, veröffentlichte SHA-256-Prüfsummen, perspektivisch nachvollziehbar signierte Artefakte. Herkunft und Integrität prüfen, private Signaturschlüssel nie im Repo. Kein DRM, keine Registrierung oder Sperre bei Offline-Nutzung; keine Aussage, dass Dritte sichtbaren Code nicht selbst bauen können.
- [ ] **Release-Vertrag:** Developer = zehn eigenständige abgeschlossene, lokal und CI-geprüfte Punkte. Beta = eingefrorener, intensiver getesteter Stand; Stable = ausdrücklich freigegebener Beta-Stand. Git-Branches entsprechen den Kanälen; unveränderliche Release-Tags, Build, Manifest-Version und Release Notes stimmen überein. Für künftige Versionsfamilien nach Übergangsprüfung z. B. 1.2.0-dev.1, 1.2.0-beta.1, 1.2.0. Bestehende nummerierte HA-Releases nicht umschreiben. Keine alte Desktop-Stable-Version als HA-Stable ausgeben.
- [ ] **HA-Update-Kanal-Wähler:** Marketplace unterscheidet nur Stable und Pre-Release; Dev/Beta zusätzlich im eigenen UI als gewünschtes Such-/Anzeigeprofil filtern. Standard Stable, Beta/Dev ausdrückliche Auswahl, aktuelle installierte Version, passender Release, Release Notes, Kompatibilität, Unknown/Offline und ausstehender Neustart anzeigen. Installation nur über Marketplace bzw. bewusst bestätigten Updateablauf; keine Selbstüberschreibung, kein automatisches Downgrade, keine automatische Migration oder Core-Neustarts. Tatsächliche Versionsauswahl und Update-Entität mit allen drei Kanälen prüfen.
- [ ] **Repository-Umstellung:** bestehende öffentliche HA-Releasehistorie und Repository-ID erhalten, geprüfte Snapshots ohne private Git-Historie, private lokale Remotes nicht auf öffentliche Ziele umbiegen, README, Changelog, Installationsanleitung und Issue-Links konsistent. Vollständigen Code erst nach juristischer Prüfung und ausdrücklicher Freigabe öffentlich stellen. Keine früheren persönlichen Metadaten oder Actions-Protokolle öffentlich machen. Marketplace als Custom-Repository per Link prüfen; keine Aufnahme in den allgemeinen HACS-Katalog versprechen (OSI-Lizenz erforderlich).
- [ ] **Community-Standards:** vor Stable Verhaltenskodex, CONTRIBUTING für Beiträge und Rechteklärung, SECURITY für vertrauliche Meldung statt öffentlicher sensibler Details, Issue-/PR-Vorlagen mit Versions-/Testangaben ohne private HA-Daten, ACCESSIBILITY mit dokumentierten Einschränkungen und Tastaturtests. Keine unwirksame LICENSE nur für einen grünen GitHub-Check; richtige Lizenz nach juristischer Freigabe.
- [ ] **Stable-Abnahmeschranke Lizenz und Vertrieb:** freigegebener Lizenztext in Release und Startseite, getrennte Drittanbieterhinweise, reproduzierbarer Build, Datenschutz-/Lizenzscan, geprüfte Release-Kanäle, Architektur-/Abhängigkeitsvergleich und dokumentierter Praxis-/Sicherheitscheck. Kommerzielle Angebote erst nach eigener Entscheidung zu Umfang, Preisen, Vertragsbedingungen und Support.


## Rollladenkastenvarianten (implementiert, Praxisabnahme)

- [x] Aufsatzkasten (innen am Fenster), Sturz-/Einbaukasten in der Wand und außenliegender Vorbaukasten als explizite Auswahl. Vorhandenes Modell und altes Wärmeverhalten unverändert lassen. Innen/integriert als definierte Gebäudehüllfläche nur einmal bilanzieren; außenliegender Vorbau ersetzt keine opake Wandfläche und erzeugt keinen zusätzlichen direkten Wärmestrom. Geometrie, korrekte Öffnungsabzüge, 2D/3D-Platzierung und JS/Python-Gleichheit prüfen; bei notwendiger neuer Modellformatversion vor Änderung sichern und ältere Builds mit verständlicher Fehlermeldung ablehnen.

## Stable-Roadmap: historischer Digital Twin (24 Stunden)

- [x] **Zeitleiste unter der HA-Objektansicht (standardmäßig ausgeblendet):** letzte 24 Stunden zurückspulen, Zeitmarken und Play/Pause, zurück zu Live. Der ausgewählte Zeitpunkt gilt gleichzeitig für alle sichtbaren Räume und Bauteile; eine beschriftete Zeitposition verhindert Verwechslung mit dem Live-Modus.
- [ ] Tatsächliche aufgezeichnete Zustände verknüpfter Entitäten anzeigen: Raum-/Außentemperatur, Thermostat-Soll/Ist und Heizaktivität (z. B. HVAC-Action bzw. tatsächlicher Heizbetrieb, nicht bloß Sollwert), Lüfterbetrieb/Richtung und ggf. Lufttemperatur, Fenster/Türen, Rollladenposition, Lampen (An/Aus und verfügbare Helligkeit/Farbe), weitere frei zuordenbare Gebäudekomponenten.
- [ ] Wetter, Sonnenstand/Tag-Nacht und verfügbare Wetterbeobachtungen zur ausgewählten Zeit darstellen; tatsächliche Historie von berechneter Sonnenposition und Prognosen unterscheiden. Fehlende, nicht aufgezeichnete oder unplausible Daten bleiben unbekannt; keine erfundene Vergangenheit.
- [ ] HA-Recorder/Historie über überprüfte, lesende HA-Schnittstellen nutzen; ausschließlich zugewiesene Entitäten und begrenzte Zeitspanne abfragen, Datenschutz/Admin-Schutz und Aufbewahrung berücksichtigen. Keine zusätzliche Cloud, keine unbeschränkte Doppelaufzeichnung von Zustandsdaten. Historische Modellrevisionen und Geometrieänderungen sichtbar berücksichtigen oder die Grenze ausdrücklich kennzeichnen.
- [ ] Wärmeströme zur historischen Zeit aus damaligen verfügbaren Messwerten und nachvollziehbarem Modell berechnen, als modelliert kennzeichnen. Separater Ereignisfeed mit zeitbezogenem Sprung zu Raum/Bauteil, stufenlose zeitliche Navigation und responsive Touch-Bedienung.
- [ ] Vor Stable: reale 24-Stunden-Historie, fehlende Recorder-Daten, Sommer-/Winterzeit, Tagesgrenzen, offline Zustände, Modellrevision und Rückkehr zu Echtzeit prüfen. Statusfarben und keine Steuerbefehle gelten weiterhin.


## Weitere Ideen (noch nicht zugesagt)

- [ ] Bauteil-/Materialbibliothek, optionale Voreinstellungen für häufige Fenster, Wände und Dämmstoffe.
- [ ] Heizkörperauslegung mit Vergleich Normlast/Leistung und Volumenstrom; gemessene von berechneten Werten unterscheiden.
- [ ] Zusätzliche HA-Live-Overlays für Sensorstatus und Temperaturverlauf.

## D – Planung, Projektverwaltung und Qualität (Dev 1.1.5)

- [x] D26: Bild-/PDF-Grundrissvorlage mit lichter Zweipunkt-Kalibrierung, Drehung, Deckkraft und lokalem Rasterbild.
- [x] D27: Benannte Sicherungspunkte, lokaler Wiederherstellungsverlauf und Schutz vor unbemerktem Datenverlust beim Kanalwechsel.
- [x] D28: Echte Excel- und PDF-Heizlastberichte mit getrenntem Norm-/Simulations-/Live-Kontext.
- [x] D29: Sieben Kameravoreinstellungen, Touch-Bedienung, Tastaturkürzel, ausblendbare Leisten und verbesserte räumliche Verdeckung.
- [x] D30: Automatisierte isolierte Prüfungen und kontrollierte Kanal-Promotion, GitHub-Workflow ohne automatische Veröffentlichung.
- [ ] Praktische Erprobung am eigenen Grundriss und in Home Assistant; erst danach Beta-Abnahme.

## Umsetzung und GitHub

- Die Roadmap zeigt **was** und in welcher groben Reihenfolge; [Issues](https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/issues) verfolgen einzelne Aufgaben, Bugs und Akzeptanzkriterien.
- Ein Issue pro eigenständiger Funktion oder Fehler. Empfohlene Labels: `feature`, `bug`, `geometry`, `thermal`, `home-assistant`, `ui`.
- Meilensteine bündeln zusammengehörige Themen; Status: geplant → in Entwicklung → in Beta getestet → Stable.
- Ab Dev 1.1.55 jeweils zehn eigenständige Roadmap-Punkte oder Fehlerkorrekturen pro Release bündeln. Kleine einzelne Entwicklungscommits bleiben möglich; Veröffentlichung erst nach zehn abgeschlossenen und einzeln geprüften Punkten sowie bestandener gemeinsamer Vollprüfung und CI. Keine künstliche Aufspaltung. Jeden veröffentlichen Stand mit Versionsnummer und Release Notes kennzeichnen. Bei jedem Beta-Release die README auf Beta und die Repository-Startseite auf Main aktualisieren (Versions-Badges, Funktionsvergleich, Vorschau bei sichtbaren Änderungen, bekannte Grenzen und Links); Stable-Programmcode dabei unverändert lassen.
- Keine persönlichen Grundrisse, tatsächlichen Entity-IDs, Zugangsdaten oder weiteren privaten Angaben in Roadmap, Issues oder Commits aufnehmen.

## Eigenständiges ThermoBuilder Studio

- [x] Funktionale Raum-Overlays für Strom, Beleuchtung, Fenster/Türen/Cover, Lüftung und Sensorstatus mit Legenden (Dev 1.1.16).
- [x] Schemat. Geräte-/Sensorobjekte mit 1-cm-Position, Raumskizze, optionaler HA-Zuordnung und Live-/History-Markern (Dev 1.1.18).
- [x] Lokale Geräteplanung, getrennte lokale Speicherung und positionsbasierter JSON-Transfer in den HA-Entwurf (Dev 1.1.19).
- [x] Zeitleiste direkt unter der 3D-Hausansicht, vor den Datenkarten auf Mobilgeräten (Dev 1.1.20).
- [x] Kompakte rechte Hausübersicht mit bedienbaren Funktionskacheln, Raumstatus und Meldungen (Dev 1.1.20).
- [x] Umschalter Aktuell/Grafik in der Hausübersicht: 24h-Raumtemperatur- und Stromdiagramme bis zur ausgewählten Zeitposition (Dev 1.1.21).
- [x] Studio-Abendmodus mit wärmerer Beleuchtung statt klassischer Studio-Auswahl (Dev 1.1.21).
- [ ] Physische Rollladen-/Cover-Zuordnung zu Fenstergruppen und animierte Position; weitere Gerätegeometrie (Möbel, Lampenkörper) nach Funktionsstruktur, HD erst danach.

- [x] Direkt gemessene Energiezähler mit W-Integration als Alternative (Dev 1.1.14); einzeln zugeordnete Verbraucher in Raum- und Energieansicht (Dev 1.1.15).
- [x] Dauerhaft gespeicherte projektbezogene HA-Zuordnungen mit explizitem Speichern und sicherer Wiederherstellung (Dev 1.1.17).
- [ ] Separater Export/Import der HA-Zuordnungsprofile, explizite Übernahme in geänderte Raumstruktur; HA-Praxistest.

- [x] Aktuellen Studio-Grundriss als sicheren Sitzungsentwurf bearbeiten, zurück zur Hausübersicht, JSON sichern; Original bleibt unverändert (Dev 1.1.13).
- [x] Leistung-Zeitreihen, abgedeckte kWh-Näherung und Ereignisse aus gebundenen Recorder-Daten; Aktivitäts-Overlay (Dev 1.1.12).
- [x] Hausübersicht und Raumdetailnavigation mit animiertem Doppelklick, eigenständige Klima-/Energie-/Geräteseiten (Dev 1.1.11).
- [x] Eigene modulare Studio-Vorschau mit bestehendem Heizlastkern, Neon x Architekturansicht, Klima/Energie/Zeitplan/Ereignismodulen und eigener kostenloser Zeitachse (Dev 1.1.10).
- [ ] Eigener intuitiver vollständiger Raum-/Gebäudeeditor, Mehrgeschossigkeit, Möbel- und Materialdarstellung, frei platzierbare Lampen, Rolläden und Lüftungsobjekte.
- [ ] Native HA-Ansicht mit fokussierbaren Räumen und vollständigen Zustandsoverlays; tatsächliche HA-Praxisabnahme einschließlich Geräte-/Sensorzuständen, Recorder und mobiler Bedienung.
- [ ] Zeitplan-/Automationsanzeige und Energiebilanzen (kWh, Preis, Tarif und Verläufe) aus ausdrücklich zugeordneten Daten; Wiedergabe von Wetter, Sonne, Lampen, Rolläden, Heizungen und Lüftung, keine Steuerbefehle in Wiedergabe.
- [ ] Gleichbleibende kostenlose private Nutzung ohne Lizenzschlüssel oder Paywall; freiwillige Spendenoption, wenn der Kanal bereit ist.

## Studio-Ausbau: 30 priorisierte Weiterentwicklungen
Status: [x] implementiert, [~] teilweise vorhanden, [ ] offen; praktische Abnahme bleibt getrennt.

### A – Geometrie und Import
1. [x] NeoPlan3D-Import: Raumkonturen, Wandstärken, unterstützte Öffnungen und Heizkörper; lokale Etagenwahl, Vorschau, Geometrie-only. Weitere Außen-/Objektarten separat.
2. [x] Import-Validierungsbericht mit Konflikten, fehlenden Daten, nicht übernommenen Objekten, farbigen Markierungen und direktem Raum-/Bauteilfokus.
3. [~] Balkone, Terrassen und Außenbereiche: importierte und manuell gezeichnete Polygonkontur inklusive L-Form, optionale Höhenlage und Dicke; reale Praxisabnahme offen.
4. [~] Etagen, Spiegelung und Duplikate: Einzelraumfunktionen vorhanden.
5. [ ] Fremde Wohneinheiten als thermische Referenz, nicht als eigene Heizlast.

### B – Thermik
6. [x] Rollladenkasten-Bauarten Aufsatz, Sturz, Vorbau; thermische Wandfläche nur bei innenliegendem Kasten, explizite Format-5-Änderung.
7. [x] Physische Rollläden und Fenstergruppen über explizite Sensorposition, ohne thermische Änderung.
8. [~] Heizkörpermodelle Typ 11/21/22/33 und Bad; Katalog und anklickbarer Nennwert-/Sensor-Inspektor vorhanden, detaillierte Modelle offen.
9. [~] Fehlende U-Werte und Heizkörperdaten kennzeichnen, amtliche Referenzwerte verfügbar; einzelne bestätigte Nenndaten speicherbar, thermische Gesamtfreigabe folgt.
10. [~] Anklickbare Wärmeflüsse und Bauteildetails in Layout, Studio und HA-Karte (1.1.58).

### C – Home Assistant
11. [~] Intuitiver Entitätsassistent.
12. [x] Temperatur- und Feuchtesensoren als platzierte Geräte.
13. [~] Lüftung: Richtung und temperaturabhängige Animation.
14. [~] Lampen: tatsächliche Helligkeit und Farbe.
15. [~] Zentraler Gerätestatus: gelb Importprüfung, gelb blinkend Gerätewarnung, rot fehlender erwarteter Sensor, rot blinkend offline.

### D – Energie
16. [~] Richtungsanimierte PV-, Batterie- und Netzflüsse mit statischem Hinweis bei reduzierter Bewegung (1.1.58).
17. [~] Tages-, Wochen- und Monatsenergie; Quellen/Abdeckung sichtbar.
18. [x] Strompreisgrafik für ausdrücklich zugeordneten Preis (z. B. Tibber) mit Historie, Min/Max, negativen Preisen und Lücken.
19. [~] Verbraucher je Raum nach W und kWh.
20. [~] Energie-/Wärmebilanz mit Datenquelle, wasserseitige und passive Heizenergie pro Raum/Heizkörper (1.1.58).

### E – Zeitachse
21. [~] Ereignismarker und Sprung zum Raum.
22. [~] Historisches Wetter und Sonnenstand.
23. [~] Synchronisierte Wiedergabe physischer Komponenten.
24. [x] Zeitachsen-Zoom, Geschwindigkeit und Zeitraum, automatische Wiedergabe-Nachführung und Tastatur-/Mobilbedienung.
25. [x] Keine erfundenen Daten bei Lücken; Lücken sichtbar.

### F – Darstellung und Qualität
26. [~] Tag-, Abend-, Nachtansicht, optional realer Sonnenstand.
27. [ ] Realistische Möbel, Materialien, Schatten und HD nach funktionaler Stabilisierung.
28. [~] Mobile Bedienung, Touch und Raumfokus.
29. [~] HA-Update, Bereinigung alter eigener Ressourcen und Wiederherstellung.
30. [~] Performance-/Regressionstests mit Zeitbudget, kontrollierte Kanal-Promotion.

## Heizungsintegration über Modbus und Herstellerbus (Stable)
- [ ] **Herstellerübergreifende Heizungsanbindung:** Modbus TCP/RTU oder dokumentierte, vom Hersteller unterstützte Schnittstellen (z. B. eBUS/EMS/KNX nur mit geeigneter Bridge). Geräteprofile mit Hersteller, Modell, Firmware, Register-/Datenpunktdefinition, Einheiten, Skalierung und les-/schreibbaren Parametern; keine geratenen Register.
- [ ] **Live-Überwachung:** Vorlauf-/Rücklauf-Isttemperatur, Vorlauf-Solltemperatur, Heizkreis, Außentemperatur, Betriebsart, Wärmeerzeuger-/Pumpenstatus und Störungen, soweit durch die jeweilige Schnittstelle verfügbar. Sichtbar in der HA-Haus-/Klimatisierungsansicht und Zeitachse. Gelb ungebunden, rot offline/unplausibel.
- [ ] **Optionale Sollwertvorgabe:** Vorlauf-Solltemperatur und ggf. Heizkurve separat einstellen, nur über bestätigte Hersteller-Datenpunkte und innerhalb zulässiger Grenzen. Standard lesend; Schreibzugriffe ausdrücklich aktivieren, Sollwert/Bestätigung/Rücklesung protokollieren, keine Änderungen der Sicherheitsfunktionen, keine konkurrierenden automatischen Regler. Herstellerregelung behält Schutz- und Prioritätslogik.
- [ ] **Heizlast/Heizkurve koppeln:** aus Planung und Messwerten eine nachvollziehbare Vorlauf-Empfehlung mit Mindest-/Maximalgrenzen und Fehlersicht ableiten; erst nach separatem Praxistest optional als Regelungsfunktion. Bei fehlenden oder widersprüchlichen Daten keine Sollwertänderung.
- [ ] **Abnahme:** simulierte Register-/Busgeräte und reale freigegebene Anlage, korrekte Einheiten, lesende Standardkonfiguration, Schreibbegrenzung, Wiederanlauf/Offline-Verhalten und dokumentierter Rückweg. Keine automatische Installation oder Aktivierung am realen Wärmeerzeuger.

## Eigenes Vorlauf-/Rücklauf-Sensormodul (Stable)

- [ ] Zwei abgeglichene Anlegefühler mit kleinem ESP32-C3-Prototyp und ESPHome, sichere Kleinspannungsversorgung, zuverlässige Zeit-/Ausfallprüfung, Spreizung und separate HA-Werte. [Hardwarekonzept](docs/sensor-module.md).
- [ ] Differenzgenauigkeit bei 20/40/60 °C, identische Rohrmontage und Isolierung prüfen; Messwerte samt Status mit modellierter und optional wasserseitig bestimmter Heizleistung verbinden. Keine Abrechnungs- oder Sicherheitsmessung daraus ableiten.
- [ ] Matter-over-Thread-Hardware mit Auswahl: Dauerstrom = routerfähiges Full Thread Device (Mesh bestimmt aktive Routerrolle); Batterie = Sleepy End Device, kein Routing. Rollenwechsel, Stromversorgung, Messintervalle, Batterielaufzeit und HA-Verfügbarkeit prüfen.

## Weitere Ausbaupakete – Mehrparteienhaus und Fassaden

- [ ] Außenansicht mehrerer Etagen, Spiegeln/Kopieren, fremde Einheiten als thermische Referenz ohne Anteil an eigener Heizlast. Keine erfundenen Geschosse.
- [ ] Umgebung, tatsächliches HA-Wetter und Sonnenstand, Tages-/Nachtlicht und Schatten synchron zur Zeitachse; unbekannte historische Zustände sichtbar lassen.
- [ ] Pfosten-Riegel-Fassadeneditor: frei teilbares Raster, Glas-/Flügel-/Balkontür-/opake Wandfelder mit individuellen Maßen und U-Werten, korrekte Flächenabzüge und Rahmenanteile.
- [ ] Binäre Kontakte je beweglichem Feld: nur zugeordnete Tür bzw. Flügel animieren, feststehende Glasfelder und Wandfelder unverändert. Keine Annahme der Kippstellung eines binären Kontakts; vorhandene importierte Gesamtöffnungen müssen als Felder neu zugeordnet werden.

## Ergänzende Stabilitätsanforderungen (29.12.)
- [x] **HA-Geräteübersicht pro Raum (1.1.46):** Geräte und Entitäten nach HA-Bereich und ausgewählten Labels anzeigen, inklusive geräte-/entitätsspezifischer Zuordnung, Verfügbarkeit und Zuordnungsstatus. Duplikate zusammenführen. Explizite, rollenkompatible Zuordnung zu einem benannten Planobjekt; keine automatische Objektanlage oder Gerätesteuerung.
- [x] **Dashboard auf verfügbare Fläche begrenzen (1.1.44/1.1.46):** tatsächliche Höhe des HA-Iframes und Breite nutzen, 3D im verbleibenden Bereich, alle Primäraktionen erreichbar; lange Inhaltslisten separat scrollen, kurze und mobile Ansichten prüfen.
- [x] **Kamera und Performance (1.1.45):** Links-/Rechtsbewegung in WebGL und SVG konsistent, schnelle Maus- und Touch-Gesten, keine unnötigen Geometrie- und DOM-Neuaufbauten; Messung und Browserregression.
- [ ] **Geöffnete Fenster und Balkontüren:** festen Blendrahmen, beweglichen Flügelrahmen und Glas getrennt in allen Ansichten prüfen. Kontakt bewegt nur zugeordneten Flügel.
- [ ] **Speicher-/Recorder-Schreiblast:** unveränderte Modelle nicht erneut speichern, gleiche Messwerte nicht unnötig publizieren, tatsächliche VM-Schreiblast messen; keine Historie ohne ausdrückliche Freigabe entfernen.

## Verbindlicher Architekturvergleich für Beta und Stable
- Bei jeder Beta- und Stable-Freigabe aus dem exakten geprüften Commit eine interaktive Architektur- und Abhängigkeitsansicht (HTML) sowie statische Übersicht (SVG/PNG) und maschinenlesbaren Graphen (JSON) erzeugen.
- Vergleich mit dem letzten veröffentlichten Release desselben Kanals; beim ersten Release mit dem eindeutig benannten Ausgangsstand. Knoten und Kanten als neu, entfernt, geändert oder unverändert markieren; verschobene/umbenannte Module nachvollziehbar kennzeichnen, keine geratenen Zusammenhänge.
- Model/View/Shared/Services/Validierung, Import-/Aufrufabhängigkeiten, wichtige Einstiegspunkte, erzeugte Artefakte und Vendor-Grenzen sichtbar machen; dynamische oder unbekannte Abhängigkeiten ausdrücklich markieren. Graph ist keine vollständige Laufzeitaufrufanalyse.
- Freigabe mit Versionsnummer, Commit, Vergleichscommit, Zeitpunkt, Graph-Zusammenfassung und Release Notes verknüpfen. Nur neutrales Quellcode-Metadatenmaterial veröffentlichen; keine privaten Projekte, Sensorwerte, HA-Entitäten, Zugangsdaten oder absoluten lokalen Pfade.
- Automatisierte Freigabeprüfung: erzeugte Artefakte müssen zum exakten Commit und zum Vergleichsstand passen; Knoten-/Kantendelta vollständig, keine kaputten Links, grafische Lesbarkeit und interaktive Filter prüfen. Beta/Stable erst mit vollständigem Architekturpaket promoten; Developer kann mit kleineren Zwischenständen weiterarbeiten.

## Stable: Ressourcenschonender Betrieb (Schwerpunkt Smartphone)

- [ ] **Messbare Ausgangsbasis:** auf Android und iOS im HA-WebView und Browser sowie auf einem Desktop denselben neutralen Mehrraum-Grundriss und dieselben Bedienabläufe vergleichen. Ladezeit, Framezeiten (Median/95. Perzentil), CPU-/GPU-Auslastung, Speicher (inklusive WebGL), Datenverkehr, Energieverbrauch bei längerem Betrieb und HA-VM-Datenträgerzugriffe erfassen; getrennt für Ruhezustand, Interaktion, Tageslauf und Historie. Kein aus Desktop-Messungen abgeleiteter Smartphone-Nachweis.
- [ ] **Adaptive Grafikqualität:** ressourcenschonender Mobilmodus mit begrenzter Pixeldichte, reduzierten Schatten/Animationen, vereinfachter Geometrie, bedarfsgerechtem Detailgrad, Material-/Geometrie-Wiederverwendung und optionaler 2D-/SVG-Ansicht. Qualität nach tatsächlicher Leistung anpassen; Nutzer kann bewusst eine höhere Qualität einstellen. Geometrie, Sensorstatus, Wärmebilanz und Bedienbarkeit bleiben korrekt.
- [ ] **Nur bei Bedarf rendern:** inaktive/unsichtbare Ansichten und Hintergrund-Tabs ohne laufende 3D-Render- oder Animationsschleife; sichtbare Präsentation und Live-Status effizient und gezielt aktualisieren, Zeitgeber/Listener/WebGL-Ressourcen bei Ansichtswechsel freigeben. Kein unnötiger Szenen-Neuaufbau oder erneuter DOM-Aufbau für einzelne Messwerte.
- [ ] **Daten und Speicher:** Recorder-Historie bedarfsgerecht und begrenzt laden, stufenweise herunterabtasten ohne Ereignisverlust, gleiche Anfragen zusammenfassen, Cache und Speichergrenzen; keine unnötigen WebSocket-, Speicher- oder Recorder-Schreibvorgänge. Reale HA-VM-Disk-I/O vor/nach Optimierung messen, keine Historie automatisch löschen.
- [ ] **Stable-Abnahmekriterium:** nach Messung konkrete Ressourcenbudgets festlegen (Bildzeit, RAM, Ladezeit, Netzwerklast, Idle-Auslastung und Energie), Mobile-Optimierung reproduzierbar gegen 1.1.58 bzw. letzte Beta vergleichen. Keine Regression bei Geometrie, Auswahl, Live-Sensoren, Wärmebilanz oder Verlauf; kein starkes Aufheizen bei normaler Nutzung, flüssige Touch-Gesten, keine Speicherzunahme bei wiederholtem Ansichtswechsel. Mit automatisierten Tests und realem Smartphone-Praxistest freigeben, erst danach Stable.

## Stable: Tages-Wärmebilanz der gesamten Wohnung

**Ziel:** Tagesenergie in kWh pro Heizkörper, Raum und Wohnung sowie nachvollziehbarer Vergleich aus gemessener Vorlauf-, Rücklauf-, Raum- und Außentemperatur. Nicht als geeichte Abrechnung oder gemessener Bedarf ausgeben.

- Bestehende passive Heizkörperleistung aus bestätigter EN-442-Nennleistung und Herstellerexponent mit logarithmischer Übertemperatur zeitlich integrieren; echte wasserseitige Leistung aus gemessenem Volumenstrom und Spreizung getrennt ausweisen. Keine Annahme eines Durchflusses, keine Solltemperatur als Istwert, kein falscher Verbrauch bei nicht belegtem Heizbetrieb.
- Kalenderdatum in lokaler Zeitzone (23/24/25 Stunden bei Zeitumstellung), Tages-, Wochen- und Monatsvergleich, gemeinsamer Zeitabschnitt aller einbezogenen Heizkörper und belegte Dauer pro Quelle. Unbekannte Werte, wechselnde Zuordnungen und Datenlücken kenntlich machen; keine Extrapolation oder doppelte Durchflussquelle.
- Raum-/Wohnungs-Wärmeverlustmodell mit tatsächlicher Raum- und Außentemperatur, bestätigten U-Werten, Flächen, Lüftung und angrenzenden Referenztemperaturen zeitlich integrieren; innere, gegenseitige Wärmeströme beim Wohnungssaldo nicht doppelt zählen. Modellheizbedarf und geschätzte abgegebene Heizenergie getrennt anzeigen; Differenz kann aus solaren/internen Gewinnen, Speicherwirkung, Temperaturänderungen oder Messunsicherheit stammen. Keine Gleichsetzung mit tatsächlichem Gesamtbedarf.
- Auswertung mit Temperaturverlauf, mittlerer Außentemperatur, Heizgradstunden und klarer Modellrevision; Abnahme mit neutralen Referenztagen, unverändertem Raumzustand, abkühlender Wohnung, Datenlücken, Strom-/Wärmetrennung und Vergleich gegen vorhandenen Wärmemengenzähler, sofern wirklich vorhanden. Vor Stable separat umsetzen und freigeben.

## Stable: Automatischer Grundrissentwurf aus Fluchtplan / Bild / PDF

- Bestehenden PDF-/Bild-Unterlagenimport mit lokalem Erkennungsworkflow für Linien, Konturen, Wände, Räume, Türen, Fenster und ggf. Balkone erweitern. Ein Fluchtplan ist keine maßhaltige Bauzeichnung; Symbole, Fluchtwege und Beschriftungen von echter Geometrie unterscheiden.
- Entwurf mit kalibriertem Maßstab, bekannter Referenzstrecke und sichtbarer Originalvorlage; Korrektur von Drehung/Perspektive als ausdrücklicher Schritt. Unklare Linien/Objekte, widersprüchliche Angaben und fehlende Maße als markierte Importprüfpunkte anzeigen, keine erfundenen Maße oder U-Werte.
- Nutzer prüft und korrigiert den Entwurf raum- und bauteilweise, Maße, Wanddicken, Kontaktflächen und Öffnungspositionen bestätigen; Freigabe und ausdrückliche Übernahme erst danach. Keine automatische Überschreibung eines vorhandenen Modells oder HA-Zuordnungen. Heizlastfreigabe bleibt von vollständigen thermischen Eingaben abhängig.
- Private Vorlage und abgeleitete Geometrie grundsätzlich lokal verarbeiten; externe KI-Dienste nur gesondert ausdrücklich zugelassen. Abnahmetests mit neutralen Vektor-/Raster-PDFs, schlechten Fotos, fehlendem Maßstab, schiefen Linien, Mehrdeutigkeiten, sicherem Abbruch, Undo und unverändertem bestehendem Projekt. Separate Stable-Freigabe.

## Stable: KI-Raumdesigner
- [ ] Optionaler Einrichtungsassistent: aus bestätigten Raumkonturen, Wandöffnungen, Möbelfunktionen und Abmessungen mehrere maßstäbliche Varianten vorschlagen. Nutzerwünsche (Nutzung, Stil, vorhandene Möbel, Budget) explizit berücksichtigen.
- [ ] Vorschläge als bearbeitbare 2D-/3D-Vorschau, freie Laufwege und Tür-/Fensteröffnungsbereiche, Heizkörper-/Lüftungsfreiraum, Kollisionen und Mindestabstände geometrisch prüfen; keine erfundenen Maße. Verschieben, Drehen, Löschen, Vergleich und Undo; Anwendung nur nach ausdrücklicher Auswahl.
- [ ] Eigenständige Model/View/Service-Module, separate geometrische Validierung unabhängig von der KI. Lokale Datenverarbeitung bevorzugen; Zugriff eines externen KI-Dienstes auf private Grundrisse nur bewusst aktivieren, keine HA-Sensordaten oder Zugangsdaten übertragen. Keine automatische Geräte-/Heizungssteuerung.
- [ ] Stable-Abnahme mit neutralen rechteckigen und polygonalen Beispielräumen, festen Hindernissen, unmöglichen Möblierungswünschen und vollständiger Rücknahme einer übernommenen Variante.
