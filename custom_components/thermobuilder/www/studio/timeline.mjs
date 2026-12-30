import {gueltigeLichtfarbe} from './messwerte.mjs?v=1.1.56';
import {energyCounters as counterTypes} from './insights.mjs?v=1.1.56';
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
function reading(v){v=rec(v,'Status');const out={status:status(v.status),reason:str(v.reason,180),value:scalar(v.value)};return out;}
function component(v){v=rec(v,'Component');return {status:status(v.status),reason:str(v.reason,180),open:bool(v.open),running:bool(v.running),direction:choice(v.direction,['supply','exhaust']),...(v.directionStatus!=null?{directionStatus:status(v.directionStatus)}:{}),temperature:temp(v.temperature),tempStatus:status(v.tempStatus),...(v.leaves!=null?{leaves:map(v.leaves,q=>{q=rec(q,'Leaf reading');const st=status(q.status),open=bool(q.open);if(st==='valid'&&open===null||st!=='valid'&&open!==null)throw Error('Invalid leaf reading');return {status:st,open};},24)}:{})};}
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
/** Use only contact changes actually recorded before the requested timestamp.
 * Other measurements stay at the previous sample, including its time and values.
 */
function kontaktEreignisseAnwenden(vorher,nachher,zeitpunkt){
 if(!nachher||nachher.at-vorher.at>MAX_GAP_MS||nachher.contactTransitionsComplete===false)return vorher;
 const ereignisse=(nachher.events??[]).filter(ereignis=>ereignis.kontakt&&ereignis.at>vorher.at&&ereignis.at<=zeitpunkt).sort((a,b)=>a.at-b.at);
 if(!ereignisse.length)return vorher;
 const komponenten={...vorher.live.components};
 for(const {kontakt} of ereignisse){
   const alt=komponenten[kontakt.componentId];
   if(!alt)continue;
   if(kontakt.leafId!==null){
     if(!Object.hasOwn(alt.leaves??{},kontakt.leafId))continue;
     komponenten[kontakt.componentId]={...alt,leaves:{...alt.leaves,[kontakt.leafId]:{status:kontakt.status,open:kontakt.open}}};
   }else komponenten[kontakt.componentId]={...alt,status:kontakt.status,open:kontakt.open,reason:null};
 }
 return {...vorher,live:{...vorher.live,components:komponenten}};
}
// Device diagnostics are current observations, not recorder measurements.
// Keep them on the live frame only, with bounded and validated values.
function liveDiagnosen(frame,normalisiert){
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
function normalizeFrame(f,now){
 f=rec(f,'Frame');const at=stamp(f.at,now),l=rec(f.live,'Live'),s=rec(l.status,'Status'),st=rec(l.sampleTimes,'Sample times'),e=rec(f.energy,'Energy'),w=rec(f.weather,'Weather');
 const energy={solarW:num(e.solarW,0,1e9),gridW:num(e.gridW,-1e9,1e9),batteryW:num(e.batteryW,-1e9,1e9),houseW:num(e.houseW,0,1e9),priceEurKWh:num(e.priceEurKWh,-1e4,1e4)};
 const counterInput=rec(f.energyCounters,'Energy counters'),energyCounters={};
 for(const k of Object.keys(counterTypes)){if(counterInput[k]==null)continue;const c=rec(counterInput[k],'Energy counter');if(typeof c.entity!=='string'||!/^sensor\.[a-z0-9_]{1,248}$/.test(c.entity))throw Error('Invalid energy counter entity');energyCounters[k]={entity:c.entity,value:num(c.value,0,1e12)};}
 const sensorId=v=>{if(typeof v!=='string'||!/^sensor\.[a-z0-9_]{1,248}$/.test(v))throw Error('Invalid energy sensor entity');return v;};
 const consumerIds=new Set(),energyConsumers=array(f.energyConsumers,v=>{v=rec(v,'Consumer');const key=id(v.id);if(consumerIds.has(key))throw Error('Duplicate consumer ID');consumerIds.add(key);const counter=v.counter==null?null:rec(v.counter,'Consumer counter');return {id:key,room:id(v.room),label:str(v.label,120),powerEntity:v.powerEntity==null?null:sensorId(v.powerEntity),powerW:v.powerEntity==null?null:num(v.powerW,0,1e9),counter:counter==null?null:{entity:sensorId(counter.entity),value:num(counter.value,0,1e12)}};},40);
 const markerIds=new Set(),covered=new Set(),markers=array(f.markers,v=>{v=rec(v,'Marker');const key=id(v.id);if(markerIds.has(key))throw Error('Duplicate marker ID');markerIds.add(key);if(!Array.isArray(v.positionCm)||v.positionCm.length!==3||v.positionCm.some(n=>!Number.isSafeInteger(n)||n<0||n>100000))throw Error('Invalid marker position');return {id:key,room:id(v.room),kind:choice(v.kind,['light','sensor','switch','fan','cover','window','door','climate','consumer']),label:str(v.label,120),positionCm:v.positionCm.slice(),status:status(v.status),reading:str(v.reading,120),placementValid:bool(v.placementValid),...lichtdetailsNormalisieren(v,true),...(v.coverOpenings!=null?(()=>{if(v.kind!=='cover'||!Array.isArray(v.coverOpenings)||!v.coverOpenings.length||v.coverOpenings.length>16)throw Error('Invalid cover targets');const ids=v.coverOpenings.map(id);if(ids.some(k=>covered.has(k)||!covered.add(k)))throw Error('Duplicate cover target');const p=num(v.coverPosition,0,100);if(p!==null&&v.status!=='valid')throw Error('Invalid cover reading');return {coverOpenings:ids,coverPosition:p};})():{})};},80);
 const messrollenIds=new Set(),customMeasurements=array(f.customMeasurements,roh=>{const rolle=rec(roh,'Free measurement'),key=id(rolle.id),scope=choice(rolle.scope,['building','room','component']),zustand=choice(rolle.status,['valid','invalid','unbound']);if(messrollenIds.has(key)||!scope||!zustand)throw Error('Invalid free measurement');messrollenIds.add(key);const object=scope==='building'?'':id(rolle.object),room=scope==='building'?null:rolle.room==null?null:id(rolle.room),entity=rolle.entity??'',label=str(rolle.label,80),unit=str(rolle.unit,24)??'',value=num(rolle.value,-Infinity,Infinity);if(scope==='building'&&(rolle.object!==''||rolle.room!=null)||scope==='room'&&room!==object||typeof entity!=='string'||entity&&(!/^(sensor|number|climate)\.[a-z0-9_]+$/.test(entity)||entity.length>250||entity.startsWith('sensor.thermobuilder_'))||!label?.trim()||(zustand==='valid')!==(value!==null)||(zustand==='unbound')!==!entity)throw Error('Invalid free measurement');return {id:key,scope,object,room,label,entity,value,unit,status:zustand};},80);
 const live={outside:temp(l.outside),temps:map(l.temps,temp),thermostats:map(l.thermostats,temp),targets:map(l.targets,temp),humidity:map(l.humidity,v=>num(v,0,100)),components:map(l.components,component,800),status:{outside:s.outside==null?null:reading(s.outside),rooms:map(s.rooms,v=>{v=rec(v,'Room status');return Object.fromEntries(['temps','thermostats','targets','humidity'].map(k=>[k,v[k]==null?null:reading(v[k])]));})},sampleTimes:Object.fromEntries(['temps','thermostats','targets','humidity'].map(k=>[k,map(st[k],v=>v==null?null:stamp(v,at))]))};
 return {at,live,co2:map(f.co2,v=>num(v,0,100000)),energy,energyCounters,energyConsumers,markers,...(f.customMeasurements!=null?{customMeasurements}:{}),...(f.radiators!=null?{radiators:map(f.radiators,radiatorReading,200)}:{}),weather:{condition:str(w.condition,100),temperature:temp(w.temperature),sunElevation:num(w.sunElevation,-90,90),...(w.sunAzimuth!=null?{sunAzimuth:num(w.sunAzimuth,0,360)}:{}),...(w.cloudCoverage!=null?{cloudCoverage:num(w.cloudCoverage,0,100)}:{})},devices:array(f.devices,v=>{v=rec(v,'Device');return {id:id(v.id),room:v.room==null?null:id(v.room),kind:str(v.kind,60),label:str(v.label),state:scalar(v.state),...(v.kind==='sensor'&&v.unit!=null?{unit:str(v.unit,24)}:{}),activity:str(v.activity,40),position:num(v.position,0,100),brightness:num(v.brightness,0,100),...lichtdetailsNormalisieren(v)};},800),schedules:array(f.schedules,v=>{v=rec(v,'Schedule');return {id:id(v.id),room:v.room==null?null:id(v.room),label:str(v.label),start:timeOfDay(v.start),end:timeOfDay(v.end),target:temp(v.target)};},200),events:array(f.events,v=>{v=rec(v,'Event');return {id:id(v.id),room:v.room==null?null:id(v.room),label:str(v.label,240),severity:choice(v.severity,['info','success','warning','error']),at:stamp(v.at,at),...(v.kontakt!=null?{kontakt:normalisiereKontaktEreignis(v.kontakt)}:{}),...(v.ziel!=null?{ziel:normalisiereEreignisZiel(v.ziel)}:{})};},400),...(f.contactTransitionsComplete===false?{contactTransitionsComplete:false}:{})};
}
export function normalizeHistory(raw,{now=Date.now()}={}){
 if(typeof raw==='string'){if(raw.length>maxBytes)throw Error('History too large');raw=JSON.parse(raw);}
 if(!raw||raw.version!==1||!['demo','history'].includes(raw.source)||!Array.isArray(raw.frames))throw Error('Unsupported history format');
 if(raw.frames.length>maxFrames||JSON.stringify(raw).length>maxBytes)throw Error('History too large');
 const frames=raw.frames.map(v=>normalizeFrame(v,now)).sort((a,b)=>a.at-b.at);
 if(frames.some((v,i)=>i>0&&v.at===frames[i-1].at))throw Error('Duplicate recording timestamp');
 const newest=frames.at(-1)?.at??now;
 return {version:1,source:raw.source,frames:frames.filter(v=>v.at>=newest-DAY_MS)};
}
export function sampleAt(history,at){
 const frames=history?.frames??[];if(!Number.isFinite(at)||!frames.length||at<frames[0].at||at>frames.at(-1).at)return null;
 let lo=0,hi=frames.length-1;while(lo<=hi){const mid=(lo+hi)>>1;if(frames[mid].at<=at)lo=mid+1;else hi=mid-1;}
 const frame=frames[hi];return at-frame.at<=MAX_GAP_MS?(at===frame.at?frame:kontaktEreignisseAnwenden(frame,frames[hi+1],at)):null;
}
export const TIMELINE_SPANS=Object.freeze([DAY_MS,12*3600000,6*3600000,3*3600000,3600000,30*60000]);
/** A zoomed viewport is only a display window into the retained history, never synthetic data. */
export function timelineWindow(history,spanMs=DAY_MS,{focusAt,startAt}={}){
 const first=history?.frames?.[0]?.at,last=history?.frames?.at(-1)?.at;
 if(first===undefined)return {first:undefined,last:undefined};
 if(!TIMELINE_SPANS.includes(spanMs))throw Error('Unsupported timeline span');
 const width=Math.min(spanMs,last-first);
 const wanted=Number.isFinite(startAt)?startAt:Number.isFinite(focusAt)?focusAt-width/2:last-width;
 const begin=Math.max(first,Math.min(last-width,Math.round(wanted)));
 return {first:begin,last:begin+width};
}
export function createTimeline({host,onChange,onEvent=()=>{}}){
 if(!host?.ownerDocument||typeof onChange!=='function')throw Error('Timeline host and callback required');
 const d=host.ownerDocument,root=d.createElement('section');root.className='tb-timeline';root.setAttribute('aria-label','24-Stunden-Zeitleiste');
 root.innerHTML='<header><strong>Zeitleiste</strong><span class="tb-timeline-source"></span><button type="button" class="tb-timeline-live">Live</button></header><div class="tb-timeline-time" aria-live="polite"></div><div class="tb-timeline-navigation"><label>Zeitraum <select class="tb-timeline-span" aria-label="Sichtbaren Zeitraum auswählen"><option value="86400000">24 h · Gesamt</option><option value="43200000">12 h</option><option value="21600000">6 h</option><option value="10800000">3 h</option><option value="3600000">1 h</option><option value="1800000">30 min</option></select></label><div class="tb-timeline-pan" role="group" aria-label="Zeitausschnitt verschieben"><button type="button" class="tb-timeline-older" aria-label="Älteren Zeitausschnitt anzeigen">‹ Älter</button><button type="button" class="tb-timeline-newer" aria-label="Neueren Zeitausschnitt anzeigen">Neuer ›</button></div></div><div class="tb-timeline-track"><div class="tb-timeline-markers" aria-label="Aufgezeichnete Zeitmarken"></div><input type="range" min="0" max="0" value="0" step="1" aria-label="Historischen Zeitpunkt auswählen"></div><div class="tb-timeline-ticks"></div><label class="tb-timeline-events-label">Ereignis wählen <select class="tb-timeline-events" aria-label="Aufgezeichnetes Ereignis auswählen"><option value="">Zeitmarke auswählen …</option></select></label><footer><button type="button" class="tb-timeline-play" aria-label="Wiedergabe starten">▶ Start</button><label>Tempo <select class="tb-timeline-speed" aria-label="Wiedergabetempo"><option value="1">1×</option><option value="30">30×</option><option value="60">60×</option><option value="120">120×</option><option value="300" selected>300×</option><option value="900">900×</option><option value="1800">1800×</option></select></label><span class="tb-timeline-note"></span></footer>';
 host.append(root);
 const q=s=>root.querySelector(s),sourceEl=q('.tb-timeline-source'),liveBtn=q('.tb-timeline-live'),playBtn=q('.tb-timeline-play'),speedEl=q('.tb-timeline-speed'),spanEl=q('.tb-timeline-span'),olderBtn=q('.tb-timeline-older'),newerBtn=q('.tb-timeline-newer'),slider=q('input'),timeEl=q('.tb-timeline-time'),track=q('.tb-timeline-markers'),ticks=q('.tb-timeline-ticks'),note=q('.tb-timeline-note'),ereignisAuswahl=q('.tb-timeline-events');
 let history={version:1,source:'history',frames:[]},live=null,liveSource='live',mode='live',requestedAt=null,timer=null,disposed=false,snapshot=null,meta=null,lastTick=null,playbackSpeed=300,zoomMs=DAY_MS,visible={first:undefined,last:undefined},ereignisIndex=new Map(),aktivesEreignis=null;
 const fmt=at=>Number.isFinite(at)?new Intl.DateTimeFormat('de-DE',{dateStyle:'short',timeStyle:'short'}).format(new Date(at)):'-';
 const span=()=>({first:history.frames[0]?.at,last:history.frames.at(-1)?.at});
 const clamp=(at,range)=>Math.max(range.first,Math.min(range.last,Math.round(at)));
 function stop(){if(timer!==null){clearInterval(timer);timer=null;}lastTick=null;}
 function mark(){
   const {first,last}=visible;track.replaceChildren();ereignisAuswahl.replaceChildren();const platzhalter=d.createElement('option');platzhalter.value='';platzhalter.textContent='Zeitmarke auswählen …';ereignisAuswahl.append(platzhalter);ereignisAuswahl.disabled=true;if(first===undefined)return;
   const width=Math.max(1,last-first),seen=new Set();
   history.frames.forEach((f,i)=>{
     if(i&&f.at-history.frames[i-1].at>MAX_GAP_MS){
       const left=Math.max(first,history.frames[i-1].at+MAX_GAP_MS),right=Math.min(last,f.at);
       if(right>left){const gap=d.createElement('span');gap.className='tb-timeline-gap';gap.style.left=((left-first)/width*100)+'%';gap.style.width=((right-left)/width*100)+'%';track.append(gap);}
     }
     for(const event of f.events??[]){const key=event.id+'@'+event.at;if(event.at<first||event.at>last||seen.has(key))continue;seen.add(key);const marker=d.createElement('button');marker.type='button';marker.tabIndex=-1;marker.className='tb-timeline-marker';marker.dataset.eventKey=key;marker.style.left=((event.at-first)/width*100)+'%';marker.title=fmt(event.at)+' · '+(event.label??'Ereignis');marker.setAttribute('aria-label',marker.title);marker.onclick=()=>selectEvent(key);track.append(marker);const option=d.createElement('option');option.value=key;option.dataset.at=String(event.at);option.textContent=marker.title;ereignisAuswahl.append(option);ereignisAuswahl.disabled=false;}
   });
   ereignisAuswahl.value=aktivesEreignis??'';
 }
 function setWindow(options={},force=false){
   const next=timelineWindow(history,zoomMs,options);
   const changed=next.first!==visible.first||next.last!==visible.last;
   visible=next;if(changed||force)mark();
 }
 function ensureVisible(at){
   if(Number.isFinite(at)&&(visible.first===undefined||at<visible.first||at>visible.last))setWindow({focusAt:at});
 }
 function render(){
   const bounds=span(),{first,last}=visible,count=history.frames.length,available=count>0;
   slider.disabled=count<2;playBtn.disabled=count<2;speedEl.disabled=count<2;spanEl.disabled=count<2;liveBtn.disabled=!live||mode==='live';
   olderBtn.disabled=count<2||first<=bounds.first;newerBtn.disabled=count<2||last>=bounds.last;
   // Disable only zooms which would show exactly the same interval as the full archive.
   for(const option of spanEl.options)option.disabled=Number(option.value)!==DAY_MS&&Number(option.value)>=bounds.last-bounds.first&&Number(option.value)!==zoomMs;
   slider.max=available?String(last-first):'0';const cursor=available?clamp(requestedAt??bounds.last,visible):null;
   slider.value=available?String(cursor-first):'0';
   slider.setAttribute('aria-valuetext',available?fmt(cursor)+(mode==='replay'&&meta?.gap?' · Aufzeichnungslücke':''):'Keine Aufzeichnungen');
   sourceEl.textContent=(mode==='replay'?history.source:liveSource)==='demo'?'DEMO · Beispieldaten':mode==='replay'?'ARCHIV · importiert':live?'LIVE · aktuelle Daten':'Keine Live-Daten';
   sourceEl.dataset.source=mode==='replay'?history.source:liveSource;
   playBtn.textContent=timer!==null?'⏸ Pause':'▶ Start';playBtn.setAttribute('aria-label',timer!==null?'Wiedergabe pausieren':'Wiedergabe starten');playBtn.setAttribute('aria-pressed',String(timer!==null));timeEl.setAttribute('aria-live',timer!==null?'off':'polite');
   timeEl.textContent=mode==='replay'?fmt(requestedAt)+(meta?.gap?' · Aufzeichnungslücke':meta?.sampledAt!==requestedAt?' · Messung '+fmt(meta?.sampledAt):''):live?'Aktuell · '+fmt(live.at):'Kein aktueller Messwert';
   ticks.textContent=available?fmt(first)+' – '+fmt(last):'Keine Aufzeichnungen';
   const zoomed=available&&last-first<bounds.last-bounds.first;
   note.textContent=mode==='replay'?'Nur Ansicht · '+count+' Messpunkte gesamt'+(zoomed?' · Ausschnitt':''):available?count+' Messpunkte · Archiv im Regler':'Historie importieren';
 }
 function publish(){
   if(disposed)return;
   if(mode==='replay'){
     const observed=sampleAt(history,requestedAt);
     snapshot=observed??(Number.isFinite(requestedAt)?normalizeFrame({at:requestedAt},Date.now()):null);
     meta={mode,source:history.source,at:observed?.at??requestedAt,requestedAt,sampledAt:observed?.at??null,gap:!observed};
   } else {snapshot=live;meta={mode,source:liveSource,at:live?.at??null,requestedAt:live?.at??null,sampledAt:live?.at??null,gap:!live};}
   render();onChange(snapshot,{...meta});
 }
 function seek(at,eventKey=null){
   const bounds=span();if(bounds.first===undefined||!Number.isFinite(at))return;
   aktivesEreignis=eventKey;stop();mode='replay';requestedAt=clamp(at,bounds);ensureVisible(requestedAt);ereignisAuswahl.value=eventKey??'';publish();
 }
 function selectEvent(ereignis){const key=typeof ereignis==='string'?ereignis:ereignis&&ereignis.id+'@'+ereignis.at,eintrag=ereignisIndex.get(key);if(!eintrag)return false;seek(eintrag.at,key);onEvent(structuredClone(eintrag));return true;}
 function hasEvent(ereignis){return !!ereignis&&ereignisIndex.has(ereignis.id+'@'+ereignis.at);}
 function tick(){
   if(disposed||timer===null)return;
   aktivesEreignis=null;ereignisAuswahl.value='';const now=performance.now(),elapsed=Math.max(0,now-lastTick);lastTick=now;const {last}=span();
   requestedAt=Math.min(last,Math.round(requestedAt+elapsed*playbackSpeed));
   ensureVisible(requestedAt);
   if(requestedAt>=last)stop();publish();
 }
 function pan(direction){
   if(!history.frames.length)return;
   stop();aktivesEreignis=null;ereignisAuswahl.value='';const width=visible.last-visible.first;
   if(width<=0)return;
   const oldFirst=visible.first;setWindow({startAt:visible.first+direction*width});
   if(visible.first===oldFirst){render();return;}
   // Panning a historical window never adds samples. Keep the cursor if visible;
   // otherwise select the nearest edge of the newly displayed period.
   const last=span().last;
   requestedAt=clamp(requestedAt??last,visible);mode='replay';publish();
 }
 spanEl.addEventListener('change',()=>{
   const value=Number(spanEl.value);if(!TIMELINE_SPANS.includes(value)){spanEl.value=String(zoomMs);return;}
   zoomMs=value;setWindow({focusAt:mode==='replay'?requestedAt:span().last});render();
 });
 speedEl.addEventListener('change',()=>{
   const value=Number(speedEl.value);if(![1,30,60,120,300,900,1800].includes(value)){speedEl.value=String(playbackSpeed);return;}
   if(timer!==null)tick();playbackSpeed=value;
 });
 olderBtn.addEventListener('click',()=>pan(-1));newerBtn.addEventListener('click',()=>pan(1));
 ereignisAuswahl.addEventListener('change',()=>{if(ereignisAuswahl.value!=='')selectEvent(ereignisAuswahl.value);});
 slider.addEventListener('input',()=>seek((visible.first??0)+Number(slider.value)));
 slider.addEventListener('keydown',e=>{
   const deltas={ArrowLeft:-60000,ArrowDown:-60000,ArrowRight:60000,ArrowUp:60000,PageDown:-900000,PageUp:900000};
   if(Object.hasOwn(deltas,e.key)){e.preventDefault();seek(clamp((requestedAt??visible.last)+deltas[e.key],visible));}
   else if(e.key==='Home'||e.key==='End'){e.preventDefault();seek(e.key==='Home'?visible.first:visible.last);}
 });
 playBtn.addEventListener('click',()=>{
   if(timer!==null){stop();render();return;}const {first,last}=span();if(first===undefined||last===first)return;
   if(mode!=='replay'||requestedAt===null||requestedAt>=last)requestedAt=visible.first;mode='replay';ensureVisible(requestedAt);lastTick=performance.now();timer=setInterval(tick,200);publish();
 });
 liveBtn.addEventListener('click',goLive);
 function setHistory(raw){
   const next=normalizeHistory(raw??{version:1,source:'history',frames:[]});stop();history=next;ereignisIndex=new Map(history.frames.flatMap(frame=>frame.events??[]).map(event=>[event.id+'@'+event.at,event]));aktivesEreignis=null;live=null;liveSource='live';mode=history.frames.length?'replay':'live';requestedAt=history.frames.at(-1)?.at??null;
   zoomMs=DAY_MS;spanEl.value=String(zoomMs);setWindow({},true);publish();
 }
 function setLive(frame,{source=frame?.source??'history'}={}){
   if(!['demo','live','history'].includes(source))throw Error('Invalid live source');
   live=frame==null?null:normalizeFrame(frame,Date.now());if(live&&source==='live')liveDiagnosen(frame,live);liveSource=source;
   if(mode==='live')publish();else render();
 }
 function goLive(){if(!live)return;stop();aktivesEreignis=null;ereignisAuswahl.value='';mode='live';requestedAt=null;setWindow();publish();}
 function getState(){return {...meta,snapshot,playing:timer!==null,historyCount:history.frames.length,hasLive:!!live,zoomMs,windowStart:visible.first??null,windowEnd:visible.last??null,playbackSpeed};}
 function dispose(){stop();disposed=true;root.remove();}
 mark();publish();
 return {setHistory,setLive,getState,goLive,dispose,seek,selectEvent,hasEvent,pause:()=>{stop();render();}};
}
