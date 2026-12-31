# Verbindliche Beta- und Stable-Release-Checkliste

Diese Liste gilt **für jeden** Beta- und Stable-Kandidaten vor Freigabe und unmittelbar nach Veröffentlichung. Der Developer-Gate ist zusätzlich verbindlich. Häkchen werden nicht vorab gesetzt. Für jeden Punkt Status (bestanden / offen / nicht anwendbar mit Begründung), Beleg (Commit, Datei, Testlog, Link oder Screenshot aus neutralem Testmodell), Prüfer und Zeitpunkt im Freigabeprotokoll erfassen. Ein roter oder ungeklärter Pflichtpunkt verhindert die Veröffentlichung; „nicht anwendbar“ ersetzt keinen Test. Bei Änderungen des Kandidaten die betroffenen Prüfungen und das vollständige Gate erneut durchführen.

## 1. Release-Identität und Kanal

- [ ] Aktuelle Freigabeentscheidung prüfen: Beta oder Stable, keine versehentliche Kanalpromotion; Stable nur mit ausdrücklicher Freigabe.
- [ ] Autorisiertes öffentliches Repository, kanonischer Name, Repository-ID, Standardbranch, Remote-Referenzen und Zielbranch kontrollieren.
- [ ] Version X.Y.Z, Manifest, UI-/Studio-Version, Changelog, Update-Kanal, Cache-Busting und zukünftige Versionsfolge stimmen überein.
- [ ] Unveränderliche Quell-SHA, Kandidaten-SHA und vorheriger Zielbranch dokumentiert; Promotion-Diff nur erlaubte Anpassungen.
- [ ] Keine unbestätigten Änderungen, keine fremden lokalen Dateien, kein Force-Push, keine Änderung historischer Tags; Main nur entsprechend der expliziten Freigabe.
- [ ] Kein Entwickler-Testharness im ausgelieferten Beta-/Stable-Branch; erforderliche Quellen, Build-Dateien und Lizenzhinweise bleiben erhalten.

## 2. Repository und Produktdarstellung

- [ ] README auf der **öffentlichen Standardbranch-Startseite**, auf dem Zielbranch und in der HA-Ansicht prüfen; nicht nur die lokale Developer-Datei.
- [ ] Aktuell verfügbare Beta-/Stable-Version mit direktem verifiziertem Release-Link; fehlt Stable, ausdrücklich sagen. Developer vom regulären Produkt getrennt.
- [ ] Produktbeschreibung, Funktionsliste und Modulzuständigkeiten entsprechen dem tatsächlichen Stand; keine ungeprüfte Normkonformität, keine geplanten Features als fertig.
- [ ] Aktuelle neutrale Beispielbilder mit tatsächlichem Renderer für Desktop/Mobil, 2D/3D und relevante Ansichten; Darstellung, Kontrast, Zuschnitt, Beschriftungen, Alt-Texte und Links prüfen.
- [ ] Bilder zeigen keine persönlichen Projekte, Sensorwerte, HA-Entitäten oder Zugangsdaten. Beispielproject ist neutral und mit veröffentlichtem Modellformat kompatibel.
- [ ] Repo-Struktur aufgeräumt: überflüssige Artefakte, alte doppelte Dokumentation, verwaiste Links, temporäre Dateien, unnötige Dependencies und generierte Kopien prüfen; keine Nutzerdaten löschen.
- [ ] Bedienungs-/Einrichtungsanleitung, Installationsweg, Beispielprojekt, Troubleshooting, Modulübersicht und bekannte Einschränkungen aktuell und verständlich.
- [ ] Release-Newsliste/Changelog mit tatsächlich enthaltenen Änderungen, nachvollziehbarem Nutzen, Bug-Issues und Auswirkungen; keine kosmetischen Duplikate als neue Änderungen mitzählen.
- [ ] Mindestens 15 eigenständige Code-/System-/Strukturkorrekturen je Entwickler-Patch in der Stabilisierungsphase, einschließlich mindestens fünf konkret belegter Optimierungen. Für Beta/Stable die eingefrorenen Nachweise prüfen.
- [ ] README-Links, Marketplace-Anmeldung, Issues-/Pull-Request-Vorlagen, Mitarbeitshinweise, Lizenz und gegebenenfalls geprüfter Sponsor-Link funktionieren.
- [ ] Öffentliche Repository-Beschreibung, Topics, Projektname, Icon/Branding und sichtbare Release-Metadaten gegen tatsächliches Produkt prüfen.

## 3. Architektur und Fachlichkeit

- [ ] Architekturvergleich der exakten Quell- und Ziel-SHA, vollständige JSON/SVG/HTML/Prüfsummen; Runtime-, Vendor- und Testkanten getrennt ausweisen.
- [ ] Keine neuen Schichtverletzungen, Zyklen, nicht aufgelösten dynamischen Beziehungen oder duplizierten Daten-/Berechnungspfaden ohne dokumentierten begründeten Befund.
- [ ] Gemeinsame Objekt-/Sensorquelle; identische Werte und Status in Layout, Studio, HA-Karten und Python, keine versteckten Ersatzwerte oder doppelten Zuordnungen.
- [ ] Fachliche Plausibilität: Geometrie, Wandkontakt, Flächenabzug, U-Wert-Quelle, Norm-/Live-Temperaturen, Heizkörperleistung, Lüftung, Vorzeichen und fehlende Werte; unabhängige JS/Python-Referenzfälle.
- [ ] Freigabelogik: unabhängige Sperren, Voraussetzungen, konkrete Fehlergründe, Vorschläge und explizite Übernahme, keine ungewollten Schreibvorgänge.
- [ ] Prüfe Regressionen aus offenen Bug-Issues und bereits behobene ähnliche Fälle; Issue erst schließen, wenn veröffentlichter Fix und Test nachweisbar sind.

