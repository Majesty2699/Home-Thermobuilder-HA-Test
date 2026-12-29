import {configuredLeafContacts} from './pane-leaf.mjs?v=1.1.51';
import {markerKinds,markerPosition,coverMembers} from './model.mjs?v=1.1.51';
import {stateLabel,energyCounters} from './insights.mjs?v=1.1.51';
import {validateRadiatorBindings,normaliseRadiatorReadings} from './radiator-inspector.mjs?v=1.1.51';
// Read-only Home Assistant bridge for Studio. Only explicitly mapped entity IDs are requested.
const MAX_ENTITIES=512, STEP=60000, DAY=86400000;
const roomKey=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
const entity=(s,domains)=>typeof s==='string'&&s.length<=255&&/^[a-z_]+\.[a-z0-9_]+$/.test(s)&&domains.includes(s.split('.')[0])&&!s.startsWith('sensor.thermobuilder_');
const arr=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
const num=x=>typeof x==='number'?x:typeof x==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim())?Number(x):NaN;
const valid=(v,min=-Infinity,max=Infinity)=>Number.isFinite(v)&&v>=min&&v<=max?v:null;
const timestamp=v=>typeof v==='number'&&Number.isFinite(v)?(Math.abs(v)<1e12?v*1000:v):typeof v==='string'?Date.parse(v):NaN;
const energyKeys=['solarW','gridW','batteryW','houseW','priceEurKWh'];
const temperatureDomains=['sensor','climate'];
const deviceKinds={light:['light'],cover:['cover'],climate:['climate'],fan:['fan'],switch:['switch'],window:['binary_sensor'],door:['binary_sensor'],contact:['binary_sensor'],sensor:['sensor'],binary_sensor:['binary_sensor']};
const fmtMarker=(n,d=0)=>n.toLocaleString('de-DE',{maximumFractionDigits:d});
const safeText=(x,fallback)=>typeof x==='string'&&x.trim()?x.trim().slice(0,120):fallback;
function mapping(m,x) {
 const ids=new Set();
 const pick=(v,d)=>{if(!entity(v,d))return null;if(!ids.has(v)&&ids.size>=MAX_ENTITIES)throw new RangeError('Too many HA entities');ids.add(v);return v;};
 const roomList=[...arr(m?.rooms,200),...arr(m?.thermalZones,200).filter(r=>r?.mode==='sensor')].filter(r=>roomKey(r?.id));
 const outside=pick(m?.outsideSensor,temperatureDomains);
 const rooms=roomList.map(r=>({id:r.id,sensor:pick(r.sensor,temperatureDomains),thermostat:pick(r.thermostat,temperatureDomains),target:pick(r.targetSensor||((r.thermostat||'').startsWith?.('climate.')?r.thermostat:null),temperatureDomains),humidity:pick(r.humiditySensor,['sensor']),co2:pick(own(x?.co2,r.id),['sensor'])}));
 const components=arr(m?.components,800).filter(c=>roomKey(c?.id)&&['window','balcony','door','ventilation'].includes(c.type)).map(c=>c.type==='ventilation'?{id:c.id,type:c.type,room:roomKey(c.room)?c.room:null,label:safeText(c.name,null),run:pick(c.ventStatus,['fan','switch','binary_sensor']),dir:pick(c.ventDirectionSensor,['sensor']),dirMapped:!!c.ventDirectionSensor,defaultDir:['supply','exhaust'].includes(c.ventDirection)?c.ventDirection:null,temp:pick(c.ventTempSensor,temperatureDomains)}:{id:c.id,type:c.type,room:roomKey(c.room)?c.room:null,label:safeText(c.name,null),contact:pick(c.contactSensor,['binary_sensor']),leaves:configuredLeafContacts(c).map(l=>({id:l.id,entity:pick(l.entity,['binary_sensor'])}))});
 const energy=Object.fromEntries(energyKeys.map(k=>[k,pick(own(x?.energy,k),['sensor'])]));
 const counters=Object.fromEntries(Object.keys(energyCounters).map(k=>[k,pick(own(x?.energyCounters,k),['sensor'])]));
 const selectedCounters=Object.values(counters).filter(Boolean);if(new Set(selectedCounters).size!==selectedCounters.length)throw new RangeError('Energy counter cannot be assigned twice');
 const consumers=[],consumerIds=new Set(),consumerSensors=new Set();
 for(const item of arr(x?.consumers,40)){
   if(!roomKey(item?.id)||!roomKey(item.room)||!Array.isArray(m?.rooms)||!m.rooms.some(r=>r.id===item.room))throw new RangeError('Invalid consumer room or ID');
   if(consumerIds.has(item.id))throw new RangeError('Duplicate consumer ID');consumerIds.add(item.id);
   const power=pick(item.power,['sensor']),counter=pick(item.counter,['sensor']);
   if(!power&&!counter)continue;
   for(const sensor of [power,counter].filter(Boolean)){if(consumerSensors.has(sensor))throw new RangeError('Energy sensor cannot be assigned twice to consumers');consumerSensors.add(sensor);}
   consumers.push({id:item.id,room:item.room,label:safeText(item.label,'Verbraucher'),power,counter});
 }
 const weather=pick(x?.weather,['weather']),sun=pick(x?.sun,['sun']);
 const seen=new Set(),devices=arr(x?.devices,200).filter(d=>roomKey(d?.room)&&roomList.some(r=>r.id===d.room)&&Object.hasOwn(deviceKinds,d.kind)).map(d=>({id:pick(d.entity,deviceKinds[d.kind]),room:d.room,kind:d.kind,label:safeText(d.label,d.entity)})).filter(d=>d.id&&!seen.has(d.id)&&seen.add(d.id));
 for(const r of rooms){if(r.thermostat?.startsWith('climate.')&&!seen.has(r.thermostat)){seen.add(r.thermostat);devices.push({id:r.thermostat,room:r.id,kind:'climate',label:'Thermostat'});}}
 const markers=[],markerIds=new Set(),covered=new Set(),mappedDevices=new Set(devices.map(d=>d.id));
 for(const item of arr(x?.markers,80)){
   if(!roomKey(item?.id)||markerIds.has(item.id)||!roomKey(item.room)||!Object.hasOwn(markerKinds,item.kind))throw new RangeError('Invalid marker');
   const room=m?.rooms?.find(r=>r.id===item.room);if(!room)throw new RangeError('Unknown marker room');
   markerIds.add(item.id);const cm=item.positionCm;if(!Array.isArray(cm)||cm.length!==3||cm.some(n=>!Number.isSafeInteger(n)||n<0||n>100000))throw new RangeError('Invalid marker position');
   const device=item.kind==='consumer'?null:pick(item.entity,deviceKinds[item.kind]??[]);
   const consumer=item.kind==='consumer'&&consumers.some(d=>d.id===item.consumer&&d.room===item.room)?item.consumer:null;
   const label=safeText(item.label,markerKinds[item.kind]),coverRequested=item.kind==='cover'&&item.coverOpenings!=null,targets=coverRequested?coverMembers(m,item.room,item.coverOpenings):null,coverValid=!!targets&&!targets.some(c=>covered.has(c.id));if(coverValid)for(const c of targets)covered.add(c.id);markers.push({id:item.id,kind:item.kind,room:item.room,label,positionCm:cm,placementValid:!!markerPosition(room,cm),device,consumer,coverRequested,coverOpenings:coverValid?targets.map(c=>c.id):null});
   if(device&&!mappedDevices.has(device)){mappedDevices.add(device);devices.push({id:device,room:item.room,kind:item.kind,label});}
 }
 const radiators=Object.fromEntries(Object.entries(validateRadiatorBindings(x?.radiators??{},m)).map(([id,b])=>[id,Object.fromEntries(Object.entries(b).map(([field,value])=>[field,pick(value,field==='climate'?['climate']:field==='valvePosition'?['sensor','number']:['sensor'])]).filter(([,v])=>v))]));
 return {ids:[...ids],rooms,outside,components,energy,counters,consumers,weather,sun,devices,markers,radiators};
}
const climateActivity=new Set(['off','heating','cooling','idle','drying','fan','preheating','defrosting']);
function described(record,kind){
 if(!available(record))return 'Nicht verfügbar';
 if(kind==='sensor')return 'Verfügbar';
 if(kind==='weather')return /^[a-z_ -]{1,40}$/.test(record.state)?record.state:'Nicht verfügbar';
 if(kind==='sun')return record.state==='above_horizon'?'Über dem Horizont':record.state==='below_horizon'?'Unter dem Horizont':'Nicht verfügbar';
 const a=record.attributes,act=kind==='climate'&&climateActivity.has(a.hvac_action)?a.hvac_action:null;
 const permitted={light:['on','off'],cover:['open','closed','opening','closing','stopped'],climate:['off','heat','cool','heat_cool','auto','dry','fan_only'],fan:['on','off'],switch:['on','off'],window:['on','off'],door:['on','off'],balcony:['on','off'],binary_sensor:['on','off'],contact:['on','off']};
 if(!permitted[kind]?.includes(record.state))return 'Nicht verfügbar';
 return stateLabel(kind,record.state,act);
}
function recordedEvents(lists,map,start,end){
 const watch=new Map(),add=(id,kind,label,room=null)=>{if(id&&!watch.has(id))watch.set(id,{kind,label:String(label).slice(0,115),room});};
 for(const c of map.components){const name={window:'Fenster',door:'Tür',balcony:'Balkontür',ventilation:'Lüftung'}[c.type];add(c.contact??c.run,c.type==='ventilation'?'fan':c.type,c.label??name,c.room);for(const [i,l] of (c.leaves??[]).entries())add(l.entity,c.type,(c.label??name)+' · Flügel '+(i+1),c.room);}
 for(const d of map.devices)add(d.id,d.kind,d.label,d.room);
 for(const r of map.rooms){add(r.thermostat,r.thermostat?.startsWith('climate.')?'climate':'sensor','Thermostat',r.id);add(r.sensor,'sensor','Raumtemperatursensor',r.id);add(r.target,'sensor','Sollwertsensor',r.id);add(r.humidity,'sensor','Feuchtesensor',r.id);add(r.co2,'sensor','CO₂-Sensor',r.id);}
 add(map.outside,'sensor','Außentemperatursensor');add(map.weather,'weather','Wetter');add(map.sun,'sun','Sonne');
 const out=[];let serial=0;
 for(const [id,d] of watch){const list=lists.get(id)?.list??[];let prev=null;for(const record of list){const state=described(record,d.kind);if(prev!==null&&state!==prev&&record.at>=start&&record.at<=end){const at=Math.round(record.at);out.push({id:'rec-'+at+'-'+serial++,room:d.room,label:(d.label+': '+prev+' → '+state).slice(0,240),severity:state==='Nicht verfügbar'?'error':prev==='Nicht verfügbar'?'success':state==='Offen'?'warning':'info',at});if(out.length>6000){out.sort((a,b)=>a.at-b.at);out.splice(0,out.length-3000);}}prev=state;}}
 return out.sort((a,b)=>a.at-b.at).slice(-3000);
}

