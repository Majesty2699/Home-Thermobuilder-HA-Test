import {slotKey,sensorNichtVorgesehen,roomSlots,gueltigeMessquellen,istKontaktRolle,gueltigeKontaktPolaritaeten,rollenZaehlen,raumZuordnungsAufnahme,istHaEntitaet as validId,haGeraeteDomaene} from './model/shared/objekt-sensorrollen.mjs?v=1.2.9';
export {slotKey,sensorNichtVorgesehen,roomSlots,gueltigeMessquellen,istKontaktRolle,gueltigeKontaktPolaritaeten,verfuegbareMessansichten} from './model/shared/objekt-sensorrollen.mjs?v=1.2.9';
import {freieMessrollenImRaum,freieMessrollenVorschlag} from './freie-messrollen.mjs?v=1.2.9';
import {messwertEinheiten,messwertRolle,messquelleValidieren} from './messwerte.mjs?v=1.2.9';
/* Room-scoped HA recommendations. Registry metadata is read-only; never call device services. */
import {radiatorBindingFields,validateRadiatorBinding} from './model/heizung/heizkoerper-daten.mjs?v=1.2.9';
import {energyCounters,energieLeistungsSchluessel} from './model/shared/energie-zaehlerrollen.mjs?v=1.2.9';
const clean=x=>String(x??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^a-z0-9]/g,'');
const own=(o,k)=>Object.hasOwn(o??{},k)?o[k]:undefined;

