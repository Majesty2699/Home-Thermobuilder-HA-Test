import {heizenergieVerlauf as heizenergieBerechnen} from '../studio/model/shared/heizenergie-verlauf.mjs';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const Core=vm.runInNewContext((await readFile(new URL('../core.js',import.meta.url),'utf8'))+'\nCore');
const heizenergieVerlauf=(modell,aufnahmen,zeitpunkt,aktuell=null)=>heizenergieBerechnen(modell,aufnahmen,zeitpunkt,aktuell,Core);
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

test('thermal energy separates flow-derived and model estimates with common room coverage and no source stitching',()=>{
 const at=Date.UTC(2026,1,1,12),modell={rooms:[{id:'one',name:'Neutral'}],components:[{id:'a',room:'one',type:'radiator',qn:1000,n:1.3,radiatorNominalConfirmed:true},{id:'b',room:'one',type:'radiator',qn:800,n:1.3,radiatorNominalConfirmed:true}]};
 const quelle=id=>({entity:'sensor.'+id,attribute:'',unit:null}),quellen=id=>({supply:quelle(id+'_supply'),return:quelle(id+'_return'),flowRate:quelle(id+'_flow'),roomTemp:quelle('room')});
 const lesung=flow=>({supply:{status:'valid',value:55},return:{status:'valid',value:45},flowRate:{status:'valid',value:flow}});
 const frame=(zeit,flowA=50,flowB=100)=>({at:zeit,live:{temps:{one:20}},radiators:{a:lesung(flowA),b:lesung(flowB)},radiatorSources:{a:quellen('a'),b:quellen('b')}});
 const f0=frame(at-600000),f1=frame(at),bericht=heizenergieVerlauf(modell,[f0,f1],at);
 assert.ok(Math.abs(bericht.geraete[0].wasserKWh-.0969166667)<1e-8);assert.ok(Math.abs(bericht.raeume[0].wasserKWh-.29075)<1e-8);assert.equal(bericht.raeume[0].wasserMs,600000);assert.ok(bericht.raeume[0].modellKWh>0);assert.notEqual(bericht.raeume[0].modellKWh,bericht.raeume[0].wasserKWh);
 const missing=structuredClone(f1);missing.radiators.b.flowRate={status:'invalid',value:null};const luecke=heizenergieVerlauf(modell,[f0,missing],at);assert.equal(luecke.raeume[0].wasserKWh,null);assert.ok(luecke.geraete[0].wasserKWh>0);assert.equal(luecke.geraete[1].wasserKWh,null);
 const doppelt=structuredClone(f1);doppelt.radiatorSources.b.flowRate=doppelt.radiatorSources.a.flowRate;const dupe=heizenergieVerlauf(modell,[f0,doppelt],at);assert.ok(dupe.geraete.every(g=>g.doppelteQuelle&&g.wasserKWh===null));assert.equal(dupe.raeume[0].wasserKWh,null);
 const gewechselt=structuredClone(f1);gewechselt.radiatorSources.a.supply=quelle('new_supply');assert.equal(heizenergieVerlauf(modell,[f0,gewechselt],at).geraete[0].wasserKWh,null);
 // Two earlier frames sharing a flow source cannot establish separate water energy.
 const geteilt=zeit=>{const f=frame(zeit);f.radiatorSources.b.flowRate={...f.radiatorSources.a.flowRate,unit:'l/min'};return f;};
 const frueher=[geteilt(at-600000),geteilt(at-300000),frame(at)];
 const konflikt=heizenergieVerlauf(modell,frueher,at);
 assert.ok(konflikt.geraete.every(g=>!g.doppelteQuelle&&g.wasserKWh===null&&g.wasserMs===0&&g.wasserW>0));assert.equal(konflikt.raeume[0].wasserKWh,null);assert.ok(konflikt.raeume[0].modellKWh>0);
 const wiederGueltig=heizenergieVerlauf(modell,[geteilt(at-900000),geteilt(at-600000),frame(at-300000),frame(at)],at);
 assert.ok(Math.abs(wiederGueltig.geraete[0].wasserKWh-.0484583333)<1e-8);assert.ok(Math.abs(wiederGueltig.raeume[0].wasserKWh-.145375)<1e-8);assert.equal(wiederGueltig.raeume[0].wasserMs,300000);assert.equal(wiederGueltig.geraete[1].wasserMs,300000);
 // The other source owner may no longer be present in today's model.
 const entfernt={...modell,components:[modell.components[0]]};assert.equal(heizenergieVerlauf(entfernt,frueher,at).geraete[0].wasserKWh,null);
 // Two different attributes of the same HA entity are distinct flow measurements.
 const separat=zeit=>{const f=frame(zeit);f.radiatorSources.b.flowRate={...f.radiatorSources.a.flowRate,attribute:'other'};return f;};
 const getrennt=heizenergieVerlauf(modell,[separat(at-600000),separat(at)],at);assert.equal(getrennt.raeume[0].wasserMs,600000);assert.ok(Math.abs(getrennt.raeume[0].wasserKWh-.29075)<1e-8);

 assert.equal(heizenergieVerlauf(modell,[frame(at-960000),f1],at).raeume[0].wasserKWh,null);
 assert.equal(heizenergieVerlauf(modell,[f0,f1],at-1).raeume[0].wasserKWh,null);
 const ungeprueft=structuredClone(modell);ungeprueft.components[0].radiatorNominalConfirmed=false;assert.equal(heizenergieVerlauf(ungeprueft,[f0,f1],at).raeume[0].modellKWh,null);assert.ok(heizenergieVerlauf(ungeprueft,[f0,f1],at).raeume[0].wasserKWh>0);
 const katalog=structuredClone(modell);Object.assign(katalog.components[0],{width:1,height:.6,radiatorKind:'22'});Core.applyRadiatorReference(katalog.components[0],'22');const freigegeben=heizenergieVerlauf(katalog,[f0,f1],at);assert.ok(freigegeben.geraete[0].modellKWh>0);
 const veraltet=structuredClone(katalog);veraltet.components[0].radiatorReference.length=.9;const ungueltig=heizenergieVerlauf(veraltet,[f0,f1],at);assert.equal(ungueltig.geraete[0].modellKWh,null);assert.equal(ungueltig.geraete[0].modellW,null);assert.equal(ungueltig.geraete[0].modellMs,0);assert.equal(ungueltig.raeume[0].modellKWh,null);assert.equal(ungueltig.geraete[0].wasserKWh,freigegeben.geraete[0].wasserKWh);assert.equal(ungueltig.raeume[0].wasserKWh,freigegeben.raeume[0].wasserKWh);
 assert.equal(heizenergieVerlauf(katalog,[f0,f1],at).geraete[0].modellKWh,freigegeben.geraete[0].modellKWh);

 const alt=structuredClone(f1);delete alt.radiatorSources;assert.equal(heizenergieVerlauf(modell,[f0,alt],at).raeume[0].wasserKWh,null);
 assert.equal(heizenergieVerlauf(modell,[],undefined).raeume[0].wasserW,null);
});

