/* Derive the setup overview from real model data. Navigation cannot confirm anything. */
const Einrichtungsstand=(()=>{
 const schritte=Object.freeze([
  {id:'gebaeude',titel:'Gebäude',ansicht:'grundriss',hilfe:'Projekt laden oder mit einem Raum beginnen. Zeichne die Wohnung nach ihren lichten Innenmaßen. Die Nordrichtung ist für Sonne und Mond wichtig, für die Heizlast aber optional.'},
  {id:'grundriss',titel:'Grundriss',ansicht:'grundriss',hilfe:'Zeichne jeden Raum rechteckig oder als freie Kontur. Prüfe Wandstärken und lichte Maße, bevor du mit Fenstern und Türen beginnst.'},
  {id:'objekte',titel:'Objekte',ansicht:'objekte',hilfe:'Platziere Fenster, Türen und Heizkörper an den richtigen Wänden. Überprüfe Größe und Position. Ein nicht vorhandenes Objekt muss nicht angelegt werden.'},
  {id:'thermo',titel:'Thermo',ansicht:'thermo',hilfe:'Ergänze Raumtemperatur, Bauteil-U-Werte und Heizkörper-Nennleistung. Nutze globale Vorgaben für gleichartige Bauteile. Schätzwerte bleiben als solche erkennbar.'},
  {id:'ha',titel:'Home Assistant',ansicht:'objekte',optional:true,hilfe:'Ordne vorhandene Temperatur-, Feuchte- oder Kontaktsensoren den passenden Räumen oder Bauteilen zu. Du brauchst keine Sensoren, um eine rechnerische Heizlast zu bestimmen.'},
  {id:'pruefung',titel:'Prüfung & Freigabe',ansicht:'pruefung',hilfe:'Prüfe offene Hinweise Raum für Raum. Bestätige nur tatsächlich geprüfte Eingaben. Der Assistent führt auch zu den noch offenen Sperren, ohne sie selbst zu setzen. Freigegebene Räume werden berechnet; fehlende Werte bleiben unbekannt.'}
 ]);
 // Shared, read-only mapping for setup and room review. Distinguish the
 // owner of an opening from the room whose heat balance reports the issue.
 const prueftexte=Object.freeze({'radiator-plan-unconfirmed':'Kein Heizkörper erfasst: bewusst bestätigen, falls keiner vorgesehen ist','radiator-plan-conflict':'Heizkörper vorhanden trotz Auswahl kein Heizkörper','radiator-nominal-unconfirmed':'Heizkörper: QN bei 75/65/20 °C und Exponent n bestätigen','room-geometry-unconfirmed':'Raumkontur noch nicht bestätigt','room-geometry-invalid':'Raumgeometrie ungültig oder überlappt','object-geometry-unconfirmed':'Objektposition und Maße noch nicht bestätigt','object-geometry-invalid':'Objekt außerhalb Wand oder Raumhöhe','opening-geometry-unconfirmed':'Öffnungsposition noch nicht bestätigt','opening-geometry-invalid':'Öffnung außerhalb Wand oder Raumhöhe','opening-u-missing':'U-Wert der Öffnung fehlt','wall-input-missing':'Wandwerte nicht ausdrücklich eingetragen','wall-u-missing':'Wand-U-Wert fehlt','wall-conflict':'Widerspruch an Wand oder Öffnung','wall-geometry-conflict':'Wandanschluss oder Öffnungen geometrisch widersprüchlich','shared-wall-u-missing':'U-Wert auf beiden Wandseiten erforderlich','shared-wall-patches-unsupported':'Gemeinsame Wand mit Teilflächen noch nicht unterstützt','shared-wall-symbolic-gap':'Lichter Abstand zur Gegenwand fehlt','boundary-invalid':'Gegenseite nicht gültig','surface-u-missing':'U-Wert für Boden/Decke fehlt','reference-temperature-missing':'Referenztemperatur fehlt oder ist unbestätigt','balanced-reference-needs-full-model':'Bilanzierter Referenzbereich erfordert vollständige Modellprüfung','ventilation-missing':'Luftwechsel/Luftstrom fehlt','ventilation-invalid':'Lüftungsdaten ungültig','design-temperature-missing':'Norm-Raumtemperatur fehlt','outdoor-design-temperature-missing':'Norm-Außentemperatur fehlt'});
 function pruefziel(modell,core,raum,problem){
  const {code,id}=problem,bauteil=modell.components.find(c=>c.id===id),wand=core.geometry(raum).walls.find(w=>w.id===id),flaeche=id==='ceil'||id==='floor',geometrie=/geometry|symbolic-gap/.test(code),name=bauteil?(bauteil.name||core.types[bauteil.type]?.label||bauteil.type):wand?'Wand '+(core.sides[wand.side]??wand.side)+' ('+core.fmt(wand.len,2)+' m)':id==='ceil'?'Decke':id==='floor'?'Boden':id===raum.id?raum.name:id;
  let ansicht='thermo',feld='rt',zielRaum=raum.id,wandId=null,bauteilId=null;
  if(bauteil){zielRaum=bauteil.room;bauteilId=bauteil.id;ansicht=geometrie?'objekte':'thermo';feld=geometrie?(code.endsWith('-unconfirmed')?'cconfirmed':'cwall'):bauteil.type==='radiator'?'rad-confirm-nominal':'cu';}
  else if(wand){wandId=wand.id;ansicht=geometrie?'grundriss':'thermo';feld=geometrie?'wthickness':/reference|boundary/.test(code)?'wbound':'wu';}
  else if(flaeche){feld=/reference|boundary/.test(code)?(id==='ceil'?'ceil-ref':'floor-ref'):(id==='ceil'?'rcu':'rfu');if(code==='reference-temperature-missing'&&!raum[id+'Ref'])feld=id==='ceil'?'rct':'rft';}
  else if(code==='radiator-plan-unconfirmed'||code==='radiator-plan-conflict'){ansicht='pruefung';feld='review-no-radiator';}
  else if(code==='outdoor-design-temperature-missing'){feld='out';}
  else if(code==='ventilation-missing'||code==='ventilation-invalid'){feld='vent-mode';}
  else if(geometrie){ansicht='grundriss';feld=code==='room-geometry-unconfirmed'?'rconfirmed':null;}
  const eigentuemer=modell.rooms.find(r=>r.id===zielRaum);
  return {code,id,raumId:zielRaum,wandId,bauteilId,ansicht,feld,text:prueftexte[code]??code,zielName:name,raumName:eigentuemer?.name??raum.name};
 }
 function zeige(modell,core){
  const raeume=modell.rooms.filter(r=>!core.isSpecial(r)),ids=new Set(raeume.map(r=>r.id)),objekte=modell.components.filter(c=>ids.has(c.room)),geo=raeume.filter(r=>r.confirmed===true),obj=objekte.filter(c=>c.confirmed===true),sensoren=raeume.filter(r=>r.sensor||r.humiditySensor||r.thermostat).length;
  const pruefungen=raeume.map(raum=>{const thermischePruefung=core.roomThermalIssues(modell,raum),freigabe=core.raumFreigabeStatus(modell,raum,thermischePruefung),probleme=freigabe.issues,geometrie=core.roomGeometryIssues(modell,raum,!!raum.review&&!core.usesObjectReview(raum),thermischePruefung),objekt=core.roomObjectIssues(modell,raum,thermischePruefung),schluessel=p=>p.code+'|'+p.id,vorher=new Set([...geometrie,...objekt].map(schluessel)),waerme=probleme.filter(p=>!vorher.has(schluessel(p)));return {raum,probleme,geometrie,objekt,waerme,freigabe};});
  const thermo=pruefungen.filter(p=>!p.waerme.length).map(p=>p.raum),fertig=pruefungen.filter(p=>p.freigabe.released).map(p=>p.raum);
  const ersterOffenerRaum=liste=>raeume.find(r=>!liste.includes(r))?.id??raeume[0]?.id??null;
  const naechsterPunkt=bereich=>{for(const p of pruefungen){if(p[bereich].length)return pruefziel(modell,core,p.raum,p[bereich][0]);}return null;};
  const geometriePunkt=naechsterPunkt('geometrie'),objektPunkt=naechsterPunkt('objekt'),waermePunkt=naechsterPunkt('waerme');
  // With the inputs complete, guide the next explicit approval too. Never press
  // a review button or unlock anything on the user's behalf.
  const sperrPunkt=(()=>{for(const p of pruefungen){if(p.freigabe.released||p.probleme.length||p.geometrie.length||p.objekt.length)continue;
   const f=p.freigabe,raum=p.raum,aktion=f.legacy?['review-migrate','Dreistufige Prüfung für das bestehende Projekt bewusst aktivieren']:!f.geometry?['review-geometry','Geprüfte Geometrie bestätigen und sperren']:f.objects!==true?['review-objects','Geprüfte Objektpositionen und Maße bestätigen und sperren']:!f.thermal?['review-thermal','Geprüfte Wärmedaten bestätigen und sperren']:null;
   if(aktion)return {code:'freigabe-offen',id:raum.id,raumId:raum.id,wandId:null,bauteilId:null,ansicht:'pruefung',feld:aktion[0],text:aktion[1],zielName:'Freigabe',raumName:raum.name};
  }return null;})();

  const ungeprueft=!!geometriePunkt||geo.length<raeume.length||!raeume.length,bauteileOffen=!!objektPunkt||obj.length<objekte.length,thermoOffen=!!waermePunkt||!raeume.length;
  const stand={gebaeude:{text:raeume.length+' Räume vorhanden; Nordrichtung '+(Number.isFinite(modell.northAzimuthDegrees)?'festgelegt':'optional / unbekannt')+'.',ziel:raeume[0]?.id??null},grundriss:{text:geo.length+' von '+raeume.length+' Raumkonturen bestätigt.',ziel:geometriePunkt?.raumId??ersterOffenerRaum(geo),punkt:geometriePunkt},objekte:{text:obj.length+' von '+objekte.length+' Objektpositionen bestätigt.'+(objekte.length?'':' Keine Objekte erfasst; tatsächlichen Bestand prüfen.'),ziel:objektPunkt?.raumId??objekte.find(c=>c.confirmed!==true)?.room??raeume[0]?.id??null,punkt:objektPunkt},thermo:{text:thermo.length+' von '+raeume.length+' Räumen ohne offene Wärmedaten-Prüfpunkte (Geometrie und Objekte separat).',ziel:waermePunkt?.raumId??ersterOffenerRaum(thermo),punkt:waermePunkt},ha:{text:sensoren+' Räume mit mindestens einer Temperatur-/Feuchte-/Thermostat-Zuordnung. Weitere Rollen im Studio.',ziel:raeume[0]?.id??null},pruefung:{text:fertig.length+' von '+raeume.length+' Räumen vollständig freigegeben.',ziel:ersterOffenerRaum(fertig),punkt:geometriePunkt??objektPunkt??waermePunkt??sperrPunkt}};
  return {stand,empfohlen:!raeume.length?'gebaeude':ungeprueft?'grundriss':bauteileOffen?'objekte':thermoOffen?'thermo':'pruefung'};
 }
 return Object.freeze({schritte,zeige,pruefziel,prueftexte});
})();
