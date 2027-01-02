import {KontaktMessquelle} from './kontakt-messquelle.mjs?v=1.2.8';
import {messwertRolle,messquelleValidieren} from './messwerte.mjs?v=1.2.8';
import {radiatorBindingFields} from '../heizung/heizkoerper-daten.mjs?v=1.2.8';
/* Kanonische, lesende Objekt-/Sensorrollen. Keine GUI, Empfehlungen oder Schreibbefehle. */
const own=(o,k)=>Object.hasOwn(o??{},k)?o[k]:undefined;
export function slotKey(slot){return [slot.scope,slot.object,slot.field].join('|');}
/** A fresh membership index belongs to a single read-only projection.
 * Profile edits never mutate or reuse the index of a preceding projection. */
function sensorVorgabenIndex(profil){
 const optional=profil?.expectationMode==='optional';
 return {optional,schluessel:new Set((optional?profil?.expectedSensors:profil?.notIntended)??[])};
}
export function sensorNichtVorgesehen(profil,schluessel,zugeordnet=false,index=null){
 if(zugeordnet)return false;const vorgaben=index??sensorVorgabenIndex(profil),enthalten=vorgaben.schluessel.has(schluessel);
 return vorgaben.optional?!enthalten:enthalten;
}
/** Single read-only room index for all canonical role projections. */
export function raumObjektIndex(modell,profil){
 const index=new Map((modell?.rooms??[]).map(raum=>[raum.id,{raum,bauteile:[],marker:[]}]));
 for(const c of modell?.components??[])index.get(c.room)?.bauteile.push(c);
 for(const marker of profil?.markers??[])index.get(marker.room)?.marker.push(marker);
 return index;
}
export function roomSlots(model,bindings,rid,index=null,vorgaben=null){
 const eintrag=index?.get(rid),r=index?eintrag?.raum:model?.rooms?.find(r=>r.id===rid);if(!r)return [];
 const out=[],add=(scope,object,field,kind,label,current,objectName)=>out.push({scope,object,field,kind,label,current:current??'',objectName});
 for(const [field,kind,label] of [['sensor','temperature','Raumtemperatur'],['thermostat','thermostat','Thermostat-Ist'],['targetSensor','target','Sollwert'],['humiditySensor','humidity','Luftfeuchte']])add('room',rid,field,kind,label,r[field],r.name);
 add('profile',rid,'co2','co2','CO₂',own(bindings?.co2,rid),r.name);
 const numbers=new Map();for(const c of eintrag?.bauteile??(model.components??[]).filter(c=>c.room===rid)){
  const nr=(numbers.get(c.type)??0)+1;numbers.set(c.type,nr);const name=c.name||({radiator:'Heizkörper',window:'Fenster',balcony:'Balkontür',door:'Tür',ventilation:'Lüftungsgerät'}[c.type]||c.type)+' '+nr;
  if(['window','balcony','door'].includes(c.type)){const leaves=(c.panes??[]).filter(p=>p.leaf);if(leaves.length){for(const [i,p] of leaves.entries())add('component',c.id,'leaf:'+p.leaf.id,p.leaf.role==='door'?'door':'window','Flügel '+(i+1)+' · Öffnungskontakt',p.leaf.contactSensor,name);}else add('component',c.id,'contactSensor',c.type==='door'?'door':'window','Öffnungskontakt',c.contactSensor,name);}
  if(c.type==='ventilation'){add('component',c.id,'ventStatus','run','Betriebszustand',c.ventStatus,name);add('component',c.id,'ventTempSensor','temperature','Lufttemperatur',c.ventTempSensor,name);}
  if(c.type==='radiator')for(const [field,v] of Object.entries(radiatorBindingFields))add('radiator',c.id,field,({climate:'climate',temperature:'temperature',supply:'temperature',return:'temperature',valvePosition:'valve',flowRate:'flow'})[field],v.label,own(own(bindings?.radiators,c.id),field),name);
 }
 for(const d of eintrag?.marker??(bindings?.markers??[]).filter(d=>d.room===rid))if(d.kind!=='consumer')add('marker',d.id,'entity','marker:'+d.kind,'HA-Entität',d.entity,d.label||d.kind);
 const sensorVorgaben=vorgaben??sensorVorgabenIndex(bindings);
 return out.map(slot=>({...slot,notIntended:sensorNichtVorgesehen(bindings,slotKey(slot),!!slot.current,sensorVorgaben)}));
}
export function raumZuordnungsAufnahme(model,bindings){
 const index=raumObjektIndex(model,bindings),vorgaben=sensorVorgabenIndex(bindings);return new Map([...index.keys()].flatMap(id=>roomSlots(model,bindings,id,index,vorgaben)).map(slot=>[slotKey(slot),slot]));
}
export function gueltigeMessquellen(model,bindings,slots=raumZuordnungsAufnahme(model,bindings)){
 const output={};
 for(const [key,quelle] of Object.entries(bindings?.measurementSources??{})){const slot=slots.get(key),geprueft=slot&&messquelleValidieren(quelle,slot.current,messwertRolle(slot));if(geprueft)output[key]=geprueft;}
 return output;
}
export const istKontaktRolle=slot=>['window','door','marker:window','marker:door'].includes(slot?.kind);
export function gueltigeKontaktPolaritaeten(modell,bindungen,slots=raumZuordnungsAufnahme(modell,bindungen)){
 const ausgabe={};
 for(const [key,eintrag] of Object.entries(bindungen?.contactPolarities??{})){const slot=slots.get(key);if(!istKontaktRolle(slot)||!KontaktMessquelle.polaritaetGueltig(eintrag,slot.current))continue;ausgabe[key]={entitaet:slot.current,invertiert:true};}
 return ausgabe;
}
const leereRollenzaehler=()=>({assigned:0,notIntended:0,missing:0,total:0});
function zaehleRolle(zaehler,rolle){
 zaehler.total++;if(rolle.current)zaehler.assigned++;if(rolle.notIntended)zaehler.notIntended++;if(!rolle.current&&!rolle.notIntended)zaehler.missing++;
}
export function rollenZaehlen(rollen){const zaehler=leereRollenzaehler();for(const rolle of rollen)zaehleRolle(zaehler,rolle);return zaehler;}
/** An exact read-only room inventory for both detail and global assignment views. */
export function raumObjektUebersicht(modell,profil,raumId,typBezeichnung=typ=>typ){
 const index=raumObjektIndex(modell,profil),eintrag=index.get(raumId),all=roomSlots(modell,profil,raumId,index),namen=new Map(all.map(rolle=>[rolle.object,rolle.objectName]));
 for(const bauteil of eintrag?.bauteile??[])if(!namen.has(bauteil.id))namen.set(bauteil.id,bauteil.name||typBezeichnung(bauteil.type)||bauteil.type);
 for(const marker of eintrag?.marker??[])if(!namen.has(marker.id))namen.set(marker.id,marker.label||marker.kind);
 const rollenNachObjekt=new Map(),countsNachObjekt=new Map(),summary=leereRollenzaehler();
 for(const id of namen.keys()){rollenNachObjekt.set(id,[]);countsNachObjekt.set(id,leereRollenzaehler());}
 for(const rolle of all){rollenNachObjekt.get(rolle.object).push(rolle);zaehleRolle(countsNachObjekt.get(rolle.object),rolle);zaehleRolle(summary,rolle);}
 return {all,objects:[...namen],rollenNachObjekt,countsNachObjekt,summary};
}