test('canonical outside status never substitutes the separately assigned weather temperature',async()=>{
 const {aussenMessstatus,ansichtsdaten}=await import('../studio/insights.mjs');const model={outsideSensor:'sensor.outside',rooms:[]};
 const frame={live:{outside:null,status:{outside:{status:'invalid',reason:'Offline / unavailable'}}},weather:{temperature:5.4}};
 const status=aussenMessstatus(model,frame);assert.equal(status.wert,null);assert.equal(status.kurz,'Nicht verfügbar');assert.match(status.hinweis,/sensor\.outside/);assert.match(status.hinweis,/Offline/);assert.equal(ansichtsdaten(model,null,frame,null).aussen,null);
 assert.equal(aussenMessstatus(model,frame,true).quelle,null);assert.match(aussenMessstatus(model,frame,true).hinweis,/Archivzeitpunkt/);assert.equal(aussenMessstatus(model,{live:{outside:0,status:{outside:{status:'valid'}}}}).wert,0);
 assert.equal(aussenMessstatus(model,{live:{outside:8,status:{outside:{status:'invalid'}}}}).wert,null);assert.equal(aussenMessstatus(model,null).kurz,'Kein Messwert');
});
test('heat energy assigns each device to its room once (50 rooms, 500 heaters)',()=>{
 const rooms=Array.from({length:50},(_,i)=>({id:'r'+i,name:'Raum '+i})),components=Array.from({length:500},(_,i)=>({id:'h'+i,room:rooms[i%50].id,type:'radiator',qn:1000,n:1.3,radiatorNominalConfirmed:true}));
 const modell={rooms:[...rooms,{id:'empty',name:'Leer'},{id:'out',kind:'unheated'}],components},vorher=JSON.stringify(modell);
 // Instrument only the created device projection (not model-component filters).
 // The old two filters per room made 100 full passes / 50,000 visits.
 let scans=0,visits=0,indexBesuche=0;
 const filter=Array.prototype.filter,push=Array.prototype.push,geraet=x=>x&&Object.hasOwn(x,'doppelteQuelle')&&Object.hasOwn(x,'wasserW');
 Array.prototype.filter=function(fn,thisArg){if(this.length===500&&geraet(this[0])){scans++;return filter.call(this,(...a)=>{visits++;return fn.apply(thisArg,a);});}return filter.call(this,fn,thisArg);};
 Array.prototype.push=function(...items){indexBesuche+=items.filter(geraet).length;return push.apply(this,items);};
 let q;try{q=heizenergieVerlauf(modell,[],undefined);}finally{Array.prototype.filter=filter;Array.prototype.push=push;}
 assert.equal(scans,0);assert.equal(visits,0);assert.equal(indexBesuche,500);assert.equal(JSON.stringify(modell),vorher);
 assert.deepEqual(q.raeume.map(r=>[r.id,r.anzahl,r.wasserKWh,r.modellKWh]),rooms.map(r=>[r.id,10,null,null]));
 assert.deepEqual(q.geraete.map(g=>[g.id,g.room,g.wasserW,g.modellW]),components.map(c=>[c.id,c.room,null,null]));
 console.log('PASS room grouping: 100 full filters / 50,000 visits eliminated; one index pass / 500 insertions.');
});

