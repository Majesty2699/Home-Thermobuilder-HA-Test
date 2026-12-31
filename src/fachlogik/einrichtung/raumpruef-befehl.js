/* Explicit, validated room-review commands. All callers still use the common
 * change/Undo/persistence boundary; no DOM, no HA writes, no automatic approval. */
/* One read-only lock contract for workspace, report and explicit commands. */
function raumModulSperrPruefung(core,modell,raum,feld,pruefung=null,normErgebnis=null){
 const f=raum.review??{},alt=!!raum.review&&!core.usesObjectReview(raum),probleme=[];
 const add=(code,id=raum.id,text=null)=>probleme.push({code,id,...(text?{text}:{})});
 if(alt)add('objektpruefung-legacy',raum.id,'Dreistufige Raumprüfung zuerst ausdrücklich aktivieren.');
 if(feld==='geometry')probleme.push(...(pruefung?.geometrie??core.roomGeometryIssues(modell,raum,false)));
 if(feld==='objects'||feld==='thermal'){
  if(f.geometry!==true)add('geometrie-freigabe-offen',raum.id,'Geometrie zuerst sperren.');
  if(feld==='objects')probleme.push(...(pruefung?.objekt??core.roomObjectIssues(modell,raum)));
  else {
   if(f.objects!==true)add('objekt-freigabe-offen',raum.id,'Objekte zuerst bestätigen und sperren.');
   probleme.push(...(pruefung?.freigabe.heatIssues??core.roomHeatReleaseIssues(modell,raum)));
   if(!probleme.length&&normErgebnis&&modell.version>=10){
    const row=normErgebnis.rooms.find(x=>x.r.id===raum.id);
    if(!Number.isFinite(row?.thermalReview?.preliminaryLoad)){
     const fehlend=row?.thermalReview?.unberechenbar??[];
     if(fehlend.length)for(const teil of fehlend)add('waermebilanz-ungueltig',teil.id,'Nicht berechenbar: '+teil.name+' – '+teil.grund);
     else add('waermebilanz-ungueltig',raum.id,'Norm-Wärmebilanz nicht vollständig berechenbar.');
    }
   }
  }
 }
 return [...new Map(probleme.map(p=>[p.code+'|'+p.id,p])).values()];
}
function raumObjektFreigabeNachBestaetigung(core,modell,raum){
 if(!core.usesObjectReview(raum)||raum.review.geometry!==true||raum.review.objects===true)return false;
 const objekte=modell.components.filter(c=>c.room===raum.id);
 if(!objekte.length||objekte.some(c=>c.confirmed!==true)||raumModulSperrPruefung(core,modell,raum,'objects').length)return false;
 raum.review={...raum.review,objects:true};return true;
}

function raumpruefBefehl(core,modell,raumId,befehl,wert){
 const raum=modell.rooms.find(r=>r.id===raumId);
 if(!raum||core.isSpecial(raum))throw Error('Kein beheizter Raum für die Raumprüfung ausgewählt.');
 const freigabe=raum.review??{},geometrie=freigabe.geometry===true,objekte=freigabe.objects===true,thermo=freigabe.thermal===true,alt=!!raum.review&&!core.usesObjectReview(raum);
 const pruef=()=>{if(alt)throw Error('Zuerst die dreistufige Raumprüfung aktivieren.');};
 const status=(feld,erwartet)=>{if((freigabe[feld]===true)!==erwartet)throw Error('Raumfreigabe hat sich geändert. Bitte erneut prüfen.');};
 switch(befehl){
  case 'positionen-bestaetigen': {
   const anzahl=core.bestaetigeRaumObjekte(modell,raum);
   if(anzahl)raumObjektFreigabeNachBestaetigung(core,modell,raum);
   return anzahl;
  }
  case 'objektpositionen-abschliessen':
   return raumObjektFreigabeNachBestaetigung(core,modell,raum);
  case 'pruefung-aktualisieren':
   if(!alt)throw Error('Dreistufige Raumprüfung bereits aktiv.');
   raum.review={...freigabe,objects:false,thermal:false};return;
  case 'geometrie-loesen':
   status('geometry',true);raum.review={...freigabe,geometry:false,...(alt?{thermal:false}:{})};return;
  case 'geometrie-sperren':
   pruef();status('geometry',false);
   if(raumModulSperrPruefung(core,modell,raum,'geometry').length)throw Error('Geometrie zuerst bestätigen und Prüfpunkte beheben.');
   raum.review={geometry:false,objects:false,thermal:false,...freigabe,geometry:true};return;
  case 'objekte-loesen':
   pruef();status('objects',true);raum.review={...freigabe,objects:false};return;
  case 'objekte-sperren':
   pruef();status('objects',false);
   if(raumModulSperrPruefung(core,modell,raum,'objects').length)throw Error('Zuerst Geometrie sperren und Objektpositionen bestätigen.');
   raum.review={...freigabe,objects:true};return;
  case 'thermo-loesen':
   status('thermal',true);raum.review={...freigabe,thermal:false};return;
  case 'thermo-sperren': {
   pruef();status('thermal',false);
   if(raumModulSperrPruefung(core,modell,raum,'thermal').length)throw Error('Zuerst Geometrie, Objekte und Wärmedaten vervollständigen.');
   const entwurf=JSON.parse(JSON.stringify(modell)),kandidat=entwurf.rooms.find(r=>r.id===raumId);kandidat.review={...kandidat.review,geometry:true,thermal:true};
   core.upgradeProjectVersion(entwurf);if(!Number.isFinite(core.calc(entwurf,'design').rooms.find(x=>x.r.id===raumId)?.load))throw Error('Raumwärmebilanz ist nicht vollständig berechenbar.');
   raum.review={...freigabe,geometry:true,thermal:true};return;
  }
  case 'kein-heizkoerper':
   if(thermo||typeof wert!=='boolean')throw Error('Wärmedaten zuerst ausdrücklich freigeben.');
   if(wert&&modell.components.some(c=>c.room===raumId&&c.type==='radiator'))throw Error('Heizkörper sind vorhanden und müssen berücksichtigt werden.');
   raum.review={...freigabe,geometry:geometrie,...(!alt?{objects:objekte}:{}),thermal:false,noRadiator:wert};return;
  default:throw Error('Unbekannter Raumprüfungsbefehl.');
 }
}
