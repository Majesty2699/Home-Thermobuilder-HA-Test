import {tageslichtModell} from './tageslicht.mjs?v=1.1.55';
import {standardTemperaturSkala,temperaturFarbe,temperaturLegende} from './temperatur-farbskala.mjs?v=1.1.55';
import {klassifiziereMeldung,meldungsStile} from './statusmeldungen.mjs?v=1.1.55';
import {leafState} from './pane-leaf.mjs?v=1.1.55';
import {outdoorSurfaces} from './outdoor.mjs?v=1.1.55';
import {nachbarGeschossFlaechen} from './gebaeudekontext.mjs?v=1.1.55';
import {markerKinds,markerPosition,coverMembers,resolveImportIssue} from './model.mjs?v=1.1.55';
import {activityMetric} from './insights.mjs?v=1.1.55';
/* Studio scene adapter. Existing thermal geometry stays the single source of truth. */
const NS='http://www.w3.org/2000/svg';
const LIMIT=Math.PI/2-.006;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const fmt=(n,d=0)=>n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
const roomId=s=>s.room??String(s.attrs??'').match(/(?:^|\s)data-room="([^"]+)"/)?.[1];
const isFloor=s=>s.kind==='floor'||(/data-zone-type=/.test(s.attrs??'')&&!/data-zone-top=/.test(s.attrs??''));
const colors={invalid:'#ff647c',unbound:'#8799a6'};
export {nachbarGeschossFlaechen} from './gebaeudekontext.mjs?v=1.1.55';