## 4. Benutzerabläufe und Speicherung

- [ ] Realer Browser: frische Einrichtung, neutraler Beispielimport, Raumkontur/Wandsegmente, Fenster/Türen/Heizkörper, Thermo, HA-Zuordnung und Prüfung Schritt für Schritt.
- [ ] Desktop, Mobil/Touch, Tastatur, Zoom/Fokus, Startperspektive und Ansichtwechsel; responsive Layouts ohne abgeschnittene Bedienelemente.
- [ ] Bedienelemente kontextabhängig; keine doppelten oder irrelevanten Einstellungen; jeder nicht verfügbare oder deaktivierte Vorgang hat einen konkreten Grund.
- [ ] Anzeige-/Farb-/Pfeilpräferenzen sowie Norm/Live-Modus über Reload und mehrere HA-Browserprofile; Modell- und Projektpersistenz getrennt, ACK/Revision/Konflikt/Timeout.
- [ ] Bestehende Projektformate, leere/partielle/unvollständige Modelle, beschädigte/ungültige Eingaben, Undo/Redo und getrennte Freigaben getestet; keine stille Formatmigration.
- [ ] Live-/Archivansicht, fehlende/offline Sensoren, keine erfundenen Daten, keine Geräte-Steuerung; fehlende Istwerte verhindern nicht fachlich zulässige Normberechnung.
- [ ] Rendertempo und Interaktionslatenz reproduzierbar prüfen, Tests und Laufzeiten protokollieren; keine pauschalen FPS-/Geräteversprechen.
- [ ] HA-Installations-/Updateweg und Ressourcen-Neuladen anhand isolierter neutraler Umgebung prüfen; kein produktiver Neustart oder Test ohne Nutzerfreigabe.

## 5. Vollständiges Gate, Datenschutz und Distribution

- [ ] Exaktes vollständiges Developer-Gate und unveränderte Zielkandidatprüfung nach [Release-Quality](release-quality.md): JS, echte Browser, Update-Tests, Python, reproduzierbarer Build; keine übersprungenen Tests.
- [ ] SHA256 des Build-Artefakts, vollständige Testzahlen, Zeit, langsamste Tests und konkrete Regressionsergebnisse dokumentieren.
- [ ] Exakte GitHub-Quality-CI, offizielle HA-hassfest sowie [CodeQL, OSV, Datenschutz und Gitleaks](sicherheitspruefungen.md) geprüft; Analysebefunde und Marketplace-Validierung tatsächlich auswerten. Fehlende offizielle Katalogfreigabe klar als offen bezeichnen.
- [ ] Alle getrackten Dateien, Archiv-Eintragsnamen, Download-Dateinamen, Screenshot-Beschriftungen, Dokumente, Bilder und Beispielmodelle datenschutzseitig scannen; keine echten Grundrisse, IPs, personenbezogenen Daten, Tokens, private Entitäten oder Backupdaten.
- [ ] GPL-3.0, Copyright und unveränderte Drittanbieter-Lizenzen inklusive gegebenenfalls notwendiger Quellenarchiv-/Notice-Prüfsummen.
- [ ] Beta/Stable-Promotionsvertrag, tatsächlicher Zielcommit, exakte Architekturassets und vorheriger öffentlicher Zustand stimmen überein.
- [ ] Release-Notizen mit Installationslink, Updatehinweisen, Änderungen, Testergebnissen und bekannten Grenzen bereit; keine vorzeitige Veröffentlichung.

## 6. Nach der Veröffentlichung (Pflicht, nicht nur Push)

- [ ] GitHub-API und öffentlicher Browser prüfen: Release ist nicht Draft, Tag zeigt auf exakte SHA, Beta ist Pre-Release, Stable ist reguläres Latest (nur falls freigegeben).
- [ ] Releases-Seite und rechte Repository-Spalte prüfen. Eine reine Vorabversion kann nicht als reguläres Latest erscheinen; direkter Beta-Link in öffentlicher README erforderlich, niemals Beta als Stable ausgeben.
- [ ] README auf Standard- und Zielbranch nochmals öffnen; aktuelle Beta/Stable-Links, Bilddarstellung und Download-/Installationslinks verifizieren. Bei bloßer README-Korrektur Main-Programmdateien unangetastet lassen.
- [ ] Alle vier Architekturassets öffentlich abrufbar, Dateinamen, Bytegröße, SHA256 und zugehöriger Commit stimmen.
- [ ] Update-/Kanalkennung im realen Release-Metadatensatz korrekt, Changelog und Release-Tag sichtbar, keine ungewollte Änderung an anderen Kanälen.
- [ ] Issue-Verweise aktualisieren, bestätigte behobene Bugs erst nach tatsächlichem Release schließen; offene Punkte im Prüfprotokoll halten.
- [ ] Öffentliche Rückmeldung an Eigentümer: Version, direkte Links, Teststatus, noch offene Grenzen; keine künstlich positive Abnahme.
- [ ] Community-Monitor und Repository-Traffic prüfen, externe Bugs/Mitwirkungsangebote getrennt von eigenen Issues behandeln.

## Protokollvorlage

| Pflichtpunkt / Abschnitt | Ergebnis | Beleg / SHA / Link | Zeit / Prüfer |
| --- | --- | --- | --- |
| | offen | | |

**Freigabe:** Beta oder Stable, Kandidaten-SHA, Quell-SHA, vorheriger Ziel-SHA, Gate- und CI-Lauf, Artefaktprüfsummen, dokumentierte Einschränkungen, ausdrückliche Kanalentscheidung. Erst nach vollständiger Prüfung als veröffentlicht protokollieren.
