/** Ein gemeinsamer fachlicher Vertrag für die ausdrücklich zugeordnete
 * Außentemperatur. Keine Wahl einer Ersatzquelle, keine HA-Aufrufe, keine GUI. */
const AussenTemperaturQuelle=(()=>{
 const entitaetGueltig=entitaet=>typeof entitaet==='string'&&entitaet.length<=255&&/^(sensor|climate|weather)\.[a-z0-9_]+$/.test(entitaet)&&!entitaet.startsWith('sensor.thermobuilder_');
 const ergebnis=(status,reason,value=null,pruefgrund)=>({status,reason,value,...(pruefgrund?{pruefgrund}:{})});
 function lesen(entitaet,datensatz,temperaturEinheit,{verbunden=true}={}){
  if(!entitaet)return ergebnis('unbound','Nicht verknüpft');
  if(!entitaetGueltig(entitaet))return ergebnis('invalid','Unpassender Entitätstyp',null,'daten');
  if(!verbunden)return ergebnis('invalid','HA-Verbindung unterbrochen',null,'verbindung');
  if(!datensatz)return ergebnis('invalid','Entität nicht vorhanden',null,'verbindung');
  if(['unavailable','offline','unknown',''].includes(datensatz.state))return ergebnis('invalid',['unavailable','offline'].includes(datensatz.state)?'Offline / unavailable':'Zustand unbekannt',null,'verbindung');
  const attribute=datensatz.attributes??{},wetter=entitaet.startsWith('weather.'),klima=entitaet.startsWith('climate.');
  const rohwert=wetter?attribute.temperature:klima?attribute.current_temperature:datensatz.state;
  const einheit=wetter?attribute.temperature_unit:klima?(attribute.temperature_unit??attribute.unit_of_measurement??temperaturEinheit):attribute.unit_of_measurement;
  const zahl=typeof rohwert==='number'?rohwert:typeof rohwert==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(rohwert.trim())?Number(rohwert):NaN;
  if(!Number.isFinite(zahl))return ergebnis('invalid','Messwert fehlt oder ist keine Zahl',null,'daten');
  let celsius;
  if(['°F','F','fahrenheit'].includes(einheit))celsius=(zahl-32)*5/9;
  else if(['°C','C','celsius'].includes(einheit))celsius=zahl;
  else return ergebnis('invalid','Temperatureinheit fehlt oder ist unplausibel',null,'daten');
  if(celsius< -80||celsius>80)return ergebnis('invalid','Temperatur außerhalb −80…80 °C',null,'daten');
  return ergebnis('valid','Verfügbar',celsius);
 }
 return Object.freeze({lesen,entitaetGueltig});
})();