/** Entity reference validity shared by role choices and configuration capabilities. */
export const istHaEntitaet=id=>typeof id==='string'&&id.length<=250&&/^[a-z_]+\.[a-z0-9_]+$/.test(id)&&!id.startsWith('sensor.thermobuilder_');
// Device monitoring and position profiles use the same domain contract.
const haGeraeteDomaenen=Object.freeze({light:'light',cover:'cover',climate:'climate',fan:'fan',switch:'switch',window:'binary_sensor',door:'binary_sensor',contact:'binary_sensor',sensor:'sensor',binary_sensor:'binary_sensor',schedule:'schedule',automation:'automation'});
export const haGeraeteDomaene=art=>Object.hasOwn(haGeraeteDomaenen,art)?haGeraeteDomaenen[art]:null;
const basisAnsichten=()=>new Set(['none','heat']);
const demoAnsichten=()=>new Set(['none','heat','temperature','target','thermostat','humidity','co2','activity','energy','lighting','openings','ventilation','sensors','objects','outside','weather','sun','housePower','solarPower','gridPower']);
/** One configuration capability projection, shared by dashboard, Studio scene and mini-info.
 * Sensor read success is never used to decide whether a configured capability exists. */
export function messansichtUebersicht(modell,bindungen={}, {demo=false}={}){
 const index=raumObjektIndex(modell,bindungen),raeume=new Map([...index.keys()].map(id=>[id,basisAnsichten()])),gesamt=basisAnsichten(),nichtVorgesehen=[],mapped=istHaEntitaet,vorgaben=sensorVorgabenIndex(bindungen),erwartet=vorgaben.optional?vorgaben.schluessel:new Set(bindungen.expectedSensors??[]);
 for(const [id,{raum:r,bauteile,marker}] of index){const a=raeume.get(id),slots=roomSlots(modell,bindungen,id,index,vorgaben);
  for(const slot of slots)if(slot.notIntended)nichtVorgesehen.push(slotKey(slot));
  if(mapped(r.sensor))a.add('temperature');if(mapped(r.thermostat))a.add('thermostat');if(mapped(r.targetSensor)||String(r.thermostat??'').startsWith('climate.'))a.add('target');if(mapped(r.humiditySensor))a.add('humidity');if(mapped(bindungen.co2?.[id]))a.add('co2');if(String(r.thermostat??'').startsWith('climate.'))a.add('activity');
  if(slots.some(slot=>mapped(slot.current)||(!slot.notIntended&&erwartet.has(slotKey(slot)))))a.add('sensors');
  for(const c of bauteile){if(['window','balcony','door'].includes(c.type)&&(mapped(c.contactSensor)||(c.panes??[]).some(p=>mapped(p.leaf?.contactSensor))))a.add('openings');if(c.type==='ventilation'&&mapped(c.ventStatus))a.add('ventilation');if(c.type==='radiator'){const b=bindungen.radiators?.[c.id]??{};if(mapped(b.climate))a.add('activity');if(mapped(b.supply)&&mapped(b.return)&&(mapped(b.flowRate)||mapped(r.sensor)&&c.radiatorNominalConfirmed!==false&&c.qn>0&&c.n>=.1&&c.n<=5))a.add('heatingEnergy');}}
  if(marker.length)a.add('objects');
 }
 for(const d of [...(bindungen.devices??[]),...(bindungen.markers??[])]){const a=raeume.get(d.room);if(!a||!mapped(d.entity))continue;if(d.kind==='light')a.add('lighting');if(['window','door','contact','cover'].includes(d.kind))a.add('openings');if(d.kind==='fan')a.add('ventilation');if(['light','cover','fan','switch','climate','window','door','contact'].includes(d.kind))a.add('activity');a.add('sensors');}
 for(const d of bindungen.consumers??[])if(mapped(d.power)||mapped(d.counter))raeume.get(d.room)?.add('energy');
 for(const a of raeume.values()){if(['lighting','openings','ventilation'].some(k=>a.has(k)))a.add('activity');for(const art of a)gesamt.add(art);}
 if(mapped(modell?.outsideSensor))gesamt.add('outside');if(mapped(bindungen.weather))gesamt.add('weather');if(mapped(bindungen.sun))gesamt.add('sun');for(const [field,key] of [['house','housePower'],['solar','solarPower'],['grid','gridPower']])if(mapped(bindungen.energy?.[field+'Power'])||mapped(bindungen.energy?.[field+'W'])||mapped(bindungen.energy?.[field]))gesamt.add(key);if(Object.values(bindungen.energy??{}).some(mapped)||Object.values(bindungen.energyCounters??{}).some(mapped))gesamt.add('energy');
 const fuerRaum=id=>demo?demoAnsichten():id?raeume.get(id)??basisAnsichten():gesamt;
 return {fuerRaum,nichtVorgesehen:[...new Set(nichtVorgesehen)].sort(),proRaum:Object.fromEntries([...raeume.keys()].map(id=>[id,[...fuerRaum(id)]]))};
}
export function verfuegbareMessansichten(modell,bindungen={},raumId=null,optionen={}){return messansichtUebersicht(modell,bindungen,optionen).fuerRaum(raumId);}
