# Verbindlicher Architektur- und Entwicklungsstandard für ThermoBuilder

Stand: 29.12.2026. Zielstruktur gemäß der gemeinsam festgelegten Anforderungen; gilt ab der nächsten neuen Entwicklungsaufgabe. Bestehende Module werden schrittweise migriert; kein Anspruch auf bereits vollständige Umsetzung oder formale Normzertifizierung.

## Verzeichnisstruktur

    src/
      model/
        shared/
          masse.js
          koordinaten.js
        gebaeude/
          geschoss.js
          raum.js
          wand.js
        fenster/
          fenster.js
          glasfeld.js
          fluegel.js
        heizung/
          heizkoerper.js
          thermostat.js
          ventil.js
      view/
        shared/
          raumbeschriftung.js
          statusanzeige.js
          drei-d-renderer.js
        layout-planer/
        studio/
        dashboards/
      services/
        home-assistant-api.js
        projekt-speicher.js
        projekt-anwendungsdienst.js
      fachlogik/
        waerme/
          heizlastberechnung.js
        heizung/
          hydraulischer-abgleich.js
      validierung/
      schnittstellen/
      adapter/
        home-assistant/
        lokal/
    custom_components/thermobuilder/
      manifest.json
      __init__.py
      config_flow.py
      coordinator.py (falls benötigt)
      www/ (erzeugte und geprüfte Runtime)
    tests/
      einheiten/
      integration/
      browser/
      referenzfaelle/
    docs/
      entscheidungen/
    tools/
    .github/workflows/

Die Namen src/model, src/view, shared und services sind fest. Eigene Dateien erhalten sprechende deutsche Dateinamen mit ASCII-Umschreibung (ae/oe/ue/ss). Die Erweiterung richtet sich nach der bestehenden Ladeart (.mjs, .js, .py). Groesse und Zusammensetzung entscheiden, wann ein Fachobjekt einen Unterordner mit Unterklassen braucht. Keine leeren Platzhalterordner.

## Verantwortlichkeiten

- Model: Datenobjekte und ihre konsistenten fachlichen Eigenschaften. Wiederverwendbare Datentypen unter model/shared. Keine GUI, DOM-Zugriffe, HTTP-Aufrufe oder Persistenz in Datenobjekten. Ein Heizkoerper hat genau eine fachliche Identitaet, unabhaengig von seiner Darstellung.
- View: Komponenten fuer Planer, Studio, Dashboards und kleinere Einzelteile. Identische fachliche Darstellung und Bedienlogik an mehreren Stellen unter view/shared; bestehende Darstellung darf nicht jeweils kopiert werden. Views lesen Modelle und rufen Services auf, aendern gespeicherte Daten nicht heimlich. Warnung und Objektname sind getrennt.
- Services: Anwendungsfälle, Import, Speicherung und Ablaufkoordination über explizite Schnittstellen. Kein DOM oder Renderer.
- Fachlogik: deterministische Heizlast, Fensterflächen, Geometrie, Hydraulik, Ventilkennlinien. Keine Netzwerk-, Speicher- oder UI-Abhängigkeit.
- Schnittstellen: explizite Datenverträge und Ports für Speicherung/HA, einschließlich Versions- und Fehlervertrag.
- Adapter: konkrete Umsetzung von Home Assistant WebSocket/REST und Browser-/Datei-Speicher; die Fachlogik kennt diese nicht.
- Validierung: Modell-/Datengrenzen und fachliche Plausibilitaet. Gemeinsame deterministische Prueffaelle fuer Browser und HA-Backend, kein Duplizieren derselben Regel in einzelnen Views.

## Objektzentrierte Datenversorgung (ab 31.12.2026)

Jedes Fachobjekt (Heizkörper, Fenster, Tür, Raum, Wand, Lüftung usw.) besitzt genau eine stabile Objekt-ID und genau eine fachliche Konfiguration. Sensorzuordnungen gehören logisch zum Objekt beziehungsweise zu seinen eindeutig benannten Messrollen; individuelle HA-Entitäten werden weder im Code noch in mehreren Ansichten separat hinterlegt.

