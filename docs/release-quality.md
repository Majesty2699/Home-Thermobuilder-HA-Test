# Qualitätssicherung und sichere Kanal-Freigaben (D30)

Vor jeder Freigabe den exakt identifizierten, sauber eingecheckten Kandidaten testen (kein persönlicher Projektstand, keine realen HA-Geräte).

## Developer

Das öffentliche HA-Repository ist der alleinige Entwicklungs- und Distributionsort; alter privater Verlauf bleibt archiviert. Developer X.Y.Z mit Z > 0 wird nach exakt bestandener CI als Pre-Release getaggt. `main` wird erst mit der ausdrücklich freigegebenen Beta X.(Y+1).0 aktualisiert, danach Stable (X+1).0.0 erst nach separater Abnahme. Keine Developer-Tests auf dem ausgelieferten Main-Stand. Release-Tags und bereits veröffentlichte Main-Historie bleiben unverändert.

Alle Testdateien, Testwerkzeuge und der Quality-Workflow liegen ausschließlich auf developer. Alte historische Commits/Tags bleiben unverändert. Beta-/Stable-Benutzer benötigen weder Testdateien noch Testwerkzeuge.

Ohne Argument prüft der Gate-Befehl den aktuellen sauberen Developer-Commit:

    node tools/verify-release.mjs

Der vollständige Gate prüft den reproduzierbaren Build, sämtliche JS-Regressionen, registrierte Browser-Tests mit frischem temporärem Chrome-Profil (CHROME_BIN optional), vier echte lokale Git-/HTTP-Update-/Kanalwechseltests und Python-Modelle. Python 3.10+ ist erforderlich; THERMOBUILDER_PYTHON kann auf den vorhandenen Interpreter zeigen. --js-only oder --python-only sind Teilprüfungen, keine Release-Freigaben. Der Gate arbeitet mit isolierten temporären Repositories und kopiert nur getrackte Dateien.

Jede Prüfung wird einzeln mit Laufzeit und Status protokolliert. Der Ergebnisdatensatz enthält die Gesamtzeit, gesamte Testzeit, Summen je Gruppe, sämtliche Einzeltests und die fünf langsamsten Tests. GitHub Actions zeigt dieselben Angaben in der Schrittübersicht an, ohne Telemetrie, Uploads oder externe Auswertung. Das weiche Beobachtungsziel liegt bei maximal 180 s für den gesamten Gate und 30 s für einen Einzeltest. Überschreitungen werden gemeldet, die Tests werden nicht gekürzt; der bestehende harte Einzeltest-Timeout bleibt bei 180 s.

## Freigabeprozess

