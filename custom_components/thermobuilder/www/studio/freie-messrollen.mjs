/* Freie numerische Messrollen: private Zuordnungen, ohne Kontakt- oder Energiesummen. */
import {messzahl} from './messwerte.mjs?v=1.1.57';
const gesperrteNamen=new Set(['__proto__','constructor','prototype']);
const gueltigerName=(wert,max=80)=>typeof wert==='string'&&wert.length<=max&&/^[A-Za-z0-9_-]+$/.test(wert)&&!gesperrteNamen.has(wert);
const gueltigeEntitaet=wert=>typeof wert==='string'&&wert.length<=250&&/^(sensor|number|climate)\.[a-z0-9_]+$/.test(wert)&&!wert.startsWith('sensor.thermobuilder_');
export const freieMessrollenGrenze=80;
export function validiereFreieMessrollen(roh,modell,{veralteteEntfernen=false}={}){
 if(roh===undefined)return [];
 if(!Array.isArray(roh)||roh.length>freieMessrollenGrenze)throw new RangeError('Ungültige oder zu viele freie Messrollen');
 const raeume=new Set((modell?.rooms??[]).map(raum=>raum.id)),bauteile=new Set((modell?.components??[]).map(bauteil=>bauteil.id));
 const ids=new Set(),namen=new Set(),ergebnis=[];
 for(const rolle of roh){
  if(!rolle||typeof rolle!=='object'||Array.isArray(rolle)||Object.keys(rolle).some(schluessel=>!['id','scope','object','label','entity','attribute','unit'].includes(schluessel)))throw new RangeError('Ungültige freie Messrolle');
  const {id,scope,object,label,entity='',attribute='',unit=''}=rolle;
  if(!gueltigerName(id)||ids.has(id)||!['building','room','component'].includes(scope)||typeof label!=='string'||!label.trim()||label.length>80||typeof unit!=='string'||unit.length>24||typeof attribute!=='string'||(attribute&&(!/^[a-zA-Z0-9_]{1,64}$/.test(attribute)||gesperrteNamen.has(attribute)))||(entity!==''&&!gueltigeEntitaet(entity))||(entity.startsWith('climate.')&&!attribute))throw new RangeError('Ungültige freie Messrolle');
  if(scope==='building'?object!=='':!gueltigerName(object,120))throw new RangeError('Ungültiges Messrollenobjekt');
  if((scope==='room'&&!raeume.has(object))||(scope==='component'&&!bauteile.has(object))){if(veralteteEntfernen)continue;throw new RangeError('Messrollenobjekt fehlt im Grundriss');}
  const namensschluessel=JSON.stringify([scope,object,label.trim().toLowerCase()]);
  if(namen.has(namensschluessel))throw new RangeError('Doppelter Messrollenname an diesem Objekt');
  ids.add(id);namen.add(namensschluessel);ergebnis.push({id,scope,object,label:label.trim(),entity,attribute,unit:unit.trim()});
 }
 return ergebnis;
}
export function freieMessrollenLesen(rollen,modell,leseEntitaet){
 const bauteile=new Map((modell?.components??[]).map(bauteil=>[bauteil.id,bauteil.room]));
 return rollen.map(rolle=>{
  const {id,scope,object,label,entity,attribute,unit}=rolle,raum=scope==='room'?object:scope==='component'?bauteile.get(object)??null:null;
  const quelle=entity?leseEntitaet(entity):null,attributeDaten=quelle?.attributes??{};
  const einheitHA=typeof attributeDaten.unit_of_measurement==='string'?attributeDaten.unit_of_measurement.slice(0,24):'';
  const einheit=attribute?unit:einheitHA||unit;
  const verfuegbar=typeof quelle?.state==='string'&&!['','unknown','unavailable','offline'].includes(quelle.state);
  const wert=verfuegbar&&(!attribute?!unit||!einheitHA||unit===einheitHA:true)?messzahl(attribute?(Object.hasOwn(attributeDaten,attribute)?attributeDaten[attribute]:null):quelle.state):null;
  return {id,scope,object,room:raum,label,entity,value:wert,unit:einheit,status:!entity?'unbound':wert===null?'invalid':'valid'};
 });
}
