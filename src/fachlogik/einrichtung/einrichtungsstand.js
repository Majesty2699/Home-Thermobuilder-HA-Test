/* Derive the setup overview from real model data. Navigation cannot confirm anything. */
const Einrichtungsstand=(()=>{
 const schritte=Object.freeze([
  {id:'gebaeude',titel:'Gebäude',ansicht:'gebaeude',hilfe:'Projekt laden oder mit einem Raum beginnen. Zeichne die Wohnung nach ihren lichten Innenmaßen. Die Nordrichtung ist für Sonne und Mond wichtig, für die Heizlast aber optional.'},
  {id:'grundriss',titel:'Grundriss',ansicht:'grundriss',hilfe:'Zeichne jeden Raum rechteckig oder als freie Kontur. Prüfe Wandstärken und lichte Maße, bevor du mit Fenstern und Türen beginnst.'},
  {id:'objekte',titel:'Objekte',ansicht:'objekte',hilfe:'Platziere Fenster, Türen und Heizkörper an den richtigen Wänden. Überprüfe Größe und Position. Ein nicht vorhandenes Objekt muss nicht angelegt werden.'},
  {id:'thermo',titel:'Thermo',ansicht:'thermo',hilfe:'Ergänze Raumtemperatur, Bauteil-U-Werte und Heizkörper-Nennleistung. Ermittle die Wanddicken unter den globalen Thermo-Vorgaben und trage je Nennmaß den U-Wert ein oder berechne ihn aus Material und λ. Schätzwerte bleiben als solche erkennbar.'},
  {id:'ha',titel:'Home Assistant',ansicht:'ha',optional:true,hilfe:'Ordne vorhandene Temperatur-, Feuchte- oder Kontaktsensoren den passenden Räumen oder Bauteilen zu. Du brauchst keine Sensoren, um eine rechnerische Heizlast zu bestimmen.'},
  {id:'pruefung',titel:'Prüfung & Freigabe',ansicht:'pruefung',hilfe:'Prüfe offene Hinweise Raum für Raum. Bestätige nur tatsächlich geprüfte Eingaben. Der Assistent führt auch zu den noch offenen Sperren, ohne sie selbst zu setzen. Freigegebene Räume werden berechnet; fehlende Werte bleiben unbekannt.'}
 ]);
 // Shared, read-only mapping for setup and room review. Distinguish the
 // owner of an opening from the room whose heat balance reports the issue.
 const prueftexte=Object.freeze({'radiator-plan-unconfirmed':'Kein Heizkörper erfasst: bewusst bestätigen, falls keiner vorgesehen ist','radiator-plan-conflict':'Heizkörper vorhanden trotz Auswahl kein Heizkörper','radiator-nominal-unconfirmed':'Heizkörper: QN bei 75/65/20 °C und Exponent n bestätigen','room-geometry-unconfirmed':'Raumkontur noch nicht bestätigt','room-geometry-invalid':'Raumgeometrie ungültig oder überlappt','object-geometry-unconfirmed':'Objektposition und Maße noch nicht bestätigt','object-geometry-invalid':'Objekt außerhalb Wand oder Raumhöhe','object-overlap-conflict':'Objekte überlappen sich','object-junction-conflict':'Öffnung überschneidet Wandanschluss','object-radiator-conflict':'Heizkörper kollidiert mit Raumkontur','object-radiator-overlap-conflict':'Heizkörperkörper überschneiden sich','opening-geometry-unconfirmed':'Öffnungsposition noch nicht bestätigt','opening-geometry-invalid':'Öffnung außerhalb Wand oder Raumhöhe','opening-u-missing':'U-Wert der Öffnung fehlt','wall-input-missing':'Wandwerte nicht ausdrücklich eingetragen','wall-u-missing':'Wand-U-Wert fehlt','wall-thickness-template-conflict':'Automatische Wanddicken-Vorlage passt nicht zur Wandgrenze oder zum Nennmaß','wall-material-thickness-conflict':'Dickenabhängiger U-Wert: Schichtdicke passt nicht zur Wandstärke – Material neu berechnen oder Einzelaufbau prüfen','wall-material-boundary-conflict':'Automatische Materialvorgabe / Wärmeübergang passt nicht zur Wandgrenze – passende Materialvorgabe übernehmen oder Einzelmaterial festlegen','wall-conflict':'Widerspruch an Wand oder Öffnung','wall-geometry-conflict':'Wandanschluss oder Öffnungen geometrisch widersprüchlich','shared-wall-u-missing':'U-Wert auf beiden Wandseiten erforderlich','shared-wall-patches-unsupported':'Gemeinsame Wand mit Teilflächen noch nicht unterstützt','shared-wall-symbolic-gap':'Lichter Abstand zur Gegenwand fehlt','boundary-invalid':'Gegenseite nicht gültig','surface-u-missing':'U-Wert für tatsächliche Boden-/Deckenfläche fehlt','surface-geometry-conflict':'Boden-/Decken-Teilflächen überlappen sich oder liegen außerhalb des Raums','reference-temperature-missing':'Referenztemperatur fehlt oder ist unbestätigt','balanced-reference-needs-full-model':'Bilanzierter Referenzbereich erfordert vollständige Modellprüfung','ventilation-missing':'Luftwechsel/Luftstrom fehlt','ventilation-invalid':'Lüftungsdaten ungültig','design-temperature-missing':'Norm-Raumtemperatur fehlt','outdoor-design-temperature-missing':'Norm-Außentemperatur fehlt'});
 function pruefziel(modell,core,raum,problem){
  const {code,id}=problem,bauteil=modell.components.find(c=>c.id===id),wand=core.geometry(raum).walls.find(w=>w.id===id),flaeche=id==='ceil'||id==='floor',geometrie=/geometry|symbolic-gap|object-.*conflict/.test(code),name=bauteil?(bauteil.name||core.types[bauteil.type]?.label||bauteil.type):wand?'Wand '+(core.sides[wand.side]??wand.side)+' ('+core.fmt(wand.len,2)+' m)':id==='ceil'?'Decke':id==='floor'?'Boden':id===raum.id?raum.name:id;
  let ansicht='thermo',feld='rt',zielRaum=raum.id,wandId=null,bauteilId=null;
  if(bauteil){zielRaum=bauteil.room;bauteilId=bauteil.id;ansicht=geometrie?'objekte':'thermo';feld=geometrie?(code.endsWith('-unconfirmed')?'cconfirmed':'cwall'):bauteil.type==='radiator'?'rad-confirm-nominal':'cu';}
  else if(wand){wandId=wand.id;ansicht=geometrie?'grundriss':'thermo';feld=geometrie?'wthickness':/reference|boundary/.test(code)?'wbound':'wu';}
  else if(flaeche){feld=/reference|boundary/.test(code)?(id==='ceil'?'ceil-ref':'floor-ref'):(id==='ceil'?'rcu':'rfu');if(code==='reference-temperature-missing'&&!raum[id+'Ref'])feld=id==='ceil'?'rct':'rft';}
  else if(code==='radiator-plan-unconfirmed'||code==='radiator-plan-conflict'){ansicht='pruefung';feld='review-no-radiator';}
  else if(code==='outdoor-design-temperature-missing'){feld='out';}
  else if(code==='ventilation-missing'||code==='ventilation-invalid'){feld='vent-mode';}
  else if(geometrie){ansicht='grundriss';feld=code==='room-geometry-unconfirmed'?'rconfirmed':null;}
  const eigentuemer=modell.rooms.find(r=>r.id===zielRaum);
  const vorlage=code==='wall-thickness-template-conflict'&&wand?core.wandDickenVorlageStatus(modell,raum,wand):null;
  const text=(prueftexte[code]??code)+(vorlage?' · bisher: '+vorlage.aktuell+' · '+(vorlage.passend?'passend: '+vorlage.passend:vorlage.mehrdeutig?'mehrere passende Vorlagen':'keine eindeutige passende Vorlage'):'');
  return {code,id,raumId:zielRaum,wandId,bauteilId,ansicht,feld,text,zielName:name,raumName:eigentuemer?.name??raum.name};
 }
 // Read-only, deterministic stage status. No badge or release is written to the project.
 // HA and historic import data are supplied by their authoritative adapters, never inferred
 // as a live measurement. The fallback treats unreviewed import messages as pending.
 function beurteile(modell,core,optionen={}){
  const ids=schritte.map(s=>s.id),stand=Object.fromEntries(ids.map(id=>[id,{status:'gruen',hinweise:[]}]));
  const kontext=optionen.kontext??core.berechnungsKontext(modell),gesehen=new Set(),raeume=modell.rooms.filter(r=>!core.isSpecial(r));
  const add=(stufe,schwere,code,raumId=null,bauteilId=null,wandId=null,text=prueftexte[code]??code,flaecheId=null,feld=null)=>{
   const key=JSON.stringify([stufe,code,raumId,bauteilId,wandId,flaecheId,feld,code==='import-pruefung'?text:null]);if(gesehen.has(key))return;gesehen.add(key);
   stand[stufe].hinweise.push({stufe,schwere,code,raumId,bauteilId,wandId,text,flaecheId,feld});
  };
  if(!modell.name?.trim())add('gebaeude','gelb','projektname-fehlt',null,null,null,'Projektname fehlt.');
  if(!modell.rooms.length)add('gebaeude','gelb','gebaeude-leer',null,null,null,'Noch keine Räume angelegt.');
  try{core.pruefeNordausrichtung(modell);}catch{add('gebaeude','rot','nordrichtung-ungueltig',null,null,null,'Nordrichtung ist ungültig.');}
  try{core.validiereAussenbereiche(modell);}catch{add('grundriss','rot','aussenbereiche-ungueltig',null,null,null,'Außenbereiche auf Überschneidungen oder ungültige Konturen prüfen.');}
  const geometrieCodes=new Set(['room-geometry-invalid','room-geometry-unconfirmed','shared-wall-symbolic-gap']);
  const objektCodes=new Set(['opening-geometry-invalid','opening-geometry-unconfirmed','object-geometry-invalid','object-geometry-unconfirmed','object-overlap-conflict','object-junction-conflict','object-radiator-conflict','object-radiator-overlap-conflict']);
  const roteCodes=new Set(['surface-geometry-conflict','room-geometry-invalid','opening-geometry-invalid','object-geometry-invalid','wall-geometry-conflict','wall-conflict','wall-material-boundary-conflict','wall-material-thickness-conflict','wall-thickness-template-conflict','boundary-invalid','ventilation-invalid','radiator-plan-conflict','object-overlap-conflict','object-junction-conflict','object-radiator-conflict','object-radiator-overlap-conflict']);
  const raumPruefungen=[];
  for(const r of modell.rooms){
   const thermischePruefung=core.roomThermalIssues(modell,r,kontext),geometrie=core.roomGeometryIssues(modell,r,false,thermischePruefung,kontext),objekt=core.isSpecial(r)?[]:core.roomObjectIssues(modell,r,thermischePruefung,kontext);
   const freigabe=core.isSpecial(r)?null:core.raumFreigabeStatus(modell,r,thermischePruefung,kontext,objekt),probleme=freigabe?.issues??[],schluessel=p=>p.code+'|'+p.id;
   const geometrieSchluessel=new Set(geometrie.map(schluessel)),objektSchluessel=new Set(objekt.map(schluessel));
   const alle=[...new Map([...geometrie,...objekt,...probleme].map(p=>[schluessel(p),p])).values()];
   for(const p of alle){
    if(p.code==='reference-room')continue;
    let stufe='thermo';
    if(geometrieCodes.has(p.code)||p.code==='wall-geometry-conflict'&&geometrieSchluessel.has(schluessel(p)))stufe='grundriss';
    else if(objektCodes.has(p.code)||p.code==='wall-geometry-conflict'&&objektSchluessel.has(schluessel(p)))stufe='objekte';
    // Generic wall-conflict repeats the underlying geometry error; only report
    // a separate thermal contradiction if an independently mismatched section exists.
    if(p.code==='wall-conflict'&&alle.some(q=>q.code==='wall-geometry-conflict'&&q.id===p.id)){
     const w=kontext.geometrie(r).walls.find(w=>w.id===p.id);
     if(!w||!core.wallSections(modell,r,w,kontext).some(q=>q.conflict&&!q.geometryConflict))continue;
    }
    const c=modell.components.find(c=>c.id===p.id),w=!c&&kontext.geometrie(r).walls.find(w=>w.id===p.id);
    add(stufe,roteCodes.has(p.code)?'rot':'gelb',p.code,c?.room??r.id,c?.id??null,w?.id??null,p.code==='wall-thickness-template-conflict'?pruefziel(modell,core,r,p).text:undefined,['ceil','floor'].includes(p.id)?p.id:null);
   }
   if(!core.isSpecial(r)){
    const f=freigabe;
    if(!f.geometry)add('grundriss','gelb','geometrie-freigabe-offen',r.id,null,null,'Geometrie noch nicht freigegeben.');
    if(f.objects!==true)add('objekte','gelb',f.legacy?'objektpruefung-legacy':'objekt-freigabe-offen',r.id,null,null,f.legacy?'Altes Prüfverfahren: Objektprüfung ausdrücklich umstellen.':'Objekte noch nicht freigegeben.');
    if(!f.thermal)add('thermo','gelb','thermo-freigabe-offen',r.id,null,null,'Wärmedaten noch nicht freigegeben.');
    raumPruefungen.push({raum:r,thermischePruefung,geometrie,objekt,freigabe});
   }
  }
  if(!raeume.length)add('grundriss','gelb','keine-heizraeume',null,null,null,'Noch kein beheizter Raum.');
  const importe=optionen.importPruefpunkte??modell.geometryImportIssues??[];
  for(const p of importe){
   if(p.severity==='info'||p.resolved===true||p.status==='resolved')continue;
   const c=modell.components.find(c=>c.id===p.component),r=modell.rooms.find(r=>r.id===p.room);
   add(c?'objekte':r?'grundriss':'gebaeude','gelb','import-pruefung',c?.room??r?.id??null,c?.id??null,p.wall??null,p.message??'Importhinweis überprüfen.');
  }
  for(const p of optionen.strukturPruefpunkte??[])if(ids.includes(p.stufe)&&['rot','gelb'].includes(p.schwere))add(p.stufe,p.schwere,p.code,p.raumId,p.bauteilId,p.wandId,p.text);
  const ha=optionen.ha;
  if(!ha||ha.status!=='nicht-vorgesehen'&&ha.status!=='vollstaendig')add('ha','gelb','ha-status-offen',null,null,null,'HA-Zuordnungen noch nicht vollständig geprüft.');
  for(const p of ha?.hinweise??[])if(['rot','gelb'].includes(p.schwere))add('ha',p.schwere,p.code,p.raumId,p.bauteilId,p.wandId,p.text,null,p.feld);
  const status=s=>s.hinweise.some(p=>p.schwere==='rot')?'rot':s.hinweise.length?'gelb':'gruen';
  // Upstream incomplete blocks later completion without falsely labelling it a new defect.
  for(const [stufe,vorher] of [['grundriss','gebaeude'],['objekte','grundriss'],['thermo','objekte']]){
   if(status(stand[vorher])!=='gruen')add(stufe,'gelb','vorstufe-offen',null,null,null,'Vorherigen Schritt abschließen.');
  }
  if(status(stand.thermo)==='gruen'&&!core.thermalExportReady(modell,(typeof optionen.designResult==='function'?optionen.designResult():optionen.designResult)))add('thermo','rot','waermebilanz-ungueltig',null,null,null,'Freigegebene Wärmebilanz ist nicht vollständig berechenbar.');
  // HA is optional for the design release. Expected HA roles can still keep the final review pending.
  for(const id of ids.filter(id=>id!=='pruefung')){
   for(const p of stand[id].hinweise)if(id!=='ha'||p.schwere==='rot'||ha?.pflicht===true)stand.pruefung.hinweise.push(p);
  }
  for(const id of ids)stand[id].status=status(stand[id]);
  return {stand,raumPruefungen,kontext};
 }
 function zeige(modell,core,bewertung=null){
  const raeume=modell.rooms.filter(r=>!core.isSpecial(r)),ids=new Set(raeume.map(r=>r.id)),objekte=modell.components.filter(c=>ids.has(c.room)),geo=raeume.filter(r=>r.confirmed===true),obj=objekte.filter(c=>c.confirmed===true),sensoren=raeume.filter(r=>r.sensor||r.humiditySensor||r.thermostat).length;
  const grundlage=bewertung??beurteile(modell,core),kontext=grundlage.kontext,pruefungen=grundlage.raumPruefungen.map(p=>{const {raum,thermischePruefung,freigabe,objekt}=p,probleme=freigabe.issues,geometrie=freigabe.legacy?core.roomGeometryIssues(modell,raum,true,thermischePruefung,kontext):p.geometrie,schluessel=p=>p.code+'|'+p.id,vorher=new Set([...geometrie,...objekt].map(schluessel)),waerme=probleme.filter(p=>!vorher.has(schluessel(p)));return {raum,probleme,geometrie,objekt,waerme,freigabe};});
  const thermo=pruefungen.filter(p=>!p.waerme.length).map(p=>p.raum),fertig=pruefungen.filter(p=>p.freigabe.fullyReleased).map(p=>p.raum);
  const ersterOffenerRaum=liste=>raeume.find(r=>!liste.includes(r))?.id??raeume[0]?.id??null;
  const naechsterPunkt=bereich=>{for(const p of pruefungen){if(p[bereich].length)return pruefziel(modell,core,p.raum,p[bereich][0]);}return null;};
  const geometriePunkt=naechsterPunkt('geometrie'),objektPunkt=naechsterPunkt('objekt'),waermePunkt=naechsterPunkt('waerme');
  // With the inputs complete, guide the next explicit approval too. Never press
  // a review button or unlock anything on the user's behalf.
  const sperrPunkt=(()=>{for(const p of pruefungen){if(p.freigabe.fullyReleased||p.probleme.length||p.geometrie.length||p.objekt.length)continue;
   const f=p.freigabe,raum=p.raum,aktion=f.legacy?['review-migrate','Dreistufige Prüfung für das bestehende Projekt bewusst aktivieren']:!f.geometry?['review-geometry','Geprüfte Geometrie bestätigen und sperren']:f.objects!==true?['review-objects','Geprüfte Objektpositionen und Maße bestätigen und sperren']:!f.thermal?['review-thermal','Geprüfte Wärmedaten bestätigen und sperren']:null;
   if(aktion)return {code:'freigabe-offen',id:raum.id,raumId:raum.id,wandId:null,bauteilId:null,ansicht:'pruefung',feld:aktion[0],text:aktion[1],zielName:'Freigabe',raumName:raum.name};
  }return null;})();

  const ungeprueft=!!geometriePunkt||geo.length<raeume.length||!raeume.length,bauteileOffen=!!objektPunkt||obj.length<objekte.length,thermoOffen=!!waermePunkt||!raeume.length;
  const stand={gebaeude:{text:raeume.length+' Räume vorhanden; Nordrichtung '+(Number.isFinite(modell.northAzimuthDegrees)?'festgelegt':'optional / unbekannt')+'.',ziel:raeume[0]?.id??null},grundriss:{text:geo.length+' von '+raeume.length+' Raumkonturen bestätigt.',ziel:geometriePunkt?.raumId??ersterOffenerRaum(geo),punkt:geometriePunkt},objekte:{text:obj.length+' von '+objekte.length+' Objektpositionen bestätigt.'+(objekte.length?'':' Keine Objekte erfasst; tatsächlichen Bestand prüfen.'),ziel:objektPunkt?.raumId??objekte.find(c=>c.confirmed!==true)?.room??raeume[0]?.id??null,punkt:objektPunkt},thermo:{text:thermo.length+' von '+raeume.length+' Räumen ohne offene Wärmedaten-Prüfpunkte (Geometrie und Objekte separat).',ziel:waermePunkt?.raumId??ersterOffenerRaum(thermo),punkt:waermePunkt},ha:{text:sensoren+' Räume mit mindestens einer Temperatur-/Feuchte-/Thermostat-Zuordnung. Weitere Rollen im Studio.',ziel:raeume[0]?.id??null},pruefung:{text:fertig.length+' von '+raeume.length+' Räumen vollständig freigegeben.',ziel:ersterOffenerRaum(fertig),punkt:geometriePunkt??objektPunkt??waermePunkt??sperrPunkt}};
  return {stand,empfohlen:!raeume.length?'gebaeude':ungeprueft?'grundriss':bauteileOffen?'objekte':thermoOffen?'thermo':'pruefung'};
 }
 function hinweisZiel(modell,core,h){
  const raum=modell.rooms.find(r=>r.id===h.raumId);if(!raum)return null;
  const aktionen={'geometrie-freigabe-offen':'module-lock-geometry','objekt-freigabe-offen':'module-lock-objects','objektpruefung-legacy':'review-migrate','thermo-freigabe-offen':'module-lock-thermal'};
  if(aktionen[h.code])return {code:h.code,raumId:raum.id,ansicht:h.code==='objektpruefung-legacy'?'pruefung':h.stufe,feld:aktionen[h.code],text:h.text,zielName:'Freigabe',raumName:raum.name};
  if(h.code==='import-pruefung')return {code:h.code,raumId:raum.id,bauteilId:h.bauteilId,wandId:h.wandId,ansicht:h.stufe,feld:h.bauteilId?'cconfirmed':h.wandId?'wthickness':'rconfirmed',text:h.text,zielName:'Importprüfung',raumName:raum.name};
  if(h.stufe==='ha')return {code:h.code,raumId:raum.id,bauteilId:h.bauteilId,ansicht:'ha',feld:h.feld??null,text:h.text,zielName:'HA-Zuordnung',raumName:raum.name};
  const ziel=pruefziel(modell,core,raum,{code:h.code,id:h.bauteilId??h.wandId??h.flaecheId??raum.id});return {...ziel,ansicht:h.code.startsWith('radiator-plan-')?'pruefung':h.stufe,feld:h.code==='wall-geometry-conflict'&&h.stufe==='objekte'?null:ziel.feld,text:h.text};
 }
 return Object.freeze({schritte,zeige,beurteile,pruefziel,hinweisZiel,prueftexte});
})();