const registryId=value=>typeof value==='string'&&value.length<=120&&/^[a-zA-Z0-9_-]+$/.test(value)&&!['__proto__','prototype','constructor'].includes(value);
const labelSet=value=>[...new Set((Array.isArray(value)?value:[]).filter(registryId))].sort();
export function enrichRegistry(catalog,areas,devices,entities,labels=[]){
 const areaMap=new Map((Array.isArray(areas)?areas:[]).filter(x=>x&&registryId(x.area_id)&&typeof x.name==='string').map(x=>[x.area_id,x.name]));
 const deviceMap=new Map((Array.isArray(devices)?devices:[]).filter(x=>x&&registryId(x.id)).map(x=>[x.id,x]));
 const entityMap=new Map((Array.isArray(entities)?entities:[]).filter(x=>x&&validId(x.entity_id)).map(x=>[x.entity_id,x]));
 const names=(Array.isArray(labels)?labels:[]).filter(x=>x&&registryId(x.label_id)&&typeof x.name==='string').map(x=>({id:x.label_id,name:x.name.slice(0,120)}));
 const metadata=[...deviceMap.values()].map(d=>({id:d.id,name:String(d.name_by_user||d.name||d.model||d.id).slice(0,120),areaId:areaMap.has(d.area_id)?d.area_id:null,labelIds:labelSet(d.labels)}));
 return {areas:[...areaMap].map(([id,name])=>({id,name:name.slice(0,120)})),labels:names,devices:metadata,entities:catalog.map(x=>{
  const r=entityMap.get(x.id),device=deviceMap.get(r?.device_id),areaId=r?.area_id??device?.area_id;
  return {...x,deviceId:device?.id??null,deviceName:device?String(device.name_by_user||device.name||device.model||x.name||x.id).slice(0,120):null,originalName:String(r?.original_name||'').slice(0,120),areaId:areaMap.has(areaId)?areaId:null,labelIds:labelSet([...labelSet(r?.labels),...labelSet(device?.labels)]),suggestible:!r?.disabled_by&&!r?.hidden_by&&!r?.entity_category};
 })};
}
export function normalizeRoomSources(model,bindings,roomId,source){
 if(!model.rooms.some(room=>room.id===roomId)||!source||typeof source.areaId!=='string'||(source.areaId&&!registryId(source.areaId))||!Array.isArray(source.labelIds)||source.labelIds.length>32||source.labelIds.some(id=>!registryId(id)))throw Error('Ungültiger HA-Bereich oder Label.');
 const next=structuredClone(bindings??{});next.roomSources??={};next.roomSources[roomId]={areaId:source.areaId,labelIds:labelSet(source.labelIds)};return next;
}
export function roomDeviceOverview(model,bindings,rid,source,catalog,devices=[]){
 const area=source?.areaId??'',labels=new Set(source?.labelIds??[]),slots=roomSlots(model,bindings,rid),freie=freieMessrollenImRaum(model,bindings,rid),used=usedEntityIds(model,bindings),groups=new Map();
 const matches=entry=>(!!area&&entry.areaId===area)||entry.labelIds?.some(id=>labels.has(id));
 for(const device of devices)if(matches(device))groups.set(device.id,{id:device.id,name:device.name,entities:[]});
 const seen=new Set();
 for(const entity of catalog??[]){
  if(!validId(entity.id)||seen.has(entity.id))continue;seen.add(entity.id);
  const assigned=slots.filter(slot=>slot.current===entity.id),freieZuordnungen=freie.filter(rolle=>rolle.entity===entity.id),freierVorschlag=freieMessrollenVorschlag(entity);
  if(!assigned.length&&!freieZuordnungen.length&&!matches(entity))continue;
  const id=entity.deviceId??entity.id;if(!groups.has(id))groups.set(id,{id,name:entity.deviceName||entity.name||entity.id,entities:[]});
  const candidates=entity.suggestible!==false?slots.filter(slot=>!slot.current&&vorschlagErlaubt(bindings,slot)&&compatible(slot,entity,{recommend:true})&&(!used.has(entity.id)||erneutVorschlagen(model,bindings,slot,entity))):[];
  groups.get(id).entities.push({...entity,assigned,candidates,freieZuordnungen,freierVorschlag,assignment:assigned.length||freieZuordnungen.length?'assigned':used.has(entity.id)?'elsewhere':candidates.length||freierVorschlag?'available':'unsupported'});
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name)).map(group=>({...group,entities:group.entities.sort((a,b)=>(a.name||a.id).localeCompare(b.name||b.id))}));
}
// A device is an explicit HA registry relationship, never inferred from an entity-id prefix.
const semanticName=e=>clean([e.name,e.originalName,e.id].join(' '));
const temperatureRole=e=>{if(!compatible({kind:'temperature'},e,{recommend:true}))return '';const n=semanticName(e);if(/offset|korrektur|calibration|kalibrier|delta|differenz|spreizung|vorlauf|rucklauf|supply|return|pipe|rohr|surface|oberflach|outside|outdoor|aussen/.test(n))return '';return /setpoint|soll|targettemperature|targettemp/.test(n)?'target':'current';};
export function deviceGroups(catalog,area=''){
 const groups=new Map();for(const e of catalog??[]){if(!e.deviceId||e.suggestible===false||!validId(e.id))continue;let g=groups.get(e.deviceId);if(!g){g={id:e.deviceId,name:e.deviceName||e.name||e.id,entities:[],inArea:false};groups.set(e.deviceId,g);}g.entities.push(e);g.inArea||=!!area&&e.areaId===area;}
 return [...groups.values()].map(g=>({...g,kind:g.entities.some(e=>e.id.startsWith('climate.'))?'thermostat':'sensor'})).filter(g=>g.kind==='thermostat'||g.entities.some(e=>temperatureRole(e)==='current'||compatible({kind:'humidity'},e,{recommend:true}))).sort((a,b)=>Number(b.inArea)-Number(a.inArea)||a.name.localeCompare(b.name));
}
export function deviceRoleCandidates(group){
 const es=group?.entities??[],cl=es.filter(e=>e.id.startsWith('climate.')),cur=es.filter(e=>temperatureRole(e)==='current'),target=es.filter(e=>temperatureRole(e)==='target'),hum=es.filter(e=>compatible({kind:'humidity'},e,{recommend:true}));
 if(group?.kind==='thermostat')return {thermostat:[...cl.filter(e=>e.climateCurrent===true),...cur.filter(e=>!/external|extern/.test(semanticName(e)))],targetSensor:[...cl.filter(e=>e.climateTarget===true),...target]};
 return {sensor:cur,humiditySensor:hum};
}
export function deviceDefaultAssignments(group,current={}){
 const out={};for(const [field,es] of Object.entries(deviceRoleCandidates(group))){const old=es.find(e=>e.id===current[field]),cl=es.filter(e=>e.id.startsWith('climate.'));out[field]=old?.id??(cl.length===1?cl[0].id:es.length===1?es[0].id:'');}return out;
}
export function applyRoomBindingBatch(model,patch,LiveData){
 if(!patch||Object.keys(patch).some(k=>!['scope','object','fields'].includes(k))||patch.scope!=='room'||!patch.fields||Array.isArray(patch.fields)||Object.getPrototypeOf(patch.fields)!==Object.prototype||!Object.keys(patch.fields).length||Object.keys(patch.fields).length>4)throw Error('Ungültige Gerätezuordnung.');
 let next=model;for(const [field,entity] of Object.entries(patch.fields)){if(!['sensor','thermostat','targetSensor','humiditySensor'].includes(field))throw Error('Ungültige Sensorfunktion.');next=applyModelRoomBinding(next,{scope:'room',object:patch.object,field,entity},LiveData);}return next;
}
export function matchingArea(room,areas){const matches=areas.filter(a=>clean(a.name)===clean(room?.name));return matches.length===1?matches[0].id:'';}

