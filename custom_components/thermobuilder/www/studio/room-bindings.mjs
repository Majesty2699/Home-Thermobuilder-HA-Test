import {freieMessrollenImRaum,freieMessrollenVorschlag} from './freie-messrollen.mjs?v=1.1.67';
import {messwertEinheiten,messwertRolle,messquelleValidieren} from './messwerte.mjs?v=1.1.67';
/* Room-scoped HA recommendations. Registry metadata is read-only; never call device services. */
import {radiatorBindingFields,validateRadiatorBinding} from './model/heizung/heizkoerper-daten.mjs?v=1.1.67';
const clean=x=>String(x??'').normalize('NFKD').replace(/\p{Diacritic}/gu,'').toLowerCase().replace(/ß/g,'ss').replace(/[^a-z0-9]/g,'');
const own=(o,k)=>Object.hasOwn(o??{},k)?o[k]:undefined;
const validId=id=>typeof id==='string'&&id.length<=250&&/^[a-z_]+\.[a-z0-9_]+$/.test(id)&&!id.startsWith('sensor.thermobuilder_');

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

export function slotKey(slot){return [slot.scope,slot.object,slot.field].join('|');}
export function sensorNichtVorgesehen(profil,schluessel,zugeordnet=false){return !zugeordnet&&(profil?.expectationMode==='optional'?!(profil.expectedSensors??[]).includes(schluessel):(profil?.notIntended??[]).includes(schluessel));}
export function sensorVorgabenOptional(profil={}){const neu=structuredClone(profil);neu.expectationMode='optional';neu.expectedSensors=[];delete neu.notIntended;return neu;}
export function effektiveNichtVorgesehen(modell,profil){return [...new Set((modell?.rooms??[]).flatMap(raum=>roomSlots(modell,profil,raum.id).filter(slot=>slot.notIntended).map(slotKey)))].sort();}
const vorschlagErlaubt=(profil,slot)=>!slot.notIntended||profil?.expectationMode==='optional';

export function normalizeSlotExpectation(model,bindings,rid,key,notIntended){
 const slot=roomSlots(model,bindings,rid).find(slot=>slotKey(slot)===key);
 if(!slot||typeof notIntended!=='boolean'||(slot.current&&notIntended))throw Error('Zuerst vorhandene Zuordnung entfernen.');
 const next=structuredClone(bindings??{});if(next.expectationMode==='optional'){const keys=new Set(next.expectedSensors??[]);if(notIntended)keys.delete(key);else keys.add(key);next.expectedSensors=[...keys].sort();}else{const keys=new Set(next.notIntended??[]);if(notIntended)keys.add(key);else keys.delete(key);next.notIntended=[...keys].sort();}return next;
}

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
export function gueltigeMessquellen(model,bindings){
 const slots=new Map((model?.rooms??[]).flatMap(r=>roomSlots(model,bindings,r.id)).map(slot=>[slotKey(slot),slot]));const output={};
 for(const [key,quelle] of Object.entries(bindings?.measurementSources??{})){const slot=slots.get(key),geprueft=slot&&messquelleValidieren(quelle,slot.current,messwertRolle(slot));if(geprueft)output[key]=geprueft;}
 return output;
}
export function messquelleSpeichern(model,bindings,key,quelle){
 const slot=(model?.rooms??[]).flatMap(r=>roomSlots(model,bindings,r.id)).find(s=>slotKey(s)===key);if(!slot||!slot.current||!messwertRolle(slot))throw Error('Keine numerische Zuordnung vorhanden.');const next=structuredClone(bindings??{}),quellen=gueltigeMessquellen(model,next);
 if(quelle===null)delete quellen[key];else{const neu=messquelleValidieren(quelle,slot.current,messwertRolle(slot));if(!neu)throw Error('Ungültige Attributquelle oder Einheit.');quellen[key]=neu;}
 next.measurementSources=quellen;return next;
}
// Standard contact semantics: HA on means open, unless explicitly inverted
// for the exact saved slot and entity. Reassignment never inherits polarity.
export const istKontaktRolle=slot=>['window','door','marker:window','marker:door'].includes(slot?.kind);
export function gueltigeKontaktPolaritaeten(modell,bindungen){
 const slots=new Map((modell?.rooms??[]).flatMap(raum=>roomSlots(modell,bindungen,raum.id)).filter(istKontaktRolle).map(slot=>[slotKey(slot),slot])),ausgabe={};
 for(const [key,eintrag] of Object.entries(bindungen?.contactPolarities??{})){const slot=slots.get(key);if(!slot?.current||!slot.current.startsWith('binary_sensor.')||!eintrag||Object.keys(eintrag).length!==2||eintrag.entitaet!==slot.current||eintrag.invertiert!==true)continue;ausgabe[key]={entitaet:slot.current,invertiert:true};}
 return ausgabe;
}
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
 if(slot.kind.startsWith('marker:')){const art=slot.kind.slice(7);if(['window','door'].includes(art))return compatible({kind:art},entity,{recommend});const domains={light:['light'],sensor:['sensor'],switch:['switch'],fan:['fan'],cover:['cover'],climate:['climate']}[art]??[];return domains.includes(domain);}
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
 return {assigned:slots.filter(slot=>!!slot.current).length,notIntended:slots.filter(slot=>slot.notIntended).length,missing:slots.filter(slot=>!slot.current&&!slot.notIntended).length,total:slots.length};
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
 const used=new Set();const visit=x=>{if(typeof x==='string'){if(validId(x))used.add(x);}else if(x&&typeof x==='object')for(const v of Object.values(x))visit(v);};visit(model);visit(bindings);return used;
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


