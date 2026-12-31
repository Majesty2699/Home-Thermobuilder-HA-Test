/* Explicit, validated room-review commands. All callers still use the common
 * change/Undo/persistence boundary; no DOM, no HA writes, no automatic approval. */
function raumpruefBefehl(core,modell,raumId,befehl,wert){
 const raum=modell.rooms.find(r=>r.id===raumId);
 if(!raum||core.isSpecial(raum))throw Error('Kein beheizter Raum für die Raumprüfung ausgewählt.');
 const freigabe=raum.review??{},geometrie=freigabe.geometry===true,objekte=freigabe.objects===true,thermo=freigabe.thermal===true,alt=!!raum.review&&!core.usesObjectReview(raum);
 const pruef=()=>{if(alt)throw Error('Zuerst die dreistufige Raumprüfung aktivieren.');};
 const status=(feld,erwartet)=>{if((freigabe[feld]===true)!==erwartet)throw Error('Raumfreigabe hat sich geändert. Bitte erneut prüfen.');};
 switch(befehl){
  case 'positionen-bestaetigen':
   return core.bestaetigeRaumObjekte(modell,raum);
  case 'pruefung-aktualisieren':
   if(!alt)throw Error('Dreistufige Raumprüfung bereits aktiv.');
   raum.review={...freigabe,objects:false,thermal:false};return;
  case 'geometrie-loesen':
   status('geometry',true);raum.review={...freigabe,geometry:false,...(alt?{thermal:false}:{})};return;
  case 'geometrie-sperren':
   pruef();status('geometry',false);
   if(core.roomGeometryIssues(modell,raum,false).length)throw Error('Geometrie zuerst bestätigen und Prüfpunkte beheben.');
   raum.review={geometry:false,objects:false,thermal:false,...freigabe,geometry:true};return;
  case 'objekte-loesen':
   pruef();status('objects',true);raum.review={...freigabe,objects:false};return;
  case 'objekte-sperren':
   pruef();status('objects',false);
   if(!geometrie||core.roomObjectIssues(modell,raum).length)throw Error('Zuerst Geometrie sperren und Objektpositionen bestätigen.');
   raum.review={...freigabe,objects:true};return;
  case 'thermo-loesen':
   status('thermal',true);raum.review={...freigabe,thermal:false};return;
  case 'thermo-sperren': {
   pruef();status('thermal',false);
   if(!geometrie||!objekte||core.roomHeatReleaseIssues(modell,raum).length)throw Error('Zuerst Geometrie, Objekte und Wärmedaten vervollständigen.');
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
