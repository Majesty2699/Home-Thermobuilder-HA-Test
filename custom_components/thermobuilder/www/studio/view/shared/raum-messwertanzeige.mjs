/* Gemeinsame, rein darstellungsbezogene Messwertklassifikation. Kein Renderer, Netzwerk oder Speicher. */
import {standardTemperaturSkala,temperaturFarbe,temperaturLegende} from '../../temperatur-farbskala.mjs?v=1.1.63';
import {leafState} from '../../pane-leaf.mjs?v=1.1.63';
import {activityMetric} from '../../insights.mjs?v=1.1.63';
const finite=wert=>typeof wert==='number'&&Number.isFinite(wert),fmt=(wert,stellen=0)=>wert.toLocaleString('de-DE',{minimumFractionDigits:stellen,maximumFractionDigits:stellen});
export const messwertFarben=Object.freeze({invalid:'#ff647c',unbound:'#8799a6'});const colors=messwertFarben;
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
 if(v?.status==='valid'&&typeof (c.type==='ventilation'?v.running:v.open)==='boolean')return {status:'valid',value:c.type==='ventilation'?v.running:v.open,direction:v.directionStatus==='invalid'?null:v.direction};
 if(v?.status==='unbound'||(!bound&&!v))return {status:'unbound'};
 return {status:'invalid'};
};
const openingStates=(c,snapshot)=>{
 const leaves=(c.panes??[]).filter(p=>p.leaf);
 if(!leaves.length)return [componentState(c,snapshot,'contactSensor')];
 return leaves.filter(p=>p.leaf.contactSensor).map(p=>{const state=leafState(p,snapshot.live?.components?.[c.id]?.leaves);return {status:state.status==='unknown'?'invalid':state.status,value:state.open};});
};
const additional=(snapshot,id,kinds,exclude=new Set())=>(snapshot.devices??[]).filter(d=>d.room===id&&kinds.includes(d.kind)&&!exclude.has(d.id));
function lightMetric(snapshot,id){
 const lights=additional(snapshot,id,['light']),known=lights.filter(d=>validState(d.state,['on','off'])),bad=lights.length-known.length,on=known.filter(d=>d.state==='on'),levels=on.map(d=>d.brightness).filter(v=>finite(v)&&v>=0&&v<=100);
 if(!known.length)return fallbackMetric(lights.length,bad,'Lichtstatus unbekannt');
 return {status:bad?'invalid':'valid',value:on.length,text:on.length+'/'+known.length+' Licht an'+(levels.length?' · Ø '+fmt(levels.reduce((a,b)=>a+b,0)/levels.length)+' % Helligkeit':'')+(bad?' · '+bad+' unbekannt':''),color:bad?colors.invalid:on.length?tones.light:tones.idle};
}
function openingMetric(snapshot,id,model){
 const comps=(model.components??[]).filter(c=>c.room===id&&['window','door','balcony'].includes(c.type)),exclude=new Set(comps.flatMap(c=>[c.id,c.contactSensor,...(c.panes??[]).map(p=>p.leaf?.contactSensor)]).filter(Boolean));
 const contacts=[...comps.filter(c=>c.contactSensor||(c.panes??[]).some(p=>p.leaf?.contactSensor)).flatMap(c=>openingStates(c,snapshot)),...additional(snapshot,id,['window','door','contact'],exclude).map(d=>validState(d.state,['on','off'])?{status:'valid',value:d.state==='on'}:{status:'invalid'})];
 const covers=additional(snapshot,id,['cover']).map(d=>validState(d.state,['open','closed','opening','closing','stopped'])?{status:'valid',value:d.state,position:finite(d.position)&&d.position>=0&&d.position<=100?d.position:null}:{status:'invalid'});
 const all=[...contacts,...covers],counts=countStatus(all.map(d=>d.status));if(!all.length)return fallbackMetric(false,false,'Nicht verknüpft');if(!counts.valid)return fallbackMetric(counts.invalid,counts.invalid,counts.invalid?'Öffnungszustand unbekannt':'Nicht verknüpft');
 const open=contacts.filter(d=>d.status==='valid'&&d.value).length,coverOpen=covers.filter(d=>d.status==='valid'&&(finite(d.position)?d.position>0:d.value==='open')).length,moving=covers.filter(d=>['opening','closing'].includes(d.value)).length,unknownPosition=covers.filter(d=>d.status==='valid'&&!finite(d.position)&&d.value==='stopped').length,positions=covers.map(d=>d.position).filter(finite);
 const extra=(covers.length?' · '+coverOpen+' Cover offen'+(positions.length?' · Ø '+fmt(positions.reduce((a,b)=>a+b,0)/positions.length)+' % offen':''):'')+(moving?' · '+moving+' in Bewegung':'')+(unknownPosition?' · '+unknownPosition+' Position unbekannt':'')+(counts.invalid?' · '+counts.invalid+' unbekannt':'')+(counts.unbound?' · '+counts.unbound+' ohne Sensor':'');
 return {status:counts.invalid||unknownPosition?'invalid':counts.unbound?'unbound':'valid',value:open+coverOpen,text:(contacts.some(d=>d.status==='valid')?open+' Fenster/Türen offen':contacts.length?'Fenster/Türen: unbekannt':'Keine Fensterkontakte')+extra,color:counts.invalid||unknownPosition?colors.invalid:counts.unbound?colors.unbound:open+coverOpen+moving?tones.open:tones.idle};
}
function ventilationMetric(snapshot,id,model){
 const comps=(model.components??[]).filter(c=>c.room===id&&c.type==='ventilation'),exclude=new Set(comps.flatMap(c=>[c.id,c.ventStatus]).filter(Boolean));
 const rows=[...comps.filter(c=>c.ventStatus).map(c=>componentState(c,snapshot,'ventStatus')),...additional(snapshot,id,['fan'],exclude).map(d=>validState(d.state,['on','off'])?{status:'valid',value:d.state==='on'}:{status:'invalid'})],counts=countStatus(rows.map(d=>d.status)),run=rows.filter(d=>d.status==='valid'&&d.value),supply=run.filter(d=>d.direction==='supply').length,exhaust=run.filter(d=>d.direction==='exhaust').length;
 if(!counts.valid)return fallbackMetric(counts.invalid,counts.invalid,counts.invalid?'Lüftungszustand unbekannt':'Nicht verknüpft');
 return {status:counts.invalid?'invalid':counts.unbound?'unbound':'valid',value:run.length,text:run.length+'/'+counts.valid+' Lüfter aktiv'+(supply||exhaust?' · '+supply+' Zuluft / '+exhaust+' Abluft':'')+(run.length>supply+exhaust?' · '+(run.length-supply-exhaust)+' Richtung unbekannt':'')+(counts.invalid?' · '+counts.invalid+' unbekannt':'')+(counts.unbound?' · '+counts.unbound+' ohne Sensor':''),color:counts.invalid?colors.invalid:counts.unbound?colors.unbound:run.length?tones.active:tones.idle};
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
// Farbskala und Gebäudefarben nutzen exakt dieselben Anker; keine Messwertdaten werden erfunden.
const feuchteAnker=Object.freeze([[30,'#e9b86a'],[52.5,'#69dfca'],[75,'#72a5f2']]),co2Anker=Object.freeze([[400,'#67e2c4'],[1000,'#67e2c4'],[1500,'#e9b86a'],[2000,'#ff7b82']]);
function skalenFarbe(wert,anker){if(!finite(wert))return null;if(wert<=anker[0][0])return anker[0][1];if(wert>=anker.at(-1)[0])return anker.at(-1)[1];const index=anker.findIndex(([grenze])=>wert<=grenze),[lo,farbeLo]=anker[index-1],[hi,farbeHi]=anker[index],f=(wert-lo)/(hi-lo);return '#'+[1,3,5].map(i=>Math.round(parseInt(farbeLo.slice(i,i+2),16)*(1-f)+parseInt(farbeHi.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');}
const legendaTitel={temperature:'Temperatur',humidity:'Luftfeuchtigkeit',co2:'CO₂',heat:'Wärmeströme · Modell',activity:'Geräteaktivität',energy:'Strom / Verbraucher',lighting:'Beleuchtung',openings:'Fenster / Türen / Rollos',ventilation:'Lüftung',sensors:'Sensorstatus',objects:'Gerätepositionen'};
export function overlayFarbskala(overlay,skala=standardTemperaturSkala){
 if(overlay==='temperature'){const anker=[[skala.untereGrenze,skala.kalt],[(skala.untereGrenze+skala.obereGrenze)/2,skala.normal],[skala.obereGrenze,skala.warm]];return {titel:legendaTitel[overlay],einheit:'°C',modus:skala.modus==='verlauf'?'verlauf':'klassen',anker,legende:temperaturLegende(skala)};}
 if(overlay==='humidity'||overlay==='co2'){const anker=overlay==='humidity'?feuchteAnker:co2Anker,einheit=overlay==='humidity'?'%':'ppm';return {titel:legendaTitel[overlay],einheit,modus:'verlauf',anker,legende:anker.map(([wert,farbe])=>[farbe,fmt(wert,wert%1?1:0)+' '+einheit])};}
 return {titel:legendaTitel[overlay]??'',modus:'symbole',anker:[],legende:overlayLegends[overlay]??[]};
}
export const overlayLegends={
 temperature:[['#68a9ed','< 18 °C'],['#67e2c4','18–24 °C'],['#ff9569','> 24 °C']],
 humidity:feuchteAnker.map(([wert,farbe])=>[farbe,fmt(wert,wert%1?1:0)+' %']),
 co2:co2Anker.map(([wert,farbe])=>[farbe,fmt(wert)+' ppm']),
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
  else if(overlay==='humidity'){m=reading(l.humidity?.[id],r.humiditySensor,s.humidity,0,100);unit=' %';d=1;paint=v=>skalenFarbe(v,feuchteAnker);}
  else if(overlay==='co2'){const data=snapshot.co2?.[id];m=reading(typeof data==='object'?data?.value:data,r.co2Sensor??data?.entity??data?.entityId??(Object.hasOwn(snapshot.co2||{},id)?'mapped':null),typeof data==='object'?data:undefined,250,100000);unit=' ppm';d=0;paint=v=>skalenFarbe(v,co2Anker);}
  else return {status:'none',value:null,text:'',color:null};
  return {...m,text:m.status==='valid'?fmt(m.value,d)+unit:m.status==='invalid'?'Sensor ungültig / offline':'Nicht verknüpft',color:m.status==='valid'?paint(m.value):colors[m.status]};
}