export function sensorVorgabenOptional(profil={}){const neu=structuredClone(profil);neu.expectationMode='optional';neu.expectedSensors=[];delete neu.notIntended;return neu;}
export function effektiveNichtVorgesehen(modell,profil){return [...raumZuordnungsAufnahme(modell,profil)].filter(([,slot])=>slot.notIntended).map(([key])=>key).sort();}
const vorschlagErlaubt=(profil,slot)=>!slot.notIntended||profil?.expectationMode==='optional';

export function normalizeSlotExpectation(model,bindings,rid,key,notIntended){
 const slot=roomSlots(model,bindings,rid).find(slot=>slotKey(slot)===key);
 if(!slot||typeof notIntended!=='boolean'||(slot.current&&notIntended))throw Error('Zuerst vorhandene Zuordnung entfernen.');
 const next=structuredClone(bindings??{});if(next.expectationMode==='optional'){const keys=new Set(next.expectedSensors??[]);if(notIntended)keys.delete(key);else keys.add(key);next.expectedSensors=[...keys].sort();}else{const keys=new Set(next.notIntended??[]);if(notIntended)keys.add(key);else keys.delete(key);next.notIntended=[...keys].sort();}return next;
}

export function messquelleSpeichern(model,bindings,key,quelle){
 const slot=(model?.rooms??[]).flatMap(r=>roomSlots(model,bindings,r.id)).find(s=>slotKey(s)===key);if(!slot||!slot.current||!messwertRolle(slot))throw Error('Keine numerische Zuordnung vorhanden.');const next=structuredClone(bindings??{}),quellen=gueltigeMessquellen(model,next);
 if(quelle===null)delete quellen[key];else{const neu=messquelleValidieren(quelle,slot.current,messwertRolle(slot));if(!neu)throw Error('Ungültige Attributquelle oder Einheit.');quellen[key]=neu;}
 next.measurementSources=quellen;return next;
}
// Standard contact semantics: HA on means open, unless explicitly inverted
// for the exact saved slot and entity. Reassignment never inherits polarity.
export function kontaktPolaritaetSpeichern(modell,bindungen,key,invertiert){
 const slot=(modell?.rooms??[]).flatMap(raum=>roomSlots(modell,bindungen,raum.id)).find(eintrag=>slotKey(eintrag)===key);if(!istKontaktRolle(slot)||!slot.current?.startsWith('binary_sensor.')||typeof invertiert!=='boolean')throw Error('Keine gültige Kontaktzuordnung vorhanden.');
 const next=structuredClone(bindungen??{}),werte=gueltigeKontaktPolaritaeten(modell,next);if(invertiert)werte[key]={entitaet:slot.current,invertiert:true};else delete werte[key];next.contactPolarities=werte;return next;
}
// Capability rules do not depend on brand, device name or entity ID prefixes.
// Public role keys remain compatible with existing model/profile data.
export const sensorRollen=Object.freeze({
 temperature:{name:'Temperatur',einheit:'°C',domains:['sensor'],klassen:['temperature'],einheiten:messwertEinheiten.temperatur},
 thermostat:{name:'Thermostat-Ist',einheit:'°C',domains:['sensor','climate'],attribut:'current_temperature'},
 target:{name:'Solltemperatur',einheit:'°C',domains:['sensor','climate'],attribut:'temperature'},
 climate:{name:'Klimagerät',domains:['climate']},
 humidity:{name:'Luftfeuchte',einheit:'%',domains:['sensor'],klassen:['humidity'],einheiten:['%']},
 co2:{name:'CO₂',einheit:'ppm',domains:['sensor'],klassen:['carbon_dioxide'],einheiten:['ppm']},
 window:{name:'Fensterkontakt',domains:['binary_sensor'],klassen:['window','door','opening','garage_door']},
 door:{name:'Türkontakt',domains:['binary_sensor'],klassen:['window','door','opening','garage_door']},
 run:{name:'Betriebszustand',domains:['fan','switch','binary_sensor']},
 valve:{name:'Ventilstellung',einheit:'%',domains:['sensor','number'],einheiten:['%']},
 flow:{name:'Volumenstrom',einheit:'l/h',domains:['sensor'],einheiten:messwertEinheiten.volumenstrom},
 pressure:{name:'Druck',einheit:'kPa',domains:['sensor','number'],klassen:['pressure','atmospheric_pressure'],einheiten:messwertEinheiten.druck},
 power:{name:'Leistung',einheit:'W',domains:['sensor'],einheiten:messwertEinheiten.leistung},
 energy:{name:'Energiezähler',einheit:'kWh',domains:['sensor'],einheiten:messwertEinheiten.energie},
});
const diagnoseKlassen=new Set(['battery','battery_charging','connectivity','problem','tamper','update','safety','power']);
const kontaktDiagnose=entity=>diagnoseKlassen.has(entity.deviceClass)||/battery|batterie|connectivity|connection|verbindung|online|offline|tamper|manipulation|problem|fault|fehler/.test(semanticName(entity));
function klimaAttribut(entity,feld,empfehlung){const vorhanden=feld==='temperature'?entity.climateTarget:entity.climateCurrent;return vorhanden===true||(!empfehlung&&vorhanden!==true&&entity.availability!=='available');}
export function compatible(slot,entity,{recommend=false}={}){
 if(!slot||!validId(entity?.id))return false;
 const domain=entity.id.split('.')[0],einheit=String(entity.unit||''),klasse=entity.deviceClass||'',temperatur=domain==='sensor'&&(sensorRollen.temperature.einheiten.includes(einheit)||!einheit&&sensorRollen.temperature.klassen.includes(klasse));
 if(slot.kind.startsWith('marker:')){const art=slot.kind.slice(7);if(['window','door'].includes(art))return compatible({kind:art},entity,{recommend});return ['light','sensor','switch','fan','cover','climate'].includes(art)&&haGeraeteDomaene(art)===domain;}
 const rolle=sensorRollen[slot.kind];if(!rolle)return false;
 if(slot.kind==='temperature')return temperatur||(slot.scope==='room'&&domain==='climate'&&klimaAttribut(entity,'current_temperature',recommend));
 if(!rolle.domains.includes(domain))return false;
 switch(slot.kind){
 case 'thermostat':case 'target':return temperatur||domain==='climate'&&klimaAttribut(entity,rolle.attribut,recommend);
 case 'climate':return true;
 case 'humidity':return (!einheit||einheit==='%')&&(klasse==='humidity'||(!recommend&&!klasse&&einheit==='%'));
 case 'co2':return (!einheit||einheit==='ppm')&&(klasse==='carbon_dioxide'||(!klasse&&einheit==='ppm'&&!recommend));
 case 'window':case 'door':return rolle.klassen.includes(klasse)||(!recommend&&!klasse&&entity.suggestible!==false&&!kontaktDiagnose(entity));
 case 'run':return domain!=='binary_sensor'||!kontaktDiagnose(entity)&&(!recommend||!klasse||klasse==='running');
 case 'valve':return einheit==='%'&&(!recommend||!klasse&&/ventil|valve/i.test(entity.name+' '+entity.id)||['position','opening'].includes(klasse));
 case 'flow':case 'power':return rolle.einheiten.includes(einheit);
 case 'pressure':return rolle.einheiten.includes(einheit)&&(!klasse||rolle.klassen.includes(klasse));
 case 'energy':return rolle.einheiten.includes(einheit)&&(!entity.stateClass||['total','total_increasing'].includes(entity.stateClass));
 default:return false;
 }
}
// Already bound climate entities can expose distinct current and target attributes to the same room.
function erneutVorschlagen(modell,bindungen,slot,entity){
 const zuordnungen=entityAssignments(modell,bindungen,entity.id);
 return entity.id.startsWith('climate.')&&slot.scope==='room'&&['temperature','thermostat','target'].includes(slot.kind)&&zuordnungen.length>0&&zuordnungen.every(zuordnung=>zuordnung.roomId===slot.object&&zuordnung.scope==='room');
}