1. Einen unveränderlichen, bereits vollständig geprüften Developer-Commit auswählen. SHA samt Testergebnis dokumentieren.
2. Beta-Kandidat auf Basis des bisherigen Beta-Zweigs erstellen und exakt den eingefrorenen Dev-Inhalt übernehmen. Ausschließlich erlaubte Versions-/Release-Dokumentation und reproduzierbar erzeugte Artefakte anpassen.
3. Developer-only Dateien aus dem Kandidaten entfernen: Testdateien unter tests/ (historisch auch test-*.cjs, test-*.mjs, test-*.py im Stammordner), tools/test-*.mjs, tools/verify-release.mjs, tools/check-promotion.mjs, tools/architektur-graph.mjs, tools/release-profile.mjs und .github/workflows/quality.yml. Das Release-Profil in tools/release-profile.mjs ist die maßgebliche Liste; prüfe vor dem Commit die genaue Liste mit git diff.
4. Aus einem sauberen Developer-Checkout prüfen: git fetch origin (lesend); zuerst den Architekturvergleich in einem separaten, leeren Ausgabeordner erzeugen (`node tools/architektur-graph.mjs beta <beta-kandidaten-SHA> <bisherige-origin-beta-SHA> <ausgabeordner>`), anschließend `node tools/check-promotion.mjs beta <eingefrorene-dev-SHA> <beta-kandidaten-SHA> --architecture-dir <ausgabeordner>`. Stable entsprechend mit bisheriger origin/main-SHA und Kanal `stable`. Der Prüfer berechnet sämtliche vier Architekturdateien aus den exakten Git-Objekten erneut und vergleicht ihre Bytes; fehlende oder manipulierte Artefakte verhindern die Freigabe. Neue Module unter `src/` werden zusätzlich auf unerlaubte Schichtabhängigkeiten und Zyklen geprüft. Legacy-Dateien bleiben während der schrittweisen Migration separat sichtbar, ohne fälschlich als bereits konform zu gelten. Die bisherige Zielversion muss Vorfahr des Kandidaten sein, die eingefrorene Quelle muss im richtigen Quellkanal liegen. Der Gate lehnt verbliebene Developer-Dateien sowie nicht genehmigte Laufzeitänderungen ab.
5. Aus dem sauberen Developer-Checkout zusätzlich ausführen: node tools/verify-release.mjs --candidate <kandidaten-SHA> --test-source <eingefrorene-dev-SHA>. Hier werden ausschließlich die tatsächlich freizugebenden Laufzeitdateien aus dem Kandidaten-Commit sowie die Tests und Gate-Werkzeuge aus dem exakten eingefrorenen Developer-Commit in einen temporären Ordner kopiert. Kein ungetrackter Projektstand, kein aktueller unbestätigter Entwicklercode. Der Gate validiert die Laufzeitgleichheit (nur die genannten erlaubten Release-Versions-/Dokumentationsänderungen), prüft anschließend den tatsächlichen Kandidaten und erfordert dieselben Tests. Für Stable wird weiterhin exakt die ursprüngliche Developer-Testquelle der eingefrorenen Beta verwendet, nie fortgeschrittene Dev-Funktionen. Diese SHA und alle Testergebnisse in der Release-Notiz dokumentieren.
6. Nur bei bestandener Vollprüfung und separater HA-/UI-Praxisabnahme freigeben. README bei Beta aktualisieren, Beschreibung der Änderungen/Warum dokumentieren, je neuem Release bis zu zehn eigenständige Roadmap-Punkte oder Fehlerkorrekturen (Ziel zehn) und zusätzlich mindestens fünf eigenständige nachgewiesene Code-/Architekturoptimierungen bündeln; jeden Punkt mit Abnahmekriterien, Einzeltest und gemeinsamem Gate dokumentieren. Keine automatischen Pushes, Tags oder Veröffentlichungen. Keine manuellen Direkt-Pushes ohne Prüfung.

## Verbindlicher Architektur- und Code-Review vor jedem Release (ab 31.12.2026)

Mindestens fünf konkret umgesetzte Verbesserungen der Codequalität, Architektur oder Laufzeit sind zusätzlich zu den funktionalen Changes Pflicht. Tests, reine Umbenennungen, generierte Kopien, bloße Dokumentation oder erneutes Zählen alter Änderungen gelten nicht als Optimierung. Das gilt auch für noch nicht veröffentlichte Kandidaten; veröffentlichte Tags werden nicht umgeschrieben.