Beispiel Heizkörper: Das Objekt liefert über einen definierten Lesevertrag Geometrie, Typ, Nennleistung, Exponent, Sensorzuordnungen sowie den aktuell belegten Zustand und die abgeleitete Heizleistung. Messungen führen Einheit, Herkunft, Zeitpunkt und Verfügbarkeit. Unbekannte Werte bleiben unbekannt. Die Anwendung erzeugt den lesenden Datensatz aus kanonischem Modell und einem aktuellen bzw. historischen HA-Snapshot; es gibt keine dauerhaft gespeicherten Kopien der Livewerte im Projekt. Mehrfache Anzeigen nutzen denselben Datensatz und dieselbe Fachberechnung. Änderungen erfolgen ausschließlich über die zuständigen Modulbefehle; Grundriss, Objekte und Thermo behalten ihre getrennten Eingabebereiche und Sperren.

Nicht sämtliche Daten in ein riesiges Objekt oder einen globalen Service verschieben: Modell, Messwertauflösung, Fachberechnung und Anzeige behalten ihre Verantwortung. Der gemeinsame Lesevertrag verbirgt unnötige interne Abhängigkeiten, nicht die Herkunft oder Gültigkeit von Daten. Stichproben und Integrationsprüfungen müssen identische belegte Werte in allen Ansichten am gleichen Datenstand zeigen.

## Benennung

Sprechende deutsche Funktions-, Variablen- und Klassenbezeichner; PascalCase fuer Klassen, camelCase fuer JS-Variablen/Funktionen, snake_case in Python (z. B. heizkoerperLeistung bzw. heizkoerper_leistung). Variablen mit eindeutiger Einheit, wenn sonst Verwechslungen moeglich sind: vorlauftemperaturC, volumenstromLiterProStunde, wanddickeMeter. Einbuchstabige Variablen bei Fachobjekten vermeiden: raum statt r, wand statt w, heizkoerper statt c. Lokale Schleifenindizes und dokumentierte Formelzeichen (U, n, x, y) sind fachlich begruendete Ausnahmen. Englische API-Konventionen und persistierte Feldnamen sind keine internen Stilvorgaben.

## Ist-Analyse und Migrationsreihenfolge

Erste echte Auslagerung im Developer: `src/view/layout-planer/arbeitsansichten.js` verwaltet die vier Arbeitsansichten mit expliziten Eingabe-Abhängigkeiten und ohne Speicherzugriff. `ui.js` ist weiterhin der Legacy-Controller und ruft die Modul-Schnittstelle auf; `build.mjs` integriert sie für die offlinefähige HTML-Ausgabe. Keine zweite Implementierung. Weiteres Refactoring erfolgt je Fachverantwortung.

| Bestehende Datei | Heutige Mischung | Ziel |
| --- | --- | --- |
| core.js | Geometrie, Heizlast, Fenster, Hydraulik, SVG und Validierung | Fachmodell, Fachlogik, gemeinsame View |
| ui.js | Bearbeitung, Modellvalidierung, Speicherung, Anzeige | view/layout-planer, services, validierung |
| studio/main.mjs | Controller, Zuordnungen, UI, Speicheraktionen | view/studio, services |
| studio/radiator-inspector.mjs | Modell, Patchpruefung, Messwerte, Rendering | model/heizung, validierung, services, view/shared |
| studio/pane-leaf.mjs | Modellvalidierung, Kontaktstatus, Fluegelpose | model/fenster, services, view/shared |
| studio/scene.mjs | Metriken und Live-Status, 3D-Aufbau | view/shared, view/studio, services |
| studio/timeline.mjs | Historiennormalisierung und GUI | services, view/shared |
| studio/outdoor.mjs | Außenflaechenvalidierung, Import, Rendering | model/gebaeude, services, view/shared |
| HA model.py | Python-Validierung und Heizlast | Model/Fachlogik/Validierung analog |
| HA panel.js, ha-source.mjs | Schnittstellenkommunikation | services |
| scene-3d.mjs | gemeinsame echte WebGL-Szene | view/shared |

Migration erfolgt portionsweise mit gleichwertigen Funktions-/Browser-/HA-Tests. Quellmodule haben genau einen Verantwortungsbereich und eine Implementierung; bestehende Importpfade werden bei Bedarf durch kleine dokumentierte Adapter erhalten. Erzeugte Runtime-Dateien sind Build-Produkte, keine zweite Entwicklungsquelle. HA-Pflichtdateien (z. B. manifest.json, __init__.py, config_flow.py), API-Befehle, Entity-IDs und Projekt-JSON-Feldnamen nicht bloß zur sprachlichen Vereinheitlichung umbenennen. Drittanbieterdateien bleiben bytegenau erhalten.

