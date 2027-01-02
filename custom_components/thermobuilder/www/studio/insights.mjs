import {energyCounters} from './model/shared/energie-zaehlerrollen.mjs?v=1.2.9';
/* Studio read-only event and energy analysis. No external API or persistence. */
const HOUR=3600000,DAY=24*HOUR,GAP=15*60000;
const finite=Number.isFinite;
/** Display only the explicitly assigned thermal measurement; weather illumination is not a substitute. */
export function aussenMessstatus(modell,momentaufnahme,archiv=false){
 const messung=momentaufnahme?.live?.status?.outside,wert=momentaufnahme?.live?.outside;
 const quelle=archiv?null:modell?.outsideSensor||null;
 const gueltig=finite(wert)&&(!messung?.status||messung.status==='valid');
 const status=gueltig?'valid':messung?.status==='valid'?'invalid':messung?.status??(quelle||archiv?'unknown':'unbound');
 const kurz=gueltig?'Messwert':status==='unbound'?'Nicht zugeordnet':status==='unknown'?'Kein Messwert':'Nicht verfügbar';
 const grund=gueltig?'Globale Thermo-Quelle':messung?.reason||kurz;
 const hinweis=[grund,quelle?'Quelle: '+quelle:null,archiv?'Archivzeitpunkt':null].filter(Boolean).join(' · ');
 return {wert:gueltig?wert:null,status,kurz,hinweis,quelle};
}
/** Scope-specific model and measured values. No fallback from incomplete data to zero. */
export function ansichtsdaten(modell,auslegung,momentaufnahme,momentbedarf,raumId=null,archiv=false){
 const raeume=(modell?.rooms??[]).filter(raum=>!raum.kind||raum.kind==='heated');
 const raum=raeume.find(eintrag=>eintrag.id===raumId)??null,live=momentaufnahme?.live??{};
 const aussenStatus=aussenMessstatus(modell,momentaufnahme,archiv);
 const messwerte=raeume.map(eintrag=>live.temps?.[eintrag.id]).filter(finite);
 const messwert=wert=>finite(wert)?wert:null;
 const raumwert=ergebnis=>ergebnis?.rooms?.find(zeile=>zeile.r?.id===raum?.id)?.load;
 const ersatz=!!momentaufnahme&&(raum?momentbedarf?.rooms?.find(row=>row.r.id===raum.id)?.bedarfGeschaetzt:momentbedarf?.bedarfGeschaetzt)===true;
 const nettowert=ergebnis=>raum?ergebnis?.rooms?.find(zeile=>zeile.r?.id===raum.id)?.total:ergebnis?.netTotal;
 return {raum,bedarfGeschaetzt:ersatz,ersatzAnzahl:momentbedarf?.ersatzAnzahl??0,nettoAuslegung:messwert(nettowert(auslegung)),nettoMoment:momentaufnahme?messwert(nettowert(momentbedarf)):null,raumanzahl:raeume.length,temperaturAnzahl:messwerte.length,
  durchschnittTemperatur:messwerte.length?messwerte.reduce((summe,temperatur)=>summe+temperatur,0)/messwerte.length:null,
  temperatur:raum?messwert(live.temps?.[raum.id]):null,soll:raum?messwert(live.targets?.[raum.id]):null,
  feuchte:raum?messwert(live.humidity?.[raum.id]):null,co2:raum?messwert(momentaufnahme?.co2?.[raum.id]):null,
  aussen:aussenStatus.wert,aussenStatus,hausleistung:messwert(momentaufnahme?.energy?.houseW),
  auslegung:messwert(raum?raumwert(auslegung):auslegung?.total),
  modellbedarf:momentaufnahme?messwert(raum?raumwert(momentbedarf):momentbedarf?.total):null};
}