function admin(hass){return hass?.user?.is_admin===true;}
function available(record){return record&&typeof record.state==='string'&&!['unknown','unavailable',''].includes(record.state);}
function normalize(raw,fallbackTime){if(!raw||typeof raw!=='object')return null;const state=raw.s??raw.state,attributes=raw.a??raw.attributes;const at=timestamp(raw.lu??raw.last_updated??raw.lc??raw.last_changed);
 if(typeof state!=='string')return null;return {state,attributes:attributes&&typeof attributes==='object'&&!Array.isArray(attributes)?attributes:{},at:Number.isFinite(at)?at:fallbackTime};
}
function snapshot(get,map,at,defaultTemperatureUnit,allowWeatherConfig=true) {
 const r=(id)=>id?get(id):null;
 const temperature=(id,attr='current_temperature')=>{const s=r(id);if(!available(s))return null;const a=s.attributes,isClimate=id.startsWith('climate.');return tempC(isClimate?own(a,attr):s.state,own(a,'unit_of_measurement')||(isClimate?own(a,'temperature_unit')||defaultTemperatureUnit:null));};
 const tempC=(raw,unit)=>{let n=num(raw);if(['°F','F'].includes(unit))n=(n-32)*5/9;else if(!['°C','C'].includes(unit))return null;return valid(n,-80,80);};
 const measure=(id,units,lo,hi)=>{const s=r(id);return available(s)&&units.includes(own(s.attributes,'unit_of_measurement'))?valid(num(s.state),lo,hi):null;};
 const live={outside:temperature(map.outside),temps:{},thermostats:{},targets:{},humidity:{},components:{},status:{rooms:{}}}, co2={};
 for(const room of map.rooms){live.temps[room.id]=temperature(room.sensor);live.thermostats[room.id]=temperature(room.thermostat);live.targets[room.id]=temperature(room.target,'temperature');live.humidity[room.id]=measure(room.humidity,['%'],0,100);co2[room.id]=measure(room.co2,['ppm'],0,100000);if(!room.co2)delete co2[room.id];live.status.rooms[room.id]=Object.fromEntries([['temps',room.sensor],['thermostats',room.thermostat],['targets',room.target],['humidity',room.humidity]].map(([k,id])=>[k,{status:!id?'unbound':live[k][room.id]===null?'invalid':'valid'}]));}
 const binary=id=>{const s=r(id);return available(s)&&['on','off'].includes(s.state)?s.state==='on':null;};
 const status=(id,v)=>!id?'unbound':v===null?'invalid':'valid';
 for(const c of map.components){
   if(c.type!=='ventilation'){const v=binary(c.contact);const leaves=Object.fromEntries((c.leaves??[]).map(l=>{const open=binary(l.entity);return [l.id,{status:status(l.entity,open),open}];}));live.components[c.id]={status:status(c.contact,v),open:v,...(Object.keys(leaves).length?{leaves}:{})};continue;}
   const running=binary(c.run),ds=r(c.dir),direction=c.dirMapped?(available(ds)&&['supply','exhaust'].includes(ds.state)?ds.state:null):c.defaultDir;
   const temperatureValue=temperature(c.temp),tempStatus=status(c.temp,temperatureValue);
   const st=status(c.run,running)!=='valid'?status(c.run,running):(c.dirMapped&&!direction)||tempStatus==='invalid'?'invalid':'valid';
   live.components[c.id]={status:st,running:st==='valid'?running:null,direction,temperature:temperatureValue,tempStatus};
 }
 const energy={};
 for(const k of energyKeys){const s=r(map.energy[k]);let v=null;if(available(s)){const a=s.attributes,unit=own(a,'unit_of_measurement'),n=num(s.state);
   if(k==='priceEurKWh')v=unit==='EUR/kWh'||unit==='€/kWh'?valid(n):['ct/kWh','c€/kWh','EUR cent/kWh'].includes(unit)?valid(n/100):null;
   else v=unit==='W'?valid(n):unit==='kW'?valid(n*1000):null;if(['solarW','houseW'].includes(k)&&v!==null&&v<0)v=null;}energy[k]=v;}
 const readCounter=id=>{const s=r(id),a=s?.attributes??{},unit=own(a,'unit_of_measurement'),stateClass=own(a,'state_class'),factor={Wh:.001,kWh:1,MWh:1000}[unit];return available(s)&&Number.isFinite(factor)&&(!stateClass||['total','total_increasing'].includes(stateClass))?valid(num(s.state)*factor,0,1e12):null;};
 const readPower=id=>{const s=r(id),u=s?.attributes?.unit_of_measurement,n=num(s?.state);return available(s)?u==='W'?valid(n,0,1e9):u==='kW'?valid(n*1000,0,1e9):null:null;};
 const energyConsumers=map.consumers.map(d=>({id:d.id,room:d.room,label:d.label,powerEntity:d.power,powerW:readPower(d.power),counter:d.counter?{entity:d.counter,value:readCounter(d.counter)}:null}));
 const energyCounters={};
 for(const [k,id] of Object.entries(map.counters))if(id)energyCounters[k]={entity:id,value:readCounter(id)};
 const w=r(map.weather),sun=r(map.sun);
 const condition=available(w)&&/^[a-z_ -]{1,40}$/.test(w.state)?w.state:null;
 const weather={condition,temperature:available(w)?tempC(own(w.attributes,'temperature'),own(w.attributes,'temperature_unit')||(allowWeatherConfig?defaultTemperatureUnit:undefined)):null,sunElevation:available(sun)?valid(num(own(sun.attributes,'elevation')),-90,90):null};
 const stateAllowed={light:['on','off'],cover:['open','closed','opening','closing','stopped'],climate:['off','heat','cool','heat_cool','auto','dry','fan_only'],fan:['on','off'],switch:['on','off'],window:['on','off'],door:['on','off'],contact:['on','off'],binary_sensor:['on','off']};
 const devices=map.devices.map(d=>{const s=r(d.id);let state=null;if(available(s)){if(d.kind==='sensor'){state=Number.isFinite(num(s.state))?s.state:null;}else if(stateAllowed[d.kind]?.includes(s.state))state=s.state;}const activity=d.kind==='climate'&&available(s)&&climateActivity.has(s.attributes.hvac_action)?s.attributes.hvac_action:null,position=d.kind==='cover'&&available(s)?valid(num(s.attributes.current_position),0,100):null,brightness=d.kind==='light'&&available(s)&&s.state==='on'?valid(num(s.attributes.brightness)*100/255,0,100):null;const unit=d.kind==='sensor'&&typeof s?.attributes?.unit_of_measurement==='string'?s.attributes.unit_of_measurement.slice(0,24):null;return {...d,state,...(unit?{unit}:{}),...(activity!==null?{activity}:{}),...(position!==null?{position}:{}),...(brightness!==null?{brightness}: {})};});
 const markers=map.markers.map(m=>{
   let status='unbound',reading=null,coverPosition=null;
   if(m.device){const raw=r(m.device),d=devices.find(d=>d.id===m.device);status='invalid';
     if(available(raw)&&d&&d.state!==null){status='valid';if(m.kind==='sensor'){const unit=raw.attributes?.unit_of_measurement;reading=String(d.state)+(typeof unit==='string'&&unit.length<=24?' '+unit:'');}
       else if(m.kind==='cover'&&Number.isFinite(d.position))reading=fmtMarker(d.position)+' % offen';
       else if(m.kind==='light'&&d.state==='on'&&Number.isFinite(d.brightness))reading='An · '+fmtMarker(d.brightness)+' %';
       else reading=stateLabel(m.kind,d.state,d.activity);}
   }else if(m.consumer){const d=energyConsumers.find(d=>d.id===m.consumer);status='invalid';if(Number.isFinite(d?.powerW)){status='valid';reading=fmtMarker(d.powerW)+' W';}else if(Number.isFinite(d?.counter?.value)){status='valid';reading=fmtMarker(d.counter.value,2)+' kWh Zähler';}}
   if(m.coverRequested){if(!m.coverOpenings){status='invalid';reading='Öffnungszuordnung ungültig';}else if(status==='valid'){const d=devices.find(d=>d.id===m.device),p=d?.position;if(Number.isFinite(p)&&!(d.state==='closed'&&p!==0)&&!(d.state==='open'&&p===0)){coverPosition=p;reading=fmtMarker(p)+' % offen';}else{status='invalid';reading='Position fehlt / widersprüchlich';}}}
   return {id:m.id,room:m.room,kind:m.kind,label:m.label,positionCm:m.positionCm,status,reading:reading==null?null:String(reading).slice(0,120),placementValid:m.placementValid,...(m.coverOpenings?{coverOpenings:m.coverOpenings,coverPosition}:{})};
 });
 const radiators=Object.fromEntries(Object.entries(map.radiators??{}).map(([id,b])=>[id,normaliseRadiatorReadings(b,Object.fromEntries(Object.values(b).map(eid=>[eid,r(eid)])),{temperatureUnit:defaultTemperatureUnit})]));
 return {at,live,co2,energy,energyCounters,energyConsumers,weather,devices,markers,...(Object.keys(radiators).length?{radiators}:{}),schedules:[],events:[]};
}
// No HA connection or credentials are passed to the returned plain object.
export function collectHASnapshot(hass,thermalModel,extraBindings={}) {
 if(!admin(hass))throw new Error('HA administrator required');
 const at=Date.now(),m=mapping(thermalModel,extraBindings),connected=hass?.connected!==false&&hass?.connection?.connected!==false;
 return snapshot(id=>{if(!connected)return null;const q=normalize(own(hass.states,id),at);return q&&q.at<=at+5000?q:null;},m,at,hass?.config?.unit_system?.temperature);
}
export async function requestHAHistory(hass,thermalModel,extraBindings={},opts={}) {
 if(!admin(hass))throw new Error('HA administrator required');
 const now=Number.isFinite(opts.now)?opts.now:Date.now(),end=Number.isFinite(opts.end)?Math.min(opts.end,now):now,start=Number.isFinite(opts.start)?Math.max(opts.start,end-DAY):end-DAY;
 if(end<start||!Number.isFinite(end)||!Number.isFinite(start))throw new RangeError('Invalid HA history dates');
 const m=mapping(thermalModel,extraBindings),empty=()=>({version:1,source:'history',frames:[]});
 if(!m.ids.length||typeof hass.callWS!=='function'||hass?.connected===false||hass?.connection?.connected===false)return empty();
 const response=await hass.callWS({type:'history/history_during_period',start_time:new Date(start).toISOString(),end_time:new Date(end).toISOString(),entity_ids:m.ids,include_start_time_state:true,significant_changes_only:false,minimal_response:false,no_attributes:false});
 if(!response||typeof response!=='object'||Array.isArray(response))return empty();
 const lists=new Map();let totalRecords=0;
 for(const id of m.ids){const source=own(response,id);if(!Array.isArray(source))continue;if(source.length>100000||(totalRecords+=source.length)>250000)throw new RangeError('HA history record limit; fewer entities required');const list=source.map(q=>normalize(q,NaN)).filter(q=>q&&Number.isFinite(q.at)&&q.at<=end).sort((a,b)=>a.at-b.at);if(list.length)lists.set(id,{list,i:0,current:null});}
 if(!lists.size)return empty();
 const step=Math.max(STEP,Math.min(DAY,Number.isFinite(opts.stepMs)?opts.stepMs:STEP)),frames=[],events=recordedEvents(lists,m,start,end);let eventIndex=0;
 const get=id=>lists.get(id)?.current??null;
 const add=at=>{for(const t of lists.values()){while(t.i<t.list.length&&t.list[t.i].at<=at)t.current=t.list[t.i++];}// Climate records typically lack a unit; interpret numeric climate attributes in the
 // HA instance temperature unit, assuming the instance unit did not change in this range.
 // Do not fill missing historical attributes from the current entity.
 const frame=snapshot(get,m,at,hass?.config?.unit_system?.temperature,false),eventsHere=[];while(eventIndex<events.length&&events[eventIndex].at<=at)eventsHere.push(events[eventIndex++]);frame.events=eventsHere.slice(-300);frames.push(frame);};
 for(let at=start;at<end;at+=step)add(at);add(end);
 return {version:1,source:'history',frames};
}
