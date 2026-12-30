import test from 'node:test';
import assert from 'node:assert/strict';
import {energyReport,energySelection,consumerReport,observedEvents,recentEvents,activityMetric,stateLabel,energieStatistikAuswerten} from '../studio/insights.mjs';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,String(a)+' != '+b);const m=60000,base=Date.UTC(2026,1,1,12),f=(i,energy)=>({at:base+i*m,energy});
test('signed sample integration, gap exclusion, no future samples, approximate price',()=>{
 const frames=[f(0,{houseW:1200,solarW:600,gridW:1200,batteryW:-600,priceEurKWh:.25}),f(10,{houseW:1200,solarW:600,gridW:-1200,batteryW:600,priceEurKWh:.25}),f(30,{houseW:1000,gridW:100}),f(40,{houseW:null,gridW:100,priceEurKWh:.3}),f(50,{houseW:1000,gridW:100,priceEurKWh:.3})];
 const q=energyReport(frames,base+40*m);near(q.stats.houseW.positive,.2);assert.equal(q.stats.houseW.coveredMs,10*m);near(q.stats.gridW.positive,.05+1/60);near(q.stats.gridW.negative,.05);near(q.stats.solarW.positive,.1);near(q.stats.batteryW.positive,.025);near(q.cost,.0125);assert.equal(q.costMs,10*m);assert.equal(q.series.houseW.at(-1).at,base+40*m);assert.equal(energyReport(frames,base).stats.houseW.positive,null);
});
test('observed events require prior sample, do not invent after gaps and preserve availability',()=>{
 const a={at:base,devices:[{id:'one',room:'room',kind:'light',label:'Licht',state:'off'},{id:'two',room:'room',kind:'climate',state:'heat',activity:'idle'}],live:{components:{window:{status:'valid',open:false}}}},b={at:base+m,devices:[{...a.devices[0],state:'on'},{...a.devices[1],activity:'heating'}],live:{components:{window:{status:'valid',open:true}}}};
 const model={components:[{id:'window',room:'room',type:'window'}]};
 assert.equal(observedEvents(null,b,model).length,0);assert.equal(observedEvents(a,{...b,at:base+16*m},model).length,0);const e=observedEvents(a,b,model);assert.equal(e.length,3);assert.match(e[1].label,/Heizt/);assert.match(e[2].label,/geöffnet/);assert.ok(e.every(x=>x.at===b.at));
 const h={frames:[{at:a.at,events:[]},{at:b.at,events:e}]};assert.equal(recentEvents(h,a.at,e).length,0);assert.equal(recentEvents(h,b.at,e).length,3);const less=activityMetric(b,'room',model);assert.deepEqual(less,{known:3,active:3,unknown:0});assert.equal(stateLabel('climate','heat',null),'Heizmodus');assert.equal(activityMetric({devices:[{room:'room',kind:'climate',state:'heat'}]},'room',{}).unknown,1);
});

test('cumulative kWh preferred per direction without double counting; gaps, reset, offline and future excluded',()=>{
 const reading=(i,value,watts=1200)=>({...f(i,{houseW:watts,gridW:watts,priceEurKWh:.25}),energyCounters:{houseKWh:{entity:'sensor.house',value},gridImportKWh:{entity:'sensor.grid',value}}});
 const frames=[reading(0,100),reading(10,100.3),reading(20,0.1),reading(30,0.2),reading(40,null),reading(50,0.8),reading(80,1),reading(90,1.3)];
 const q=energyReport(frames,base+80*m),house=energySelection(q,'houseKWh');
 near(house.value,.4);assert.equal(house.source,'counter');assert.equal(house.resets,1);assert.equal(house.coveredMs,20*m);assert.equal(house.current,1);
 near(q.cost,.1);near(q.stats.houseW.positive,1);assert.equal(energySelection(q,'gridExportKWh').source,'power');
 const offline=energySelection(energyReport(frames,base+40*m),'houseKWh');assert.equal(offline.current,null);near(offline.value,.4);
 const currentOnly=energySelection(energyReport([],base,reading(0,100)),'houseKWh');assert.equal(currentOnly.current,100);assert.equal(currentOnly.value,null);
 const other=reading(10,100.3);other.energyCounters.houseKWh.entity='sensor.solar';assert.equal(energySelection(energyReport([frames[0],other],other.at),'houseKWh').value,null);
 const w=energySelection(energyReport([f(0,{houseW:1200}),f(10,{houseW:1200})],base+10*m),'houseKWh');near(w.value,.2);assert.equal(w.source,'power');
});