## Freigabekriterien

- Keine zyklischen Schichtenabhaengigkeiten; Model kennt View und HA nicht, View kennt keine privaten HA-Speicherinternas.
- Gleiche serialisierte Projekte, Revisionen, Zuordnungen und fachliche Ergebnisse wie vorher, ausser explizit freigegebenen Funktionsaenderungen.
- Normale Nutzertests und analytische JS/Python-Referenztests bleiben erhalten. Keine Umstellung per globaler Suchen/Ersetzen-Aktion.
- Neue Dateien pruefen (Datenschutz und Vendor-Pruefsummen), Developer und HA-Test erst nach vollstaendigem lokalem und GitHub Quality Gate.

## Verbindlicher Architekturvergleich für jeden Release
- Bei jeder Developer-, Beta- und Stable-Freigabe aus dem exakten geprüften Commit eine interaktive Architektur- und Abhängigkeitsansicht (HTML) sowie statische Übersicht (SVG/PNG) und maschinenlesbaren Graphen (JSON) erzeugen.
- Vergleich mit dem letzten veröffentlichten Release desselben Kanals; beim ersten Release mit dem eindeutig benannten Ausgangsstand. Knoten und Kanten als neu, entfernt, geändert oder unverändert markieren; verschobene/umbenannte Module nachvollziehbar kennzeichnen, keine geratenen Zusammenhänge.
- Model/View/Shared/Services/Validierung, Import-/Aufrufabhängigkeiten, wichtige Einstiegspunkte, erzeugte Artefakte und Vendor-Grenzen sichtbar machen; dynamische oder unbekannte Abhängigkeiten ausdrücklich markieren. Graph ist keine vollständige Laufzeitaufrufanalyse.
- Freigabe mit Versionsnummer, Commit, Vergleichscommit, Zeitpunkt, Graph-Zusammenfassung und Release Notes verknüpfen. Nur neutrales Quellcode-Metadatenmaterial veröffentlichen; keine privaten Projekte, Sensorwerte, HA-Entitäten, Zugangsdaten oder absoluten lokalen Pfade.
- Automatisierte Freigabeprüfung: erzeugte Artefakte müssen zum exakten Commit und zum Vergleichsstand passen; Knoten-/Kantendelta vollständig, keine kaputten Links, grafische Lesbarkeit und interaktive Filter prüfen. Kein Release ohne vollständiges Architekturpaket und dokumentierte Code-Optimierungen. Unveröffentlichte Zwischencommits bleiben möglich.


### Reproduzierbarer Nachweis aus Git

`node tools/architektur-graph.mjs beta <kandidat> <vorherige-beta-SHA> <ausgabeordner>` erzeugt `architektur.html`, `architektur.svg`, `architektur.json` und `architektur-pruefsummen.json` mit Commit, Vorgänger, Kanal und SHA-256 der drei Artefakte. Bei Stable die vorherige origin/main-SHA und Kanal `stable` verwenden. Der exakte Vorgänger ist verpflichtend; `check-promotion.mjs ... --architecture-dir <ausgabeordner>` regeneriert erwartete Dateien und lehnt jede Abweichung ab. Der Ordner liegt außerhalb des Freigabe-Commits, damit dessen Hash sich nicht selbst referenziert. Release Assets an exakt diesen Tag anhängen. Keine persönlichen Daten, keine absoluten Pfade und keine dynamischen Rohwerte ausgeben. Bestehende, nicht identische Ausgabedateien werden nicht überschrieben.

Die statischen Kanten sind Datei-Importe/Assets und dokumentierte Build-Inklusionen/-Kopien. Importpfeile laufen vom Nutzer zur Abhängigkeit, Buildpfeile vom Ausgang zum Produkt. Die HTML-Ansicht zeigt bei Knotenauswahl ein- und ausgehende Kanten mit Status; Suche, Statusfilter und vollständige Pfad-Tooltips unterstützen die Prüfung. Dynamische Referenzen werden gezählt statt auf Verdacht aufgelöst. Die statische Analyse beansprucht keine vollständige Aufrufgraph- oder Typanalyse.


## Begründung aus Standards und realen Projekten (29.12.2026)

