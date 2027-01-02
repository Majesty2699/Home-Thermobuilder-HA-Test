/* Datenmodell: validierte Archivmessungen und zeitliche Abfrage. Keine DOM-, API- oder Speicherabhängigkeit. */
import {gueltigeLichtfarbe,messwertEinheiten} from '../shared/messwerte.mjs?v=1.2.7';
import {energyCounters as counterTypes,einzelverbraucherSensorenEindeutig} from '../shared/energie-zaehlerrollen.mjs?v=1.2.7';
// Independent, read-only timeline. No network, HA calls, or storage.
export const DAY_MS=86_400_000, MAX_GAP_MS=15*60_000;
const maxFrames=2880, maxBytes=8*1024*1024;
const rec=(v,n)=>{if(v===undefined||v===null)return {};if(typeof v!=='object'||Array.isArray(v))throw Error(n+' must be an object');return v;};
const str=(v,n=120)=>{if(v===null||v===undefined)return null;if(typeof v!=='string'||v.length>n)throw Error('Invalid text');return v;};
const id=(v)=>{if(typeof v!=='string'||!/^[A-Za-z0-9._:-]{1,120}$/.test(v)||['__proto__','prototype','constructor'].includes(v))throw Error('Invalid identifier');return v;};
const num=(v,min,max)=>{if(v===undefined||v===null)return null;if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Invalid numeric reading');return v;};
const temp=v=>num(v,-80,80);
const stamp=(v,limit)=>{if(!Number.isSafeInteger(v)||v<0||v>limit)throw Error('Invalid or future timestamp');return v;};
const bool=v=>{if(v===undefined||v===null)return null;if(typeof v!=='boolean')throw Error('Invalid boolean');return v;};
const choice=(v,values)=>{if(v===undefined||v===null)return null;if(!values.includes(v))throw Error('Invalid option');return v;};
const map=(v,f,max=200)=>{const a=Object.entries(rec(v,'Readings'));if(a.length>max)throw Error('Too many readings');return Object.fromEntries(a.map(([k,x])=>[id(k),f(x)]));};
const array=(v,f,max)=>{if(v===undefined||v===null)return [];if(!Array.isArray(v)||v.length>max)throw Error('Invalid list size');return v.map(f);};
const status=v=>choice(v,['valid','invalid','unbound','unknown','unavailable']);
const scalar=v=>v===undefined||v===null?null:typeof v==='string'?str(v):typeof v==='boolean'?v:num(v,-1e9,1e9);
const timeOfDay=v=>{if(v==null)return null;if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error('Invalid schedule time');return v;};
const pruefgrund=v=>v==null?{}:{pruefgrund:choice(v,['daten','verbindung'])};
function reading(v){v=rec(v,'Status');const out={status:status(v.status),reason:str(v.reason,180),value:scalar(v.value),...pruefgrund(v.pruefgrund)};return out;}
function component(v){v=rec(v,'Component');return {status:status(v.status),reason:str(v.reason,180),...pruefgrund(v.pruefgrund),open:bool(v.open),running:bool(v.running),direction:choice(v.direction,['supply','exhaust']),...(v.directionStatus!=null?{directionStatus:status(v.directionStatus)}:{}),temperature:temp(v.temperature),tempStatus:status(v.tempStatus),...(v.leaves!=null?{leaves:map(v.leaves,q=>{q=rec(q,'Leaf reading');const st=status(q.status),open=bool(q.open);if(st==='valid'&&open===null||st!=='valid'&&open!==null)throw Error('Invalid leaf reading');return {status:st,open,...pruefgrund(q.pruefgrund),...(q.reason!=null?{reason:str(q.reason,180)}:{})};},24)}:{})};}
function heizkoerperQuellen(v){
 const quellen=rec(v,'Radiator sources'),felder=['supply','return','flowRate','roomTemp'];
 if(Object.keys(quellen).some(key=>!felder.includes(key)))throw Error('Invalid radiator source role');
 return Object.fromEntries(felder.map(feld=>{
   if(quellen[feld]==null)return [feld,null];
   const quelle=rec(quellen[feld],'Radiator source'),erlaubteEinheiten=feld==='flowRate'?messwertEinheiten.volumenstrom:messwertEinheiten.temperatur,domain=feld==='roomTemp'?/^(sensor|climate)\.[a-z0-9_]+$/:/^sensor\.[a-z0-9_]+$/;
   if(Object.keys(quelle).sort().join(',')!=='attribute,entity,unit'||typeof quelle.entity!=='string'||quelle.entity.length>250||!domain.test(quelle.entity)||quelle.entity.startsWith('sensor.thermobuilder_')||typeof quelle.attribute!=='string'||quelle.attribute&&!/^[A-Za-z0-9_]{1,64}$/.test(quelle.attribute)||['__proto__','constructor','prototype'].includes(quelle.attribute)||quelle.unit!==null&&!erlaubteEinheiten.includes(quelle.unit))throw Error('Invalid radiator source');
   return [feld,{entity:quelle.entity,attribute:quelle.attribute,unit:quelle.unit}];
 }));
}
function radiatorReading(v){
 v=rec(v,'Radiator reading');const allowed=['climate','temperature','valvePosition','supply','return','flowRate'];if(Object.keys(v).some(k=>!allowed.includes(k)))throw Error('Unknown radiator reading');
 const reading=(q,min,max)=>{q=rec(q,'Radiator sensor');const st=choice(q.status,['valid','invalid','unbound']);const value=num(q.value,min,max);if(value!==null&&st!=='valid')throw Error('Invalid radiator reading status');return {status:st??'unbound',value};};
 const c=rec(v.climate,'Radiator climate'),st=choice(c.status,['valid','invalid','unbound'])??'unbound',mode=choice(c.mode,['off','heat','cool','heat_cool','auto','dry','fan_only']),activity=choice(c.activity,['off','heating','cooling','idle','drying','fan','preheating','defrosting']),currentTempC=temp(c.currentTempC),targetTempC=temp(c.targetTempC);
 if(st!=='valid'&&(mode!==null||activity!==null||currentTempC!==null||targetTempC!==null))throw Error('Invalid radiator climate status');
 return {climate:{status:st,mode,activity,currentTempC,targetTempC},temperature:reading(v.temperature,-80,120),valvePosition:reading(v.valvePosition,0,100),supply:reading(v.supply,-80,180),return:reading(v.return,-80,180),flowRate:reading(v.flowRate,0,10000)};
}
function normalisiereEreignisZiel(rohwert){const ziel=rec(rohwert,'Event target'),kind=choice(ziel.kind,['component','marker']);if(!kind)throw Error('Invalid event target');return {kind,id:id(ziel.id)};}
function normalisiereKontaktEreignis(rohwert){
 const kontakt=rec(rohwert,'Kontaktzustand'),zustand=choice(kontakt.status,['valid','invalid']),open=bool(kontakt.open);
 if(!zustand||(zustand==='valid')!==(open!==null))throw Error('Invalid contact event');
 return {componentId:id(kontakt.componentId),leafId:kontakt.leafId==null?null:id(kontakt.leafId),status:zustand,open};
}
const diskreteZustaende={light:['on','off'],cover:['open','closed','opening','closing','stopped'],climate:['off','heat','cool','heat_cool','auto','dry','fan_only'],fan:['on','off'],switch:['on','off']};
function diskreterWechselNormalisieren(rohwert){
 const wechsel=rec(rohwert,'Discrete event');
 if(Object.keys(wechsel).some(key=>!['geraet','marker','lueftung'].includes(key)))throw Error('Invalid discrete event');
 const ausgabe={};
 if(wechsel.geraet!=null){
   const geraet=rec(wechsel.geraet,'Device event'),kind=choice(geraet.kind,Object.keys(diskreteZustaende));
   if(!kind||Object.keys(geraet).some(key=>!['id','kind','state','activity','position','brightness','lightColor','lightKelvin'].includes(key)))throw Error('Invalid device event');
   const state=choice(geraet.state,diskreteZustaende[kind]),activity=choice(geraet.activity,['off','heating','cooling','idle','drying','fan','preheating','defrosting']),position=num(geraet.position,0,100),brightness=num(geraet.brightness,0,100);
   if(activity!==null&&(kind!=='climate'||state===null)||position!==null&&(kind!=='cover'||state===null)||brightness!==null&&(kind!=='light'||state!=='on'))throw Error('Invalid device event reading');
   ausgabe.geraet={id:id(geraet.id),kind,state,activity,position,brightness,...lichtdetailsNormalisieren(geraet)};
 }
 if(wechsel.marker!=null){
   const marker=rec(wechsel.marker,'Marker event'),kind=choice(marker.kind,Object.keys(diskreteZustaende)),zustand=choice(marker.status,['valid','invalid']),coverPosition=num(marker.coverPosition,0,100);
   if(!kind||!zustand||Object.keys(marker).some(key=>!['id','kind','status','reading','lightOn','lightColor','lightKelvin','coverPosition'].includes(key))||coverPosition!==null&&(kind!=='cover'||zustand!=='valid')||ausgabe.geraet&&ausgabe.geraet.kind!==kind)throw Error('Invalid marker event');
   const licht=lichtdetailsNormalisieren(marker,true);
   if(kind==='light'&&zustand==='valid'&&typeof licht.lightOn!=='boolean')throw Error('Invalid marker light event');
   if(kind==='light'&&ausgabe.geraet&&zustand==='valid'&&(licht.lightOn!==(ausgabe.geraet.state==='on')||licht.lightColor!==ausgabe.geraet.lightColor||licht.lightKelvin!==ausgabe.geraet.lightKelvin))throw Error('Conflicting light event');
   ausgabe.marker={id:id(marker.id),kind,status:zustand,reading:str(marker.reading,120),...licht,...(kind==='cover'?{coverPosition}:{})};
 }
 if(wechsel.lueftung!=null){
   const lueftung=rec(wechsel.lueftung,'Ventilation event'),art=choice(lueftung.art,['betrieb','richtung']);
   if(art==='betrieb'){
     const zustand=choice(lueftung.status,['valid','invalid']),running=bool(lueftung.running);
     if(!zustand||(zustand==='valid')!==(running!==null)||Object.keys(lueftung).some(key=>!['id','art','status','running'].includes(key)))throw Error('Invalid ventilation operation event');
     ausgabe.lueftung={id:id(lueftung.id),art,status:zustand,running};
   }else if(art==='richtung'){
     const directionStatus=choice(lueftung.directionStatus,['valid','invalid']),direction=choice(lueftung.direction,['supply','exhaust']);
     if(!directionStatus||(directionStatus==='valid')!==(direction!==null)||Object.keys(lueftung).some(key=>!['id','art','directionStatus','direction'].includes(key)))throw Error('Invalid ventilation direction event');
     ausgabe.lueftung={id:id(lueftung.id),art,directionStatus,direction};
   }else throw Error('Invalid ventilation event kind');
 }
 if(!Object.keys(ausgabe).length)throw Error('Empty discrete event');
 return ausgabe;
}
/** Apply only recorded discrete state changes before the selected time. Numeric
 * temperature, energy and other measurement values retain the sampled time. */
function zustandsEreignisseAnwenden(vorher,nachher,zeitpunkt){
 if(!nachher||nachher.at-vorher.at>MAX_GAP_MS||nachher.contactTransitionsComplete===false)return vorher;
 const ereignisse=(nachher.events??[]).filter(ereignis=>(ereignis.kontakt||ereignis.wechsel)&&ereignis.at>vorher.at&&ereignis.at<=zeitpunkt).sort((a,b)=>a.at-b.at);
 if(!ereignisse.length)return vorher;
 const komponenten={...vorher.live.components},geraete=[...(vorher.devices??[])],marker=[...(vorher.markers??[])];
 for(const {kontakt,wechsel,ziel,room} of ereignisse){
   if(kontakt){
     const alt=komponenten[kontakt.componentId];
     if(!alt)continue;
     if(kontakt.leafId!==null){
       if(!Object.hasOwn(alt.leaves??{},kontakt.leafId))continue;
       komponenten[kontakt.componentId]={...alt,leaves:{...alt.leaves,[kontakt.leafId]:{status:kontakt.status,open:kontakt.open}}};
     }else komponenten[kontakt.componentId]={...alt,status:kontakt.status,open:kontakt.open,reason:null};
   }
   if(!wechsel)continue;
   if(wechsel.geraet){
     const patch=wechsel.geraet,index=geraete.findIndex(eintrag=>eintrag.id===patch.id&&eintrag.kind===patch.kind&&eintrag.room===room);
     if(index>=0){const {lightColor,lightKelvin,...alt}=geraete[index];geraete[index]={...alt,...patch};}
   }
   if(wechsel.marker&&ziel?.kind==='marker'&&ziel.id===wechsel.marker.id){
     const patch=wechsel.marker,index=marker.findIndex(eintrag=>eintrag.id===patch.id&&eintrag.kind===patch.kind&&eintrag.room===room);
     if(index>=0){const {lightOn,lightColor,lightKelvin,coverPosition,...alt}=marker[index];const {coverPosition:neuPosition,...daten}=patch;marker[index]={...alt,...daten,...(alt.coverOpenings?{coverPosition:neuPosition??null}:{})};}
   }
   if(wechsel.lueftung&&ziel?.kind==='component'&&ziel.id===wechsel.lueftung.id){
     const {id:bauteilId,art,...daten}=wechsel.lueftung,alt=komponenten[bauteilId];
     if(alt&&alt.open==null&&alt.leaves==null)komponenten[bauteilId]={...alt,...daten,...(art==='betrieb'?{reason:null}:{})};
   }
 }
 return {...vorher,live:{...vorher.live,components:komponenten},devices:geraete,markers:marker};
}
// Device diagnostics are current observations, not recorder measurements.
// Keep them on the live frame only, with bounded and validated values.
export function liveDiagnosen(frame,normalisiert){
 const entitaetOk=wert=>typeof wert==='string'&&/^[a-z_]+\.[a-z0-9_]{1,248}$/.test(wert)&&wert.length<=250&&!wert.startsWith('sensor.thermobuilder_');
 const liste=werte=>(Array.isArray(werte)?werte.slice(0,12):[]).filter(wert=>wert&&['offline','warning'].includes(wert.art)&&typeof wert.text==='string'&&wert.text.length<=120&&entitaetOk(wert.entitaet)).map(wert=>({art:wert.art,text:wert.text,entitaet:wert.entitaet}));
 const diagnosen=Object.fromEntries(Object.entries(frame?.live?.geraeteDiagnosen??{}).slice(0,480).filter(([id])=>entitaetOk(id)).map(([id,werte])=>[id,liste(werte)]).filter(([,werte])=>werte.length));
 if(Object.keys(diagnosen).length)normalisiert.live.geraeteDiagnosen=diagnosen;
 for(const marker of normalisiert.markers??[]){const roh=frame.markers?.find(wert=>wert.id===marker.id),werte=liste(roh?.diagnosen);if(werte.length)marker.diagnosen=werte;}
}
// Older archives have no colour readings; unknown stays unknown. Reject fabricated values and contradictory states.
function lichtdetailsNormalisieren(wert,marker=false){
 const hatAn=marker&&wert.lightOn!=null,hatFarbe=wert.lightColor!=null,hatKelvin=wert.lightKelvin!=null;
 if(!hatAn&&!hatFarbe&&!hatKelvin)return {};
 if(wert.kind!=='light'||marker&&wert.status!=='valid')throw Error('Invalid light reading');
 const an=marker?bool(wert.lightOn):wert.state==='on',farbe=hatFarbe?gueltigeLichtfarbe(wert.lightColor):null,kelvin=hatKelvin?num(wert.lightKelvin,1000,40000):null;
 if(hatFarbe&&!farbe||(hatFarbe||hatKelvin)&&an!==true)throw Error('Invalid light colour or state');
 return {...(hatAn?{lightOn:an}:{}),...(hatFarbe?{lightColor:farbe}:{}),...(hatKelvin?{lightKelvin:kelvin}:{})};
}
function zeitplanInfoValidieren(geraet,at){
 if(geraet.kind!=='schedule'&&geraet.kind!=='automation'){
   if(geraet.nextChangeAt!=null||geraet.lastTriggeredAt!=null||geraet.runningCount!=null)throw Error('Invalid schedule device kind');
   return {};
 }
 const zustand=choice(geraet.state,['on','off']);
 if(geraet.kind==='schedule'){
   const zeit=geraet.nextChangeAt==null?null:stamp(geraet.nextChangeAt,at+8*DAY_MS);
   if(geraet.lastTriggeredAt!=null||geraet.runningCount!=null||zeit!==null&&(!zustand||zeit<at))throw Error('Invalid schedule next change');
   return {nextChangeAt:zeit};
 }
 const letzte=geraet.lastTriggeredAt==null?null:stamp(geraet.lastTriggeredAt,at),laeufe=num(geraet.runningCount,0,10000);
 if(geraet.nextChangeAt!=null||laeufe!==null&&!Number.isSafeInteger(laeufe)||!zustand&&(letzte!==null||laeufe!==null))throw Error('Invalid automation activity');
 return {lastTriggeredAt:letzte,runningCount:laeufe};
}
export function normalisiereZeitaufnahme(f,now){
 f=rec(f,'Frame');const at=stamp(f.at,now),l=rec(f.live,'Live'),s=rec(l.status,'Status'),st=rec(l.sampleTimes,'Sample times'),e=rec(f.energy,'Energy'),w=rec(f.weather,'Weather');
 const energy={solarW:num(e.solarW,0,1e9),gridW:num(e.gridW,-1e9,1e9),batteryW:num(e.batteryW,-1e9,1e9),houseW:num(e.houseW,0,1e9),priceEurKWh:num(e.priceEurKWh,-1e4,1e4)};
 const counterInput=rec(f.energyCounters,'Energy counters'),energyCounters={};
 for(const k of Object.keys(counterTypes)){if(counterInput[k]==null)continue;const c=rec(counterInput[k],'Energy counter');if(typeof c.entity!=='string'||!/^sensor\.[a-z0-9_]{1,248}$/.test(c.entity))throw Error('Invalid energy counter entity');energyCounters[k]={entity:c.entity,value:num(c.value,0,1e12)};}
 const sensorId=v=>{if(typeof v!=='string'||!/^sensor\.[a-z0-9_]{1,248}$/.test(v))throw Error('Invalid energy sensor entity');return v;};
 const consumerIds=new Set(),energyConsumers=array(f.energyConsumers,v=>{v=rec(v,'Consumer');const key=id(v.id);if(consumerIds.has(key))throw Error('Duplicate consumer ID');consumerIds.add(key);const counter=v.counter==null?null:rec(v.counter,'Consumer counter');return {id:key,room:id(v.room),label:str(v.label,120),powerEntity:v.powerEntity==null?null:sensorId(v.powerEntity),powerW:v.powerEntity==null?null:num(v.powerW,0,1e9),counter:counter==null?null:{entity:sensorId(counter.entity),value:num(counter.value,0,1e12)}};},40);
 if(!einzelverbraucherSensorenEindeutig(energyConsumers.map(d=>[d.powerEntity,d.counter?.entity])))throw Error('Ein Energie- oder Leistungssensor darf nur einem Einzelverbraucher zugeordnet werden.');
 const markerIds=new Set(),covered=new Set(),markers=array(f.markers,v=>{v=rec(v,'Marker');const key=id(v.id);if(markerIds.has(key))throw Error('Duplicate marker ID');markerIds.add(key);if(!Array.isArray(v.positionCm)||v.positionCm.length!==3||v.positionCm.some(n=>!Number.isSafeInteger(n)||n<0||n>100000))throw Error('Invalid marker position');return {id:key,room:id(v.room),kind:choice(v.kind,['light','sensor','switch','fan','cover','window','door','climate','consumer']),label:str(v.label,120),positionCm:v.positionCm.slice(),status:status(v.status),reading:str(v.reading,120),placementValid:bool(v.placementValid),...lichtdetailsNormalisieren(v,true),...(v.coverOpenings!=null?(()=>{if(v.kind!=='cover'||!Array.isArray(v.coverOpenings)||!v.coverOpenings.length||v.coverOpenings.length>16)throw Error('Invalid cover targets');const ids=v.coverOpenings.map(id);if(ids.some(k=>covered.has(k)||!covered.add(k)))throw Error('Duplicate cover target');const p=num(v.coverPosition,0,100);if(p!==null&&v.status!=='valid')throw Error('Invalid cover reading');return {coverOpenings:ids,coverPosition:p};})():{})};},80);
 const messrollenIds=new Set(),customMeasurements=array(f.customMeasurements,roh=>{const rolle=rec(roh,'Free measurement'),key=id(rolle.id),scope=choice(rolle.scope,['building','room','component']),zustand=choice(rolle.status,['valid','invalid','unbound']);if(messrollenIds.has(key)||!scope||!zustand)throw Error('Invalid free measurement');messrollenIds.add(key);const object=scope==='building'?'':id(rolle.object),room=scope==='building'?null:rolle.room==null?null:id(rolle.room),entity=rolle.entity??'',label=str(rolle.label,80),unit=str(rolle.unit,24)??'',value=num(rolle.value,-Infinity,Infinity);if(scope==='building'&&(rolle.object!==''||rolle.room!=null)||scope==='room'&&room!==object||typeof entity!=='string'||entity&&(!/^(sensor|number|climate)\.[a-z0-9_]+$/.test(entity)||entity.length>250||entity.startsWith('sensor.thermobuilder_'))||!label?.trim()||(zustand==='valid')!==(value!==null)||(zustand==='unbound')!==!entity)throw Error('Invalid free measurement');return {id:key,scope,object,room,label,entity,value,unit,status:zustand};},80);
 const live={outside:temp(l.outside),temps:map(l.temps,temp),thermostats:map(l.thermostats,temp),targets:map(l.targets,temp),humidity:map(l.humidity,v=>num(v,0,100)),components:map(l.components,component,800),status:{outside:s.outside==null?null:reading(s.outside),rooms:map(s.rooms,v=>{v=rec(v,'Room status');return Object.fromEntries(['temps','thermostats','targets','humidity'].map(k=>[k,v[k]==null?null:reading(v[k])]));})},sampleTimes:Object.fromEntries(['temps','thermostats','targets','humidity'].map(k=>[k,map(st[k],v=>v==null?null:stamp(v,at))]))};
 return {at,live,co2:map(f.co2,v=>num(v,0,100000)),energy,energyCounters,energyConsumers,markers,...(f.customMeasurements!=null?{customMeasurements}:{}),...(f.radiators!=null?{radiators:map(f.radiators,radiatorReading,200)}:{}),...(f.radiatorSources!=null?{radiatorSources:map(f.radiatorSources,heizkoerperQuellen,200)}:{}),weather:{condition:str(w.condition,100),temperature:temp(w.temperature),sunElevation:num(w.sunElevation,-90,90),...(w.sunAzimuth!=null?{sunAzimuth:num(w.sunAzimuth,0,360)}:{}),...(w.cloudCoverage!=null?{cloudCoverage:num(w.cloudCoverage,0,100)}:{})},devices:array(f.devices,v=>{v=rec(v,'Device');return {id:id(v.id),room:v.room==null?null:id(v.room),kind:str(v.kind,60),label:str(v.label),state:scalar(v.state),...(v.kind==='sensor'&&v.unit!=null?{unit:str(v.unit,24)}:{}),activity:str(v.activity,40),position:num(v.position,0,100),brightness:num(v.brightness,0,100),...lichtdetailsNormalisieren(v),...zeitplanInfoValidieren(v,at)};},800),schedules:array(f.schedules,v=>{v=rec(v,'Schedule');return {id:id(v.id),room:v.room==null?null:id(v.room),label:str(v.label),start:timeOfDay(v.start),end:timeOfDay(v.end),target:temp(v.target)};},200),events:array(f.events,v=>{v=rec(v,'Event');return {id:id(v.id),room:v.room==null?null:id(v.room),label:str(v.label,240),severity:choice(v.severity,['info','success','warning','error']),at:stamp(v.at,at),...(v.kontakt!=null?{kontakt:normalisiereKontaktEreignis(v.kontakt)}:{}),...(v.ziel!=null?{ziel:normalisiereEreignisZiel(v.ziel)}:{}),...(v.wechsel!=null?{wechsel:diskreterWechselNormalisieren(v.wechsel)}:{})};},400),...(f.contactTransitionsComplete===false?{contactTransitionsComplete:false}:{})};
}
export function normalisiereArchiv(raw,{now=Date.now()}={}){
 if(typeof raw==='string'){if(raw.length>maxBytes)throw Error('History too large');raw=JSON.parse(raw);}
 if(!raw||raw.version!==1||!['demo','history'].includes(raw.source)||!Array.isArray(raw.frames))throw Error('Unsupported history format');
 if(raw.frames.length>maxFrames||JSON.stringify(raw).length>maxBytes)throw Error('History too large');
 const frames=raw.frames.map(v=>normalisiereZeitaufnahme(v,now)).sort((a,b)=>a.at-b.at);
 if(frames.some((v,i)=>i>0&&v.at===frames[i-1].at))throw Error('Duplicate recording timestamp');
 const newest=frames.at(-1)?.at??now;
 return {version:1,source:raw.source,frames:frames.filter(v=>v.at>=newest-DAY_MS)};
}
/** Context messages may precede the retained archive, but only timestamps
 * inside its actual interval can be selected. Keep context messages intact. */
export function archivEreignisIndex(archiv){
 const frames=archiv?.frames??[],erster=frames[0]?.at,letzter=frames.at(-1)?.at,index=new Map();
 if(erster===undefined)return index;
 for(const frame of frames)for(const ereignis of frame.events??[]){
   if(ereignis.at<erster||ereignis.at>letzter)continue;
   const schluessel=ereignis.id+'@'+ereignis.at;
   if(!index.has(schluessel))index.set(schluessel,ereignis);
 }
 return index;
}
export function messungZumZeitpunkt(history,at){
 const frames=history?.frames??[];if(!Number.isFinite(at)||!frames.length||at<frames[0].at||at>frames.at(-1).at)return null;
 let lo=0,hi=frames.length-1;while(lo<=hi){const mid=(lo+hi)>>1;if(frames[mid].at<=at)lo=mid+1;else hi=mid-1;}
 const frame=frames[hi];return at-frame.at<=MAX_GAP_MS?(at===frame.at?frame:zustandsEreignisseAnwenden(frame,frames[hi+1],at)):null;
}
export const TIMELINE_SPANS=Object.freeze([DAY_MS,12*3600000,6*3600000,3*3600000,3600000,30*60000]);
/** A zoomed viewport is only a display window into the retained history, never synthetic data. */
export function sichtbarerZeitraum(history,spanMs=DAY_MS,{focusAt,startAt}={}){
 const first=history?.frames?.[0]?.at,last=history?.frames?.at(-1)?.at;
 if(first===undefined)return {first:undefined,last:undefined};
 if(!TIMELINE_SPANS.includes(spanMs))throw Error('Unsupported timeline span');
 const width=Math.min(spanMs,last-first);
 const wanted=Number.isFinite(startAt)?startAt:Number.isFinite(focusAt)?focusAt-width/2:last-width;
 const begin=Math.max(first,Math.min(last-width,Math.round(wanted)));
 return {first:begin,last:begin+width};
}