export {stateLabel} from './model/shared/geraete-messwerte.mjs?v=1.2.9';
import {stateLabel,rollladenMessstatus} from './model/shared/geraete-messwerte.mjs?v=1.2.9';
const geraeteStatusText=d=>d.kind==='cover'&&rollladenMessstatus(d).status==='invalid'?'Nicht verfügbar':stateLabel(d.kind,d.state,d.activity);
function showLabel(obj){return String(obj?.label??obj?.name??obj?.id??'Gerät').slice(0,115);}
function event(id,room,label,severity,at){return {id,room:room??null,label:label.slice(0,240),severity,at};}
// Only explicit leaf observations are comparable; an unknown/unassigned reading
// is not a measured outage or closed state. Canonical readings already include
// the leaf's own contact polarity.
const fluegelLesestatus=lesung=>lesung?.status==='valid'&&typeof lesung.open==='boolean'?'valid':['invalid','unavailable'].includes(lesung?.status)?'invalid':null;
const kontaktGeraetearten=new Set(['window','door','balcony','contact','binary_sensor']);
const kontaktGeraeteSchluessel=(raum,entitaet)=>raum+'|'+entitaet;
function beobachteteFluegel(model,vorher,nachher){
 const kontakte=new Set(),fluegel=[];
 for(const bauteil of model?.components??[]){
   if(!['window','balcony'].includes(bauteil.type))continue;
   const a=vorher[bauteil.id]?.leaves,b=nachher[bauteil.id]?.leaves;
   if(!a||!b)continue;
   const name=bauteil.name??(bauteil.type==='balcony'?'Balkontür':'Fenster');
   for(const [index,feld] of (bauteil.panes??[]).filter(feld=>feld.leaf).entries()){
     const l=feld.leaf;if(!l.contactSensor)continue;
     const x=Object.hasOwn(a,l.id)?a[l.id]:null,y=Object.hasOwn(b,l.id)?b[l.id]:null,alt=fluegelLesestatus(x),neu=fluegelLesestatus(y);
     if(!alt||!neu)continue;
     // An additional device row for this same entity/room represents the very
     // same physical contact (potentially with another display polarity).
     kontakte.add(kontaktGeraeteSchluessel(bauteil.room,l.contactSensor));
     if(alt===neu&&(neu==='invalid'||x.open===y.open))continue;
     const kontakt={componentId:bauteil.id,leafId:l.id,status:neu,open:neu==='valid'?y.open:null},titel=name+' · Flügel '+(index+1);
     const label=neu==='invalid'?titel+': Nicht verfügbar':alt==='invalid'?titel+': Wieder verfügbar · '+(y.open?'geöffnet':'geschlossen'):titel+(y.open?' geöffnet':' geschlossen');
     const severity=neu==='invalid'?'error':alt==='invalid'?'success':y.open?'warning':'info';
     fluegel.push({room:bauteil.room,label,severity,kontakt});
   }
 }
 return {kontakte,fluegel};
}
/** Compare snapshots actually observed, not command intent. First observation wins no event. */
export function observedEvents(previous,next,model,{prefix='obs',max=200}={}){
 if(!previous||!next||!finite(previous.at)||!finite(next.at)||next.at<=previous.at||next.at-previous.at>GAP)return [];
 const events=[],push=(room,label,severity,kontakt=null)=>{if(events.length<max)events.push({...event(prefix+'-'+next.at+'-'+events.length,room,label,severity,next.at),...(kontakt?{kontakt}:{})});};
 const bc=previous.live?.components??{},nc=next.live?.components??{},blatt=beobachteteFluegel(model,bc,nc);
 const before=new Map((previous.devices??[]).map(d=>[d.id,d]));
 const seen=new Set();
 for(const d of next.devices??[]){const old=before.get(d.id);if(!old||d.kind==='sensor'||kontaktGeraetearten.has(d.kind)&&blatt.kontakte.has(kontaktGeraeteSchluessel(d.room,d.id)))continue;seen.add(d.id);const a=geraeteStatusText(old),b=geraeteStatusText(d);if(a!==b)push(d.room,showLabel(d)+': '+a+' → '+b,b==='Nicht verfügbar'?'error':a==='Nicht verfügbar'?'success':'info');}
 for(const c of model?.components??[]){if(seen.has(c.id))continue;const a=bc[c.id],b=nc[c.id];if(!a||!b)continue;const label=c.name??({window:'Fenster',door:'Tür',balcony:'Balkontür',ventilation:'Lüftung'}[c.type]??'Bauteil');
 if(a.status!==b.status&&['valid','invalid','unavailable'].includes(a.status)&&['valid','invalid','unavailable'].includes(b.status)){push(c.room,label+': '+(b.status==='valid'?'Wieder verfügbar':'Nicht verfügbar'),b.status==='valid'?'success':'error');continue;}
 if(a.status!=='valid'||b.status!=='valid')continue;
 if(typeof a.open==='boolean'&&typeof b.open==='boolean'&&a.open!==b.open)push(c.room,label+(b.open?' geöffnet':' geschlossen'),b.open?'warning':'info');
 if(typeof a.running==='boolean'&&typeof b.running==='boolean'&&a.running!==b.running)push(c.room,label+(b.running?' eingeschaltet':' ausgeschaltet'),'info');
 }
 for(const {room,label,severity,kontakt} of blatt.fluegel)push(room,label,severity,kontakt);
 const pr=previous.live?.status?.rooms??{},nr=next.live?.status?.rooms??{};
 for(const r of model?.rooms??[]){const a=pr[r.id],b=nr[r.id];if(!a||!b)continue;for(const [k,name] of [['temps','Raumtemperatursensor'],['thermostats','Thermostat'],['targets','Sollwertsensor'],['humidity','Feuchtesensor']]){const x=a[k]?.status,y=b[k]?.status;if(x===y||!['valid','invalid','unavailable'].includes(x)||!['valid','invalid','unavailable'].includes(y))continue;push(r.id,name+': '+(y==='valid'?'Wieder verfügbar':'Nicht verfügbar'),y==='valid'?'success':'error');}}
 const aw=previous.weather??{},bw=next.weather??{};if(typeof aw.condition==='string'&&typeof bw.condition==='string'&&aw.condition!==bw.condition)push(null,'Wetter: '+aw.condition+' → '+bw.condition,'info');if(finite(aw.sunElevation)&&finite(bw.sunElevation)&&(aw.sunElevation>=0)!==(bw.sunElevation>=0))push(null,bw.sunElevation>=0?'Sonne über dem Horizont':'Sonne unter dem Horizont','info');
 return events;
}
/** Dedupe and display only events at/before current time, even while replaying. */
export function recentEvents(history,at,liveEvents=[],limit=150){
 if(!finite(at))return [];
 // Recorder events can be carried by a later sample, but have their own time.
 // Keep actual event timestamps authoritative even between frames.
 const all=new Map();for(const f of history?.frames??[])for(const e of f.events??[])if(e.at<=at&&e.at>=at-DAY)all.set(e.id+'@'+e.at,e);
 for(const e of liveEvents)if(e.at<=at&&e.at>=at-DAY)all.set(e.id+'@'+e.at,e);return [...all.values()].sort((a,b)=>b.at-a.at).slice(0,limit);
}
const keys=['solarW','houseW','gridW','batteryW'];
export {energyCounters} from './model/shared/energie-zaehlerrollen.mjs?v=1.2.9';
/** A configured counter is authoritative, even if temporarily unavailable. Never add W estimates to its delta. */
export function energySelection(report,key){
 const [power,sign]=energyCounters[key],c=report.counters[key],s=report.stats[power];
 return c.configured?{source:'counter',value:c.delta,coveredMs:c.coveredMs,current:c.current,resets:c.resets,points:c.points}:{source:'power',value:s[sign],coveredMs:s.coveredMs,current:null,resets:0,points:s.points};
}
function signedArea(a,b,hours){if(a>=0&&b>=0)return [(a+b)*hours/2,0];if(a<=0&&b<=0)return [0,-(a+b)*hours/2];const ratio=Math.abs(a)/(Math.abs(a)+Math.abs(b));const first=Math.abs(a)*ratio*hours/2,last=Math.abs(b)*(1-ratio)*hours/2;return a>0?[first,last]:[last,first];}
/** Sample-based estimate, no extrapolation across gaps or after replay cursor. */
export function energyReport(frames,at,current=null){
 const limit=finite(at)?at:NaN;const samples=Array.isArray(frames)?frames:[];const input=current?.at===limit?[...samples.filter(f=>f.at!==limit),current]:samples;const sorted=input.filter(f=>finite(f.at)&&f.at<=limit&&f.at>=limit-DAY).sort((a,b)=>a.at-b.at);const stats=Object.fromEntries(keys.map(k=>[k,{positive:0,negative:0,coveredMs:0,points:0}]));let cost=0,costMs=0;
 const series=Object.fromEntries(keys.map(k=>[k,[]]));for(const f of sorted)for(const k of keys){const v=f.energy?.[k];series[k].push({at:f.at,value:finite(v)?v:null});if(finite(v))stats[k].points++;}
 for(let i=1;i<sorted.length;i++){const a=sorted[i-1],b=sorted[i],span=b.at-a.at;if(span<=0||span>GAP)continue;for(const k of keys){const v=a.energy?.[k],w=b.energy?.[k];if(!finite(v)||!finite(w))continue;const [plus,minus]=signedArea(v,w,span/HOUR/1000);stats[k].positive+=plus;stats[k].negative+=minus;stats[k].coveredMs+=span;if(k==='gridW'&&finite(a.energy?.priceEurKWh)&&finite(b.energy?.priceEurKWh)){cost+=plus*(a.energy.priceEurKWh+b.energy.priceEurKWh)/2;costMs+=span;}}}
 const counters={};let counterCost=0,counterCostMs=0;
 for(const key of Object.keys(energyCounters)){
   const latest=sorted.at(-1)?.energyCounters?.[key],configured=typeof latest?.entity==='string'&&latest.entity.length>0;
   const c=counters[key]={configured,current:configured&&finite(latest.value)?latest.value:null,delta:null,coveredMs:0,points:0,resets:0};
   if(!configured)continue;
   for(const f of sorted)if(f.energyCounters?.[key]?.entity===latest.entity&&finite(f.energyCounters[key].value))c.points++;
   for(let i=1;i<sorted.length;i++){const a=sorted[i-1],b=sorted[i],span=b.at-a.at,x=a.energyCounters?.[key],y=b.energyCounters?.[key];
     if(span<=0||span>GAP||x?.entity!==latest.entity||y?.entity!==latest.entity||!finite(x.value)||!finite(y.value))continue;
     const delta=y.value-x.value;if(delta<0){c.resets++;continue;}c.delta=(c.delta??0)+delta;c.coveredMs+=span;
     if(key==='gridImportKWh'&&finite(a.energy?.priceEurKWh)&&finite(b.energy?.priceEurKWh)){counterCost+=delta*(a.energy.priceEurKWh+b.energy.priceEurKWh)/2;counterCostMs+=span;}
   }
 }
 if(counters.gridImportKWh.configured){cost=counterCost;costMs=counterCostMs;}
 for(const s of Object.values(stats))if(!s.coveredMs)s.positive=s.negative=null;
 return {start:sorted[0]?.at??null,end:sorted.at(-1)?.at??null,spanMs:sorted.length>1?sorted.at(-1).at-sorted[0].at:0,stats,series,counters,cost:costMs?cost:null,costMs};
}
/** Device consumption, never added to whole-house totals. Same sensor identity across samples is required. */
export function consumerReport(frames,at,current=null){
 if(!finite(at))return [];
 const all=(Array.isArray(frames)?frames:[]).filter(f=>finite(f.at)&&f.at<=at&&f.at>=at-DAY&&!(current?.at===at&&f.at===at));
 if(current?.at===at)all.push(current);
 all.sort((a,b)=>a.at-b.at);const latest=all.at(-1);
 const selected=latest?.energyConsumers??[];
 const indexed=all.map(f=>({at:f.at,items:new Map((f.energyConsumers??[]).map(d=>[d.id,d]))}));
 return selected.map(d=>{
   const samples=indexed.map(f=>{const q=f.items.get(d.id);const matches=q&&q.room===d.room&&q.powerEntity===d.powerEntity&&q.counter?.entity===d.counter?.entity;
     return {at:f.at,energy:{houseW:matches&&finite(q.powerW)?q.powerW:null},energyCounters:matches&&q.counter?{houseKWh:q.counter}:{}};
   });
   const report=energyReport(samples,at),v=energySelection(report,'houseKWh');
   return {id:d.id,room:d.room,label:d.label,powerW:finite(d.powerW)?d.powerW:null,...v,spanMs:report.spanMs};
 });
}
export function activityMetric(snapshot,room,model){
 const values=[],seen=new Set();for(const d of snapshot?.devices??[]){if(d.room!==room||d.kind==='sensor')continue;seen.add(d.id);if(d.kind==='climate'){values.push(d.activity?['heating','cooling','drying','fan','preheating','defrosting'].includes(d.activity):['heating','cooling','idle','off'].includes(d.state)?['heating','cooling'].includes(d.state):null);continue;}if(d.kind==='cover'&&rollladenMessstatus(d).status==='invalid'||d.state==null||['unknown','offline','unavailable'].includes(d.state))values.push(null);else if(['on','off','open','closed','opening','closing','stopped'].includes(d.state))values.push(['on','open','opening','closing'].includes(d.state));else values.push(null);}
 for(const c of model?.components??[]){if(c.room!==room||seen.has(c.id))continue;const s=snapshot?.live?.components?.[c.id];if(!s||s.status==='unbound')continue;if(s.status!=='valid')values.push(null);else if(typeof s.running==='boolean')values.push(s.running);else if(typeof s.open==='boolean')values.push(s.open);}
 return {known:values.filter(v=>v!==null).length,active:values.filter(v=>v===true).length,unknown:values.filter(v=>v===null).length};
}

export {energieStatistikZeitraeume,energieStatistikAuswerten} from './model/shared/energie-statistik.mjs?v=1.2.9';
