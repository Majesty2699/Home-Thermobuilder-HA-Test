/* Freie numerische Messrollen: private Zuordnungen, ohne Kontakt- oder Energiesummen. */
import {messzahl} from './messwerte.mjs?v=1.1.64';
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

// Metadata-based display suggestions; no device names or guessed units decide standard roles.
const klassenNamen=Object.freeze({pressure:'Druck',atmospheric_pressure:'Luftdruck',temperature:'Temperatur',humidity:'Luftfeuchte',absolute_humidity:'Absolute Luftfeuchte',carbon_dioxide:'CO₂',carbon_monoxide:'CO',aqi:'Luftqualität',pm1:'PM1',pm25:'PM2,5',pm4:'PM4',pm10:'PM10',volatile_organic_compounds:'Flüchtige organische Verbindungen',volatile_organic_compounds_parts:'VOC',illuminance:'Beleuchtungsstärke',irradiance:'Sonnenstrahlung',voltage:'Spannung',current:'Strom',power:'Leistung',apparent_power:'Scheinleistung',reactive_power:'Blindleistung',power_factor:'Leistungsfaktor',energy:'Energie',energy_storage:'Gespeicherte Energie',battery:'Batterieladestand',volume_flow_rate:'Volumenstrom',volume:'Volumen',water:'Wasser',gas:'Gas',speed:'Geschwindigkeit',wind_speed:'Windgeschwindigkeit',moisture:'Materialfeuchte',frequency:'Frequenz',distance:'Abstand',duration:'Dauer',ph:'pH-Wert'});
export function freieMessrollenVorschlag(entitaet){
 if(!gueltigeEntitaet(entitaet?.id))return null;
 const domain=entitaet.id.split('.')[0],klasse=entitaet.deviceClass??'',einheit=typeof entitaet.unit==='string'&&entitaet.unit.length<=24?entitaet.unit.trim():'';
 if(['enum','timestamp','date'].includes(klasse))return null;
 const numerisch=domain==='number'||entitaet.numericState===true||Object.hasOwn(klassenNamen,klasse)||!!einheit||['measurement','measurement_angle','total','total_increasing'].includes(entitaet.stateClass);
 if(!numerisch&&domain!=='climate')return null;
 const label=Object.hasOwn(klassenNamen,klasse)?klassenNamen[klasse]:typeof entitaet.name==='string'&&entitaet.name.trim()?entitaet.name:'Freier Messwert';
 return {label:label.slice(0,80),unit:domain==='climate'?'':einheit,attribute:''};
}
export function freieMessrollenImRaum(modell,bindungen,raumId){
 const bauteile=new Map((modell?.components??[]).filter(bauteil=>bauteil.room===raumId).map(bauteil=>[bauteil.id,bauteil.name||({radiator:'Heizkörper',window:'Fenster',door:'Tür',balcony:'Balkontür',ventilation:'Lüftung'}[bauteil.type]??bauteil.type)]));
 const raum=modell?.rooms?.find(eintrag=>eintrag.id===raumId);
 return (bindungen?.customMeasurements??[]).filter(rolle=>rolle.scope==='room'&&rolle.object===raumId||rolle.scope==='component'&&bauteile.has(rolle.object)).map(rolle=>({...rolle,objectName:rolle.scope==='room'?(raum?.name??raumId):bauteile.get(rolle.object)}));
}
/** Only the explicitly selected free role changes; stale edits fail atomically. */
export function freieMessrolleAendern(modell,bindungen,raumId,rolle,vorher=null){
 const aktuelle=validiereFreieMessrollen(bindungen?.customMeasurements,modell,{veralteteEntfernen:true}),imRaum=freieMessrollenImRaum(modell,{customMeasurements:aktuelle},raumId);
 if(vorher){const alt=aktuelle.find(eintrag=>eintrag.id===vorher.id);if(!alt||!imRaum.some(eintrag=>eintrag.id===alt.id)||JSON.stringify(alt)!==JSON.stringify(vorher))throw Error('Messrolle wurde inzwischen geändert. Bitte neu öffnen.');}
 if(rolle&&(rolle.scope==='room'&&rolle.object!==raumId||rolle.scope==='component'&&!modell.components?.some(bauteil=>bauteil.id===rolle.object&&bauteil.room===raumId)||!['room','component'].includes(rolle.scope)||vorher&&vorher.id!==rolle.id))throw Error('Messrolle muss zum ausgewählten Raum gehören.');
 const naechste=aktuelle.filter(eintrag=>eintrag.id!==vorher?.id);
 if(rolle){if(!vorher&&naechste.some(eintrag=>eintrag.id===rolle.id))throw Error('Messrollen-ID bereits vergeben.');naechste.push(rolle);}
 return {...bindungen,customMeasurements:validiereFreieMessrollen(naechste,modell)};
}