function reading(raw,binding,status,min,max) {
  if(['invalid','offline','unavailable'].includes(status?.status))return {status:'invalid',value:null};
  if(status?.status==='unbound')return {status:'unbound',value:null};
  if(finite(raw)&&raw>=min&&raw<=max)return {status:'valid',value:raw};
  return {status:binding||status?.status==='valid'?'invalid':'unbound',value:null};
}
const tones={idle:'#718da6',active:'#67e2c4',light:'#ffdb75',open:'#73bbff',warm:'#ff9569',supply:'#62bde8',exhaust:'#ffab68'};
const fallbackMetric=(mapped,bad,text)=>({status:bad?'invalid':'unbound',value:null,text:mapped?text:'Nicht verknüpft',color:bad?colors.invalid:colors.unbound});
const countStatus=a=>({valid:a.filter(x=>x==='valid').length,invalid:a.filter(x=>x==='invalid').length,unbound:a.filter(x=>x==='unbound').length});
const validState=(v,states)=>states.includes(v);
const componentState=(c,snapshot,key)=>{
 const v=snapshot.live?.components?.[c.id],bound=Boolean(c[key]);
 if(v?.status==='valid'&&typeof (c.type==='ventilation'?v.running:v.open)==='boolean')return {status:'valid',value:c.type==='ventilation'?v.running:v.open,direction:v.direction};
 if(v?.status==='unbound'||(!bound&&!v))return {status:'unbound'};
 return {status:'invalid'};
};
const openingStates=(c,snapshot)=>{
 const leaves=(c.panes??[]).filter(p=>p.leaf);
 if(!leaves.length)return [componentState(c,snapshot,'contactSensor')];
 return leaves.map(p=>{const state=leafState(p,snapshot.live?.components?.[c.id]?.leaves);return {status:state.status==='unknown'?'invalid':state.status,value:state.open};});
};
const additional=(snapshot,id,kinds,exclude=new Set())=>(snapshot.devices??[]).filter(d=>d.room===id&&kinds.includes(d.kind)&&!exclude.has(d.id));
function lightMetric(snapshot,id){
 const lights=additional(snapshot,id,['light']),known=lights.filter(d=>validState(d.state,['on','off'])),bad=lights.length-known.length,on=known.filter(d=>d.state==='on'),levels=on.map(d=>d.brightness).filter(v=>finite(v)&&v>=0&&v<=100);
 if(!known.length)return fallbackMetric(lights.length,bad,'Lichtstatus unbekannt');
 return {status:bad?'invalid':'valid',value:on.length,text:on.length+'/'+known.length+' Licht an'+(levels.length?' · Ø '+fmt(levels.reduce((a,b)=>a+b,0)/levels.length)+' % Helligkeit':'')+(bad?' · '+bad+' unbekannt':''),color:bad?colors.invalid:on.length?tones.light:tones.idle};
}
function openingMetric(snapshot,id,model){
 const comps=(model.components??[]).filter(c=>c.room===id&&['window','door','balcony'].includes(c.type)),exclude=new Set(comps.flatMap(c=>[c.id,c.contactSensor,...(c.panes??[]).map(p=>p.leaf?.contactSensor)]).filter(Boolean));
 const contacts=[...comps.flatMap(c=>openingStates(c,snapshot)),...additional(snapshot,id,['window','door','contact'],exclude).map(d=>validState(d.state,['on','off'])?{status:'valid',value:d.state==='on'}:{status:'invalid'})];
 const covers=additional(snapshot,id,['cover']).map(d=>validState(d.state,['open','closed','opening','closing','stopped'])?{status:'valid',value:d.state,position:finite(d.position)&&d.position>=0&&d.position<=100?d.position:null}:{status:'invalid'});
 const all=[...contacts,...covers],counts=countStatus(all.map(d=>d.status));if(!all.length)return fallbackMetric(false,false,'Nicht verknüpft');if(!counts.valid)return fallbackMetric(counts.invalid,counts.invalid,counts.invalid?'Öffnungszustand unbekannt':'Nicht verknüpft');
 const open=contacts.filter(d=>d.status==='valid'&&d.value).length,coverOpen=covers.filter(d=>d.status==='valid'&&(finite(d.position)?d.position>0:d.value==='open')).length,moving=covers.filter(d=>['opening','closing'].includes(d.value)).length,unknownPosition=covers.filter(d=>d.status==='valid'&&!finite(d.position)&&d.value==='stopped').length,positions=covers.map(d=>d.position).filter(finite);
 const extra=(covers.length?' · '+coverOpen+' Cover offen'+(positions.length?' · Ø '+fmt(positions.reduce((a,b)=>a+b,0)/positions.length)+' % offen':''):'')+(moving?' · '+moving+' in Bewegung':'')+(unknownPosition?' · '+unknownPosition+' Position unbekannt':'')+(counts.invalid?' · '+counts.invalid+' unbekannt':'')+(counts.unbound?' · '+counts.unbound+' ohne Sensor':'');
 return {status:counts.invalid||unknownPosition?'invalid':counts.unbound?'unbound':'valid',value:open+coverOpen,text:(contacts.some(d=>d.status==='valid')?open+' Fenster/Türen offen':contacts.length?'Fenster/Türen: unbekannt':'Keine Fensterkontakte')+extra,color:counts.invalid||unknownPosition?colors.invalid:counts.unbound?colors.unbound:open+coverOpen+moving?tones.open:tones.idle};
}
function ventilationMetric(snapshot,id,model){
 const comps=(model.components??[]).filter(c=>c.room===id&&c.type==='ventilation'),exclude=new Set(comps.flatMap(c=>[c.id,c.ventStatus]).filter(Boolean));
 const rows=[...comps.map(c=>componentState(c,snapshot,'ventStatus')),...additional(snapshot,id,['fan'],exclude).map(d=>validState(d.state,['on','off'])?{status:'valid',value:d.state==='on'}:{status:'invalid'})],counts=countStatus(rows.map(d=>d.status)),run=rows.filter(d=>d.status==='valid'&&d.value),supply=run.filter(d=>d.direction==='supply').length,exhaust=run.filter(d=>d.direction==='exhaust').length;
 if(!counts.valid)return fallbackMetric(counts.invalid,counts.invalid,counts.invalid?'Lüftungszustand unbekannt':'Nicht verknüpft');
 return {status:counts.invalid?'invalid':counts.unbound?'unbound':'valid',value:run.length,text:run.length+'/'+counts.valid+' Lüfter aktiv'+(supply||exhaust?' · '+supply+' Zuluft / '+exhaust+' Abluft':'')+(counts.invalid?' · '+counts.invalid+' unbekannt':'')+(counts.unbound?' · '+counts.unbound+' ohne Sensor':''),color:counts.invalid?colors.invalid:counts.unbound?colors.unbound:run.length?tones.active:tones.idle};
}
function energyMetric(snapshot,id){
 const rows=(snapshot.energyConsumers??[]).filter(d=>d.room===id),mapped=rows.filter(d=>d.powerEntity),known=mapped.filter(d=>finite(d.powerW)&&d.powerW>=0),invalid=mapped.length-known.length,counters=rows.filter(d=>d.counter&&finite(d.counter.value)).length,counterOnly=rows.filter(d=>!d.powerEntity&&d.counter).length,invalidCounters=rows.filter(d=>d.counter&&!finite(d.counter.value)).length;
 if(!known.length){if(invalid||invalidCounters)return fallbackMetric(true,true,'Energie-/Leistungswerte unbekannt');return {status:rows.length?'valid':'unbound',value:null,text:rows.length?(counters?'Nur Energiezähler · kein W-Messwert':'Kein W-Messwert'):'Keine Verbraucher verknüpft',color:rows.length?tones.idle:colors.unbound};}
 const largest=known.reduce((a,b)=>a.powerW>=b.powerW?a:b);
 return {status:invalid||invalidCounters?'invalid':'valid',value:largest.powerW,text:'Stärkster: '+fmt(largest.powerW)+' W · '+String(largest.label??'Gerät').slice(0,45)+(known.length>1?' · '+known.length+' Messstellen':'')+(counterOnly?' · '+counterOnly+' nur kWh':'')+(invalid+invalidCounters?' · '+(invalid+invalidCounters)+' Messwerte unbekannt':''),color:invalid||invalidCounters?colors.invalid:largest.powerW===0?tones.idle:largest.powerW<100?tones.active:largest.powerW<500?tones.light:tones.warm};
}
function sensorMetric(row,snapshot,model){
 const r=row.r??{},id=r.id,l=snapshot.live??{},s=l.status?.rooms?.[id]??{},comps=(model.components??[]).filter(c=>c.room===id),states=[reading(l.temps?.[id],r.sensor,s.temps,-50,80).status,reading(l.humidity?.[id],r.humiditySensor,s.humidity,0,100).status];
 if(r.thermostat||comps.some(c=>c.type==='radiator'))states.push(reading(l.thermostats?.[id],r.thermostat,s.thermostats,-50,80).status);
 if(r.targetSensor||r.thermostat)states.push(reading(l.targets?.[id],r.targetSensor||r.thermostat,s.targets,0,80).status);
 if(Object.hasOwn(snapshot.co2??{},id)){const c=snapshot.co2[id];states.push(reading(typeof c==='object'?c?.value:c,true,typeof c==='object'?c:null,250,100000).status);}
 for(const c of comps){if(['window','door','balcony'].includes(c.type))states.push(...openingStates(c,snapshot).map(s=>s.status));if(c.type==='ventilation')states.push(componentState(c,snapshot,'ventStatus').status);}
 const exclude=new Set(comps.flatMap(c=>[c.id,c.contactSensor,c.ventStatus]).filter(Boolean));if(r.thermostat)exclude.add(r.thermostat);
 for(const d of additional(snapshot,id,['light','cover','fan','switch','sensor','binary_sensor','window','door','contact','climate'],exclude))states.push(d.state==null||['unknown','unavailable','offline'].includes(d.state)?'invalid':'valid');
 for(const d of (snapshot.energyConsumers??[]).filter(d=>d.room===id)){if(d.powerEntity)states.push(finite(d.powerW)?'valid':'invalid');if(d.counter)states.push(finite(d.counter.value)?'valid':'invalid');}
 const c=countStatus(states);return {status:c.invalid?'invalid':c.unbound?'unbound':'valid',value:c.valid,text:c.valid+' verfügbar · '+c.invalid+' unbekannt · '+c.unbound+' ohne Sensor',color:c.invalid?colors.invalid:c.unbound?colors.unbound:tones.active};
}
export const overlayLegends={
 temperature:[['#68a9ed','< 18 °C'],['#67e2c4','18–24 °C'],['#ff9569','> 24 °C']],
 humidity:[['#e9b86a','< 30 %'],['#69dfca','30–65 %'],['#72a5f2','> 65 %']],
 co2:[['#67e2c4','≤ 1000 ppm'],['#e9b86a','1000–1500 ppm'],['#ff7b82','> 1500 ppm']],
 heat:[['#ff965b','Modellierter Verlust'],['#62bde8','Modellierter Zufluss']],
 activity:[[tones.active,'Aktiv'],[tones.idle,'Inaktiv']],
 energy:[[tones.active,'< 100 W'],[tones.light,'100–500 W'],[tones.warm,'≥ 500 W'],[tones.idle,'0 W / nur kWh']],
 lighting:[[tones.light,'Licht an'],[tones.idle,'Licht aus']],
 openings:[[tones.open,'Offen'],[tones.idle,'Geschlossen / inaktiv']],
 ventilation:[[tones.active,'Lüfter aktiv'],[tones.idle,'Lüfter aus']],
 sensors:[[tones.active,'Verfügbar']],objects:[[tones.active,'Verfügbares Gerät']]
};
export function overlayLegend(overlay,skala=standardTemperaturSkala){const l=overlay==='temperature'?temperaturLegende(skala):overlayLegends[overlay];return l?[...l,...(overlay==='heat'?[]:[[colors.unbound,'Nicht verknüpft'],[colors.invalid,'Unbekannt / offline']])]:[];}
/** Model values are deliberately not substituted for missing sensor readings. */
export function studioRoomMetric(row,snapshot={},overlay='heat',model={},skala=standardTemperaturSkala) {
  const r=row.r||{},id=r.id,l=snapshot.live||{},s=l.status?.rooms?.[id]||{};
  if(overlay==='heat')return finite(row.load)?{status:'model',value:row.load,text:fmt(row.load)+' W (Modell)',color:row.load<0?'#62bde8':row.load>0?'#ff965b':'#9bc7bf'}:{status:'invalid',value:null,text:'Modellwert fehlt',color:colors.invalid};
  if(overlay==='activity'){const a=activityMetric(snapshot,id,model);return {status:a.known?'valid':a.unknown?'invalid':'unbound',value:a.known?a.active:null,text:a.known?a.active+' aktive Zustände'+(a.unknown?' · '+a.unknown+' unbekannt':''):a.unknown?'Zustand unbekannt':'Keine Zustandsdaten',color:a.known?(a.active?'#67e2c4':'#718da6'):a.unknown?colors.invalid:colors.unbound};}
 if(overlay==='lighting')return lightMetric(snapshot,id);
 if(overlay==='openings')return openingMetric(snapshot,id,model);
 if(overlay==='ventilation')return ventilationMetric(snapshot,id,model);
 if(overlay==='energy')return energyMetric(snapshot,id);
 if(overlay==='sensors')return sensorMetric(row,snapshot,model);
 if(overlay==='none'||!overlay)return {status:'none',value:null,text:'',color:null};
  let m,unit,d,paint;
  if(overlay==='temperature'){m=reading(l.temps?.[id],r.sensor,s.temps,-50,80);unit=' °C';d=1;paint=wert=>temperaturFarbe(wert,skala);}
  else if(overlay==='humidity'){m=reading(l.humidity?.[id],r.humiditySensor,s.humidity,0,100);unit=' %';d=1;paint=v=>v<30?'#e9b86a':v>65?'#72a5f2':'#69dfca';}
  else if(overlay==='co2'){const data=snapshot.co2?.[id];m=reading(typeof data==='object'?data?.value:data,r.co2Sensor??data?.entity??data?.entityId??(Object.hasOwn(snapshot.co2||{},id)?'mapped':null),typeof data==='object'?data:undefined,250,100000);unit=' ppm';d=0;paint=v=>v>1500?'#ff7b82':v>1000?'#e9b86a':'#67e2c4';}
  else return {status:'none',value:null,text:'',color:null};
  return {...m,text:m.status==='valid'?fmt(m.value,d)+unit:m.status==='invalid'?'Sensor ungültig / offline':'Nicht verknüpft',color:m.status==='valid'?paint(m.value):colors[m.status]};
}

