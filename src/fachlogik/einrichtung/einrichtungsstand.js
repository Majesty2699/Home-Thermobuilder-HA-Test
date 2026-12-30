/* Derive the setup overview from real model data. Navigation cannot confirm anything. */
const Einrichtungsstand=(()=>{
 const schritte=Object.freeze([
  {id:'gebaeude',titel:'Gebäude',ansicht:'grundriss',hilfe:'Projekt laden oder mit einem Raum beginnen. Zeichne die Wohnung nach ihren lichten Innenmaßen. Die Nordrichtung ist für Sonne und Mond wichtig, für die Heizlast aber optional.'},
  {id:'grundriss',titel:'Grundriss',ansicht:'grundriss',hilfe:'Zeichne jeden Raum rechteckig oder als freie Kontur. Prüfe Wandstärken und lichte Maße, bevor du mit Fenstern und Türen beginnst.'},
  {id:'objekte',titel:'Objekte',ansicht:'objekte',hilfe:'Platziere Fenster, Türen und Heizkörper an den richtigen Wänden. Überprüfe Größe und Position. Ein nicht vorhandenes Objekt muss nicht angelegt werden.'},
  {id:'thermo',titel:'Thermo',ansicht:'thermo',hilfe:'Ergänze Raumtemperatur, Bauteil-U-Werte und Heizkörper-Nennleistung. Nutze globale Vorgaben für gleichartige Bauteile. Schätzwerte bleiben als solche erkennbar.'},
  {id:'ha',titel:'Home Assistant',ansicht:'objekte',optional:true,hilfe:'Ordne vorhandene Temperatur-, Feuchte- oder Kontaktsensoren den passenden Räumen oder Bauteilen zu. Du brauchst keine Sensoren, um eine rechnerische Heizlast zu bestimmen.'},
  {id:'pruefung',titel:'Prüfung & Freigabe',ansicht:'pruefung',hilfe:'Prüfe offene Hinweise Raum für Raum. Bestätige nur tatsächlich geprüfte Eingaben. Freigegebene Räume werden berechnet; fehlende Werte bleiben unbekannt.'}
 ]);
 function zeige(modell,core){
  const raeume=modell.rooms.filter(r=>!core.isSpecial(r)),ids=new Set(raeume.map(r=>r.id)),objekte=modell.components.filter(c=>ids.has(c.room)),geo=raeume.filter(r=>r.confirmed===true),obj= objekte.filter(c=>c.confirmed===true),thermo=raeume.filter(r=>core.roomReleaseIssues(modell,r).length===0),fertig=raeume.filter(r=>r.review?.geometry===true&&r.review?.thermal===true&&(!core.usesObjectReview(r)||r.review.objects===true)&&thermo.includes(r)),sensoren=raeume.filter(r=>r.sensor||r.humiditySensor||r.thermostat).length;
  const ersterOffenerRaum=(liste)=>raeume.find(r=>!liste.includes(r))?.id??raeume[0]?.id??null;
  const ungeprueft=geo.length<raeume.length||!raeume.length,bauteileOffen=obj.length<objekte.length||!objekte.length,thermoOffen=thermo.length<raeume.length||!raeume.length;
  const stand={gebaeude:{text:raeume.length+' Räume vorhanden; Nordrichtung '+(Number.isFinite(modell.northAzimuthDegrees)?'festgelegt':'optional / unbekannt')+'.',ziel:raeume[0]?.id??null},grundriss:{text:geo.length+' von '+raeume.length+' Raumkonturen bestätigt.',ziel:ersterOffenerRaum(geo)},objekte:{text:obj.length+' von '+objekte.length+' Objektpositionen bestätigt.'+(objekte.length?'':' Keine Objekte erfasst; tatsächlichen Bestand prüfen.'),ziel:objekte.find(c=>c.confirmed!==true)?.room??raeume[0]?.id??null},thermo:{text:thermo.length+' von '+raeume.length+' Räumen ohne offene Heizlast-Prüfpunkte.',ziel:ersterOffenerRaum(thermo)},ha:{text:sensoren+' Räume mit mindestens einer Temperatur-/Feuchte-/Thermostat-Zuordnung. Weitere Rollen im Studio.',ziel:raeume[0]?.id??null},pruefung:{text:fertig.length+' von '+raeume.length+' Räumen vollständig freigegeben.',ziel:ersterOffenerRaum(fertig)}};
  return {stand,empfohlen:!raeume.length?'gebaeude':ungeprueft?'grundriss':bauteileOffen?'objekte':thermoOffen?'thermo':'pruefung'};
 }
 return Object.freeze({schritte,zeige});
})();
