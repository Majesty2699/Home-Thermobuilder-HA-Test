# Home-Thermobuilder in Home Assistant (Entwicklerstand)

## Vorbereitung
- Experimentell: Ziel ist HA Core 2026.12.x. Die Modellrechnung und der Browser mit simuliertem HA-WebSocket sind geprüft, die Installation und Panelanzeige wurden in einer echten HA-Instanz erstmals erprobt. Die vollständige Praxisabnahme steht noch aus. Keine Änderungen am HA-Core-Quellcode. Kein Token, Portfreigabe oder externer Dienst nötig.
- Home-Thermobuilder ist kostenlos; das HA-Repository ist öffentlich und besitzt einen separaten Developer-Zweig. Nur den freigegebenen Kanal verwenden. Das vollständige vorhandene HA-Backup und die eigene Projekt-JSON vor Installation bzw. Update lokal sichern. HA-Core-Neustart unterbricht kurz die Automatisierung; selbst festlegen, wann er sinnvoll ist.
- Den Ordner custom_components/thermobuilder **vollständig** aus dem gewünschten Stand nach /config/custom_components/thermobuilder kopieren (inklusive www, model.py und live_data.py). Bei Update bisherigen Ordner als Sicherung erhalten, nicht einzelne Versionen mischen. HA-Core neu starten, Einstellungen → Geräte & Dienste → Integration hinzufügen → ThermoBuilder. Ein Administrator öffnet den ThermoBuilder-Eintrag in der Seitenleiste.
- JSON-Projekt laden; die Anzeige zunächst prüfen, dann **In HA speichern**. Admin-WebSocket, revisionsgebundener Speicherschutz. Bei Konflikt JSON sichern, Panel neu laden, Änderungen vergleichen; keine Überschreibung ohne erneute Auswahl.

## Live-Daten
Links Außentemperatur-Entity, rechts je Raum Raumfühler, Thermostat-Ist, optional separater Sollwertsensor und Feuchte. Bei einer climate-Entität nutzt der Planer current_temperature und temperature (Soll). In HA sind IDs vorgeschlagen; in der Standalone-Version manuell. Fenster/Balkontüren/Türen: Kontaktsensor (binary_sensor), Scharnier und Öffnungsrichtung im Objektinspektor. Lüftung: eigenes Wandbauteil, Betriebsstatus (fan/switch/binary_sensor), optional Richtung (sensor mit supply/exhaust) oder ausdrücklich feste Richtung, optional Lufttemperatur-Sensor. Ein ungültiger verknüpfter Sensor wird rot angezeigt, ohne Betrieb zu erfinden. Die Visualisierung ändert nicht die B16-Lüftungswärmebilanz. Keine Steuer- oder Schreibbefehle an HA-Geräte. Fehlende Zuordnung gelb; vorhandene fehlerhafte Zuordnung rot. Bei einem fehlenden Temperaturwert keine erfundene Heizlast. Norm-Heizlast und Simulation arbeiten weiterhin ohne HA.

## Zwei native Dashboardkarten

Ab 1.1.8 registriert die Integration beide Karten automatisch über die Home-Assistant-Frontend-API. Nach Installation oder Update HA-Frontend vollständig neu laden; ein manueller Datei-Upload und eine manuelle Ressourcen-URL sind nicht erforderlich. In der Kartenauswahl nach ThermoBuilder suchen oder jeweils eine manuelle Karte hinzufügen:

**3D-Zuhause mit Aktivität:**

    type: custom:thermobuilder-live-card
    title: Zuhause

Das Modell lässt sich direkt mit Maus oder Touch drehen. Ziehen mit rechter oder mittlerer Maustaste, Umschalt+Ziehen oder zwei Fingern verschiebt; Mausrad oder Pinch zoomt. Raum antippen für animierten Raumfokus; Gesamtansicht setzt den Ausschnitt zurück. Neon ist die Grundansicht. Über das Moduswechsel-Symbol oben kann direkt zur plastischen Architekturansicht gewechselt werden; Kamera und Raumfokus bleiben erhalten. Optional appearance: architectural setzen. Innen-/Außenansicht und Wärmeströme sind über kompakte Symbole schaltbar. Native Karte nutzt bei verfügbarem WebGL eine lokale Three.js-Szene; wenn WebGL nicht verfügbar ist oder der Kontext verloren geht, steht dieselbe bedienbare Vektoransicht bereit. Ein begrenzter Wiederherstellungsversuch und Neu-Anbindung der Karte verhindern einen dauerhaft leeren Grundriss. Optional lässt sich per YAML renderer: svg explizit die Vektoransicht wählen. Die Grafik stellt die modellierten Bauteile dar, keine fotografierten Räume.