/** Resolve each explicitly bound blind to its physical opening, independently of heat calculation. */
export function coverOverlay(model,snapshot={},previous={}){
 const out=Object.create(null),used=new Set();
 for(const marker of snapshot.markers??[]){
  if(marker.kind!=='cover'||!marker.coverOpenings)continue;
  const members=coverMembers(model,marker.room,marker.coverOpenings);if(!members||members.some(c=>used.has(c.id)))continue;
  const top=Math.max(...members.map(c=>c.sill+c.height)),bottom=Math.min(...members.map(c=>c.sill));
  const position=marker.status==='valid'&&finite(marker.coverPosition)&&marker.coverPosition>=0&&marker.coverPosition<=100?marker.coverPosition:null,status=position===null?(marker.status==='unbound'?'unbound':'invalid'):'valid';
  const prev=(previous.markers??[]).find(d=>d.id===marker.id&&d.room===marker.room&&d.status==='valid'&&JSON.stringify(d.coverOpenings)===JSON.stringify(marker.coverOpenings)),previousPosition=finite(prev?.coverPosition)&&prev.coverPosition>=0&&prev.coverPosition<=100?prev.coverPosition:null;
  for(const c of members){used.add(c.id);out[c.id]={position,previousPosition,status,top,bottom,label:String(marker.label??'Rollladen').slice(0,120)};}
 }
 return out;
}
const importColors={warning:meldungsStile.import.farbe,error:meldungsStile.import.farbe};
/** Import problems are historical validation findings, distinct from sensor overlays. */
export function importIssueHighlights(model,core,selectedId=null){
 const grouped=new Map();
 for(const issue of model.geometryImportIssues??[]){
  const target=resolveImportIssue(model,issue,core);if(!target||!Object.hasOwn(importColors,issue.severity))continue;
  const key=[target.kind,target.room,target.component??target.wall??''].join('|'),prev=grouped.get(key),selected=issue.id===selectedId;
  if(!prev)grouped.set(key,{...target,id:issue.id,severity:issue.severity,message:issue.message,count:1,selected});
  else{
   prev.count++;
   if(issue.severity==='error')prev.severity='error';
   if(selected){prev.id=issue.id;prev.message=issue.message;prev.selected=true;}
  }
 }
 return [...grouped.values()].sort((a,b)=>Number(b.selected)-Number(a.selected)||Number(b.severity==='error')-Number(a.severity==='error')).map(x=>({...x,color:importColors[x.severity]}));
}
const surfaceAttr=(s,k)=>String(s.attrs??'').match(new RegExp('(?:^|\\s)data-'+k+'="([^"]+)"'))?.[1];
export function importIssueForSurface(surface,highlights){
 const room=roomId(surface),component=surface.component??surfaceAttr(surface,'comp'),wall=surfaceAttr(surface,'wall');
 if(component)return highlights.find(x=>x.kind==='component'&&x.room===room&&x.component===component)??null;
 if(wall)return highlights.find(x=>x.kind==='wall'&&x.room===room&&x.wall===wall)??null;
 // A skipped opening/radiator is explicitly a room-level marker, not a fictional component or wall.
 return null;
}

