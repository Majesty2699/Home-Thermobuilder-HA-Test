/* Explicit, atomic thermal defaults. No geometry change or invented glazing dimensions. */
const FensterwertVorgaben=(()=>{
 const fenster=c=>['window','balcony'].includes(c.type);
 const kopie=x=>JSON.parse(JSON.stringify(x));
 function validiere(werte){
  if(!werte||Object.keys(werte).sort().join(',')!=='uf,ug'||!['uf','ug'].every(k=>Number.isFinite(werte[k])&&werte[k]>0&&werte[k]<=20))throw Error('Uf und Ug müssen größer als 0 und höchstens 20 W/(m²K) sein.');
  return {uf:werte.uf,ug:werte.ug};
 }
 function uebernehmeFenster(bauteil,werte,glasEinzelwerte=false){
  if(!fenster(bauteil))throw Error('Nur Fenster und verglaste Balkontüren.');
  Object.assign(bauteil,validiere(werte));
  if(glasEinzelwerte)for(const feld of bauteil.panes??[])if(feld.kind!=='panel')delete feld.ug;
  return bauteil;
 }
 function vorschau(modell,werte,core,{bestehende=false,glasEinzelwerte=false,bauteilId=null}={}){
  if(core.fensterWertMethode(modell)==='pauschal')throw Error('Uf und Ug sind bei pauschalem Uw inaktiv.');
  const vorgabe=validiere(werte),treffer=[],gesperrt=[],pauschal=[],offen=[],abweichendeGlasfelder=[];
  if(bestehende||bauteilId!==null)for(const c of modell.components){
   if(!fenster(c)||bauteilId!==null&&c.id!==bauteilId)continue;
   const raum=modell.rooms.find(r=>r.id===c.room);
   if(!raum||raum.review?.thermal===true){gesperrt.push(c.id);continue;}
   const kandidat=uebernehmeFenster(kopie(c),vorgabe,glasEinzelwerte);
   if(JSON.stringify(kandidat)===JSON.stringify(c))continue;
   // Shared openings also contribute to the opposite room's heat balance.
   const wand=core.geometry(raum).walls.find(w=>w.id===c.wall);
   if(wand&&core.wallContacts(modell,raum,wand).some(kontakt=>kontakt.r.review?.thermal===true&&Math.min(wand.lo+c.offset+c.width,kontakt.hi??wand.hi)-Math.max(wand.lo+c.offset,kontakt.lo??wand.lo)>.0005)){gesperrt.push(c.id);continue;}
   treffer.push(c.id);
   const status=core.fensterThermoStatus(kandidat,core.fensterWertMethode(modell));if(status.quelle==='pauschal')pauschal.push(c.id);else if(!status.freigabefaehig)offen.push(c.id);
   if(!glasEinzelwerte)for(const feld of c.panes??[])if(feld.kind!=='panel'&&Object.hasOwn(feld,'ug'))abweichendeGlasfelder.push(c.id);
  }
  return {vorgabe,treffer,gesperrt,pauschal,offen,abweichendeGlasfelder};
 }
 function anwenden(modell,werte,core,optionen={}){
  const plan=vorschau(modell,werte,core,optionen),neu=kopie(modell),ids=new Set(plan.treffer);
  if(optionen.bauteilId==null)neu.windowThermalDefaults=plan.vorgabe;
  for(const c of neu.components)if(ids.has(c.id))uebernehmeFenster(c,plan.vorgabe,optionen.glasEinzelwerte===true);
  core.assertGeometryLock(neu,modell);core.assertRoomReviewLocks(neu,modell);
  Object.assign(modell,neu);return plan;
 }
 function methodenKandidat(modell,modus,core){
  if(!['pauschal','detail'].includes(modus))throw Error('Bitte eine Fenster-Wertmethode wählen.');
  const kandidat=kopie(modell);kandidat.windowThermalMode=modus;core.upgradeProjectVersion(kandidat);core.validiereFensterWertMethode(kandidat);return kandidat;
 }
 function methodenVorschau(modell,modus,core){
  const kandidat=methodenKandidat(modell,modus,core),betroffen=[],gesperrt=[],offen=[];
  if(core.fensterWertMethode(modell)===modus)return {modus,betroffen,gesperrt,offen,unveraendert:true};
  const altKontext=core.berechnungsKontext(modell),neuKontext=core.berechnungsKontext(kandidat);
  for(let i=0;i<modell.rooms.length;i++){
   const raum=modell.rooms[i],scope=core.usesObjectReview(raum)?'thermal':'thermalLegacy';
   if(JSON.stringify(core.roomReviewShape(modell,raum,scope,altKontext))!==JSON.stringify(core.roomReviewShape(kandidat,kandidat.rooms[i],scope,neuKontext))){
    const eintrag={id:raum.id,name:raum.name};betroffen.push(eintrag);if(raum.review?.thermal===true)gesperrt.push(eintrag);
   }
  }
  for(const c of modell.components)if(fenster(c)&&!core.fensterThermoStatus(c,modus).freigabefaehig)offen.push(c.id);
  return {modus,betroffen,gesperrt,offen,unveraendert:false};
 }
 function methodeAnwenden(modell,modus,core){
  const plan=methodenVorschau(modell,modus,core);
  if(plan.unveraendert)return plan;
  if(plan.gesperrt.length)throw Error('Thermofreigabe zuerst lösen: '+plan.gesperrt.map(r=>r.name).join(', ')+'.');
  const kandidat=methodenKandidat(modell,modus,core);
  core.assertGeometryLock(kandidat,modell);core.assertRoomReviewLocks(kandidat,modell);
  Object.assign(modell,kandidat);return plan;
 }
 return Object.freeze({validiere,vorschau,anwenden,methodenVorschau,methodeAnwenden});
})();
