import {messwertRolle,messquelleValidieren} from './messwerte.mjs?v=1.1.67';
import {radiatorBindingFields} from '../heizung/heizkoerper-daten.mjs?v=1.1.67';
/* Kanonische, lesende Objekt-/Sensorrollen. Keine GUI, Empfehlungen oder Schreibbefehle. */
const own=(o,k)=>Object.hasOwn(o??{},k)?o[k]:undefined;
export function slotKey(slot){return [slot.scope,slot.object,slot.field].join('|');}
export function sensorNichtVorgesehen(profil,schluessel,zugeordnet=false){return !zugeordnet&&(profil?.expectationMode==='optional'?!(profil.expectedSensors??[]).includes(schluessel):(profil?.notIntended??[]).includes(schluessel));}
export function roomSlots(model,bindings,rid){
 const r=model?.rooms?.find(r=>r.id===rid);if(!r)return [];
 const out=[],add=(scope,object,field,kind,label,current,objectName)=>out.push({scope,object,field,kind,label,current:current??'',objectName});
 for(const [field,kind,label] of [['sensor','temperature','Raumtemperatur'],['thermostat','thermostat','Thermostat-Ist'],['targetSensor','target','Sollwert'],['humiditySensor','humidity','Luftfeuchte']])add('room',rid,field,kind,label,r[field],r.name);
 add('profile',rid,'co2','co2','CO₂',own(bindings?.co2,rid),r.name);
 const numbers=new Map();for(const c of (model.components??[]).filter(c=>c.room===rid)){
  const nr=(numbers.get(c.type)??0)+1;numbers.set(c.type,nr);const name=c.name||({radiator:'Heizkörper',window:'Fenster',balcony:'Balkontür',door:'Tür',ventilation:'Lüftungsgerät'}[c.type]||c.type)+' '+nr;
  if(['window','balcony','door'].includes(c.type)){const leaves=(c.panes??[]).filter(p=>p.leaf);if(leaves.length){for(const [i,p] of leaves.entries())add('component',c.id,'leaf:'+p.leaf.id,p.leaf.role==='door'?'door':'window','Flügel '+(i+1)+' · Öffnungskontakt',p.leaf.contactSensor,name);}else add('component',c.id,'contactSensor',c.type==='door'?'door':'window','Öffnungskontakt',c.contactSensor,name);}
  if(c.type==='ventilation'){add('component',c.id,'ventStatus','run','Betriebszustand',c.ventStatus,name);add('component',c.id,'ventTempSensor','temperature','Lufttemperatur',c.ventTempSensor,name);}
  if(c.type==='radiator')for(const [field,v] of Object.entries(radiatorBindingFields))add('radiator',c.id,field,({climate:'climate',temperature:'temperature',supply:'temperature',return:'temperature',valvePosition:'valve',flowRate:'flow'})[field],v.label,own(own(bindings?.radiators,c.id),field),name);
 }
 for(const d of bindings?.markers??[])if(d.room===rid&&d.kind!=='consumer')add('marker',d.id,'entity','marker:'+d.kind,'HA-Entität',d.entity,d.label||d.kind);
 return out.map(slot=>({...slot,notIntended:sensorNichtVorgesehen(bindings,slotKey(slot),!!slot.current)}));
}
export function raumZuordnungsAufnahme(model,bindings){
 return new Map((model?.rooms??[]).flatMap(raum=>roomSlots(model,bindings,raum.id)).map(slot=>[slotKey(slot),slot]));
}
export function gueltigeMessquellen(model,bindings,slots=raumZuordnungsAufnahme(model,bindings)){
 const output={};
 for(const [key,quelle] of Object.entries(bindings?.measurementSources??{})){const slot=slots.get(key),geprueft=slot&&messquelleValidieren(quelle,slot.current,messwertRolle(slot));if(geprueft)output[key]=geprueft;}
 return output;
}
export const istKontaktRolle=slot=>['window','door','marker:window','marker:door'].includes(slot?.kind);
export function gueltigeKontaktPolaritaeten(modell,bindungen,slots=raumZuordnungsAufnahme(modell,bindungen)){
 const ausgabe={};
 for(const [key,eintrag] of Object.entries(bindungen?.contactPolarities??{})){const slot=slots.get(key);if(!istKontaktRolle(slot)||!slot?.current||!slot.current.startsWith('binary_sensor.')||!eintrag||Object.keys(eintrag).length!==2||eintrag.entitaet!==slot.current||eintrag.invertiert!==true)continue;ausgabe[key]={entitaet:slot.current,invertiert:true};}
 return ausgabe;
}
const leereRollenzaehler=()=>({assigned:0,notIntended:0,missing:0,total:0});
function zaehleRolle(zaehler,rolle){
 zaehler.total++;if(rolle.current)zaehler.assigned++;if(rolle.notIntended)zaehler.notIntended++;if(!rolle.current&&!rolle.notIntended)zaehler.missing++;
}
export function rollenZaehlen(rollen){const zaehler=leereRollenzaehler();for(const rolle of rollen)zaehleRolle(zaehler,rolle);return zaehler;}
/** An exact read-only room inventory for both detail and global assignment views. */
export function raumObjektUebersicht(modell,profil,raumId,typBezeichnung=typ=>typ){
 const all=roomSlots(modell,profil,raumId),namen=new Map(all.map(rolle=>[rolle.object,rolle.objectName]));
 for(const bauteil of modell?.components??[])if(bauteil.room===raumId&&!namen.has(bauteil.id))namen.set(bauteil.id,bauteil.name||typBezeichnung(bauteil.type)||bauteil.type);
 for(const marker of profil?.markers??[])if(marker.room===raumId&&!namen.has(marker.id))namen.set(marker.id,marker.label||marker.kind);
 const rollenNachObjekt=new Map(),countsNachObjekt=new Map(),summary=leereRollenzaehler();
 for(const id of namen.keys()){rollenNachObjekt.set(id,[]);countsNachObjekt.set(id,leereRollenzaehler());}
 for(const rolle of all){rollenNachObjekt.get(rolle.object).push(rolle);zaehleRolle(countsNachObjekt.get(rolle.object),rolle);zaehleRolle(summary,rolle);}
 return {all,objects:[...namen],rollenNachObjekt,countsNachObjekt,summary};
}