// Object assignment is a projection of the saved model and profile, never an entity rename.
export function entityAssignments(model,bindings,entityId){
 if(!entityId)return [];
 return (model.rooms??[]).flatMap(room=>roomSlots(model,bindings,room.id).filter(slot=>slot.current===entityId).map(slot=>({...slot,roomId:room.id,roomName:room.name})));
}
export function roomAssignmentStatus(model,bindings,roomId,objectId=null){
 const slots=roomSlots(model,bindings,roomId).filter(slot=>objectId===null||slot.object===objectId);
 return rollenZaehlen(slots);
}
export function normalizeRoomExpectations(model,bindings,roomId,notIntended){
 if(typeof notIntended!=='boolean'||!model.rooms.some(room=>room.id===roomId))throw Error('Ungültiger Raum.');
 const next=structuredClone(bindings??{}),optional=next.expectationMode==='optional',feld=optional?'expectedSensors':'notIntended',keys=new Set(next[feld]??[]);for(const slot of roomSlots(model,bindings,roomId))if(!slot.current){if(notIntended!==optional)keys.add(slotKey(slot));else keys.delete(slotKey(slot));}next[feld]=[...keys].sort();return next;
}
export function contactAssignmentConflict(model,bindings,slot,entityId){
 if(!['window','door','marker:window','marker:door'].includes(slot.kind))return [];
 return entityAssignments(model,bindings,entityId).filter(other=>slotKey(other)!==slotKey(slot)&&['window','door','marker:window','marker:door'].includes(other.kind));
}

