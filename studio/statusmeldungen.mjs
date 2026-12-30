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
/** Registry metadata is required for a real device relationship. Values are
 * taken exclusively from the current HA binary diagnostic state. */
export function geraeteDiagnosen(registry,states,zugeordnet=null){
 const alle=Array.isArray(registry)?registry:[],erlaubt=zugeordnet instanceof Set?zugeordnet:null,geraeteIds=erlaubt?new Set(alle.filter(row=>erlaubt.has(row?.entity_id)&&row.device_id).map(row=>row.device_id)):null,entitaeten=geraeteIds?alle.filter(row=>geraeteIds.has(row?.device_id)):alle,gruppen=new Map(),geraete=new Map();
 for(const row of entitaeten){if(!entitaetOk(row?.entity_id)||typeof row.device_id!=='string'||!row.device_id||row.disabled_by)continue;const state=Object.hasOwn(states??{},row.entity_id)?states[row.entity_id]:null;geraete.set(row.entity_id,row.device_id);
  if(!row.entity_id.startsWith('binary_sensor.')||!state||!['on','off'].includes(state.state))continue;
  const klasse=state.attributes?.device_class;if(!Object.hasOwn(diagnoseTexte,klasse))continue;
  // A connectivity diagnostic OFF is actual loss, other diagnostics ON are warnings.
  const aktiv=klasse==='connectivity'?state.state==='off':state.state==='on';if(!aktiv)continue;
  const art=klasse==='connectivity'?'offline':'warning',meldung={art,text:diagnoseTexte[klasse],entitaet:row.entity_id};const gruppe=gruppen.get(row.device_id)??[];if(!gruppe.some(m=>m.entitaet===meldung.entitaet)){gruppe.push(meldung);gruppen.set(row.device_id,gruppe);}
 }
 return Object.fromEntries([...geraete].flatMap(([entitaet,gruppe])=>(!erlaubt||erlaubt.has(entitaet))&&gruppen.has(gruppe)?[[entitaet,gruppen.get(gruppe).map(meldung=>({...meldung}))]]:[]));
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
