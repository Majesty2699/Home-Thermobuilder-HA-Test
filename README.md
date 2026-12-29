# ThermoBuilder – experimentelle Home-Assistant-Testintegration

> **HA-Test 1.1.53 · Vorabversion.** Kostenlos, keine Stable-Freigabe. Vor produktiver Nutzung praktisch prüfen. Das Entwicklungsrepository bleibt separat.

ThermoBuilder verbindet einen 2D-/3D-Gebäudeplaner für lichte Raummaße und modellierte raumweise Heizlast mit einer nativen, ausschließlich lesenden Home-Assistant-Visualisierung. Keine Heizungs-, Fenster- oder Gerätesteuerbefehle. Private Projekte bleiben im eigenen Home Assistant; der Editor und das gespeicherte Modell sind auf Administratoren beschränkt. Berechnete Wärmeverluste sind keine Messdaten und ersetzen keine geprüfte Fachplanung.



## Neu in HA-Test 1.1.53

- Gewaehlte Studio-Ansicht bleibt im Browser nach Neuladen und Editorwechsel erhalten; neue Tageslicht-Ansicht mit neutraler heller Holzoptik.
- Optionale schematische Wohnung darunter in der Hausansicht, ohne Messwerte, Nutzungsannahmen oder thermische Berechnung.
- Ausgewaehlter Raumboden pulsiert sanft; der optionale Praesentationsmodus wechselt nur verfuegbare Datensichten. Auswahl pausiert die Praesentation.
- Keine automatische Projektmigration, keine Geraetesteuerung, keine Aenderung an privaten Projektdaten.

