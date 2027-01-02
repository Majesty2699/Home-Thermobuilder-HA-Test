import {LueftungsMessquelle} from './model/shared/lueftungs-messquelle.mjs?v=1.2.9';
import {ThermischeMessquelle} from './model/shared/thermische-messquelle.mjs?v=1.2.9';
import {leseHaRecorderHistorie,leseHaEnergieStatistik} from './services/ha-recorder-dienst.mjs?v=1.2.9';
import {validiereFreieMessrollen,freieMessrollenLesen} from './freie-messrollen.mjs?v=1.2.9';
import {configuredLeafContacts} from './pane-leaf.mjs?v=1.2.9';
import {markerKinds,markerPosition,coverMembers} from './model.mjs?v=1.2.9';
import {energyCounters,energieLeistungsSchluessel as energyKeys,einzelverbraucherSensorenEindeutig} from './model/shared/energie-zaehlerrollen.mjs?v=1.2.9';
import {stateLabel,klimaAktivitaeten as climateActivity,kontaktOffen,verfuegbarerDatensatz as available,geraeteMessung,markerMessung,diskreteGeraete,rollladenMessstatus} from './model/shared/geraete-messwerte.mjs?v=1.2.9';
import {vorbereiteteHeizkoerperMessungen,radiatorBindingFields} from './model/heizung/heizkoerper-daten.mjs?v=1.2.9';
import {messzahl,normalisiereMesswert,numerischerEntitaetswert,messquellenwert} from './messwerte.mjs?v=1.2.9';
import {gueltigeMessquellen,gueltigeKontaktPolaritaeten,raumZuordnungsAufnahme} from './model/shared/objekt-sensorrollen.mjs?v=1.2.9';
// Read-only Home Assistant bridge for Studio. Only explicitly mapped entity IDs are requested.
const MAX_ENTITIES=512, STEP=60000, DAY=86400000;
const roomKey=k=>typeof k==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k);
const entity=(s,domains)=>typeof s==='string'&&s.length<=255&&/^[a-z_]+\.[a-z0-9_]+$/.test(s)&&domains.includes(s.split('.')[0])&&!s.startsWith('sensor.thermobuilder_');
const arr=(v,n)=>Array.isArray(v)?v.slice(0,n):[];
const own=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
const nachId=eintraege=>{const index=new Map();for(const eintrag of eintraege??[])if(eintrag&&!index.has(eintrag.id))index.set(eintrag.id,eintrag);return index;};
const num=x=>messzahl(x)??NaN;
const valid=(v,min=-Infinity,max=Infinity)=>Number.isFinite(v)&&v>=min&&v<=max?v:null;
const timestamp=ThermischeMessquelle.zeitstempel;
const temperatureDomains=['sensor','climate'];
const deviceKinds={light:['light'],cover:['cover'],climate:['climate'],fan:['fan'],switch:['switch'],window:['binary_sensor'],door:['binary_sensor'],contact:['binary_sensor'],sensor:['sensor'],binary_sensor:['binary_sensor'],schedule:['schedule'],automation:['automation']};
const safeText=(x,fallback)=>typeof x==='string'&&x.trim()?x.trim().slice(0,120):fallback;
function mapping(m,x) {
 const ids=new Set();
 const pick=(v,d)=>{if(!entity(v,d))return null;if(!ids.has(v)&&ids.size>=MAX_ENTITIES)throw new RangeError('Too many HA entities');ids.add(v);return v;};
 const roomList=[...arr(m?.rooms,200),...arr(m?.thermalZones,200).filter(r=>r?.mode==='sensor')].filter(r=>roomKey(r?.id));
 const outside=pick(m?.outsideSensor,[...temperatureDomains,'weather']);
 const rooms=roomList.map(r=>({id:r.id,name:safeText(r.name,r.id),sensor:pick(r.sensor,temperatureDomains),thermostat:pick(r.thermostat,temperatureDomains),target:pick(r.targetSensor||((r.thermostat||'').startsWith?.('climate.')?r.thermostat:null),temperatureDomains),humidity:pick(r.humiditySensor,['sensor']),co2:pick(own(x?.co2,r.id),['sensor'])}));
 const rollen=raumZuordnungsAufnahme(m,x),polaritaeten=gueltigeKontaktPolaritaeten(m,x,rollen),invertiert=(key,entitaet)=>polaritaeten[key]?.entitaet===entitaet&&polaritaeten[key]?.invertiert===true;
 const components=arr(m?.components,800).filter(c=>roomKey(c?.id)&&['window','balcony','door','ventilation'].includes(c.type)).map(c=>c.type==='ventilation'?{id:c.id,type:c.type,room:roomKey(c.room)?c.room:null,label:safeText(c.name,null),run:pick(c.ventStatus,['fan','switch','binary_sensor']),dir:pick(c.ventDirectionSensor,['sensor']),dirMapped:!!c.ventDirectionSensor,defaultDir:['supply','exhaust'].includes(c.ventDirection)?c.ventDirection:null,temp:pick(c.ventTempSensor,temperatureDomains)}:{id:c.id,type:c.type,room:roomKey(c.room)?c.room:null,label:safeText(c.name,null),contact:pick(c.contactSensor,['binary_sensor']),invertiert:invertiert('component|'+c.id+'|contactSensor',c.contactSensor),leaves:configuredLeafContacts(c).map(l=>({id:l.id,entity:pick(l.entity,['binary_sensor']),invertiert:invertiert('component|'+c.id+'|leaf:'+l.id,l.entity)}))});
 const energy=Object.fromEntries(energyKeys.map(k=>[k,pick(own(x?.energy,k),['sensor'])]));
 const counters=Object.fromEntries(Object.keys(energyCounters).map(k=>[k,pick(own(x?.energyCounters,k),['sensor'])]));
 const selectedCounters=Object.values(counters).filter(Boolean);if(new Set(selectedCounters).size!==selectedCounters.length)throw new RangeError('Energy counter cannot be assigned twice');
 const consumers=[],consumerIds=new Set();
 for(const item of arr(x?.consumers,40)){
   if(!roomKey(item?.id)||!roomKey(item.room)||!Array.isArray(m?.rooms)||!m.rooms.some(r=>r.id===item.room))throw new RangeError('Invalid consumer room or ID');
   if(consumerIds.has(item.id))throw new RangeError('Duplicate consumer ID');consumerIds.add(item.id);
   const power=pick(item.power,['sensor']),counter=pick(item.counter,['sensor']);
   if(!power&&!counter)continue;
   consumers.push({id:item.id,room:item.room,label:safeText(item.label,'Verbraucher'),power,counter});
 }
 if(!einzelverbraucherSensorenEindeutig(consumers.map(d=>[d.power,d.counter])))throw new RangeError('Energy sensor cannot be assigned twice to consumers');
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
   const label=safeText(item.label,markerKinds[item.kind]),coverRequested=item.kind==='cover'&&item.coverOpenings!=null,targets=coverRequested?coverMembers(m,item.room,item.coverOpenings):null,coverValid=!!targets&&!targets.some(c=>covered.has(c.id));if(coverValid)for(const c of targets)covered.add(c.id);markers.push({id:item.id,kind:item.kind,room:item.room,label,positionCm:cm,placementValid:!!markerPosition(room,cm),device,invertiert:invertiert('marker|'+item.id+'|entity',device),consumer,coverRequested,coverOpenings:coverValid?targets.map(c=>c.id):null});
   if(device&&!mappedDevices.has(device)){mappedDevices.add(device);devices.push({id:device,room:item.room,kind:item.kind,label,invertiert:invertiert('marker|'+item.id+'|entity',device)});}
 }
 const radiators=vorbereiteteHeizkoerperMessungen(x?.radiators??{},m);
 for(const {bindung} of Object.values(radiators))for(const [field,value] of Object.entries(bindung))pick(value,radiatorBindingFields[field].domains);
 const freieMessrollen=validiereFreieMessrollen(x?.customMeasurements,m,{veralteteEntfernen:true});for(const rolle of freieMessrollen)if(rolle.entity)pick(rolle.entity,['sensor','number','climate']);
 return {ids:[...ids],rooms,outside,components,energy,counters,consumers,weather,sun,devices,markers,radiators,quellen:gueltigeMessquellen(m,x,rollen),freieMessrollen,modell:m,bauteileNachId:nachId(m?.components),raeumeNachId:nachId(rooms)};
}
function described(record,kind,invertiert=false){
 if(!available(record))return 'Nicht verfügbar';
 if(kind==='sensor')return 'Verfügbar';
 if(kind==='ventDirection')return record.state==='supply'?'Zuluft':record.state==='exhaust'?'Abluft':'Nicht verfügbar';
 if(kind==='weather')return /^[a-z_ -]{1,40}$/.test(record.state)?record.state:'Nicht verfügbar';
 if(kind==='sun')return record.state==='above_horizon'?'Über dem Horizont':record.state==='below_horizon'?'Unter dem Horizont':'Nicht verfügbar';
 const a=record.attributes,act=kind==='climate'&&climateActivity.has(a.hvac_action)?a.hvac_action:null;
 const permitted={light:['on','off'],cover:['open','closed','opening','closing','stopped'],climate:['off','heat','cool','heat_cool','auto','dry','fan_only'],fan:['on','off'],switch:['on','off'],schedule:['on','off'],automation:['on','off'],window:['on','off'],door:['on','off'],balcony:['on','off'],binary_sensor:['on','off'],contact:['on','off']};
 if(!permitted[kind]?.includes(record.state))return 'Nicht verfügbar';
 if(kind==='cover'&&rollladenMessstatus({state:record.state,position:valid(num(a.current_position),0,100)}).status==='invalid')return 'Nicht verfügbar';
 return stateLabel(kind,invertiert&&['door','window','balcony','contact'].includes(kind)?(record.state==='on'?'off':'on'):record.state,act);
}
function recordedEvents(lists,map,start,end){
 // A physical contact is identified by its model object and optional leaf, not just its HA entity.
 const watch=new Map(),add=(entity,kind,label,room=null,kontakt=null,invertiert=false,ziel=null)=>{
   if(!entity)return;const namensPrefix=map.rooms.find(raum=>raum.id===room)?.name;
   const descriptor={kind,label:String(namensPrefix?namensPrefix+' · '+label:label).slice(0,115),room,kontakt,invertiert,ziel};
   const existing=watch.get(entity)??[];
   // Keep distinct model contact targets. Other roles preserve the previous single event per entity.
   if(kontakt||!existing.length||ziel&&!existing.some(alt=>alt.kontakt||alt.ziel?.kind===ziel.kind&&alt.ziel?.id===ziel.id&&alt.kind===kind)||!ziel&&diskreteGeraete.has(kind)&&!existing.some(alt=>alt.room===room&&alt.kind===kind)){existing.push(descriptor);watch.set(entity,existing);}
 };
 for(const c of map.components){
   const name={window:'Fenster',door:'Tür',balcony:'Balkontür',ventilation:'Lüftung'}[c.type];
   add(c.contact??c.run,c.type==='ventilation'?'fan':c.type,c.label??name,c.room,c.contact?{componentId:c.id,leafId:null}:null,c.invertiert,c.run?{kind:'component',id:c.id}:null);
   if(c.type==='ventilation'&&c.dir)add(c.dir,'ventDirection',(c.label??name)+' Richtung',c.room,null,false,{kind:'component',id:c.id});
   for(const [index,leaf] of (c.leaves??[]).entries())add(leaf.entity,c.type,(c.label??name)+' · Flügel '+(index+1),c.room,{componentId:c.id,leafId:leaf.id},leaf.invertiert);
 }
 for(const marker of map.markers)if(marker.device)add(marker.device,marker.kind,marker.label,marker.room,null,marker.invertiert,{kind:'marker',id:marker.id});
 for(const d of map.devices)add(d.id,d.kind,d.label,d.room,null,d.invertiert);
 for(const r of map.rooms){add(r.thermostat,r.thermostat?.startsWith('climate.')?'climate':'sensor','Thermostat',r.id);add(r.sensor,'sensor','Raumtemperatursensor',r.id);add(r.target,'sensor','Sollwertsensor',r.id);add(r.humidity,'sensor','Feuchtesensor',r.id);add(r.co2,'sensor','CO₂-Sensor',r.id);}
 add(map.outside,map.outside?.startsWith('weather.')?'weather':'sensor','Außentemperaturquelle');add(map.weather,'weather','Wetter');add(map.sun,'sun','Sonne');
 const out=[];let serial=0,omittedThrough=null;
 const cap=()=>{out.sort((a,b)=>a.at-b.at);const discarded=out.splice(0,Math.max(0,out.length-3000));if(discarded.length)omittedThrough=Math.max(omittedThrough??0,discarded.at(-1).at);};
 for(const [entity,descriptors] of watch)for(const d of descriptors){
   const list=lists.get(entity)?.list??[],leseWechsel=d.kontakt?null:diskreterWechselLeser(map,d,entity);let prev=d.kontakt?'Nicht verfügbar':null,vorherigerWechsel=null;
   for(const record of list){
     const zustand=described(record,d.kind,d.invertiert),wechsel=leseWechsel?leseWechsel(record):null,signatur=wechsel?JSON.stringify(wechsel):null;
     if(prev===null&&wechsel)prev='Nicht verfügbar';
     const attributWechsel=vorherigerWechsel!==null&&signatur!==vorherigerWechsel;
     if(prev!==null&&(zustand!==prev||attributWechsel)&&record.at>start&&record.at<=end){
       const at=Math.round(record.at),open=d.kontakt?kontaktOffen(record,d.invertiert):null;
       out.push({id:'rec-'+at+'-'+serial++,room:d.room,label:(d.label+': '+(zustand===prev?'Gemeldeter Gerätezustand aktualisiert':prev+' → '+zustand)).slice(0,240),severity:zustand==='Nicht verfügbar'?'error':prev==='Nicht verfügbar'?'success':zustand==='Offen'?'warning':'info',at,...(d.kontakt?{kontakt:{...d.kontakt,status:open===null?'invalid':'valid',open}}:{}),...(d.ziel?{ziel:d.ziel}:{}),...(wechsel?{wechsel}:{})});
       if(out.length>6000)cap();
     }
     prev=zustand;vorherigerWechsel=signatur;
   }
 }
 cap();return {events:out,omittedThrough};
}
function admin(hass){return hass?.user?.is_admin===true;}
function normalize(raw,fallbackTime){if(!raw||typeof raw!=='object')return null;const state=raw.s??raw.state,attributes=raw.a??raw.attributes;const at=timestamp(raw.lu??raw.last_updated??raw.lc??raw.last_changed);
 if(typeof state!=='string')return null;return {state,attributes:attributes&&typeof attributes==='object'&&!Array.isArray(attributes)?attributes:{},at:Number.isFinite(at)?at:fallbackTime};
}
function diskreterWechselLeser(map,descriptor,entitaet){
 if(!diskreteGeraete.has(descriptor.kind)&&descriptor.kind!=='ventDirection')return null;
 const ziel=descriptor.ziel,geraet=map.devices.find(eintrag=>eintrag.id===entitaet&&eintrag.room===descriptor.room&&diskreteGeraete.has(eintrag.kind));
 const marker=ziel?.kind==='marker'&&geraet?map.markers.find(eintrag=>eintrag.id===ziel.id&&eintrag.kind===geraet.kind):null;
 const lueftung=ziel?.kind==='component'?map.components.find(eintrag=>eintrag.id===ziel.id&&eintrag.type==='ventilation'):null;
 if(!geraet&&!marker&&!lueftung)return null;
 return record=>{
   const wechsel={},lesung=geraet?geraeteMessung(geraet,record,record.at):null;
   if(lesung){const {id,kind,state,activity,position,brightness,lightColor,lightKelvin}=lesung;wechsel.geraet={id,kind,state,activity:activity??null,position:position??null,brightness:brightness??null,...(lightColor?{lightColor}:{}),...(lightKelvin!=null?{lightKelvin}:{})};}
   if(marker&&lesung){
     const {id,kind,status,reading,lightOn,lightColor,lightKelvin,coverPosition}=markerMessung(marker,record,lesung,null);
     wechsel.marker={id,kind,status,reading,...(lightOn!=null?{lightOn}:{}),...(lightColor?{lightColor}:{}),...(lightKelvin!=null?{lightKelvin}:{}),...(kind==='cover'?{coverPosition:coverPosition??null}:{})};
   }
   if(lueftung&&descriptor.kind==='fan'){const running=kontaktOffen(record);wechsel.lueftung={id:lueftung.id,art:'betrieb',status:running===null?'invalid':'valid',running};}
   if(lueftung&&descriptor.kind==='ventDirection'){const richtung=LueftungsMessquelle.richtung(true,available(record)?record.state:null);wechsel.lueftung={id:lueftung.id,art:'richtung',...richtung};}
   return Object.keys(wechsel).length?wechsel:null;
 };
}
function snapshot(get,map,at,defaultTemperatureUnit,allowWeatherConfig=true,verbunden=true) {
 // A shared sensor can supply several roles and views. Cache only this exact frame;
 // do not retain records across live snapshots or recorder timestamps (including null results).
 const entitaetsDatensaetze=new Map();
 const r=(id)=>{if(!id)return null;if(!entitaetsDatensaetze.has(id))entitaetsDatensaetze.set(id,get(id));return entitaetsDatensaetze.get(id);};
 const temperature=(id,attr='current_temperature',slot)=>{const s=r(id);const quelle=slot&&own(map.quellen,slot);return ThermischeMessquelle.lesen(id,s,defaultTemperatureUnit,{art:'temperature',attribut:attr,quelle,verbunden}).value;};
 const tempC=(raw,unit)=>normalisiereMesswert('temperatur',raw,unit);
 const measure=(id,rolle,slot)=>{const quelle=slot&&own(map.quellen,slot);return rolle==='feuchte'?ThermischeMessquelle.lesen(id,r(id),defaultTemperatureUnit,{art:'humidity',quelle,verbunden}).value:quelle?messquellenwert(r(id),quelle,id,rolle):numerischerEntitaetswert(r(id),rolle);};
 const aussenLesung=ThermischeMessquelle.lesen(map.outside,r(map.outside),defaultTemperatureUnit,{verbunden});const aussenTemperatur=aussenLesung.value;
 const messstatus=(entitaet,wert)=>{if(!entitaet)return {status:'unbound'};if(wert!==null)return {status:'valid'};if(r(entitaet)?.zeitfehler===true)return {status:'invalid',pruefgrund:'daten',reason:ThermischeMessquelle.zeitfehlerText};return available(r(entitaet))?{status:'invalid',pruefgrund:'daten',reason:'Messwert, Einheit oder Zuordnung prüfen'}:{status:'invalid',pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'};};
 const live={outside:aussenTemperatur,temps:{},thermostats:{},targets:{},humidity:{},components:{},status:{outside:aussenLesung,rooms:{}}}, co2={};
 for(const room of map.rooms){live.temps[room.id]=temperature(room.sensor,'current_temperature','room|'+room.id+'|sensor');live.thermostats[room.id]=temperature(room.thermostat,'current_temperature','room|'+room.id+'|thermostat');live.targets[room.id]=temperature(room.target,'temperature','room|'+room.id+'|targetSensor');live.humidity[room.id]=measure(room.humidity,'feuchte','room|'+room.id+'|humiditySensor');co2[room.id]=measure(room.co2,'co2','profile|'+room.id+'|co2');if(!room.co2)delete co2[room.id];live.status.rooms[room.id]=Object.fromEntries([['temps',room.sensor],['thermostats',room.thermostat],['targets',room.target],['humidity',room.humidity]].map(([k,id])=>[k,messstatus(id,live[k][room.id])]));}
 const binary=(id,invertiert=false)=>kontaktOffen(r(id),invertiert);
 const status=(id,v)=>!id?'unbound':v===null?'invalid':'valid';
 for(const c of map.components){
   if(c.type!=='ventilation'){const v=binary(c.contact,c.invertiert);const leaves=Object.fromEntries((c.leaves??[]).map(l=>{const open=binary(l.entity,l.invertiert);return [l.id,{...messstatus(l.entity,open),open}];}));live.components[c.id]={...messstatus(c.contact,v),open:v,...(Object.keys(leaves).length?{leaves}:{})};continue;}
   const running=binary(c.run),ds=r(c.dir),richtung=LueftungsMessquelle.richtung(c.dirMapped,available(ds)?ds.state:null,c.defaultDir);
   const temperatureValue=valid(temperature(c.temp,'current_temperature','component|'+c.id+'|ventTempSensor'),-50,80),tempStatus=status(c.temp,temperatureValue);
   const st=status(c.run,running);
   live.components[c.id]={...messstatus(c.run,running),running:st==='valid'?running:null,...richtung,temperature:temperatureValue,tempStatus};
 }
 const energy={};
 for(const k of energyKeys){energy[k]=numerischerEntitaetswert(r(map.energy[k]),k==='priceEurKWh'?'strompreis':'leistung',['solarW','houseW'].includes(k)?{min:0}:{});}
 const readCounter=id=>{const s=r(id),stateClass=own(s?.attributes,'state_class');return !stateClass||['total','total_increasing'].includes(stateClass)?numerischerEntitaetswert(s,'energie'):null;};
 const readPower=id=>numerischerEntitaetswert(r(id),'leistung',{min:0});
 const energyConsumers=map.consumers.map(d=>({id:d.id,room:d.room,label:d.label,powerEntity:d.power,powerW:readPower(d.power),counter:d.counter?{entity:d.counter,value:readCounter(d.counter)}:null}));
 const energyCounters={};
 for(const [k,id] of Object.entries(map.counters))if(id)energyCounters[k]={entity:id,value:readCounter(id)};
 const w=r(map.weather),sun=r(map.sun);
 const condition=available(w)&&/^[a-z_ -]{1,40}$/.test(w.state)?w.state:null;
 const weather={condition,temperature:available(w)?tempC(own(w.attributes,'temperature'),own(w.attributes,'temperature_unit')||(allowWeatherConfig?defaultTemperatureUnit:undefined)):null,sunElevation:available(sun)?valid(num(own(sun.attributes,'elevation')),-90,90):null};
 const sonnenAzimut=available(sun)?valid(num(own(sun.attributes,'azimuth')),0,360):null,cloudCoverage=available(w)?valid(num(own(w.attributes,'cloud_coverage')),0,100):null;if(sonnenAzimut!==null)weather.sunAzimuth=sonnenAzimut;if(cloudCoverage!==null)weather.cloudCoverage=cloudCoverage;
 const devices=map.devices.map(geraet=>geraeteMessung(geraet,r(geraet.id),at));
 const geraeteNachId=nachId(devices),verbraucherNachId=nachId(energyConsumers);
 const markers=map.markers.map(marker=>markerMessung(marker,r(marker.device),geraeteNachId.get(marker.device),verbraucherNachId.get(marker.consumer)));
 const radiators=Object.fromEntries(Object.entries(map.radiators??{}).map(([id,{bindung,lesen}])=>[id,lesen(r,{temperatureUnit:defaultTemperatureUnit,messquellen:Object.fromEntries(Object.keys(bindung).map(f=>[f,own(map.quellen,`radiator|${id}|${f}`)]))})]));
 const quelle=(entitaet,slot,standardAttribut='')=>{if(!entitaet)return null;const explizit=own(map.quellen,slot);return {entity:entitaet,attribute:explizit?.entitaet===entitaet?explizit.attribut:standardAttribut,unit:explizit?.entitaet===entitaet?explizit.einheit:null};};
 const radiatorSources=Object.fromEntries(Object.entries(map.radiators??{}).map(([id,{bindung:b}])=>{
   const bauteil=map.bauteileNachId.get(id),raum=map.raeumeNachId.get(bauteil?.room);
   return [id,{supply:quelle(b.supply,'radiator|'+id+'|supply'),return:quelle(b.return,'radiator|'+id+'|return'),flowRate:quelle(b.flowRate,'radiator|'+id+'|flowRate'),roomTemp:quelle(raum?.sensor,'room|'+raum?.id+'|sensor',raum?.sensor?.startsWith('climate.')?'current_temperature':'')}];
 }));
 return {at,live,co2,energy,energyCounters,energyConsumers,weather,devices,markers,...(Object.keys(radiatorSources).length?{radiatorSources}:{}),...(map.freieMessrollen.length?{customMeasurements:freieMessrollenLesen(map.freieMessrollen,map.modell,r)}:{}),...(Object.keys(radiators).length?{radiators}:{}),schedules:[],events:[]};
}
// The caller owns an immutable model/profile revision. The projection retains
// only its static configuration, never a HA state, connection or credential.
// Direct callers with editable objects keep the fresh-projection API below.
export function bereiteHASnapshotVor(thermalModel,extraBindings={}){
 const projektionskontext=mapping(thermalModel,extraBindings);
 return (hass,diagnosen={})=>leseHASnapshot(hass,projektionskontext,diagnosen);
}
// No HA connection or credentials are passed to the returned plain object.
export function collectHASnapshot(hass,thermalModel,extraBindings={},diagnosen={}) {
 if(!admin(hass))throw new Error('HA administrator required');
 return leseHASnapshot(hass,mapping(thermalModel,extraBindings),diagnosen);
}
function leseHASnapshot(hass,m,diagnosen){
 if(!admin(hass))throw new Error('HA administrator required');
 const at=Date.now(),connected=hass?.connected!==false&&hass?.connection?.connected!==false;
 const aktuell=snapshot(id=>{if(!connected)return null;const roh=own(hass.states,id),q=normalize(roh,at);return q&&ThermischeMessquelle.liveZeitfehler(roh,at)?{state:'unavailable',attributes:{},at:q.at,zeitfehler:true}:q;},m,at,hass?.config?.unit_system?.temperature,true,connected);if(connected){const zugeordnet=Object.fromEntries(m.ids.filter(id=>Array.isArray(own(diagnosen,id))&&diagnosen[id].length).map(id=>[id,diagnosen[id]]));if(Object.keys(zugeordnet).length)aktuell.live.geraeteDiagnosen=zugeordnet;for(const marker of aktuell.markers){const eintrag=m.markers.find(wert=>wert.id===marker.id);if(eintrag?.device&&zugeordnet[eintrag.device])marker.diagnosen=zugeordnet[eintrag.device];}}return aktuell;
}
export async function requestHAHistory(hass,thermalModel,extraBindings={},opts={}) {
 if(!admin(hass))throw new Error('HA administrator required');
 const now=Number.isFinite(opts.now)?opts.now:Date.now(),end=Number.isFinite(opts.end)?Math.min(opts.end,now):now,start=Number.isFinite(opts.start)?Math.max(opts.start,end-DAY):end-DAY;
 if(end<start||!Number.isFinite(end)||!Number.isFinite(start))throw new RangeError('Invalid HA history dates');
 const m=mapping(thermalModel,extraBindings),empty=()=>({version:1,source:'history',frames:[]});
 if(!m.ids.length||typeof hass.callWS!=='function'||hass?.connected===false||hass?.connection?.connected===false)return empty();
 const response=await leseHaRecorderHistorie(hass,m.ids,start,end);
 if(!response||typeof response!=='object'||Array.isArray(response))return empty();
 const lists=new Map();let totalRecords=0;
 for(const id of m.ids){const source=own(response,id);if(!Array.isArray(source))continue;if(source.length>100000||(totalRecords+=source.length)>250000)throw new RangeError('HA history record limit; fewer entities required');const list=source.map(q=>normalize(q,NaN)).filter(q=>q&&Number.isFinite(q.at)&&q.at<=end).sort((a,b)=>a.at-b.at);if(list.length)lists.set(id,{list,i:0,current:null});}
 if(!lists.size)return empty();
 const step=Math.max(STEP,Math.min(DAY,Number.isFinite(opts.stepMs)?opts.stepMs:STEP)),frames=[],aufzeichnung=recordedEvents(lists,m,start,end),events=aufzeichnung.events;let eventIndex=0;
 const get=id=>lists.get(id)?.current??null;
 const add=at=>{for(const t of lists.values()){while(t.i<t.list.length&&t.list[t.i].at<=at)t.current=t.list[t.i++];}// Climate records typically lack a unit; interpret numeric climate attributes in the
 // HA instance temperature unit, assuming the instance unit did not change in this range.
 // Do not fill missing historical attributes from the current entity.
 const frame=snapshot(get,m,at,hass?.config?.unit_system?.temperature,false),eventsHere=[];while(eventIndex<events.length&&events[eventIndex].at<=at)eventsHere.push(events[eventIndex++]);frame.events=eventsHere.slice(-300);if(eventsHere.length>300||(aufzeichnung.omittedThrough!==null&&aufzeichnung.omittedThrough>=(frames.at(-1)?.at??start)))frame.contactTransitionsComplete=false;frames.push(frame);};
 for(let at=start;at<end;at+=step)add(at);add(end);
 return {version:1,source:'history',frames};
}

// Separate long-term Recorder read, only explicitly selected cumulative energy sensors.
// Official HA websocket API: recorder/get_statistics_metadata and statistics_during_period.
export async function requestHAEnergyStatistics(hass,thermalModel,bindings={},now=Date.now()){
 if(!admin(hass))throw Error('HA administrator required');
 if(!Number.isFinite(now)||!hass?.callWS||hass.connected===false||hass.connection?.connected===false)throw Error('HA-Statistik nicht verfügbar');
 const map=mapping(thermalModel,bindings),ende=Math.floor(now/3600000)*3600000,quellen=[];
 for(const [key,entity] of Object.entries(map.counters))if(entity)quellen.push({key,entity,room:null,label:energyCounters[key][2]});
 for(const d of map.consumers)if(d.counter)quellen.push({key:'consumer:'+d.id,entity:d.counter,room:d.room,label:d.label});
 return leseHaEnergieStatistik(hass,quellen,ende);
}