1. Abhängigkeiten mehrfach durchgehen: Quell-Importe, Laufzeitaufrufe und geteilten Zustand von erzeugten Runtime-Kopien, Build- und Vendor-Beziehungen unterscheiden. Vorher/nachher dieselbe Analyse verwenden; unaufgelöste Referenzen und Einschränkungen nennen.
2. Doppelte Sensorauflösung, Fachberechnungen und Datenhaltung prüfen. Kanonische Objektidentität und Sensorzuordnungen, ein gemeinsamer Lesevertrag für Views, klare Modulverantwortung. Keine kosmetische Verringerung von Knoten oder Kanten.
3. Je Optimierung den konkreten Befund, betroffenen Quellcode, Änderung, fachlichen Nutzen, Regressionsnachweis und bei Laufzeitoptimierung eine reproduzierbare Messung festhalten. Fünf voneinander abgrenzbare Verbesserungen, nicht fünf Teilbeschreibungen desselben Fixes.
4. Architekturgraph aus exaktem Release-Commit und Vorgänger erzeugen. Getrennte Quell-/Import-Zahlen, neue/entfernte Kanten, Zyklen, Schichtverletzungen, offene Befunde und Datenflüsse dokumentieren.
5. Release-Notizen getrennt in funktionale Changes und Code-/Architekturoptimierungen gliedern. Beide Abschnitte mit überprüfbarem Nachweis; alle vorhandenen vollständigen Tests, echte Browserprüfung, Datenschutz und CI bleiben Pflicht. Bei fehlenden Punkten oder fehlgeschlagener Prüfung nicht veröffentlichen. Beta/Stable verwenden nur geprüfte, eingefrorene Änderungen und deren Nachweise.

## Vor jeder Veröffentlichung: Datenschutz

Das Release-Profil prüft alle getrackten Dateien auf private Pfadtypen und Inhalte: Projekt-/Backupdaten, Konfigurationsdateien, private Schlüssel, Zugangstoken, interne IPv4-Adressen, persönliche Home-Verzeichnisse, nicht neutrale E-Mail-Adressen, individuelle Nabu-Casa-URLs und unbestätigte HA-Entitäts-IDs. Keine gefundenen Werte anzeigen (nur Kategorie und Pfad-ID). Test-Fixtures besitzen eine eng begrenzte Liste neutraler Beispieldaten, keine allgemeine Ausnahme. Die PDF.js-Vendor-Dateien werden zuvor vollständig gegen ihr SHA256-Manifest geprüft. Unbekannte Binärdateien werden nicht automatisch freigegeben. Keine Ausgabe privater Inhalte oder Projekte.

Diese Prüfung ist eine zusätzliche Sicherheitsbarriere, keine Garantie: freie Texte, Bildmetadaten, ungewöhnliche Tokens/URLs und Commit-Metadaten/Historie benötigen weiterhin eine Sichtkontrolle. Neue Binärdateien (etwa Demo-Screenshots) erst separat prüfen und bewusst ins Freigabeprofil aufnehmen. Historische private Daten bleiben bei einer normalen Löschung im Git-Verlauf; deshalb private Daten nie committen und bei einer öffentlichen Kopie einen neuen geprüften Verlauf verwenden. Private Dateinamen oder Inhalte nicht in öffentlichen Testergebnissen ausgeben.

## GitHub Actions

Read-only contents permission, Checkout und Setup-Actions auf feste geprüfte SHAs gepinnt, Windows-Runner, Node 26/Python 3.13, Zeitlimit und Abbruch überholter Runs. Automatische Prüfung ausschließlich auf developer, weder auf Beta noch Stable. Bei privatem Repository gelten vorhandene Kontingent-Einstellungen. Kandidaten werden vor Promotion mit obigen Befehlen geprüft. Kein externer Dienst, keine Secrets, keine Veröffentlichung durch Workflow. Branchschutz/Required Checks werden nicht automatisch verändert; daher bleibt die Prüfung verbindlicher Arbeitsablauf, keine technische Zwangssperre gegen manuelle Direkt-Pushes.


### Laufzeitoptimierung ohne Verlust der Abdeckung

- Reine JS-/Python-Unit- und Logiktests früh und gezielt beim Entwickeln ausführen; Release weiterhin mit vollständigem Testbestand. Isolierter Checkout liest validierte Git-Blob-IDs in einem begrenzten Batch, danach unveränderte Datenschutz-, Vendor- und Artefaktprüfungen.
- Prozessisolierte JS-/Python-Gruppen mit maximal vier Workern, verschachtelte Gates mit einem Worker. Reale Browser-/GPU- und Update-/Serverabläufe bleiben seriell, bis zusätzliche Isolation und messbare Verbesserungen belegt sind. Jede Prüfung mit eigenem Exitstatus, Dauer und Fehlerausgabe; ein Fehler blockiert die Freigabe.
- Messung: 415 Dateien, bisheriger Einzel-Git-Aufruf 25,933 s gegenüber 0,181 s Batch-Lesen; sämtliche Dateien SHA-256-bytegleich (lokaler Rechner, ohne anschließendes Schreiben/Datenschutzprüfung). Gesamtlaufzeit und Summe der Einzeltestzeiten getrennt ausweisen. Keine Testkürzung, keine unsichtbaren Wiederholungen.