Der kompakte Aktivitätsfeed zeigt offene/geschlossene Fenster und Türen, laufende/gestoppte Lüftung und zugeordnete nicht verfügbare/wieder verfügbare Sensoren. Meldungen entstehen aus echten Zustandswechseln; beim Start sind offene oder fehlerhafte Komponenten aktuelle Zustände, keine erfundenen Zeitpunkte. Ein Klick springt zum zugehörigen Raum. Der Verlauf ist auf die letzten 20 Meldungen seit Öffnen der Karte begrenzt, noch kein Recorder-Verlauf.

**Wärmedaten:**

    type: custom:thermobuilder-thermal-card
    title: Wärmedaten

Raum wählen, Außen-/Raum-/Thermostat-Isttemperatur, Sollwert, Feuchte sowie berechneten Wärmebedarf anzeigen. Nicht vorliegende Messwerte bleiben leer; Wärmebedarf ist modelliert, nicht gemessen.

Beide Karten erfordern die native Integration und einen HA-Administrator. Das Modell kommt aus der geschützten HA-Speicherung, nicht aus einer öffentlichen statischen JavaScript-Datei. Der Revisionsstand wird beim Laden, bei Klick auf Modell neu laden und regelmäßig ca. alle 60 Sekunden abgefragt. Live-Daten kommen aus dem HA-Frontend. Alte manuell registrierte native Ressourcen können bewusst entfernt werden, damit die automatisch geladene Version eindeutig ist. Fremde Karten und bestehende Dashboard-Konfigurationen werden nicht verändert. Siehe auch [Marketplace, Updates und Neustart](ha-marketplace.md).

### Automatische Wartung der Kartenressourcen

Seit 1.1.9 startet ThermoBuilder nach erfolgreicher nativer Kartenregistrierung einen kleinen Hintergrundcheck. Er wartet, bis HA die UI-verwaltete Lovelace-Storage-Ressourcensammlung bereits geladen hat, und behandelt nur eigene exakt passende native JavaScript-Modul-URLs (gleiche oder ältere numerische Version). Die Ressourcensammlung wird über die HA-API bearbeitet, nicht direkt als Datei. YAML-Ressourcen, fremde Ressourcen, andere URL-Formate, jüngere Stände, statische Exporte, Projektdateien und Backups bleiben unangetastet.

Vor dem Entfernen wird der wiederherstellbare Verweis (URL/Typ) im separaten, privaten HA-Store thermobuilder.resource_maintenance protokolliert. Bei Problemen mit der Sicherung oder unklarer Kompatibilität stoppt die Wartung; der Eintrag bleibt erhalten. Der Check stoppt nach der ersten erfolgreichen Überprüfung und läuft bei neuem Integrationsstart erneut. Ein Browser-Neuladen kann nach der Bereinigung notwendig sein. Falls ein Verweis bewusst wiederhergestellt werden soll, kann er in der Ressourcenverwaltung mit dem gesicherten URL- und Modultyp wieder eingetragen werden. Die Wartung ändert keine Modellrevision.

### Alternative: statische Export-Karte (manuell)

1. Im Planer die HA-Karte als JavaScript-Datei exportieren.
2. In HA OS ist der Konfigurationsordner technisch **/config/**; im File Editor wird er häufig als **homeassistant/** angezeigt (dort liegt configuration.yaml). Unter www/community/ einen eigenen Ordner **thermobuilder-manual** anlegen.
3. Die Datei thermoplan-card.js nach homeassistant/www/community/thermobuilder-manual/ bzw. /config/www/community/thermobuilder-manual/ kopieren.
4. In Einstellungen → Dashboards → Ressourcen die URL **/local/community/thermobuilder-manual/thermoplan-card.js** als JavaScript-Modul registrieren. Die Ressource muss zum tatsächlichen Ablagepfad passen. Alte Ressourcen unter /local/thermoplan-card.js bleiben gültig, solange die Datei dort liegt.
5. Je gewünschter Karte eine separate manuelle Karte hinzufügen (zwei Kartentypen, nur eine Ressource):

    type: custom:thermoplan-card
    title: Zuhause

    type: custom:thermoplan-thermal-card
    title: Wärmedaten

Diese **statische** Alternative enthält das exportierte private Modell und aktualisiert seine Geometrie nicht automatisch. Nicht öffentlich teilen. Bei Geometrieänderungen erneut exportieren, Datei ersetzen und Frontend neu laden. Die native Karte benötigt weder diesen Ordner noch einen Datei-Upload und ist für private Modellverwaltung vorzuziehen.

## Test und Rückweg
Mit einer neutralen JSON die Speicherung, Reload, mehrere Tabs/revisionsgebundenen Konflikt, echte Sensorwerte, offline/unknown/unavailable, HA-Core-Neustart, Wiederherstellung und Dashboard testen. Modellierte Wärmeströme in W sind keine Messdaten. Keine Heizung, Fenster oder Lüftung werden gesteuert. Bei Fehler: Integration entladen, vorheriges Backup der HA-Konfiguration und Komponenten wiederherstellen und nach genehmigtem Neustart überprüfen. Ohne HA-Praxistest keine Stable-Freigabe.