export function usedEntityIds(model,bindings){
 // Only explicit sensor roles reserve an entity. Never infer assignments from
 // labels, project metadata, old source descriptors or review messages.
 const used=new Set(),add=(id,domaenen=null)=>{if(validId(id)&&(!domaenen||domaenen.includes(id.split('.')[0])))used.add(id);};
 const rooms=new Set((model?.rooms??[]).map(raum=>raum.id)),components=new Set((model?.components??[]).map(bauteil=>bauteil.id));
 for(const slot of raumZuordnungsAufnahme(model,bindings).values()){
  const domaenen=slot.scope==='radiator'?radiatorBindingFields[slot.field]?.domains:slot.scope==='marker'?[haGeraeteDomaene(slot.kind.slice(7))]:slot.kind==='temperature'&&(slot.scope==='room'||slot.scope==='component'&&slot.field==='ventTempSensor')?['sensor','climate']:sensorRollen[slot.kind]?.domains;
  if(domaenen)add(slot.current,domaenen);
 }
 add(model?.outsideSensor,['sensor','climate','weather']);
 for(const zone of model?.thermalZones??[])if(zone.mode==='sensor')add(zone.sensor,['sensor','climate']);
 // The legacy component-level contact may coexist with a detailed leaf; both
 // explicitly configured roles are read. Vent direction is also a real source.
 for(const bauteil of model?.components??[]){
  if(!rooms.has(bauteil.room))continue;
  if(['window','balcony','door'].includes(bauteil.type))add(bauteil.contactSensor,['binary_sensor']);
  if(bauteil.type==='ventilation')add(bauteil.ventDirectionSensor,['sensor']);
 }
 for(const key of energieLeistungsSchluessel)add(own(bindings?.energy,key),['sensor']);
 for(const key of Object.keys(energyCounters))add(own(bindings?.energyCounters,key),['sensor']);
 add(bindings?.weather,['weather']);add(bindings?.sun,['sun']);
 for(const geraet of bindings?.devices??[])if(rooms.has(geraet.room))add(geraet.entity,[haGeraeteDomaene(geraet.kind)]);
 for(const verbraucher of bindings?.consumers??[])if(rooms.has(verbraucher.room)){add(verbraucher.power,['sensor']);add(verbraucher.counter,['sensor']);}
 for(const rolle of bindings?.customMeasurements??[])if(rolle.scope==='building'&&rolle.object===''||rolle.scope==='room'&&rooms.has(rolle.object)||rolle.scope==='component'&&components.has(rolle.object))add(rolle.entity,['sensor','number','climate']);
 return used;
}
export function recommendations(model,bindings,rid,area,catalog,labelIds=[]){
 if(!area&&!labelIds.length)return [];const slots=roomSlots(model,bindings,rid).filter(x=>!x.current&&vorschlagErlaubt(bindings,x)),used=usedEntityIds(model,bindings);
 return catalog.filter(e=>((!!area&&e.areaId===area)||e.labelIds?.some(id=>labelIds.includes(id)))&&e.suggestible!==false&&slots.some(s=>compatible(s,e,{recommend:true})&&(!used.has(e.id)||erneutVorschlagen(model,bindings,s,e))));
}
export function applyModelRoomBinding(model,patch,LiveData){
 if(!patch||Object.keys(patch).some(k=>!['scope','object','field','entity'].includes(k))||!['room','component'].includes(patch.scope)||typeof patch.entity!=='string')throw Error('Ungültige Sensorzuordnung.');
 const next=structuredClone(model),s=next[patch.scope==='room'?'rooms':'components'].find(x=>x.id===patch.object);if(!s)throw Error('Objekt nicht mehr vorhanden.');
 if(patch.scope==='component'&&patch.entity){const slot=roomSlots(model,{},s.room).find(item=>item.object===s.id&&item.field===patch.field);if(slot&&contactAssignmentConflict(model,{},slot,patch.entity).length)throw Error('Kontakt ist bereits einem anderen Objekt zugeordnet.');}
 if(patch.scope==='component'&&patch.field.startsWith('leaf:')){const p=s.panes?.find(p=>p.leaf?.id===patch.field.slice(5));if(!p||patch.entity&&!LiveData.validEntity(patch.entity,'contact'))throw Error('Ungültiger Flügelkontakt.');if(patch.entity&&(s.contactSensor===patch.entity||s.panes.some(q=>q!==p&&q.leaf?.contactSensor===patch.entity)))throw Error('Kontakt ist bereits einem anderen Flügel oder der Gesamtöffnung zugeordnet.');p.leaf.contactSensor=patch.entity;return next;}
 const fields=patch.scope==='room'?{sensor:'temperature',thermostat:'temperature',targetSensor:'temperature',humiditySensor:'humidity'}:['window','balcony','door'].includes(s.type)?{contactSensor:'contact'}:s.type==='ventilation'?{ventStatus:'running',ventTempSensor:'temperature'}:{};
 if(!Object.hasOwn(fields,patch.field)||patch.entity&&!LiveData.validEntity(patch.entity,fields[patch.field]))throw Error('Falscher Entitätstyp.');
 if(patch.entity){s[patch.field]=patch.entity;if(['targetSensor','humiditySensor','contactSensor','ventStatus','ventTempSensor'].includes(patch.field))next.version=Math.max(next.version??1,4);}else if(['sensor','thermostat'].includes(patch.field))s[patch.field]='';else delete s[patch.field];
 return next;
}
export function applyProfileRoomBinding(model,bindings,patch){
 if(!patch||typeof patch.entity!=='string'||!['profile','radiator','marker'].includes(patch.scope))throw Error('Ungültige Sensorzuordnung.');
 const next=structuredClone(bindings??{});
 if(patch.scope==='profile'){if(patch.field!=='co2'||!model.rooms.some(r=>r.id===patch.object)||patch.entity&&(!validId(patch.entity)||!patch.entity.startsWith('sensor.')))throw Error('Ungültige CO₂-Zuordnung.');next.co2??={};if(patch.entity)next.co2[patch.object]=patch.entity;else delete next.co2[patch.object];}
 else if(patch.scope==='marker'){const d=next.markers?.find(x=>x.id===patch.object);if(!d||d.kind==='consumer'||patch.field!=='entity'||patch.entity&&!compatible({kind:'marker:'+d.kind},{id:patch.entity}))throw Error('Ungültige Objektzuordnung.');if(patch.entity&&next.markers.some(q=>q!==d&&q.entity===patch.entity))throw Error('Entität ist bereits platziert.');const slot=roomSlots(model,bindings,d.room).find(item=>item.object===d.id&&item.field===patch.field);if(patch.entity&&slot&&contactAssignmentConflict(model,bindings,slot,patch.entity).length)throw Error('Kontakt ist bereits einem anderen Objekt zugeordnet.');d.entity=patch.entity;}
 else {if(!model.components.some(c=>c.id===patch.object&&c.type==='radiator')||!Object.hasOwn(radiatorBindingFields,patch.field))throw Error('Ungültige Heizkörperzuordnung.');next.radiators??={};const row=validateRadiatorBinding({...own(next.radiators,patch.object),[patch.field]:patch.entity});if(Object.keys(row).length)next.radiators[patch.object]=row;else delete next.radiators[patch.object];}
 return next;
}
