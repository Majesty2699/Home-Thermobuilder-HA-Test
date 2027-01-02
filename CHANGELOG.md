# ThermoBuilder – Release Notes

## 1.2.9 - Developer / Objektvorlagen, Wärmebilanz und Sensorstruktur, 02.01.2027

15 unabhängige Korrekturen aus bestehenden Issues, davon fünf instrumentierte Code-/Architekturoptimierungen. Vorrang für verlässliche Fachwerte, gemeinsame Quellen und geringeren Renderaufwand. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. Invertierte Flügelkontakte behalten ihren gültigen Öffnungszustand auch bei zusätzlicher Gerätezuordnung; tatsächliche Widersprüche bleiben prüfpflichtig. (#67)
2. Recorder-Meldungen erscheinen anhand des tatsächlichen Ereigniszeitpunkts statt erst am nächsten Messframe. Im Test Öffnung bei 15 s, Abspielposition 20 s, keine vorzeitige oder doppelte Meldung. (#68)
3. Direkt gebundene Einzelflügel erzeugen Live-Ereignisse für Öffnung, Schließung, Ausfall und Wiederkehr, ohne zusätzliche doppelte Gerätemeldung. (#69)
4. Heizkörpervorlagen behalten Bauart, Körpermaße, Wandabstand und Thermostatmontage, auch bei Spiegelung. Keine lokalen Sensorzuweisungen oder Freigaben übernommen; 36 neutrale Kombinationen und Browserablauf geprüft. (#134)
5. Vorlagen verwenden die gemeinsame geometrische Raumprüfung statt einer pauschalen Überschneidungsregel. Ein Fenster vor einem Heizkörper ist bei zulässiger Tiefenlage möglich; tatsächliche Körper- und Wandkonflikte bleiben gesperrt. (#135)
6. Beim Vorlageneinsatz bleiben millimetergenaue Lücken und Sollpositionen erhalten, unabhängig vom Ziehraster; exakt 103 mm und 1 mm zu kleine Lücke im echten Browser geprüft. (#136)
7. Effektiv null Lüftungsvolumenstrom bedeutet 0 W Verlust auch ohne Temperaturmessung. Positive Ströme verlangen weiterhin belegte Temperaturen. Zehn JS/Python-Referenzfälle; vollständiger Live-Raumwert 160 W bei ausschließlich bekannten übrigen Wärmeflüssen. (#147)
8. Unvollständige Altformat-Fensterdetailwerte ergeben unbekannten Uw und Wärmeverlust statt irreführender 0 W. Explizite Pauschalwerte ohne aktives Detailmodell bleiben zulässig; 13 gemeinsame JS/Python-Fälle. (#148)
9. Veraltete, explizit dickengebundene Wandschichten blockieren nur die thermische Freigabe. Importwerte bleiben erhalten; normale bestätigte Dickenänderung berechnet U neu. Acht gemeinsame JS/Python-Fälle und echte Layout-Importprüfung. (#149)
10. Das Sensorinventar wertet ausschließlich ausdrücklich zugeordnete Messrollen statt beliebiger Projekt- und Raumnamen aus. Freitext sperrt keine Sensorvorschläge; globale, Objekt-, Energie- und freie Messrollen bleiben erfasst. (#33)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. Studio-Live nutzt einen vorbereiteten, revisionsgebundenen Quellenkontext. 100 neutrale Zustandsaufnahmen: 100 → 1 statische Sensorprojektionen, identische Snapshot-Ausgaben; Modell-/Profilwechsel erzeugen neuen Kontext. (#31)
12. Gerätediagnosen indizieren Registry und Zuordnungen je Revision. 4.000 Registry-Einträge × 100 Updates: 401.584 → 4.000 ID-Lesezugriffe am veröffentlichten Ausgangsstand, 9.042 JSON-Bytes identisch; aktuelle Zustände, Registry- und Zuordnungswechsel bleiben wirksam. (#32)
13. Vier Studio-Schnittvarianten greifen auf denselben kurzlebigen Renderkontext zu. Sechs Räume/24 Wände: 24 → 6 Geometrien und 96 → 24 Abschnittsberechnungen, 292.393 JSON-Bytes identisch; echte Masken/Flächen/Pfeile geprüft. (#40)
14. Kontakthinweise verwenden die vorhandene Ergebnisgeometrie nur bei Bedarf. 14 Hinweiskomponenten: 14 → 0 zusätzliche Geometrieaufrufe mit Ergebnis, 14 → 6 ohne Ergebnis bei aktiven Warnungen; 3.059 Byte Warnungsdaten identisch, echte WebGL/SVG-Positionen und Wiederkehr geprüft. (#41)
15. Archivprüfung indiziert Bauteile einmal je Modell statt je Zeitaufnahme. 289 Frames × 50 Heizkörper: 28.900 → 0 vollständige Bauteilsuchen, 737.000 → 50 ID-Lesezugriffe bei 6.686.347 identischen Archivbytes. Fremde Typen, Räume, Flügel und Rollladen-Geometrien bleiben unzulässig. (#44)

Die Aufrufzahlen sind instrumentierte Vergleichsmessungen, keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt offen.

## 1.2.8 - Developer / Studio-Regressionskorrekturen und Datenintegrität, 02.01.2027

15 unabhängige Korrekturen, davon fünf instrumentierte Code-/Architekturoptimierungen. Vorrang für die gemeldeten Studio-Probleme und bestehende offene Fehler. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. Eindeutig konfigurierter beweglicher Einzelflügel reagiert auf einen gültigen Kontakt mit Öffnen/Schließen; Anschlag und Kippstellung werden berücksichtigt. Bei mehrdeutigen Mehrflügel-/Festglas-Konfigurationen wird keine Bewegung geraten. Echter WebGL-/SVG-Test mit unverändertem festem Rahmen, fünf Öffnungsarten und ungültigem Kontakt. (#246)
2. Gemeinsame Schnittregel berücksichtigt die sichtbare Zeichengröße auf kompakten Displays. Bei Zoom 1,6 und 360 × 360 px bleibt die Außenansicht erhalten; per echtem Touch-Pinch auf Zoom 7,585 werden die Fenster deutlich größer (92,65 statt 19,54 px) und die Innenansicht vollständig sichtbar. Rückwechsel, Tablet, Desktop und ausdrückliche Ansichtsvorgabe geprüft. Separate SVG-Pinch-Eingabesemantik bleibt offen (#174). (#247)
3. Statisches Tageslicht bleibt beim Schnittwechsel stabil, statt durch wechselnde Schattengruppen plötzlich heller/dunkler zu werden. Tageslauf nutzt den vorhandenen berechneten Sonnenstand aus Ort und Zeit bei fehlendem HA-Sonnenwert; kurzzeitig fehlende Wetterwerte können ausdrücklich gekennzeichnet für höchstens zwei Minuten nur visuell überbrückt werden. Archiv-, Projekt-, Zeit- und Quellenwechsel übernehmen keinen alten Wert. Echte SVG-/WebGL-Prüfung mit fehlender/reproduzierbar wiederkehrender Sonneninformation. (#248)
4. Aktueller Modellwärmebedarf verwendet vorhandene Live-Temperaturen und setzt ausschließlich fehlende zulässige Temperaturwerte durch hinterlegte Normwerte ein. Betroffene Räume und Gesamtsumme zeigen gelbe Wattwerte mit Ersatzhinweis; echte Messwerte bleiben unverändert und die Anzeige normalisiert sich bei Rückkehr. Neutraler Fall: 23/5 °C und fehlende Nachbar-Raumtemperatur (Norm 19 °C) ergeben 836 W/361 W, insgesamt 1.197 W statt leerer Anzeige. Netto-Wärmebilanz und Summe der Raumheizbedarfe getrennt; strikte HA-Backend-Sensoren, Messwerte, Heizkörperleistung und Recorder bleiben unverändert. Reale Layout-, Studio- und native HA-Wärmedatenkarte geprüft. (#249)
5. Offene importierte Wandbezüge folgen bei direkter und geführter geometrischer Teilung derselben physischen Zuordnung wie Wandeigenschaften. Bestehende geprüfte Historie bleibt unverändert; echte Mehrdeutigkeit blockiert mit konkreter Meldung ohne Datenänderung. Dateiimport, Aufteilung, Export und Reload geprüft. (#203)
6. Automatisch gewähltes Wandmaterial verwendet nach eindeutig geändertem Grenztyp die passende freie Materialvorgabe samt Wärmeübergangswiderständen. Neutraler Außen-/Nachbarwechsel von 1,897019 auf 0,914634 W/(m²K), zurück identisch; manuelle, gesperrte oder unklare Angaben werden nicht still überschrieben. Sieben gemeinsame JS/Python-Fälle plus realer Browser. (#206)
7. Importierte automatische Wanddickenvorlagen werden auf Grenztyp und Nennmaß (1 mm Toleranz) geprüft. Ein eindeutiger kompatibler Vorschlag kann ausdrücklich übernommen werden, 0,55 → 1,55 W/(m²K) im Test; keine automatische Änderung eines geschützten Altstands. Elf JS/Python-Fälle, Import, F5, Quittung und reale Freigabe. (#207)
8. Thermostat-Raumverweise werden einschließlich vorübergehend entfernter Räume vor der Speichern-Quittung geprüft: 250 zulässige Verweise bleiben beim Neustart erhalten, 251/300 werden mit konkretem Grund vor dem Schreiben abgewiesen. Unabhängige Ansichten und Undo bleiben erhalten. (#154)
9. Eine durch Geometrieänderung ungültig gewordene Bestands-Geräteposition blockiert nicht länger unabhängige HA-Zuordnungen. Sichtbare Warnung und unveränderte gespeicherte Position bleiben, neue ungültige Position wird abgewiesen. Echter Dialog, Save/Reload, Korrektur und Undo. (#155)
10. Eine vorübergehend entfernte Fensterflügel-Kontaktinvertierung bleibt anhand der exakten Zuordnung erhalten. Bei einer tatsächlich neu zugewiesenen oder entfernten Entität wird die alte Invertierung nicht übernommen. JS/Python-Rollenverletzungen und bestehende HA-API-Tests geprüft. (#156)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. Sensor-Erwartungsrollen bauen einen kurzlebigen Mitgliedschaftsindex je Gesamtprojektion auf. 50 Räume/500 Heizkörper/3.250 Rollen und 1.600 Schlüssel: 3.250 lineare Listenprüfungen und 3.920.800 Indexlesungen → keine lineare Listenprüfung, nur 1.600 Indexlesungen bei bytegleichen Projektionen und frischer Bearbeitung. (#35)
12. SVG-Himmels- und Außenflächenprojektion nutzt gemeinsame Modellgrenzen und denselben Projektor. 12 Räume/586 Punkte: 7.044 → 12 Geometrieberechnungen; vollständiges Markup identisch inkl. Kamerawechsel/Geometrieänderung; echte Browserprüfung Sky/24 Außenpolygonpunkte. (#98)
13. Raum- und thermische Referenzindizes werden innerhalb derselben Berechnung wiederverwendet. 50 Räume: 10.000 Suchprädikate und 2.500 wiederholte Indexeinträge → 0 Suchprädikate und 50 Einträge, 137.246 JSON-Bytes identisch, 63.900 W unverändert. (#128)
14. Rechteckvereinigung prüft jede Rasterzelle einmal und liest ihre Nachbarschaft aus derselben Belegungsmatrix. 13.805 → 3.481 Prüfungen, zehn ausgegebene Geometrien byteidentisch, einschließlich Löcher, getrennte/tangierende Flächen und nachfolgender Bearbeitung. (#141)
15. WebGL-Vorschau plant zusätzliche Frames nur bei tatsächlicher sichtbarer Änderung. Fünf reine Messzeitstempel-Updates: fünf → null unnötige Frames, identisches Label-Markup; echte Auswahl, Puls und Öffnung weiterhin sichtbar. (#178)

Die Aufrufzahlen sind instrumentierte Vergleichsmessungen, keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt offen.

## 1.2.7 - Developer / Importintegrität, Messstatus und Struktur, 02.01.2027

15 unabhängige Korrekturen aus den Code-Audits, davon fünf instrumentierte Code-/Architekturoptimierungen. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. Importierte Heizkörper-Bautiefe und Mittelpunktabstand benutzen die gleichen Grenzen wie die native Geometrie, Kollisionsprüfung und HA-Validierung. Ein explizit unzulässiger Wert wird nicht mehr still mit 13 cm Geometrie dargestellt. 19 gemeinsame JS/Python-Grenzfälle und echter Dateiimport mit Reload geprüft. (#200)
2. Überschreitet der NeoPlan-Import die gespeicherte Hinweisgrenze, bleibt eine Zusammenfassung offener Konflikte/Warnungen als Prüfpunkt erhalten. 205 nicht übernommene Öffnungen: 199 Einzelkonflikte plus Sammelpunkt mit sechs verbleibenden Konflikten und zwei Informationen. Vollständiger Importbericht (auch über 1.000 Hinweisen) vor Übernahme lokal sicherbar; reine Info-Kürzung blockiert nicht. (#201)
3. Raumvorlagen behalten die projektunabhängige Außenluftreferenz für Decke und Boden (kein Kopieren lokaler Zonen, Sensoren oder Freigaben). 24 JS/Python-Fälle; −10/20 °C ergibt weiterhin je 360 W. Alte Projektformate nur mit vorhandener ausdrücklicher Formatfreigabe erweitern; Vorlage/Einfügen/Abbruch/Reload real geprüft. (#202)
4. Archivereignisse vor dem tatsächlich verfügbaren ersten Messpunkt bleiben erkennbar, haben jedoch keinen irreführenden Zeitsprung. Ereignisse innerhalb des vorhandenen Intervalls bleiben anwählbar. Echte Zeitachse und Dateieingabe geprüft. (#217)
5. Historische Gerätepositionen werden gegen die aktuelle Raumgeometrie geprüft, sodass außerhalb liegende Positionen ausdrücklich als ungültig gekennzeichnet sind. Aufgezeichnete Messwerte bleiben erhalten; ein bisher ungültiger Standort ist nicht mit einem fehlenden Messwert gleichzusetzen. (#218)
6. Einzelverbraucher verwenden im Live-Modell, Zuordnungsdialog und Archiv denselben Identitätsvertrag pro Messaufnahme: ein Leistungssensor oder Zähler darf nicht mehrfach zugeordnet sein. Widersprüchliche Archivdatei wird ohne Verlust des vorherigen Archivs abgewiesen; historische Umbindungen bleiben möglich. (#219)
7. Die HA-Gesamtheizlast und Netto-Wärmebilanz summieren ungerundete Raumresultate und runden erst die Ausgabe. 50 Räume mit 129,004 W: 6.450,20 W statt 6.450,00 W; bei 129,006 W: 6.450,30 W statt 6.450,50 W. Einzelraumdarstellung, unbekannte Werte und Vorzeichen bleiben erhalten. (#229)
8. Der gemeinsame Geräte-Messwertvertrag meldet widersprüchliche Rollladenpositionen in Raumübersicht, Marker und Verlauf einheitlich als ungültig. Sechs reale Zustands-/Positionskombinationen; keine erfundene Stellung bei fehlender Position. (#233)
9. Ein expliziter Prüfpunktsprung öffnet die ausgeblendete Eigenschaftenleiste und fokussiert das tatsächliche Eingabefeld. Grundriss, Objekte und Thermo mit realer Tastatur geprüft; manuelles Ausblenden bleibt unabhängig, Projekt unverändert. (#238)
10. Die 2D-/3D-Ansichtsauswahl meldet genau einen aktiven Modus an assistive Technik; Auswahl und sichtbare Paneele bleiben synchron, auch nach erneutem Laden. (#239)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. Wandbewegung baut pro Raum nur eine unveränderliche Vorschaugeometrie auf. 50 getrennte Räume: 101 → 53 Geometrieberechnungen; 960 tatsächliche Vorher-/Nachher-Vorschauen byteidentisch, einschließlich gekoppelter Wände, Sperren und Kollisionen. (#142)
12. Objektfreigabe prüft generische Wandprojektionen in Wandgruppen und Heizkörperkörper weiterhin wandübergreifend. 100 Fenster: 4.950 → 1.200 Paarprüfungen, 800 Vergleichsausgaben byteidentisch; echte Eckkollision und Freigabe/Reload geprüft. (#143)
13. Vorlaufauslegung nutzt identische Potenzterme pro Berechnungsschritt und Exponent wieder. 50 Räume/10 Heizkörper je Raum: 31.000 → 3.100 Potenzauswertungen in JS und Python bei exakt gleichen Ergebnissen je Laufzeit; gemischte Exponenten, belegte Lüfterkennlinien, fixe Rücklauftemperatur und Grenzfälle geprüft. (#152)
14. Fensterdetail und Validierung werden im kurzlebigen Wärmeberechnungskontext gemeinsam gelesen. 24 Scheiben: 2 → 1 Detailbewertungen, 48 → 24 Scheibenauswertungen; zehn Fenster 20 → 10 Bewertungen, 480 → 240 Scheibenauswertungen bei bytegleicher Wärmeausgabe. Pauschal-, Detail-, Altformat-, geteilte Wand- und frische Editierfälle geprüft. (#153)
15. SVG-Raumbeschriftungen behalten ihre DOM-Knoten und unveränderte Projektion bei reinem Messzeitstempelwechsel. 20 Updates: 20 → 0 Knotenaustausche und 20 → 0 Projektionsaufrufe, bei identischen Labelinhalten. Temperatur, Markerposition, Ansicht und Kamera invalidieren die passende Darstellung. (#175)

Die Aufrufzahlen sind instrumentierte Vergleichsmessungen, keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt offen.

## 1.2.6 - Developer / Datenintegrität, Ansichtsspeicherung und Struktur, 02.01.2027

15 unabhängige Korrekturen aus den Code-Audits, davon fünf instrumentierte Code-/Architekturoptimierungen. Schwerpunkt Datenintegrität, nachvollziehbare Importe und dauerhaft bestätigte Einstellungen. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. Bauteile werden gegen einen eigenen Raum-ID-Index geprüft, statt eine beliebige bereits bekannte Objekt-ID als Raum zu akzeptieren. Layout, Studio und Python erkennen beide Reihenfolgen eines fehlerhaften Imports; bisher gespeichertes Modell bleibt erhalten. (#197)
2. Einzel- und Mehrscheibenfenster unterliegen vor Import und Wärmeberechnung denselben gespeicherten Koeffizientengrenzen. 46 gemeinsame JS/Python-Grenz-, Typ- und Fehlwertfälle; echte Dateieingabe weist negative Ug-, Uf- und Ψ-Werte ab. (#198)
3. Eine temporäre Studio-Sensorvorschau blockiert keine ausstehende Ansichtsspeicherung mehr. Eigenständiges Speichertoken, geprüfte Quittung, erneuter Save, Projektwechsel und fehlgeschlagene Quittung im realen Browser mit HA-Mock geprüft. (#210)
4. Ungültiges vorhandenes HA-Quellenprofil ist nicht gleichbedeutend mit fehlendem Profil. Bei unbelegter autoritativer Zuordnung bleibt der gebundene Raumwert ausdrücklich unbekannt statt unbemerkt von 25 auf 20 °C zu wechseln; unabhängige Außenwerte und normale Rohquellen ohne Profil bleiben verfügbar. (#211)
5. Profilimport prüft die gespeicherten HA-Rollen und Entitätsdomänen schon in Vorschau und Auswahl statt erst beim tatsächlichen Save. Fehlerhafte Auswahl bleibt getrennt vom vorhandenen Entwurf. (#212)
6. Geräteplan-Dateien unterscheiden ausdrücklich entfernte Rollladen-Öffnungszuordnungen von alten fehlenden Angaben. Explizites null im bereits akzeptierten Positionsdateiformat, alte Dateien bewahren die Zuordnung; HA-Entität bleibt erhalten. Vorschau, Save und Reload im echten Browser geprüft. (#216)
7. Projektwechsel oder Wiederherstellung meldet einen lokalen Autosave erst nach dessen Bestätigung. Bei Schreibfehler bleibt der neue Plan sichtbar als ungesicherter Entwurf mit Export und ausdrücklichem Retry; der vorherige gespeicherte Plan bleibt unbeschädigt. Echter Import, Fehler, Export, Retry und Reload geprüft. (#222)
8. Der 3D-Kamerasnapshot überträgt vollständiges räumliches Ziel samt Höhe. Nach realer Pan-Geste und native-HA-Karten-Remount bleibt das Ziel erhalten (vorher 2,398 → 1,250 m); gleiche projizierte Anker, Zoom, Drehung und bewusster Neu-Fit geprüft. Ältere zweiachsige Pans bleiben lesbar. (#223)
9. Ausdrückliche Innen-/Außen-Kameravorgaben verwenden denselben bestätigten Ansichtsspeicher wie der Umschalter. Reale Tastatur, Reload, Fehler-Retry und zwei unabhängige HA-Browserprofile geprüft; temporärer Objektfokus ändert keine gespeicherte Vorgabe. (#224)
10. Nachgewiesener Null-Heizbedarf bei gleicher Vor-/Rücklauftemperatur ergibt ausgeschalteten Heizbedarf und 0 l/h Sollvolumenstrom statt eines falschen Temperaturfehlers. Unbekannter Bedarf, unbestätigte Nenndaten und positiver Bedarf ohne Spreizung bleiben getrennt. JS/Python und echter Inspector-Browser geprüft. (#228)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. HA-Rollladenprofil erstellt den Raum-/Öffnungsindex bei Bedarf einmal je Prüfung. 50 Räume, 500 Fenster, 80 Marker: 80 → 1 Vollscans und 40.000 → 500 Komponentenbesuche, gültige und ungültige Zuordnungen unverändert. (#160)
12. Bereits veraltete Modellrevisionen werden vor der vollständigen HA-Modellvalidierung abgewiesen. Zehn veraltete Anfragen: 10 → 0 Vollvalidierungen, zehn Konfliktantworten; der zweite Revisionscheck unter der Speichersperre bleibt wirksam. (#161)
13. Hausdiagramme verwenden einen gemeinsamen kurzlebigen sortierten Zeitfensterkontext für alle Anzeigereihen. 289 Frames, elf Reihen: 11 → 1 Sortierungen, alle elf SVG-Pfade bytegleich; Zeitlücken, Duplikate und aktuelle Werte geprüft. (#171)
14. Raumbezogene Heizenergie wertet die Leistungskennlinien nur für die gewählte Raumprojektion aus. 50 Räume und 289 Frames: 14.450 → 289 Freigabeprüfungen, sichtbare Raumzeilen identisch; gesamte Quellenkonfliktprüfung und Hausbericht unverändert. (#172)
15. Wärmeberichte lesen die Bauteile über den vorhandenen kurzlebigen Raumindex. 20 Räume/100 Fenster: 20 → 1 Vollscans, 2.000 → 100 Komponentenbesuche; 50 Räume/500 Fenster: 50 → 1 und 25.000 → 500. Vollständige Berichte mit 70.900 bzw. 262.094 Byte jeweils byteidentisch, einschließlich zusätzlicher leerer und Live-/Simulationsfälle. (#151)

Die Aufrufzahlen sind instrumentierte Vergleichsmessungen, keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt offen.

## 1.2.5 - Developer / Datenintegrität und Struktur, 02.01.2027

15 unabhängige Korrekturen aus den Code-Audits, davon fünf instrumentierte Code-/Architekturoptimierungen. Schwerpunkt Speichern, Import und verlässliche gemeinsame Datenquellen. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. HA-Speicherung wird an die aktive Runtime gebunden: bereits begonnene Store-Schreibvorgänge werden vor Wiederverwendung des Speichers abgeschlossen; verspätete Modell-/Metadaten-/Profilanfragen der entladenen Runtime werden abgewiesen. Interleavte Saves, wieder geladener Store und aktive Runtime geprüft. (#208)
2. Gemeinsames UTF-8-Größenlimit für HA-Zuordnungsprofile vor und nach Normalisierung und beim Erhalt inaktiver Zuordnungen. 59.999/60.000 Byte bleiben lesbar, 60.001 Byte und die Normalisierung von 33.413 auf 60.077 Byte werden vor dem Speichern konkret abgewiesen. (#209)
3. Teilimport desselben Projekts prüft zusammengehörige Sensor-ID und Attributquelle vor dem Entwurf; inkonsistente Auswahl bleibt blockiert. Im echten Browser mit neutralem HA-Mock nach bestätigtem Save und Reload 844 statt 701 ppm aus der beabsichtigten Quelle. (#214)
4. Projektübergreifender Heizkörperimport führt einzelne Rollen zusammen. Fehlende Rücklauf-/Volumenstromzuweisungen bleiben erhalten; ausdrücklich leere Rollen entfernt der Anwender gezielt. Zugehörige alte Attributquellen werden als eigene Änderung angezeigt. (#215)
5. Gemeinsamer lokaler Speichervertrag für Planer und Studio trennt Wunsch und bestätigten Stand, zeigt Speicherfehler überall an und erlaubt erneutes Speichern derselben Auswahl. Echter Schreibfehler, Wiederholung, Readback und F5 in beiden Oberflächen geprüft. (#220)
6. Lokale Studio-Instanzen speichern Feldänderungen auf der zuletzt gespeicherten Fassung und aktualisieren sich bei Storage-Ereignissen. Abendbeleuchtung und 40 % Wanddeckkraft aus zwei Instanzen bleiben gemeinsam erhalten. Keine verteilte atomare Transaktion für exakt gleichzeitige lokale Browserprozesse behauptet. (#221)
7. Überholte asynchrone Modellimporte dürfen weder einen neueren Import überschreiben noch dessen Status oder Autosave verändern. Verzögertes Lesen per Chromium CDP, ungültige ältere Datei, Reload und HA-Identitätsdialog geprüft. (#225)
8. JSON-Export aus beiden Layout-Exportwegen fällt auf die kompakte Darstellung zurück, wenn Formatierung die Importgrenze überschreitet. Neutrales Projekt mit 1.599.990 Unicode-Zeichen als tatsächlich heruntergeladene Datei erneut erfolgreich importiert; Übergrenze weiterhin abgewiesen. (#226)
9. Thermische Ergebniskennungen trennen Komponenten-IDs von synthetischen Decken-, Boden-, Lüftungs- und Wandzeilen. Zulässige Projekt-IDs bleiben unverändert, auch bei Kollision; JS/Python-Gesamtberechnung und Bericht stimmen überein. (#204)
10. Thermische Gegenseite wird anhand ihres Typs aufgelöst statt zuerst eine Raum-ID zu suchen. Räume mit Namen/IDs wie neighbor, outside oder adiabatic ändern keine unbeteiligte feste Bezugstemperatur; echte Verbindungen bleiben berücksichtigt. Mit #204 insgesamt 18 neutrale Import-/Reload-/Norm-/Live-Paritätsfälle. (#205)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. HA-Wärmesnapshot liest Rohzustände pro Entity-ID nur einmal je Messaufnahme, während Rollen ihre eigene Attribut-/Einheiten-/Statusauswertung behalten. 201 → 2 State-Abfragen, identische 201 Messwert-/Statusdatensätze; spätere Ausfälle und Wiederkehr bleiben frisch erkannt. (#159)
12. Recorder bereitet validierte Heizkörperzuordnungen einmal pro Anfrage vor, statt jeden Zeitframe erneut zu prüfen. Bei 2/289 Frames 4 → 2 bzw. 291 → 2 Zuordnungsscans, vollständiges Messwert-JSON 2.607 bzw. 369.987 Byte byteidentisch. (#173)
13. Ein bereits berechneter Wärmedetail-Datensatz transportiert die aufgelöste Grenzseite zum Report. 180 → 0 zusätzliche Wandprojektionen, 240 Zeilen und kompletter Report 75.109 Byte byteidentisch; auch Teilwand-/Live-/Referenzfall gleich. (#230)
14. Raumüberschneidung wird pro ungeordnetem Raumpaar im kurzlebigen Berechnungskontext nur einmal geprüft. 50 Räume: 2.450 → 1.225 exakte Paarprüfungen, gleiches Ergebnis 6.450,2 W; Rechtecke, Polygone und Berührungsfälle geprüft. (#231)
15. Identische HA-Metadaten-Patches vermeiden vollständige Modell- und Lock-Prüfungen nach gültiger Patch-/Revisionsprüfung. 20 → 0 vollständige Prüfungen für 20 identische Patches, eine vollständige Prüfung bei Änderung. Ungültige und veraltete Anfragen bleiben abgewiesen. (#232)

**Zusätzliche QA-Korrektur (#240, nicht zu den 15 Produktpunkten gezählt):** GitHub Quality Gate nutzt den von setup-python tatsächlich bereitgestellten Interpreter und verlangt die konfigurierte Version 3.13. Fehlerhafte Versionsserie blockiert den Gate; der explizite lokale Interpreter-Override bleibt erhalten.

Die Zahlen sind instrumentierte Aufruf-/Datenvergleiche, keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt offen.

## 1.2.4 - Developer / Struktur- und Fehlerkorrekturen, 01.01.2027

15 eigenständige Korrekturen aus den zwei Code-Audits, davon fünf instrumentierte Code-/Architekturoptimierungen. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung. Die übrigen Auditbefunde bleiben offen.

### Zehn Fehlerkorrekturen und gemeinsame Systemverträge

1. Heizkörper-Katalogübernahme prüft die tatsächliche, bereits festgelegte Bauart vor jeder Übernahme; abweichende Badheizkörperreferenzen werden auch am HA-Panel-Bridge vor einem Schreibzugriff abgewiesen. Typ 21/21S und unbekannte Altbauart bewusst behandelt. (#82, 5ff9cf1)
2. Katalogherkunft verlangt nicht nur passende Maße und Bauart, sondern exakt passende QN- und n-Werte. Die Python-Integration liest eine reproduzierbar aus dem kanonischen Core-Katalog erzeugte, statische Herstellerdatendatei statt einer zweiten pflegebedürftigen Katalogtabelle. 181 neutrale Herstellerfälle und 1089 identische JS/Python-Entscheidungen; bestehende Werte bleiben erhalten, unzutreffende Herkunft muss geprüft werden. (#83, cbfee9c)
3. Studio-Heizleistung und Wärmeenergie lesen denselben Freigabevertrag für Nennleistung wie die thermische Auslegung. Fehlende Freigabe und ungültige Katalogherkunft sperren ausschließlich die Modellschätzung; die tatsächlich gemessene Wasserseitenleistung bleibt unabhängig (Beispielfall 581,5 W). (#84, acac5ec)
4. Archivierter Durchfluss wird pro Messaufnahme auf gemeinsam belegte Quellen geprüft, auch wenn Zuordnungen oder Heizkörper inzwischen geändert wurden. Keine Gutschrift der Einzelenergie beim historischen Quellkonflikt; erst zwei gültige getrennte Messpunkte ergeben wieder ein Intervall. (#85, ccd0cb6)
5. Änderungen der tatsächlich für Wärmeentitäten verwendeten HA-Messquellen lösen nach erfolgreichem Speichern und ACK die Aktualisierung aus; irrelevante Profilwerte oder unveränderte Revisionen nicht. Neutraler Temperaturwechsel 20 → 25 → 20 °C sofort berechnet. (#102, 8f8175c)
6. Fehler beim Speichern des HA-Studio-Zuordnungsprofils liefern einen konkreten `save_failed`-Status. Kein erfolgreicher ACK, keine Revisionserhöhung, gespeichertes Profil bleibt erhalten und bewusster Retry ist möglich. (#103, d5c398b)
7. Verzögerte Hintergrundberechnungen dürfen nach einem HA-Projekt- oder thermischen Quellwechsel kein veraltetes Ergebnis veröffentlichen. Berechnung auf dem aktuellen Snapshot wiederholen; unveränderte und reine Darstellungsänderungen brauchen keinen zweiten Rechenlauf. (#104, bf02b51)
8. Native HA-3D-Karte hält bei einer kompatiblen Modellrevision (z. B. Umbenennung) manuellen Raumfokus sowie Zoom und Verschiebung. Bei anderer Projektidentität, unvereinbarer Geometrie oder entferntem Fokus wird sicher zurückgesetzt. (#109, 3ff56d4)
9. Profilabhängige Messwerte warten in nativer HA-Karte und Planer auf das autoritative Quellenprofil. Währenddessen keine provisorischen Rohwerte und keine erfundenen Sensorfehler; unabhängige Quellen bleiben lesbar. Ein fehlender oder veralteter Profil-ACK wird nicht als gültige Zuordnung ausgegeben. (#110, 8c3a4a1)
10. Ein aktivierter, aber unbelegter oder ungültiger Lüfterzuschlag wird nicht zur verbindlichen Heizleistung, Vorlauf- oder hydraulischen Auslegung addiert. Bewusster hypothetischer Vorschauwert bleibt als solcher markiert, bestätigte Quellen werden berücksichtigt. Neutraler Fall: Vorlauf 85,932 °C passiv statt 40,356 °C unbelegt zu niedrig. JS/Python und Bericht übereinstimmend. (#112, 5e283ec)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. Historische Heizenergie: Raumgeräte einmal gruppieren, statt für jede Raumgruppe alle Geräte zweimal zu filtern. 50 Räume/500 Heizkörper: 100 Vollscans und 50.000 Objektbesuche → ein Indexdurchlauf mit 500 Einträgen; drei Vorher-/Nachher-Fälle insgesamt 305.858 JSON-Bytes byteidentisch. (#86, 5c244ea)
12. Raum-Magnet: kurzlebige gemeinsame Geometrieprojektion. 50 getrennte Räume: roomConnections 197 → 50, snapRoom 493 → 50 Geometrien; physische Wandflucht 43 → 8. 173 vergleichende Operationen einschließlich Fehlern und frischer Edits identisch. (#94, 720ecea)
13. Bauteilprüfung: getrennte kurzlebige Vorher-/Nachher-Kontexte, Überlappung nur mit aktuellen Wand-/Raumpeers, physische Wandanschlüsse und Heizkörper bleiben geprüft. 20 Räume/100 Öffnungen: 4100 → 40 Geometrieaufrufe und 19.800 → 800 Überlappungsvergleiche. 261 identische Vergleichsentscheidungen bzw. Fehlermeldungen; keine Modellmutation. (#95, ae9178b)
14. Wandverteilung: einmalige lokale Gruppierungsprojektion. 20 Räume/100 Öffnungen: 11 → 1 globale Scans, 1100 → 100 Objektbesuche; gemischte/gesperrte/entsperrte Gruppen 7 → 1 Scans und 63 → 9 Besuche. 3313 identische Vergleichsergebnisse und Fehler; keine Modellmutation, frische Änderungen berücksichtigt. (#96, a082b79)
15. Native HA-Karte: unveränderte Ereignisse aktualisieren nicht das DOM und rufen nicht erneut den Wärme-Cache auf. 100 gleichwertige Mess-Snapshots mit neuen Zeitstempeln: 99 → 0 Aktivitäts-Neuaufbauten und Cachezugriffe; Szenenneuaufbauten unverändert 0. Gleiches Ereignis-Markup, echte Ausfälle/Schließung/Erholung weiterhin angezeigt. (#111, d490184)

**Zusätzliche Release-Regressionskorrektur (#132, nicht zu den 15 Auditpunkten gezählt):** Studio-WebGL und SVG erkennen Doppelklicks anhand des tatsächlichen Pointer-Eingabezeitstempels statt der verzögerten Handler-Verarbeitung. Der bisherige 420-ms-Grenzwert bleibt unverändert. Zwei reale Chromium-Eingaben mit 120 ms Abstand trotz 600 ms Verarbeitungsstau öffnen Raumdetails; zwei 550 ms getrennte Einzelklicks bleiben Vorschau. Die fehlgeschlagene GitHub-Abnahme (Run 53212836654) war damit als tatsächlicher Bedienfehler reproduzierbar.

Die instrumentierten Aufrufzahlen sind keine pauschalen FPS-/Laufzeitversprechen. Modellierte Heizlast bleibt eine Näherung, keine DIN-zertifizierte Berechnung. Die vollständige Release-Prüfung umfasst weiterhin echte Browser, JavaScript/Python, Update-Kanal, Datenschutz, reproduzierbaren Build und die sechs GitHub-Workflows. Nur tatsächlich veröffentlichte und geprüfte Fixes schließen ihre passenden Issues; #7 bleibt als übergeordnetes Strukturthema offen.


## 1.2.3 - Developer / Struktur- und Fehlerkorrekturen, 01.01.2027

15 eigenständige Produktkorrekturen, darunter sechs instrumentierte Code-/Architekturoptimierungen. Main (Stable-Zweig) und Beta 1.2.0 bleiben unverändert; keine neue stabile Freigabe. Kein neues Projektformat, keine automatische Migration, keine Gerätesteuerung.

### Neun Fehlerkorrekturen und gemeinsame Systemverträge

1. Objektbestätigung, Raumfreigabe und HA-Speicherprüfung verwenden dieselbe physische Prüfung bestätigter Heizkörperkörper und Wandanschlüsse. Bereits gespeicherte fehlerhafte Positionen bleiben sichtbar, blockieren aber die irrtümliche Freigabe; keine automatische Lageänderung. (#26, 32762dd)
2. HA-Ansichten lesen bei fehlendem/ungültigem Ansichtsprofil ausschließlich neutrale Standards. Kamera, Temperatur-/Feuchte-/CO₂-Skalen, Himmelsgrößen und Thermostatlinks stammen nicht mehr aus einem anderen Projekt oder lokalem Browserzustand; normale Revisionen behalten die bewusst gewählte Ansicht. (#29, d902db5)
3. Studio-Hausübersicht zeigt keine dauerhaften Raumnamen, auch beim Zoomen. Ein Klick zeigt einen kompakten, bildschirmgrößenstabilen Namen; Doppelklick fokussiert Raum und Detailansicht. Echte Sensorwarnungen bleiben als unabhängige kompakte Symbole erhalten, auch ohne Raumnamen. WebGL und SVG. (#30, ddd2d47/67e5bfa)
4. Schacht/Kamin werden in allen unterstützten Projektformaten ab 2 statt nur in einer früheren Versionsliste akzeptiert. HA, Planer und Studio nutzen denselben Mindestversionsvertrag; Referenzräume bleiben ohne eigene Heizlast. (#46, f1973fa)
5. Live-Daten haben einen einheitlichen Zeitstempelvertrag für Planer, native Karte, Studio und HA-Backend: maximal fünf Sekunden Vorlauf tolerieren, darüber ein konkreter Zeitfehler statt eines scheinbar gültigen Werts. Recorder bleibt strikt zeitgebunden. (#36, ee80cf6)
6. Lüftungsrichtung erhält in allen Ansichten eine gemeinsame Klassifikation: gemessene Richtung, ausdrücklich festgelegte manuelle Richtung, ungültige Quelle oder nicht verknüpft. Kein gültiger Status bei gleichzeitig fehlender Richtung. (#37, 0b143bb)
7. Excel-/PDF-Berichte verwenden in Wärmeflächen und Fenster/Kästen exakt den aktiven Fenster-U-Wert (pauschal, detailliert oder Legacy). Inaktive Detailwerte erscheinen nicht als gültige pauschale Berechnung. (cd1206f)
8. Modellimport und HA prüfen dieselben thermischen Entitätsrollen, Domänen, Längen und reservierten Quellen; nicht zugeordnete optionale Felder bleiben erlaubt, falsch zugeordnete Sensoren werden vor der Speicherung abgewiesen. (#48, 79d87ff)
9. Heizkurve und hydraulische Auslegung verwenden die gemeinsame Heizkörperfreigabe. Veraltete Maße/Bauartreferenzen, unbestätigte Nenndaten oder widersprüchliche Heizkörperplanung ergeben keine Vor-/Rücklauf- oder Ventilempfehlung. Gebäude-Heizlast bleibt davon getrennt; Berichte geben keine nicht freigegebene Heizkörperleistung aus. (d52963e)

### Sechs konkret belegte Code-/Architekturoptimierungen

10. 2D-Zeichnung und 3D verwenden denselben kurzlebigen Renderkontext. Zwölf Räume, 24 Objekte: 1400 → 24 Geometrieaufrufe, 125 → 49 Kontaktabfragen, 45 → 31 Wandwertabfragen und 23 → 1 Fenstergruppenprojektion; 84 SVG-Ausgaben bytegleich. (4b146a8)
11. Kanonischer Wandabschnitt-/Eigenschaft-/Öffnungskontext für Berechnung, Freigabe und Rendern. Zwölf-Raum-Fall: 114 → 48 Abschnitte, 102 → 48 Wandwertprojektionen, 130 → 96 Öffnungen. Vergleich von 20 vollständigen Auslegungs-, Simulations- und Liveberechnungen einschließlich fehlender Messungen; neue Geometrie nach Edit. (1878b6c)
12. Sammelprüfung neu bestätigter Raum-Module: zwölf Räume, 36 neue Freigaben. JS-Geometrie 984 → 24, Kontakte/Abschnitte 240 → 96; Python-Geometrie 588 → 24. Gleiche Freigabeentscheidungen, keine Geometriearbeit ohne neue Bestätigung. (4ad7f50)
13. Globale Grundriss- und Maßsperren nutzen gemeinsamen Geometrie- und Raumkontext. Bei zwölf Räumen gesamte Sperrprüfung 2136 → 24 Geometrien und 192 → 96 Kontakte, identische Signaturen und Ablehnungen. (e7edddd)
14. HA-Wärmeberechnung und Freigabe teilen einen bedarfsweise erstellten Objekt- und Wandkontext. Zwölf Räume, 24 Objekte: 180 → 48 Kontaktberechnungen, 144 → 48 Abschnitte, 164 → 96 Öffnungen, 504 → 1 Gesamtscan der Objekte. Bilanzreferenz: 276 → 48 Kontakte und 736 → 1 Gesamtscan. 18 vollständige Vergleichsberechnungen bytegleich. (d19d8de)
15. HA-Sperrsignaturen lesen getrennte, gemeinsame Kurzzeitkontexte für alten/neuen Modellstand. Zwölf Räume, 36 bestehende Sperren: 288 → 96 Kontakt-/Abschnittsberechnungen, 210 → 4 Gesamtobjektscans; 30 identische Sperrentscheidungen und Fehlerdetails. (a1247b3)

Zusätzliche Prüfpflege, nicht als Produktpunkt gezählt: Studio-Performancetest wartet auf den tatsächlichen gerenderten Zustand einschließlich abgeschlossenem Fit- und Home-Kameraziel statt fixer Wartezeit (#28); die exakte Zoom-Rückstellung und stabile Zoomgrenze werden zusätzlich geprüft; die wahlweise Raumnamensicht und Browser-Modulladepfade wurden mit bestehenden Tests und zusätzlichen Prüfungen abgesichert. Die Öffnungs-Pulsprüfung misst unterschiedliche tatsächlich gerenderte Frames bei normaler und gedrosselter CPU, statt starre Wartezeiten als Animationsnachweis zu verwenden. Die Aufrufmessungen sind keine pauschalen FPS-/Laufzeitversprechen. Die Heizlastrechnung bleibt ein Modell gemäß dokumentierten Annahmen, nicht DIN-zertifiziert. #7 bleibt Sammelissue für die fortlaufende Strukturarbeit. Weitere Auditbefunde werden einzeln und mit reproduzierbaren Ursachen dokumentiert; nur tatsächlich veröffentlichte und geprüfte Fixes schließen die passenden Issues.


## 1.2.2 - Developer / Struktur- und Fehlerkorrekturen, 01.01.2027

15 eigenständige Korrekturen und Optimierungen. Beta 1.2.0 bleibt unverändert; Stable wurde nicht freigegeben. Projektformat 13 ist eine ausdrücklich bestätigte, optional erforderliche Erweiterung; bisherige Fensterlogik bleibt ohne neue Wahl bestehen. Keine automatische Produktivmigration oder Gerätesteuerung.

### Fehlerkorrekturen und gemeinsame Systemverträge

1. Global wahlweise pauschaler Uw oder detaillierte Fensterwerte aus Ug/Uf/Ψg; nur aktive Methode wird geprüft und berechnet, andere Werte bleiben erhalten. Unvollständige Koeffizienten bleiben unbekannt. (#13, 7ced9b6/e04069d/fc1fbef/4761290)
2. Individuelle Gebäudeumgebung folgt dem revisionsgeschützten HA-Projektansichtsprofil über Geräte hinweg. Browser-Altwerte nur auf ausdrückliche Auswahl, ohne heimliche Übernahme. (#10, d2f42a0)
3. Konturpunkt bleibt beim stationären Maus-/Touchklick an der angeklickten Position, auch wenn sich die SVG-Transformation zwischen Klickbeginn und -ende ändert. (#21, aabbb89)
4. Fenster-Glasmaße und Rahmenbreiten unterscheiden gezeichnete Vorgaben von tatsächlich gespeicherten Werten; teilweise eingegebene Maße werden nicht automatisch übernommen. (#22, 0500215)
5. Wärmestromansicht: neutrale Böden, volle transparente Wände/Türen, Orange = Verlust, Blau = Zufluss; gelbe Schätzmarkierung getrennt. Wärmeberechnung und unbekannte Live-Gesamtbilanzen unverändert. (b559d46)
6. WebGL-Ersatzansicht zeigt eine eigene Warnung innerhalb der Szene, überschreibt nicht den HA-Speicherstatus und verschiebt keine Touch-Ziele. (df05f66/e1ca372)
7. Vorhandene freie positive Wand-U-Werte können gemeinsam geprüft und explizit als Bestand, Herstellerangabe oder Messwert bestätigt werden. Keine erfundene Herkunft, keine Änderung an U oder Geometrie, unabhängige Fenster-Methode. (#15, e2e94fa)
8. Geführte Nennwanddicken-Vorlagen anhand vorhandener gemessener/eingetragener Dicken; direkter U oder Material/λ mit transparenter Widerstandsformel, Herkunft nur an der Vorlage, Schutz individueller Werte. (#16, 63dc700)
9. Eindeutige Nennmaß-Zuordnung ±1 mm ohne automatische Maßänderung. Bei ausdrücklicher 1-mm-Geometriekorrektur bleibt ausgewählte Fläche fest, gegenüberliegende Konturen einschließlich T-Anschluss werden gemeinsam geprüft; konkrete Meldung bei Konflikt oder Sperre, atomare Vorschau/Undo. (#17, 4cc803f/3f7e3b8)
10. Herauszoomen am Kameralimit beendet die Raumansicht auch unmittelbar vor Beginn der Fokusanimation. Tatsächliche Richtung statt Vergleich geklemmter Zahlenwerte; WebGL, SVG, Tastatur. (3345fa3)

### Fünf konkret belegte Code-/Architekturoptimierungen

11. Wandmaterial-Vorschau: gemeinsamer Geometrie-/Kontaktkontext und bestehende physische Wandflächen. Im neutralen 6-Raum-Test 561 → 6 Geometrieaufrufe, 83 → 24 Kontaktabfragen, identischer Plan. (ead94a3)
12. Wandgruppenvalidierung: einmalige ID- und Geometrieindizes. 12 Räume, 48 Mitgliedswände: 576 → 12 Geometrieaufrufe, identische Konfliktmeldungen. (78203e2)
13. Maßvorschau: ein Kontext pro unverändertem Vorher-/Nachher-Zustand. Beispielhaus 6 Räume: 732 → 12 Geometrieaufrufe, 144 → 48 Kontaktberechnungen, identische Maßdifferenz. (870e4d4)
14. Modul-Sperrprüfung: gemeinsame Kontexte für Geometrie, Objekte und Thermo, ohne Abhängigkeit der Sperren untereinander. 6-Raum-Test: 1236 → 12 Geometrieaufrufe und 240 → 48 Kontaktberechnungen, unveränderte Signaturen und Fehler. (b1b0d16)
15. Ein kanonischer, bedarfsweise erstellter Raum-/Wandobjektindex für Wärmeberechnung, Validierung und 3D ohne neue gespeicherte Beziehungen. Im neutralen Beispiel mit 20 Objekten ganze Objektarray-Filterungen bei Wärmeberechnung 211 → 0 (4220 → 0 Filterprädikats-Aufrufe; stattdessen ein Indexdurchlauf und gezielte lokale Abfragen), bei der Sperrprüfung des Kandidaten 50 → 0. Wärmebilanz und 3D-Flächen identisch. (00498ff)

Die instrumentierten Aufrufzahlen sind keine pauschalen Laufzeit- oder FPS-Versprechen. Umfassende neutrale Browser- und JS/Python-Tests belegen die Korrekturen; die Modellrechnung bleibt eine Näherung, keine DIN-zertifizierte Heizlast. #7 bleibt Sammelissue für weitere Architekturarbeit; neue Bugreports werden bis zum tatsächlich veröffentlichten, geprüften Fix offen gehalten.

## 1.2.1 - Developer / Struktur- und Fehlerkorrekturen, 31.12.2026

15 einzeln geprüfte Code-, System- und Strukturkorrekturen; keine zusätzliche Produktfunktion. Beta 1.2.0 bleibt unverändert, Stable wurde nicht freigegeben.

### Fehlerkorrekturen und gemeinsame Systemverträge

1. Heizkörper-Katalogübernahme prüft exakte Referenzen vorab und erklärt fehlende oder unpassende Herstellerdaten, statt still zu scheitern. (#1, 56e8089; Heizkörper-Inspector und Browser)
2. Raum- und Modulfreigaben verwenden dieselben Bedingungen. Die letzte gültige Objektbestätigung setzt die Objektsperre atomar; Fortschritt und Gründe stimmen mit der Prüfung überein. (#2, 8194022; HA und Browser)
3. Innenwand, Türblatt und Zarge nutzen getrennte, projektweit gespeicherte Deckkraft; Außenansicht bleibt unverändert. (#3, 9b4b0ca; JS/Python, WebGL/SVG, getrennte Geräte)
4. Türanschlag und Öffnungsrichtung lassen sich auch bei den bereits dargestellten Standardwerten explizit bestätigen, ohne Maße oder Thermodaten zu ändern. (#19, ba164f8; Browser/Undo)
5. Einzelfenster können gezeichnete Glas-/Rahmenmaße nach ausdrücklicher Prüfung bestätigen; Uw wird aus belegten Uf/Ug/Ψg und Geometrie berechnet, nicht erfunden. (#12, 9b03cbb; Browser/Undo/Reload)
6. Fehlende Live-Temperaturen können freigegebene Wärmepfeile mit Norm-Temperaturen ergänzen. Schätzwerte sind gelb und mit ~ markiert, tatsächliche Live-Werte sowie unbekannte Gesamtbilanzen bleiben unverändert. (#14, 6d55379; JS, WebGL/SVG, HA-Karte)
7. Einheitlicher Projektnamen-Dateiname für normale lokale JSON-Exporte in Planer und Studio, mit Unicode-sicherer Bereinigung. (#18, a909032; JS und echter Browserdownload)
8. Bei vollflächiger Verglasung wird ausschließlich numerisches Rundungsrauschen an Null geklemmt; echte Übergröße blockiert weiter. (#20, f43d9df; JS/Python, HA und Browser)
9. Verwaiste Sensor-, CO₂-, Geräte-, Verbrauchs- und Markerzuordnungen werden nur aus der aktiven Projektion ausgeblendet. Unveränderte oder andere Profilspeicherungen erhalten sie für Undo, explizite Neuzuordnung hat Vorrang. (#9, db1bb6d/e4a7414/4b6fe17; Python/HA und Browser)

### Konkrete Code- und Architekturoptimierungen

10. Heizkörper-Inspector liest das bereits berechnete Normergebnis. Synthetischer Vergleich: drei vollständige Rechenaufrufe vorher, einer danach. (#4, 7e7cb9c)
11. Berichtsfreigabe und Export nutzen dasselbe Normergebnis. Zwei Exporte verursachten zuvor zwei zusätzliche vollständige Berechnungen; danach keine. (#5, 7e7cb9c)
12. Geometrievorschau bündelt Render- und Rechenarbeit einmal pro Bildschirmframe; Commit, Abbruch und Undo bleiben synchron. 30 Pointer-Bewegungen: vorher 30 Redraws, danach keiner vor dem Frame und ein Redraw im Frame. (#6, bf483cb; echter Touch)
13. Wärmepfeile und 3D-Flächen verwenden gemeinsamen Wand-, Öffnungs- und Raumindex: im neutralen Referenzfall sechs auf vier Wandwertabfragen, identischer Pfeilinhalt; keine Messzeitbehauptung. (#7 Teilfix, 6669f82)
14. HA-Studio lädt ausschließlich das zugehörige HA-Ansichtsprofil oder definierte Standards; lokale Auswahl bleibt im Standalone-Modus, kein vermischtes Projektprofil. (#11, c62d665; getrennte Browserprofile)
15. Stabile private Projektidentität im revisionsgeschützten HA-Speicher, unabhängig von Raumanzahl und Namen. Beim Import explizit aktuelles oder getrenntes neues Projekt wählen. Neun Raumänderungen, getrennte Profile bei identischen Raum-IDs, Undo/Redo, Entwurfs-Reload und HA-Neustart geprüft; kein neues Projekt-JSON-Format. (#8, e4a7414/4b6fe17)

**Zusätzliche Releasepflege (nicht zu den 15 gezählt):** verbindliche Release-Checkliste, projektweite begründete Prüfvorschläge, getrennte CodeQL-/OSV-/Datenschutz-/Gitleaks-Workflows sowie kanonische Repository-Links. Die globale Wahl zwischen pauschalem und detailliertem Fenster-Uw (#13), weitere Wandvorlagen/Geometrieprüfungen und der breitere Architektur-Sammelissue #7 bleiben offen. Modellrechnung nicht DIN-zertifiziert; keine produktive HA-Änderung oder automatische Beta-/Stable-Promotion.

## 1.1.69 - Developer / Systemstabilisierung und erste öffentliche Freigabevorbereitung, 31.12.2026

15 eigenständige Code-, Struktur- und Systemkorrekturen; keine zusätzliche Produktfunktion:

1. Die Außentemperatur hat einen gemeinsamen Statusvertrag für Studio, Kennzahlen und Fehleranzeigen; eine separate Wetterentity wird nicht heimlich als Heizlastquelle eingesetzt. (7a076a8)
2. Zehn dauerhafte Planer-Ansichtsoptionen einschließlich Live/Norm, Wärmepfeilen und Raster laufen über ein gemeinsames revisionsgeschütztes HA-Profil statt konkurrierender Browser-Einstellungen. (8284f34)
3. JavaScript und HA-Python verwenden einen gemeinsamen inversen Heizkörper-Berechnungsvertrag für vorhandene Heizkurven; keine zusätzliche dynamische Produktfunktion. (07de0c7)
4. Kompakter projektweiter HA-Speicherstatus im Kopfbereich; Autosave standardmäßig aktiv, Konflikte und Bestätigung sichtbar, ohne Platzverlust des Planers. (7b6f69a)
5. Sechs eigentliche Arbeitsansichten statt verdoppelter Navigation; Gebäude, Grundriss, Objekte, Thermo, Home Assistant und Prüfung mit zuständigen Feldern und gemeinsamer Statusauswertung. (93d9cf3)
6. Zentrale logische Stufenprüfung prüft tatsächliche bestätigte Objektkollisionen und unterscheidet Widerspruch, fehlende Angaben und bestätigten Stand; historische Importhinweise werden anhand aktueller Objektwerte ausgewertet. (474e346, 93d9cf3)
7. Glasrand-Wärmebrücke Ψg fachlich getrennt vom Rahmen; konsistente Eingabe und Detaildarstellung im Modul Thermo, Modellgrenzen dokumentiert. (69c618)
8. Reale Touch-Konflikte zwischen Zeichnen, Auswahl, Verschieben, Zoom und Zweifingergeste beseitigt; Zeichnen und Undo bleiben atomar. (3adbebc)
9. Herstellerlinks aus dem bewusst eingeschränkten HA-iframe funktionieren über einen zentralen, exakt begrenzten Linkvertrag mit erlaubter Quelle; kein allgemeines Öffnen beliebiger URLs. (9f5cf47)
10. Badheizkörper-Auswahl behält ihren Entwurfszustand über Renderzyklen; unpassende Maße bleiben klar offen, exakte Referenzen sind explizit übernehmbar. (9f0c4f8)
11. Wenn vollständige Live-Raumlast fehlt, aber die bestätigte Auslegungsberechnung gültig ist, wird nur in der Anzeige ein gelb pulsierendes ~W aus dem Normmodell kenntlich. Keine Ersetzung von Live-Teilwerten, Pfeilen oder Bilanz, echte Null und Wiederkehr von Sensoren korrekt. (b64824f)
12. Boden- und Decken-U-Werte sind nur für tatsächliche Restflächen erforderlich; vollständig abgedeckte Teilflächen brauchen keinen künstlichen Grund-U-Wert. Überlappungen bleiben echte Konflikte, JS/Python verwenden dieselbe Logik. (10182c4)
13. Fehlender Plattenheizkörper Typ 10 in der bestehenden Bauarten-Auswahl ergänzt; exakte Herstellerwerte/Abmessungen, gemeinsame Studio-/Planer-Validierung und manuelle Eingabe ohne erfundene Referenzdaten. (1b30a9d)
14. Unplausible Heiztemperaturen (Vorlauf unter Rücklauf oder Rücklauf nicht über Raumtemperatur bei Wärmeabgabe) ergeben keinen scheinbar gültigen Leistungswert. Fehlende Leistungen werden nicht als 0 aufsummiert; definierte thermische Gleichheit bleibt 0. (785fb52)
15. Physikalische raumweise Gebäudewärmelast und vollständige Heizkörper-Nenndaten sind unabhängige Freigabestatus. Geprüfte Geometrie, Objekte, thermische Daten und Referenzen bleiben Voraussetzungen der Wärmebilanz; fehlende Heizkörperdaten halten nur die Heizkörperleistung und abschließende Gesamtprüfung offen. (b795bf1, 93d9cf3)

**Lizenz und öffentliche Testvorbereitung (nicht Teil der 15 Korrekturen):** ThermoBuilder-Kern GPL-3.0-only mit unverändertem Original-Lizenztext sowie expliziten Drittanbieterhinweisen und geprüftem Liberation-Font-Quellarchiv. Öffentliches Fehlerformular, neutraler Testleitfaden, Marketplace-Direktinstallationslink und offizielle Katalog-Prüfaktionen. Die offizielle hassfest-Prüfung deckte die optionale Lovelace-Importabhängigkeit auf; als after_dependencies deklariert, ohne Lovelace zur Pflichtintegration zu machen. Passende Integrationskategorien angegeben und eine Manifest-Regression ergänzt. Freiwillige Unterstützung ohne Paywall; Sponsoring-Einrichtung getrennt. Erster Beta-/Stable-Promotionsweg gegen tatsächlich vorhandene Remote-Zweige geprüft; Release-Gate kontrolliert exakte Lizenz-/Vendorbytes, private Daten, identische Build-Artefakte, isolierte Desktop-/Mobile-/HA-Browserprofile, JS-/Python- und Update-Tests. Kein Anspruch auf zertifizierte DIN-Normberechnung oder fehlerfreie öffentliche Praxisabnahme. Normwerte und tatsächliche Sensorwerte getrennt.

## 1.1.68 - Developer / Wandvorlagen, saubere Fensterdaten und dauerhafte Ansichten, 31.12.2026

1. Historischer Heizkörper-Importhinweis zur fehlenden Montagehöhe wird anhand der aktuellen realen Objektmaße geprüft. Eingetragene Höhe und noch fehlende Bestätigung werden klar getrennt.
2. Nach gültiger bestätigter Montagehöhe entfällt der dazugehörige offene Prüfpunkt, auch bei ausdrücklich bestätigter Bodenmontage. Historischer Importbericht bleibt erhalten; erneute ungültige oder unbestätigte Bearbeitung öffnet die Prüfung wieder.
3. Studio zeigt Importmarkierungen nicht ungefragt in der Standardansicht. Bewusstes Prüfen markiert das genaue Objekt; die native Live-Karte zeigt keine veralteten Importhinweise als aktuelle Sensorstörungen.
4. Fenster-Wärmedaten unterscheiden Rahmen-Uf, Glas-Ug, Randkoeffizient, pauschalen Uw und berechneten Gesamt-Uw; fehlende Glasmaße und Koeffizienten werden konkret benannt statt als scheinbar gültiger Nullwert angezeigt.
5. Änderungen der Glas- und Rahmenmaße sowie Glasfelder in Objekte setzen keine erfundenen Wärmeparameter. Thermo berechnet Uw erst aus vollständigen Daten; ein positiver separat eingetragener pauschaler Uw bleibt beim einfachen Fenster als solcher erkennbar.
6. Globale Wanddicken-Vorlagen in Thermo: getrennte Wandart, exakte Dicke und U-Wert, transparente Vorschau, bewusste Übernahme; bestehende Wandgruppen werden wiederverwendet.
7. Ohne eindeutige passende Wanddicken-Vorlage bleibt der U-Wert ausdrücklich 0 und zur Prüfung offen. Geometrie- und Grenzänderungen aktualisieren automatisch nur die dafür vorgesehenen Wandseiten; individuelle, gemessene, materialbezogene und gesperrte Werte bleiben geschützt.
8. Planungsprüfung unterscheidet einen tatsächlich fehlenden U-Wert von einem vorhandenen Wert mit noch unbestätigter Herkunft sowie einem Wert aus einer bekannten Vorlage. Fenster zeigen die konkrete thermische Lücke.
9. Planer speichert bewusst gewählte Wärme-/Pfeil-, Maßlinien-, Einrast-, Raster-, Standardwandstärken- und 2D-/3D-Ansichtsoptionen im Browser. Vorübergehend deaktivierte Wärmepfeile behalten den Wunsch beim nächsten gültigen Rechenstand; kein Eingriff in Projektsperren.
10. Studio speichert Darstellungsstil, Messansicht, Präsentation, Sonne/Mond, Importmarkierungen und schematische Geländerhöhe im privaten projektweiten HA-Ansichtsprofil für alle Geräte. Automatische Präsentationswechsel und temporär nicht verfügbare Messansichten überschreiben diese Auswahl nicht. Lokale Nutzung übernimmt ältere Browser-Einstellungen.

### Zusätzlich: fünf Code-/Architekturoptimierungen

1. Einmalige lesende Importprüfungsprojektion für Liste, Detailbeschreibung und 3D-Markierung, mit Raum-/Bauteilindex und lokaler Geometrie. Synthetischer Vergleich: 45 Geometrieabfragen auf eine bei 15 identischen Prüfzeilen; keine persistente Cache-Abhängigkeit.
2. Kanonischer Raumobjektindex für alle Sensorrollen und nicht vorgesehene Rollen. Bei zwölf Test-Räumen 720 auf 60 Bauteil- und 288 auf 24 Marker-Zugehörigkeitsabfragen, identische Rollen und keine zusätzliche persistierte Beziehung.
3. Eine lesende Messansicht-Verfügbarkeitsprojektion für Miniinfo, Dashboard und 3D, basierend auf demselben Objekt-/Sensorvertrag statt auf wiederholten Listenabfragen oder Livewerten. Acht Räume plus Gesamtansicht: 153 auf 17 Temperatur-Zugriffe bei identischer Verfügbarkeit.
4. Studio-Ansichtsfeldnamen und erlaubte Messansichten aus einem gemeinsamen fachlichen Vertrag. Der HA-Paneltransport verwendet die exportierte Feldliste statt eigener doppelter Whitelist; unabhängige validierte revisionsgebundene Einstellungen und bestehende Modell-/Sensorschreibgrenzen bleiben gewahrt.
5. Globaler Wandvorlagen-Lesekontext verwendet die vorhandenen Geometrie- und Kontaktprojektionen auch bei der Wandartenprüfung; kein langfristiger Cache und keine Verwendung bei schreibenden Geometriebefehlen. Neutraler Acht-Raum-Vergleich: 904 auf 8 Geometrieabfragen bei exakt gleichen 32 Wandentscheidungen.

## 1.1.67 - Developer / Geführter Einstieg, klare Prüfgrenzen und schnellere Berechnung, 31.12.2026

1. Neutrales Beispielhaus Sonnenblick zusätzlich als Einrichtungsübung im Projektformat 12 bereitstellen: alle Freigaben offen, Modellannahmen und Geometrie unverändert, Schritt-für-Schritt-Anleitung und tatsächliche Importprüfung vorbereitet.
2. Fachliche Raumprüfung innerhalb einer Wärmeberechnung bzw. Einrichtungsübersicht einmal je Raum auswerten. Vorhandene Prüfliste unverändert wiederverwenden, identische fachliche Ergebnisse in JavaScript und Home Assistant.
3. Einheitlicher Raumfreigabestatus in Wärmebilanz, Assistent und Wohnungsübersicht: eine gelöste Objektsperre pausiert die Heizlast auch bei weiterhin vollständigen Wärmedaten. Maßvorschau zeigt alle drei Sperren.
4. Raumgeometrie und physische Wandkontakte in jeder einzelnen synchronen Wärmeberechnung wiederverwenden. Änderungen am Projekt werden im nächsten Aufruf vollständig neu ausgewertet; keine globale, potenziell veraltete Zwischenspeicherung.
5. Einrichtungsassistent führt auch nach vollständigen Eingaben zum nächsten ausdrücklichen Freigabeschritt Geometrie, Objekte oder Thermo. Altes Prüfverfahren gezielt umstellen; keine automatische Bestätigung.
6. 3D-Flächengenerator nutzt pro Szene einen lokalen Wand- und Bauteilindex sowie gemeinsame Wandabschnitte. SVG- und WebGL-Flächen, Fenster-/Türanschlüsse und Animationen unverändert.
7. Prüfbereich im Layout nur aufbauen, wenn die zugehörige Arbeitsansicht geöffnet ist. Beim Zurückwechseln aktuelle Prüfwerte zeigen und andere Eigenschaftsfelder samt Sperren erhalten.
8. Raumprüfungsansicht aus der zentralen UI herauslösen und ausdrücklich gewählte Freigabebefehle in eigener Fachlogik validieren. Gemeinsame Änderung, Undo, Migration und HA-Revision bleiben unverändert. Jede Arbeitsansicht zeigt nur ihre eigene Raumsperre und ihre zugehörigen Eigenschaftsgruppen; Lüftung gehört zu Thermo.
9. Einsteiger können ein separates leeres Projekt mit Namen bewusst beginnen. Vor Projektwechsel vorhandenen Entwurf geschützt sichern; keine Beispielobjekte oder Sensoren übernehmen, keine scheinbare Null-Heizlast für leere Projekte.
10. Studio-Dashboard und Raumzuordnungen nur bei sichtbarem Detailbereich aktualisieren. Heizkörperauswahl bleibt erreichbar, beim Öffnen werden aktuelle Daten dargestellt; ausgeblendete Bereiche verursachen keine unnötigen DOM-Neuaufbauten. Native Karten unterscheiden den noch ladenden HA-Zustandsbestand von tatsächlicher Nichtverfügbarkeit.

### Zusätzlich: fünf Code-/Architekturoptimierungen

1. Kanonische Objekt-Sensorrollen vom Zuordnungseditor entkoppeln. HA-Lesedienst validiert Messwertquellen und Kontaktpolaritäten mit einer gemeinsamen Rollenaufnahme; keine doppelten Zuordnungsprojektionen.
2. Gemeinsames lesendes Rauminventar bündelt jedes Objekt, dessen Rollen und Prüfstatus für globale und lokale Zuordnungsansicht. Eine Auswertung statt wiederholter Raum-/Objektsuchen.
3. Raum-Eigenschaftsgruppen besitzen eine ausdrückliche Modulzuständigkeit statt abgeleiteter Zuordnung über vorherige Überschriften. Modulsperren teilen validierte Befehle, keine gegenseitige Freigabe und kein versteckter vollständiger Prüfbereich.
4. Native Karten nutzen einen revisionsgebundenen Kontext für Objektzuordnung, Entitätsmenge, Raumindex und statische Labelposition. Jede Messung bleibt aktuell; geänderte Modellrevision ersetzt alle Projektionen.
5. Einheitliche Kontakt-Messquelle für klassische Karte, Layout, Studio und Recorder: exakt zugeordnete Polarität sowie on/off, unbekannte Zustände und fehlerhafte Zuordnungen konsistent interpretieren.

## 1.1.66 - Developer / Ressourcenbewusste Darstellung und sichere Wandbearbeitung, 31.12.2026

1. Öffnungsansicht mit neutralen Raumflächen: Nur einzeln und tatsächlich offen gemeldete bewegliche Fensterflügel und Türen leuchten pulsierend; feste, geschlossene oder unbekannte Zustände nicht. Rollolage bleibt getrennt; bewegungsreduzierte und inaktive Ansicht beachten.
2. Sonnen- und Mondsymbol separat in der Größe einstellen und im privaten HA-Ansichtsprofil speichern; astronomische Bahn, Kamera und andere Einstellungen bleiben unverändert.
3. WebGL-Szenen direkt aus Weltflächen aufbauen, ohne ungenutzte SVG-Projektion, Sortierung, Beschriftungen und Verdeckungsberechnung; Studio und native Karte teilen dieselbe Geometrie.
4. Wärmepfeile in der SVG-Ersatzansicht direkt aus fachlich berechneten Pfeildaten darstellen, ohne die gesamte Gebäudegeometrie für einen Ansichtswechsel neu zu berechnen.
5. Im Layout-Planer nur sichtbare 2D-/3D-Ansichten berechnen und zeichnen; beim Wiederanzeigen aktuelle Modelldaten, Auswahl und Kamera verwenden.
6. Nahe, teilweise oder widersprüchlich zugeordnete Gegenwände vor automatischer U-Wert- und Materialzuordnung schützen; konkreten Prüfgrund und betroffene Wand in der Vorschau nennen.
7. Im HA-Panel verfügbare neuere Veröffentlichungen des installierten Stable-/Beta-/Developer-Kanals unabhängig anzeigen; bei fehlender verifizierter Information ehrlich unbekannt, keine automatische Installation oder Änderung der Marketplace-Konfiguration.
8. Einrichtungsassistent und Raumprüfung führen zum nächsten konkreten offenen Prüfpunkt samt richtigem Raum, Objekt und zuständigem Modul; getrennte Geometrie-, Objekt- und Wärmedatenfortschritte, keine automatische Bestätigung.
9. Einen frei gewählten Wandabschnitt samt Tür oder anderen vollständig darauf liegenden Objekten parallel nach innen oder außen versetzen; seitliche Anschlusswände, Kollisions-, Sperr- und Maßvorschau, offene Thermodaten und atomaren Undo berücksichtigen.
10. Beim Verbinden von Wänden mit unterschiedlichen U-Werten, Gruppen oder Materialaufbauten den tatsächlichen Teilkontakt abgrenzen und die gemeinsame Quelle ausdrücklich in einer Vorschau auswählen; übrige Abschnitte und Gruppenmitglieder unverändert lassen.


### Zusätzlich: fünf Code-/Architekturoptimierungen

1. Native HA-Karten nutzen temperaturgebundene Wärmebilanz; reine Feuchte-, Status- und Kameraänderungen lösen keine erneute Wärmeberechnung aus.
2. Objekt-IDs für Heizkörper, Räume, Geräte und Verbraucher indizieren statt linear je Recorder-Aufnahme suchen. Messquellen und Ergebnisse bleiben unverändert.
3. Gemeinsame thermische Messquelle auch für Raum-Ist, Thermostat-Ist, Solltemperatur und Luftfeuchte; einheitliche Einheiten- und Verfügbarkeitsregeln.
4. Explizit zugeordnete Messwertattribute für Raum und Lüftung über denselben Lesevertrag in Studio, Layout und kompakter Karte; Python-Backend berücksichtigt gespeicherte Raumprofile. Fehlende Attribute bleiben unbekannt.
5. Native 3D-Szene nur bei tatsächlich veränderten visuellen Eingaben aufbauen; reine Feuchte-/Zeitstempeländerungen aktualisieren keine Geometrie, echte Warnungen und Kontakte weiterhin sofort.

## 1.1.65 - Developer / Entkoppelte Planung, geführte Einrichtung und Studio-Ansichtsprofile, 31.12.2026

1. Globale Uf-/Ug-Vorgaben für Fenster und verglaste Balkontüren in Thermo: individuelle Übernahme, Vorschau einer bestehenden Mehrfachänderung, optionale Feldabweichungen, bestätigte Daten und unvermessene Pauschalwerte geschützt.
2. Layout-Planer bei reinen Raum-, Wand- und Objektauswahlwechseln ohne erneute vollständige Wärmeberechnung und ohne unnötigen Neubau globaler Eingabegruppen aktualisieren.
3. Wiederauswählbaren Einrichtungsassistenten mit sechs nachvollziehbaren Schritten von Gebäude und Grundriss über Objekte, Thermo und optionale HA-Zuordnung bis zur tatsächlichen Prüfung anbieten.
4. Physische 3D-Szeneneingaben je Aufnahme und Modell nur einmal auswerten, Kameraprojektion unabhängig von Rolladen- und Thermostatstatus auflösen; Darstellung und Messdaten nicht verändern.
5. Heizkörper-Bauart, Bautiefe und Montage ausschließlich als Objektdaten behandeln; QN/n und Leistungsreferenzen separat in Thermo übernehmen, auch bei Badheizkörpern. Abweichende Maße/Bauart zur erneuten fachlichen Prüfung anzeigen.
6. Temperaturfarben unabhängig von der Startkamera und sonstigen Ansichtspräferenzen dauerhaft im privaten HA-Ansichtsprofil speichern; Speicherbestätigung und Versionskonflikte berücksichtigen.
7. Kompaktes Raum-Infomenü mit Raumereignissen und aktuellen bestätigten Zuständen links, vorhandenen Messwerten und optionalem, bewusst hinterlegtem internem Better-Thermostat-Dashboard-Link rechts; auf Mobilgeräten Ereignisse unter der Szene. Raum- und Übersichtsnavigation behalten das Touchziel auch bei asynchronen Layoutverschiebungen.
8. Grundriss-, Objekt- und Thermosperren einzeln lösen und erneut bestätigen. Gemeinsame Feldzuständigkeit für GUI und Sperren, getrennte Eingabesignaturen im Modell und HA-Backend, fachliche Prüf-Reihenfolge und Schutz echter gemeinsamer Bauteildaten erhalten.
9. Luftfeuchtigkeitsfarben über drei frei definierbare Prozent-Grenzen und Farben, Paletten, Vorschau und Wiederherstellen einstellen; Legende und beide Studio-Renderer nutzen dieselbe Skala.
10. CO₂-Farben mit vier separat einstellbaren ppm-Farbpunkten dauerhaft speichern; Temperatur-, Feuchte-, Startkamera- und Thermostatverweis-Präferenzen bleiben unabhängig, fehlende Sensorwerte bleiben unbekannt.


### Zusätzlich: fünf Code-/Architekturoptimierungen

1. Einheitlicher Außentemperatur-Lesevertrag für alle Ansichten und den Recorder; Python-Parität durch zwölf gemeinsame neutrale Fälle.
2. Heizkörper-Fachdaten und Sensorrollen vom Inspector abgekoppelt; HA-Bridge und Raumzuordnung greifen direkt auf das gemeinsame Datenmodell zu.
3. Je Datenaufnahme jeden HA-Entitätsdatensatz nur einmal auflösen; realer Regressionstest von vier auf einen Zugriff, keine veralteten Werte.
4. Außenbereichsvalidierung und Importservice ohne GUI-/Renderer-Abhängigkeit, bestehende Geometrie und Schnittstellen unverändert.
5. Einheitliche lesende Heizkörperansicht für Objektkonfiguration, Sensorrollen, belegte Messwerte und gemeinsame Heizleistungsberechnung; Studio und Verlauf nutzen denselben Vertrag.

## 1.1.64 - Developer / Wandkontakte, kontextabhängige Eigenschaften und Gebäudefassade, 30.12.2026

1. Fenster- und Balkontüranschlüsse in 3D mit einheitlicher Montageebene, stabiler Zarge und geschlossener Sturzunterseite darstellen. Unterschiedliche Wandstärken und Öffnungszustände geprüft.
2. Beim Herauszoomen aus der Raumansicht zur Hausübersicht zurückkehren und den konfigurierten Gebäudekontext wieder anzeigen; Hereinzoomen und Kameradrehung behalten die Auswahl.
3. Fluchtende Wandsegmente mit kompatiblen Eigenschaften gezielt verbinden. Unveränderte Nachbarwände und Bauteile behalten ihre physischen Positionen und bestätigten Daten bei neuer interner Wandnummerierung.
4. In der Raumprüfung alle unbestätigten, kollisionsfreien Objektpositionen und Maße des ausgewählten Raums gemeinsam bestätigen; separate Sperren, Wärmedaten und Importhinweise bleiben erhalten.
5. Freie Außenkontur zuverlässig durch markierten Startpunkt, Enter oder Schließen-Schaltfläche abschließen; Maus-/Touch-Toleranz vor Rasterung und letzten Eckpunkt rückgängig machen.
6. Heizkörper-Eigenschaften nach Aufstellung, Thermostat, Nennwerten, optionalen Lüftern und passendem Ventiltyp gliedern. Badkatalog nur für Badheizkörper, doppelte Typauswahl entfällt, ausgeblendete Lüfterdaten bleiben erhalten.
7. Teilkontaktwand in freier Polygonform beim Ändern der Geometrie in echte Abschnitte gliedern; vorhandene Wand mit Maß oder Kontaktvorschau teilen, T-Anschlüsse einrasten lassen und unterschiedliche Kontaktrollen nicht zusammenführen. Lichte Maße, Bauteilposition und unberührte Sperren schützen.
8. Import-Prüf- und Speicherhinweise in einer eigenen Zeile oberhalb des 3D-Bildes anzeigen; keine Überdeckung der Einstellungen, auch in schmaler Mobilansicht.
9. Gebäudegeschosse einschließlich Erdgeschoss eindeutig als Auswahlliste darstellen, das oberste Geschoss beschriften und eine obere Nachbaretage nur bei tatsächlich konfigurierten weiteren Geschossen zeichnen.
10. Untere Geschosse im schematischen Gebäude mit wiederholten geschlossenen Fassadenfenstern, Türen und Balkonen des eigenen Modells gestalten. Ferne Geländer vereinfachen, vorhandene Geometrie cachen; keine Nachbar-Messwerte, Raumobjekte oder thermischen Daten erfinden.

## 1.1.63 - Developer / Einheitliche Studio-Ansicht und geräteübergreifende Startkamera, 30.12.2026

1. Einheitliche Studio-Zustandssteuerung für Haus, Raum, Innen/Außen/Auto, Live und Archiv. Manuelle Auswahl gilt bis zur tatsächlichen Navigation; keine doppelte Raumfokussierung.
2. Präsentation standardmäßig aktiv. Erst nach zehn Sekunden ohne Bedienung wechseln die tatsächlich verfügbaren Messansichten; ausdrückliches Ausschalten bleibt nach F5 gespeichert.
3. Startperspektive projektweit und geräteübergreifend in einem separaten privaten HA-Ansichtsprofil speichern; dieselben Winkel in Studio und nativer Karte, revisionsgeschützte Quittung. Keine spontane Kamerazurücksetzung, keine Änderung der thermischen Daten.
4. Geschlossene untere Nachbaretagen bleiben bei Innen- und Außenansicht in der Übersicht sichtbar; nur verdeckender Kontext blendet aus. Bei konkreter Raumwahl werden nicht zugehörige Gebäudeflächen ausgeblendet.
5. Sonnen- und Mondverlauf unabhängig vom Ladezeitpunkt des HA-Sensorprofils darstellen. Fehlender Standort oder Nordrichtung wird ehrlich angezeigt; Rückkehr gültiger Daten und verschiedene Viewports aktualisieren die Projektion.
6. Mond-Azimut, Höhe und beleuchteten Anteil gegen unabhängige NASA/JPL-Ephemeriden prüfen. Tagesbahn statt geschlossener 24-Stunden-Umlaufbahn; exakter Horizontschnitt, Mitternacht und Sommer-/Winterzeit.
7. Temperatur-, Feuchte-, Wärme- und weitere Messansichten auch bei manuellem Wechsel weich und synchron mit der Legende anzeigen. Keine unnötigen geometrischen Neuerzeugungen.
8. Gültige Wärmeverluste und Wärmezuflüsse durch gerichtete bewegte Marker entlang der berechneten Pfeile animieren. Nullwerte und fehlende Werte bleiben ohne Pfeil, reduzierte Bewegung bleibt statisch.
9. Tatsächliche gemeinsame Innenwände in der Studio-Innenansicht leicht transparent darstellen, damit die Bodenfarben erkennbar bleiben. Außenfassade und Nachbarwohnungen bleiben geschlossen; Geometrie und Wärmedaten unverändert.
10. Ressourcenschonenderes Studio: reine Analogwertänderungen behalten die vorhandene Geometrie und die Raumknöpfe, echte Kontaktänderungen werden weiterhin verarbeitet. Mobile Pulsanimation begrenzen; Hardware-/Software-WebGL und echte Touch-Bedienung sowie ausgeblendete Ansicht prüfen.

Developer-Vorabversion nur nach vollständigem lokalem Gate und GitHub-CI. Keine automatische HA-Installation, keine automatische Migration, keine Beta- oder Stable-Freigabe.

## 1.1.62 - Developer / Getrennte Freigaben, Wärmebilanz und Gebäudeumgebung, 30.12.2026

1. Dreistufige Raumprüfung: Geometrie → Objekte → Thermo. Heizkörperpositionen lassen sich trotz gesperrter Raumgeometrie bestätigen; Thermo erst nach vollständiger Objektprüfung. Alte Freigaben bleiben bis ausdrücklich bestätigter Format-12-Umstellung geschützt, HA-Sperren bis zur Speicherquittung.
2. Materialbibliotheken, Wandmaterial/Herkunft und Glas-/Platten-U-Werte ausschließlich im Thermo-Arbeitsbereich anzeigen. Geometrie- und Objektfelder bleiben in ihren passenden Reitern.
3. Gemeinsamen Baustoffkatalog für globale und einzelne Wände verwenden: λ auswählen oder manuell eingeben, etwa Stahlbeton 1 %/2 % Stahlanteil. U aus vorhandener Wanddicke und Übergangswiderständen mit Vorschau berechnen; keine still bestätigten Schätzwerte.
4. Konkrete IWU-Hochhaus-Flachdachaufbauten (U 0,35 bzw. 0,63 W/(m²K)) als separate Quellenwerte sowie editierbare Boden- und Deckenschichtvorlagen. Der tatsächliche Bestand muss geprüft werden.
5. Einheitliche vorzeichenrichtige Wärmebilanz von Wänden, Öffnungen, Decke, Boden und Lüftung in Planer, Studio und kompakter HA-Karte. Verlust + Zufluss = Netto; Nullwerte und fehlende Werte unterscheiden, Haushaltshülle und Heizbedarf nicht doppelt zählen.
6. Studio-Gebäudevorlagen Einfamilienhaus, Mehrfamilienhaus und Hochhaus mit anpassbarer Geschossanzahl, Geschosshöhe und eigener Geschosslage. Frei platzierbare, bearbeitbare Wege, Grünflächen, Bäume, Sträucher und schematische Nachbargebäude; lokal gespeicherter visueller Entwurf mit Undo, ohne Einfluss auf Wärmeplanung.
7. Live-Auswahl und Messwertdetails nur für konfigurierte Messrollen, etwa CO₂, Fensterkontakt und Heizleistung mit erforderlichen Vor-/Rücklauf- und weiteren Eingaben. Zugeordnete Offline-Sensoren bleiben sichtbar; ausgeblendete Messrollen können weiterhin konfiguriert werden. Modell-Heizlast bleibt separat.
8. Einzelne Wandsegmente direkt im Wandeditor entfernen: Endpunkt wählen, Auswirkung auf Maße und erhaltene Wandwerte prüfen, ausdrücklich übernehmen oder abbrechen. Bauteile, Gegenwände und Sperren schützen; geschlossene Kontur und Undo bleiben erhalten.
9. Winkel- und Fluchtmagnet für angrenzende Polygonabschnitte. Bei aktivierter Hilfe nahe der tatsächlichen Geraden präzise einrasten, sichtbare Vorschau; exakte Fusion erst nach Bearbeitung, unterschiedliche Bauteileigenschaften und echte Winkel bleiben geschützt.
10. Hausansicht startet geschlossen außen, blendet bei Raumfokus oder Annäherung weich zur Innenansicht und beim Herauszoomen zurück. Manuell Innen, Außen oder Auto wählen; WebGL wiederverwendet Flächenmasken ohne Geometrie-Neuaufbau je Frame. SVG-Ersatz, reduzierte Bewegung und kompakte HA-Karte berücksichtigt.

Developer-Vorabversion nur nach vollständigem lokalem Gate und GitHub-CI. Keine automatische HA-Installation, keine automatische Migration, keine Beta- oder Stable-Freigabe.

## 1.1.61 - Developer / Dynamische Ansichten und Außenreferenzen, 30.12.2026

1. Dauerhaften Hinweis zur Wohnung darunter aus der Szene entfernt; erklärender Hinweis bleibt an der Ansichtsoption erhalten.
2. Zeitachse lädt beim ersten Öffnen die letzten 24 Stunden aus dem HA-Recorder und teilt den vorhandenen Grafikcache; Live-Ansicht und manuelles Aktualisieren bleiben erhalten.
3. Schnelle Änderungen an Fenster- und Türkontakten werden selbst innerhalb des begrenzten Analogwert-Aktualisierungsintervalls sofort verarbeitet. Alte Modell- und Profilgenerationen können keine neuen Zustände überschreiben.
4. Fensterflügel und Glas erhalten räumliche Tiefe in der Öffnungsanimation, bei unverändertem feststehendem Rahmen. Binärkontakt liefert weiterhin keine tatsächliche Öffnungsweite.
5. Individuell gespeicherte Startperspektive mit Himmelsrichtung, Plan- oder Kompasswinkel und Kameraneigung; bei erneutem Öffnen, nicht bei Live-Aktualisierung, anwenden.
6. Kompakte Szeneneinstellungen links oben gruppieren die bestehenden Optionen und geben der 3D-Ansicht mehr Platz auf Desktop und Smartphone.
7. Kontinuierliche Farbskalen für Temperatur, Luftfeuchtigkeit und CO₂ sowie passende Legenden für Gerätezustände; weicher Wechsel in der dynamischen Ansicht.
8. Produktorientierte README mit fiktivem Beispielhaus Sonnenblick, neutralem Beispielprojekt und Originalbildern. Keine realen Wohnungs- oder HA-Daten im Beispiel.
9. Astronomische Sonnen- und Mondpositionen, Tagesbahnen und Mondphase im Tageslauf-Modus; lokale Berechnung, Zeitzone, Nordausrichtung und Archivzeit. Unbekannte Eingaben werden nicht erfunden.
10. Decke und Boden können direkt der dynamischen Außenlufttemperatur zugeordnet werden. Normwert, Simulation und HA-Livequelle werden je Modus verwendet; fehlende Live-Werte bleiben unbekannt. Projektformat 11 nur bei ausdrücklicher Bestätigung, vorhandene feste Gegenwerte, U-Werte und Sperren bleiben geschützt.

Alle zehn Punkte einzeln geprüft; Developer-Vorabversion nur nach vollständigem lokalem Gate und GitHub-CI. Keine automatische HA-Installation, keine automatische Migration, keine Beta- oder Stable-Freigabe.

## 1.1.60 - Developer / Präzise Auswahl, Live-Werte und Wandkontakte, 30.12.2026

1. Fenster-Teilfelder: eindeutige Feldnummer und Material-/Flügelart, im Thermo-Reiter nur die zum jeweiligen Glas bzw. Plattenfeld gehörigen Koeffizienten; Materialumwandlung im Objekt-Reiter.
2. Außenflächen und Balkone sind mit Maus oder Touch direkt auswählbar. Eine Verschiebegeste bleibt eine Kamerabewegung, Auswahl ohne Änderung der Geometrie.
3. Offene Bestands- und Planungsangaben je Raum sichtbar, mit direktem Sprung zum relevanten Objekt/Feld. Automatische Vorgaben, fehlende Maße und nicht festgelegte Bauarten sind nicht still bestätigt.
4. Live-Außentemperatur: explizite Wetterentitäten und kompatible Sensoren in der Auswahlliste, Wetter zuerst auch bei großen HA-Registries; manuelle Eingabe bleibt möglich. Keine automatische Zuordnung oder Änderung des Normwerts.
5. Kompakte HA-Karte: Quellenname und tatsächlicher HA-Verfügbarkeitszustand im Aktivitätsfeed, alte Meldungen nicht als aktuell, fehlende Außentemperatur begründet unvollständige Wärmeansicht.
6. Native 3D-Wärmepfeile vollständig sichtbar und anklickbar oberhalb der Geometrie, vorzeichenrichtige Modellwerte, keine Änderung der Berechnung oder gefälschte Messwerte.
7. Wandkontaktübersicht: Bruttofläche, eindeutig zugeordnete, verbleibende und mehrdeutige Teilflächen getrennt in m², tatsächliche Lage/Höhe und genaue Gegenräume. Nicht zugeordnet bedeutet nicht automatisch Außenluft; keine automatische Modelländerung.
8. Gegenüberliegende, eindeutig geometrisch zugeordnete Fenster/Türen direkt in der Wand-Objektansicht auflisten; Objektname, Raum, Breite, Lage; Auswahl öffnet exakt das Originalobjekt ohne kopierte Bauteile. Die Wandkontakt- und Objektanzeige in einem deutsch benannten lesenden View-Modul gekapselt.
9. Inkompatible Messwerte/Einheiten führen bei erreichbarer HA-Entität zur gelben Datenwarnung statt fälschlichem Offline-Hinweis. Getrennte Wiederherstellung, tatsächliche HA-Unverfügbarkeit rot; die optionalen Gründe über Live- und Archivdaten ohne Änderung des bisherigen Statusvertrags erhalten.
10. Flügelkontakte und Renderstil: dieselbe optionale/erwartete Behandlung in Grundriss und Schnitt, keine rote Meldung während des Profilaufbaus; zugeordneter ungültiger Messwert gelb, Offline rot, fehlende erwartete Zuordnung rot. WebGL berücksichtigt explizite Warnart und verwendet zugehörigen Konturfarbton.

Alle Punkte gezielt geprüft; Developer-Vorabversion nur nach vollständigem lokalem Gate und GitHub-CI. Keine automatische HA-Installation, keine Modellformatmigration, keine Beta- oder Stable-Freigabe.

## 1.1.59 - Developer / Tageslauf, Temperaturfarben und Layout, 30.12.2026

1. Tageslauf mit räumlichem Farbverlauf, dezenter Bodenrasterung und wetter-/tageszeitabhängiger Grundfarbe ohne zusätzliche Bilddateien. Im isolierten Layout-Innenschnitt sind Balkone ausgeblendet; Grundriss und Hausansicht bleiben vollständig.
2. Raumschilder zeigen echte Raumtemperaturen; nicht vorgesehene Sensoren erzeugen keinen Hinweis. Tatsächliche Ausfälle bleiben kenntlich, andere Datenansichten erhalten ihre Messwerte.
3. Vier Temperaturfarbpaletten (Blau-Rot, Blau-Gelb-Rot, Blau-Mint-Koralle, Violett-Sand-Orange) als kontinuierliche Verläufe oder individuelle Temperaturbereiche, explizite Grenzen und lokale Speicherung.
4. Individuelle Farbeingabe mit direkter Farbstreifen-Vorschau; nach 180 ms Ruhe wird die 3D-Ansicht aktualisiert. 60 schnelle Eingabeereignisse ohne synchronen Szenenneuaufbau.
5. Kompakter 72-Pixel-Nordkompass mit kontrastreichen Winkelmarken und unbekanntem Status; Antippen als Entwurf, numerische Alternative, ausdrückliches Speichern und unveränderte Geometrie.
6. Bessere Kontraste bei 2D-/3D-Raumschildern und Hausinfo; falsch codierte Umlaute in der Raumprüfung repariert. Build prüft UTF-8 und bekannte Fehlkodierungen, Browser testet die deutschen Schaltflächentexte.
7. Im Wetterbereich der HA-Zuordnung Zugang zur bestehenden Außentemperaturquelle im Layout; ungespeicherte Profilentwürfe bleiben vor Navigation geschützt. Norm-, Simulations- und Live-Werte bleiben getrennt.
8. Eine ausdrücklich gewählte HA-Wetterentität liefert ihre Außentemperatur anhand von temperature und temperature_unit; Celsius/Fahrenheit, unbekannte/offline Werte, echte Recorder-Attribute. Klassische Temperatursensoren bleiben unterstützt.
9. Heizlast-, Wärmebilanz- und Live-Klimakennzahlen sowie Live-Temperaturdetails ausschließlich im Thermo-Arbeitsbereich; geometrische Kennzahlen bleiben sichtbar.
10. Linke Leiste entlastet: globale Gebäude-/Thermo-Einstellungen im mittleren aufklappbaren Thermo-Bereich; Standard-Innenwandstärke unter globalen Grundriss-Vorgaben, kein horizontaler Überlauf und keine Veränderung bereits gespeicherter Wandmaße.

Keine automatische HA-Installation, keine Modellformatmigration, keine Gerätesteuerung. Developer-Vorabversion; gemeinsame lokale und GitHub-Prüfung vor Veröffentlichung.

## 1.1.58 - Developer / Sichere Geometrie, Wärmeströme und universelle Anzeigen, 30.12.2026

1. Oventrop AQ 10–170 l/h mit Herstellerdatenblatt, exakten Skalenmarken und Mindestdifferenzdruck; konservative Auslegung bis 60 kPa zur Geräuschbegrenzung. Lokaler tatsächlicher Druck erforderlich; keine Steuerung.
2. HA-Zeitpläne und Automationen ausdrücklich einem Raum zuordnen und lesend anzeigen: gemeldeter nächster Wechsel, letzter Auslöser, aktivierter Zustand und laufende/wartende Durchläufe. Keine aus heutigen Einstellungen erfundene Wochenhistorie und keine Ausführung.
3. Kurze aufgezeichnete Licht-, Rollladen-, Lüftungs- und Klimagerätezustandswechsel zwischen Abtastungen exakt wiedergeben. Farb-/Positionswechsel, Ausfall und Recovery; Temperatur-, Energie- und sonstige numerische Messpunkte behalten ihren tatsächlichen Aufnahmezeitpunkt.
4. Balkon, Terrasse und weitere Außenfläche als freie Kontur zeichnen und exakt bearbeiten, Höhenlage und Plattendicke optional; gemeinsame Layout-/Studio-Validierung, 2D/3D, Undo und Geometrieschutz. Keine Änderung der Heizfläche oder Modelllast; Format 5 nur mit ausdrücklicher Migration.
5. Rechtwinklige Polygonräume mit rechteckiger Schachtaussparung am Rand: exakte Restkontur, erhaltene Wandabschnitte und Öffnungen. Innenloch, Trennung, Diagonalen, bereits gesperrte/verbundene Wände und thermische Teilflächen bei Konflikt atomar ablehnen.
6. Wärmestrompfeile im Layout, Studio und kompakter HA-Karte anklickbar: exakter Raum und Teilfläche, signed Verlust/Zufluss, Fläche, U-Wert, Raum-/Gegentemperatur und Modellquelle. Keine falsche gemessene Leistung; WebGL-Picking nur bei ausdrücklicher Auswahl.
7. Wasserseitige Heizenergie aus gemessener Spreizung und Durchfluss getrennt von passiver Modellschätzung, je Heizkörper und Raum mit belegter Abdeckung. Keine Mischung der Quellen, doppelte Durchflussquelle, Extrapolation oder Erfindung historischer Modellrevisionen; Raumsumme nur bei vollständig gemeinsam belegtem Zeitraum.
8. Freie numerische Messrollen unmittelbar im HA-Raum-/Objekt-Inspector und in der Geräteübersicht zuordnen, bearbeiten, entfernen. Vorschläge aus tatsächlicher Geräteklasse, Einheit und numerischem Zustand; Druck-Einheitenfamilie kanonisch in kPa verfügbar, freie Anzeige in belegter Originaleinheit. Explizites privates Speichern, keine zusätzliche Wärme-/Energiebilanz oder Kontaktzählung.
9. Tatsächlich gerichtete PV-, Netz- und Speicherflussanimation mit statischem Richtungshinweis bei reduzierter Bewegung; ungültig, unbekannt und null erzeugen keine Bewegung oder falsche Erzeugung.
10. Bestehende Geräte-/Marker-Messprojektion und Heizkörper-Fachlogik in eigenständige deutsch benannte gemeinsame Model-Module ausgelagert. HA-Adapter, Archiv und View getrennt; kompatible Imports, Auslieferungslisten, Tests und exakter Architekturvergleich.

Alle zehn Punkte einzeln geprüft; Veröffentlichung erst nach gemeinsamer vollständiger lokaler Prüfung und GitHub-CI. Keine automatische HA-Installation, keine Beta- oder Stable-Freigabe.

## 1.1.57 - Developer / Sichere Ansichten, Profilübernahme und Langzeitstatistik, 30.12.2026

1. Fester Blendrahmen bleibt bei geöffneten Fenstern und Balkontüren in 2D/3D sichtbar und unbewegt. Beweglicher Flügelrahmen und Glas getrennt; Sammelkontakt mit nicht eindeutiger Flügelzuordnung kennzeichnet den Flügel als unbekannt. Geometrie und Wärmebilanz unverändert.
2. Tatsächlich gemeldete HA-Lichtfarbe (RGB), Kelvin-Wert und Helligkeit auch im Recorder-Verlauf. Farbpunkt am platzierten Leuchtenobjekt in WebGL und SVG; bei ausgeschaltetem Licht oder fehlenden Attributen keine erfundene Farbe.
3. Lüfterbetrieb, Richtung und Lufttemperatur unabhängig voneinander anzeigen. Gemeldete Temperaturfarbe in allen Themen; unbekannte Richtung kein Pfeil, unbekannte Temperatur neutraler Pfeil bei bekannter Richtung, bekannter Betrieb bleibt sichtbar. Reduzierte Bewegung und von der Kamerapassung unabhängiger Overlay-Layer.
4. Klickbare Archivmarken in eigener Spur, eindeutige Auswahl gleichzeitiger Ereignisse und Sprung zum entsprechenden Raum, Bauteil, Flügel oder Geräteobjekt. Kontaktwechsel exakt am Recorder-Zeitpunkt, übrige Messwerte bleiben zeitlich ausgewiesene Stichprobe; keine Zuordnungsänderung oder Gerätesteuerung.
5. Private Profil-Datei mit Quellraum-/Bauteil-/Flügelbezeichnungen ohne Modellgeometrie oder Messverlauf. Expliziter Zielvergleich und Konfliktvorschau, keine automatische Zuordnung oder Speicherung; Zielbestand anderer Räume bleibt geschützt, nicht übertragbare Positionen/Zuordnungen werden angezeigt. Alte v1-Dateien lesbar, Basis-Sensoren im Planmodell nicht geändert.
6. Expliziter lesender HA-Langzeitstatistikabruf für zugeordnete Energiezähler, rollierende letzte vollständige 24 Stunden, 7 Tage und 30 Tage. Quellen, gültige Stunden und Teilabdeckung sichtbar. Keine Schätzung von Lücken, keine Doppelzählung, keine Recorder-Schreibbefehle.
7. Release-Gate Laufzeit: identische 104 Prüfungen, vier isolierte Nicht-WebGL-Browser begrenzt zu zweit, GPU-/Performance-/Update-Tests weiterhin separat. Vergleich 183,873 s → 174,944 s (4,86 % schneller), reale 10-Sekunden-Inaktivitätsprüfung unverändert, Laufzeiten transparent erfasst.
8. Raumfreigabe nach tatsächlicher opaker Restfläche: vollständig verglaste Wand und vollständig belegte Materialflächen ohne künstlichen Grund-U-Wert möglich; reale positive Restflächen weiterhin bei fehlendem U gesperrt. JS-/Python-Gleichheit, Sperren, Vorzeichen und klare Abgrenzung von offenen Norm-/Fachvalidierungen dokumentiert.
9. Desktop-Detailleiste und Zeitleiste überdecken einander nicht; auf schmalen Geräten jeweils eine Leiste, zuvor geöffnete Zeitleiste nach Detail-Schließen wiederhergestellt, mit eigener Bedienung und unabhängiger Inspector-Bildlaufleiste. Reale mobile Viewports, Ladefolge und native Karte geprüft.
10. Bestehende Zeitleisten-/Archiv- und Recorder-Pfade in getrennte deutsch benannte Model-, View- und Service-Module verschoben, gemeinsame Messwerte und Energierollen zentralisiert, kompatible öffentliche Adapter beibehalten. Build-, Auslieferungs- und Schicht-/Zyklusprüfung erweitert; visueller Architekturvergleich zum exakt geprüften Vorgänger.

Alle zehn Punkte einzeln geprüft; Veröffentlichung erst nach gemeinsamer vollständiger lokaler Prüfung und GitHub-CI. Keine automatische HA-Installation, keine Beta- oder Stable-Freigabe.

## 1.1.56 - Developer / Universelle Messrollen, Tageslicht und präzise Planung, 30.12.2026

1. Einheitliche Statusanzeigen: gelb dauerhaft Importprüfung, gelb blinkend tatsächliche Gerätewarnung, rot dauerhaft erwarteter fehlender Sensor, rot blinkend zugeordnetes Offline-Gerät. Optionale Rollen neutral, tatsächliche HA-Registry-Zuordnung statt Namensheuristik, identische Studio-/native Logik.
2. Frei benennbare zusätzliche numerische Messrollen für Gebäude, Raum oder Bauteil. Private Zuordnung von Zuständen oder ausdrücklichen Attributen, Einheitenprüfung, Recorder-Verlauf und Raum-/Hausübersicht; keine doppelte Kontakt- oder Energiesumme.
3. Separater privater Profilimport und -export mit Projektbindung, Konfliktvorschau und standardmäßig ungewählten Gruppen. Kein Grundriss oder Messverlauf im Export; Basis-Sensoren im Planmodell bleiben separat. Keine Änderung ohne ausdrückliche Auswahl und Speicherung.
4. Anpassbare Temperaturfarbskala mit zwei Temperaturgrenzen und drei Farben für WebGL und SVG, synchroner Legende, Vorschau, Abbrechen, Standardwiederherstellung und gespeicherter Browserpräferenz. Fehlende Messwerte bleiben unbekannt.
5. Expliziter Nordpfeil im Layout: Winkel im Uhrzeigersinn ab Plan-oben, persistiert, fehlende Ausrichtung bleibt unbekannt. Keine Drehung der lichten Raummaße oder Änderung der Wärmeberechnung.
6. Tageslauf-Ansicht: explizite HA-Wetter- und Sonnenentitäten, tatsächliche Höhe/Azimut und Bewölkung, dynamische Sonnenrichtung, Nacht ohne direkten Sonnenschatten, 500-ms-Lichtübergänge und historischer Recorder-Zeitpunkt. Kein erfundener Standort oder Wetterwert; fehlende Orientierung führt zu diffusem Licht.
7. 36 exakt dokumentierte Badheizkörper-Größen aus Purmo Flores/Flores M und Santorini M (Herstellerkatalog 2025). Gesamtnennleistung, Exponent und Bautiefe nur für exakte Maße, Millimetereingabe im Layout, manuelle Alternative und rückwärtskompatible Zusatzherkunft.
8. Globale Wandmaterialvorgaben pro Wandart, individuell berechneter U-Wert aus vorhandener Dicke, explizite Herkunft gemessen/abgeleitet/geschätzt. Vorschau, Schutz individueller Werte, Teilflächen und Wärmedatensperren,Synchronisierung der Gegenwand; reine Materialänderung ändert keine Maße.
9. Maßkettenvorschau vor numerischer Wandkorrektur sowie Ziehen mit Folgen für andere Räume: betroffene Räume, Wände, Kontaktflächen und Bauteile, bestätigte Bereiche und Konflikte zuerst. Verwerfen erhält das Projekt, veraltete Revisionen werden nicht übernommen.
10. Tatsächlicher Architekturumbau: vorhandenen Wandbewegungs-Anwendungspfad aus UI und gemeinsame Messwert-/Status-/Legendenlogik aus Studio-Renderer extrahiert, deutsch benannte Fach-/View-Module, explizite Verträge und gezielte Tests; reproduzierbare Architektur-Build-Abhängigkeiten, Entwicklerleitfaden und öffentliche HA-Repo-Adresse aktualisiert.

Alle zehn Punkte einzeln geprüft; Veröffentlichung erst nach vollständiger gemeinsamer lokaler Prüfung und GitHub-CI. Keine automatische HA-Installation, keine Beta- oder Stable-Freigabe.

## 1.1.55 - Developer / Sichere Geometrie, Messquellen und Präsentation, 30.12.2026

1. Sensorstatus: Studio und kompakte HA-Karte verwenden dieselbe Erwartungslogik, warten auf das passende gespeicherte Profil und vermeiden kurzzeitige falsche Meldungen beim Laden. Zugeordnete echte Offline-Geräte bleiben erkennbar.
2. Messwerte: gemeinsame Prüfung von Temperatur-, Leistungs-, Energie-, Feuchte-, Luftqualitäts- und Heizkörper-Messquellen und Einheiten in Live- und Verlaufsdaten; keine erfundenen Ersatzwerte.
3. Messwert-Attribute: ausdrücklich gewählte numerische HA-Attribute mit Einheit und Vorschau im privaten Zuordnungsprofil speichern; Wechsel zurück zur Standardquelle und fehlende Werte korrekt behandeln.
4. Kontakte und Verlauf: normal/invertiert je gespeicherter Kontaktzuordnung, unabhängig je Flügel oder Geräte-Marker. Kurze Öffnungs-, Schließ- und Offline-Ereignisse exakt zum Recorder-Zeitpunkt; die Messzeit der übrigen Werte bleibt unverändert. Ereignisauswahl und Hausgrafik mit automatisch geladenem Recorder-Verlauf.
5. Sensorstandard: sichtbarer Bestätigungsdialog für optionale Sensoren im sandboxed HA-Panel, Abbruch oder veralteter Entwurf hinterlässt keine Änderung.
6. Wärmebilanz: Restwand, Fenster und Türen mit ihren eigenen Flächen und U-Werten, keine irreführenden 0-W-Beschriftungen; vorzeichenrichtige Netto-Wärmebilanz getrennt vom nichtnegativen Heizbedarf. Raumbezogene Freigaben bleiben geschützt.
7. Weniger unnötige Schreibvorgänge: unveränderte Modell- und Profilspeicherungen ohne Revisionserhöhung/Store-Writes, keine unveränderten Sensorpublikationen, echte Änderungen und Wiederverfügbarkeit bleiben erhalten. Isoliert 52 Modell-/Metadaten- und 50 Profil-No-ops mit null Store-Writes sowie 100 andere-Raum-Updates mit null erneuten Sensorwrites geprüft. Keine Historie gelöscht; tatsächliche Datenträgerlast hängt auch von anderen HA-Integrationen ab.
8. Geschoss darunter: geschlossene, undurchsichtige schematische Außenfassade mit abgeleiteter Kontur, Fensterprofilen und Balkonen; keine Nachbarraumansicht, Sensorzuordnung oder thermische Berechnung. WebGL und SVG.
9. Präsentation: Wechsel nach 10 Sekunden ohne Eingabe, aktuelle Ansicht bei Eingabe halten und erneut starten. Weiche 500-ms-Raumfarbübergänge ohne erneuten Aufbau unveränderter Modellgeometrie; reduzierte Bewegung schaltet unmittelbar. Kamera hält den Maßstab, Mausrad reagiert auch über Raumschildern.
10. Layout Builder: vier kontextabhängige Arbeitsansichten Grundriss, Objekte, Thermo, Prüfung & Freigabe mit direkten Prüfsprüngen. Tatsächliche Wandzuordnung und Flucht, Gesamtmaß zusammenhängender Teilwände, sichere automatische Zusammenführung und Verschiebung von Polygonwänden. Unterschiedliche thermische Teilabschnitte, Maße, Bauteile und Raumsperren bleiben geschützt; kein automatischer Umbau beim Laden.

Die Berechnung und die untere Wohnung bleiben ausdrücklich Modell-/Gebäudeschematik. Kein neuer Projektformat-Zwang, keine konkrete HA-Geräteaktion oder automatische Core-Neustarts. Freigabe nur nach vollständigem Qualitätsgate.


## 1.1.54 - Developer / Fluessiger Schnittwandwechsel, 29.12.2026

- Studio blendet sichtbare Voll- und Schnittwandvarianten waehrend der Kamerabewegung weich ein und aus. Kein Geometrie-Neuaufbau auf der GPU waehrend oder nach der Drehung; vorhandene Oeffnungen, gemeinsame Waende, Rahmen, Heizkoerper und Auswahl bleiben erhalten. Bei sehr grossen Modellen bleibt der bisherige sichere Wechsel nach Drehende erhalten.
- SVG-Ersatzansicht senkt und hebt Schnittwaende kontinuierlich; reduzierte Bewegung im WebGL-Renderer ohne Ueberblendung. Neutraler echter RTX-4070-Browsertest: P95 16,8 ms bei Drehung mit null neu erstellten/freigegebenen Puffern; private Wohnungsperformance separat pruefen.

## 1.1.53 - Developer / Dauerhafte 3D-Ansicht und Tageslicht, 29.12.2026

- Neon, Abend und Tageslicht bleiben nach F5 und dem Wechsel zwischen Layout Builder und Studio erhalten. Nur lokale Browserpraeferenz, keine HA-Schreibvorgaenge.
- Tageslicht: helle Wandoberflaechen, prozedurale Eichenholzoptik, weiche Schatten, sichtbare Heizkoerper und Fenster. Schematische Material- und Lichtdarstellung, keine behauptete reale Sonnenposition. Live-Status und Overlays bleiben erhalten.

- Optionaler Gebaeudekontext: in Hausuebersicht eine neutrale Wohnung darunter als ungemessener Baukoerper, ohne Raumunterteilung, Sensoren oder Waermeberechnung. Ansicht lokal speichern, in Raumdetails ausblenden.

- Ausgewaehlter Boden pulsiert langsam, mit statischer Hervorhebung bei reduzierter Bewegung. Optionaler Praesentationsmodus wechselt nur in der Hausuebersicht zwischen verfuegbaren Datenansichten; Interaktion beendet den Wechsel.

## 1.1.52 - Developer / Sensoren standardmäßig optional, 29.12.2026

- Neue HA-Zuordnungsprofile: Ungebundene Sensorfunktionen sind standardmäßig nicht vorgesehen, erzeugen keine roten Fehlwarnungen und können trotzdem bei der Gerätezuordnung vorgeschlagen werden. Eine Funktion einzeln oder raumweit ausdrücklich vorsehen; nach Entfernen einer gewöhnlichen Zuordnung wieder optional. Bestehende zugeordnete, nicht erreichbare Sensoren werden weiterhin als Fehler angezeigt.
- Bestehendes Profil behält seinen bisherigen Sensorstandard, bis der Nutzer oben in Studio die Umstellung ausdrücklich bestätigt. Abbruch verändert nichts. Nur private Sensoreinstellungen ändern sich, keine Modellgeometrie und keine Gerätebefehle. Gespeicherte explizite Erwartungen werden exakt je Sensorfunktion validiert.

## 1.1.51 - Developer / Heizkörper und universelle Sensorzuordnung, 29.12.2026

- Heizkörper im 2D-Grundriss mit dunkler Kontur, solidem Körper und eigenem Zeichenlayer vor angrenzenden Wänden. Unbestätigte Bauteile bleiben erkennbar. Montageposition und Richtung des Thermostatkopfs eindeutig: beispielsweise unten links und horizontal in den Raum (Frontalansicht Kreis, in Draufsicht in den Raum gerichtet).
- Heizkörpertyp auswählen: bekannte Purmo-Compact-Bautiefen 60/70/102/152 mm exakt automatisch übernehmen, Wandabstand behalten, Kollisionen und Raumsperren prüfen. Typ 21 und Badheizkörper ohne konkrete Referenz bleiben manuell; QN und n erst ausdrücklich übernehmen, bei Typwechsel Bestätigung erneuern.
- Zugeordnete Entität direkt in HA-Geräteübersicht bearbeiten oder einzelne Zuordnung entfernen, ohne Gerät zu löschen. Herstellerunabhängiges Rollenregister für kompatible Entitäten, gemeinsame Klima-Ist/Soll-Attribute mit expliziter Zuordnung, zusätzliche generische numerische Raum-Sensoren mit Einheit und Verlauf. Vollständig frei konfigurierbare Attribute, invertierbare Kontakte und weitere Adapter bleiben nächste Ausbaustufe.

## 1.1.50 - Developer / Wandvorgaben, Raumkontext und Studio-Navigation, 29.12.2026

- Gebäudedaten in der Hausansicht: Außenmesswert, gemessener Raumtemperatur-Mittelwert mit Abdeckung, Anzahl Räume, gesamte Auslegung, momentaner Modellbedarf und Hausverbrauch. Ein Klick zeigt ausschließlich Raumwerte, Doppelklick öffnet die passenden Raumdetails. Rückkehr zur Hausansicht stellt die Gebäudekennzahlen wieder her. Fehlende Messwerte und unvollständige Heizlast bleiben unbekannt.
- Globale Wandvorgaben pro Wandtyp mit Vorschau; individuelle Werte und gesperrte bzw. nicht eindeutige Wände bleiben geschützt. Gemeinsame Türen beidseitig sichtbar, ausdrückliche Eigentümerkorrektur möglich. Symmetrische Öffnungen über die gesamte Raumkante und feste lichte Abstände bei unveränderten Heizkörpern.
- Keine vorübergehenden fehlenden Sensorwarnungen während des Profil-Ladens; Einpassen berücksichtigt Raum und sichtbaren Bereich. Browserprüfung wartet nach ausdrücklich verworfenem Entwurf auf den tatsächlich neu geladenen, bedienbaren Editor.

## 1.1.49 - Developer / Raumweise Objektzuordnung, 29.12.2026

- Eindeutige Objektnamen und Zuordnungsstatus, konkrete Konfliktzuordnung bei mehrfach verwendeten Kontakten, Diagnoseentitäten ausgeschlossen. Nicht vorgesehene Rollen werden ausdrücklich bestätigt; bestehende Zuordnungen bleiben erhalten.

## 1.1.48 - Developer / Raumweise Wärmefreigabe und Sperren, 29.12.2026

- Zwei unabhängige Bestätigungsstufen für jeden beheizten Raum: Geometrie und Wärmedaten. Erst die bewusst bestätigte Formatmigration auf 10 aktiviert die raumweise Arbeitsweise. Prüfpunkte verlinken betroffene Wände, Öffnungen und Heizkörper. Gemeinsame Wandwerte müssen auf beiden Seiten stimmen; gesperrte Werte und relevante Auslegungs-Referenzen dürfen nicht unbemerkt verändert werden.
- Heizlast ist physikalisch von Heizkörperleistung unabhängig. Vorläufige Modelllast nur bei vollständig berechenbarer Wärmebilanz; endgültige Freigabe mit bestätigtem QN bei 75/65/20 °C und Exponent n aller vorgesehenen Heizkörper bzw. ausdrücklich keinem Heizkörper. Keine erfundenen U-Werte oder Messwerte. Fehlende Live-Temperaturen bleiben unbekannt. Gemeinsame Grenzfläche wird gerichteten Wärmepfeilen einmal zugeordnet; nicht freigegebene Räume bleiben offen, Gesamtbericht erst bei vollständiger Freigabe.
- HA-Entsperrung muss separat revisionsgeprüft gespeichert und bestätigt werden, bevor die Werte wieder bearbeitet werden können. HA-Zuordnungen und Istwerte bleiben unabhängig. Alte Projekte werden ohne Zustimmung weder migriert noch umgeschrieben. Lokale Modell- und Browserprüfungen, synthetischer HA-WS-Speichertest und isolierter HA-Panel-Browser mit verzögerter Bestätigung.
- Modellrechnung, keine zertifizierte DIN-Normheizlast; separate Gebäude-Wärmebrücken, bilanzierte komplexe Referenzbereiche und weitere thermische Fachvalidierung bleiben Roadmap. Kein Gerätebefehl oder automatischer HA-Neustart.

## 1.1.47 - Developer / Direkte Objektzuordnung, 29.12.2026

- Studio: Ein Klick auf Raumklima, Fenster, Tuer, Heizkoerper oder anderes Modellobjekt in der Raum- oder Geraeteuebersicht oeffnet rechts exakt dessen Sensorzuordnung. Eindeutiger Titel, Bereichs-/Label-Gerate eingeklappt, direkte Rollen- und Entitaetsauswahl. Andere Objekte werden nicht still umbenannt oder zugeordnet.
- Im zentralen HA-Zuordnungsdialog gibt es weiterhin eine Gesamtsicht aller raumbezogenen Objekte mit Zuordnungsanzahl; direkter Objektklick fuehrt in denselben Inspector. Ungespeicherte Dialogaenderungen muessen zuerst bewusst gespeichert oder verworfen werden.
- Tatsaechlicher Browser-Nutzertest: Fenster direkt zum vorhandenen Fluegelkontakt, Heizkoerper direkt zur vorhandenen Temperaturquelle, explizit andere Entitaet speichern und wiederherstellen, aus zentraler Liste direkt zum Fenster; unveraenderte Modellrevision. Bestehende HA- und Studio-Browserregression geprueft.
- Private Roadmap zusammengefuehrt, Raum-/Wandvalidierung und raumweise Waermefreigabe/Waermepfeile priorisiert. Modbus/Heizungssteuerung, visuelle Release-Architektur und KI-Raumdesigner bleiben Stable-Meilensteine, nicht bereits implementiert.

## 1.1.46 - Developer / Gruppe 6: Raumweise HA-Geraetezuordnung, 29.12.2026

- Studio-Raumdetails: HA-Bereich und ausgewaehlte Labels ausdruecklich im privaten Projektprofil speichern. Geraete und Entitaeten aus beiden Quellen zusammenfuehren, Entitaetsbereich hat Vorrang, bestehende Zuordnungen bleiben sichtbar. Fehlende Register werden nicht geraten.
- Auswahl kompatibler Zielobjekte und Sensorfunktionen, anschliessend bewusst zuordnen und speichern. Objektname bleibt unabhaengig vom Entitaetsnamen. Vorauswahl bleibt bei Registeraktualisierung erhalten; Verfuegbarkeit/Offline werden wahrheitsgetreu angezeigt.
- Pro Sensorfunktion ausdruecklich Nicht vorgesehen waehlen oder wieder vorsehen; bereits zugeordnete, aber ausgefallene Sensoren bleiben als Stoerung sichtbar. Fensterfluegel, Raum, Heizkoerper und weitere unterstuetzte Objekte bleiben einzeln zuordenbar.
- Details-Overlay: Karten behalten ihre natuerliche Hoehe und die Seitenleiste scrollt intern. Browserpruefung mit realer Maus/Tastatur, Bereichswechsel, Wiedereroeffnen, Label-only Geraet, Registerrefresh, Rollenbindung, manuellem Bereich und Nicht-vorgesehen-Status. Kein Projektformatwechsel, keine automatische Zuweisung und keine Geraetesteuerung.
- Stable-Roadmap ergaenzt: reproduzierbare visuelle Architektur und Abhaengigkeitsdifferenz je Beta/Stable-Release sowie KI-Raumdesigner mit Kollisionstest und Zustimmung vor Uebernahme. Beides bleibt als Implementierungsmeilenstein offen.

## 1.1.45 - Developer / Fluessige Studio-Kamerabewegung, 29.12.2026

- Studio-WebGL: Schnittgeometrie bleibt beim aktiven Drehen und Verschieben erhalten; die endgueltige Schnittansicht wird nach 100 ms Ruhe einmal aktualisiert. Keine Absenkung der Bildqualitaet oder Aenderung von Modell- und Sensordaten.
- Browser-Performance-Test mit neutralem Fuenf-Raum-Modell, RTX 4070, 1796 x 658 Canvas und 2,4 Sekunden schneller Rotation: 125 auf 145 Bilder, p95 33,5 auf 16,9 ms; 15.920 neu angelegte GPU-Puffer auf null waehrend der Bewegung. Nach Loslassen einmal 702 Puffer, danach null im Leerlauf. Software-Rendering und bestehende 3D-Browserregression ebenfalls geprueft. Werte sind Messungen dieser Konfiguration, keine allgemeine FPS-Garantie.
- Separater Fix fuer Gruppe 6 (HA-Bereichszuordnung und Objektverwaltung) befindet sich noch in Pruefung.

## 1.1.44 - Developer / Bildschirmfläche, Kamera und Fensterrahmen, 29.12.2026

- Studio: 3D-Ansicht und Bedienleisten nutzen die tatsächliche iframe-Höhe, Hauptansicht ohne vertikales Seitenscrollen; Details und Listen innerhalb begrenzter Bereiche, auch mobil. Fünf tatsächliche HA-Browsergrößen geprüft.
- Links-/Rechtsrotation in WebGL, SVG und Layout Builder vereinheitlicht. Kamera-Ereignisse gebündelt, Beschriftungsmaße und unveränderte Schattenkarte wiederverwendet; 40 Bewegungsereignisse im Browser ohne synchrone Neuzeichnung.
- Legacy-Einzelflügel: stationärer Blendrahmen bleibt bei geöffnetem Fenster/Balkontür stehen, beweglicher Flügel unabhängig. Keine Änderung der thermischen Flächen.
- Roadmap: HA-Bereichs-/Labelübersicht und weitere Stabilitätspunkte; Gruppenzuordnung bleibt nächste Priorität.

## 1.1.43 - Developer / Raumbeschriftungen und Stable-Architekturstandard, 29.12.2026

- Einheitlicher Beschriftungspunkt in Layout Builder, Studio und nativen HA-Karten. Schmale, versetzte Flure erhalten eine kompakte, bei Bedarf gedrehte Beschriftung innerhalb der lichten Kontur. Keine Geometrieaenderung.
- Studio: Raumnamen vor Import- und Sensorwarnungen, voller Name, Messwert separat; fehlende Raumtemperatur bleibt als roter Statuspunkt mit Hinweis erkennbar. SVG-Fallback erzeugt keine doppelte Beschriftung.
- Tastatur-, Klick-, Mobil- und Rendererwechsel-Tests; enger neutraler Flur mit realen SVG-Textgrenzen und 25 gleichzeitig erzeugten Warnmarkierungen.
- Neuer Stable-Meilenstein S: verbindlicher Architekturstandard (Model/View/shared, Services, deutsche Dateinamen und aussagekraeftige Variablen). Implementierung der Zielstruktur steht separat aus. Kein Formatwechsel oder HA-Geraetesteuerung.

## 1.1.42 - Developer / HA-Autosave, kompakteres Studio und Tueren, 29.12.2026

- Layout Builder: Gueltige Aenderungen in Home Assistant nach 1,5 s Pause revisionsgeprueft automatisch speichern, optional abschaltbar. Bei laufender Speicherung werden neuere Edits danach gesichert. Wechsel zu Studio wartet auf die Bestaetigung; importierte und wiederhergestellte Entwuerfe erfordern bewusstes Speichern. Bei Fehler oder Konflikt keine unkontrollierten Wiederholungen, lokaler Entwurf bleibt erhalten.
- Studio: kompakte Kopfzeile, Messwertleiste und Projekt-/Ansichtsmenues; wichtige Live-Aktionen bleiben erreichbar. Desktop- und Mobilansicht, Tastaturbedienung und Zeichenflaeche geprueft.
- Tueren: Bei Schnittansicht bleibt das Blatt im gegenueberliegenden sichtbaren gemeinsamen Wandabschnitt erhalten, auch bei mehreren Teilsegmenten. Schematische Zarge auch bei Altprojekten. Unbekannter Kontakt bleibt als solcher markiert, nicht als geschlossen behauptet; keine frei schwebende Warnung an ausgeblendeter Tuer.
- Studio: Beim Wechsel zwischen WebGL und SVG-Ersatzansicht werden alte unsichtbare Importmarkierungen entfernt. Beide aktiven Ansichten werden aus dem aktuellen Modell neu aufgebaut.
- Kein neues Projektformat, keine automatische Migration oder Geraetesteuerung. Bestehende thermische Eingaben werden durch die Darstellung nicht geaendert.

## 1.1.41 - Developer / Thermostatmontage am Heizkörper, 29.12.2026

- Im Heizkörpermenü des Layout Builders optional Seite links/rechts (von innen), Montagehöhe oben/unten und Ausrichtung senkrecht, in den Raum oder entlang der Wand auswählen. Standarddarstellung wiederherstellbar.
- Gemeinsame, an die tatsächliche Wandrichtung gekoppelte schematische Geometrie in Builder und Studio; Grundrissvorschau, Live-Status und Anklickbarkeit. Ohne individuelle Montage bleibt der frühere Studio-Standard erhalten. Kein gemessener Kollisionskörper.
- Alle zwölf Kombinationen an geraden und schrägen Wänden, gleiche Geometrie für beide Ansichten, bestehende Live-Statusanzeige, unveränderte Heizleistung, Backend-Validierung und echter GUI-Speicher-/Ansichtswechsel geprüft.
- Kein neues Projektformat, keine automatische Änderung vorhandener Modelle oder HA-Zuordnungen.

## 1.1.40 - Developer / Fensterbedienung und Standard-Nutzertest, 29.12.2026

- Fassaden mit eigenständigen Flügeln haben keine widersprüchliche globale Flügelbauart-Auswahl mehr. Der tatsächlich übernommene Feldtyp und die Öffnungsart stehen am Feld; noch nicht übernommene, abgelehnte und übernommene Eingaben erhalten eine direkte Rückmeldung. In HA bleibt die dauerhafte Speicherung ein gesonderter Schritt.
- Dreh-/Kipp-Symbole bleiben klar erkennbar und blockieren die direkte Glasauswahl nicht. Keine Änderung der Geometrie, thermischen Parameter oder Live-Gerätesteuerung.
- Neuer realer Browser-Nutzertest: mehrteilige Fassade mit beweglichem rechten Feld, Klick im Bild, ungültige Eingabe, sichtbare Dreh-Kipp-Symbole, HA-Speichern und Ansichtswechsel. Zusätzlich Raum-Solltemperatur, Sensorzuordnung, Heizkörpername, Maße, Zentrierung und Beibehaltung der Grundriss-Sperre.
- Kein neues Projektformat.

## 1.1.39 - Developer / Live-Flügelkontakt und Frontend-Versionshinweis, 29.12.2026

- Live-Synchronisation einzelner Flügel: exakt zugeordnete binäre Kontakte derselben Momentaufnahme und desselben Raums werden bei fehlendem Flügelwert abgeglichen. Falsche, widersprüchliche oder nicht erreichbare Werte bleiben unbekannt; kein Rückgriff auf alte Werte oder Replay.
- HA-Panel: Hinweis unter der Ansicht bei Versionsunterschied. Unterscheidet installierte Version, von Core registrierte Version und sichtbare Frontend-Version. Keine automatische Aktualisierung, kein Neustart, kein Speichern oder Eingriff in Geräte. Die neue Integration muss einmal regulär geladen werden, bevor der Versionshinweis auf spätere Updates reagieren kann.
- Kein neues Projektformat.

## 1.1.38 - Developer / Migrationsfreigabe und bewegliche Flügelrahmen, 29.12.2026

- Top-Dialog vor einem erforderlichen Projektformatwechsel: aktuelle und neue Formatnummer, Grund, Hinweis auf ältere Leser, Migrieren / Abbrechen, optionaler voriger JSON-Export. Abbruch lässt vorheriges Modell und gespeicherten HA-Entwurf unverändert. Zustimmung legt den lokalen Arbeitsstand an; HA explizit speichern. Keine Migration beim bloßen Öffnen eines vorhandenen Formats.
- Um jeden einzelnen beweglichen Fassadenflügel werden vier schematische Rahmenprofile gerendert. Sie folgen derselben Dreh-/Kippbewegung wie das Glas, auch im reduzierten Bewegungsmodus und bei Offline-Anzeige. Feststehende Pfosten, Flächen, U-Werte und Kontakte bleiben unverändert.
- Reale Browser-Tests für den oberen Dialog, Abbruch, Zustimmung, PDF-/Raum-/Wandgruppenmigration und HA-Entwurf; geometrischer Vergleich von Flügel- und festen Flächen. Kein neues Projektformat.

## 1.1.37 - Developer / Öffnungssymbole, 29.12.2026

- In der Fensterfront zeigt die Spitze des schematischen Drehsymbols auf die Griffseite (gegenüber der Bandseite). Dreh- und Dreh-Kippflügel links/rechts geprüft; 3D-Drehachse, Kontakte, Flächen, U-Werte und Projektformat unverändert.

## 1.1.36 - Developer / Studio Live und Layout Builder, 29.12.2026

- Studio-Heizkörperinspektor zeigt die ausgewählten Live-Messwerte, Sensorzuordnungen und Momentanleistung ohne Maße, Katalognennwerte oder Planungsformular. Ein ausdrücklicher Button öffnet das exakte Bauteil im Layout Builder; Auswahl ist einmalig, an das unveränderte Projekt und den Editormodus gebunden. Keine automatische Änderung, keine Gerätewrites.
- Detailpanel bei Haus-/Raumansicht auf Desktop direkt in der Szenenfläche statt über der Toolbar und Importprüfzeile. Mobil bleibt es unter der Szene. Prüfaktionen umbrechen, bleiben mit offener Detailleiste erreichbar. Tatsächlicher Browser-Mausklick bei fehlgeschlagenem und erfolgreichem HA-Prüfspeichern auf Desktop/Mobil getestet.
- Projektformat bleibt unverändert. Technische Planungsdaten und HA-Zuordnungen werden nicht entfernt; ausschließlich Zuständigkeit der Ansichten ändert sich.

## 1.1.35 - Developer / Balkontür-Kontakt und Wandanschlüsse, 29.12.2026

- Korrigiert widersprüchliche Validierung: Dreh-Kipp-Balkontüren dürfen wie im Auswahlmenü vorgesehen gespeichert und mit ihrem eigenen Kontakt bzw. dem ausdrücklich übertragenen Gesamtkontakt verbunden werden. Festglas, Platten und Profile bleiben stehen. Ein binärer Kontakt zeigt offen/geschlossen, nicht Dreh-/Kippstellung; im offenen Zustand wird eine ausdrücklich schematische Drehstellung gezeigt. Reine Kippflügel als Balkontür bleiben mit verständlicher Fehlermeldung ausgeschlossen.
- Magnetisches Einrasten an Raumecken berücksichtigt zusätzliche rechtwinklige physische Wandkontakte samt vorhandener Wandstärke. Keine Veränderung der lichten Räume oder falsch verbundene Wände bei Konflikten.
- Projektformat bleibt 9; Dreh-Kipp-Balkontüren werden von 1.1.33/1.1.34 wegen der korrigierten Altvalidierung abgelehnt. Keine HA-Gerätesteuerung, keine automatische Änderung eines bestehenden Projekts.

## 1.1.34 - Developer / Raum-Objektverwaltung und Entwurfsschutz, 29.12.2026

- HA-Layouteditor schützt validierte, noch nicht in HA bestätigte Änderungen im selben Browser-Tab, benutzer- und revisionsgebunden. Bei erneutem Öffnen gleicher Revision wird der Entwurf wiederhergestellt; bei abweichender Revision darf er gesichert oder ausdrücklich verworfen, aber nicht blind über das neuere Modell geschrieben werden. Sichtbare Zustände für Entwurf, bestätigte Speicherung, Fehler und ausbleibende Antwort. Keine automatische Speicherung von Modelländerungen in HA.
- Geräteübersicht raumweise: vorhandene Modellbauteile und platzierte Geräte haben eine stabile Objekt-ID und unabhängigen Namen. Ein zugeordnetes Sensorgerät wird nicht zusätzlich als eigenes Objekt angezeigt. Direktes Öffnen der Objektzuordnung, sichtbare aktuelle Zuordnungen, Kontakt je Fensterflügel und unabhängige Namensänderung. Modellzuordnungen bleiben auch bei nicht verfügbarem Zusatzprofil möglich.
- Zeitleiste zunächst ausgeblendet und per Schaltfläche verfügbar; beim Schließen pausiert die Wiedergabe, ein Hinweis auf Verlauf bleibt sichtbar.
- Projektformat bleibt unverändert. Keine HA-Gerätesteuerung.

## 1.1.33 - Developer / Fenster- und Fassadeneditor, 28.12.2026

- Feldbezogene Maße, Material und einzelne Auswahl: direkte cm-Eingabe, wahlweise mitwandernde gemeinsame Profile; zusammenhängende T-Stöße können mehrere angrenzende Glas- oder Plattenfelder gemeinsam verschieben. Nicht zusammenhängende oder kollidierende Geometrie wird abgelehnt.
- Festglas, Fensterflügel und Balkontür pro Feld; Dreh links/rechts, Kipp und Dreh-Kipp, Richtung und eigener lesender HA-Kontakt. Vorhandener Gesamtkontakt wird nur ausdrücklich einem Feld zugeordnet. Beim Öffnen bewegt sich ausschließlich der zugeordnete Flügel, nicht die Fassade. Ein binärer Dreh-Kipp-Kontakt verrät die konkrete Dreh- oder Kippstellung nicht und bleibt daher eine Referenzdarstellung. Feste Platten und Profile bleiben stehen.
- Pfosten-/Sprossenbreiten werden aus den tatsächlichen Feldabständen ermittelt und angezeigt. Numerische Feldmaße verändern standardmäßig nur das ausgewählte Feld; Profilverschiebung bleibt optional. Neue Teilungen übernehmen vorhandene Profilbreiten, sonst vorläufig 6 cm. Manuelle Sondervorgabe optional.
- Fenster-Eigenschaften in aufklappbaren Gruppen; keine künstlichen Konturen der internen Rahmen-Zerlegung. Einzelne Glasfelder, Platten und echte Profile bleiben auswählbar.
- Projektformat 9 nur bei ausdrücklich konfiguriertem Einzelflügel; vor Umstellung wird eine JSON-Sicherung abgelegt. Vorlagen enthalten die Öffnungsart, aber keine Kontakt-Entitäten. U-Werte und Flächenbilanz bleiben durch die Flügelzuordnung unverändert. Kein HA-Schreibbefehl an Geräte.

## 1.1.32 - Developer / Tür-Einbauebene, 28.12.2026

- Türzarge unabhängig von Anschlag und Öffnungsrichtung auf Raumseite, Wandmitte oder gegenüberliegende Seite setzen; gemeinsame Wand mit tatsächlicher Dicke in 2D und 3D berücksichtigt. Lichte Maße und Wärmeberechnung bleiben unverändert.
- Neue Türen zeigen das schematische Türblatt sofort im 2D-Editor, ohne zuerst den Anschlag zu verändern.
- Projektformat 8 nur bei ausdrücklicher Einbauebene, frühere JSON-Sicherung und getrennte Vorlagen.

## 1.1.31 - Developer / Fassadenfelder und Dialoglayout, 28.12.2026

- **Fensterfassaden:** Einzelne Glasfelder ausdrücklich in opake Platten umwandeln, mit unabhängig angegebenem Up und Rand-Ψp. Flächen Ag/Ap/Af und Wärmeverluste separat berechnet (JS und HA Python); Platten sind im SVG und WebGL undurchsichtig. Die Öffnungsgeometrie bleibt erhalten; ein gemeinsamer Kontakt bewegt nicht irrtümlich die gesamte Fassade. Eine individuelle Kontaktzuordnung je Flügel folgt separat.
- **Projektformat 7:** Aktiviert sich erst beim ausdrücklichen Einbau einer opaken Platte; vorher wird der bisherige JSON-Stand gesichert. Bestehende Modelle werden nicht beim Laden migriert. Vor Rückwechsel in ältere Versionen ursprünglichen JSON-Stand sichern und wiederherstellen (nicht die Formatnummer ändern).
- **Studio:** Dialog zum Umbenennen passt auch in schmale HA-Ansichten; kein horizontaler Überlauf. Geometrie, Wärmedaten und private Zuordnungen bleiben beim Umbenennen unverändert.

## 1.1.30 - Developer / Gerätezuordnung und Sensorstatus, 28.12.2026

- Thermostat und externer Raumfühler nach HA-Gerät und Raum zuordnen, Ist-/Solltemperatur und Feuchte unterscheiden, mehrdeutige Entitäten ausdrücklich auswählen. Gemeinsames revisionsgeprüftes Speichern; modellierte Thermostate anklickbar.
- Rote pulsierende Warnung für unzugeordnete oder nicht verfügbare Geräte (reduzierte Bewegung: statisch). Keine falsche Offline-Anzeige bei fehlendem Live-Snapshot.
- 84 lokale Testgruppen erfolgreich (103,0 s), GitHub Quality Gate erfolgreich (6 min 9 s). Projektformat unverändert. Keine Gerätebefehle.


## 1.1.28 - Developer / HA-Zuordnungen und Präzision, 28.12.2026

- **Projektname:** In Studio frei ändern; Geometrie-only und Wärmedatenstatus bleiben unabhängig. In HA explizit mit Revisionsprüfung gespeichert und das private Zuordnungsprofil sicher zum neuen Namen übertragen. Kein fremdes Profil überschrieben; keine automatische Änderung eines bestehenden Namens. Neue NeoPlan-Importe tragen den Etagen-/Projektnamen ohne technische Statuszusätze.
- **HA-Zuordnung:** Aufklappbare Bereiche für Räume, Energie, Wetter, Geräteaktivität, Verbraucher und Positionen. Raumbezogener Zugriff auf Sensoren und Vorschläge; Entitäten nach aktueller Zuordnung, freiem/passendem HA-Bereich und bereits verwendet gruppiert. Noch ungespeicherte Eingaben bleiben bis Speichern/Abbrechen im Dialog.
- **Importprüfung:** Geprüfte Hinweise ausdrücklich als erledigt speichern, Warnung mit Originalmaß im Protokoll behalten. Bestätigung von Position/Maßen schließt zugehörige Importwarnungen; echte spätere Geometrieänderung öffnet die Prüfung wieder. Nicht übernommene Konflikte bleiben sichtbar; kein automatisches Bestätigen thermischer Daten.
- **CAD/Heizkörper:** Längenwerte und Maßketten auf Zentimeter anzeigen, importierte Präzision bis zur bewussten Bearbeitung erhalten. Rückseitenabstand ohne wissenschaftliche Schreibweise; 13-cm-Darstellungsplatzhalter nur bei fehlender Tiefe. Purmo-Compact-Bautiefen 60/70/102/152 mm aus Herstellerdaten als ausdrückliche, auf Zentimeter gerundete Übernahme, Rückseitenabstand und Kollisionsregeln bleiben gewahrt.
- **Live-Anzeige:** Kleine Uhrabweichungen zwischen HA-Server und Browser führen nicht zum Ausblenden empfangener Werte. Letzten gültigen Raumtemperaturwert bei kurzzeitigem Ausfall nur als gekennzeichneten Anzeigewert (Zeit, nicht live) erhalten, niemals als aktuellen Berechnungswert oder historische Messung verwenden.

Projektformat unverändert. Kein Eingriff in HA-Geräte. Pfosten-Riegel-Fassade, Geländer und zusätzliche Ventilreferenzen folgen in separaten Paketen.

## 1.1.27 - Developer / Studio-Hausansicht und Importprüfung, 28.12.2026

- **Sensorzuordnungen:** Dauerhaftes Speichern im HA-Profil wird als primäre, ausdrückliche Aktion angezeigt. Die sekundäre einmalige Übernahme ist als Sitzung gekennzeichnet. Gespeicherte Messstellen müssen nach neuem Dashboard-Mount wieder geladen werden. Keine automatische Geräte- oder Konfigurationsschaltung.
- **Importprüfung:** Raumname, betroffener Bauteiltyp, aktuelle Maße, Originalbreite (falls erhalten) und konkreter Prüfschritt werden angezeigt. Eine Liste rechts sowie kleine klickbare Warnmarker erlauben direkten Fokus; nicht importierte Objekte werden nicht künstlich erzeugt.
- **Neon:** Dunkleres, ruhigeres Modell, transparente Wände, dünne Cyan-Kanten an tatsächlichen Wandrändern und Öffnungen statt an internen Flächenteilungen, dezentes Raster und Schatten; Warnung bleibt farblich erkennbar. Keine erfundenen Wetterdaten, kein neuer Renderer.
- **Zeitleiste:** Halbtransparente Timeline im unteren Bereich derselben 3D-Ansicht. Kamera passt das Modell oberhalb der Bedienfläche ein. Der HA-Verlauf kann direkt in der Zeitleiste geladen werden. In reinen Analyseansichten bleibt die Zeitleiste separat zugänglich.
- **Bedarfsgerechte Oberfläche:** Menü und Detailbereich ein-/ausklappbar, kompaktes transparentes Infofenster mit relevanten Werten, kontextbezogene Raum-/Bauteildetails. Desktop und Mobilansicht. Version in Studio/Builder/HA-Manifest einheitlich.

Projektformat unverändert. Kein Eingriff in private Pläne oder Installationen.

## 1.1.26 - Developer / HA-Frontend und 3D-Sichtbarkeit, 28.12.2026

- HA-Frontend: Versionsparameter aus dem geladenen Manifest fuer Panel, Planer, Studio, CSS und eigene JavaScript-Module. Auch die Navigation zwischen Builder und Studio erhaelt den Versionsparameter. Dadurch sollen veraltete Browser-/Proxy-Caches nach Installation und Aktualisierung nicht mehr die alte Oberflaeche laden. Native Karten importieren die zur Version passenden Module; keine manuelle JS-Registrierung.
- 3D-Sichtbarkeit: Physische Tiefenmasken zwischen Bauteilflaechen verhindern, dass ein hochreichendes Fenster einen innenliegenden Heizkoerper verschluckt. Auch Fenster mit nicht zugeordnetem/offline Kontakt behalten ihre Rahmen-/Glasgeometrie mit gelbem/rotem Hinweis; keine erfundene Oeffnungsstellung.
- Studio: Schliessen und Abbrechen nutzen direkt die Dialog-API, statt eines im HA-Sandbox-iframe blockierten Formular-Submits. Ungespeicherte Entwuerfe werden ohne HA-Schreibzugriff verworfen.
- Tests: Regressionsfaelle fuer ueberlappende Scheibe/Heizkoerper, fehlenden Kontaktsensor und versionierte HA-Frontend-URLs. Keine Aenderung an Projektformat, Abmessungen oder Sensorzuordnungen; keine automatische HA-Migration.

## 1.1.25 - Developer / HA-Dashboard, Sensoren und CAD-Planung, 28.12.2026
- **HA-Dashboard:** eigene Vollflächenkarte `custom:thermobuilder-dashboard-card` in einer HA-Panel-Ansicht mit Studio, Hausmodell, Zeitachse und Raumdetails; vorhandene kleine Karten bleiben kompatibel. Eigenständiges Neon-Design mit halbtransparenten Wänden, dezentem Raster, Cyan-Konturen und Schatten; gespeicherte Außenkonturen sichtbar. Keine Wetter- oder Sonnenposition erfunden.
- **Sensoren und Heizkörper:** HA-Bereiche für Vorschläge (Entitätsbereich vor Gerätebereich, eindeutiger Raumname oder manuell gewählter HA-Bereich). Nicht zugeordnete passende Sensoren werden vorgeschlagen. Raum-, Fenster-, Lüfter- und Heizkörperzuordnungen gezielt hinzufügen/entfernen und bestätigen. Heizkörper-Nenndaten direkt im gespeicherten HA-Modell editierbar, mit Revisionsprüfung und Fehlermeldung. Keine HA-Gerätebefehle oder Löschung von Entitäten.
- **Layout und Navigation:** CAD-Kontrast, 2D-Raumnamen geometrisch zentriert (auch konkave Raumflächen), ausgewählte Glas-/Rahmenfelder statt doppelter Angaben. Importwarnung fokussiert das konkrete Bauteil, den Raum oder die Wand; Bearbeitung im Layout Builder ohne automatische Speicherung. Sichtbarer Wechsel zwischen Studio und Builder. Pfeile erklären fehlende Wärmedaten und werden nur bei berechenbarem Wärmefluss gezeigt.
- **Bauteilplanung:** 1–3 Fensterflügel und je Flügel Bauart konfigurieren, Türanschlag/Öffnungsseite spiegeln; bestehende Glasflächen und Wärmeberechnungen unverändert, bis ausdrücklich übernommen. Symmetrische Wandverteilung mit gleichen Rand-/Zwischenabständen, gekoppelte Einheiten bleiben zusammen; Heizkörper berücksichtigen Tiefe und Raumecken, verschwinden mit geschnittenen Vorderwänden außer bei gezielter Auswahl. Konflikte werden abgelehnt anstatt Geometrie unbemerkt zu verschieben.
- **Wandgruppen und Format 6:** Benannte U-Wert-Gruppen steuern die zugeordneten Wände, inklusive physisch geteilter Gegenwände. Einzelwert löst die Verknüpfung auf und bewahrt den aktuellen U-Wert. Nur Gruppen aktivieren Format 6; vor Umstellung gibt es eine JSON-Sicherung. Frühere Versionen lehnen Format 6 ab, kein automatisches Downgrade. Die U-Werte bleiben materialisiert, thermische Gleichungen unverändert. Keine Freigabe als Beta/Stable; echter HA-Praxistest noch ausstehend.

## 1.1.24 - Developer / Importprüfung, Außenflächen und direkter Heizkörper-Inspektor, 28.12.2026
- Import-Prüfbericht mit anklickbaren gelben Warnungen (unbestätigte/korrigierte Maße) und roten Konflikten auf tatsächlichen Raum-/Wand-/Bauteilpositionen. Nicht übernommene Elemente werden allenfalls am bekannten Raum markiert, keine erfundene Geometrie. Markierungen lassen sich ausblenden; alte Berichte ohne räumliche Verweise bleiben lesbar.
- Bodenflächen ohne sichtbare interne Zerlegungslinien: echte Raumgrenzen statt Dreieckskanten; konkave Konturen, unbedeckte Aussparungen und sichtbare Plattenränder korrekt. Bodenmaterial/-muster und thermische Berechnung unverändert.
- Importierte Balkone, Terrassen und Außenbereiche als echte Polygonkontur (auch L-Form) in Studio 3D und SVG-Ersatzansicht. Sie sind reine Geometrie, nie beheizte Fläche oder Wärmeverlustfläche. Fehlende Höhen/Plattendicken bleiben unbestätigt; manuelle CAD-Außenbereichsbearbeitung folgt separat.
- „Editorstand / Plan öffnen“ lädt einen vorhandenen lokalen Editorstand oder öffnet den aktuell geladenen Plan als sicheren Sitzungsentwurf. Kein stilles Überschreiben des Originalprojekts.
- Heizkörper per Klick auf sichtbaren Körper oder per Auswahl öffnen. Nennleistung QN, Typ und Exponent lokal bewusst speichern; in HA gespeichertes Modell weiterhin über Planeditor ändern. Pro Heizkörper ausdrücklich lesende Zuordnungen für Thermostat, Temperatur, Ventilposition, Vorlauf, Rücklauf, optional Volumenstrom; Live und Recorder, fehlende Werte sichtbar. Heizkörper-Kennlinienmodell über logarithmische Übertemperatur vs. separate wasserseitige Leistung aus gemessenem Durchfluss; keine Schätzung ohne erforderliche Eingaben, keine Verwechslung mit Messung. Reine Geometrie bleibt bis zur thermischen Freigabe ohne Heizlast. Keine Gerätebefehle.
- Stable-Hardwarekonzept dokumentiert: zweikanaliges kalibriertes Vorlauf-/Rücklauf-Modul, später Dauerstrom (routerfähiges Full Thread Device) oder Batterie (Sleepy End Device). Noch kein Hardware- oder Firmware-Praxistest. Keine HA-Installation und keine Beta-/Stable-Promotion.

## 1.1.23 - Developer / NeoPlan-Import, Kästen, Strompreis und Zeitreise, 28.12.2026
- **A1/A2 NeoPlan3D-Import mit Prüfbericht:** Über Projekt laden die lokale Sicherungs-JSON auswählen, bei mehreren Etagen die gewünschte Etage bestimmen, Vorschau/Prüfbericht prüfen und ausdrücklich übernehmen. Lichte polygonale Raumkonturen, Wandstärken, unterstützte Fenster/Türen und Heizkörpermaße werden geometrisch übertragen; Original bleibt unverändert. Unbekannte Montagehöhen werden als unbestätigt gekennzeichnet, geometrische Abweichungen sowie nicht übernommene Möbel, Außenbereiche und Entitäten aufgeführt. Keine erfundene Heizlast; neue Geometrieprojekte Format 5, ältere Geometrie-only-Dateien bleiben lesbar. Geometriebearbeitung ist möglich, Wärme-/Berichtsexporte sind gesperrt; vollständige thermische Freigabe folgt separat. Kein HA-Schreiben. Der HA-SVG-Kameratest wartet auf das tatsächlich abgeschlossene Animationsziel und prüft dann den sichtbaren Zoom, statt unter Last einen Zwischenstand zu vergleichen. Das neue Importmodul wird erst bei Bedarf geladen: Ein alter lokaler Server mit fehlender Modulroute kann die eigentliche Studio-Oberfläche nicht mehr blockieren.
- **B6 Rollladenkästen:** Aufsatz innen, Sturz in der Wand, Vorbau außen als eigenständige Einbauarten, Montage-/Darstellungstiefe bei Aufsatz und Vorbau (1–80 cm; 18 cm nur vorläufige Visualisierung). U-Wert bzw. Widerstandsmodell für innen-/wandliegende Kästen beibehalten, außen vorgebaute Kästen ohne separaten Durchgangsverlust oder doppelte Wandöffnung. Altprojekte bleiben unverändert; die erste ausdrückliche neue Einbauart hebt das Format auf 5, mit separater Migrationssicherung und getrennten Format-5-Vorlagen. Frühere Versionen werden solche Modelle ablehnen, damit sie sie nicht falsch berechnen.
- **D18 Strompreis:** Tatsächlich zugeordnete und aufgezeichnete Preise in ct/kWh, aktueller Wert, aussagekräftige Min-/Max-Werte mit Zeitstempel, Zeit-/Preisachsen und negative Preise; Datenlücken bleiben sichtbar. Kein angenommener Anbieter und keine Prognose oder Ersetzung unbekannter Werte.
- **E24 Zeitachse:** 24/12/6/3/1 Stunden und 30 Minuten, ältere/neuere Ausschnitte, Tastaturbedienung und 1–1.800-fache Wiedergabe. Die Ansicht folgt der Zeitreise, ohne Aufzeichnungen zu beschneiden oder Messwerte zu erfinden.
- Stable-Roadmap ergänzt: Heizungsintegration über Modbus bzw. dokumentierte Herstellerbusse, Vorlauf/Rücklauf/Sollwerte, Heizkurve, optional ausdrücklich aktivierte begrenzte Sollwertvorgabe; noch keine Steuerung umgesetzt. Keine Beta-/Stable-Promotion.

## 1.1.22 - Developer / Rollladen, U-Wert-Referenzen und Importansicht, 28.12.2026
- Physische Rollladen-Positionen aus HA: Ein Rollladen lässt sich einer Öffnung oder einer zusammengehörigen Fenster-/Balkontürgruppe mit gemeinsamer Oberkante zuordnen. Live und Historie zeigen den tatsächlichen Öffnungsgrad; fehlende oder widersprüchliche Werte werden rot, unzugeordnete gelb angezeigt. Die Darstellung ändert keine thermischen Parameter und schaltet keine Geräte.
- Amtliche U-Wert-Referenzen für Bestandsbauten nach Baualtersklasse: getrennte Datenstände Bundesanzeiger 2020 und ab 2027, GEG-Vergleichswerte als Vergleich statt automatische Bauteilwerte. Keine Schätzung fehlender Tabellenfelder; Iwu- und manuelle Werte bleiben verfügbar.
- Geometrie-only-Importansicht: bekannte Raum- und Bauteilmaße können angezeigt werden, ohne fehlende Wärmedaten als tatsächliche Heizlast vorzutäuschen. Wärmestrom-Overlay ist dann gesperrt; private Grundrisse sind niemals Release-Inhalt. Allgemeiner Formatimport ist noch in Arbeit.
- Robustere Raum-Fokussteuerung: native Doppelklick-Ereignisse unabhängig von der Dauer der Neuzeichnung akzeptieren; behebt den fehlgeschlagenen Studio-Browsertest aus CI-Lauf 18.
- Erweiterte Entwicklungsroadmap mit 30 Punkten; bestehende Profile bleiben lesbar und die neuen Markerfelder optional. Kein HA-Neustart und keine Beta-/Stable-Promotion.

## 1.1.21 - Developer / Grafische Hausübersicht und Abendmodus, 28.12.2026
- Rechts zwischen Aktuell (Funktionskacheln und Raumwerte) und Grafik wechseln. Sensorwerte der Räume und Haus-/PV-/Netzleistung als 24-Stunden-Diagramm bis zur ausgewählten Zeitposition, mit Legenden und direktem Sprung zur Detailseite.
- Nur tatsächlich verfügbare, ausdrücklich zugeordnete Messwerte aus dem bestehenden Verlauf; insbesondere keine späteren Messwerte im Replay, keine künstliche Füllung von Datenlücken und keine Hochrechnung. Demo bleibt als solche markiert. Fehlende Daten werden beschriftet.
- Studio ersetzt die klassische Ansicht durch „Abend · realistisch“: warmes gerichtetes Licht, kühlere Umgebungsbeleuchtung, dunkler Dämmerungshintergrund und wärmere schematische Boden-/Wandmaterialien. Neon bleibt erhalten, die bisherige native Renderer-API bleibt kompatibel. Statusfarben und Wärme-Overlays werden beibehalten; keine neuen HD-Assets oder fremden Bilddateien.
- Auswahl bleibt beim Wechsel von Overlay und Zeitposition erhalten. Kein verändertes Grundrissformat, kein HA-Neustart, kein Update von Beta/Stable.

## 1.1.20 - Developer / Zeitleiste und kompakte Hausübersicht, 28.12.2026
- Haus- und Raumansicht bilden mit der 24-Stunden-Zeitleiste eine gemeinsame Ansichtsspalte. Die Zeitleiste beginnt unmittelbar nach dem 3D-Haus, unabhängig von der Höhe der seitlichen Karten.
- Bei schmalen Displays erscheint der Verlauf vor den Datenkarten, auf den reinen Übersichtsseiten oberhalb der jeweiligen Messwerte. Gleiche Zeitposition beim Wechsel der Abschnitte; keine doppelte Zeitleiste und keine Änderung der Datenlogik.
- Rechte Hausübersicht: vier große Funktionskacheln mit relevanter Kennzahl, keine doppelten Messwertkarten. Räume als besser lesbare Zeilen mit Ist/Soll und Sensorstatus, nur zwei Meldungen mit direktem Sprung zur Ereignisseite.
- Isolierter Browsertest prüft Position und Abstände auf Desktop und Mobilgeräten. Keine Modellmigration, kein echtes HA-Update.

## 1.1.19 - Developer / Lokale Geräteplanung und Transfer nach HA, 28.12.2026
- Geräte auch im eigenständigen Studio ohne HA platzieren, in der 3D-Geräteebene anzeigen und entweder nur für die Sitzung übernehmen oder ausdrücklich privat im lokalen Browser speichern. Ungebundene Planung bleibt gelb; keine künstlichen Messwerte oder Einträge im Recorder.
- Positionsdatei als JSON exportieren und im HA-Zuordnungsdialog für denselben Grundriss importieren: nur Geräte-ID, Typ, Name, Raum und Zentimeterposition, keine Entitäten, Verbraucherverknüpfungen, Messwerte oder Zugänge. Exakte Geometrieprüfung verhindert falsche Räume.
- Der Import verändert zunächst nur den Dialogentwurf; vorhandene Entitätszuordnungen bei identischer Geräte-ID, Raum und Typ bleiben erhalten. Konflikte und ungültige Positionen werden abgewiesen. Erst Übernehmen bzw. In HA speichern wendet ihn an.
- Lokale Pläne und thermisches Modell bleiben getrennt. Keine neue Modellformatversion, kein HA-Neustart, kein Update von Beta/Stable. Änderungen an Grundrissgeometrie erfordern erneute Prüfung und Planung; ältere Positionen werden nicht still auf einen anderen Grundriss übertragen.
- Automatisierte Transfer-, Datenschutz-, Positions- und Browserprüfungen.

## 1.1.18 - Developer / Platzierbare Geräteobjekte, 28.12.2026
- In Studio/HA-Zuordnung lassen sich Leuchten, Messsensoren, Schalter, Lüfter, Cover, Fenster-/Türkontakte, Thermostate und Einzelverbraucher als separate schematische Geräteobjekte anlegen. Ein Sensor ist optional; nicht verbundene Objekte sind gelb statt erfundener Messwerte.
- Position über Raumskizze oder X/Y/H in ganzen Zentimetern; lichte Raumfläche einschließlich L-Form/Polygon und Raumhöhe werden geprüft. Die Position wird relativ zur Raum-Bounding-Ecke gespeichert und folgt Raumverschiebungen. Bei geänderten Maßen ungültige Marker bleiben zur Korrektur im Profil, werden nicht außerhalb des Raums dargestellt.
- Eigene 3D-Datenebene Gerätepositionen sowie passende Markierungen in funktionalen Overlays. Aktuelle und Recorder-Werte sind klar gekennzeichnet, Farben zeigen verfügbar/ungebunden/offline; direkter Klick führt zum Raum, schaltet nichts. Kompakte Overlay-Werte stehen vor dem Raumnamen, Details bleiben als Tooltip.
- Positionen werden separat in ausdrücklich gespeicherten privaten HA-Profilen gehalten, nicht im thermischen Grundriss. Frühere Profile und Archive bleiben lesbar. Keine thermische Modellmigration, kein echtes HA-Update. Visuelle HD-Assets und individuelle physische Rollladenbewegung folgen später.
- Regressionsprüfungen für geometrische Grenzen, echte und unbekannte Daten, History, WebGL/SVG, HA-Profil speichern/wiederherstellen und Datenschutz.

## 1.1.17 - Developer / Dauerhafte projektbezogene HA-Zuordnungen, 28.12.2026
- Live-Quellen, Energiezähler, Verbraucher, Geräte und Wetter lassen sich weiterhin nur für die Sitzung übernehmen oder ausdrücklich mit „In HA speichern“ als privates Profil der Integration speichern.
- Profil ist separat vom thermischen Modell gespeichert; bestehende Grundrisse und Projektformat bleiben unverändert. Profile werden beim Öffnen wiederhergestellt, sofern Projektname und Raum-IDs passen. Maßkorrekturen behalten Zuordnungen; geänderte Raumidentität erzeugt bewusst ein getrenntes Profil. Maximal acht Profile, kein Überschreiben anderer Projekte.
- Zwei admin-geschützte WebSocket-Methoden lesen und speichern ausschließlich Zuordnungen, mit Versionskonfliktprüfung, Größen- und Domänenlimits. Kein Geräteschalten, kein Zugriff auf HA-Konfiguration anderer Integrationen.
- Vorhandene Installationen ohne neue Speicher-API bleiben im Sitzungsmodus. Für die spätere HA-Installation ist ein Core-Neustart nötig; keine automatische Installation oder Änderung an einer laufenden HA-Instanz.
- Neue Tests prüfen Modell-/Profilkonflikte, getrennte Speicherung, Datenvalidierung, tatsächliches Speichern und Wiederladen der Zuordnungen in einem isolierten HA-Browser. HD-Optik bleibt zurückgestellt.

## 1.1.16 - Developer / Fünf funktionale 3D-Datenebenen, 28.12.2026
- Strom: stärkster tatsächlich gemessener Einzelverbraucher pro Raum mit abgestufter W-Farbe und Hinweis auf reine kWh-Zähler; bewusst keine Addition möglicherweise verschachtelter Messkreise.
- Beleuchtung: tatsächliche An/Aus-Zustände und Durchschnitt ausschließlich gemeldeter Helligkeitswerte.
- Öffnungen: HA-Geräteklasse Fenster/Tür/Öffnung wird bei zugeordneten Binärsensoren erkannt; verknüpfte Fenster-/Türkontakte, Cover-Zustände und echte Positionswerte auf Raumebene; unbekannte oder bewegte Covers nicht als geschlossen ausgeben. Physische Fensteranimation bleibt bestehen; individuelle Rollladen-Objektzuordnung folgt.
- Lüftung: tatsächlicher Lüfterbetrieb und sofern verfügbar Zu-/Abluftrichtung. Vorhandene Bauteilanimation bleibt; keine erfundene Luftmenge.
- Sensorstatus: verfügbare, unbekannte/offline bzw. nicht zugeordnete Messstellen; eindeutige Legenden, kräftigere tatsächliche Overlay-Füllung im Neon/WebGL-Renderer, unveränderte Standardansicht. SVG-Ersatzansicht zeigt die gleichen Zustände.
- Beispielmodell zeigt die Ebenen mit neutralen Demo-Daten. Keine Projektmigration, keine HA-Schreibbefehle, kein HD-Redesign. Nur privater Developer.

## 1.1.15 - Developer / Einzelverbraucher auf Raumebene, 28.12.2026
- Einzeln gemessene Geräte können in Studio unter HA-Zuordnung mit Namen, Raum und Leistungssensor (W/kW), Energiezähler (Wh/kWh/MWh) oder beiden verbunden werden. Es werden nur ausdrücklich zugeordnete Entitäten gelesen; maximal 40 Einzelverbraucher.
- Der Energie-Bereich gruppiert Einzelverbraucher nach Raum. Raumdetails zeigen nur die diesem Raum zugewiesenen Geräte. Momentanleistung, Zählerstand/Verbrauch bis zur Zeitposition, Datenabdeckung und Quelle bleiben unterscheidbar.
- Gemessene Zählerdifferenzen haben Vorrang. Abweichende Sensoridentitäten, Resets und fehlende Zeitabschnitte werden nicht verbunden. Mehrfachzuordnung eines Sensors innerhalb der Einzelverbraucher wird abgelehnt; Einzelgeräte werden nie nochmals zum Hauszähler addiert (verschachtelte Messkreise).
- Quality Gate: isolierter Timeline-Browsertest liefert nun auch das ergänzte Insights-Modul aus (in 1.1.14 fehlte die Test-Route und der Browser konnte die Zeitleiste nicht initialisieren). Kein Umgehen oder Deaktivieren von Tests.
- Das Beispielhaus demonstriert beide Rechenarten. Historische Zuordnungen sind optionale Verlaufsdaten; keine Migration gespeicherter Grundrisse. HA-Zuordnungen bleiben zunächst sitzungsbezogen und alle Zugriffe lesend. Keine Beta-/Stable-Promotion oder HA-Installation.

## 1.1.14 - Developer / Gemessene Energie und automatische Verbrauchsberechnung, 28.12.2026
- Studio: Für PV, Hausverbrauch, Netzbezug/Einspeisung und Speicherladung/-entladung lassen sich explizit kumulative HA-Energiezähler in Wh, kWh und MWh zuordnen. Zählerstand und zeitliche Differenz werden separat angezeigt.
- Ein zugeordneter Zähler hat Vorrang vor der Watt-Integration, damit dieselbe Energie nicht doppelt gezählt wird. Fehlt der Zähler, integriert Studio geeignete W/kW-Messung automatisch. Datenlücken und Zählerresets sind unbekannte Intervalle; keine erfundenen Daten.
- Auch ohne Watt-Verlauf sind Zählerstände sichtbar; historische Bezugskosten bleiben Schätzungen und nutzen bevorzugt gemessene Netzbezugsdifferenzen. HA bleibt lesend, Zuordnungen sind sitzungsbezogen.
- HA-Editor: Studio-Schaltfläche erst nach Laden des HA-Modells aktiv; verhindert versehentliches Verlassen eines noch ladenden Editors. Der Brückentest wartet auf den tatsächlich geladenen Modellstand.
- Bestehende Projekt- und Verlaufsformate bleiben lesbar. Keine Migration oder Änderung der gespeicherten Grundrisse; neue optionale Verlaufsfelder. Nur Developer, keine Freigabe für Beta/Stable oder öffentliches Test-Repo.

## 1.1.13 – Developer / Zusammenhängender Planungsworkflow, 28.12.2026

### 1. Direkter Wechsel vom Studio in die Planung
- Im Studio „Plan bearbeiten“ öffnet eine Arbeitskopie des aktuell angezeigten Modells im bestehenden vollständigen 2D-/3D-Editor (Geometrie, Wände, Fenster, Heizkörper, U-Werte und Heizlast).
- Entwürfe werden pro Browser-Tab separat geführt. Mehrere Entwürfe sind möglich (maximal vier); Aufruf und Wiederaufnahme über „Planungsentwürfe“, JSON-Export ausdrücklich möglich. Kein Überschreiben des normalen Autosaves, keine automatische Übernahme von Demo-Sensoren in eine echte HA-Konfiguration.
- Warum: der Wechsel zwischen digitalem Zwilling und Planung soll sich wie ein Werkzeug anfühlen; die Arbeitskopie verhindert Datenverlust, solange die neue Oberfläche weiter ausgebaut wird.

### 2. Sicher zurück ins Studio
- Vom Editor über „Studio Vorschau“ bzw. „Zurück zum Studio“ den aktuellen Grundriss als unveränderte Arbeitskopie anzeigen. Keine alte Demo oder fremde Messhistorie wird automatisch ergänzt.
- Im Entwurf werden Undo/Redo, Sicherungspunkte, Raster- und Vorlageneinstellungen im separaten Tab-Speicher gehalten; Update/Branchwechsel sind dort gesperrt. Schließen des Tabs beendet den Sitzungsspeicher, daher vorher JSON sichern. Normale Projekte behalten ihren bisherigen Autosave.
- Die eigenständige lokale Studio-Vorschau stellt auch die bereits vorhandenen, geprüften PDF.js-Importdateien der Grundrissplanung bereit, mit derselben strikten Pfad-Allowlist.

### 3. HA-Sicherheitsprüfung und zusätzliche Regressionen
- In HA zeigt Studio weiterhin den gespeicherten Stand. Vor Verlassen eines Editors mit ungespeicherten Änderungen erscheint eine ausdrückliche Warnung; kein automatisches HA-Speichern oder Neustarten.
- Neuer End-to-End-Browsertest mit neutral simuliertem HA-WebSocket: gespeichertes Modell, Live-Sensoren, Zusatzzuordnung, Recorder-Historie, Ereignisse, Live-Rückkehr und Entzug der Administratorrolle. Verifiziert, dass Studio keine Schreibbefehle aufruft.
- Browser- und Logiktests sichern Entwurfswechsel, Original-Autosave, getrennte Slots, fehlerhaften Speicher und die Anzeige des eigenen bearbeiteten Grundrisses ab.

**Grenzen:** Erste zusammenhängende Planung über den vorhandenen Editor, noch kein komplett neu gestalteter 3D-Möbel-Editor. Projektformat unverändert. Die HA-Tests nutzen ausschließlich neutrale Simulationen; echte HA-Praxisabnahme und öffentliche Test-Repo-Freigabe bleiben getrennt.

## 1.1.12 – Developer / Studio-Messdaten und Aktivität, 28.12.2026

### 1. Energieverlauf und Auswertung
- Zeitreihe für Hausverbrauch, Photovoltaik, Netz- und Speicherleistung im Energie-Dashboard. Positive und negative Leistung getrennt auswerten (Netzbezug/Einspeisung, Laden/Entladen). Anzeige der abgedeckten Messzeit pro Kennzahl.
- Näherungswerte für kWh und Bezugskosten aus vollständigen, höchstens 15 Minuten auseinanderliegenden Leistungsmesswerten. Keine Verbindung über Messlücken, keine Vorausrechnung über den Wiedergabezeitpunkt hinaus und keine Verwechslung mit Zähler- oder Abrechnungswerten. Bezugskosten schließen Netzeinspeisevergütung und Grundpreise aus.
- Auch eine lokal beobachtete HA-Sitzung kann Verlaufspunkte liefern, ohne automatisch zusätzliche Dateien oder Datenbanken anzulegen.

### 2. Ereignisfeed für die Zeitachse
- Bei ausdrücklich geladenem HA-Recorder-Verlauf werden dokumentierte Zustandsänderungen gebundener Geräte, Kontakte, Lüftung, Thermostate sowie gewählter Wetter-/Sonnenentitäten aus tatsächlichen Zeitstempeln abgeleitet. Initialzustand ist kein Ereignis; fehlende oder nicht aufgezeichnete Geräte bleiben unbekannt.
- Während laufender HA-Sitzungen Zustandswechsel aus aufeinanderfolgenden Momentaufnahmen beobachten und kennzeichnen. Live-Puffer bleibt lokal im Arbeitsspeicher, keine Schreibzugriffe.
- Haus-, Raum- und Ereignisansicht zeigen die zuletzt bekannten Meldungen bis zum aktuellen Wiedergabezeitpunkt, ohne Ereignisse der Zukunft einzublenden. Ereignismarker in importierten/Recorder-Archiven bleiben auf der Zeitleiste.

### 3. Geräteaktivität in 3D und klare Zustände
- Neues Overlay „Geräteaktivität“ markiert gemeldete aktive Zustände pro Raum. Ausgefallene/unbekannte oder nicht vorhandene Messdaten werden unterschieden. Das ist eine Zustandsanzeige, keine gemessene Leistung oder physikalische Simulation des Lichtes.
- Gebundene Thermostate erscheinen direkt in der Geräteübersicht. HA-HVAC-Aktivität wird nur anhand des tatsächlich vorhandenen hvac_action-Attributs separat angezeigt; Heizmodus bedeutet nicht automatisch, dass geheizt wird. Wenn aufgezeichnet, zusätzlich Rollladenposition und Lampenhelligkeit in Prozent.

### 4. Flottere Wiedergabe und Prüfungen
- Auslegungsberechnung pro Modell zwischenspeichern, Live-Berechnung nur bei neuer Momentaufnahme; unveränderte Wiedergabe-Samples lösen keine vollständige Neuberechnung aus. Aufgeklappte Raum-Wärmebilanz bleibt bei Aktualisierungen geöffnet.
- Neue deterministische Tests für Vorzeichen, Lücken, Tarif, Recorder-Zeitstempel und Aktivitätsanzeige; Browser-Doppelklick, Gruppennavigation und echte Diagramme weiter geprüft. Desktop-Software-Renderingtest auf 1280 × 800 angepasst, mobile und native HA-Tests bleiben bestehen.

**Grenzen:** Keine Gerätebefehle, keine automatische Installation oder Veröffentlichung im öffentlichen HA-Test-Repository, keine Projektformatänderung. Tatsächlicher HA-Praxistest weiterhin separat erforderlich. Zeitpläne bleiben eine reine Anzeige importierter oder simulierten Daten.

## 1.1.11 – Developer / Studio-Navigation, 28.12.2026

### 1. Hausübersicht mit Home-Menü
- Die Hausansicht ist der zentrale Einstieg: große interaktive 3D-Szene, kompakte Kennzahlen, direkte Raumwahl und vier Einstiegskarten. Die Seitenleiste gliedert sich in Zuhause, Monitoring, Verlauf und Quellen.
- Klima, Energie, Geräte, Zeitpläne und Ereignisse erhalten jeweils die volle verfügbare Breite; die 3D-Szene wird dort nicht mehr neben jede Ansicht gezwängt. Die Zeitleiste bleibt in allen Ansichten verfügbar. Kompakteres Desktop- und responsives Mobillayout.
- Warum: Hausübersicht soll der Orientierung dienen, nicht gleichzeitig jede detaillierte Messwerttabelle darstellen.

### 2. Raumdetails per Doppelklick
- Ein einzelner Klick markiert einen Raum, Doppelklick auf Raumfläche oder Raumlabel öffnet die Raumansicht mit animiertem Kamerafokus. Raumleiste, Raumliste und Tastatur sind direkte Alternativen. Über Ganzes Haus oder Hausübersicht wieder weich herauszoomen. Drag/Pan und Zoom bleiben getrennte Interaktionen.
- WebGL und die SVG-Ersatzansicht unterstützen denselben Navigationsablauf; bestehende native HA-Dashboardkarten behalten ihre bisherige Ein-Klick-Bedienung.
- Die Raumansicht zeigt ausschließlich Daten des gewählten Raums (Temperatur/Sollwert/Thermostat, Feuchte, CO₂, modellierter Wärmebedarf, Fläche, Wärmebilanz und zugehörige Geräte). Fehlende Messwerte werden nicht ergänzt.

### 3. Gruppierte Geräteübersicht
- Geräte werden nach Heizung und Klimatisierung, Beleuchtung, Fenster/Türen/Rollläden, Lüftung, Sensoren/Kontakten und weiteren Geräten aufgeteilt. Die gleiche Gruppierung gilt im Raumdetail, dort nur für vorhandene Objekte.
- Kontaktzustände lesbar (offen/geschlossen), nicht zugeordnete oder ausgefallene Geräte separat gekennzeichnet. Keine HA-Serviceaufrufe und keine automatische Änderung von Zuordnungen oder Zeitplänen.
- Automatisierte Browserprüfungen für den echten Maus-Doppelklick, SVG-Zoom, Raum-Rückkehr, eigenständige Menüseiten und mobile Darstellung ergänzt. Das Projektformat bleibt unverändert. HA-Praxistest weiterhin separat; keine Beta-/Stable-Freigabe.

## 1.1.10 – Developer / Studio-Vorschau, 28.12.2026

### 1. Eigenständiges ThermoBuilder Studio
- Neue modulare Oberfläche mit 3D im Mittelpunkt und separaten Klima-, Energie-, Zeitplan- und Ereignisansichten. Der vorhandene Plan-Editor bleibt erhalten, die neue Ansicht nutzt denselben Heizlastkern. Lokaler Import von Projektformat 1–4 ohne Überschreiben des Originals.
- Warum: ein digitales Zuhause soll mehr als eine Heizlasttabelle sein. Eigene Implementierung ohne Übernahme fremder kostenpflichtiger Funktionen oder Quelltexte; lokale MIT-Three.js-Bibliothek aus dem bestehenden Projekt.

### 2. Interaktive 3D-Darstellung
- Neon als Standard, Architekturmodus als Alternative; Raumfokus, Drehung von oben, Verschieben, Zoom, Innen-/Außenansicht und bedienbare SVG-Ersatzansicht. Temperatur, Feuchte, CO₂ und modellierte Wärmeströme auswählbar.
- Fehlende Zuordnung und ungültige Daten unterscheiden; Modellleistung ist nicht gemessene Leistung.

### 3. Klima, Energie, Zeitpläne und Ereignisse
- Separate Module für Messwerte, Wärmebedarf, Geräteaktivität, Sonne/Wetter und elektrische Leistung. PV, Netzbezug/Einspeisung, Akku und Verbraucher mit dokumentierter Vorzeichenkonvention.
- Zeitpläne und Ereignisse sind im neutralen Beispiel bzw. passenden importierten Archiven sichtbar. Noch keine Synchronisierung tatsächlicher HA-Zeitpläne oder Automationssteuerung.

### 4. Eigene kostenlose 24-Stunden-Zeitleiste
- Wiedergabe, Scrubber, Tempo, Live-Rückkehr, Ereignismarker und sichtbare Aufzeichnungslücken. Kein Erfinden fehlender Daten. Projektbezogener Archivimport/-export mit Geometrie-Fingerabdruck; keine automatische Übertragung privater Grundrisse oder Verläufe.
- HA-Historie wird ausdrücklich angefordert, im Fünf-Minuten-Raster anhand des Recorder-Zustands zum jeweiligen Zeitpunkt. Geräte ohne Recorder-Historie bleiben unbekannt. Historie enthält nur zugeordnete Entitäten und wird nicht automatisch gespeichert.

### 5. HA- und Startintegration
- Studio-Vorschau im bestehenden Editor, eigenständiger lokaler Start über `Start_ThermoBuilder_Studio.cmd` (Port 8770). HA-Panel liest gespeichertes Modell, bestehende Sensorzuordnungen und explizit gewählte Zusatzquellen; keine Serviceaufrufe und kein Schreibzugriff aus Studio.
- Gleiches Studio für lokale und HA-Oberfläche, Build und automatisierte Regressionen im Developer-Kanal. Neue Layout-/Modul- und Datenschutztests, bestehender Plan und HA-Installation bleiben unverändert.

**Grenzen:** Erste integrierte Entwicklungsfassung, noch keine vollständige eigene Möbel-/Grundriss-3D-Editor-Neuentwicklung, kein realer HA-Praxisnachweis, keine Beta-/Stable-Freigabe. Unverändertes ThermoBuilder-Projektformat; keine Datenmigration erforderlich.

## 1.1.9 – Developer-/HA-Teststand, 27.12.2026

### 1. Native Karten nach Ansichtswechsel zuverlässig wiederherstellen
- Der im praktischen HA-Test gemeldete sporadische weiße Grundriss ließ sich im isolierten Browser reproduzieren: Beim Ab-/Wiedereinhängen derselben Karteninstanz wurde der Renderer korrekt entsorgt, aber mit unverändertem Modell-Signaturwert kein neuer gestartet. Beim Anbinden wird jetzt unabhängig vom Datenupdate eine neue Darstellung aufgebaut. 3D-Ansicht und gewählte Darstellung werden soweit möglich bewahrt.
- Bei verlorener WebGL-Verbindung oder Rendererfehler bleibt direkt die bedienbare SVG-Ansicht verfügbar. Ein einmaliger Wiederherstellungsversuch vermeidet endlose Wiederholungen; neuer Renderer bei Wiedereinblendung ohne manuelles F5. Keine Veränderung an Hausmodell, Wärmeberechnung oder Gerätezuordnungen.

### 2. Dunkle Neon-Live-Ansicht als Grundansicht
- Standard der HA-Objektkarte ist die dunkle Neon-Visualisierung, mit leuchtenden Konturen, subtilen Materialien und lesbaren Raumlabels. Über einen kompakten Moduswechselknopf oben zwischen Neon und plastischer Architekturansicht wechseln; dabei bleiben Kamera, Zoom, Raumfokus und Live-Zustände erhalten. Auch die Vektor-Rückfallansicht hat eine dunkle Darstellungsvariante. Wärmestrom- und Sensorstatusfarben bleiben eigenständig.
- Warum: unterschiedliche Darstellungsstile für den Alltag; kein Wechsel des Modells und keine zweite Datenhaltung. Optional die plastische Ansicht als Kartenkonfiguration appearance: architectural setzen.

### 3. Begrenzte automatische Kartenressourcen-Wartung
- Mit 1.1.8 registrierte HA das neuere Kartenskript automatisch, eine alte manuelle Ressource blieb jedoch in Lovelace registriert. Die beiden Skripte wurden in einem tatsächlichen HA-Dashboard parallel geladen. Nach Entfernen nur des alten Querverweises waren beide Kartentypen wieder in der Auswahl vorhanden.
- Eine Hintergrundroutine wartet auf eine bereits geladene HA-Storage-Ressourcensammlung und entfernt nur exakt passende redundante ThermoBuilder-native Modul-URLs (numerisch ältere/gleiche Version als erfolgreich automatisch registriert). Sicherung der alten URL und des Typs in separatem privaten Wartungsjournal vor jedem Löschvorgang; maximal 20 Einträge in einem Durchlauf, lokal maximal 100 gesicherte Einträge. Keine fremden Ressourcen, YAML, noch nicht geladene Konfiguration, jüngere URLs, statische Kartenexporte, private Projekte oder Backups verändern. Bei unklarer API, defektem Journal oder fehlender Neuregistrierung unterbleibt die Bereinigung.
- Offizielle HA-Storage-API; kein Zugriff auf HA-Core-Quellcode. Bedienung und Wartung siehe Installationsanleitung. Browser nach HA-Update ggf. neu laden.

### 4. Freigabeprüfung
- Der erste Gesamttest zeigte erneut einen sporadischen Startfehler im älteren isolierten Kanalwechseltest. Testports werden jetzt außerhalb des üblichen dynamischen Windows-Portbereichs gewählt und bis unmittelbar vor dem jeweiligen Start reserviert; bei Fehlern werden die Ausgaben des Teststarters sichtbar. Drei aufeinanderfolgende vollständige Kanalwechseltests bestanden, alle ursprünglichen Prüfungen bleiben aktiv. Eine produktive Änderung des Kanalwechselmechanismus war hierfür nicht notwendig.

### 5. Nächste Dev-Patches
- Rollladenkastentypen (Aufsatzkasten innen, Sturz-/Einbaukasten, außenliegender Vorbau): physische Platzierung sowie unterschiedliche Wirkung auf Gebäudehülle und Heizlast. Eigener Folgepatch mit expliziter Format-Kompatibilität; nicht voreilig in vorhandene Projekte übernommen.

Keine Stable- oder Beta-Promotion. Tests ausschließlich im Developer-Branch; HA-Praxisabnahme weiterhin separat.

## 1.1.8 – Developer-/HA-Teststand, 27.12.2026

### 1. Räume direkt im Grundriss zeichnen
- Rechteck per Ziehen oder zwei Eckpunkte, freien Raumumriss per Klickfolge zeichnen und schließen. Live-Vorschau mit lichten Maßen und Fläche; Raster und magnetische Ausrichtung respektieren. Bestehende Räume, Wände und Wanddicken werden geprüft. Ungültige, überlappende oder sich selbst schneidende Konturen werden nicht gespeichert; Escape/Abbrechen und Undo/Redo sind atomar. Die globale Geometriesperre bleibt wirksam.
- Warum: weniger manuelle Einzelobjekte und Maßeingaben, mehr unmittelbare Planung. Bestehende rechteckige Projekte bleiben kompatibel; freie Polygone verwenden das bereits bestehende Format 3/4. Einzelne einfache geschlossene Kontur, keine automatische Loch-/PDF-Vektorerkennung.

### 2. Zwei getrennte Home-Assistant-Karten
- 3D-Zuhause (custom:thermobuilder-live-card): große interaktive Ansicht, Maus und Touch drehen/neigen, verschieben, zoomen, Raum oder Meldung anklicken für sanften Raumfokus; Gesamtansicht, Innen-/Außenansicht und Wärmeströme per Symbol. Keine Schieberegler, keine zusätzliche große Datentabelle.
- Wärmedaten (custom:thermobuilder-thermal-card): Raumwahl und sechs kompakte Mess-/Berechnungsfelder (Außen, Raum-Ist, Thermostat-Ist, Soll, Feuchte, Wärmebedarf). Beide lesen dieselbe gespeicherte Modellrevision; berechneter Wärmebedarf ist keine Messung.
- Aktivitätsfeed: vorhandene Kontaktzustände, ausgeführte Lüftungszustände und zugeordnete nicht verfügbare/wieder verfügbare Sensoren; maximal 20 Meldungen seit Öffnen der Karte, kein erfundener Verlauf. Ein Klick springt zum Raum. Alte Objektkartentypen bleiben kompatibel. Statischer Export liefert zwei entsprechende SVG-Kartentypen ohne zusätzlichen Dateiupload für die zweite Karte.

### 3. Echte lokale WebGL-Ansicht als Grundlage für eine hochwertige Gebäudedarstellung
- Native HA-Karte nutzt Three.js r180 mit WebGL2; dieselbe validierte Bauteilgeometrie statt zweitem thermischem Modell. Beleuchtung, Schatten, illustrative Bodenmaterialien, transparente Fenster, sichtbare Wandstärken und realer Tiefentest. Direkte 3D-Wärmepfeile, Sensorstatus in gelb/rot, Kontakt-/Lüfter-Bewegung, reduzierte Bewegung nach Systempräferenz. Bis Faktor 2 Pixeldichte für scharfe Darstellung; bei fehlendem WebGL oder Kontextverlust bleibt eine interaktive SVG-Ansicht verfügbar (optional renderer: svg).
- Warum: Bedienung und Darstellung vom technischen Editor entkoppeln. Materialien sind illustrativ, keine Fototexturen oder automatisch erfundene Möbel; kein Anspruch auf fotorealistische Cabane-Qualität. Keine externe Laufzeitverbindung; drei unveränderte offizielle MIT-Vendor-Dateien, zusätzliche Prüfsummen und strikte Datenschutzprüfung. Native Szene und statischer Export bleiben lesend.

### 4. Native Kartenregistrierung und Marketplace-Updates
- Beide nativen Karten werden über die HA-Frontend-API automatisch geladen und beim Entladen abgemeldet. Cache-Version aus tatsächlichem HA-Manifest, keine manuelle Ressourcenpflege. Alte manuell registrierte native Ressource kann bewusst entfernt werden; keine Änderung fremder Dashboards.
- Testintegration erhält eine nummerierte GitHub-Vorabversion (Tag identisch zum Manifest). In HA Marketplace Vorabversionen einbeziehen und Informationen aktualisieren; HA verwaltet Update-Entität und Neustart-Reparatur. Bei Update den Core-Neustart bewusst ausführen, anschließend Browser neu laden. Keine automatische Installation, keine Änderung an der eigentlichen HA-Instanz durch dieses Release.

### 5. Qualität und Stable-Roadmap
- Neue reale Chromium-Prüfungen für direktes Rechteck/Polygon-Zeichnen, echte native Zwei-Karten-Ansicht, WebGL-Kamera/Raycast/Touch/Pixeldichte, Raumfokus, Aktivitätsfeed, Wärmepfeile und Rückfall. Neu: HA-Frontend-Registrierungsprüfung mit Lade-, Versions- und Entladefällen. Modell und HA-Admin-Schutz bleiben wie zuvor; weiterhin keine Steuerbefehle.
- Für Stable geplant: 24-Stunden-Zeitleiste mit historischen tatsächlichen Heiz-, Lüftungs-, Kontakt-, Rollladen-, Licht-, Wetter- und Sonnenzuständen; noch keine Recorder-Historie in diesem Stand.
- Keine Stable- oder Beta-Promotion; reale HA-Praxisabnahme weiterhin erforderlich.

## 1.1.7 – Developer-Stand, 27.12.2026 (HA-Anleitung)

- Die Anleitung im Planer und die Installationsdokumentation unterscheiden native Live-Karte ohne Dateiupload und manuell exportierte Karte. Der File Editor zeigt /config/ häufig als homeassistant/ an; der manuelle Export erhält einen eigenen Ordner www/community/thermobuilder-manual/ mit passender /local/community/thermobuilder-manual/thermoplan-card.js-Ressource. So werden keine automatisch verwalteten Kartenordner überschrieben. Vorhandene Ressourcen bleiben gültig. Keine Änderung der Berechnung oder des Modells.

## 1.1.6 - Developer-Stand, 27.12.2026 (HA-Panel)

### Home Assistant – volle verfügbare Panelhöhe
- Im tatsächlichen HA-Panel waren 15 % der verfügbaren Höhe ungenutzt (85-vh-Mindesthöhe bei automatisch dimensioniertem HA-Elterncontainer). Die Einbettung nutzt jetzt die volle verbleibende sichtbare Fläche; eventuelle Kopfzeilen und dynamische mobile Viewports werden berücksichtigt, der Iframe kann intern scrollen.
- Browser-Regression mit 955/700 px Desktop- und 640 px mobilem Viewport, mit und ohne Kopfzeile: Unterkante stimmt überein. C25-Sicherheits-/Nachrichtenprüfungen erfolgreich. Keine Veränderung an Projektformat, Berechnung, Sensorzuordnung oder gespeicherten Modellen.
- Für den vorläufigen HA-Test die Integration aktualisieren und die Seitenansicht nach dem ggf. nötigen HA-Core-Neustart neu laden. Keine Stable-Freigabe; weitere HA-Praxistests bleiben offen.

### Schlanke Freigaben und messbare Qualität
- Testdateien sowie die Prüf- und Promotion-Werkzeuge bleiben auf developer. Der Freigabeprozess prüft den exakt eingefrorenen Beta-/Stable-Kandidaten mit den passenden Tests aus dem eingefrorenen Developer-Stand in einem temporären Verzeichnis. Keine Tests im auslieferbaren Branch-Baum; von den bestehenden Beta-/Stable-Branchspitzen werden ausschließlich Testdateien entfernt, nicht aus alten Tags oder Historie. Kein ungeprüfter Codewechsel.
- GitHub CI protokolliert je Test und Testgruppe die Laufzeit, Gesamtzeit und fünf langsamste Tests. Vergleichsstart: vorheriger CI-Lauf 86 s; Warnziele 180 s für die Vollprüfung und 30 s pro Test (kein Weglassen von Tests). Beim isolierten QA-Teilstand scheiterte ein bestehender Kanalwechseltest zuerst am Start des Zielkanals; unveränderter Einzeltest und wiederholte Vollprüfung bestanden. Ursache nicht abschließend bestätigt.
- Datenschutzprüfung vor Freigabe: bekannte private Dateipfade, Schlüssel/Token, private URLs/IPs, personenbezogene Pfade/E-Mails, nicht überprüfte HA-Entity-Literale und unbekannte Binärdateien; verifizierte Vendor-Dateien separat. Mögliche Treffer nur als Kategorie/Pfad-ID, nie den Wert ausgeben. Ergänzende manuelle Prüfung bleibt notwendig. Keine Nutzerdaten in Git.

## 1.1.5 - Developer-Stand, 27.12.2026 (D26–D30)

### D26 – Maßstäbliche Grundrissvorlage
- Im 2D-Grundriss lokale JPEG-, PNG-, WebP- oder PDF-Datei (bis 25 MB) wählen, bei PDF die Seitenzahl bestimmen. Ausschließlich im Browser mit lokal mitgeliefertem PDF.js 6.5.438 gerastert; 202 geprüfte Vendor-Dateien (4.893.864 Bytes), keine externen Dienste. SVG und unzulässige Bildinhalte werden abgewiesen. Komprimiertes JPEG, Deckkraft (Start 25 %), Position, Drehung, Sichtbarkeit und Entfernen. Zwei Bildpunkte setzen und die tatsächliche lichte Strecke eingeben; optional horizontal/vertikal ausrichten. Keine Veränderung der Raumabmessungen oder Heizlast durch die Kalibrierung. Die Vorlage bleibt Teil des Projekt-JSON, auch beim ausdrücklichen Speichern in HA; statischer Kartenexport enthält sie nicht und die native Dashboardkarte zeigt sie nicht an.
- Warum: vorhandene Grundrisse abzeichnen, ohne Wandmittelachsen oder ungenaue PDF-Maße als echte Innenmaße zu übernehmen. Erst bewusst kalibrieren. Projektformat 4 beim ersten Import, keine automatische Migration beim Laden. Bei älteren Kanälen vorher gesicherten Stand verwenden.

### D27 – Projektverwaltung und sichere Wiederherstellung
- Benannte, geschützte Sicherungspunkte (max. 8); begrenzter automatischer Verlauf (max. 12 und 700.000 Zeichen Verlauf), JSON-Export, kontrollierte Wiederherstellung und Prüfung vor Import. Geschützte Punkte werden nicht still gelöscht. Speicherfehler, defekte Daten, konkurrierende Tabs und fehlende Bestätigung beim Speichern werden sichtbar behandelt; vor Kanalwechsel Sicherung anlegen, bei Platzmangel explizit als Datei exportieren. Keine automatische Übertragung eines privaten Projekts zwischen Kanälen. HA-Sicherungspunkte sind sitzungsbezogen.
- Warum: Aufmaß und Bearbeitungsstände sollen bei Update, Formatwechsel, Browserproblemen und Bedienfehlern nicht unbemerkt verloren gehen.

### D28 – Excel- und PDF-Berichte
- Echte .xlsx-Arbeitsmappe mit sieben strukturierten Tabellen (u. a. Räume, Bauteile, Heizkörper, hydraulische Auslegung, Annahmen) und paginierter PDF-Bericht A4 quer. Normlast, Simulation und HA-Live-Werte ausdrücklich getrennt; unbekannte Live-Werte bleiben leer, keine erfundenen Messwerte oder HA-Entity-IDs. Keine Formelinjektion, kein externer Exportdienst. Berechnete stationäre Modellwerte, kein zertifizierter Nachweis.
- Warum: Berechnungsstand nachvollziehbar und unabhängig vom Planner weitergeben oder auswerten.

### D29 – Kamera, Touch und räumliche Darstellung
- Sieben Voreinstellungen (Innen, Außen, Draufsicht, Nord, Ost, Süd, West), Tastenkürzel 1–7, Leisten ein-/ausblenden mit [ und ], sanftes Einpassen, Touch-Drehen/Verschieben/Pinch-Zoom. Unteransicht bleibt ausgeschlossen. Verbesserte analytische Verdeckung für Fenster, Kontakte, Heizkörper und Lüftung. SVG bleibt bewusst erhalten; kein allgemeiner 3D-Z-Puffer, HUD und modellierte Pfeile bleiben Overlays. Kamerawechsel beeinflussen die berechnete Last nicht.
- Warum: gezielt Bauteile bearbeiten und den Raum zuverlässig aus sinnvollen Perspektiven beurteilen, ohne unkontrollierten Renderer-Umbau.

### D30 – Qualitätssicherung und Release-Kanäle
- Isolierter Build aus sauber eingechecktem Code, reproduzierbare lokale/HA-Artefakte, SHA256-Prüfung aller mitgelieferten PDF.js-Dateien, JavaScript-/Browser-/Update- und Backend-Prüfungen. Keine Benutzerdaten im Prüfstand. Promotion-Werkzeug prüft exakten eingefrorenen Quellcommit und Branch-Abstammung; zukünftige Dev-Änderungen werden nicht versehentlich Stable. GitHub Actions mit festen offiziellen Action-Revisionen und nur Lese-Berechtigung, keine automatische Veröffentlichung.
- Warum: insbesondere Kanalwechsel, neue Speicherversionen, Datenschutz und reale UI-Funktionen regelmäßig regressionsprüfen.

**Prüfstatus:** Einzelprüfungen vorher erfolgreich: PDF-Raster 2.200 × 1.742 px, nicht leer, 4 m Referenzstrecke, Raumgeometrie unverändert und nach Neuladen erhalten; synthetische XLSX/PDF in Edge heruntergeladen (43.454 / 39.485 Bytes), sieben Tabellen und acht PDF-Seiten separat geprüft; Projekt-Sicherungspunkt 4 m → 5 m → Wiederherstellung 4 m mit unveränderter Last; echte Touch- und Verdeckungstests. Zusammenführung überlappender D26–D29-Änderungen im isolierten Entwicklungsworktree. Endprüfung des Gesamtstands (Code-Commit 17fa06e): 34 JavaScript-Testdateien, 2 echte isolierte Chromium-Browsertests, 4 reale Git/HTTP-Update-/Kanalwechseltests erfolgreich. Alle 202 PDF.js-Dateien per SHA256 bytegenau bestätigt. Lokale/HA-HTML identisch (SHA256 d20a3bdb0997dbb39ca7770235bf753d26f40b4ffcc96b3475981ceef433c1a0). Python 3.12.16 separat auf einem isolierten Prüfcomputer: Syntax und 9 Testdateien (16 Prüfgruppen) erfolgreich. Kein pauschaler Stable-Freigabenachweis: kombinierter GitHub-CI-Lauf steht noch aus. Produktive HA-Installation und Anwenderabnahme noch offen. Beta 1.1.0 und Stable 1.0.0 bleiben unverändert.

## 1.1.4 - Developer-Stand, 27.12.2026 (C21–C22)

### C21 – Fenster- und Türkontaktsensoren
- Fenster, Balkon- und Innentüren erhalten optional einen binary_sensor. Im Inspektor HA-Kontaktsensor, Scharnierseite (von innen) und Öffnungsrichtung auswählen; im HA-Live-Modus zeigen 2D und 3D den bestätigten offenen/geschlossenen Flügel, Übergang ca. 0,35 s. Der beispielhafte Winkel (54°) ist schematisch; ein Kontakt meldet keinen gemessenen Winkel. Bei reduzierter Bewegung ohne Animation.
- Gelber Rahmen/Status bei fehlender Zuordnung, roter Rahmen/Status mit Ursache bei zugeordnetem, aber fehlendem/offline/unplausiblem Wert. Keine erfundene geschlossene Position im Fehlerfall. Textstatus neben der Visualisierung; im Offline-Modus keine HA-Warnfärbung. Keine Schaltbefehle und keine automatische Heizlaständerung durch Fensterkontakt.
- Warum: Lüftungszustände tatsächlich sichtbar machen und eine unterbrochene Sensorverbindung nicht mit einem geschlossenen Fenster verwechseln.

### C22 – Dezentrale Lüftungsgeräte
- Eigenes verschiebbares Wandbauteil mit Abmessungen, Position und schematischem Rotor. In der Palette/Quick-Add Lüftung auswählen, passendes Wandsegment, freien Abstand und Höhe einstellen. Optional fan/switch/binary_sensor Betriebszustand, separate Richtungs-Entität (sensor mit Zustand supply/exhaust), alternativ ausdrücklich feste Richtung, und optional sensor für Lufttemperatur. Bestätigtes An → Rotoranimation; Luftfluss nur bei bestätigter bzw. fest konfigurierter Richtung. Aus → Stillstand. Ein- und Ausströmung getrennt; gemeldeter Wechsel verändert Richtung. Gültige Lufttemperatur blau (−10 °C) bis rot (40 °C), ohne zugeordneten Temperaturwert neutral. Fehlende Hauptzuordnung gelb; vorhandener fehlerhafter/ungültiger Betriebs-, Richtungs- oder Temperatursensor rot und keine vorgetäuschte Live-Bewegung. Status zusätzlich ausgeschrieben, reduzierte Bewegung unterstützt.
- Warum: Dezentrale Lüftung soll im Grundriss und HA-Dashboard verständlich sichtbar sein. Animation zeigt kein gemessenes Drehmoment, keine Drehzahl oder Strömungsgeschwindigkeit. Lüftungsbauteil ist rein visuell, zieht keine Wandfläche ab und zählt nicht als zusätzliche Heizlast; thermischer Luftwechsel und Wärmerückgewinnung bleiben in den C-unabhängigen B16-Raumprofilen gepflegt. Keine Doppelzählung, keine automatische Luftstrom-/WRG-Messbilanz.

**Projektformat und Sicherheit:** Neue optionale Felder contactSensor, hinge, openDirection, ventStatus, ventDirectionSensor, ventDirection, ventTempSensor und Typ ventilation benötigen Format 4. Unveränderte Altprojekte werden nicht beim Laden migriert. Der erste erfolgreiche neue Bearbeitungsschritt sichert den vorherigen Formatstand zum Export; Vorlage/Kopie übernimmt Geometrie und Scharnier/Richtung, niemals örtliche Entity-Verknüpfungen. Keine Daten aus realen Geräten im Repository. HA Live-Status wird nur während der Sitzung ausgewertet, nicht im Projekt gespeichert. Die native Karte und das HA-Panel bleiben rein lesend gegenüber Geräten.

**Tests:** C21/C22 inklusive 2D/3D-Zustand, 0,35-s-Wechsel, reduzierte Bewegung, Kennzeichnung ohne falsche Werte, Richtungswechsel, Farbgebung, rein visuelles Bauteil ohne geänderte Wärmeberechnung, Vorlagen und tatsächliche UI-Bindung. Zusammenführung überlappender Format-/Inspektor-/3D-Änderungen unter Erhalt der C20/C23/C24/C25-Funktionen; Tests im Gesamtstand: 26 JavaScript-Testdateien, 15 Python-Prüfgruppen und alle vier isolierten Update-/Kanalwechseltests bestanden. Echter Browser mit neutraler HA-Simulation: Fenster offen (schematisch) + Zuluft 12 °C → Fenster geschlossen + Abluft 28 °C → Lüfter aus → beide Sensoren offline (zwei rote Bauteile, ungebundene Tür gelb, keine Flügel-/Rotoranimation), beide Ansichten korrekt, modellierte Last unverändert 678 W. Python-Quellsyntax geprüft; lokale und HA-HTML-Ausgabe identisch. Tatsächlicher HA-Produktivtest und Installationsfreigabe bleiben ausstehend. Beta 1.1.0 und Stable 1.0.0 bleiben unverändert.

## 1.1.3 - Developer-Stand, 27.12.2026 (C20, C23–C25)

### C20 – Einheitliche HA-Live-Zuordnung
- Raum-Ist, Thermostat-Ist, HA-Soll (separater Sensor oder climate-Attribut temperature), relative Luftfeuchte und Außentemperatur. In HA schlägt der Admin-Editor Entity-IDs mit Namen vor; offline bleibt manuelle Eingabe möglich. Celsius/Fahrenheit werden korrekt umgerechnet; fehlende/falsche Einheiten, unbekannte/offline bzw. unplausible Werte ergeben keinen Zahlenwert. Status mit Text und Farbe; keine falsche Null und kein stiller Ersatz echter Live-Werte durch Normtemperaturen. Norm- und Simulationsdaten bleiben unverändert.
- Warum: Raumfühler und Thermostat messen an unterschiedlichen Stellen; Soll, Ist und relative Feuchte sind getrennte Größen. Die HA-Karte und das HA-Panel nutzen dieselbe Dateninterpretation, der Backend-Sensor prüft Einheiten und Gültigkeit entsprechend. Nur zugeordnete Messwerte werden an den Editor übergeben; zusätzlich begrenzte Entity-ID-/Namens-/Einheiten-Vorschläge für Admins, keine vollständigen Zustandsdaten. Die Anzeige liest ausschließlich, es gibt keine Steuerbefehle.

### C23 – Gerichtete Wärmeströme
- Separater Schalter Pfeile (auch ohne flächige Wärmefärbung); tatsächliche Richtung heiß → kalt anhand des berechneten, vorzeichenbehafteten Q in W. Orange Wärmeverlust, blau Wärmegewinn, gemeinsame Wand-/Öffnungsflächen nur einmal, Decke/Boden mit Blickrichtungssymbol ⊙/⊗. Unbekannte oder null Wärmeströme werden nicht erfunden. Fokus zeigt nur relevante Flächen.
- Warum: Der Richtungspfeil macht die bereits vorhandene Energiebilanz anschaulich; kein gemessener Wärmestrom, keine CFD-Strömung oder Echtzeit-Wärmebildkamera. Pfeillängen qualitativ skaliert, Zahlenwert ist maßgeblich.

### C24 – Temperaturverlauf und vorsichtige Fortrechnung
- Nur in laufender HA-Sitzung, kein Recorder-Zugriff, kein Speichern oder Übertragen. Messpunkte aus gültigen HA-Zuständen mit Zeitstempel; Sollwert/Feuchte im Status, getrennte Raum-/Thermostatkurven und Differenz mit Zeitabgleich. Kein künstliches Nachfüllen oder Wiederholen fehlender Messpunkte, keine Verbindung über große Messlücken. Aktuell 20 Minuten lineare Fortschreibung nur bei mindestens fünf gültigen HA-Zeitstempeln, mindestens 20 Minuten Spannweite, höchstens zehn Minuten Abstand/frischer letzter Wert, konsistentem Trend und ohne große Sprünge.
- Warum: Eine Sensorabweichung muss nicht zwingend einen Kalibrierfehler bedeuten. Trend ist nur kurzfristige mathematische Fortsetzung, keine physikalische Temperaturvorhersage; Heizungsbetrieb, Wetter und Lüftung können sich ändern. Keine automatische Kalibrierung.

### C25 – Native, dynamische Home-Assistant-Karte
- Integration stellt Editor-Panel und native Dashboardkarte bereit. Ressource /thermobuilder-assets/native-card.js als JavaScript-Modul im HA-Dashboard registrieren; type: custom:thermobuilder-live-card. Karte liest das zuletzt in HA gespeicherte Modell über Admin-WebSocket; aktualisiert bei Revision/Refresh (spätestens nach einer Minute), ohne erneuten JSON-/JS-Export. Live-Werte direkt vom HA-Frontend. Die bisherige statisch exportierte Karte bleibt verfügbar. Panel nimmt nur Nachrichten des eigenen Iframes und Origins an, Admin-Prüfung vor Mapping, Laden und Speichern; revisionsgebundener Konfliktschutz bleibt bestehen.
- Warum: Eine echte Dashboardkarte soll dem gespeicherten Grundriss folgen, statt eine private Kopie im JavaScript zu enthalten. Anmeldung als HA-Administrator erforderlich; keine neuen Ports, API-Tokens, Netzwerkfreigaben, externen Dienste oder Heizungssteuerung. Tatsächliche HA-Installation bleibt separat zu prüfen. Anleitung: docs/ha-installation.md.

**Tests:** Reale Browserprüfung mit synthetischer HA-Instanz: 21 °C Raum, 20 °C Thermostat, 22 °C HA-Soll, 51 % Feuchte, 642 W Modellleistung; Sensor offline → Raumwert, Wärmebedarf und Pfeile unbekannt/ausgeblendet, Wiederverbindung korrekt. Editor speichert eine geänderte neutrale Raumbezeichnung; Dashboard aktualisiert den gespeicherten Revisionsstand. JS-Modell-/UI-Regressionen, C20-Status, C23-Richtungs-/Geometrietests, C24-Trendgrenzen und C25-Admin-/Origin-/Read-only-WebSocket-Test bestanden. 25 JavaScript-Testdateien, 14 Python-Prüfgruppen und alle vier isolierten Update-/Kanalwechseltests bestanden; Python-Quellsyntax geprüft. Kein produktives HA, keine reale Wohnung, keine Geräte verändert. Beta 1.1.0 und Stable 1.0.0 bleiben unverändert.

## 1.1.2 - Developer-Stand, 27.12.2026 (B16–B19)

### B16 – Getrennte Lüftungswärmeverluste
- Je beheiztem Raum zwischen bisherigem Gesamtluftwechsel und getrenntem Profil auswählen. Infiltration und zeitgemittelte Fensterlüftung in 1/h, mechanischer Außenluftvolumenstrom in m³/h, effektive sensible Wärmerückgewinnung in %. Optional getrennte Norm-/Ist-Profile. Berechnung Q = 0,34 × ΔT × (V × (n_inf + n_Fenster) + V̇_mech × (1 − η/100)); die drei Wärmeverluste separat in Tabelle und CSV.
- Warum: der mechanische Luftstrom mit Rückgewinnung darf nicht als zusätzlicher unverminderter Gesamtluftwechsel erscheinen. Beim erstmaligen Umschalten wird der alte Luftwechsel zunächst vollständig als Infiltration übernommen, die anderen Anteile sind null. Den Wert bewusst aufteilen. Im einfachen Modus bleibt die bisherige Rechnung gültig. Nicht Zu- und Abluft desselben Geräts addieren, Ersatzluft nicht doppelt berücksichtigen. Keine gemessenen Luftströme, Feuchte- oder Druckbilanz; HA-Istprofil ist eine ausdrücklich gekennzeichnete Annahme.

### B17 – Heizkörper-Referenzdaten und separate Lüfterkennlinie
- Produktbezogener PURMO-Compact-Referenzkatalog (Datenblatt 2016, S. 11 und 28) für Typ 11, 21S, 22 und 33 in den dort hinterlegten Höhen. Angabe pro laufendem Meter bei 75/65/20 °C, automatische Umrechnung auf die aktuelle Länge zwischen 0,40 und 3,00 m; QN und Exponent n bleiben manuell editierbar.
- Zusätzlich optionaler aktiver Lüfter mit eigener zusätzlicher Normleistung, Exponent und Quellenfeld. Bei Änderung der Heizkörpergeometrie auf erforderliche erneute Übernahme der Referenz hinweisen. Keine pauschale erfundene Leistungssteigerung. Referenzdaten sind nicht auf alle Hersteller übertragbar.
- Warum: Referenzleistung und ein eigenständiger Zusatzwärmestrom lassen sich nachvollziehbar darstellen statt eines starren Zuschlags. Berechnete Heizkörperleistung bleibt von der Heizlast und real gemessener Leistung getrennt.

### B18 – Hydraulischer Abgleich einschließlich Eclipse
- Norm-Heizlast entsprechend rechnerischer Leistung auf mehrere Heizkörper eines Raums verteilen. Volumenstrom aus zugeordneter Leistung und gewählter Spreizung, V̇ = Q/(1,163 × ΔT) l/h. Kapazitätsgrenzen, fehlende oder unplausible Werte deutlich kennzeichnen. Für klassische Ventile kv aus eingegebenem Differenzdruck und berechnetem Volumenstrom bestimmen; eine eigene, verifizierte Kennlinientabelle kann die kleinste ausreichende Voreinstellung liefern. Übermaß bzw. nicht ausreichende Einstellungen werden ausgewiesen.
- Druckunabhängige Ventile besitzen ein eigenes Verfahren anhand Durchfluss-/Druckbereich-Tabelle statt kv-Formel. IMI Heimeier Eclipse Standard 10–150 l/h als dokumentierte Referenz (Herstellerdatenblatt S. 2, 5, 6, [Quelle](https://assets.imi-hydronic.com/Documents/Catalogues/German_Int/PDF_low/Eclipse_IN_DE_lq.pdf)). Ganze Skalenteilungen 1–15; stufenloses Zwischenmaß möglich. Herstellerbedingungen: 10 kPa Mindestdruck unter 100 l/h, konservativ 15 kPa ab 100 l/h, max. 60 kPa; xp ≤ 2 K, bis 90 l/h xp ≤ 1 K. Keine Übertragung auf Eclipse 300 oder andere Ventileinsätze. Ohne bekannten zulässigen Differenzdruck wird keine bestätigte Einstellung ausgegeben. Beim Kopieren eines Heizkörpers wird seine Kennlinie übernommen, nicht der ortsgebundene Druck.
- Warum: genau wie bei der praktischen Einstellung von Eclipse kann der gewünschte Volumenstrom nicht allein aus einer beliebigen Ventilposition abgeleitet werden. Die Auslegung ist eine Planungshilfe, keine vollständige Rohrnetz-/Pumpenauslegung und kein automatischer Eingriff am Thermostat. Herstellerkennlinien und tatsächliche Differenzdrücke sind vor der Anwendung zu prüfen.

### B19 – Heizkurven-Simulator
- Veränderbare Außentemperatur, gewünschte Spreizung und maximal zulässiger Vorlauf. Die rechnerische Raumlast wird aus dem vollständigen Gebäudemodell bei der gewählten Außentemperatur neu berechnet. Minimum-Vorlauf je Raum per monotoner Suche unter Verwendung tatsächlicher Heizkörperdaten und optionaler Lüfterkennlinie; höchste erforderliche Temperatur und begrenzender Raum werden angezeigt. Unzureichende Heizflächen, maximale Vorlauftemperatur oder fehlende Werte führen zu klarer Meldung, nicht zu einem fiktiven Ergebnis. Simulation speichert keine Heizungssteuerbefehle.
- Warum: Die nötige Heizkurve orientiert sich am ungünstigsten Raum statt der Durchschnittsleistung. Konstante Spreizung und arithmetische mittlere Übertemperatur sind Modellannahmen; kein dynamisches Regelungsmuster, kein vollständiger hydraulischer Abgleich und keine direkte HA-Steuerung.

**Integration und Tests:** Alle 21 JavaScript-Testdateien und 13 Python-Modelltestgruppen bestanden; inklusive bestehender Geometrie, Projektformat, Undo/Redo, UI-Ereignissen und kombiniertem B-Modell mit 657,3 W und identischem Ergebnis in Python, Heizkurve verwendet dieselbe Last. Beim Zusammenführen zunächst fehlerhafter Funktions-Gültigkeitsbereich in der Lüftungsberechnung; vor der Freigabe korrigiert und alle Tests erneut erfolgreich ausgeführt. Vier isolierte Update-/Server-Tests bestanden (inklusive Stable → Beta → Dev → Stable und getrenntem Projektspeicher). Echter Browser-Praxistest im neutralen Beispiel: mechanisch 40 m³/h, WRG 75 % ergibt 102 W bei ΔT 30 K; Typ 33 mit 600 × 1000 mm liefert QN 2356 W; berechneter Zielstrom 99,3 l/h, Eclipse-Stufe 10 erst nach Eingabe von 20 kPa bestätigt. Heizkurvensimulation angezeigt; Reload erhält 1155 W Heizlast, Lüftung und Migrationssicherung. Lokale und HA-HTML-Ausgabe identisch. Projektformat 4 bleibt bestehen; bisherige Daten werden nicht beim Laden geändert. HA-Installation und Live-Geräte nicht verändert oder getestet. Stable 1.0.0 und Beta 1.1.0 unverändert.

## 1.1.1 - Developer-Stand, 27.12.2026 (B11–B15)

### B11 – U-Wert-Bibliothek und Schichtaufbau
- Baualterswerte für Ein-/Zweifamilienhäuser und Mehrfamilienhäuser, Außenwand, Dach/oberste Geschossdecke, Kellerdecke/Fußboden und Fenster aus verlinkter IWU-Studie (Modellannahmen, keine gemessenen oder normativen Werte). Glas-/Rahmenbeispiele mit Quelle; selbst eingegebene Materialien, λ, Dicken in cm und innere/äußere Wärmeübergangswiderstände. Berechnung U = 1/(Rsi + Σd/λ + Rse), Anzeige der Einzelwiderstände und Kontrolle der Grenzen.
- Warum: statt geschätzter U-Werte blind einzutragen lassen sich Annahmen dokumentieren und beibehalten; der berechnete Zahlenwert wird ausdrücklich übernommen, Geometrie und bestehende manuelle Werte werden nicht ungefragt verändert. Manuelle Nachkorrektur markiert die frühere Herkunft als veraltet. Gemeinsame Wand-U-Werte bleiben synchronisiert. Baualterswerte gelten für den ursprünglichen Modellzustand, nicht jeden einzelnen Altbau.

### B12 – Fenster mit mehreren Glasflächen
- Einzelne Scheiben im Außenrahmen platzieren, horizontal/vertikal mit einer angegebenen Pfosten-/Sprossenbreite teilen, Glasfläche, Ug und Ψ je Scheibe bearbeiten. Die verbleibende Fläche ist Rahmen/Profil; Uw folgt Σ(Ag·Ug) + Af·Uf + Σ(lg·Ψ), geteilt durch Gesamtfläche. Glas-/Rahmenflächen, Randlängen und Beiträge werden dargestellt; Glasflächen erscheinen einzeln in der 3D-Ansicht.
- Warum: Verbundfenster, Balkontüren und Pfosten lassen sich mit echten Teilmaßen bewerten, ohne pauschale Glasanteile oder doppelte Wandöffnungen. Überlappungen, zu schmale Profile und unmögliche Maße werden abgelehnt. Gruppenbreiten und Vorlagenspiegelung bleiben unterstützt. Bei Umstellung auf manuelles Uw bleibt der letzte berechnete Gesamtwert erhalten. Auf geteilten Gegenreferenz-Wandabschnitten geht der Gesamt-U anteilig ein (keine exakte Profilaufteilung pro Referenz).

### B13 – Rollladenkasten passend zur Fenstergruppe
- Über der höchsten Öffnung ein passendes Bauteil über die Gesamtbreite einsetzen oder exakt passenden Kasten wiederverwenden, mit Gruppe koppeln, Wandfläche einmal abziehen. Kollisionen, Wandanschlüsse, Höhen- und Maßsperren werden vor einer Änderung kontrolliert. Optionaler Wärmewiderstandsrechner mit Rmaterial, Rsi und Rse; Hersteller-U weiterhin direkt nutzbar.
- Warum: die separate Wärmebrücke wird nicht mehr als normaler Wandteil mitgerechnet. Der Widerstandsrechner ist eine ebene Modellnäherung, kein Luftdichtheits-/Hohlraum- oder Wärmebrückengutachten. Nicht zur gewählten Widerstandsannahme passende Herstellerwerte werden nicht still geändert.

### B14 – Thermische Referenzbereiche
- Dachboden, Keller, Treppenhaus und weitere Referenzbereiche können ohne zusätzliche Grundrissfläche separat angelegt und Wänden, Decken oder Böden zugeordnet werden. Norm-/Ist-Temperaturen können fest eingegeben, im HA-Live-Modus aus einem tatsächlich zugeordneten Sensor gelesen oder aus den verbundenen Bauteilen und einem ausdrücklich eingegebenen Wärmeverlustkoeffizienten zum Außenbereich berechnet werden. Fehlende/ungültige Messwerte bleiben leer; keine stillschweigende Sensorersetzung. Eine Bilanzzone hat keine eigene Heizlast oder Fläche.
- Warum: Wärmeabgabe an unbeheizte Zonen ist nicht automatisch gleich der Wärmeabgabe nach draußen. Die stationäre Bilanz berücksichtigt die tatsächlichen Nettoflächen, aber keine Speicherwirkung, solaren Gewinne oder dynamische Lüftung. Das Löschen noch verwendeter Referenzbereiche wird verhindert.

### B15 – Unterschiedlich gedämmte Teilflächen
- Rechteckige Teilflächen an Wand, Boden oder Decke mit unterschiedlichen U-Werten, Lage und Abmessungen sowie farblicher 2D-Darstellung und eigener Wärmestromzeile. Öffnungen werden innerhalb der Teilflächen abgezogen; Restfläche erhält den Basis-U-Wert. Beispiel: 6 cm XPS am Rand einer Betondecke, Rest ungedämmt. Überschneidungen und außerhalb des Bauteils liegende Flächen werden abgelehnt.
- Warum: flächengemittelte Verluste werden berechnet, ohne zusätzliche Flächen zu erfinden. Gemeinsam genutzte Wände mit beidseitigen Teilflächen sind noch nicht unterstützt; der Planer blockiert sie ausdrücklich. Bei Wandkonturen mit Dämmteilflächen müssen diese vor Konturveränderung entfernt und anschließend neu zugeordnet werden. Keine automatische Wärmebrücken- oder Feuchteberechnung.

**Projektmigration und Tests:** Projektformate 1–3 werden unverändert geladen; erst eine erfolgreiche Nutzung neuer Daten hebt das Format auf 4. Das letzte Modell vor dem Wechsel wird lokal separat abgelegt, in der HA-Editor-Sitzung im Arbeitsspeicher; die Schaltfläche „Migrationssicherung“ ermöglicht den JSON-Export. Alte Leser werden nicht durch bloßes Ändern der Formatnummer kompatibel. Sicherung vor Kanalwechsel. Rückgängig/Wiederholen, kein ungeplanter Geometrieeingriff, keine tatsächlichen Nutzerdaten geändert. Alle 17 JavaScript-Dateien und neun Python-Modelltestgruppen bestanden, darunter generierte UI-Ereignisse und kombinierter Modellfall mit 463,5 W (Decken-Teilflächen 151,5 W, Fenster 66,6 W, Rollladenkasten 21,6 W). Unabhängiger echter Browser-Test B11: Beton 20 cm + XPS 6 cm ergibt U ≈ 0,500, Reload und manuelle Korrektur/Undo geprüft. HA-Panel-HTML identisch zum lokalen Build; reale HA-Installation noch nicht verifiziert. Stable und Beta unverändert.

## 1.0.19 - Developer-Stand, 26.12.2026

### Kamin, Schornstein und Versorgungsschacht entfernen
- Sonderzonen haben ganz oben in den Eigenschaften eine eigene Schaltfläche „Nur Sonderzone entfernen“, auch dann, wenn im Grundriss eine ihrer Wände statt der kleinen Grundfläche getroffen wird. Die gemeinsame Raum-Löschfunktion am unteren Ende der langen Eigenschaften war hierfür schlecht erreichbar. Die neue Aktion entfernt die ausgewählte Sonderzone und ausschließlich deren Bauteile; die bestehenden lichten Flächen der Nachbarräume bleiben absichtlich unverändert. Kein Browser-Bestätigungsdialog; Rückgängig/Wiederholen stellt den gesamten Projektstand wieder her.
- Für direkt berührende Rechteckräume gibt es optional „Entfernen und Fläche schließen“. Der Nutzer wählt ausdrücklich den Zielraum; die vollständige bisherige Sonderzonenfläche wird diesem Raum zugeschlagen. Der Planer berechnet die Vereinigungsfläche, führt zusammenhängende Wandabschnitte wieder zusammen und erhält vorhandene Wandwerte, Bauteilpositionen und Maßsperren. Bei über die ursprüngliche Außenkante herausragender Zone ist dies nicht zwangsläufig die historische Aussparung, deshalb wird die gesamte übernommene Fläche vorab angegeben und nicht automatisch verfüllt. Bei mehreren angrenzenden Räumen wird kein Eigentümer geraten. Nichtberührende Räume und freie Polygonräume werden bei dieser Wiederherstellungsoption nicht angeboten.
- Warum: Die Sonderzone ist von der beim Anbau ausgesparten Raumfläche getrennt gespeichert. Das reine Entfernen darf nicht versehentlich den Nachbarraum vergrößern. Eine ausdrücklich gewählte Flächenübernahme soll hingegen den Platz wieder nutzbar machen. Überlappungen, Wandmaßsperren und bestehende Wandöffnungen werden vor Änderung geprüft; Konflikte lassen das Projekt unverändert. Explizite thermische Referenzen auf eine entfernte Zone werden als feste Nachbartemperatur erhalten, statt auf eine nicht mehr vorhandene ID zu zeigen.

### Globaler Grundriss-Schutz
- Oben in der Werkzeugleiste gibt es „🔒 Grundriss sperren“. Damit werden alle Raumkonturen, Raumpositionen, Höhen, Wandstärken und die Raumanzahl eingefroren. Die zugehörigen Eingaben, Raum-Werkzeuge und geometrischen Ziehbewegungen sind deaktiviert. Die zugrunde liegende Geometrieprüfung verhindert auch indirekte Änderungen (z. B. Raumteile, Kopien, Verbindungen und Sonderzonen). Auswählen, Zoomen und Drehen bleibt möglich.
- Fenster, Türen, Rollladenkästen, Heizkörper und andere Bauteile lassen sich weiterhin hinzufügen, verschieben, gruppieren, entfernen und dimensionieren, sofern deren eigene Maßsperren und Kollisionsregeln erfüllt sind. Temperaturen und Materialwerte bleiben weiterhin editierbar. Der globale Schalter bleibt beim Rückgängig/Wiederholen aktiv; ältere Geometrieänderungen lassen sich erst nach ausdrücklichem Entsperren rückgängig machen.
- Warum: Nach Abschluss des Aufmaßes sollen sich beim Einrichten von Bauteilen keine Raummaße versehentlich mehr verändern. Die Sperre gilt für dieses Projekt und wird im Browser bzw. der Projekt-JSON gespeichert (optionales geometryLocked-Feld). Ältere Projekte sind zunächst ungesperrt; ältere Programmversionen ignorieren das zusätzliche Feld. Kein Projektformatwechsel.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Modell- und UI-Regression: Kamin und Schacht löschen, Löschschaltfläche bei Raum- und Wandselektion verfügbar, vollständiges Rückgängig, freistehende Zone entfernen, bei optionaler Übernahme einer innenliegenden 0,25 m² großen Aussparung Raumfläche 11,75 → 12,00 m² und vier Außenwände, Fensterposition/U-Wert unverändert, gesperrte Wand darf nicht verschwinden. Echter Edge-Test: 11,75 m² und Kamin vorhanden → nur Zone entfernen (11,75 m², keine Zone) → Rückgängig → Fläche schließen (12,00 m², 4 Wandsegmente, 2 Bauteile erhalten). Globale Sperre blockiert Raumhöhe, Wandstärke, Aufmaß, Geometrie-Ziehvorgänge, Löschen einer Sonderzone und ältere Geometrie-Historie; Bauteiländerungen und deren Rückgängig/Wiederholen funktionieren. Echter Edge-Test: Raumhöhe, Teilflächenbreite, Wandlänge, Wandstärke und Raum-Werkzeug deaktiviert; Fensterabstand 1,40 → 1,60 m bearbeitet, Raumfläche bleibt 12,00 m²; nach Neuladen Sperre und Fensterposition erhalten. Alle sechs Python-Modelltestgruppen bestanden, einschließlich Prüfung des booleschen Sperrfelds. Kein Projektformatwechsel, keine automatische Änderung des aktiven Nutzergrundrisses, keine tatsächliche HA-Installation.

## 1.0.18 - Developer-Stand, 26.12.2026

### Verlässliche Zentrierung von Bauteilgruppen
- Die Schaltfläche „Bauteil / Gruppe in Wandmitte zentrieren“ verschiebt die gesamte automatisch oder ausdrücklich verbundene Einheit, auch wenn die Gruppe für einzelne Positionsänderungen entsperrt ist. Maßgeblich für eine Fenstergruppe sind die Außenkanten ihrer Öffnungen; verbundene Rollladenkästen, Heizkörper und andere Zubehörteile behalten ihre relativen Abstände, selbst wenn sie überstehen. Bei einer reinen Objektgruppe zählt die Gesamtbreite.
- Warum: Der bisherige Befehl behandelte automatische Gruppen wie ein Einzelbauteil; bei einer fest verbundenen Gruppe konnte überstehendes Zubehör den Mittelpunkt verschieben. Auch das Raster konnte den Mittelpunkt beim Ziehen verhindern. Der geometrische Mittelpunkt erhält in der Nähe des Magneten Vorrang vor der Rasterteilung, damit gleiche Randabstände möglich bleiben. Bei nicht erreichbarer Wandmitte, Kollision, Querwand oder gesperrtem Maß bleibt die Gruppe unverändert. Die Aktion ist ein gemeinsamer Rückgängig-Schritt.

### Ziel-Länge bei zusammengesetzten Räumen
- Bei einer nach innen versetzten Wand wird jetzt die tatsächliche Vereinigungsfläche der Teilrechtecke geprüft. Falls ein überlappendes, bisher verdecktes Rechteck in den zu entfernenden Wandstreifen hineinragt, wird der Streifen aus der vollständigen Raumkontur ausgeschnitten und die verbleibende Fläche kompakt zusammengefasst.
- Warum: Das bisherige Verkleinern nur der unmittelbar anliegenden Rechtecke konnte überlappende Restflächen stehen lassen. Dadurch wurde das exakte Zielmaß abgelehnt oder eine unerwünschte zusätzliche Ecke erzeugt. Festgelegter Endpunkt, absolute Bauteilposition und Wandwerte werden weiterhin bewahrt; echte Konflikte mit Öffnungen, Nachbarräumen, Sonderzonen und Maßsperren werden nicht aufgelöst, sondern angezeigt. Keine automatische Projektmigration; die Korrektur wirkt nur bei einer neuen Maßänderung.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Reproduktion der überlappenden Teilfläche: Länge 4,00 → 3,80 m mit festem Wandende, Fläche 14,40 m², sechs Wandsegmente, vorhandene Tür bleibt an absoluter Position, U-Wert erhalten. Modell- und UI-Regressionsprüfungen für automatische, fixierte und entsperrte Gruppen, überstehenden Rollladen, geometrischen Mittelpunkt trotz 5-cm-Raster, Maßsperren und Rückgängig. Echter Edge-Test am neutralen Beispiel: Fenstergruppe 2,05 m breit auf 4,00 m Wand zentriert (Randabstände 0,975 m); Rückgängig; anschließend Ziel-Länge 3,80 m mit festem Wandende eingegeben. Fläche 15,00 → 14,40 m², sechs Wandsegmente, Fenster, Balkontür und Heizkörper bleiben exakt an ihren absoluten Positionen. Aktiver Nutzergrundriss unverändert; tatsächliche HA-Installation nicht getestet.

## 1.0.17 - Developer-Stand, 26.12.2026

### Heizkörper-Direktansicht aus der Außenansicht
- Wird ein Heizkörper im 2D-Grundriss oder in der Bauteilliste ausgewählt, wechselt die 3D-Kamera bei Bedarf automatisch von außen nach innen. Anschließend wird die Wand aus der Raumseite betrachtet und der ausgewählte Heizkörper hervorgehoben. Die Werkzeugleiste und der Ansichtsumschalter zeigen die Innenansicht synchron an.
- Warum: Die Außenansicht blendet Innenheizkörper bewusst aus. Zuvor blieb beim Fokussieren die Außenkamera aktiv, sodass nur die Fassadenfläche zu sehen war. Jetzt werden die bisherige Außenübersicht und die separate Innenübersicht gespeichert; beim ausdrücklichen Umschalten nach außen bleiben Heizkörper weiterhin unsichtbar und dieselbe Außenansicht wird wiederhergestellt. Fenster-/Wandfokus und obere Kameragrenze bleiben unverändert. Keine Änderung an Projektgeometrie, Heizlast, Stable/Beta oder HA-Installation.

### Raumteil anbauen, bestehende Türen und Fenster schützen
- Beim Platzieren eines Raumteils, per Ziehen aus der Palette oder über „+ Rechteck anbauen“, wird die neue Wandkontur zuerst berechnet. Vorhandene Bauteile und Wandmaterialien werden über ihre tatsächliche geometrische Lage auf die neuen Wandsegmente abgebildet. Weder Tür noch Fenster werden beim Anbau erzeugt oder auf eine andere physische Wand verschoben. Die ID bzw. der relative Wandabstand kann sich ändern, damit die reale Position erhalten bleibt; solche neu zugeordneten Maße werden als vorläufig markiert.
- Warum: Wand-IDs werden aus Richtung und Koordinaten sortiert. Ein Rechteck-Anbau konnte die Reihenfolge ändern, ohne die Zuordnung der vorhandenen Bauteile zu aktualisieren. So konnte eine vorhandene Tür an einem völlig falschen Wandsegment erscheinen. Ist eine Öffnung von der neuen Teilfläche vollständig bedeckt oder nicht mehr eindeutig auf einer verbleibenden Wand unterzubringen, wird der Anbau mit einem Hinweis abgelehnt, statt die Öffnung stillschweigend zu verschieben. Überlappungen mit anderen Räumen und Maßsperren werden ebenfalls geprüft. Bereits fehlerhaft angelegte Nutzergrundrisse werden nicht automatisch verändert.
- Drag-and-drop akzeptiert nur den intern begonnenen Werkzeugtyp derselben Palette. Fremder oder alter Text wie „door“ kann nicht versehentlich als Tür platziert werden.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. UI-Regression: Außenfenster fokussiert, Heizkörper per 2D-Mausereignis und Projektbaum ausgewählt; Innenansicht, korrekte Blickrichtung, unmaskierte hervorgehobene Heizkörperfläche, unveränderter Projektstand und exakte Wiederherstellung der Außenübersicht geprüft. Modellreproduktion: neue n0/n1-Wandnummerierung, Tür bleibt an absoluter Position, gleiche Anzahl und IDs, U-Wert erhalten; Anbau über einer Tür wird atomar abgelehnt. UI-Drop prüft unveränderte Bauteile und ignoriert fremde Tür-Text-Drops. Echte Edge-Tests am neutralen Beispiel: Außenansicht → Klick auf Heizkörper im 2D-Plan → sichtbarer Innenfokus; explizite Rückkehr nach außen blendet Heizkörper wieder aus. Raumteil per Drag-and-drop angefügt, Fläche 12,00 → 12,51 m², Tür bei X=2,80 bis 3,60 m und Y=0, Bauteilanzahl 3 unverändert. Aktiver Nutzergrundriss nicht verändert. Keine tatsächliche HA-Installation.

## 1.0.16 - Developer-Stand, 26.12.2026

### Gesamtbreite von Fenstergruppen
- Eine automatisch eingerastete oder ausdrücklich verbundene Fenster-/Türgruppe erhält bei Auswahl eines Mitglieds im Bereich „Verbundene Bauteile“ ein numerisches Gesamtbreitenfeld. Es misst von der ersten bis zur letzten Öffnung, nicht die Breite eines davorliegenden Heizkörpers oder überstehenden Rollladenkastens. Der wandanfangsseitige Gruppenrand bleibt unverändert. Die Einzelbreiten und relativen Zwischenräume werden proportional auf Zentimeter aufgeteilt; gemeinsam genutzte Kanten bleiben nahtlos und die Zielbreite wird exakt erreicht.
- Gemessene Rahmenbreiten, Glashöhe, Sohlhöhen und thermische Materialwerte bleiben erhalten; die Glasbreite und daraus abgeleitete Heizlast werden entsprechend neu berechnet. Verbundene Rollladenkästen passen sich an, andere verbundene Bauteile folgen mit ihrem Mittelpunkt und behalten ihre Größe. Nicht verknüpfte Bauteile werden nicht verändert. Breiten und Höhen können weiterhin einzeln eingegeben werden.
- Die Gesamtbreite kann als unabhängige Maßsperre fixiert werden. Eine automatische Gruppe wird dafür dauerhaft verbunden; weder Größenänderung noch das Lösen einzelner Gruppenmitglieder kann die gespeicherte Gesamtbreite unbemerkt verändern. Die Gruppe darf weiterhin gemeinsam verschoben werden. Die Sperre kann im selben Feld wieder gelöst werden.
- Standardmäßig berechnet die Glasflächeneingabe bei unverändertem Außenmaß eine einheitliche Rahmenbreite t aus (B − 2t) · (H − 2t) = A. Alle vier Seiten sind gleich breit, die gemessene Glasfläche bleibt exakt. Die Option lässt sich deaktivieren, um das bisherige Rahmenverhältnis zu erhalten. Einzelne Rahmenmaße bleiben weiterhin manuell veränderbar.
- Warum: zusammengehörende Fensterelemente konnten bisher nur einzeln in der Breite angepasst werden. Dabei entstanden unbeabsichtigte Lücken oder Überschneidungen. Die neue Eingabe hält die Gruppe beim Größenwechsel zusammen. Maßsperren, Wandgrenzen, Querwandanschlüsse, Kollisionen und zu kleine Glasflächen werden vor Übernahme geprüft; Konflikte ändern nichts am Projekt. Rückgängig/Wiederholen behandelt die Änderung atomar. Keine Projektmigration, keine Änderungen an Stable/Beta oder Home Assistant.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Modell- und UI-Regressionsprüfungen für automatische und feste Gruppen, exakte Zielbreite, erhaltene Rahmenmaße und Heizkörperbreite, gekoppelte Rollladenkästen, Verriegelungen, Kollisionen, Wandanschlüsse, Rückgängig/Wiederholen und persistente Gesamtbreitensperre. Echter Edge-Browsertest am neutralen Beispiel: Gesamtbreite 2,05 → 2,40 m, Fenster 1,20 → 1,40 m; Gesamtbreite fixiert; Glasfläche 1,00 m² bei 1,40 × 1,40 m Außenmaß ergibt vier Rahmenbreiten von 200 mm. Eingabe von 2,50 m bei aktiver Sperre abgelehnt; 2,40 m bleiben erhalten. Aktiver Nutzergrundriss unverändert; tatsächliche HA-Installation nicht getestet.

## 1.0.15 - Developer-Stand, 26.12.2026

### Teilweise gemeinsame Wände und Öffnungsgrenzen
- Die bisherige pauschale Sperre für Teilüberdeckungen entfällt. Bei aktiver Einrasthilfe kann ein Wandzug auch eine nur abschnittsweise angrenzende Gegenwand mitbewegen; so lassen sich lichte Raummaße über die Ziel-Länge ändern. Die gemeinsame Wandstärke und die Positionen von Bauteilen entlang der Wand bleiben dabei erhalten, Nachbarräume können ihr lichtes Maß ändern. Ohne Magnet ist getrennte Bearbeitung möglich. Sonderzonen werden nicht automatisch vergrößert oder verkleinert; tatsächliche Überlappungen, außerhalb liegende Bauteile und explizite Maßsperren verhindern weiterhin unzulässige Änderungen. Mehrere gleichzeitig zu ändernde Gegenwandsegmente im selben Raum bleiben bei nicht eindeutiger Topologie geschützt.
- Türen, Fenster und Balkontüren können nicht mehr in eine quer anschließende Trennwand geschoben werden. Die Sperrbereiche werden aus den tatsächlichen Gegenwand-Endpunkten und den Wandstärken berechnet; bei unbekannter Stärke gelten die bisherigen angezeigten Standardwerte. Beim Ziehen stoppt eine Öffnung oder Gruppe am letzten freien Abschnitt, unabhängig von der Einrasthilfe. Orange Markierungen zeigen die blockierten Abschnitte bei Auswahl. Neue Positions-/Maßeingaben und Geometrieänderungen, die eine Kollision verschlimmern, werden zurückgewiesen. Vorhandene importierte Überschneidungen bleiben sichtbar und korrigierbar; keine automatische Verschiebung.
- Warum: der Planer hatte Teilverbindungen wie eine starre Maßsperre behandelt, obwohl der Magnet eigentlich nur die Wandlage verknüpfen soll. Öffnungen konnten zudem in einen Wandanschluss ragen, weil bisher nur Wandenden und andere Bauteile geprüft wurden.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Reproduzierter neutraler Aufbau nach der sichtbaren Topologie: größerer Raum mit zwei nur teilweise angrenzenden Gegenräumen; Ziel-Länge in X und Y geändert, 15-cm- und 30-cm-Wandabstände erhalten, gesperrtes Nachbarmaß verhindert Änderung. Öffnungstest mit 20/25-cm-Querwänden: Tür stoppt beidseitig am freien Abschnitt, mit und ohne Magnet, auch bei großem Mauspositionssprung; numerische Kollision wird abgelehnt, Schnittstelle orange markiert und vorhandene Kollision gewarnt. Geöffneten Nutzergrundriss nur lesend geprüft, nicht verändert; Browser-Praxistest des neuen Stands am Nutzergrundriss steht aus. Kein Projektformatwechsel; keine Veränderung an bestehenden Plänen, Stable/Beta oder Home Assistant.

## 1.0.14 - Developer-Stand, 26.12.2026

### Kamin und Versorgungsschacht: eigenständige technische Symbole
- Der 2D-Grundriss zeigt die tatsächliche Kontur der Sonderzone dezent schraffiert: Kamin warmgrau mit K, Versorgungsschacht blaugrau mit S. Die vorherigen drei großen Raumtextzeilen entfallen. Name, Fläche und Referenztemperatur bleiben als Tooltip und im Eigenschaftenbereich verfügbar. Die Auswahl ist mit der hervorgehobenen Kontur erkennbar; Wandkanten bleiben anklickbar.
- Die Symbolfläche liegt über den Wandfüllungen, damit auch an einer kleinen Eck-Aussparung keine überstehenden Wandbänder oder Bezeichnungen die Innenfläche verdecken. Eine ausgewählte Sonderzonenwand erhält ein kompaktes Außenmaß statt mehrfacher, ineinanderliegender Maßketten. Im 3D-Modell erscheinen Sonderzonen als geschlossene, neutral gefärbte schematische Säulen ohne überdimensionierte Raumplakette. Der Dach-/Deckelabschluss ist nur Darstellung der Referenzzone, keine bauphysikalische Aussage.
- Neue Sonderzonen rasten bei aktiver Einrasthilfe bereits beim Platzieren innerhalb von 6,5 cm an geeigneten lichten Raumwandfluchten ein. Dadurch bleiben in Ecken keine versehentlich überstehenden Zentimeterstreifen oder dünnen Restflächen zurück. Die bestehende Kollisions- und Aussparungsprüfung bleibt gültig. Bereits platzierte Sonderzonen bleiben unverändert.
- Warum: ein 0,50 × 0,40 m großer Kamin wurde bisher mit dem gleichen dreizeiligen Label und Maßlayout wie ein ganzer Wohnraum gezeichnet. Schrift und Wandüberlagerungen machten das Symbol praktisch unlesbar. Heizlastmodell, lichte Maße, tatsächliche Aussparung, U-Werte und Referenztemperaturen bleiben unverändert.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Spezifische Modelltests für 0,50 × 0,40 m und 0,40 × 0,40 m Sonderzonen: maßstäblicher schraffierter Grundriss, keine übergroßen Beschriftungen, auswählbare Wandkante mit kompaktem Maß, geschlossene 3D-Säule, unveränderte Heizlast vor/nach Rendern. Eckplatzierung mit aktivem/deaktiviertem Magnet und unveränderter Grundfläche. Echter Edge-Browsertest: Kamin 0,50 × 0,50 m an einer Raumecke aus leicht versetztem Klick exakt bei X=0, Y=2,50 m; beheizte Fläche 12 → 11,75 m², sechs statt acht Raumwandsegmente, kein schmaler Reststreifen, Symbol und geschlossene 3D-Säule sichtbar. Kein Projektformatwechsel; keine Veränderung an bestehenden Plänen, Stable/Beta oder Home Assistant.

## 1.0.13 - Developer-Stand, 26.12.2026

### Wandflucht beim Verschieben ganzer Räume
- Beim Ziehen der Raumfläche rasten horizontale und vertikale Wandfluchten anderer Räume innerhalb von 6,5 cm ein. Je Achse ist ein Magnetziel möglich; passende Ausrichtungen auf beiden Achsen können gleichzeitig einrasten. Gestrichelte türkisfarbene Hilfslinien zeigen die aktiven Fluchten im Grundriss, auch bei ausgeschalteten Maßlinien.
- Die Raumkontur wird ausschließlich starr verschoben. Lichte Maße, Fenster-/Türabstände und Wandstärken bleiben erhalten. Bei einer Gegenwandverbindung hat deren tatsächlicher Wandabstand quer zur Trennwand Vorrang; die Flucht kann entlang der Wand genauer als das Raster einrasten. Kandidaten werden anhand der tatsächlichen Mausposition statt einer schon gerasterten Position gewählt; bei ausgeschalteter Einrasthilfe greift nur das normale Raster.
- Warum: zuvor gab es den Fluchtmagneten nur beim Verschieben einzelner Wandsegmente. Der Magnet beim Raumziehen richtete nur Gegenwände aus; wegen der tatsächlichen Trennwanddicke blieben unterschiedliche Raumfluchten leicht versetzt. Geometrische Ausrichtung erzeugt keine zusätzliche gemeinsame Wärmeübertragungsfläche. Überlappungen und widersprüchliche Wanddicken werden weiterhin abgefangen. Schräge Fluchten sind nicht Teil dieser Funktion.

**Tests:** 11 JavaScript-Testdateien bestanden. Spezifische Modell- und HTML-Ereignistests: Flucht über 13,5-cm-Trennwand bei 5-cm-Raster, Ausrichtung auf ein nicht rasterkonformes Gegenmaß, zwei unabhängige Achsen, deaktivierbarer Magnet, außerhalb des Magnetbereichs keine Korrektur, unveränderte Raumfläche und kein unbeabsichtigter thermischer Wandkontakt. Hilfslinie ohne Maßlinien, Rückgängig/Wiederholen. Im echten Edge-Browser neutralen 3 × 3 m großen Raum mit 13,5 cm Trennwand angelegt, Y auf 15 cm versetzt und durch Ziehen aus ca. 5 cm Restversatz exakt auf Y = 0 ausgerichtet; X = 4,135 m und 21 m² Gesamtfläche unverändert, Status bestätigt Wandflucht. Kein Projektformatwechsel; keine Veränderung an bestehenden Plänen, Stable/Beta oder Home Assistant.

## 1.0.12 - Developer-Stand, 26.12.2026

### Kamerasteuerung: durchgehend vom sichtbaren Blickwinkel
- Beim Drehen aus einer Fenster-/Wand-Direktansicht gehen Azimut und Neigung jetzt vom sichtbaren Kamerawinkel aus. Das frühere Übersichtsbild liefert nur den Zielausschnitt (Zoom und Position), keine versteckte Drehung. Selbst eine kurze vertikale Bewegung verändert ausschließlich die Neigung und dreht das Gebäude nicht seitlich weg. Beim Loslassen kann die Ausschnittanpassung weich auslaufen, ohne Nachdrehen.
- In der 3D-Übersicht dreht die linke Maustaste stets die Kamera, auch wenn sie auf einem Fenster oder einer Tür startet. Das verhindert versehentliches Verschieben. In der Direktansicht bleibt waagerechtes Ziehen am Bauteil eine Verschiebung, senkrechtes Ziehen bzw. Ziehen daneben eine Rotation. In 2D bleibt die Bauteilbearbeitung unverändert. Ein Klick wählt weiterhin das Objekt; die Obergrenze ist weiterhin die Draufsicht, keine Unteransicht.
- Warum: die bisherige Interpolation mischte zwei verschiedene Orientierungen; schon kleine vertikale Gesten konnten dadurch seitlich in die gespeicherte Übersicht drehen. Zusätzlich war der Start auf einem Bauteil in der Übersicht eine ungewollte Bearbeitungsgeste. Die Bedienlogik trennt Kamera und Modell konsequenter.

**Tests:** 11 JavaScript-Testdateien bestanden. Neue Regressionen: 10 px vertikales Ziehen aus der Direktansicht ohne Änderung des Azimuts, Neigung folgt dem sichtbaren Startwinkel, Weg bis zur Draufsicht und unmittelbare Umkehr an beiden Grenzen; horizontale Drehung auf Glas in der Übersicht ohne Änderung des Fensterabstands; Erhalt der getrennten Innen-/Außen-Übersichten. Echter Edge-Browsertest am neutralen Beispiel: Fenster auswählen, senkrecht zur Draufsicht ziehen, wieder nach unten drehen; Fensterabstand 1,40 m unverändert, Rückgängig deaktiviert (keine Modelländerung). Anwenderabnahme am eigenen Grundriss steht aus. Kein Projektformatwechsel; keine Veränderung an bestehenden Plänen, Stable/Beta oder Home Assistant.

## 1.0.11 - Developer-Stand, 26.12.2026

### Außenansicht der Gebäudehülle
- Direkt am 3D-Fenster steht ein Umschalter **Außen zeigen / Innen zeigen**. Die Überschrift zeigt die tatsächlich aktive Ansicht. Die Innenansicht bleibt eine Schnittansicht; die Außenansicht rendert die vollen Wandhöhen und alle Räume in der Übersicht, auch nach einer Raumauswahl. Direktansichten bleiben gezielt auf das Bauteil beschränkt.
- In der Außenansicht werden die tatsächlichen bzw. angezeigten Standard-Wandstärken gerendert. Fensterrahmen, Glas und Türen werden auf der äußeren Wandfläche dargestellt. Näher liegende Wandflächen verdecken dahinterliegende Öffnungen mittels projektionsbasierter Maskierung; Heizkörper und verdeckende Raumlabels fehlen bewusst in der Fassadenansicht. Die Draufsicht bleibt ohne Dach frei; das Untergeschoss ist weiterhin nicht von unten drehbar.
- Warum: der bisherige permanent sichtbare Titel „Schnittansicht“ machte den Moduswechsel schlecht erkennbar. Öffnungen lagen zudem auf der lichten Innenseite der Wand und konnten bei physischer Wandstärke von der Fassade verdeckt werden. Der neue Modus ändert ausschließlich die Darstellung, nicht die Geometrie, U-Werte oder Heizlast.

**Tests:** Alle 11 JavaScript-Testdateien bestanden. Modelltests für volle Wandhöhe bei mehreren Kamerawinkeln, vollständige Gebäudeansicht bei Raumauswahl, Glasposition auf der äußeren Fläche bei 30 cm Wandstärke und Tiefenmaskierung gegenüberliegender Wände. HTML-Ereignistest für beide Ansichten und unveränderte Projektdaten. Im echten Edge-Browser mit neutralem Beispiel verifiziert: vollständige Fassade mit sichtbarer Fensteröffnung, direkte Fensteransicht mit pulsierendem Rahmen, Rückwechsel zu zwei geschnittenen Vorderwänden und Innenheizkörper. Kein neues Projektformat; keine Änderung von Stable/Beta oder HA-Systemen.

## 1.0.10 - Developer-Stand, 26.12.2026

### Raumübergreifende Wandflucht
- Beim Verschieben einer horizontalen oder vertikalen Wand rastet sie mit aktiver Einrast-/Zentrierhilfe an der lichten Wandflucht einer anderen Raumwand ein, auch wenn zwischen ihren Endpunkten eine physische Trennwand (z. B. 13,5 cm) oder ein größerer Abstand liegt. Der Magnetbereich beträgt 6,5 cm um das Ziel; bei gleichwertigen Treffern wird die nähere Flucht bevorzugt. Sobald die Bewegung den Magnetbereich verlässt, gilt wieder das gewöhnliche Raster.
- Im 2D-Grundriss zeigt eine gestrichelte türkisfarbene Linie beim Einrasten die Flucht durch beide Wandsegmente. Die exakte Lage einer anderen Wand hat für diese geometrische Flucht Vorrang vor dem Raster; die parallele Gegenwand mit überlappender Fläche folgt weiterhin den bisherigen Regeln zur tatsächlichen Wandstärke. Die Einrasthilfe kann vollständig abgeschaltet werden.
- Warum: zuvor galt auch entlang der Wand ein Abstandslimit von 6,5 cm. Bei einer tatsächlich 13,5 cm dicken Trennwand wurden passende Wandfluchten daher nicht als Magnetziele erkannt. Geometrische Ausrichtung ist keine neue gemeinsame Wärmeübertragungsfläche und verschmilzt Wände verschiedener Räume nicht. Die bestehenden Kopplungen und Maße, Konflikt-, Sperr- und Überlappungsprüfungen bleiben gültig. Freie schräge Wandfluchten sind weiterhin nicht Teil dieser Funktion.

**Tests:** 11 JavaScript-Testdateien bestanden. Spezifische Modell- und HTML-Ereignistests: Wandflucht über 13,5 cm Trennwand hinweg bei 5-cm-Raster, exaktes nicht rasterkonformes Ziel, keine ungewollte Wärmeverbindung, bestehender Wandabstand bleibt erhalten, Hilfslinie über beide Wände und deaktivierbarer Magnet. Kein neues Projektformat; keine Änderung von Stable/Beta oder HA-Systemen. Echte Anwenderabnahme steht aus.

## 1.0.9 - Developer-Stand, 26.12.2026

### Physische Wandstärke beim gerasterten Raumanschluss
- Neues Feld **Innenwand [cm]** in der Werkzeugleiste (Vorgabe 15 cm, einstellbar 1–300 cm, auch 13,5 cm möglich). Der Wert ist eine Planungsvorgabe für neue gemeinsame Wände ohne bereits explizit gespeicherte Dicke, keine gemessene Materialangabe. Bestehende explizite Wandstärken haben Vorrang. Bei widersprüchlichen Dicken oder gesperrten/mehrfach verbundenen Wänden wird keine unzulässige Verbindung erzwungen.
- Das Magnetraster rundet beim Verschieben weiterhin die Position entlang einer horizontalen oder vertikalen Wand. Beim Andocken quer zur Wand zählt jedoch der exakte Abstand der lichten Innenflächen: zum Beispiel 13,5 cm bei einem 5-cm-Raster. Schräge Anschlüsse können geometriebedingt in beiden Achsen vom Raster abweichen. Ein Klick auf eine bestehende Wand beim Raumplatzieren oder „Gegenwand verbinden“ verwendet dieselbe Vorgabe. Bei ausgeschaltetem Magneten wird nicht automatisch verbunden.
- Die Wandstärke wird an beiden verbundenen Wandflächen gespeichert und als eine gemeinsame thermische Trennwand ausgewertet. Raumfläche, Öffnungen und lichte Maße bleiben erhalten. Bei einer einzigen isolierten Gegenwand kann die Dicke auch nachträglich im Wandinspektor geändert werden, selbst bei Teilüberdeckung; der Gegenraum wird exakt versetzt. Bei weiteren verbundenen Gegenwänden, Maßsperren oder Überschneidungen wird die Änderung abgelehnt.
- Warum: zuvor konnte eine Wandstärke von 13,5 cm bei einem 5-cm-Raster nicht exakt magnetisch einrasten, und bei noch unbekannter Dicke lagen die Innenflächen aufeinander. Die neue Regel vermeidet das Null-Abstand-Modell und unzutreffende Wärmeströme. Beim nächsten bewusst ausgeführten physischen Anschluss wird das vorhandene Projektformat 3 verwendet; beim Laden keine automatische Änderung. Sicherung vor der ersten Änderung empfohlen.

**Tests:** 11 JavaScript-Testdateien bestanden. Spezifische Regressionen: 13,5 cm mit aktivem 5-cm-Raster; exakte Speicherung beider Wandstärken; unveränderte lichte Fläche; Öffnungs- und Maßsperren; direkte Platzierung, Ziehen und Gegenwand-Befehl; nachträgliche Dickeänderung bis 18,5 cm. Der zusätzliche echte Browsertest konnte wegen Zeitüberschreitung der Browsersteuerung nicht gestartet werden; die Ereignistests am erzeugten HTML sind erfolgreich. Keine produktive HA-Installation. Stable und Beta unverändert.

## 1.0.8 - Developer-Stand, 26.12.2026

### Raumverbindungen
- Neue Räume können direkt an einer vorhandenen Wand platziert werden. Beim Verschieben eines vollständigen Raums rastet dessen Gegenwand bei aktivem Magneten ein. Zuvor wurde nur die Position des Raums gerastert; die Wand-Einrasthilfe griff ausschließlich beim Verschieben einzelner Wände. Dadurch blieben zwei eigentlich benachbarte Räume getrennt.
- Im Wandinspektor kann eine geeignete Gegenwand ausdrücklich über „Gegenwand verbinden“ verbunden werden. Der Raum wird als Ganzes verschoben; lichte Abmessungen, Bauteilabstände und bestehende gültige Verbindungen bleiben erhalten. Die Geometrieprüfung verhindert Überschneidungen und das unbeabsichtigte Auflösen bestehender Kontakte.
- Aktives Raster hat beim magnetischen Ziehen Vorrang. Liegt eine passende Position außerhalb des Rasters, erlaubt die ausdrückliche Verbindung eine exakte Ausrichtung. Ohne bekannte Wanddicke bleiben berührende Innenflächen symbolisch; explizite Wandstärken werden berücksichtigt. Bei direkter Anlage an einer schrägen Wand kann eine freie Polygonkontur entstehen (Projektformat 3; siehe PROJECT_FORMAT.md).

### 3D-Kamera
- Die Raumübersicht lässt sich ausschließlich im oberen Halbraum drehen, bis zur senkrechten Draufsicht. Unteransicht und Kamerainversion entfallen; beim Erreichen der Winkelgrenze lässt sich die Drehrichtung sofort umkehren. Die separate Innen-/Außenansicht und Direktansicht von Bauteilen sowie der sanfte Rückweg bleiben erhalten. Dies soll die zuvor irritierende Betrachtung von unten und blockiert wirkende Bewegung vermeiden.

### Repository-Statistik (optional)
- Nur bei ausdrücklichem Aufruf: GitHub-Release-Asset-Downloads, vollständige Git-Clones und Seitenaufrufe getrennt auswerten. Kein Tracking im Planer, keine automatischen GitHub Actions, keine zusätzlichen Berechtigungen. GitHub zählt automatisch erzeugte Source-Code-Archive nicht als hochgeladene Release-Assets. Echte Downloadzahlen sind keine Installations- oder Nutzerzahlen. Details und Voraussetzungen: [docs/repo-analytics.md](docs/repo-analytics.md).

### Tests und Freigabe
- Zehn integrierte JavaScript-Modell/UI-Regressionen bestanden (inklusive exakter Raumanbindung, aktivem Raster, Wandstärke, Überschneidungsprüfung, Direktausrichtung, Kameraobergrenze und sofortiger Richtungsumkehr). Statistiktests mit lokalen API-Testdaten bestanden; echte private API-Zahlen konnten mangels vorhandener CLI-Anmeldung bzw. Token nicht abgerufen werden.
- Echter Browser-Praxistest am neutralen Beispiel: zweiten Raum direkt an die rechte Wand gesetzt, 21 m² Gesamtfläche, gemeinsame Wand grün und thermisch dem Nachbarraum zugeordnet. Kamerabewegung bis zur Horizontal- und senkrechten Draufsicht, danach sofortige Rückkehr in den Raumwinkel erfolgreich.
- Keine echte HA-Installation. Keine Änderung des Projektformats außer der bereits in 1.0.7 dokumentierten Format-3-Regel. Stable und Beta bleiben unverändert. Praxistest am persönlichen Grundriss steht aus.

## 1.0.7 – Developer-Stand, 26.12.2026

**Fünf Funktionen (A6–A10):**
- **Wandstärken und gemeinsame Wände (A6).** Lichte Innenmaße bleiben das Maß der Raumfläche. Eine explizite Wandstärke von 0,01–3,00 m wird in Metern gespeichert; zugehörige Gegenflächen können als eine gemeinsame Wand mit passender physischer Dicke angezeigt und thermisch ausgewertet werden. U-Wert- und Dickenänderungen werden an verbundenen Gegenflächen konsistent übernommen. Bei vollständig passender Gegenwand kann die Nachbarraumposition beim Dickenwechsel angepasst werden, ohne deren lichte Maße zu ändern. Alte berührende Innenflächen bleiben kompatibel und werden als symbolische Wand mit Hinweis dargestellt; „Lichten Wandabstand herstellen“ kann eine echte Dicke erzeugen. Teilkontakte und weitere verbundene Wände werden nicht blind verzogen.
- **Automatische Versorgungsschacht-/Kaminaussparungen (A7).** In aus Rechteckflächen zusammengesetzten Räumen schneidet das Platzieren eines Schachts die zugehörige Fläche heraus (auch am Rand oder innen), erhält passende Wand- und Bauteilzuordnungen und verhindert Überlappungen sowie getrennte Restflächen. Freie Polygonräume müssen für einen Schacht derzeit manuell ausgespart werden; bei nicht sicher lösbaren Fällen bricht das Programm mit einer Erklärung ab.
- **Freie Raumformen (A8).** Bestehenden passenden Raumumriss in eine freie Polygonform umwandeln, Eckpunkte numerisch bearbeiten, hinzufügen, entfernen und im Grundriss ziehen; auch schräge Wände mit exakter Längen-/Flächenberechnung und Bauteilposition entlang des Segments. Polygone müssen einfach, zusammenhängend und frei von Selbstüberschneidungen sein. Eine nicht eindeutig lösbare, teilweise gekoppelte Wandbewegung wird abgelehnt; Einrasthilfe kann bewusst deaktiviert werden. Maßsperren gelten auch für Polygon- und Strukturänderungen.
- **Duplikate, Spiegelung und Vorlagen (A9).** Räume sowie geeignete Fenster/Heizkörper kopieren, spiegeln und als eigene lokale Vorlagen wieder einfügen. Kopien erhalten neue IDs; sensible oder objektgebundene HA-Zuordnungen, feste Gruppen und Maßsperren werden nicht auf neue Objekte übertragen. Das Original bleibt erhalten. Bei Platzmangel wird keine überlappende Kopie erzeugt. Die Vorlagenbibliothek bleibt lokal pro Browser und Kanal.
- **Flexible Maßeingaben (A10).** Beispiele: 350 cm, 3,50 m, 3.5 m oder 3500 mm. Komma und Punkt werden verstanden; Einheiten werden automatisch in das Zielfeld umgerechnet. Bewegungen arbeiten weiterhin mit Zentimetern und optionalem Raster. Vorhandene historische Werte werden nicht allein durch Laden oder Umschalten neu gerundet; bewusste Maßänderungen und ungültige Eingaben werden kontrolliert.

### Projektformat 3: Was ändert sich und warum?
Die Versionsnummer des Programms (1.0.7) ist unabhängig von der Versionsnummer im JSON-Projekt (`version`).
- **Format 1**: bisherige rechteckbasierte Raumgeometrie (`rects`) ohne Sonderzonen.
- **Format 2**: zusätzlich Versorgungsschächte/Kamine als Referenzzonen.
- **Format 3**: zusätzlich `rooms[].points` als freie Raumkontur aus Koordinatenpaaren [x,y] in Metern und explizite `rooms[].walls[Wand-ID].thickness` in Metern. Schräge Wände haben andere Segment-IDs und Längen; reale Zwischenräume zwischen lichten Raumgrenzen sind bei gemeinsamen Wänden relevant. Alte Berechnungsmodelle können diese Geometrie nicht zuverlässig interpretieren. Die neue Formatnummer verhindert, dass daraus scheinbar gültige, aber falsche Flächen und Heizlasten entstehen.

**Migration und Rückwechsel:** 1.0.7 lädt weiterhin Formate 1 und 2. Beim Öffnen alleine erfolgt keine Hochstufung. Beim tatsächlichen Erzeugen/Bearbeiten einer freien Polygonkontur oder Speichern einer expliziten Wandstärke setzt der Planer `version: 3`; normales Speichern übernimmt das neue Format. Sonderzonen alleine bleiben mit Format 2 kompatibel. Ein im alten Format gesichertes Original bleibt unverändert. Normale Projekte ohne neue Geometrietypen behalten ihre bisherige Formatnummer. Ein Projekt mit Format 3 lässt sich nicht zuverlässig mit Dev ≤1.0.6, der aktuellen Beta 0.3.5-beta.2 oder Stable 1.0.0 öffnen. Die älteren Versionen lehnen Format 3 ab; die Versionszahl im JSON niemals manuell herabsetzen. Für die Rückkehr zum alten Kanal die vor der Umstellung exportierte JSON-Sicherung verwenden. Die getrennten Browser-Speicher der Update-Kanäle werden nicht automatisch synchronisiert. Die App speichert ausschließlich lokal beziehungsweise im ausdrücklich gewählten HA-Projekt. Die Umstellung betrifft keine Router-, Heizungs- oder HA-Einstellungen. Siehe auch [Projektformat und Sicherung](PROJECT_FORMAT.md).

**Tests:** Neun integrierte JavaScript-Modell/UI-Testdateien inklusive Geometrie-, Kamera-, Gruppen-, Maßsperren-, Kopier-/Vorlagen- und Formatregressionen bestanden. Reines Python-HA-Modell mit fünf Testgruppen (einschließlich Polygonen, gemeinsamer diagonaler Wand und physischer Wandstärke) bestanden. Im echten Browser zusätzlich 350 cm → 3,50 m, freie Schrägwand (9,75 m²), 15 cm Wandstärke ohne Flächenänderung und gespiegelte Kopie (19,50 m²) erfolgreich geprüft. Vier zusätzliche echte HTTP-/Git-Tests für Startupdate, Fast-Forward, Neustart/Reparatur und Stable → Beta → Dev → Stable bestanden. Keine echte HA-Installation; Anwenderabnahme und Beta-Praxistest weiterhin offen. Stable und Beta unverändert.

## 1.0.6 – Developer-Stand
- 3D-Kamera: getrennte gespeicherte Innen-/Außenübersichten und Direktansicht, sanfter Rückweg, Drehung relativ zur vorherigen Raumkamera und genauere Heizkörperverdeckung. Automatisierte Regressionen und echter Browser-Dreh-/Ansichtswechseltest am neutralen Beispiel bestanden; Anwenderabnahme offen.
- Absolute lichte Zielmaße an Wand und angrenzenden Segmenten; festes Wandende wählbar, Maßketten aktualisieren sich bei Bewegung.
- Längen-, Winkel-, Wandstärken- und Bauteilabstandsperren; widersprüchliche Änderungen werden statt einem stillen Überschreiben abgelehnt.
- Rückgängig/Wiederholen für zusammengehörige Schritte und Tastenkürzel Strg+Z, Strg+Y und Strg+Umschalt+Z. Fehlgeschlagene oder abgebrochene Änderungen stellen den Zustand wieder her.
- Explizite Bauteilgruppen für Fenster, Türen, Rollladenkästen und Heizkörper: sichtbar verbinden, fixieren und lösen, auch ohne Magnet gemeinsam bewegen. Einzelmaße bleiben unabhängig.
- Vier integrierte Modell-/UI-Regressionssuiten sowie Zielmaß und Sperre im echten Browser bestanden; nur Developer, Stable/Beta unverändert. HA-Praxistest weiterhin offen.

## 1.0.5 – Developer-Stand
- Rasterlos ohne Zusatz im Menü. Beim tatsächlichen Verschieben mit aktivem Raster wird die absolute Lage der ausgewählten Wand bzw. der Abstand des Bauteils vom Wandanfang auf den gewählten Rasterpunkt gerundet, auch bei bereits gespeicherten Millimeterversätzen.
- Raster hat Vorrang vor abweichenden Magnetzielen; kompatible Zentrier-/Verbindungspunkte bleiben verfügbar. Wandgrenzen bleiben geschützt, Abstände verbundener Bauteile werden nicht verändert. Zahlenfelder bleiben frei, Projekte werden beim bloßen Umschalten nicht gerundet.

## 1.0.4 – Developer-Stand
- 3D-Ansicht getrennt in Innen- und Außenansicht. Fenster-Direktansicht standardmäßig von innen; Außenseite separat auswählbar, geschlossene Wandflächen und keine innenliegenden Heizkörper in der Außenansicht.
- Neigung über 90° hinaus bis fast zur gegenüberliegenden Ebene möglich. Schnittwand und Heizkörperverdeckung folgen der tatsächlichen Kameraseite, auch nach Überschreiten der Draufsicht.
- JavaScript- und reine Python-Modelltests für Sonderzonen aus 1.0.3 bestanden.
- Nur Developer-Stand; Beta/Stable unverändert.

## 1.0.3 – Developer-Stand
- Versorgungsschacht und Kamin/Schornstein als eigene geometrische Referenzzonen: frei definierbare Norm-/Isttemperaturen, optional HA-Sensor, U-Werte der angrenzenden Wände; keine eigene Heizlast, keine Heizkörper und keine beheizte Fläche. Vorgabewerte als vorläufig markiert, Überlappung mit Räumen wird verhindert.
- Direktansicht: ursprüngliche Drehrichtung wiederhergestellt (nach oben ziehen bis zur Draufsicht); mehr Neigungsbereich, kontinuierliche Kamera- und Zoom-Interpolation beim Verlassen des Objektfokus. Keine zusätzlichen Pflichtschaltflächen.
- Projekte mit Sonderzonen erhalten Projektformat 2, damit alte Versionen diese nicht versehentlich als beheizte Räume berechnen. Bestehende Projekte ohne Sonderzonen bleiben kompatibel.
- Tests: echte Browser-Drehung von Objektfokus in Draufsicht und zurück zur Schrägansicht; neue UI-/Geometrietests für Sonderzonen und Kamera bestanden.
- Nur Developer-Stand; Beta/Stable unverändert.

## 1.0.2 – Developer-Stand
- Direktansicht: Rahmen oder Glas anklicken; der passende Eingabebereich erscheint rechts zuerst. Vier Rahmenbreiten in mm, Glasfläche in m² und Glasmaße sind gekoppelt. Ungültige Maße werden abgelehnt; bestehende Glasmaße bleiben erhalten.
- Heizkörper unter einer passend ausgerichteten Fenstergruppe werden bei aktiver Einrasthilfe gemeinsam mit den Öffnungen verschoben; seitliche/vertikale Lage und Wandgrenzen werden berücksichtigt.
- Direkte Fensteransicht kann durch senkrechtes Ziehen zurück in die Raumansicht gedreht werden, bis fast senkrecht von oben. Kamerazentrum bleibt im Raum, keine unbeabsichtigte Änderung an Bauteilen. Massive Wände sind undurchsichtig; Heizkörper werden an davorliegenden Wänden verdeckt.
- Beim Auswählen und Ziehen einer Wand werden die lichten Längen angrenzender Wandsegmente zusätzlich zur ausgewählten Wand angezeigt; Werte ändern sich live im Grundriss und Inspector.
- Umschaltbar zwischen rasterlosem Verschieben (1 cm Auflösung) und frei wählbarem cm-Raster (1–100 cm); eigenes Magnet-/Zentrierverhalten, Maßfelder bleiben unabhängig. Raster beim Verschieben von Wänden, Räumen und Bauteilen sowie beim Platzieren neuer Objekte.
- Neue neutrale Tests: direkte Auswahl von Glas/Rahmen, Maße und Fläche samt Uw, ungültige Eingaben, gemeinsame Bewegung und Wandgrenzen. Bestehende UI-/Geometrietests bestanden.
- Nur Developer-Stand; Beta und Stable unverändert.

## 1.0.1 – Developer-Stand, 26.12.2026
- Separater Statushinweis, wenn die laufende Serverversion/der Commit nicht zur Oberfläche oder den Dateien passt.
- Schaltfläche „Server neu starten / reparieren“ mit authentifiziertem lokalen Neustart; nach Update wird der neue Serverstand verifiziert. Bei älteren Servern ohne Neustart-Endpunkt wird eine konkrete Anleitung angezeigt.
- Regulärer Wechselweg: fertige Dev-Funktionen bis zum Freigabepunkt nach Beta, danach ausschließlich den getesteten Beta-Snapshot nach Stable übernehmen. Stable 1.0.0 war ein ausdrücklich gewählter Kanalmenü-Backport.
- Tests: echter veralteter Backend-Stand mit unterschiedlichen Versions-/Commitwerten, ungültige Origin abgelehnt, Neustart eines unverwalteten Servers, unveränderte Projektdatei, UI-Reparaturhinweis und bestätigtes Neuladen; alle bisherigen Kanal-/Geometrie-/UI-Tests bestanden.
- Entwicklungsstand; keine weitere Beta- oder Stable-Freigabe und kein HA-Eingriff.

## 0.4.0-alpha.3-dev – in Entwicklung
- Native HA-Integration aus ha-integration-preview in developer integriert; neuer Editor mit gemeinsamen Wänden, Gruppierung und freier Geometrie.
- Revisionsgeschützte Speicherung, Admin-Seitenleistenpanel und Live-Sensoren; keine Heizungssteuerbefehle.
- Tests: JS-UI und Wandgeometrie, Python-Syntax, neutrale Beispielrechnung, Teilwand mit beidseitigem Tür-Wärmestrom und U-Wert-Konflikt bestanden.
- Noch keine Freigabe auf beta/main und keine produktive HA-Installation.
- Bestehende Beta und stabile Version bleiben unverändert.

## 0.3.5-beta.2 – 25.12.2026
- Update-Kanalwahl direkt rechts neben Update: Stable, Beta und Dev. Beta/Dev mit ausdrücklich bestätigtem Vorabversions-Hinweis und Link zu GitHub Issues. Wechsel nutzt getrennte Arbeitsordner, Ports 8766/8767/8768 und getrennte lokale Projektstände.
- Fenster, Balkon- und normale Türen rasten an benachbarten Öffnungskanten ein und können als Einheit verschoben werden; Glas-/Rahmenberechnung bleibt je Bauteil separat.
- Fehlerbehebung: Wandsegmente desselben Raums rasten aneinander ein und können über einen Zusammenfügeknopf exakt ausgerichtet werden.
- Direkte 3D-Ansicht und dezente Hervorhebung bei Auswahl eines Raums, einer Wand oder eines Bauteils; Glas, Rahmen und Randverbund werden je nach aktivem Eingabefeld separat hervorgehoben.
- Weiche Kamerafahrt beim Auswählen und Einpassen; Mausrad bleibt unmittelbar. Berücksichtigt reduzierte Bewegungen.
- Tests: bisherige Geometrie und UI, gleichraumige Wandzusammenführung, Öffnungseinheit, Fokus und Teilflächenhervorhebung, ViewBox-Animation sowie echter Kanalwechsel in getrennten Test-Repositories bestanden.
- Beta-Hinweis: main bleibt bis zur Freigabe auf 0.3.4; die alte stabile Version hat noch keine Kanalwahl. Die native HA-Integration verbleibt in developer.


## 0.3.5-beta.1 – 25.12.2026
- Magnetisches Ausrichten paralleler Wände innerhalb 6,5 cm; gemeinsame Wandabschnitte bei exaktem Kontakt, auch bei Teilüberdeckung.
- Gemeinsame Abschnitte im 2D-/3D-Modell verbunden; Wärmeübergang zur tatsächlichen Gegenseite, Fenster/Türen auf beiden Seiten berücksichtigt. Widersprüchliche U-Werte werden als Prüfpunkt angezeigt.
- Freiere Wandverschiebung auch bei L-Räumen: Wandzusammenführung, automatische Neuordnung der Bauteile und gemeinsame Bewegung exakt passender Gegenwände. Schutz vor Überlappungen und verlorenen Bauteilen.
- Aufklappbare Bauteilgruppen und Raumstruktur links; Projektname Home-Thermobuilder.
- Drei getrennte Entwicklungs-/Release-Kanäle: developer, beta (Port 8767) und main (Port 8766). Stabile Updates bleiben ausschließlich auf main; Beta-Projekte separat im Browser.
- Einschränkung: Gegenwände, die über den gemeinsamen Abschnitt hinausreichen, werden nicht ohne Weiteres mitgezogen. Wandstärken bleiben im Modell weiterhin nicht explizit modelliert.
- Tests: Geometrie, Teilwand-Nachbarschaft, U-Wert-Konflikt, Gruppenbedienung und bestehende Update-/UI-Tests.


## 0.3.4 – 25.12.2026
- Fehlerbehebung: Die Versionsanzeige stammt aus der tatsächlich geladenen Benutzeroberfläche, nicht mehr aus einer alten Serverinstanz.
- Der Update-Button lädt die Oberfläche auch bei bereits aktuellem Git-Stand neu.
- Bei künftigen Updates startet der lokale Server über das aktualisierte Startskript automatisch neu, damit neue Backend-Logik wirksam wird.
- Tests: UI-Version bei altem Server, Aktualisierung bei aktuellem Git-Stand, realer HTTP-Update-Test mit Neustart-Signal und neuer HTML-Version sowie die bisherigen UI-/Update-Tests bestanden.
- Hinweis: Eine bereits vor 0.3.4 gestartete Serverinstanz muss einmal beendet und das aktuelle Startskript erneut geöffnet werden. Persönliche Modelle bleiben lokal.


## 0.3.3 – 25.12.2026
- Maßlinien für ausgewählte Bauteile und Wände im 2D-Grundriss.
- Lichte Abstände zu Wandanfang und Wandende millimetergenau editierbar, Breite zusätzlich angezeigt.
- Zentrierknopf und schaltbare magnetische Zentrierhilfe (Wandmitte; Heizkörper/Rollladenkasten auch Fenstermitte).
- Wände senkrecht zur Wandfläche in 2D ziehen oder numerisch verschieben. Komplexe Topologieänderungen, Bauteile außerhalb der Wand und Raumüberlappung werden verhindert.
- Tests: bisherige GUI-/Update-Tests sowie neue Bemaßung, Zentrierung, Wandverschiebung und Schutzfälle erfolgreich geprüft.
- Einschränkung: Nachbarwände werden noch nicht automatisch gemeinsam verschoben; komplexe Teilsituationen ggf. separat bearbeiten. Die HA-Integration bleibt eine getrennte Alpha.


## 0.3.2 – 25.12.2026
- Deutsche Release Notes direkt im Planer abrufbar.
- Entwicklungsregel: jede veröffentlichte Version dokumentiert Änderungen, Fehlerbehebungen, bekannte Einschränkungen und Teststatus.
- Tests: vorhandene Bedienungs- und Update-Tests erneut ausgeführt.

## 0.3.1 – 25.12.2026
- Automatische Aktualisierung beim Programmstart aus origin/main.
- Offline-Start und Schutz lokaler Codeänderungen; keine erzwungenen Git-Resets.
- Auch der manuelle Update-Button schützt ignorierte Projektdateien vor Überschreiben.
- Tests: Fast-Forward, aktuelle Version, lokaler Edit, nicht erreichbares Remote, Kollision mit ignorierter Datei und UI erfolgreich geprüft.

## 0.3.0 – 25.12.2026
- Mausnavigation in 2D und 3D: Drehen, Zoom, Verschieben und Ansicht einpassen.
- Textmarkierung beim Verschieben verhindert.
- Git-Repository, lokaler Startserver und Update-Button.
- Persönliche JSON-Projektdateien vom Code getrennt. Neutraler Beispielraum im Repository.
- Tests: Mausnavigation und Bauteilverschiebung synthetisch geprüft; Start und Update am lokalen Server verifiziert.

## 0.2.0 – 25.12.2026
- Fenster und andere Komponenten während des Ziehens an ihrer Wand gehalten; Griffpunkt beibehalten.
- Live-Verschiebung und sichtbare Maßanzeige.
- Tests: synthetischer Maus-/Drag-Test bestanden.

## 0.1.0 – 25.12.2026
- Erster 2D-/3D-Heizlastplaner mit Raumgeometrie, Bauteilen, U-Werten, Wärmestromtabelle und JSON-/CSV-Export.
- Home-Assistant-Kartenexport als erster Prototyp.

## Bekannte Einschränkungen
- Norm-Heizlast ist eine stationäre Modellrechnung, keine zertifizierte Normberechnung. Gemessene Sensorwerte und berechnete Wärmeströme sind getrennt.
- Komplexe Teilwand-Nachbarschaft sowie vorläufige Maße müssen noch geprüft werden.
- Native Home-Assistant-Integration und vollständiger HA-Editor sind in Entwicklung und noch nicht produktiv installiert.