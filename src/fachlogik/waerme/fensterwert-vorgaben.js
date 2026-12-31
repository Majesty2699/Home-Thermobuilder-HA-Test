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
   const status=core.fensterThermoStatus(kandidat);if(status.quelle==='pauschal')pauschal.push(c.id);else if(!status.freigabefaehig)offen.push(c.id);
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
 return Object.freeze({validiere,vorschau,anwenden});
})();
