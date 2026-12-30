# Lokale Himmelsberechnung – SunCalc 2.1.4

Quelle: [SunCalc v2.1.4](https://github.com/mourner/suncalc/releases/tag/v2.1.4), Volodymyr Agafonkin. Die unveränderte ES-Modul-Datei `index.js` liegt als `index.mjs` mit der originalen BSD-Lizenz in `studio/vendor/suncalc-2.1.4/` und bytegleich im HA-Frontend. Kein Runtime-CDN, keine externe Standortübermittlung. Standort/Zeitzone stammen aus der HA-Konfiguration (nur im Admin-Browser), oder bei lokaler Planung aus der ausdrücklichen Eingabe für die Sitzung. Keine Speicherung im Projekt-/Archivformat, kein externer Dienst bei Nutzung, keine thermische Berechnung. Die Himmelsbahnen sind astronomisch berechnete Richtungen, keine direkten Messungen; Mondphase ist der beleuchtete Anteil, nicht ein Fotorealismusmodell. Unter dem lokalen mathematischen Horizont gestrichelt dargestellt; sichtbare Umgebungshindernisse nicht modelliert.

| Datei | SHA-256 |
| --- | --- |
| index.mjs | c6d9b43a0ff321751f5c8bb8149328036b3114ab538682ca9e94d72c1a30dd7c |
| LICENSE | e8881f5d09f1f3c5e0e6ad4c2120521bad1079246a2af84d756af8ab1a53da3c |

Referenzprüfung mit [NASA/JPL Horizons](https://ssd-api.jpl.nasa.gov/doc/horizons.html), Greenwich 51,4779° N, 0° O, 15.01.2026 UTC, refraktierte scheinbare horizontale Positionen. Tests verwenden fest hinterlegte, neutrale Referenzzahlen; im Normalbetrieb keine Netzwerkabfragen.