test('room heating-energy projection keeps global archived source conflicts and original radiator numbering',()=>{
 const at=Date.UTC(2026,0,2,12),rooms=Array.from({length:50},(_,i)=>({id:'r'+i,name:'Raum '+i})),components=rooms.map((r,i)=>({id:'rad'+i,room:r.id,type:'radiator',qn:1000,n:1.3,radiatorNominalConfirmed:true}));
 const model={rooms,components};const src=id=>({entity:'sensor.'+id,attribute:'',unit:null});
 const frames=Array.from({length:289},(_,i)=>({at:at-86400000+i*300000,live:{temps:Object.fromEntries(rooms.map(r=>[r.id,20]))},radiators:Object.fromEntries(components.map(c=>[c.id,{supply:{status:'valid',value:55},return:{status:'valid',value:45},flowRate:{status:'valid',value:60}}])),radiatorSources:Object.fromEntries(components.map(c=>[c.id,{supply:src('supply_'+c.id),return:src('return_'+c.id),flowRate:src('flow_'+c.id),roomTemp:src('room_'+c.room)}]))}));
 const erwarteteTeilmenge=(bericht,raum)=>({...bericht,geraete:bericht.geraete.filter(g=>g.room===raum),raeume:bericht.raeume.filter(r=>r.id===raum)});
 const haus=heizenergieBerechnen(model,frames,at,null,Core);
 assert.deepEqual(heizenergieBerechnen(model,frames,at,null,Core,'r17'),erwarteteTeilmenge(haus,'r17'));
 assert.equal(haus.geraete[17].name,'Heizkörper 18');
 frames[0].radiatorSources.rad2.flowRate=frames[0].radiatorSources.rad17.flowRate;
 frames[1].radiatorSources.removed={flowRate:frames[1].radiatorSources.rad17.flowRate};
 frames.at(-1).radiatorSources.rad2.flowRate=frames.at(-1).radiatorSources.rad17.flowRate;
 const gemischt={...model,components:components.map(c=>c.id==='rad18'?{...c,room:'r17'}:c)};
 const konflikt=heizenergieBerechnen(gemischt,frames,at,null,Core);
 const teil=heizenergieBerechnen(gemischt,frames,at,null,Core,'r17');
 assert.deepEqual(teil,erwarteteTeilmenge(konflikt,'r17'));assert.equal(teil.geraete.length,2);
 assert.equal(teil.geraete[0].doppelteQuelle,true);assert.equal(teil.geraete[0].wasserW,null);
 assert.ok(teil.geraete[0].wasserMs<86400000);assert.equal(teil.raeume[0].anzahl,2);
});