### Balkongeländer (3D-Darstellung)

Studio zeigt schematische Geländer an freien Kanten angeschlossener Balkone. Auch L-förmige Konturen bleiben unverändert. An der Gebäudewand (inklusive Balkontüren) und an berührenden Außenbereichen bleiben Durchgänge frei; getrennte, nicht sicher anschließbare Balkone bekommen keine automatisch geschlossene Einfassung. Im Ansichtsmenü lässt sich die Darstellung abschalten oder die Höhe zwischen 1,0 und 1,2 m wählen. Die Auswahl ist nur eine lokale Ansichtsoption und kein gespeichertes Aufmaß. In der nativen 3D-Karte kann optional `balcony_railings: false` oder `railing_height: 1.1` (0,6–1,8 m) in der Kartenkonfiguration gesetzt werden. Im SVG-Fallback der nativen Karte fehlen Außenkonturen weiterhin.

Das Geländer ist ausschließlich eine Visualisierung, keine Bau-, Sicherheits- oder Wärmeberechnung. Das Modell enthält keine erfundenen Höhen, Materialwerte oder Bauteile; eine explizite Kanten-/Türprüfung vor Ort bleibt erforderlich, insbesondere bei importierten unklaren Anschlussmaßen.

### Zeitpläne und Automationen (nur Anzeige)

Unter HA-Zuordnung → Geräteaktivität können ausdrücklich ausgewählte `schedule.*` und `automation.*` einem Raum zugeordnet werden. Die Zeitplanansicht zeigt die aktive/inaktive Schedule-Entität und den von HA gemeldeten nächsten Zustandswechsel; Automationen zeigen aktiviert/deaktiviert, letzten gemeldeten Auslöser und aktuell laufende/wartende Durchläufe. Aktiviert ist nicht gleich laufend. Fehlende und nicht aufgezeichnete Werte bleiben unbekannt. Historische Aufnahme enthält nur die zu diesem Zeitpunkt aufgezeichneten Angaben; kein aus heutigen Einstellungen rekonstruierter Wochenplan, keine Geräte- oder Automationssteuerung. Quellen: [HA Schedule](https://www.home-assistant.io/integrations/schedule/#attributes), [HA Automation entities](https://www.home-assistant.io/docs/automation/basics/#automation-attributes).

Bei der Archiv-Wiedergabe werden erfasste kurze Zustandswechsel (Fensterkontakte, Licht mit gemeldeter Farbe/Helligkeit, Rollladenposition, Lüftungsbetrieb/-richtung und Gerätemodus) auch zwischen zwei regulären Abtastpunkten angewendet. Temperatur, Energie und weitere numerische Messungen behalten ihren tatsächlichen vorherigen Aufnahmezeitpunkt. Fehlende oder gekappte Ereignisse werden nicht rekonstruiert. Ein Zeitmarker ist kein neuer vollständiger Messpunkt.

### Heizenergie in Klima- und Raumansicht

Die aus gemessenem Volumenstrom und gemessener Vor-/Rücklaufspreizung mit 1,163 × V[l/h] × ΔT[K] abgeschätzte wasserseitige Leistung wird ausschließlich über belegte, höchstens 15 Minuten auseinanderliegende Messpunktpaare integriert. Die passive Heizkörpermodellschätzung verwendet die heute bestätigten Nenndaten und die gemessene Raumtemperatur; sie wird vollständig getrennt ausgewiesen. Raumwerte enthalten nur gleichzeitig vollständig belegte Heizkörperintervalle, keine Doppelzählung mehrfach zugeordneter Durchflussquellen. Quellenwechsel, ältere Archive ohne Quellenidentität, fehlende Werte und Lücken werden nicht aufgefüllt oder bis zum Wiedergabezeitpunkt extrapoliert. Wärmemengen sind keine abrechnungsgeeichten Messungen; sie werden nicht zu Stromverbrauch oder Hausheizlast addiert.

Freie numerische Messrollen können auch unmittelbar im ausgewählten Raum über die HA-Geräteübersicht oder im jeweiligen Raum-/Bauteil-Inspector hinzugefügt, bearbeitet und entfernt werden. Die Vorschläge richten sich nach den tatsächlichen [HA-Geräte- und Zustandsklassen](https://www.home-assistant.io/integrations/sensor/#device-class), nicht nach Herstellernamen. Die Bezeichnung, das Zielobjekt, die Entität und die (gegebenenfalls explizite Attribut-)Einheit werden bewusst bestätigt. Text- und Binärsensoren werden nicht als Zahlen umgedeutet; freie Messrollen verändern weder Standard-Sensorerwartungen noch die Wärme-/Energiebilanz.
