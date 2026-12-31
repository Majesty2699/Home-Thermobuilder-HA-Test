# Vorlauf-/Rücklauf-Sensormodul (Stable-Roadmap, Konzept)

Ziel: zwei möglichst gleichartige Temperaturmessungen direkt am Heizkörper; separate HA-Entitäten, Spreizung, Qualitätsdaten. Erste Variante bewusst ein Prototyp, nicht als zugelassener Wärmemengenzähler oder Ersatz für eine Heizungsregelung.

## Prototyp (USB, ESPHome)
- ESP32-C3-Board, 5 V über USB-C; Sensorversorgung über 3,3 V des Boards. Zwei dreidrahtige DS18B20-Anlegefühler (keine parasitäre Versorgung).
- Beide VDD an 3,3 V, beide GND an GND, beide DQ an einen geeigneten freien GPIO (Beispiel GPIO4, Board-Pinbelegung prüfen). Ein gemeinsamer 4,7-kΩ-Pull-up von DQ nach 3,3 V. Eindeutige 64-Bit-Sensoradressen fest zuordnen, nicht nur den Bus-Index verwenden.
- Optional getrennte Stecker, Zugentlastung, isoliertes kleines Gehäuse außerhalb des heißen Heizkörpers. Nur Kleinspannung; keine 230-V-Installation, keine Öffnung des druckbeaufschlagten Heizwasserkreises.
- Messung gemeinsam in einem Zyklus, Ziel alle 10–30 s. 12 Bit nominell 0,0625 K Auflösung; Hersteller spezifiziert ±0,5 °C im Bereich −10 bis +85 °C. Auflösung ist keine Messgenauigkeit. Werte außerhalb plausibler Grenzen, CRC-Fehler, Ausfälle und veraltete Messwerte als nicht verfügbar melden. Keine fiktiven Ersatztemperaturen.
- Fühler dicht an zugängliches blankes Metall oder ein passendes wärmeleitendes Anlegeelement klemmen, Wärmeleitpaste und gleichartige Dämmung gegen Luft-/Strahlungseinfluss. Messung außen am Rohr ist eine Näherung der Wassertemperatur; Anschluss, Rohrmaterial und Einbaulage beeinflussen sie. Nicht am Thermostat messen.
- Beide Fühler vor Montage gemeinsam gegen ein geprüftes Referenzthermometer bei etwa 20, 40 und 60 °C abgleichen; Korrektur pro Kanal nur aus wiederholten Messungen. Differenzgenauigkeit und reproduzierbare Montage prüfen (Ziel max. 0,2–0,3 K relative Abweichung nach Abgleich, erst nach tatsächlichem Test behaupten).
- HA: Vorlauf-Isttemperatur, Rücklauf-Isttemperatur, Spreizung in K, Gesundheits-/Verfügbarkeitsinformation und ggf. Messzeit. ThermoBuilder-Inspektor separat zuordnen, Raumtemperatur aus tatsächlichem Raumfühler. Modellleistung nach logarithmischer Übertemperatur; bei zusätzlichem Durchflusssensor separater wasserseitiger Wert. Keine direkte Heizungssteuerung.

## ESPHome-Konzept (Platzhalter, vor Flashen an eigene Platine/Adressen anpassen)

```yaml
one_wire:
  - platform: gpio
    pin: GPIO4

sensor:
  # Die tatsächlichen 64-Bit-Adressen aus dem ESPHome-Log einsetzen.
  - platform: dallas_temp
    address: !secret vorlauf_sensor_address
    name: "Vorlauf"
    id: vorlauf
    resolution: 12
    update_interval: 15s
  - platform: dallas_temp
    address: !secret ruecklauf_sensor_address
    name: "Rücklauf"
    id: ruecklauf
    resolution: 12
    update_interval: 15s
  - platform: template
    name: "Spreizung"
    unit_of_measurement: "K"
    accuracy_decimals: 2
    update_interval: 15s
    lambda: |-
      if (isnan(id(vorlauf).state) || isnan(id(ruecklauf).state)) return NAN;
      return id(vorlauf).state - id(ruecklauf).state;
```

Der Ausschnitt ist noch kein vollständiges flashbares Projekt: ESPHome-Gerätename/Board/WLAN/API/OTA, echte Adressen, Kalibrierung, noch robustere Zeit-/Ausfallvalidierung ergänzen. Keine Zugangsdaten einchecken.