// Configuration capability, never inferred from successful/failed live readings.
// The synthetic demonstration has its own declared simulated roles.
export function verfuegbareMessansichten(model,bindings={},roomId=null,{demo=false}={}){
 const ansichten=new Set(['none','heat']),rooms=(model?.rooms??[]).filter(r=>!roomId||r.id===roomId),ids=new Set(rooms.map(r=>r.id));
 const comps=(model?.components??[]).filter(c=>ids.has(c.room)),mapped=k=>validId(k);
 if(demo)return new Set(['none','heat','temperature','target','thermostat','humidity','co2','activity','energy','lighting','openings','ventilation','sensors','objects','outside','weather','sun','housePower','solarPower','gridPower']);
 for(const r of rooms){
  if(mapped(r.sensor))ansichten.add('temperature');
  if(mapped(r.thermostat))ansichten.add('thermostat');
  if(mapped(r.targetSensor)||String(r.thermostat??'').startsWith('climate.'))ansichten.add('target');
  if(mapped(r.humiditySensor))ansichten.add('humidity');
  if(mapped(bindings.co2?.[r.id]))ansichten.add('co2');
  if(String(r.thermostat??'').startsWith('climate.'))ansichten.add('activity');
  if(roomSlots(model,bindings,r.id).some(slot=>mapped(slot.current)||(!slot.notIntended&&(bindings.expectedSensors??[]).includes(slotKey(slot)))))ansichten.add('sensors');
 }
 for(const c of comps){
  if(['window','balcony','door'].includes(c.type)&&(mapped(c.contactSensor)||(c.panes??[]).some(p=>mapped(p.leaf?.contactSensor))))ansichten.add('openings');
  if(c.type==='ventilation'&&mapped(c.ventStatus))ansichten.add('ventilation');
  if(c.type==='radiator'){const b=bindings.radiators?.[c.id]??{},r=rooms.find(r=>r.id===c.room);if(mapped(b.climate))ansichten.add('activity');if(mapped(b.supply)&&mapped(b.return)&&(mapped(b.flowRate)||mapped(r?.sensor)&&c.radiatorNominalConfirmed!==false&&c.qn>0&&c.n>=.1&&c.n<=5))ansichten.add('heatingEnergy');}
 }
 for(const d of [...(bindings.devices??[]),...(bindings.markers??[])].filter(d=>ids.has(d.room)&&mapped(d.entity))){
  if(d.kind==='light')ansichten.add('lighting');if(['window','door','contact','cover'].includes(d.kind))ansichten.add('openings');if(d.kind==='fan')ansichten.add('ventilation');if(['light','cover','fan','switch','climate','window','door','contact'].includes(d.kind))ansichten.add('activity');ansichten.add('sensors');
 }
 if((bindings.markers??[]).some(m=>ids.has(m.room)))ansichten.add('objects');
 if((bindings.consumers??[]).some(d=>ids.has(d.room)&&(mapped(d.power)||mapped(d.counter))))ansichten.add('energy');
 if(!roomId){if(mapped(model?.outsideSensor))ansichten.add('outside');if(mapped(bindings.weather))ansichten.add('weather');if(mapped(bindings.sun))ansichten.add('sun');for(const [field,key] of [['house','housePower'],['solar','solarPower'],['grid','gridPower']])if(mapped(bindings.energy?.[field+'Power'])||mapped(bindings.energy?.[field+'W'])||mapped(bindings.energy?.[field]))ansichten.add(key);if(Object.values(bindings.energy??{}).some(mapped)||Object.values(bindings.energyCounters??{}).some(mapped))ansichten.add('energy');}
 if(['lighting','openings','ventilation'].some(k=>ansichten.has(k)))ansichten.add('activity');
 return ansichten;
}