/* C20: shared read-only, whitelisted HA readings. No HA services or storage. */
const LiveData=(()=>{
 const domains={temperature:['sensor','climate'],outsideTemperature:['sensor','climate','weather'],humidity:['sensor'],contact:['binary_sensor'],running:['fan','switch','binary_sensor'],direction:['sensor']};
 const validEntity=(id,k)=>k==='outsideTemperature'?AussenTemperaturQuelle.entitaetGueltig(id):typeof id==='string'&&id.length<=255&&/^[a-z_]+\.[a-z0-9_]+$/.test(id)&&domains[k]?.includes(id.split('.')[0])&&!id.startsWith('sensor.thermobuilder_');
 const invalid=(reason,pruefgrund='daten')=>({status:'invalid',reason,value:null,pruefgrund}),unbound=()=>({status:'unbound',reason:'Nicht verknüpft',value:null}),valid=(value,at)=>({status:'valid',reason:'Verfügbar',value,at});
 const numeric=x=>typeof x==='number'?x:typeof x==='string'&&x.trim()&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(x.trim())?Number(x):NaN;
 function read(hass,id,kind,attribute){
   if(kind==='outsideTemperature'){const lesung=AussenTemperaturQuelle.lesen(id,hass?.states?.[id],hass?.config?.unit_system?.temperature,{verbunden:hass?.connected!==false&&hass?.connection?.connected!==false});const zeit=Date.parse(hass?.states?.[id]?.last_updated||hass?.states?.[id]?.last_changed||'');return lesung.status==='valid'?valid(lesung.value,Number.isFinite(zeit)?zeit:undefined):lesung;}
   if(!id)return unbound();
   if(!validEntity(id,kind))return invalid('Unpassender Entitätstyp');
   if(hass?.connected===false||hass?.connection?.connected===false)return invalid('HA-Verbindung unterbrochen','verbindung');
   const s=hass?.states?.[id];if(!s)return invalid('Entität nicht vorhanden','verbindung');
   if(['unavailable','unknown'].includes(s.state))return invalid(s.state==='unavailable'?'Offline / unavailable':'Zustand unbekannt','verbindung');
   const a=s.attributes??{},climate=id.startsWith('climate.'),temperatur=kind==='temperature',raw=climate&&temperatur?a[attribute||'current_temperature']:s.state;
   const stamp=Date.parse(s.last_updated||s.last_changed||'');const at=Number.isFinite(stamp)?stamp:undefined;
   if(kind==='contact'||kind==='running')return ['on','off'].includes(raw)?valid(raw==='on',at):invalid('Erwartet on/off');
   if(kind==='direction')return ['supply','exhaust'].includes(raw)?valid(raw,at):invalid('Erwartet supply/exhaust');
   let n=numeric(raw);if(!Number.isFinite(n))return invalid('Messwert fehlt oder ist keine Zahl');
   const unit=a.unit_of_measurement||(climate?hass?.config?.unit_system?.temperature:null);
   if(temperatur){
     if(['°F','F'].includes(unit))n=(n-32)*5/9;else if(!['°C','C'].includes(unit))return invalid('Temperatureinheit fehlt oder ist unplausibel');
     if(n< -80||n>80)return invalid('Temperatur außerhalb −80…80 °C');
   }else if(unit!=='%'||n<0||n>100)return invalid('Luftfeuchte außerhalb 0…100 % oder falsche Einheit');
   return valid(n,at);
 }
 function mapping(m){
   return {outsideSensor:m?.outsideSensor||'',rooms:[...(m?.rooms||[]).map(r=>({id:r.id,sensor:r.sensor,thermostat:r.thermostat,targetSensor:r.targetSensor,humiditySensor:r.humiditySensor})),...(m?.thermalZones||[]).filter(z=>z.mode==='sensor').map(z=>({id:z.id,sensor:z.sensor}))],components:(m?.components||[]).filter(c=>['window','balcony','door','ventilation'].includes(c.type)).map(c=>({id:c.id,type:c.type,contactSensor:c.contactSensor,...(c.panes?.some(p=>p.leaf)?{panes:c.panes.filter(p=>p.leaf).map(p=>({leaf:{id:p.leaf.id,contactSensor:p.leaf.contactSensor}}))}:{}),ventStatus:c.ventStatus,ventDirectionSensor:c.ventDirectionSensor,ventDirection:c.ventDirection,ventTempSensor:c.ventTempSensor}))};
 }
 const keyOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
 function mappedIds(m){const ids=new Set(),scan=obj=>{if(typeof obj==='string'&&Object.keys(domains).some(k=>validEntity(obj,k)))ids.add(obj);else if(obj&&typeof obj==='object')Object.values(obj).forEach(scan);};scan(m);return ids;}
 function collect(hass,m,kontaktProfil={},diagnosen={}){
   const data={outside:null,temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null),components:Object.create(null),status:{outside:null,rooms:Object.create(null)},sampleTimes:{temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null)}};
   const erwartung=kontaktProfil?.expectationMode==='optional'?{expectationMode:'optional',expectedSensors:kontaktProfil.expectedSensors??[]}:{notIntended:kontaktProfil?.notIntended??[]};data.sensorErwartungen=erwartung;
   const optional=schluessel=>erwartung.expectationMode==='optional'?!erwartung.expectedSensors.includes(schluessel):erwartung.notIntended.includes(schluessel);
   const out=read(hass,m?.outsideSensor,'outsideTemperature');data.outside=out.value;data.status.outside=out;
   for(const r of (Array.isArray(m?.rooms)?m.rooms.slice(0,200):[])){
     if(!keyOk(r?.id))continue;
     const readings={temps:read(hass,r.sensor,'temperature'),thermostats:read(hass,r.thermostat,'temperature'),targets:r.targetSensor?read(hass,r.targetSensor,'temperature','temperature'):r.thermostat?.startsWith?.('climate.')?read(hass,r.thermostat,'temperature','temperature'):unbound(),humidity:read(hass,r.humiditySensor,'humidity')};
     for(const [k,field] of [['temps','sensor'],['thermostats','thermostat'],['targets','targetSensor'],['humidity','humiditySensor']])if(readings[k].status==='unbound'&&optional('room|'+r.id+'|'+field))readings[k]={...readings[k],reason:'Nicht vorgesehen',deviceAlert:'not-intended'};
     data.status.rooms[r.id]=readings;
     for(const [k,v] of Object.entries(readings)){data[k][r.id]=v.value;if(v.at!==undefined)data.sampleTimes[k][r.id]=v.at;}
   }
   for(const c of (Array.isArray(m?.components)?m.components.slice(0,800):[])){
     if(!keyOk(c?.id))continue;
     if(['window','balcony','door'].includes(c.type)){if(kontaktProfil===null){data.components[c.id]={status:'pending',reason:'Sensorprofil wird geladen'};continue;}const kontaktLesen=(entity,field)=>{const v=read(hass,entity,'contact'),record=kontaktProfil?.contactPolarities?.['component|'+c.id+'|'+field];return v.status==='valid'&&record?.entitaet===entity&&record.invertiert===true?{...v,value:!v.value}:v;};const q=kontaktLesen(c.contactSensor,'contactSensor');const leaves=Object.fromEntries((c.panes??[]).filter(p=>p.leaf&&keyOk(p.leaf.id)).map(p=>{const v=kontaktLesen(p.leaf.contactSensor,'leaf:'+p.leaf.id);return [p.leaf.id,{status:v.status,open:v.status==='valid'?v.value:null,...(v.pruefgrund?{pruefgrund:v.pruefgrund,reason:v.reason}:{})}];}));data.components[c.id]={status:q.status,reason:q.reason,...(q.pruefgrund?{pruefgrund:q.pruefgrund}:{}),open:q.status==='valid'?q.value:undefined,...(Object.keys(leaves).length?{leaves}:{})};}
     else if(c.type==='ventilation'){
       const run=read(hass,c.ventStatus,'running'),dir=c.ventDirectionSensor?read(hass,c.ventDirectionSensor,'direction'):valid(['supply','exhaust'].includes(c.ventDirection)?c.ventDirection:null),temp=read(hass,c.ventTempSensor,'temperature');
       const lufttemperatur=temp.status==='valid'&&temp.value< -50?invalid('Lufttemperatur außerhalb −50…80 °C'):temp;
       data.components[c.id]={status:run.status,reason:run.status==='valid'?'Betrieb verfügbar':run.reason,...(run.pruefgrund?{pruefgrund:run.pruefgrund}:{}),running:run.status==='valid'?run.value:undefined,direction:dir.status==='valid'?dir.value:null,directionStatus:dir.status,temperature:lufttemperatur.value,tempStatus:lufttemperatur.status};
     }
   }
   const zugeordnet=Object.fromEntries([...mappedIds(m)].filter(id=>Array.isArray(diagnosen?.[id])&&diagnosen[id].length).map(id=>[id,diagnosen[id]]));if(Object.keys(zugeordnet).length)data.geraeteDiagnosen=zugeordnet;
   return data;
 }
 function candidates(hass){
   if(hass?.user?.is_admin!==true)return [];
   return Object.entries(hass.states||{}).filter(([id])=>Object.keys(domains).some(k=>validEntity(id,k))).sort(([a],[b])=>Number(b.startsWith('weather.'))-Number(a.startsWith('weather.'))).slice(0,4000).map(([id,s])=>({id,name:String(s?.attributes?.friendly_name||id).slice(0,120),unit:String((id.startsWith('weather.')?s?.attributes?.temperature_unit:s?.attributes?.unit_of_measurement)||'').slice(0,10),deviceClass:String(s?.attributes?.device_class||'').slice(0,40)}));
 }
 function assertMapping(model){
   const check=(v,k)=>{if(v!==undefined&&v!==''&&!validEntity(v,k))throw Error('Ungültige HA-Entität ('+k+').');};
   check(model.outsideSensor,'outsideTemperature');
   for(const r of model.rooms){check(r.sensor,'temperature');check(r.thermostat,'temperature');check(r.targetSensor,'temperature');check(r.humiditySensor,'humidity');}
 }
 function statusMarkup(s,label,esc){
   const status=s?.status??'unbound',color=s?.deviceAlert==='not-intended'?'#8799a6':s?.deviceAlert==='warning'||s?.pruefgrund==='daten'?'#ffd16a':['invalid','unbound'].includes(status)?'#ff5368':'#7cdbad';
   return '<span style="color:'+color+'" title="'+esc(s?.reason||'Nicht verknüpft')+'">'+esc(label)+': '+esc(s?.reason||'Nicht verknüpft')+'</span>';
 }
 function roomStatus(live,r,esc){
   const s=live?.status?.rooms?.[r.id]||{};
   return [statusMarkup(live?.status?.outside,'Außen',esc),statusMarkup(s.temps,'Raum-Ist',esc),statusMarkup(s.thermostats,'Thermostat-Ist',esc),statusMarkup(s.targets,'Soll',esc),statusMarkup(s.humidity,'Feuchte',esc)].join(' · ');
 }
 return {validEntity,read,mapping,mappedIds,collect,candidates,assertMapping,statusMarkup,roomStatus};
})();
export {LiveData};