## Spätere kompakte Hardwarevariante
- Gemeinsame Matter-over-Thread-Hardware mit zwei ausdrücklich auswählbaren Versorgungsprofilen: **USB-/Dauerstrom** als Full Thread Device, Extender-Capable Device (routerfähig, Funk immer an; tatsächliche Router-/Mesh-Extender-Rolle wird vom Mesh bestimmt), **Batterie** als Minimal Thread Device / Sleepy End Device (SED, keine Weiterleitung, zwischen Abfragen/Messungen schlafen). Beim Profilwechsel kontrollierte Reattach-/Rollenübergabe und HA-Power-Source-Status; kein erzwungenes Routing entgegen der Thread-Topologie und kein Batteriebetrieb als Router. Geeignetes MCU-Funkmodul, Sensorversorgung und Schlaf-/Messintervalle erst dimensionieren; Laufzeit messen, nicht schätzen.
- Alternativ genauere abgestimmte NT-/PT1000-Fühler samt ratiometrischer Messschaltung und geeigneter Kalibrierung vergleichen. Für kleine Spreizungen ist die relative/Kontaktgenauigkeit wichtiger als zusätzliche angezeigte Dezimalstellen.
- Prototypen an sicheren, zugänglichen Rohrabschnitten testen; Übertemperatur, Ausfälle, mechanische Befestigung und Funkabdeckung prüfen. Keine Tabellen-/Sensorwerte für reale Abrechnung oder Schutzfunktionen verwenden.

Quellen: [Analog Devices DS18B20](https://www.analog.com/media/en/technical-documentation/data-sheets/DS18B20.pdf), [ESPHome Dallas Temperature](https://esphome.io/components/sensor/dallas_temp/), [Analog Devices MAX31865](https://www.analog.com/en/products/max31865.html).

[OpenThread: Knotenrollen und Gerätetypen](https://openthread.io/guides/thread-primer/node-roles-and-types).

### Kontaktlogik und Verlauf (Developer 1.1.55)

Pro bereits zugeordnetem Fenster-, Tür-, Flügel- oder Kontaktmarker ist die Kontaktlogik im Studio explizit umstellbar: Standard ON = offen, alternativ ON = geschlossen. Die Einstellung gehört zum privaten HA-Profil, ist an die exakte Objekt-/Funktions-ID und die gespeicherte Entität gebunden und wird bei einer neuen Entität nicht übernommen. Fehlende, nicht verfügbare und unbekannte Zustände bleiben unbekannt. Die aktuelle bestätigte Kontaktlogik wird auch bei der Interpretation der unveränderten rohen historischen Recorder-Daten verwendet; eine kurze Öffnung zwischen Abtastpunkten bleibt mit der echten Ereigniszeit sichtbar. Es werden keine Zwischenmesswerte anderer Sensoren erfunden oder Geräte gesteuert.

### Unveränderte Daten

Die Integrationslogik unterdrückt identische berechnete Sensordatensätze (`always_update=False`, [HA-Entwicklerdoku](https://contributors.home-assistant.io/core/integrations/fetching-data/#skip-updates-that-change-nothing)), und einzelne Entitäten werden nur bei geänderten Nutzwerten, Attributen oder Verfügbarkeit geschrieben. Idempotente Modell-/Profilanfragen mit der aktuellen Revision quittieren `unchanged: true`, ohne Datenspeicherung oder neue Revision. Veraltete Revisionen bleiben Konflikte. Das hat keinen Einfluss auf HA Recorder-Aufbewahrung oder fremde Entitäten.

### Meldungsstandard (Entwicklungsstand 1.1.56)

Gelb dauerhaft: Importprüfung (auch ein geometrischer Konflikt bleibt eine Importmeldung). Gelb blinkend: tatsächliche aktuelle Gerätewarnung aus HA, zum Beispiel binäre Batteriediagnose. Rot dauerhaft: vorgesehener, aber fehlender Sensor. Rot blinkend: gebundener Sensor nicht verfügbar oder bestätigte Geräteverbindung unterbrochen. Nicht vorgesehene Rollen sind neutral. Gerätebeziehungen stammen aus der HA-Entity-Registry; die Software rät sie nicht aus Namen, und eine numerische Batterieanzeige allein wird nicht als gemeldeter Alarm interpretiert. Ein Popup/Tooltip nennt alle erkannten Ursachen. Bei reduzierter Bewegung bleiben Farben und Texte statisch.