## Dauerhafte Einstellungen und geräteübergreifende Abnahme (31.12.2026)

- Jede neue oder geänderte dauerhaft gedachte Auswahl benötigt einen ausdrücklich beschriebenen Speicherort und Eigentümer. In Home Assistant projektweite Ansichten über das private revisionierte Ansichtsprofil; lokale Browserdaten nur für eigenständigen Betrieb oder kontrollierte einmalige Übernahme. Keine zweite dauerhaft konkurrierende Datenquelle.
- Echte UI-Prüfung: Auswahl ändern, exakte Quittung abwarten, F5, Studio/Planer öffnen/schließen, zweites unabhängiges Desktop-/Mobilprofil. Gewünschte und aktuell nutzbare Ansicht unterscheiden: fehlende Messdaten oder offene Freigaben dürfen den gespeicherten Wunsch nie überschreiben. Konflikt und Speicherfehler sichtbar, keine stille Rücksetzung oder ungeprüfte Wiederholung.
- Unterscheide persistente Nutzeroptionen, Modell/Objekt/Sensorzuordnungen und vorübergehende Interaktionszustände (Fokus, Drag, Hover). Kein Ansichtswechsel darf den Grundriss, Sperren, Sensordaten oder Modellrevision ändern. Für jede betroffene Einstellung im Release dokumentieren, welche echte Wiederherstellung und zweite Instanz geprüft wurden.
## Struktur-Patches zuerst (verbindlich ab 31.12.2026, 13:13)

Bis zur ausdrücklichen Abnahme des Grundgerüsts keine neuen Produktfunktionen. Jeder folgende Developer-Patch enthält 15 konkrete, unabhängige Code-, System-, Struktur- oder Grundfehlerkorrekturen mit nachvollziehbarem Problem, Änderung und Prüfung. Dies ersetzt für diese Phase die bisherige Aufteilung in zehn Funktionsänderungen und fünf Codeoptimierungen. Tests, reine Umbenennungen, generierte Kopien oder Dokumentation allein zählen nicht als Korrektur. Kein Release ohne vollständiges Gate am exakten Commit und erfolgreiche GitHub-CI.

Die Entwicklungsseite übernimmt die Abnahme anhand echter neutraler Nutzerabläufe: Desktop, Mobil/Touch, unabhängige HA-Browserprofile, Speicherung/Quittung/Reload, Konflikt, Undo/Redo, bestehende Modellformate, logische Widersprüche, JS-/Python-Parität. Keine dauernden Benutzer-Regressionstests verlangen. Eine reale Produktionsinstallation oder Migration bleibt eine ausdrücklich getrennte Entscheidung des Eigentümers; im Testmodell werden keine persönlichen Daten verwendet. Die Normprüfung stellt methodische Grenzen offen dar; eine formale DIN-Konformität wird nicht ohne nachgewiesene vollständige Verfahren behauptet.

Layoutstruktur: eine dauerhafte Navigation und ein zuständiger Arbeitsbereich je Eingabe, globale Einstellungen kompakt, kontextabhängiger Inspector, gemeinsame Modell- und Statusverträge, große Zeichenfläche. Bedienkonzepte aus den öffentlichen Dokumentationen von NeonPlan 3D und HA-Floorplanner dienen als Inspiration; kein Übernehmen fremden Programmcodes oder geschützter Zusatzmodule.