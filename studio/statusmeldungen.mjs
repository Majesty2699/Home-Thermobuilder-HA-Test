/** Gemeinsame, rein lesende Statusdarstellung für HA-Objekte.
 * Keine Präfix-/Herstellerheuristiken und keine erfundenen Warnungen.
 */
export const meldungsStile=Object.freeze({
 import:Object.freeze({farbe:'#ffd16a',blinken:false,text:'Import prüfen'}),
 warning:Object.freeze({farbe:'#ffd16a',blinken:true,text:'Gerätewarnung'}),
 unbound:Object.freeze({farbe:'#ff5368',blinken:false,text:'Sensor zuordnen'}),
 offline:Object.freeze({farbe:'#ff5368',blinken:true,text:'Gerät offline / Zustand unbekannt'})
});
const diagnoseTexte=Object.freeze({battery:'Batterie schwach',problem:'Geräteproblem gemeldet',tamper:'Manipulationsmeldung',connectivity:'Gerät meldet Verbindung unterbrochen'});
const entitaetOk=wert=>typeof wert==='string'&&/^[a-z_]+\.[a-z0-9_]+$/.test(wert)&&wert.length<=250&&!wert.startsWith('sensor.thermobuilder_');
/** Registry metadata is required for a real device relationship. Build this
 * read-only projection once per registry and assignment revision. The device
 * class is taken from each current state, not inferred from registry names. */
function diagnoseKontext(registry,zugeordnet){
 const alle=Array.isArray(registry)?registry:[],erlaubt=zugeordnet instanceof Set?zugeordnet:null;
 const geraeteIds=erlaubt?new Set():null,zuordnungen=new Map(),diagnoseEntitaeten=[],eintraege=[];
 for(const row of alle){
  const entitaet=row?.entity_id,geraet=row?.device_id;
  if(geraeteIds&&erlaubt.has(entitaet)&&geraet)geraeteIds.add(geraet);
  if(entitaetOk(entitaet)&&typeof geraet==='string'&&geraet&&!row.disabled_by)eintraege.push({entitaet,geraet});
 }
 for(const {entitaet,geraet} of eintraege){
  if(geraeteIds&&!geraeteIds.has(geraet))continue;
  if(!erlaubt||erlaubt.has(entitaet))zuordnungen.set(entitaet,geraet);
  if(entitaet.startsWith('binary_sensor.'))diagnoseEntitaeten.push({entitaet,geraet});
 }
 return {zuordnungen,diagnoseEntitaeten};
}
function leseGeraeteDiagnosen({zuordnungen,diagnoseEntitaeten},states){
 const gruppen=new Map();
 for(const {entitaet,geraet} of diagnoseEntitaeten){
  const state=Object.hasOwn(states??{},entitaet)?states[entitaet]:null;
  if(!state||!['on','off'].includes(state.state))continue;
  const klasse=state.attributes?.device_class;if(!Object.hasOwn(diagnoseTexte,klasse))continue;
  // A connectivity diagnostic OFF is actual loss, other diagnostics ON are warnings.
  const aktiv=klasse==='connectivity'?state.state==='off':state.state==='on';if(!aktiv)continue;
  const art=klasse==='connectivity'?'offline':'warning',meldung={art,text:diagnoseTexte[klasse],entitaet};const gruppe=gruppen.get(geraet)??[];if(!gruppe.some(m=>m.entitaet===meldung.entitaet)){gruppe.push(meldung);gruppen.set(geraet,gruppe);}
 }
 return Object.fromEntries([...zuordnungen].flatMap(([entitaet,gruppe])=>gruppen.has(gruppe)?[[entitaet,gruppen.get(gruppe).map(meldung=>({...meldung}))]]:[]));
}
// Editable direct callers retain a fresh projection; stable revision owners
// explicitly create their own reader and replace registry/assignment objects
// on change. No HA values are retained between reads.
export function geraeteDiagnosen(registry,states,zugeordnet=null){
 return leseGeraeteDiagnosen(diagnoseKontext(registry,zugeordnet),states);
}
export function erstelleGeraeteDiagnoseLeser(){
 let cache=null;
 return (registry,states,zugeordnet=null)=>{
  if(!cache||cache.registry!==registry||cache.zugeordnet!==zugeordnet)cache={registry,zugeordnet,kontext:diagnoseKontext(registry,zugeordnet)};
  return leseGeraeteDiagnosen(cache.kontext,states);
 };
}
export function klassifiziereMeldung({gebunden=false,erwartet=true,profilBereit=true,live=false,lesung=null,diagnosen=[],importPruefung=null}={}){
 const gruende=[];if(importPruefung)gruende.push({art:'import',text:String(importPruefung)});
 if(profilBereit){
  if(!gebunden&&erwartet)gruende.push({art:'unbound',text:meldungsStile.unbound.text});
  if(gebunden&&live){
   if(lesung?.status==='invalid'&&lesung.pruefgrund==='daten')gruende.push({art:'warning',text:lesung.reason??'Messwert oder Einheit prüfen'});
   else if(lesung?.status==='invalid'||lesung?.status==='offline'||lesung?.status==='unavailable')gruende.push({art:'offline',text:lesung.reason??meldungsStile.offline.text});
   for(const diagnose of Array.isArray(diagnosen)?diagnosen:[]){if(['offline','warning'].includes(diagnose?.art)&&typeof diagnose.text==='string'&&diagnose.text)gruende.push({art:diagnose.art,text:diagnose.text});}
  }
 }
 const prioritaet=['offline','unbound','warning','import'],art=prioritaet.find(stil=>gruende.some(meldung=>meldung.art===stil));if(!art)return null;
 const stil=meldungsStile[art];return {art,...stil,gruende:gruende.filter((wert,index)=>gruende.findIndex(m=>m.art===wert.art&&m.text===wert.text)===index),titel:gruende.map(meldung=>meldung.text).filter((text,index,array)=>array.indexOf(text)===index).join(' · ')};
}