Lokal: alle 101 Testdateien erfolgreich (201,722 s; Testzeit 180,127 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (5 min 35 s Workflow-Laufzeit). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.52

- In neuen Zuordnungsprofilen gelten alle ungebundenen Sensorfunktionen standardmaessig als nicht vorgesehen. Vorhandene Zuordnungen bleiben erhalten; ein zugeordneter nicht erreichbarer Sensor warnt weiterhin.
- Bestehende Profile behalten ihren bisherigen Standard bis zur ausdruecklichen Umstellung ueber Sensorstandard umstellen (optional). Funktionen einzeln oder gesammelt vorsehen. Keine automatische Speicherung oder Migration des Projektmodells.

Lokal: alle 98 Testdateien erfolgreich (143,863 s; Testzeit 130,709 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (7 min 9 s Workflow-Laufzeit; Gate 392,797 s; Testzeit 374,822 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.51

- Einheitliche HA-Sensorrollen: kompatible Entitaeten und beliebige numerische Raum-Sensoren mit ihrer Einheit in Live- und Verlaufsmesswerten. Zuordnungen direkt bearbeiten und entfernen.
- Heizkoerper im Grundriss besser erkennbar. Waehle Typ 11, 21S, 22 oder 33 mit genauer Purmo-Compact-Bautiefe; individuelle Werte bleiben moeglich. Thermostatlage und Achse klarer bezeichnet.
- Keine ungefragte Zuordnung, kein Modellformatwechsel, keine Geraetesteuerung.

Lokal: alle 98 Testdateien erfolgreich (147,079 s; Testzeit 133,311 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (8 min 16 s Workflow-Laufzeit; Gate 454,808 s; Testzeit 432,017 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.50
- Globale Wand-U-Werte mit Vorschau, individuelle und gesperrte Werte bleiben erhalten.
- Gemeinsame physische Tueren in der Wandansicht, ausdrueckliche Raumzuordnung, symmetrische Oeffnungen mit festem lichtem Abstand und unveraenderten Heizkoerpern.
- Keine voruebergehenden Sensorwarnungen beim Laden. Einpassen bleibt in der aktuellen Ansicht. Einfachklick waehlt einen Raum, Doppelklick oeffnet seine Details. Hausansicht und Raumansicht zeigen die jeweiligen Messwerte und Modellkennzahlen.

Lokal: alle 98 Testdateien erfolgreich (165,529 s; Testzeit 147,385 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (7 min 39 s Workflow-Laufzeit; Gate 419,494 s; Testzeit 401,894 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.49

- **Raumobjekte und Zuordnung:** kompakte Raumuebersicht zeigt die konkrete gespeicherte Entitaet je Objekt, offene und nicht vorgesehene Funktionen getrennt. Direktes Auswaehlen und Hervorheben. Keine doppelte Objektliste, Objektname bleibt unabhaengig.
- Fenster- und Tuerkontakte: Batteriewarnungen und technische Sensoren ausgefiltert. Schon zugeordnete Kontakte zeigen den genauen Raum, das Objekt und die Funktion; doppelte Zuweisung ist gesperrt. Keine ungefragte Vorauswahl.
- Offene Sensorfunktionen pro Raum bewusst als nicht vorgesehen markieren oder wieder vorsehen. Bestehende Zuordnungen und Geometrie unveraendert. Kein neues Format, kein Neustart, keine Geraetesteuerung.

Lokal: alle 98 Testgruppen erfolgreich (182,442 s; reine Testzeit 162,689 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (8 min 27 s Workflow-Laufzeit; Gate 476,344 s; Testzeit 457,594 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.48

- **Raumweise Waermefreigabe:** Geometrie und Waermedaten separat bestaetigen und sperren. Pruefpunkte fuehren direkt zum Objekt. Format 10 nur per bewusst bestaetigter Migration.
- Vorlaeufige Modelllast erst bei vollstaendiger Waermebilanz. Endgueltige Freigabe mit bestaetigten Heizkoerper-QN/n oder ausdruecklich keinem Heizkoerper. Waermepfeile nur bei belastbaren Grenzflaechen, Gesamtsumme erst bei vollstaendiger Freigabe.
- Revisionsgepruefte HA-Entsperrung mit Speicherrueckmeldung; Live-Daten und Zuordnungen bleiben getrennt. Keine automatische Migration, kein HA-Neustart, keine Geraetesteuerung. Modellrechnung, keine zertifizierte DIN-Normheizlast.

Lokal: alle 98 Testgruppen erfolgreich (163,897 s; reine Testzeit 150,091 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (5 min 35 s Workflow-Laufzeit; Gate 302,990 s; Testzeit 289,008 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.47

- **Direkte Objektzuordnung:** Klick auf ein Raumobjekt oeffnet rechts unmittelbar seine individuelle HA-Zuordnung. Fenster, Fluegelkontakte, Heizkoerper und andere Modellobjekte bleiben eindeutig getrennt.
- **Zentrale HA-Zuordnung:** Raumweise Gesamtuebersicht mit Objektliste; Klick springt in denselben konkreten Editor. Nicht gespeicherte Zuordnungsentwuerfe bleiben geschuetzt.
- Echte Browser-Nutzertests fuer Objektklick, Rollenwechsel, Zuordnung und Wiederherstellung sowie Navigation aus der Gesamtuebersicht. Geometrie, Objektname und andere Zuordnungen bleiben erhalten.
- Kein neues Projektformat, keine automatische Migration, keine Geraetesteuerung.

Lokal: alle 94 Testgruppen erfolgreich (146,372 s; reine Testzeit 134,213 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (8 min 8 s Workflow-Laufzeit; Gate 458,916 s; Testzeit 440,604 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.46

- **Raumweise HA-Geraetezuordnung:** HA-Bereich und Labels dauerhaft im privaten Profil speichern, auch ausdruecklich kein Bereich. Geraete und Entitaeten nach Bereich und Labels dedupliziert anzeigen, Entitaetsbereich hat Vorrang. Bestehende Zuordnungen bleiben sichtbar.
- Explizite rollenkompatible Zuordnung zu einem Modellobjekt, unabhaengiger Objektname, Vorauswahl bleibt bei Registerrefresh erhalten. Verfuegbarkeit/Offline werden wahrheitsgetreu angezeigt.
- **Nicht vorgesehen:** Je Sensorfunktion bewusst einstellen oder wieder vorsehen; bereits zugeordnete ausgefallene Sensoren bleiben als Stoerung erkennbar.
- **Seitenleiste:** Raumobjekt- und Klimakarten ueberlappen sich nicht; lange Inhalte scrollen im Detailbereich. Echte Maus-/Tastaturtests fuer Bereichswechsel, Wiedereroeffnen, Label-only Geraet, Registerrefresh, Rollenbindung, manuellem Bereich, Nicht-vorgesehen-Status und lokale Scrollflaeche.
- Keine automatische Zuordnung, kein Formatwechsel, keine Geraetesteuerung.

Lokal: alle 94 Testgruppen erfolgreich (126,208 s; reine Testzeit 116,702 s). GitHub Quality Gate auf exaktem finalen Commit erfolgreich (6 min 49 s Workflow-Laufzeit; Gate 375,042 s; Testzeit 357,518 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.45

- **Fluessigere 3D-Kamera:** Die Schnittgeometrie bleibt beim aktiven Drehen und Verschieben erhalten und wird nach 100 ms Ruhe einmal aktualisiert. Keine Absenkung der Bildqualitaet oder Aenderung der Modell- und Sensordaten.
- Neutraler Fuenf-Raum-Studio-Test mit RTX 4070, Canvas 1796 x 658 und 2,4 Sekunden schneller Rotation: 125 auf 145 Bilder, p95 33,5 auf 16,9 ms; 15.920 neu angelegte GPU-Puffer auf null waehrend der Bewegung. Nach Loslassen einmal 702 Puffer, danach null im Leerlauf. Software-Rendering und bestehende 3D-Browserregression ebenfalls geprueft. Werte sind Messungen dieser Konfiguration, keine allgemeine FPS-Garantie.
- Gruppe 6 (HA-Bereichszuordnung und Objektverwaltung) folgt separat. Keine automatische Migration, kein HA-Neustart und keine Geraetesteuerung.

Lokal: alle 94 Testgruppen erfolgreich (144,637 s; reine Testzeit 133,469 s). GitHub Quality Gate fuer den exakten finalen Commit erfolgreich (6 min 26 s Workflow-Laufzeit; Gate 357,978 s; Testzeit 340,518 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.44 (einschliesslich 1.1.43)

- **Raumbeschriftungen:** gemeinsamer Raumanker, bei schmalen Fluren passende Ausrichtung; vollständige Raumnamen vor Warnmarkern, separat angezeigte Statuspunkte und Messwerte. SVG-Ersatzansicht ohne doppelte Labels.
- **Bildschirmfläche:** Studio nutzt die tatsächliche Höhe des HA-Iframes und den verbleibenden Platz für die 3D-Ansicht. Lange Detailinhalte scrollen in ihrem eigenen Bereich; fünf Bildschirmgrößen vom Desktop bis zum Smartphone im tatsächlichen HA-Browser geprüft.
- **Kamera:** Links-/Rechtsrotation in WebGL, SVG und Layout Builder korrigiert, Bewegungsereignisse gebündelt, Beschriftungsmaße und unveränderte Schattenkarte wiederverwendet. 40 schnelle Mausbewegungen im Browser ohne synchrone Neuzeichnung; keine Behauptung über konkrete FPS auf fremder Hardware.
- **Fenster und Balkontüren:** der feststehende Blendrahmen bleibt bei geöffnetem Legacy-Einzelflügel stehen; beweglicher Rahmen und Glas getrennt. Keine Änderung von Maßen oder thermischen Flächen.
- Kein neues Projektformat, keine automatische Migration, kein HA-Neustart und keine Gerätesteuerung.

Lokal: alle 93 Testgruppen erfolgreich (393,761 s). GitHub Quality Gate für den exakten finalen Commit erfolgreich (7 min 41 s Workflow-Laufzeit, Gate 423,792 s). Die vorherige 1.1.43 wurde wegen eines CI-Browser-Timeouts nicht öffentlich freigegeben; der kumulierte Stand wurde vollständig erneut geprüft. Praktische HA-Prüfung bleibt erforderlich.

## Aenderungen 1.1.42 - vorheriger experimenteller Test


- **Automatisches Speichern:** Gueltige Aenderungen in Home Assistant nach 1,5 s Pause revisionsgeprueft speichern, optional abschaltbar. Neuere Eingaben waehrend eines Schreibvorgangs folgen danach; Studio-Wechsel wartet auf die Bestaetigung. Importierte/wiederhergestellte Entwuerfe werden weiterhin bewusst gespeichert. Bei Fehler oder Konflikt bleibt der Entwurf erhalten, statt blind erneut zu schreiben.
- **Kompaktes Studio:** schmalere Kopf- und Messwertleiste, Projekt- und Ansichtsmenues, groessere 3D-Flaeche auf Desktop und Mobilgeraeten.
- **Tueren:** Bei gemeinsamer sichtbarer Wand bleibt das Tuerblatt trotz Schnittansicht erhalten; schematische Zarge auch in Altprojekten. Unbekannter Kontakt gilt nicht als geschlossen; keine frei schwebende Warnung an einer ausgeblendeten Tuer.
- **Rendererwechsel:** Alte unsichtbare Importmarkierungen beim Wechsel zwischen WebGL und SVG werden entfernt. Aktive Darstellung wird aus dem aktuellen Modell neu aufgebaut.
- Kein neues Projektformat, keine automatische Migration, kein HA-Neustart und keine Geraetesteuerung.

Lokal: alle 93 Testgruppen erfolgreich (306,063 s). GitHub Quality Gate erfolgreich fuer den endgueltigen Commit (6 min 50 s Workflow-Laufzeit, Gate 378,609 s); vorherige CI-Laeufe deckten einen Rendererwechsel- und Kamera-Testfehler auf, die korrigiert und erneut vollstaendig geprueft wurden. Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.41 - vorheriger experimenteller Test

- **Thermostat am Heizkoerper:** Montage links oder rechts, oben oder unten, Ausrichtung senkrecht, in den Raum oder entlang des Heizkoerpers. Gemeinsame Geometrie im 2D-Plan und Studio-3D, mit Ruecksetzen auf den bisherigen Standard.
- **Pruefung:** Zwoelf Montagevarianten und ein echter Browser-Nutzertest fuer die Speicherung und den erneuten Ansichtswechsel. Waermedaten und HA-Zuordnungen bleiben unveraendert. Kein neues Projektformat.

Lokal: alle 92 Testgruppen erfolgreich (320,038 s). GitHub Quality Gate erfolgreich (6 min 35 s Workflow-Laufzeit, Gate 363,213 s). Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.40 - vorheriger experimenteller Test

- **Fensterbedienung:** Die Öffnungsart wird am jeweiligen Fassadenfeld eingestellt. Eine widersprüchliche globale Flügelauswahl entfällt bei eigenständigen Flügeln. Rückmeldung zu noch nicht übernommenen, abgelehnten und übernommenen Eingaben direkt am Feld; dauerhaft in HA speichern bleibt ein eigener Schritt.
- **Grafik:** Dreh- und Kippzeichen deutlich sichtbar, ohne den Klick auf das Glas zu blockieren.
- **Standard-Nutzertests:** Tatsächliche Maus- und Tastatureingaben für Tür zu Dreh-Kipp, Bildprüfung, Speicherung und Ansichtswechsel sowie Raumtemperatur, Sensorzuordnung, Heizkörpername, Maße und Zentrierung. Kein neues Projektformat.

Lokal: alle 90 Testgruppen erfolgreich (327,553 s); GitHub Quality Gate erfolgreich (4 min 43 s Workflow-Laufzeit, Gate 254,790 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.39 - vorheriger experimenteller Test

- **Live-Fensterkontakte:** Wenn der Einzelfluegel-Messwert in derselben Live-Aufnahme fehlt, wird ein eindeutig zugeordneter gueltiger HA-Kontakt desselben Objekts beruecksichtigt. Keine geratenen Zustaende, keine Vermischung mit dem Verlauf und keine Geraetesteuerung.
- **Frontend-Version:** Ein Hinweis unten im HA-Panel meldet eine Abweichung zwischen geladenem Frontend und installiertem Backend. Neuladen bleibt bewusst; ein vorhandener Entwurf wird nicht automatisch gespeichert oder verworfen.

Lokal: alle 89 Testgruppen erfolgreich (289,999 s). GitHub Quality Gate: erfolgreich im erneuten Lauf desselben Commits (6 min 33 s Workflow-Laufzeit, Gate 360,051 s); der erste Lauf ueberschritt das Zeitlimit eines Browser-Tests. Praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.38 - vorheriger experimenteller Test

- **Projektformat:** Vor einer notwendigen Migration erscheint oben ein Dialog mit alter und neuer Formatnummer, Grund, Migrieren / Abbrechen und optionalem JSON-Export. Abbruch bewahrt das bisherige Modell und den HA-Entwurf. Speicherung in HA bleibt ein eigener Schritt. Kein neues Projektformat.
- **Fensterflügel:** Vier schematische Rahmenprofile bewegen sich zusammen mit dem einzelnen dreh- oder kippbaren Glasflügel. Feststehende Profile, Flächen, U-Werte und Kontakte bleiben unverändert.

Lokal: alle 86 Testgruppen erfolgreich (361,738 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (5 min 58 s Workflow-Laufzeit, Gate 328,173 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.37 - vorheriger experimenteller Test

- **Fenster- und Balkontürsymbole:** Die Spitze des Öffnungsdreiecks liegt bei Dreh- und Dreh-Kippflügeln auf der Griffseite. Die reale 3D-Drehachse, Sensorzuordnungen, Maße und U-Werte bleiben unverändert. Kein Projektformatwechsel.

Lokal: 86 Testgruppen erfolgreich (287,390 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (4 min 39 s Workflow-Laufzeit, Gate 253,493 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.36 - vorheriger experimenteller Test

- **Studio als Live-Ansicht:** Heizkörper zeigen Messwerte, Momentanleistung und Sensorzuordnungen. Abmessungen, Einbauposition, Nennleistung und technische Planung bleiben im Layout Builder. Der direkte Bearbeiten-Knopf öffnet das ausgewählte Bauteil.
- **Importprüfung:** Die Detailleiste überdeckt die Importaktionen nicht mehr. Die Aktionen sind in Desktop- und Mobilansicht erreichbar.

Lokal: 86 Testgruppen erfolgreich (306,121 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (6 min 51 s Workflow-Laufzeit, Gate 372,021 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.35 - vorheriger experimenteller Test

- **Balkontuer:** Ein einzelner Dreh-Kipp-Fluegel kann einen eigenen HA-Kontakt erhalten. Bei offenem Kontakt bewegt sich nur der betreffende Fluegel, nicht die gesamte Fassade. Ein binaerer Kontakt unterscheidet nicht zwischen Dreh- und Kippstellung; die Darstellung ist schematisch.
- **Wandanschluesse:** Rechtwinklige magnetische Verbindung beruecksichtigt die tatsaechliche Wanddicke und mehrere angrenzende Kanten; lichte Raumabmessungen bleiben erhalten.

Lokal: 86 Testgruppen erfolgreich (399,589 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (6 min 23 s Workflow-Laufzeit, Gate 354,057 s). Nach Update HA Core neu starten; praktische HA-Pruefung bleibt erforderlich.

## Aenderungen 1.1.34 - vorheriger experimenteller Test

- **Raumweise Objektverwaltung:** Jedes Modellbauteil mit eigenem, von der HA-Entität unabhängigen Namen. Direkt auswählen, zuordnen und ändern; vorhandene Entitäten werden nicht doppelt dargestellt.
- **Entwurfsschutz:** Validierte Änderungen bleiben im selben HA-Browser-Tab erhalten. Revisionskonflikte werden sichtbar nicht überschrieben; Speichern wird ausdrücklich bestätigt.
- **Zeitleiste:** Standardmäßig verborgen, auf Abruf per Schaltfläche. Keine Änderung des Projektformats, keine Gerätesteuerung.

Lokal: alle 86 Testgruppen erfolgreich (267,734 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (5 min 40 s Workflow-Laufzeit). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.33 - vorheriger experimenteller Test

- **Fenster- und Fassadeneditor:** Glas- und Plattenfelder einzeln auswählen, freie Zentimetermaße und neue freie Felder, echte zusammenhängende T-Profile verschieben. Pfosten/Sprossen aus den Feldabständen automatisch berechnen.
- **Einzelne Flügel:** Festglas, Fensterflügel oder Balkontür mit Dreh-, Kipp- oder Dreh-Kipp-Funktion und separatem HA-Kontakt. Nur der ausgewählte bewegliche Flügel folgt seinem eigenen Kontakt.
- **Projektformat 9:** Erst bei ausdrücklich konfiguriertem Einzelflügel; älteren Stand als JSON sichern. Bestehende Modelle bleiben unverändert. Keine Gerätesteuerung.

Lokal: alle 86 Testgruppen erfolgreich (380,326 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (6 min 24 s Workflow-Laufzeit). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.32 - vorheriger experimenteller Test

- **Türen:** Zarge unabhängig vom Anschlag auf die Raumseite, Wandmitte oder gegenüberliegende Seite setzen. 2D und 3D verwenden dieselbe Einbauebene; lichte Maße und Wärmeberechnung bleiben unverändert.
- **Standard-Türblatt:** Neue Türen zeigen die schematische Öffnungsrichtung sofort, ohne erst den Anschlag umzuschalten.
- **Projektformat 8:** Nur bei ausdrücklicher neuer Tür-Einbauebene. Vorformat als JSON sichern; ältere Leser lehnen dieses Format ab.

Lokal: alle 84 Testgruppen erfolgreich (248,053 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (5 min 11 s Workflow-Laufzeit). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.31 - vorheriger experimenteller Test

- **Fensterfassaden:** Einzelne Glasfelder in opake Platten umwandeln, eigene Up- und Rand-Ψp-Werte eingeben. Glas-, Platten- und Rahmenflächen sowie Wärmeverluste separat berechnet; opake Felder werden tatsächlich undurchsichtig gezeichnet. Außenmaß bleibt erhalten. Gemeinsamer Kontakt bewegt nicht irrtümlich die gesamte Fassade; individuelle Kontakte je Flügel folgen separat.
- **Projektformat 7:** Erst beim ausdrücklichen Einbau einer opaken Platte; vorab den bisherigen JSON-Stand sichern und über Sicherung vor Format 7 exportieren. Alte Projekte bleiben beim Laden unverändert. Ältere Leser lehnen Format 7 ab, für Rückwechsel ursprüngliche JSON-Sicherung verwenden.
- **Studio:** Dialog zum Umbenennen passt ohne horizontalen Scrollbalken auch in schmale HA-Ansichten. Gespeicherte Geometrie, Wärmedaten und Zuordnungen bleiben unverändert.

Lokal: 84 Testgruppen erfolgreich (104,4 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (6 min 23 s; Gate 343,275 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.30 - vorheriger experimenteller Test

- **Raumgeräte zuordnen:** Tatsächliches HA-Gerät für Heizkörperthermostat und externen Raumfühler wählen. Passende Ist-, Soll- und Feuchtewerte werden vorgeschlagen. Mehrdeutige Sensoren müssen ausdrücklich ausgewählt werden; Temperaturkorrekturen und Rohrtemperaturen werden nicht als Raum-Ist vorgeschlagen. Gemeinsames revisionsgeprüftes Speichern. Einzelentitäten weiterhin unter Erweitert.
- **Thermostat am Heizkörper:** Direkt anklickbarer schematischer Thermostatkopf im Studio, öffnet den passenden Heizkörperinspektor. Zugeordnete Raumthermostate und passende HA-Bereiche stehen in der Auswahl zuerst, weitere Messfühler sind optional aufklappbar.
- **Sensorstatus:** Rotes Pulsieren bei fehlender Zuordnung und tatsächlich nicht verfügbaren/ungültigen Live-Daten mit unterschiedlichen Hinweisen. Bei reduzierter Bewegung statisch; wieder verfügbare Daten beenden die Warnung. Raumtemperatur, modellierte Fenster-/Tür-/Lüfterkontakte, Thermostat am Heizkörper und im Live-Snapshot enthaltene geplante Gerätemarker; keine Offline-Annahme aus fehlenden Momentaufnahmen oder Replay-Daten. Keine Steuerbefehle.

Lokal: 84 Testgruppen erfolgreich (103,0 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (6 min 9 s; Gate 312,005 s). Projektformat unverändert. Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.29 - vorheriger experimenteller Test

- **Importprüfung:** Rückmeldung am Prüffeld während des Speicherns und bei Erfolg oder Fehler. Nur bestätigte Meldungen verlassen die aktive Liste; historische Angaben bleiben im eingeklappten Archiv. Bei Backendfehler bleibt die Warnung offen. Nach dem Update muss HA Core neu gestartet werden.
- **Fenster:** Bauteilzeichnung endet exakt an den gemessenen Kanten, auch bei Auswahl und Kontaktstatus; einzelne Glasfelder gezielt anklicken und bearbeiten.
- **Pfosten und Sprossen:** Gemeinsame Profile zwischen zwei echten Glasfeldern in der direkten 3D-Ansicht mit der Maus verschieben. Außenmaß und Profilbreite bleiben erhalten. Zentimeterraster, Geometrieprüfung, Undo/Redo. Mehrdeutige T-Stöße und Teilprofile noch nicht unterstützt. [Anleitung](docs/WINDOW_PROFILE_DRAG.md).
- **Balkone:** Optionale Geländer (aus / 1,00 / 1,10 / 1,20 m) folgen freien Konturkanten, keine Geländer an eindeutig angrenzenden Fassaden oder anderen Außenbereichen. Keine thermische Fläche.
- **Ventildatenbank:** Sieben Herstellerkennlinien für Heimeier V-exact II, Oventrop AV 6 und AV 9, P-Band und Druckbereich; Eclipse und eigene Kennlinien bleiben verfügbar. [Herstellerquellen und Grenzen](docs/VALVE_CATALOG.md).

Lokal: 84 Testgruppen erfolgreich (102,2 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (5 min 6 s; Gate 276,6 s). Projektformat unverändert. Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.28 - vorheriger experimenteller Test

- **Projektname:** In Studio umbenennen, ohne Geometrie, Wärmedatenstatus oder private Sensorzuordnungen zu verändern. Sichere revisionsgeprüfte HA-Speicherung, keine Überschreibung fremder Profile.
- **HA-Zuordnung:** Aufklappbare Bereiche für Räume, Energie, Wetter, Geräteaktivität, Verbraucher und Gerätepositionen. Zugeordnete, passende und freie Entitäten werden getrennt angezeigt. Raumdetails bieten gezielte Sensorvorschläge.
- **Importprüfung:** Historischen Hinweis ausdrücklich als geprüft markieren oder über die Positions-/Maßbestätigung im Layout Builder erledigen. Originalmaß bleibt nachvollziehbar. Tatsächliche spätere Geometrieänderung öffnet den Hinweis wieder; keine automatische thermische Freigabe.
- **Heizkörper und CAD:** Geometriemaße auf ganze Zentimeter anzeigen und bei bewusster Eingabe runden, Altmaße unverändert erhalten. Rückseitenabstand korrekt in m, keine wissenschaftliche Schreibweise. Hersteller-Bautiefe Purmo Compact 60/70/102/152 mm ausdrücklich auf Zentimeter übernehmen; manuelle Messwerte haben Vorrang. 13-cm-Hinweis nur bei fehlender Tiefe.
- **Live-Temperaturen:** Kleine Server/Browser-Uhrabweichung beim empfangenen Live-Wert tolerieren; bei ungültig/offline den zuletzt gültigen Wert mit Zeit als nicht live darstellen, niemals für aktuelle Wärmeberechnung oder historische Lücken verwenden.

Lokal: 84 Testgruppen erfolgreich (105,5 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (3 min 51 s). Praktische HA-Prüfung bleibt erforderlich.

## Änderungen 1.1.27 - vorheriger experimenteller Test

- **HA-Sensorzuordnungen:** Dauerhaftes Speichern im privaten HA-Profil ist die primäre Aktion. Der Sitzungsmodus ist ausdrücklich gekennzeichnet. Die Wiederherstellung beim erneuten Öffnen des Dashboards wurde in einem isolierten HA-Browserfixture geprüft.
- **Importprüfung:** Kompakte klickbare Markierungen und Prüfpunkte mit betroffenem Raum, Bauteil, Maßen und konkreter Prüfanweisung. Nicht übernommene Objekte werden nicht künstlich erzeugt.
- **Neon-Ansicht:** Dunklere halbtransparente Wände, dünne Cyan-Konturen an echten Wandkanten und Öffnungen, dezentes Raster und Schatten. Keine erfundenen Sensor- oder Wetterwerte.
- **Zeitachse:** Halbtransparente Bedienung direkt im 3D-Feld, mit direktem Knopf zum Laden des 24-Stunden-Verlaufs aus HA. Keine zusätzliche Seite für die Wiedergabe. Die Kamera berücksichtigt die Bedienelemente.
- **Studio-Oberfläche:** Auf Abruf einblendbare Navigation und Detailfenster; kompakte halbtransparente Live-Info im rechten oberen Bereich. Studio, Builder und Manifest zeigen dieselbe Versionsnummer. Keine automatische Projektmigration; keine Gerätebefehle.

Lokal: 84 Testgruppen erfolgreich (96,9 s Gesamtlaufzeit); GitHub Quality Gate: erfolgreich (4 min 28 s). Praxisprüfung in HA weiterhin erforderlich.

## Änderungen 1.1.26 - vorheriger experimenteller Test

- **Aktualisierung:** Panel, Layout Builder, Studio, eigene JavaScript-Module und CSS werden versionsgebunden geladen. Wechsel zwischen Studio und Builder behalten die Versionsnummer in der URL. Dies soll veraltete Oberflächen nach HA-Updates verhindern.
- **Fenster und Heizkörper:** Physische Tiefenmasken zwischen Bauteilen verhindern, dass ein überlappendes Fenster den näheren Heizkörper verdeckt. Bei offline/nicht zugeordneten Kontaktsensoren bleibt die statische Fenstergeometrie mit gelber/roter Kennzeichnung sichtbar, ohne einen Öffnungszustand vorzutäuschen.
- **Studio-Dialoge:** Schließen/Abbrechen funktioniert unabhängig von Formularvalidierung auch im HA-Sandbox-iframe. Nicht gespeicherte Zuordnungsentwürfe werden verworfen.
- **Speichern von Sensorzuordnungen:** Zuordnungen übernehmen gilt nur für die Sitzung. Für dauerhafte Zuordnung in HA speichern bzw. pro Raum die Speicheraktion verwenden.
- **Kompatibilität:** Projektformat unverändert. Keine automatische Modellmigration oder Fremdgerätebefehle.

Lokal: 83 Testgruppen erfolgreich (95,7 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (6 min 25 s). Praxisprüfung in HA weiterhin erforderlich.

## Änderungen 1.1.25 – vorheriger experimenteller Test

- **Vollflächige Hausübersicht:** Studio in einer nativen Dashboard-Panelansicht mit Raumfokus, Zeitachse und Overlays. Eigenständige Neon-Optik mit halbtransparenten Wänden, Cyan-Konturen und Schatten; keine erfundenen Wetter- oder Sonnenwerte.
- **Sensoren und Heizkörper:** Vorschläge für unzugeordnete Entitäten aus HA-Bereichen; Zuordnungen gezielt speichern oder entfernen, ohne HA-Entitäten zu löschen. Heizkörper-Nenndaten direkt im Studio bearbeiten, revisionssicher und ohne Gerätebefehle.
- **Planung und Navigation:** Besserer CAD-Kontrast, zentrierte Raumnamen, kontextabhängige Eigenschaften, anklickbare Importwarnungen mit Bauteilfokus und direkter Wechsel zwischen Layout Builder und Studio. Wärmepfeile nur bei tatsächlich berechenbaren Wärmeströmen.
- **Fenster, Türen und Heizkörper:** Ein bis drei Fensterflügel und Bauarten, Türanschlag/Öffnungsseite spiegeln, symmetrische Verteilung auf der Wand; verbesserte Raum- und Eckenkollisionen für Heizkörper sowie Schnittansicht. Die individuelle Animation einer kompletten Pfosten-Riegel-Fassade ist noch nicht enthalten.
- **U-Wert-Wandgruppen:** Wände einheitlichen Gruppen zuordnen, gemeinsame Wandwerte synchronisieren. Das Projektformat 6 wird erst beim Verwenden von Wandgruppen aktiviert; vorher JSON sichern. Ältere Versionen lehnen Format 6 bewusst ab, statt die Heizlast falsch zu berechnen. Bestehende Modelle werden nicht beim Installieren migriert.

Lokal: 82 Testgruppen erfolgreich (90,4 s Gesamtlaufzeit); GitHub Quality Gate erfolgreich (5 min 59 s). Die reale HA-Installation muss weiterhin praktisch geprüft werden. Keine Stable-Freigabe.

## Installation – Home Assistant 2026.12.x

1. Vollständiges HA-Backup und vorhandenes Planerprojekt sichern.
2. Einstellungen → Marketplace → Aus Link hinzufügen → https://github.com/Majesty2699/Home-Thermobuilder-HA-Test. Kategorie Integration, falls erforderlich.
3. Im Repository-Menü **Vorabversionen einbeziehen** einschalten. **Informationen aktualisieren** prüft auf die aktuelle nummerierte Version; falls bisher als Commit installiert, **Andere Version installieren** → 1.1.53 wählen.
4. Integration installieren/aktualisieren. Bei bereits geladener Integration bietet HA den notwendigen Core-Neustart ggf. als Reparaturmeldung an. Einen passenden Zeitpunkt wählen und den Browser anschließend vollständig neu laden.
5. Einstellungen → Geräte & Dienste → Integration hinzufügen → ThermoBuilder (nur wenn noch nicht eingerichtet). Als Administrator den Planer in der Seitenleiste öffnen. Erst ein neutrales Testprojekt prüfen, dann eigene Planung laden, Sensoren zuordnen und ausdrücklich **In HA speichern**.

## Native Dashboardkarten – keine manuelle Ressource

Die Integration lädt die nativen Karten automatisch. Eine bereits manuell hinzugefügte native Ressource unter /thermobuilder-assets/native-card.js kann bewusst entfernt werden, damit die automatisch geladene Version eindeutig ist. Fremde Karten bleiben unverändert.

### Vollflächiges Dashboard (neu)

Eine neue HA-Dashboard-Ansicht im Layout **Panel (eine Karte)** anlegen und folgende Karte hinzufügen:

    type: custom:thermobuilder-dashboard-card

Die Ansicht lädt Studio mit Hausmodell, Zeitachse halbtransparent direkt im Hausfeld, Raumdetails und funktionalen Overlays. Die beiden kompakten Karten unten können weiterhin unabhängig verwendet werden. Speichern/Modellbearbeitung bleiben Administratoren vorbehalten.

### 3D-Zuhause und Aktivität

In der Kartenauswahl nach ThermoBuilder suchen oder eine manuelle Karte hinzufügen:

    type: custom:thermobuilder-live-card
    title: Zuhause

Neon ist die Standard-Darstellung; über das Moduswechsel-Symbol oben kann die plastische Architekturansicht gewählt werden, ohne Kamera/Fokus oder Daten zu verändern. Lokale WebGL2-Szene mit Beleuchtung, Schatten, illustrativen Bodenmaterialien, transparenten Fenstern und tatsächlicher Modellgeometrie. Maus oder ein Finger drehen/neigen, rechte/mittlere Maustaste oder zwei Finger verschieben, Mausrad/Pinch zoomen. Raum antippen oder Meldung anklicken: sanfter Raumfokus. Gesamtansicht, Innen-/Außenansicht und Wärmeströme per Symbol. Bei fehlendem WebGL2 bleibt die interaktive SVG-Ansicht verfügbar (optional renderer: svg). Keine Fototexturen oder erfundenen Möbel. Eine begrenzte automatische Wiederherstellung behebt Kontextverlust und erneutes Einhängen der Karte ohne manuelles F5.

Aktivitätsfeed mit offenen/geschlossenen Fenstern/Türen, laufender/gestoppter Lüftung und zugeordneten nicht verfügbaren/wieder verfügbaren Sensoren (maximal 20 Meldungen seit Öffnen der Karte). Die 24-Stunden-Zeitleiste ist in Studio und der Vollflächenansicht verfügbar; der kompakte Aktivitätsfeed bleibt eine Live-Übersicht.

### Wärmedaten

    type: custom:thermobuilder-thermal-card
    title: Wärmedaten

Raum wählen und Außen-/Raum-/Thermostat-Isttemperatur, Sollwert, Feuchte sowie berechneten Wärmebedarf anzeigen. Beide Karten nutzen dieselbe gespeicherte Planung. Fehlende Sensorwerte bleiben leer.

### Alternative: manuelle statische Exportkarten

JavaScript-Datei im Planer exportieren. Der File Editor zeigt /config/ häufig als homeassistant/ an; unter www/community/ ein eigenes Verzeichnis thermobuilder-manual anlegen. thermoplan-card.js in homeassistant/www/community/thermobuilder-manual/ ablegen. Einmalig /local/community/thermobuilder-manual/thermoplan-card.js als JavaScript-Modul registrieren. Die folgenden beiden Kartentypen einzeln hinzufügen:

    type: custom:thermoplan-card
    title: Zuhause

    type: custom:thermoplan-thermal-card
    title: Wärmedaten

Diese SVG-Alternative enthält das private Modell in der Datei: nicht öffentlich teilen. Erneuter Export bei Geometrieänderung, Browser neu laden. Native Karten brauchen weder dieses Verzeichnis noch einen Datei-Upload.

## Versionsupdates

Der HA-Marketplace verwaltet Updates und Neustart-Reparaturmeldungen. Neue Testversionen werden als GitHub-Pre-Release mit zur Manifestversion passendem Tag veröffentlicht. Für dieses externe Repository ist eine verbundene GitHub-Anmeldung zur periodischen Prüfung nötig; HA aktualisiert Metadaten beim Start und alle 48 Stunden. Sofortige Prüfung: Repository-Menü → Informationen aktualisieren. Siehe [HA Marketplace](https://www.home-assistant.io/integrations/marketplace/) und [Release-Dokumentation](https://contributors.home-assistant.io/marketplace/guides/releases/). Updates und Neustarts werden nicht durch ThermoBuilder selbst erzwungen.

## Änderungen 1.1.24 – vorheriger experimenteller Test

- **Neon als Grundansicht**, mit Moduswechselknopf oben zur plastischen Architekturansicht. Kamera, Zoom, ausgewählter Raum und Live-Zustände bleiben beim Wechsel erhalten. Optional appearance: architectural in der Karten-YAML.
- **Weißer Grundriss behoben:** Das Wiedereinhängen einer unveränderten HA-Karte erzeugt den Renderer erneut. Beim Kontextverlust wird automatisch auf die bedienbare Vektoransicht gewechselt und einmalig WebGL wiederhergestellt. Verborgene Karten behalten die letzte gültige Auflösung und rendern beim Wiedererscheinen erneut.
- **Automatische, begrenzte Wartung:** Nach erfolgreicher nativer Kartenregistrierung und wenn HA die Storage-Ressourcen geladen hat, werden nur ältere oder gleich versionierte redundante ThermoBuilder-native Modul-URLs entfernt. Die vorherige URL und der Typ werden zuvor im privaten HA-Store thermobuilder.resource_maintenance gespeichert. Bei unklarer Kompatibilität, fehlender Neuregistrierung oder Sicherungsfehler bleibt alles erhalten. Keine Änderung an fremden Karten, neuerer manueller Ressource, YAML, statischen Kartenexporten, Projektmodellen oder Backups.
- Keine Stable-Freigabe. Die praktischen Tests der HA-Installation, Datenzuordnungen und Kartenfunktionen bleiben erforderlich.

## Änderungen 1.1.8 – experimenteller Test

- Räume direkt als Rechtecke oder freie geschlossene Kontur im Grundriss zeichnen: sichtbare Maß-/Flächenvorschau, Raster, Magnet, Konfliktprüfung, Abbruch und Undo.
- Zwei native Dashboardkarten mit intuitivem Raumfokus, Aktivitätsfeed und getrennten Wärmedaten.
- Echte WebGL2-Szene mit lokalen, verifizierten Three.js-Bibliotheken, Licht/Schatten/Glas und statischer SVG-Rückfallansicht.
- Automatische HA-Kartenregistrierung; nummerierte Marketplace-Vorabversion mit Aktualisierungsanleitung.
- Keine Änderung von Benutzermodellen durch Installation. Keine Stable-Freigabe; praktische HA-Abnahme der Karten, gespeicherten Modelle, Live-Zustände und Updates erforderlich.

## Datenschutz und Bibliotheken

Dieses Repository enthält ausschließlich die Testintegration, die notwendigen Bibliotheken und allgemeine Dokumentation. Keine echten Grundrisse, Zugangsdaten, realen Sensorzuordnungen oder Entwicklungs-Tests. Private Projektdateien und HA-Konfigurationen nicht in öffentliche Issues hochladen. Keine externe Laufzeit-CDN oder Telemetrie.

PDF.js 6.5.438: unveränderte Vendor-Dateien und Lizenzhinweise unter custom_components/thermobuilder/www/pdfjs/. Three.js 0.180.0 (r180), MIT: unveränderte Runtime und Lizenz unter custom_components/thermobuilder/www/three/. Individuelle Quellprüfsummen unter docs/.

Version: **1.1.53** (isolierter HA-Teststand, keine Freigabe zur produktiven Nutzung).