test('individual consumption follows the timeline, counter preference, per-sensor identity and no false zero',()=>{
 const consumer=(id,room,w,counter=null,powerEntity='sensor.grid')=>({id,room,label:id,powerEntity,powerW:w,counter});
 const sample=(i,value,w=120)=>({at:base+i*m,energyConsumers:[consumer('meter','one',w,{entity:'sensor.house',value}),consumer('lamp','two',60,null,'sensor.solar')]});
 const samples=[sample(0,20),sample(10,20.05),sample(20,0),sample(30,.15),sample(40,null),sample(70,1.3)];
 const early=consumerReport(samples,base+10*m);near(early[0].value,.05);assert.equal(early[0].source,'counter');near(early[1].value,.01);assert.equal(early[1].source,'power');assert.equal(early[0].room,'one');
 const latest=consumerReport(samples,base+40*m);near(latest[0].value,.2);assert.equal(latest[0].resets,1);assert.equal(latest[0].current,null);near(latest[1].value,.04);
 const only=consumerReport([],base,sample(0,20));assert.equal(only[0].value,null);assert.equal(only[0].current,20);
 const changed=sample(10,50);changed.energyConsumers[0].counter.entity='sensor.solar';assert.equal(consumerReport([samples[0],changed],changed.at)[0].value,null);
 assert.equal(energyReport(samples,base+40*m).stats.houseW.positive,null);
});

// House context never includes reference zones, stale/unknown readings, or incomplete heat totals.
{
 const {ansichtsdaten}=await import('../studio/insights.mjs');
 const modell={rooms:[{id:'a'},{id:'b',kind:'heated'},{id:'c',kind:'unheated'}]},auslegung={total:null,rooms:[{r:{id:'a'},load:500},{r:{id:'b'},load:null}]},moment={total:null,rooms:[{r:{id:'a'},load:120}]},snapshot={live:{temps:{a:20,b:null,c:99,unknown:100},targets:{a:21},humidity:{a:0},outside:0},co2:{a:800},energy:{houseW:0}};
 const haus=ansichtsdaten(modell,auslegung,snapshot,moment);assert.equal(haus.raumanzahl,2);assert.equal(haus.temperaturAnzahl,1);assert.equal(haus.durchschnittTemperatur,20);assert.equal(haus.auslegung,null);assert.equal(haus.modellbedarf,null);assert.equal(haus.aussen,0);assert.equal(haus.hausleistung,0);
 const raum=ansichtsdaten(modell,auslegung,snapshot,moment,'a');assert.equal(raum.auslegung,500);assert.equal(raum.modellbedarf,120);assert.equal(raum.temperatur,20);assert.equal(raum.soll,21);assert.equal(raum.feuchte,0);assert.equal(raum.co2,800);assert.equal(ansichtsdaten(modell,auslegung,null,moment,'a').modellbedarf,null);assert.equal(ansichtsdaten(modell,auslegung,snapshot,moment,'b').temperatur,null);assert.equal(ansichtsdaten(modell,auslegung,snapshot,moment,'c').raum,null);
 console.log('PASS contextual house and room summary, measured coverage, missing heat and zero readings.');
}

test('hourly Recorder sum covers only adjacent completed hours and never extrapolates gaps, duplicates or negative deltas',()=>{
 const H=3600000,end=Date.UTC(2026,1,1,12),row=(h,sum)=>({start:end+h*H,end:end+(h+1)*H,sum});
 const q=energieStatistikAuswerten([row(-25,10),row(-24,10.5),row(-23,11),row(-22,11),row(-21,null),row(-20,13),row(-19,12),row(-18,14),row(-18,14),row(-17,15),row(-2,20),row(-1,21),row(0,200)],end);
 assert.equal(q[24].value,2);assert.equal(q[24].coveredHours,4);assert.equal(q[24].invalidHours,1);assert.equal(q[168].totalHours,168);assert.equal(q[720].totalHours,720);assert.equal(q[720].value,2);assert.equal(q[24].start,end-24*H);assert.equal(energieStatistikAuswerten([],end)[24].value,null);assert.throws(()=>energieStatistikAuswerten([],end+1));
});