function cutSignature(core,model,view,exterior){
  if(exterior)return 'outside';
  const a=Math.sin(view.yaw),b=Math.cos(view.yaw);
  return model.rooms.map(r=>core.geometry(r).walls.map(w=>{const n=core.normal(w),v=n[0]*a+n[1]*b;return v>.15?'1':v<-.15?'-':'0';}).join('')).join('|');
}
function anchor(row,core){return [...core.roomLabelAnchor(row.r,row.g),.12];}
// Live warnings are derived from actual assignments and explicit current HA readings only.
export function deviceAlert(bound,reading,live,notIntended=false,diagnosen=[]){return klassifiziereMeldung({gebunden:!!bound,erwartet:!notIntended,live,lesung:reading,diagnosen})?.art??null;}
const alertText=a=>meldungsStile[a]?.text??'Prüfen';
const alertColor=a=>meldungsStile[a]?.farbe??'#ff5368';
const details=(snapshot,entitaet)=>snapshot?.live?.geraeteDiagnosen?.[entitaet]??[];
export function contactAlerts(model,snapshot,core,live,selectedRoom=null,visibleDoors=null,notIntended=[]){
 return (model.components??[]).filter(c=>['window','balcony','door','ventilation'].includes(c.type)&&(!selectedRoom||c.room===selectedRoom)&&(c.type!=='door'||!visibleDoors||visibleDoors.has(c.id))).flatMap(c=>{
  const r=model.rooms.find(r=>r.id===c.room),w=r&&core.geometry(r).walls.find(w=>w.id===c.wall);if(!w)return [];
  const leaves=(c.panes??[]).filter(p=>p.leaf);
  const items=leaves.length?leaves.map(p=>{
   const reading=snapshot?.live?.components?.[c.id]?.leaves?.[p.leaf.id];
   const state=deviceAlert(p.leaf.contactSensor,reading,live,notIntended.includes("component|"+c.id+"|leaf:"+p.leaf.id),details(snapshot,p.leaf.contactSensor)),t=core.tangent(w),n=core.normal(w),reverse=t[0]*n[1]-t[1]*n[0]>0,x=p.left+p.width/2;
   return {id:'sensor-'+c.id+'-'+p.leaf.id,state,offset:c.offset+(reverse?c.width-x:x),z:c.sill+p.bottom+p.height/2,label:p.leaf.role==='door'?'Balkontür':'Fensterflügel',diagnosen:details(snapshot,p.leaf.contactSensor)};
  }):[{id:'sensor-'+c.id,state:deviceAlert(c.type==='ventilation'?c.ventStatus:c.contactSensor,snapshot?.live?.components?.[c.id],live,notIntended.includes('component|'+c.id+'|'+(c.type==='ventilation'?'ventStatus':'contactSensor')),details(snapshot,c.type==='ventilation'?c.ventStatus:c.contactSensor)),diagnosen:details(snapshot,c.type==='ventilation'?c.ventStatus:c.contactSensor),offset:c.offset+c.width/2,z:c.sill+c.height/2,label:core.types[c.type]?.label||c.type}];
  return items.filter(q=>q.state).map(q=>({id:q.id,room:r.id,component:c.type==="door"?c.id:undefined,marker:true,deviceAlert:q.state,color:alertColor(q.state),name:alertText(q.state),title:q.label+' · '+alertText(q.state)+(q.diagnosen?.length?' · '+q.diagnosen.map(meldung=>meldung.text).join(' · '):''),position:[...core.position(w,q.offset),Math.min(r.h,q.z)]}));
 });
}
/** Create a responsive 3D viewport with a functional local SVG fallback. No HA write APIs. */
export function createStudioScene({host,fallback,core,roomActivation='single',componentActivation='radiator',onRoomPreview=()=>{},onRoomSelect=()=>{},onImportIssueSelect=null,onComponentSelect=null,onError=()=>{},rendererFactory=null}={}){
  if(!host||!fallback||!core)throw Error('Studio-Szene: Ziel, Ersatzansicht und Thermomodell erforderlich.');
  const doc=host.ownerDocument,svg=fallback.namespaceURI===NS?fallback:doc.createElementNS(NS,'svg');
  const ownsSvg=svg!==fallback;if(ownsSvg)fallback.append(svg);
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Interaktive Ersatzansicht des Gebäudes');
  svg.setAttribute('tabindex','0');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  Object.assign(svg.style,{width:'100%',height:'100%',display:'block',touchAction:'none',userSelect:'none',cursor:'grab'});
  let current=null,renderer=null,disposed=false,useWebGL=false,failed=false,signature='',fitPending=true,focused=null,cutTimer=0,sceneViewBox=null,letzteSzenenDaten=null;
  let view={yaw:-.65,pitch:.63,zoom:1,pan:[0,0]};
  let fallbackCenter=null,drag=null,lastClick=null,fallbackTween=0,fallbackDraw=0;
  const listeners=[];
  const hostDisplay=host.style.display,fallbackDisplay=fallback.style.display; const setVisible=gl=>{useWebGL=gl;host.hidden=!gl;fallback.hidden=gl;host.style.display=gl?hostDisplay:'none';fallback.style.display=gl?'none':fallbackDisplay||'block';svg.style.display=gl?'none':'block';/* Inactive render paths must not retain old interactive markers. Recovery redraws from current model. */if(gl){svg.replaceChildren();}else if(renderer){try{renderer.setRoomLabels([]);}catch{}}};
  setVisible(false);
  const notify=e=>{try{onError(e instanceof Error?e:new Error(String(e)));}catch{}};
  const err=e=>{if(disposed)return;failed=true;setVisible(false);renderFallback();notify(e);};
  function rows(){return current?.result?.rooms||[];}
  function metricMap(){return new Map(rows().map(row=>[String(row.r.id),studioRoomMetric(row,current.snapshot,current.overlay,current.model,current.temperaturSkala)]));}
  function compactMetric(m,overlay){if(!m?.text)return '';if(overlay==='energy'&&finite(m.value))return fmt(m.value)+' W';if(overlay==='sensors')return m.status==='invalid'?'Störung':m.status==='unbound'?'Sensor fehlt':'OK';if(m.status==='invalid')return 'Offline';if(m.status==='unbound')return 'Nicht verknüpft';if(overlay==='lighting')return m.text.split(' · ')[0];if(overlay==='openings')return m.text.split(' · ')[0];if(overlay==='ventilation')return m.text.split(' · ')[0];return m.text.split(' · ')[0];}
  function markerLabels(){
    const filter={lighting:['light'],energy:['consumer'],openings:['cover','window','door'],ventilation:['fan'],temperature:['sensor','climate'],humidity:['sensor'],co2:['sensor'],activity:['light','fan','switch','cover','climate'],sensors:Object.keys(markerKinds),objects:Object.keys(markerKinds)}[current.overlay]??[];
    return (current.snapshot?.markers??[]).filter(m=>(filter.includes(m.kind)||current.alertsEnabled&&(m.status==='unbound'&&!current.notIntended?.includes('marker|'+m.id+'|entity')||current.radiatorLive&&(m.status==='invalid'||m.diagnosen?.length)))&&(!current.selectedRoom||m.room===current.selectedRoom)).flatMap(m=>{const room=current.model.rooms.find(r=>r.id===m.room),pos=markerPosition(room,m.positionCm);if(!pos)return [];const alert=current.alertsEnabled?deviceAlert(m.status!=='unbound',m,current.radiatorLive,current.notIntended?.includes('marker|'+m.id+'|entity'),m.diagnosen):null,tone=alert?alertColor(alert):m.status==='unbound'?colors.unbound:m.status==='valid'?'#69e7cb':colors.invalid,short=alert?alertText(alert):m.status==='valid'?(m.reading??'OK'):m.status==='unbound'?(current.notIntended?.includes('marker|'+m.id+'|entity')?'Nicht vorgesehen':'nicht verknüpft'):'unbekannt';return [{id:m.id,room:m.room,marker:true,deviceAlert:alert,color:tone,name:short.slice(0,28),title:(m.label??markerKinds[m.kind])+' · '+short,position:pos}];});
  }
  function issueHighlights(){return current.showImportIssues===false?[]:importIssueHighlights(current.model,core,current.selectedImportIssue);}
  function issueLabels(issues=issueHighlights()){
   return issues.filter(x=>!current.selectedRoom||x.room===current.selectedRoom).slice(0,170).map(x=>{
    const prefix=x.severity==='error'?'KONFLIKT':'PRÜFEN',part=x.kind==='room'?'Raum':x.kind==='wall'?'Wand':core.types[current.model.components.find(c=>c.id===x.component)?.type]?.label||'Bauteil';
    return {id:x.id,room:x.room,marker:true,importIssue:true,selected:x.selected,color:x.color,name:(x.selected?'› ':'')+prefix+' · '+part+(x.count>1?' ('+x.count+')':''),title:prefix+' – '+x.message,position:x.position};
   });
  }
  function labels(metrics){return rows().filter(row=>!core.isSpecial(row.r)).map(row=>{
    const m=metrics.get(String(row.r.id)),alert=current.alertsEnabled?deviceAlert(row.r.sensor,current.snapshot?.live?.status?.rooms?.[row.r.id]?.temps,current.radiatorLive,current.notIntended?.includes('room|'+row.r.id+'|sensor'),details(current.snapshot,row.r.sensor)):null;return {id:String(row.r.id),room:String(row.r.id),name:row.r.name,selected:current.previewRoom===row.r.id,subtitle:alert?null:!row.r.sensor&&current.notIntended?.includes('room|'+row.r.id+'|sensor')?'Nicht vorgesehen':compactMetric(m,current.overlay),title:[row.r.name,alert?'Raumtemperatur: '+alertText(alert)+(details(current.snapshot,row.r.sensor).length?' · '+details(current.snapshot,row.r.sensor).map(meldung=>meldung.text).join(' · '):''):m?.text].filter(Boolean).join(' \u00b7 '),position:anchor(row,core),...(alert?{deviceAlert:alert,color:alertColor(alert)}:{})};
  });}
  function options(){return {dashboard:true,dashboardStyle:current.theme==='neon'?'neon':'architectural',compactLabels:true,labels:false,roomLabels:false,heat:!current.presentationMode&&current.overlay==='heat',arrows:!current.presentationMode&&current.overlay==='heat',live:current.snapshot?.live??{},previousLive:current.coverPrior?.live,studioNotIntended:current.notIntended??[],studioProfileReady:current.profileReady!==false,studioThermostats:Object.fromEntries(current.model.components.filter(component=>component.type==='radiator').map(component=>{const id=component.id,b=current.radiatorBindings?.[id];return [id,{climate:b?.climate,status:current.radiatorLive===true?current.snapshot?.radiators?.[id]?.climate?.status:null,notIntended:current.notIntended?.includes('radiator|'+id+'|climate'),diagnosen:details(current.snapshot,b?.climate)}];})),reducedMotion:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,studioCovers:coverOverlay(current.model,current.snapshot,current.coverPrior),cut:!current.exterior,outside:!!current.exterior,yaw:view.yaw,pitch:view.pitch};}
  function surfaces(){
    const items=[],arrows=[],metrics=metricMap(),issues=issueHighlights(),sichtVarianten=new Map();
    const wandNormalen=new Map(),bauteilNormalen=new Map();for(const raum of current.model.rooms){for(const wand of core.geometry(raum).walls){const norm=core.normal(wand);wandNormalen.set(raum.id+"|"+wand.id,norm);}}for(const bauteil of current.model.components)bauteilNormalen.set(bauteil.id,wandNormalen.get(bauteil.room+"|"+bauteil.wall));
    let teilflaechen=[],dynamisch=!current.exterior;
    function sammleFlaechen(richtung,mask){teilflaechen=[];core.isoSVG(current.model,current.result,{component:current.selectedComponent}, {...options(),cutFacingOverride:richtung,onSurface:s=>{
      const id=String(roomId(s)),m=metrics.get(id),issue=s.attrs?.includes('data-part="thermostat"')?null:importIssueForSurface(s,issues);
      if(issue&&s.fill!=='none'){
       const attrs=String(s.attrs??'').replace(/\sdata-component-status="[^"]*"/g,'')+' data-import-issue="'+issue.id+'" data-component-status="import"'+(issue.selected?' data-import-issue-selected="true"':'');
       teilflaechen.push({...s,attrs,fill:issue.color,stroke:issue.color,motion:issue.selected?{...s.motion,pulse:true}:s.motion});
       return;
      }
      if(current.selectedComponent&&s.attrs?.includes('data-comp="'+current.selectedComponent+'"')){teilflaechen.push({...s,stroke:'#6af2ff',attrs:s.attrs+' data-studio-selected="true"',motion:{...s.motion,pulse:true}});return;}
      if(current.presentationMode||!m?.color||!isFloor(s)){teilflaechen.push(s);return;}
      teilflaechen.push({...s,fill:m.color,stroke:m.color,attrs:s.attrs+' data-studio-overlay="true"'});
      // Existing renderer intentionally uses muted neon floors. Provide a real
      // outline for unavailable bindings, without pretending these are temperatures.
      if(m.status==='invalid')teilflaechen.push({...s,points:s.points.map(([x,y,z])=>[x,y,z+.012]),fill:'none',stroke:m.color,attrs:s.attrs+' data-component-status="'+m.status+'"'});
    },onHeatArrow:a=>{if(mask===1)arrows.push(a);}});
    for(const flaeche of teilflaechen){const bauteil=surfaceAttr(flaeche,"comp"),wand=surfaceAttr(flaeche,"wall"),norm=bauteil?bauteilNormalen.get(bauteil):wand?wandNormalen.get(roomId(flaeche)+"|"+wand):null;const attrs=String(flaeche.attrs??"").replace(/\sdata-cut-wall="[^"]*"/g,"");const key=JSON.stringify({...flaeche,attrs});const bisher=sichtVarianten.get(key);if(bisher)bisher.mask|=mask;else sichtVarianten.set(key,{flaeche,norm,mask});}}
    if(current.exterior){sammleFlaechen(undefined,1);for(const {flaeche} of sichtVarianten.values())items.push(flaeche);}else{for(const [richtung,mask] of [[-1,1],[0,2],[1,4]])sammleFlaechen(richtung,mask);for(const {flaeche,norm,mask} of sichtVarianten.values())items.push(norm&&mask!==7?{...flaeche,cutaway:[norm[0],norm[1],mask]}:flaeche);}
    if(items.length>22000&&dynamisch){items.length=0;sichtVarianten.clear();arrows.length=0;sammleFlaechen(undefined,1);for(const {flaeche} of sichtVarianten.values())items.push(flaeche);dynamisch=false;}
    if(current.gebaeudekontext)items.push(...nachbarGeschossFlaechen(current.model,core,current.theme,{gelaenderHoehe:current.railingHeight}));items.push(...outdoorSurfaces(current.model,core,{theme:current.theme,railingHeight:current.railingHeight}));return {items,arrows,metrics,issues,dynamisch};
  }
  function applyFallbackBox(){
    if(!sceneViewBox)return;
    const [x,y,w,h]=sceneViewBox,cx=(fallbackCenter?.[0]??x+w/2)+view.pan[0],cy=(fallbackCenter?.[1]??y+h/2)+view.pan[1],z=clamp(view.zoom,.8,8);
    svg.setAttribute('viewBox',[cx-w/z/2,cy-h/z/2,w/z,h/z].join(' '));
  }
  function aktualisiereFallbackFarben(m){
    const weich=current.presentationMode&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for(const node of svg.querySelectorAll('[data-zone-type]:not([data-zone-top])')){const metric=m.get(node.getAttribute('data-room'));if(!node.hasAttribute('data-presentation-base-fill'))node.setAttribute('data-presentation-base-fill',node.getAttribute('fill')??'#d7dede');node.style.transition=weich?'fill 500ms ease, fill-opacity 500ms ease':'';node.style.fill=metric?.color??node.getAttribute('data-presentation-base-fill');node.style.fillOpacity=metric?.color?(current.theme!=='neon'?'.72':'.44'):'1';}
    for(const node of svg.querySelectorAll('[data-floor-boundary]:not([data-zone-top])')){const metric=m.get(node.getAttribute('data-room'));if(!node.hasAttribute('data-presentation-base-stroke'))node.setAttribute('data-presentation-base-stroke',node.getAttribute('stroke')??'#aabfc9');node.style.transition=weich?'stroke 500ms ease':'';node.style.stroke=metric?.color??node.getAttribute('data-presentation-base-stroke');node.style.strokeWidth=metric?.status==='invalid'||metric?.status==='unbound'?'2.3':'';}
  }
  function fallbackPraesentationPfeile(){
    for(const node of svg.querySelectorAll('[data-heat-arrow]'))node.remove();
    if(current.overlay!=='heat')return;
    const projection=core.isoSVG(current.model,current.result,{}, {...options(),arrows:true,heat:false});const temp=doc.createElementNS(NS,'svg');temp.innerHTML=projection.body;for(const node of temp.querySelectorAll('[data-heat-arrow]'))svg.append(node);
  }
  function renderFallbackLabels(m,issues){
    for(const node of svg.querySelectorAll('[data-studio-marker],[data-room-label]'))node.remove();
    if(typeof core.projectIso==='function')for(const label of [...(current.exterior?[]:[...markerLabels(),...(current.alertsEnabled?contactAlerts(current.model,current.snapshot,core,current.radiatorLive,current.selectedRoom,new Set([...svg.querySelectorAll('[data-part="door-leaf"]')].map(e=>e.getAttribute('data-comp'))),current.notIntended??[]):[])]),...issueLabels(issues),...(current.exterior?[]:labels(m))]){
      const [x,y]=core.projectIso(current.model,view.yaw,view.pitch,label.position);
      const text=doc.createElementNS(NS,'text');text.setAttribute('x',x);text.setAttribute('y',y);text.setAttribute('text-anchor','middle');text.setAttribute('font-size','12');text.setAttribute('font-weight','600');text.setAttribute('fill',['architectural','daylight'].includes(current.theme)?'#204354':'#eeffff');text.setAttribute('paint-order','stroke');text.setAttribute('stroke',['architectural','daylight'].includes(current.theme)?'#ffffff':'#091724');text.setAttribute('stroke-width','3');text.setAttribute('data-room',label.room??label.id);if(label.marker){text.setAttribute('data-studio-marker',label.id);text.setAttribute('fill',label.color);text.setAttribute('font-size','12');const dot=doc.createElementNS(NS,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y-11);dot.setAttribute('r','5');dot.setAttribute('fill',label.color);dot.setAttribute('stroke','#142331');dot.setAttribute('data-room',label.room);dot.setAttribute('data-studio-marker',label.id);if(label.deviceAlert){if(meldungsStile[label.deviceAlert]?.blinken){dot.classList.add('thermostat-unbound');text.classList.add('thermostat-unbound');}dot.setAttribute('data-device-alert',label.deviceAlert);text.setAttribute('data-device-alert',label.deviceAlert);}if(label.importIssue){dot.setAttribute('data-import-issue-marker',label.id);text.setAttribute('data-import-issue-marker',label.id);if(label.selected){dot.setAttribute('stroke','#ffffff');dot.setAttribute('stroke-width','2');text.setAttribute('font-size','15');}}svg.append(dot);}text.textContent=label.name;if(!label.marker){text.setAttribute("data-room-label",label.id);if(label.deviceAlert){text.setAttribute("data-device-alert",label.deviceAlert);const punkt=doc.createElementNS(NS,"tspan");punkt.textContent="\u25cf ";punkt.setAttribute("fill",alertColor(label.deviceAlert));if(meldungsStile[label.deviceAlert]?.blinken)punkt.setAttribute("class","thermostat-unbound");text.prepend(punkt);}if(label.subtitle){const zeile=doc.createElementNS(NS,"tspan");zeile.setAttribute("x",x);zeile.setAttribute("dy","13");zeile.setAttribute("font-size","10");zeile.textContent=label.subtitle;text.append(zeile);}}const title=doc.createElementNS(NS,'title');title.textContent=label.title??label.name;text.append(title);svg.append(text);
    }
  }
  function renderFallback(){
    if(disposed||useWebGL||!current?.model||!current?.result)return;
    const m=metricMap(),issues=issueHighlights(),scene=core.isoSVG(current.model,current.result,{room:current.selectedRoom,component:current.selectedComponent},{...options(),reducedMotion:true,smoothCutaway:true});
    svg.innerHTML=scene.body;for(const node of svg.querySelectorAll('[data-thermostat-state=offline],[data-thermostat-state=warning]'))node.classList.add('thermostat-unbound');
    sceneViewBox=core.ansichtOrbitBox(current.model,view.yaw,view.pitch);
    if(sceneViewBox.length!==4||!sceneViewBox.every(finite))sceneViewBox=[-400,-300,800,600];
    pulsBodenFallback(current.previewRoom??current.selectedRoom);
    if(current.selectedComponent)for(const node of svg.querySelectorAll('polygon[data-comp]'))if(node.getAttribute('data-comp')===current.selectedComponent){node.setAttribute('stroke','#6af2ff');node.setAttribute('stroke-width','2.3');node.setAttribute('data-studio-selected','true');}
    const tiefe=flaeche=>flaeche.points.reduce((summe,[x,y,z])=>summe+(x*Math.sin(view.yaw)+y*Math.cos(view.yaw))*Math.cos(view.pitch)+z*Math.sin(view.pitch),0)/flaeche.points.length;
    const kontext=current.gebaeudekontext?nachbarGeschossFlaechen(current.model,core,current.theme,{gelaenderHoehe:current.railingHeight}).sort((a,b)=>tiefe(a)-tiefe(b)):[],outside=[...kontext,...outdoorSurfaces(current.model,core,{theme:current.theme,railingHeight:current.railingHeight})],projected=[],outdoorGroup=doc.createElementNS(NS,'g');svg.insertBefore(outdoorGroup,svg.firstChild);
    for(const s of outside){
      const ps=s.points.map(p=>core.projectIso(current.model,view.yaw,view.pitch,p));projected.push(...ps);
      const poly=doc.createElementNS(NS,'polygon');poly.setAttribute('points',ps.map(p=>p.slice(0,2).join(',')).join(' '));poly.setAttribute('fill',s.fill);poly.setAttribute('fill-opacity',String(s.opacity));poly.setAttribute('stroke',s.stroke);poly.setAttribute('stroke-width','1.2');if(s.kind==='context'){poly.setAttribute('data-building-context',s.attrs.match(/data-building-context="([^"]+)"/)?.[1]??'schematic');poly.setAttribute('pointer-events','none');outdoorGroup.append(poly);continue;}poly.setAttribute('data-outdoor',String(s.attrs.match(/data-outdoor="([^"]+)"/)?.[1]??''));const part=s.attrs.match(/data-outdoor-part="([^"]+)"/)?.[1]??'';poly.setAttribute('data-outdoor-part',part);if(!part.startsWith('railing-')&&s.attrs.includes('data-outdoor-elevation="unknown"'))poly.setAttribute('stroke-dasharray','5 3');outdoorGroup.append(poly);
    }
    if(outside.length)sceneViewBox=core.ansichtOrbitBox(current.model,view.yaw,view.pitch,outside.flatMap(flaeche=>flaeche.points));
    if(current.presentationMode)aktualisiereFallbackFarben(m);else for(const node of svg.querySelectorAll('[data-zone-type]:not([data-zone-top])')){
      const metric=m.get(node.getAttribute('data-room'));if(metric?.color){node.setAttribute('fill',metric.color);node.setAttribute('fill-opacity',current.theme!=='neon'?'.72':'.44');}
    }
    if(!current.presentationMode)for(const node of svg.querySelectorAll('[data-floor-boundary]:not([data-zone-top])')){
      const metric=m.get(node.getAttribute('data-room'));if(metric?.color){node.setAttribute('stroke',metric.color);if(metric.status==='invalid'||metric.status==='unbound')node.setAttribute('stroke-width','2.3');}
    }
    for(const node of svg.querySelectorAll('polygon[data-comp],polygon[data-wall]')){
     if(node.getAttribute('data-part')==='thermostat')continue;
     const issue=importIssueForSurface({room:node.getAttribute('data-room'),component:node.getAttribute('data-comp')||undefined,attrs:'data-wall="'+(node.getAttribute('data-wall')??'')+'"'},issues);
     if(!issue)continue;
     node.setAttribute('data-import-issue',issue.id);node.setAttribute('fill',issue.color);node.setAttribute('fill-opacity',issue.selected?'.88':'.64');node.setAttribute('stroke',issue.color);node.setAttribute('stroke-width',issue.selected?'3.5':'2');
     if(issue.selected)node.setAttribute('data-import-issue-selected','true');
    }
    renderFallbackLabels(m,issues);if(current.presentationMode)fallbackPraesentationPfeile();
    if(focused&&typeof core.projectIso==='function'){
      const row=rows().find(row=>String(row.r.id)===focused);fallbackCenter=row?core.projectIso(current.model,view.yaw,view.pitch,anchor(row,core)):null;
    }
    svg.style.background=current.theme==='tageslauf'?tageslichtModell(current.model.northAzimuthDegrees,current.snapshot).hintergrund:current.theme==='daylight'?'radial-gradient(ellipse at 38% 30%,#fbfaf6,#e2e8e5 65%,#c6d1d1)':current.theme==='architectural'?'#dce8e9':current.theme==='evening'?'radial-gradient(ellipse at 42% 42%,#65515b,#293045 55%,#151b2a 90%)':'#071723';applyFallbackBox();
  }
  function aktualisiereWebGLAnzeige(data){
    renderer.setSolarLighting?.(current.theme==='tageslauf'?tageslichtModell(current.model.northAzimuthDegrees,current.snapshot):null);
    if(current.presentationMode)renderer.setPresentationColors?.([...data.metrics].map(([id,m])=>({id,color:m.color,opacity:['invalid','unbound'].includes(m.status)?.32:.65})));renderer.setHeatArrows(current.presentationMode&&current.overlay==='heat'?core.heatFlowArrows(current.model,current.result,{room:current.selectedRoom,component:current.selectedComponent},{...options(),arrows:true}):data.arrows);
      const tuerSichtregeln=new Map();for(const flaeche of data.items.filter(s=>surfaceAttr(s,"part")==="door-leaf")){const id=surfaceAttr(flaeche,"comp"),regel=flaeche.cutaway;if(!tuerSichtregeln.has(id))tuerSichtregeln.set(id,regel??null);else{const bisher=tuerSichtregeln.get(id);tuerSichtregeln.set(id,bisher&&regel?[bisher[0],bisher[1],bisher[2]|regel[2]]:null);}}
      const kontaktHinweise=current.alertsEnabled?contactAlerts(current.model,current.snapshot,core,current.radiatorLive,current.selectedRoom,new Set(tuerSichtregeln.keys()),current.notIntended??[]).map(hinweis=>({...hinweis,cutaway:hinweis.component?tuerSichtregeln.get(hinweis.component):undefined})):[];
      renderer.setRoomLabels([...(current.exterior?[]:[...labels(data.metrics)]),...issueLabels(data.issues),...(current.exterior?[]:[...markerLabels(),...kontaktHinweise])]);
      renderer.setPreviewRoom?.(current.previewRoom??current.selectedRoom);
  }
  function draw(fit=false){
    if(disposed||!current?.model||!current?.result)return;
    if(!renderer||!useWebGL){renderFallback();return;}
    try{
      const data=surfaces();current.dynamischerSchnitt=data.dynamisch;renderer.setStyle(current.theme==='tageslauf'?'daylight':['neon','evening','architectural','daylight'].includes(current.theme)?current.theme:'neon');
      signature=cutSignature(core,current.model,view,current.exterior);
      renderer.setSurfaces(data.items,{fit,praesentation:!!current.presentationMode});letzteSzenenDaten=data;aktualisiereWebGLAnzeige(data);renderer.resize();
    }catch(e){err(e);}
  }
  function queueFallbackDraw(){if(fallbackDraw||disposed)return;fallbackDraw=requestAnimationFrame(()=>{fallbackDraw=0;if(!disposed&&!useWebGL)renderFallback();});}
  // Retain the last valid cutaway while the camera is moving. Rebuilding surfaces,
  // labels and GPU buffers on every crossed wall angle blocks the render thread.
  // Reconcile exactly once after the final camera update; model/live edits still draw immediately.
  function queueViewDraw(){
    if(disposed||!useWebGL||!current)return;
    if(cutTimer)clearTimeout(cutTimer);cutTimer=0;
    // Camera-dependent visibility is updated by the native renderer; no CPU/GL rebuild.
    if(renderer?.cutawayOpacity&&current.dynamischerSchnitt)return;
    if(view.interacting)return;
    cutTimer=setTimeout(()=>{cutTimer=0;if(disposed||!useWebGL||!current)return;const next=cutSignature(core,current.model,view,current.exterior);if(next!==signature)draw(false);},100);
  }
  function tweenFallback(zoom,center){if(fallbackTween)cancelAnimationFrame(fallbackTween);const vb=sceneViewBox;if(!vb||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){view.zoom=zoom;fallbackCenter=center;view.pan=[0,0];applyFallbackBox();return;}const base=[vb[0]+vb[2]/2,vb[1]+vb[3]/2],fromCenter=[(fallbackCenter?.[0]??base[0])+view.pan[0],(fallbackCenter?.[1]??base[1])+view.pan[1]],to=center??base,fromZoom=view.zoom,start=performance.now();view.pan=[0,0];const tick=now=>{const t=clamp((now-start)/340,0,1),k=1-Math.pow(1-t,3);view.zoom=fromZoom+(zoom-fromZoom)*k;fallbackCenter=[fromCenter[0]+(to[0]-fromCenter[0])*k,fromCenter[1]+(to[1]-fromCenter[1])*k];applyFallbackBox();if(t<1)fallbackTween=requestAnimationFrame(tick);else{fallbackTween=0;fallbackCenter=center;applyFallbackBox();}};fallbackTween=requestAnimationFrame(tick);}
  function pulsBodenFallback(id){for(const node of svg.querySelectorAll('polygon[data-room]')){const aktiv=id!=null&&node.getAttribute('data-room')===id&&!node.hasAttribute('data-comp')&&!node.hasAttribute('data-wall')&&!node.hasAttribute('data-zone-top');node.classList.toggle('raum-boden-puls',aktiv);}}
  function previewRoom(id){if(!current)return;current.previewRoom=id??null;if(renderer&&useWebGL)renderer.setPreviewRoom?.(id??current.selectedRoom);else {pulsBodenFallback(id??current.selectedRoom);for(const label of svg.querySelectorAll('[data-room-label]')){const active=label.getAttribute('data-room')===id;label.setAttribute('data-room-preview',String(active));label.setAttribute('stroke',active?'#75e6fa':['architectural','daylight'].includes(current.theme)?'#ffffff':'#091724');}}}
  function focusRoom(id){
    if(disposed)return false;
    const row=rows().find(r=>String(r.r.id)===String(id));if(!row)return false;
    focused=String(id);if(renderer&&useWebGL)return renderer.focusRoom(focused,{animate:true});
    const from=fallbackCenter;renderFallback();const to=fallbackCenter;fallbackCenter=from;tweenFallback(2,to);return true;
  }
  function focusIssue(id){
    if(disposed||!current)return false;
    const issue=(current.model.geometryImportIssues??[]).find(x=>x.id===id),target=resolveImportIssue(current.model,issue,core);
    if(!target)return false;
    if(target.wall){
     const room=current.model.rooms.find(r=>r.id===target.room),wall=room&&core.geometry(room).walls.find(w=>w.id===target.wall);
     if(wall){const n=core.normal(wall);const yaw=Math.atan2(-n[0],-n[1])+.35;view={...view,yaw,pitch:.63};if(renderer&&useWebGL){renderer.setView({yaw,pitch:.63});draw(false);}else renderFallback();}
    }
    return focusRoom(target.room);
  }
  function reset(){
    focused=null;if(renderer&&useWebGL){renderer.resetView({animate:true});return;}
    tweenFallback(1,null);
  }
  function update(data){
    if(disposed||!data?.model||!data?.result)return;
    const prior=current;current={...data,theme:data.theme||'neon',overlay:data.overlay??'heat',snapshot:data.snapshot||{},coverPrior:prior?.model===data.model?prior.snapshot:{},bewegungReduziert:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
    const fit=data.fit===true||!prior;fitPending=fitPending||fit;if(fit&&(!prior||prior.model!==data.model)){if(fallbackTween)cancelAnimationFrame(fallbackTween);fallbackTween=0;view.zoom=1;view.pan=[0,0];fallbackCenter=null;focused=null;}
    const nurPraesentation=!fit&&prior?.presentationMode&&current.presentationMode&&prior.overlay!==current.overlay&&prior.model===current.model&&prior.snapshot===current.snapshot&&prior.result===current.result&&prior.theme===current.theme&&prior.gebaeudekontext===current.gebaeudekontext&&prior.bewegungReduziert===current.bewegungReduziert;if(nurPraesentation&&useWebGL&&letzteSzenenDaten){current.dynamischerSchnitt=prior.dynamischerSchnitt;aktualisiereWebGLAnzeige({...letzteSzenenDaten,metrics:metricMap()});}else if(nurPraesentation&&!useWebGL){const m=metricMap();aktualisiereFallbackFarben(m);fallbackPraesentationPfeile();renderFallbackLabels(m,issueHighlights());}else draw(fit);if(useWebGL)fitPending=false;
    if(data.selectedRoom!=null&&String(data.selectedRoom)!==focused&&(!prior||prior.selectedRoom!==data.selectedRoom))focusRoom(data.selectedRoom);
    else if(prior?.selectedRoom!=null&&data.selectedRoom==null&&focused)reset();
  }
  const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);listeners.push(()=>target.removeEventListener(type,fn,opts));};
  listen(svg,'contextmenu',e=>e.preventDefault());
  listen(svg,'pointerdown',e=>{if(![0,1,2].includes(e.button))return;if(fallbackTween){cancelAnimationFrame(fallbackTween);fallbackTween=0;}drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.button===1||e.button===2||e.shiftKey,idRoom:e.target.closest?.('[data-room]')?.getAttribute('data-room'),idComponent:e.target.closest?.(componentActivation==='all'?'[data-comp]':'[data-radiator][data-comp]')?.getAttribute('data-comp'),componentPart:e.target.closest?.(componentActivation==='all'?'[data-comp]':'[data-radiator][data-comp]')?.getAttribute('data-part'),idIssue:e.target.closest?.('[data-import-issue],[data-import-issue-marker]')?.getAttribute('data-import-issue')||e.target.closest?.('[data-import-issue-marker]')?.getAttribute('data-import-issue-marker')};try{svg.setPointerCapture(e.pointerId);}catch{}});
  listen(svg,'pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<4&&!drag.moved)return;drag.moved=true;lastClick=null;
    if(drag.pan){const rect=svg.getBoundingClientRect();const units=Math.max((sceneViewBox?.[2]||800)/Math.max(1,rect.width),(sceneViewBox?.[3]||600)/Math.max(1,rect.height))/view.zoom;view.pan=[view.pan[0]-dx*units,view.pan[1]-dy*units];applyFallbackBox();}
    else{view.yaw-=dx*.009;view.pitch=clamp(view.pitch+dy*.009,.04,LIMIT);queueFallbackDraw();}
  });
  const end=(e,canceled=false)=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(!canceled&&!d.moved&&!d.pan){if(d.idIssue&&onImportIssueSelect){lastClick=null;onImportIssueSelect(d.idIssue);return;}if(d.idComponent&&onComponentSelect){lastClick=null;onComponentSelect(d.idComponent,{part:d.componentPart});return;}if(roomActivation==='double'){const now=performance.now(),prior=lastClick;lastClick={id:d.idRoom,at:now,x:e.clientX,y:e.clientY};if(prior&&prior.id===d.idRoom&&now-prior.at<=420&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=24){lastClick=null;if(d.idRoom)focusRoom(d.idRoom);else reset();onRoomSelect(d.idRoom??null);}else onRoomPreview(d.idRoom);}else if(d.idRoom){focusRoom(d.idRoom);onRoomSelect(d.idRoom);}}};
  listen(svg,'pointerup',e=>end(e));listen(svg,'pointercancel',e=>end(e,true));listen(svg,'lostpointercapture',e=>end(e,true));
  listen(svg,'wheel',e=>{e.preventDefault();view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?svg.clientHeight:1)*.0015),.8,8);applyFallbackBox();},{passive:false});
  listen(svg,'dblclick',e=>{e.preventDefault();if(roomActivation!=='double')reset();});
  listen(svg,'keydown',e=>{const moves={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};if(moves[e.key]){e.preventDefault();view.yaw+=moves[e.key][0];view.pitch=clamp(view.pitch+moves[e.key][1],.04,LIMIT);renderFallback();}else if(e.key==='Home'||e.key==='Escape'){e.preventDefault();reset();if(roomActivation==='double')onRoomSelect(null);}});

  async function init(){
    try{
      const factory=rendererFactory||(await import('../scene-3d.mjs?v=1.1.55')).createScene3D;if(disposed)return;
      // The WebGL canvas must have a laid-out parent to calculate initial dimensions.
      setVisible(true);
      renderer=factory(host,{presentation:'dashboard',roomActivation,componentActivation,onRoomPreview,onImportIssueSelect,onComponentSelect,style:current?.theme||'neon',onRoomSelect:id=>{focused=id==null?null:String(id);onRoomSelect(id);},onFocusChange:id=>{focused=id==null?null:String(id);},onViewChange:v=>{view={...view,...v};queueViewDraw();},onError:err});
      if(!renderer?.setSurfaces)throw Error('WebGL-Szene nicht verfügbar.');
      renderer.setView({yaw:view.yaw,pitch:view.pitch});draw(fitPending);fitPending=false;
      if(focused)focusRoom(focused);
      if(renderer.canvas)listen(renderer.canvas,'webglcontextrestored',()=>{
        if(disposed||!failed)return;failed=false;setVisible(true);renderer.resize();draw(true);
      });
    }catch(e){err(e);}
  }
  void init();
  function dispose(){
    if(disposed)return;disposed=true;if(cutTimer)clearTimeout(cutTimer);if(fallbackTween)cancelAnimationFrame(fallbackTween);if(fallbackDraw)cancelAnimationFrame(fallbackDraw);for(const off of listeners.splice(0))off();renderer?.dispose();renderer=null;current=null;drag=null;
    if(ownsSvg)svg.remove();else svg.textContent='';
  }
  return {update,previewRoom,focusRoom,focusIssue,reset,dispose};
}