Es gibt keine universelle vorgeschriebene Ordnerstruktur für 3D-/Home-Assistant-Anwendungen. ISO/IEC/IEEE 42010:2022 beschreibt Anforderungen an die Dokumentation einer Architektur und deren Sichten, nicht die Namen von Verzeichnissen oder ein verbindliches Entwicklungsframework. Unser interner Standard nimmt die Architektur-Dokumentation als Vorbild und kombiniert sie mit nachgewiesenen Praktiken. [ISO 42010](https://www.iso.org/standard/74393.html).

- **Home Assistant:** vorgegebene Einstiegspunkte im HA-Integrationsordner unverändert beibehalten, darüber hinaus Fachlogik, API-Adapter und Tests trennen. `manifest.json`, `__init__.py`, `config_flow.py`, Plattformdateien und Übersetzungsstruktur folgen HA-Konventionen. Python-Backend-Tests außerhalb des ausgelieferten Ordners. [Offizielle Dateistruktur](https://contributors.home-assistant.io/core/integrations/file-structure/) · [Integrationskonzepte](https://contributors.home-assistant.io/core/integrations/concepts/).
- **HA-Floorplanner:** vergleichbares reales Projekt trennt gemeinsames Gebäude-Datenmodell, 2D-Editor, 3D-Geometrie, Geräte-Anbindung und Backend-API, nutzt revisionsgeschützte Speicherung und echte Browser-Tests mit simuliertem HA. ThermoBuilder übernimmt daraus das Strukturprinzip, nicht GPL-Code oder fertige Funktionen. [Architektur des Vergleichsprojekts](https://github.com/BuRnEd4AiM/HA-Floorplanner/blob/main/docs/ARCHITECTURE.md).
- **Home Assistant Frontend:** isoliert demonstrierbare wiederverwendbare Komponenten/Dashboardkarten sind Vorbild für gemeinsame Views und unsere neutralen Browser-Fixtures. [Frontend Gallery](https://github.com/home-assistant/frontend/blob/dev/gallery/src/pages/concepts/home.markdown).
- **Clean Architecture:** Abhängigkeitsrichtung nach innen, explizite Verträge und getrennte Verantwortlichkeiten; kein Zwang zu Microservices oder einem Framework. [Microsoft Architekturprinzipien](https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles).
- **ES-Module und PEP 8:** JS-Module mit ausdrücklichen Imports/Exports und kleinen öffentlichen Schnittstellen; Python-Module und Funktionen in snake_case, Klassen in PascalCase. Deutsch für interne Bezeichner in beiden Laufzeiten; bestehende öffentliche oder HA-vertragliche Namen bleiben Englisch. [MDN JavaScript-Module](https://developer.mozilla.org/de/docs/Web/JavaScript/Guide/Modules) · [PEP 8](https://peps.python.org/pep-0008/).
- **C4:** Systemkontext (Nutzer, Browser, Home Assistant, lokale Daten), Container (Browser, HA-Backend, privater Speicher), Komponenten innerhalb der Fachbereiche und bei Bedarf detaillierter Datei-/Codegraph. Je Beta/Stable exakt zum Commit inkl. Vergleich, kein Anspruch auf vollständigen Laufzeitaufrufgraph. [C4-Modell](https://c4model.com/diagrams.html).

## Abhängigkeitsregeln und verbindliche Review-Checkliste

| Schicht | Darf abhängen von | Darf nicht abhängen von |
|---|---|---|
| model | model, model/shared | View, Services, Adapter, DOM, Netzwerk |
| fachlogik | model, fachlogik | View, Services, Adapter, DOM, Netzwerk |
| validierung | model, fachlogik, validierung | View, konkrete Adapter, Netzwerk |
| schnittstellen | model, schnittstellen | konkrete Adapter und Views |
| services | model, fachlogik, validierung, schnittstellen, services | View, konkrete Adapter |
| adapter | schnittstellen, model, validierung, adapter | View; Zugriff auf private Daten nur über dokumentierte Operationen |
| view | model, fachlogik, validierung, schnittstellen, services, view | direkter HA- oder Speicherzugriff |
| composition root | alle Schichten | keine Fachlogik |

Keine zirkulären Module. Externe Protokollnamen, Dateischlüssel und Projektformat nicht wegen Sprache oder Umstrukturierung verändern. Eine fachliche Regel hat je Laufzeit genau eine Implementierung. JS/Python sind getrennte ausführbare Laufzeiten: gemeinsame neutrale Prüffälle, Referenzwert-Toleranzen und Ergebnisvertrag garantieren fachliche Gleichheit statt einer unzulässigen Abhängigkeit zwischen UI und Server.

Ab jetzt: neue Funktionen zuerst in passendem Fachmodul, nicht durch Konzentrieren weiteren Codes in `core.js`, `ui.js` oder `studio/main.mjs`; diese Altmodule schrittweise als dünne Adapter/Kompositionswurzeln ablösen. Pro Änderung: Verantwortlichkeit begründen, Schnittstelle und Einheiten dokumentieren, fachliche Unit-Tests, Integrationstest an der I/O-Grenze und realer Standard-Nutzertest für sichtbares Verhalten. Bei einer Architekturentscheidung mit bleibender Wirkung kleines ADR in `docs/entscheidungen/` mit Anlass, Optionen, Entscheidung und Folgen; kein pauschales Umsortieren. Bestehende API-, Speicher- und Update-Verträge sowie private Daten bleiben unverändert.


## Reproduzierbarer Architekturstand je Release

`tools/architektur-graph.mjs` erstellt aus zwei unveränderlichen Git-Commits eine interaktive HTML-Übersicht, SVG, maschinenlesbares JSON und SHA-256-Prüfsummen. Der Vergleich unterscheidet neue, entfernte, geänderte und unveränderte Dateien, hinzugekommene und entfernte Abhängigkeiten sowie von Git belegte Umbenennungen. Dynamische, statisch nicht auflösbare Verweise werden nur gezählt, nicht geraten. Vendor-Dateien werden zusammengefasst, Build-Produkte gegenüber Quellcode ausdrücklich markiert. Jeder Beta-/Stable-Kandidat muss den exakten Architekturvergleich gegen den vorigen Stand desselben Kanals erfolgreich durchlaufen; der Promotion-Prüfer reproduziert und verifiziert alle Bytes und prüft neue src-Schichten auf verbotene Schichtbeziehungen und Zyklen. Die Legacy-Struktur ist sichtbar, nicht als vollständig normkonform eingestuft. Der Bericht enthält keine Projektmodelle, Messwerte, Zugangsdaten oder HA-Entitäten. Die erzeugten Dateien werden privat als Release-Nachweis bereitgestellt.

## Konkret getrennte Verantwortlichkeiten (Developer 1.1.56)

- `src/fachlogik/grundriss/wandbewegung-anwenden.js`: der bisher in `ui.js` eingebettete Anwendungspfad übernimmt einen geprüften Bewegungskandidaten auf ein explizit übergebenes Modell; prüft Raum-/Bauteilzugehörigkeit vor dem ersten Schreiben. Kein DOM oder Speicher.
- `src/fachlogik/massketten-vorschau.js` und `wandmaterial-vorgaben.js`: reine Auswirkungs- bzw. Materialberechnung; UI/HA-Speicherung ist außerhalb.
- `src/view/layout-planer/wandkontakt-anzeige.js`: lesende Wandkontakt- und Gegenöffnungsanzeige; Geometrie bleibt im Kern, Auswahl im Layout-Controller.
- `src/view/layout-planer/nordausrichtung.js`, `wandmaterial-vorgaben-editor.js`: getrennte Formulare und Vorschau; Modelländerung über Callback der bestehenden Kompositionswurzel.
- `studio/view/shared/raum-messwertanzeige.mjs`: der aus `scene.mjs` extrahierte gemeinsame Messwert-/Status-/Legendenpfad. Studio-Hauptansicht und 3D-Renderer importieren denselben View-Model-Code. `scene.mjs` exportiert die bisherigen Adapter-Namen weiterhin für kompatible Aufrufer.
- `studio/statusmeldungen.mjs`, `freie-messrollen.mjs` und `zuordnungsprofil-transfer.mjs`: gemeinsame fachliche Zustands- bzw. Datenvertragsregeln; getrennte Dialogansichten.

Die Build-Werkzeuge erfassen die ausdrücklich geladenen `src/`-Module als echte Build-Abhängigkeiten; generierte Studio-Unterordner werden reproduzierbar gebaut. Die interaktive Architekturübersicht lässt sich auch für Developer erzeugen, ohne Beta oder Stable freizugeben.

## Tatsächliche Modultrennung (Developer 1.1.57)

- `studio/model/archiv/zeitaufnahme.mjs` enthält das unabhängige Archiv-Datenmodell: begrenzte Dateivalidierung, zeitbezogene Abfrage, exakte aufgezeichnete Kontaktwechsel, keine DOM-/Netz-/Speicheraufrufe. `studio/view/zeitleiste/zeitleiste-anzeige.mjs` besitzt UI, Tastatur-/Zeiteingabe, Ereignisauswahl und Wiedergabetimer; sie verwendet nur die reine Archivlogik.
- `studio/model/shared/messwerte.mjs`, `energie-zaehlerrollen.mjs` und `energie-statistik.mjs`: gemeinsame Messwertverträge, Energiezählerdefinition, reine Statistik-Auswertung. Keine Duplizierung in WebGL, HA oder Browseransicht.
- `studio/services/ha-recorder-dienst.mjs` kapselt nur die lesenden, begrenzten HA-Recorder-Aufrufe, Berechtigungsprüfung, explizite Sensorlisten und Statistik-Abfrage. `studio/ha-source.mjs` bleibt Übergangsschicht für bestehende projektbezogene Aufbereitung. Die bisherigen `studio/timeline.mjs` und `studio/messwerte.mjs` bleiben dünne kompatible öffentliche Adapter.
- Neue `studio/model`, `studio/view`, `studio/services` werden wie `src` im statischen Architekturtest nach Schichtbeziehungen und Zyklen geprüft. Build, Dateiauslieferung, Versionscache und isolierte Tests nutzen die expliziten verschachtelten Modulpunkte.
- Testlaufzeit vor/nach bei gleichbleibenden 104 Prüfungen: 183,873 s → 174,944 s auf dem Entwicklungs-PC (4,86 %). Vier Browser mit explizit deaktiviertem WebGL, separatem Profil/Port laufen begrenzt zu zweit. Alle WebGL-, Performance- und Update-Tests bleiben exklusiv; reale 10-s-Inaktivitätsprüfung unverändert.

Aktuelle modulare Schnittpunkte: `studio/model/shared/geraete-messwerte.mjs` bildet HA-Datensätze einheitlich auf Geräte-/Markerzustände ab, ohne Netzwerk oder DOM. `studio/ha-source.mjs` verbleibt als lesender HA-Adapter und Recorder-Ereigniszusammenstellung; `studio/model/archiv/zeitaufnahme.mjs` validiert und rekonstruiert ausschließlich belegte Zustandswechsel. `studio/model/shared/heizkoerper-leistung.mjs` und `heizenergie-verlauf.mjs` enthalten reine Heizkörper- und Energie-Fachlogik, der Inspector und die Dashboardansicht bleiben getrennte View-Konsumenten. Bestehende öffentliche/legacy-Imports bleiben als Adapter verfügbar.

### Nennwanddicken und Materialquelle
`WanddickenVorgaben` nutzt die vorhandene Wandgruppen-ID für direkte oder materialbasierte Nennwerte. Das optionale Materialobjekt ist ausschließlich an der Vorlage gespeichert, nicht in jeder Mitgliedswand. Der gemeinsame Kern berechnet und validiert U aus Nennmaß/λ und Randwiderständen, der HA-Domänenvalidator prüft denselben Vertrag. Die geometrische Dicke ist davon unabhängig. Die geführte View erzeugt nur explizite, noch nicht gespeicherte Vorschläge aus vorhandenen Wanddicken; sie übernimmt weder Material noch U ohne Bestätigung. Individuelle Wandmaterialberechnungen und Nennmaßvorlagen überschreiben einander nicht ungefragt.

Die Nennmaßkorrektur im Grundriss realisiert einen ausdrücklichen Wandstärkenwert innerhalb ±1 mm. Die ausgewählte Innenfläche ist Bezugsebene, gegenüberliegende Konturen werden gemeinsam als Kandidat geprüft. Bestehende Anschlüsse (einschließlich T-Anschluss), Raum-/Objekt- und Maßsperren, Wandgruppen, Überlappungen sowie die tatsächlichen Bauteilpositionen werden vor Übernahme geprüft. Unklare, größere oder nicht konfliktfrei millimetergenau ausführbare Änderungen verbleiben mit konkretem Prüfhindernis offen. Es gibt keine automatische Raumanpassung aus den thermischen Vorlagen.
