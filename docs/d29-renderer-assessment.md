# D29 – 3D-Darstellung und Kamerasteuerung

- Die bestehende orthografische SVG-Projektion bleibt erhalten. Der Raum ist aus der oberen Halbkugel betrachtbar; direkte Bauteilansichten bleiben unabhängig.
- Innen-/Außenübersicht, Draufsicht sowie Nord/Ost/Süd/West sind explizite Kamerapositionen. Wechsel benutzen die bestehende interpolierte Kamera (reduzierte Bewegung respektiert), nicht die Bauteilgeometrie. Taste 1–7 bzw. Auswahlmenü; Eingabefelder und Dialoge werden nicht abgefangen. Seitenspalten über die sichtbaren Schaltflächen aus-/einblenden.
- Touch: ein Finger dreht in 3D bzw. verschiebt den Grundriss; zwei Finger zoomen/verschieben. Antippen wählt aus. Geometrieveränderungen weiterhin bewusst per Maus bzw. Eingabefeld.

## Prüfung räumlicher Verdeckung

Ein Painter-Sort allein ist für sich schneidende Tiefenintervalle nicht korrekt. Die bereits vorhandene analytische Verdeckung schneidet die projizierten konvexen Flächen und vergleicht ihre affine Tiefe. D29 verwendet sie auch für Öffnungen und Lüftungsbauteile im Innenraum, nicht nur für Heizkörper/Fassade. Raum-/Wärmestrombeschriftungen und Wärmestrompfeile sind bewusst als Informations-Overlay sichtbar (keine physische Geometrie); räumliche Lüftungsbeschriftungen werden bei verdecktem Anker verborgen.

Grenzen: keine allgemeine pixelgenaue Z-Puffer-Sichtbarkeit zwischen beliebigen Bauteilen, keine vollständige Transparenz-Sortierung, Masken des animierten Kontaktflügels basieren auf dem Zielzustand, nicht jedem Zwischenbild. Komplexität wächst mit Wand-/Bauteilflächen. Eine WebGL-Umstellung würde u.a. triangulierte Wandöffnungen, Auswahl-Picking, Schnittansichten, geometrisch korrekte Transparenz und HA-Dashboard/Offline-Kompatibilität samt Leistungstest benötigen. Daher derzeit keine neue Renderer-Abhängigkeit, sondern getestete Verbesserung der vorhandenen Projektion.
