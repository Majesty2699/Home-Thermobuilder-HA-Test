/* C20: shared read-only, whitelisted HA readings. No HA services or storage. */
const LiveData=(()=>{
 const domains={temperature:['sensor','climate'],outsideTemperature:['sensor','climate','weather'],humidity:['sensor'],contact:['binary_sensor'],running:['fan','switch','binary_sensor'],direction:['sensor']};
 const validEntity=(id,k)=>['temperature','outsideTemperature','humidity'].includes(k)?ThermischeMessquelle.entitaetGueltig(id,k):typeof id==='string'&&id.length<=255&&/^[a-z_]+\.[a-z0-9_]+$/.test(id)&&domains[k]?.includes(id.split('.')[0])&&!id.startsWith('sensor.thermobuilder_');
 const invalid=(reason,pruefgrund='daten')=>({status:'invalid',reason,value:null,pruefgrund}),unbound=()=>({status:'unbound',reason:'Nicht verknüpft',value:null}),valid=(value,at)=>({status:'valid',reason:'Verfügbar',value,at});
 function read(hass,id,kind,attribute,quelle=null,jetzt=Date.now()){
   const verbunden=hass?.connected!==false&&hass?.connection?.connected!==false,roh=hass?.states?.[id],zeitfehler=ThermischeMessquelle.liveZeitfehler(roh,jetzt);
   if(['temperature','outsideTemperature','humidity'].includes(kind)){const datensatz=zeitfehler?{state:'unavailable',zeitfehler:true}:roh,lesung=ThermischeMessquelle.lesen(id,datensatz,hass?.config?.unit_system?.temperature,{art:kind,attribut:attribute||'current_temperature',quelle,verbunden});const zeit=ThermischeMessquelle.zeitstempel(roh?.last_updated??roh?.last_changed);return lesung.status==='valid'?valid(lesung.value,Number.isFinite(zeit)?zeit:undefined):lesung;}
   if(!id)return unbound();
   if(!validEntity(id,kind))return invalid('Unpassender Entitätstyp');
   if(hass?.connected===false||hass?.connection?.connected===false)return invalid('HA-Verbindung unterbrochen','verbindung');
   const s=roh;if(!s)return invalid('Entität nicht vorhanden','verbindung');if(zeitfehler)return invalid(ThermischeMessquelle.zeitfehlerText);
   if(['unavailable','unknown'].includes(s.state))return invalid(s.state==='unavailable'?'Offline / unavailable':'Zustand unbekannt','verbindung');
   const raw=s.state;
   const stamp=Date.parse(s.last_updated||s.last_changed||'');const at=Number.isFinite(stamp)?stamp:undefined;
   if(kind==='contact'||kind==='running'){const offen=KontaktMessquelle.offen(raw);return offen!==null?valid(offen,at):invalid('Erwartet on/off');}
   if(kind==='direction')return ['supply','exhaust'].includes(raw)?valid(raw,at):invalid('Erwartet supply/exhaust');
   return invalid('Unpassender Messtyp');
 }
 function mapping(m){
   return {outsideSensor:m?.outsideSensor||'',rooms:[...(m?.rooms||[]).map(r=>({id:r.id,sensor:r.sensor,thermostat:r.thermostat,targetSensor:r.targetSensor,humiditySensor:r.humiditySensor})),...(m?.thermalZones||[]).filter(z=>z.mode==='sensor').map(z=>({id:z.id,sensor:z.sensor,profilUnabhaengig:true}))],components:(m?.components||[]).filter(c=>['window','balcony','door','ventilation'].includes(c.type)).map(c=>({id:c.id,type:c.type,contactSensor:c.contactSensor,...(c.panes?.some(p=>p.leaf)?{panes:c.panes.filter(p=>p.leaf).map(p=>({leaf:{id:p.leaf.id,contactSensor:p.leaf.contactSensor}}))}:{}),ventStatus:c.ventStatus,ventDirectionSensor:c.ventDirectionSensor,ventDirection:c.ventDirection,ventTempSensor:c.ventTempSensor}))};
 }
 const keyOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
 function mappedIds(m){
   // This compact mapping has the same explicit fields as collect(). Metadata
   // such as room IDs, labels and fixed ventilation directions is not a role.
   const ids=new Set(),add=(id,k)=>{if(validEntity(id,k))ids.add(id);};
   add(m?.outsideSensor,'outsideTemperature');
   for(const r of m?.rooms??[]){if(!keyOk(r?.id))continue;add(r.sensor,'temperature');add(r.thermostat,'temperature');add(r.targetSensor,'temperature');add(r.humiditySensor,'humidity');}
   for(const c of m?.components??[]){if(!keyOk(c?.id))continue;
     if(['window','balcony','door'].includes(c.type)){add(c.contactSensor,'contact');for(const p of c.panes??[])if(p.leaf&&keyOk(p.leaf.id))add(p.leaf.contactSensor,'contact');}
     else if(c.type==='ventilation'){add(c.ventStatus,'running');add(c.ventDirectionSensor,'direction');add(c.ventTempSensor,'temperature');}
   }
   return ids;
 }
 function collect(hass,m,kontaktProfil={},diagnosen={},zugeordneteEntitaeten=null){
   const jetzt=Date.now(),lesen=(id,kind,attribut,quelle)=>read(hass,id,kind,attribut,quelle,jetzt);
   // A null binding profile means the explicit attribute source is not known
   // yet. Only roles covered by the profile need to wait; outside temperature,
   // thermal-reference zones and the implicit climate target have no such override.
   const profilLesen=(id,kind,attribut,quelle,unabhaengig=false)=>id&&kontaktProfil===null&&!unabhaengig?{status:'pending',reason:'Sensorprofil wird geladen',value:null}:lesen(id,kind,attribut,quelle);
   const data={outside:null,temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null),components:Object.create(null),status:{outside:null,rooms:Object.create(null)},sampleTimes:{temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null)}};
   const erwartung=kontaktProfil?.expectationMode==='optional'?{expectationMode:'optional',expectedSensors:kontaktProfil.expectedSensors??[]}:{notIntended:kontaktProfil?.notIntended??[]};data.sensorErwartungen=erwartung;
   const optional=schluessel=>erwartung.expectationMode==='optional'?!erwartung.expectedSensors.includes(schluessel):erwartung.notIntended.includes(schluessel);
   const out=lesen(m?.outsideSensor,'outsideTemperature');data.outside=out.value;data.status.outside=out;
   for(const r of (Array.isArray(m?.rooms)?m.rooms.slice(0,200):[])){
     if(!keyOk(r?.id))continue;
     const quelle=feld=>kontaktProfil?.measurementSources?.['room|'+r.id+'|'+feld];
     const readings={temps:profilLesen(r.sensor,'temperature',undefined,quelle('sensor'),r.profilUnabhaengig===true),thermostats:profilLesen(r.thermostat,'temperature',undefined,quelle('thermostat')),targets:r.targetSensor?profilLesen(r.targetSensor,'temperature','temperature',quelle('targetSensor')):r.thermostat?.startsWith?.('climate.')?lesen(r.thermostat,'temperature','temperature'):unbound(),humidity:profilLesen(r.humiditySensor,'humidity',undefined,quelle('humiditySensor'))};
     for(const [k,field] of [['temps','sensor'],['thermostats','thermostat'],['targets','targetSensor'],['humidity','humiditySensor']])if(readings[k].status==='unbound'&&optional('room|'+r.id+'|'+field))readings[k]={...readings[k],reason:'Nicht vorgesehen',deviceAlert:'not-intended'};
     data.status.rooms[r.id]=readings;
     for(const [k,v] of Object.entries(readings)){data[k][r.id]=v.value;if(v.at!==undefined)data.sampleTimes[k][r.id]=v.at;}
   }
   for(const c of (Array.isArray(m?.components)?m.components.slice(0,800):[])){
     if(!keyOk(c?.id))continue;
     if(['window','balcony','door'].includes(c.type)){if(kontaktProfil===null){data.components[c.id]={status:'pending',reason:'Sensorprofil wird geladen'};continue;}const kontaktLesen=(entity,field)=>{const v=lesen(entity,'contact'),record=kontaktProfil?.contactPolarities?.['component|'+c.id+'|'+field];return v.status==='valid'&&KontaktMessquelle.polaritaetGueltig(record,entity)?{...v,value:KontaktMessquelle.polaritaetAnwenden(v.value,true)}:v;};const q=kontaktLesen(c.contactSensor,'contactSensor');const leaves=Object.fromEntries((c.panes??[]).filter(p=>p.leaf&&keyOk(p.leaf.id)).map(p=>{const v=kontaktLesen(p.leaf.contactSensor,'leaf:'+p.leaf.id);return [p.leaf.id,{status:v.status,open:v.status==='valid'?v.value:null,...(v.pruefgrund?{pruefgrund:v.pruefgrund,reason:v.reason}:{})}];}));data.components[c.id]={status:q.status,reason:q.reason,...(q.pruefgrund?{pruefgrund:q.pruefgrund}:{}),open:q.status==='valid'?q.value:undefined,...(Object.keys(leaves).length?{leaves}:{})};}
     else if(c.type==='ventilation'){
       const run=lesen(c.ventStatus,'running'),richtung=LueftungsMessquelle.richtung(!!c.ventDirectionSensor,c.ventDirectionSensor?lesen(c.ventDirectionSensor,'direction').value:null,c.ventDirection),temp=profilLesen(c.ventTempSensor,'temperature',undefined,kontaktProfil?.measurementSources?.['component|'+c.id+'|ventTempSensor']);
       const lufttemperatur=temp.status==='valid'&&temp.value< -50?invalid('Lufttemperatur außerhalb −50…80 °C'):temp;
       data.components[c.id]={status:run.status,reason:run.status==='valid'?'Betrieb verfügbar':run.reason,...(run.pruefgrund?{pruefgrund:run.pruefgrund}:{}),running:run.status==='valid'?run.value:undefined,...richtung,temperature:lufttemperatur.value,tempStatus:lufttemperatur.status};
     }
   }
   const zugeordnet=Object.fromEntries((Object.keys(diagnosen).length?[...(zugeordneteEntitaeten??mappedIds(m))]:[]).filter(id=>Array.isArray(diagnosen?.[id])&&diagnosen[id].length).map(id=>[id,diagnosen[id]]));if(Object.keys(zugeordnet).length)data.geraeteDiagnosen=zugeordnet;
   return data;
 }
 function candidates(hass){
   if(hass?.user?.is_admin!==true)return [];
   return Object.entries(hass.states||{}).filter(([id])=>Object.keys(domains).some(k=>validEntity(id,k))).sort(([a],[b])=>Number(b.startsWith('weather.'))-Number(a.startsWith('weather.'))).slice(0,4000).map(([id,s])=>({id,name:String(s?.attributes?.friendly_name||id).slice(0,120),unit:String((id.startsWith('weather.')?s?.attributes?.temperature_unit:s?.attributes?.unit_of_measurement)||'').slice(0,10),deviceClass:String(s?.attributes?.device_class||'').slice(0,40)}));
 }
 const assertMapping=ThermischeMessquelle.projektQuellenValidieren;
 function statusMarkup(s,label,esc){
   const status=s?.status??'unbound',color=status==='pending'||s?.deviceAlert==='not-intended'?'#8799a6':s?.deviceAlert==='warning'||s?.pruefgrund==='daten'?'#ffd16a':['invalid','unbound'].includes(status)?'#ff5368':'#7cdbad';
   return '<span style="color:'+color+'" title="'+esc(s?.reason||'Nicht verknüpft')+'">'+esc(label)+': '+esc(s?.reason||'Nicht verknüpft')+'</span>';
 }
 function roomStatus(live,r,esc){
   const s=live?.status?.rooms?.[r.id]||{};
   return [statusMarkup(live?.status?.outside,'Außen',esc),statusMarkup(s.temps,'Raum-Ist',esc),statusMarkup(s.thermostats,'Thermostat-Ist',esc),statusMarkup(s.targets,'Soll',esc),statusMarkup(s.humidity,'Feuchte',esc)].join(' · ');
 }
 return {validEntity,read,mapping,mappedIds,collect,candidates,assertMapping,statusMarkup,roomStatus};
})();