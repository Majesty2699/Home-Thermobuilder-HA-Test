import {coverOverlay} from '../studio/scene.mjs';
import {studioRoomMetric} from '../studio/view/shared/raum-messwertanzeige.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {collectHASnapshot,requestHAHistory,requestHAEnergyStatistics} from '../studio/ha-source.mjs';
import {normalizeHistory,sampleAt} from '../studio/timeline.mjs';
import {historyForModel} from '../studio/model.mjs';
const m={outsideSensor:'sensor.outside',rooms:[{id:'one',sensor:'sensor.temp',thermostat:'climate.test',humiditySensor:'sensor.humidity'},{id:'missing',sensor:'sensor.absent'}],components:[{id:'window',type:'window',contactSensor:'binary_sensor.window'},{id:'vent',type:'ventilation',ventStatus:'fan.test',ventDirection:'supply',ventTempSensor:'sensor.vent'}]};
const extras={co2:{one:'sensor.co2'},energy:{solarW:'sensor.solar',gridW:'sensor.grid',houseW:'sensor.house',priceEurKWh:'sensor.price'},weather:'weather.home',sun:'sun.sun',devices:[{entity:'light.light',room:'one',kind:'light',label:'Lamp'},{entity:'person.secret',room:'one',kind:'light'},{entity:'sensor.secret',room:'foreign',kind:'sensor'}]};
const mk=(state,attributes={})=>({state,attributes});
const states={'sensor.outside':mk('44.6',{unit_of_measurement:'°F'}),'sensor.temp':mk('68',{unit_of_measurement:'°F'}),'sensor.humidity':mk('unavailable',{unit_of_measurement:'%'}),'climate.test':mk('heat',{current_temperature:21,temperature:22}),'binary_sensor.window':mk('on'),'fan.test':mk('off'),'sensor.vent':mk('unknown',{unit_of_measurement:'°C'}),'sensor.co2':mk('500',{unit_of_measurement:'ppm'}),'sensor.solar':mk('1.5',{unit_of_measurement:'kW'}),'sensor.grid':mk('-150',{unit_of_measurement:'W'}),'sensor.house':mk('350',{unit_of_measurement:'kWh'}),'sensor.price':mk('35',{unit_of_measurement:'ct/kWh'}),'weather.home':mk('sunny',{temperature:68,temperature_unit:'°F'}),'sun.sun':mk('above_horizon',{elevation:32}),'light.light':mk('on'),'sensor.secret':mk('secret')};
const hass={user:{is_admin:true},config:{unit_system:{temperature:'°C'}},states};
test('small HA client-clock skew does not briefly hide received live temperature',()=>{const t=Date.now(),state=hass.states['sensor.temp'];const small={...hass,states:{...hass.states,'sensor.temp':{...state,last_updated:new Date(t+2000).toISOString()}}};assert.equal(collectHASnapshot(small,m,extras).live.temps.one,20);const future={...small,states:{...small.states,'sensor.temp':{...state,last_updated:new Date(t+60000).toISOString()}}};assert.equal(collectHASnapshot(future,m,extras).live.temps.one,null);});
test('live explicitly bound, normalized and offline values remain unknown',()=>{const q=collectHASnapshot(hass,m,extras);
 assert.ok(Math.abs(q.live.outside-7)<1e-10);assert.equal(q.live.temps.one,20);assert.equal(q.live.temps.missing,null);assert.equal(q.live.thermostats.one,21);assert.equal(q.live.targets.one,22);assert.equal(q.live.humidity.one,null);assert.equal(q.live.components.window.open,true);assert.equal(q.live.components.vent.status,'valid');assert.equal(q.live.components.vent.running,false);assert.equal(q.live.components.vent.tempStatus,'invalid');assert.equal(q.co2.one,500);assert.deepEqual(q.energy,{solarW:1500,gridW:-150,batteryW:null,houseW:null,priceEurKWh:0.35});assert.deepEqual(q.weather,{condition:'sunny',temperature:20,sunElevation:32});assert.deepEqual(q.devices,[{id:'light.light',room:'one',kind:'light',label:'Lamp',state:'on'},{id:'climate.test',room:'one',kind:'climate',label:'Thermostat',state:'heat'}]);assert.equal(JSON.stringify(q).includes('secret'),false);
 const offline=collectHASnapshot({...hass,connected:false},m,extras);assert.equal(offline.live.temps.one,null);assert.equal(offline.live.components.window.status,'invalid');assert.equal(offline.devices[0].state,null);
});
test('weather as explicitly selected outdoor temperature, including recorded attribute and units',async()=>{const modell={...m,outsideSensor:'weather.home'},live=collectHASnapshot(hass,modell,{});assert.equal(live.live.outside,20);assert.equal(collectHASnapshot({...hass,states:{...states,'weather.home':mk('cloudy',{temperature:8})}},modell,{}).live.outside,null);const end=Date.UTC(2026,1,1,12),start=end-120000;let anfrage;const historisch=await requestHAHistory({...hass,callWS:async q=>(anfrage=q,{'weather.home':[{s:'cloudy',a:{temperature:46.4,temperature_unit:'\u00b0F'},lu:start/1000},{s:'cloudy',a:{temperature:7},lu:(start+60000)/1000},{s:'unavailable',lu:end/1000}]})},modell,{}, {start,end,now:end});assert.ok(anfrage.entity_ids.includes('weather.home'));assert.ok(Math.abs(historisch.frames[0].live.outside-8)<1e-8);assert.equal(historisch.frames[1].live.outside,null);assert.equal(historisch.frames[2].live.outside,null);});
test('history bounded, exact allowlisted websocket args and no current backfill',async()=>{
 const end=Date.UTC(2026,1,1,12),start=end-4*60000;let request;
 const response={'sensor.temp':[{s:'68',a:{unit_of_measurement:'°F'},lu:(start+60000)/1000},{s:'unknown',lu:(start+120000)/1000},{s:'99',lu:(end+60000)/1000}],'sensor.outside':[{state:'2',attributes:{unit_of_measurement:'°C'},last_updated:new Date(start-60000).toISOString()}],'binary_sensor.window':[{s:'on',lc:start/1000},{s:'off',lu:(start+180000)/1000}],'sensor.grid':[{s:'2',a:{unit_of_measurement:'kW'},lu:start/1000}],'climate.test':[{s:'heat',a:{temperature:19,current_temperature:18,unit_of_measurement:'°C'},lu:start/1000},{s:'heat',a:{temperature:23,current_temperature:22},lu:(start+180000)/1000},{s:'heat',a:{temperature:24},lu:end/1000}],'sensor.secret':[{s:'999',lu:start/1000}]};
 const h=await requestHAHistory({...hass,callWS:async q=>(request=q,response)},m,extras,{start,end,now:end});
 assert.equal(request.type,'history/history_during_period');assert.equal(request.include_start_time_state,true);assert.equal(request.significant_changes_only,false);assert.equal(request.minimal_response,false);assert.equal(request.no_attributes,false);assert.ok(!request.entity_ids.includes('person.secret'));assert.ok(!request.entity_ids.includes('sensor.secret'));
 assert.equal(h.frames.length,5);assert.deepEqual(h.frames.map(q=>q.live.temps.one),[null,20,null,null,null]);assert.deepEqual(h.frames.map(q=>q.live.outside),[2,2,2,2,2]);assert.equal(h.frames[0].live.thermostats.one,18);assert.equal(h.frames[3].live.thermostats.one,22);assert.equal(h.frames[3].live.targets.one,23);assert.equal(h.frames[4].live.thermostats.one,null);assert.equal(h.frames[4].live.targets.one,24);assert.equal(h.frames[4].live.components.window.open,false);assert.equal(h.frames[0].energy.gridW,2000);assert.equal(h.frames[4].weather.condition,null);const events=h.frames.flatMap(q=>q.events);assert.ok(events.some(e=>/geschlossen|Geschlossen/.test(e.label)&&e.at===start+180000));assert.ok(events.some(e=>e.severity==='error'&&e.at===start+120000));assert.ok(events.every(e=>e.at<=end));
});
test('no recorded data, unavailable connection, future data and insufficient permissions',async()=>{
 assert.throws(()=>collectHASnapshot({user:{is_admin:false}},m),/administrator/);
 await assert.rejects(requestHAHistory({user:{is_admin:false}},m),/administrator/);
 assert.deepEqual((await requestHAHistory({...hass,callWS:async()=>({})},m)).frames,[]);
 assert.deepEqual((await requestHAHistory({...hass,callWS:async()=>{throw Error('must not call')},connected:false},m)).frames,[]);
 const end=Date.now();assert.deepEqual((await requestHAHistory({...hass,callWS:async()=>({'sensor.temp':[{s:'30',a:{unit_of_measurement:'°C'},lu:(end+5000)/1000}]})},m,{}, {end,now:end})).frames,[]);
 const h=await requestHAHistory({...hass,callWS:async()=>({'sensor.temp':[{s:'20',a:{unit_of_measurement:'°C'},lu:(end-86400000)/1000}]})},m,{}, {end,now:end,start:end-3*86400000});
 assert.equal(h.frames.length,1441);assert.equal(h.frames[0].at,end-86400000);
});

test('mapped cumulative energy counters normalize Wh/kWh/MWh; no unsupported units or state classes',async()=>{
 const bindings={energyCounters:{houseKWh:'sensor.house',gridImportKWh:'sensor.grid',solarKWh:'sensor.solar'}};
 const actual={...hass,states:{...states,'sensor.grid':mk('1250000',{unit_of_measurement:'Wh',state_class:'total_increasing'}),'sensor.solar':mk('1.5',{unit_of_measurement:'MWh',state_class:'total'})}};
 const q=collectHASnapshot(actual,m,bindings);
 assert.deepEqual(q.energyCounters,{solarKWh:{entity:'sensor.solar',value:1500},houseKWh:{entity:'sensor.house',value:350},gridImportKWh:{entity:'sensor.grid',value:1250}});
 assert.equal(collectHASnapshot({...actual,connected:false},m,bindings).energyCounters.houseKWh.value,null);
 assert.equal(collectHASnapshot(hass,m,bindings).energyCounters.solarKWh.value,null);
 assert.throws(()=>collectHASnapshot(actual,m,{energyCounters:{houseKWh:'sensor.house',solarKWh:'sensor.house'}}),/assigned twice/);
 const end=Date.UTC(2026,1,1,12),start=end-60000;
 const h=await requestHAHistory({...actual,callWS:async req=>{assert.ok(req.entity_ids.includes('sensor.house'));return {'sensor.house':[{s:'350',a:{unit_of_measurement:'kWh'},lu:start/1000},{s:'350.1',a:{unit_of_measurement:'kWh'},lu:end/1000}]};}},m,bindings,{start,end,now:end});
 assert.deepEqual(h.frames.map(f=>f.energyCounters.houseKWh.value),[350,350.1]);
});

test('consumer mappings are bounded and explicitly read-only, one sensor per device; history includes consumers',async()=>{
 const bindings={consumers:[{id:'fridge',room:'one',label:'Kühlgerät',power:'sensor.solar',counter:'sensor.house'},{id:'missing',room:'one',label:'Ausfall',power:'sensor.absent'}]};
 const q=collectHASnapshot(hass,m,bindings),rows=q.energyConsumers;
 assert.equal(rows[0].powerW,1500);assert.equal(rows[0].counter.value,350);assert.equal(rows[1].powerW,null);
 assert.throws(()=>collectHASnapshot(hass,m,{consumers:[...bindings.consumers,{id:'dup',room:'one',power:'sensor.solar'}]}),/assigned twice/);
 assert.throws(()=>collectHASnapshot(hass,m,{consumers:[{id:'foreign',room:'foreign',power:'sensor.solar'}]}),/Invalid consumer/);
 const end=Date.UTC(2026,1,1,12),start=end-60000;
 const h=await requestHAHistory({...hass,callWS:async req=>{assert.ok(req.entity_ids.includes('sensor.house'));assert.ok(req.entity_ids.includes('sensor.solar'));assert.ok(!req.entity_ids.includes('sensor.secret'));return {'sensor.house':[{s:'350',a:{unit_of_measurement:'kWh'},lu:start/1000},{s:'350.1',a:{unit_of_measurement:'kWh'},lu:end/1000}]};}},m,bindings,{start,end,now:end});
 assert.deepEqual(h.frames.map(f=>f.energyConsumers[0].counter.value),[350,350.1]);assert.equal(h.frames[0].energyConsumers[0].powerW,null);
});

test('explicit physical marker bindings are read-only, unbound/invalid distinguished and geometry checked',async()=>{
 const model={...m,rooms:[{id:'one',h:2.5,rects:[[1,1,4,2],[1,3,2,2]]}]};
 const mkMarker=(id,kind,entity,positionCm=[100,300,120])=>({id,room:'one',kind,label:id,entity,positionCm});
 const extra={markers:[mkMarker('light','light','light.light'),mkMarker('unbound','sensor',''),mkMarker('outside','sensor','sensor.temp',[300,300,120]),mkMarker('bad','sensor','sensor.absent')]};
 const q=collectHASnapshot(hass,model,extra);
 assert.equal(q.markers.length,4);assert.deepEqual(q.markers.map(x=>[x.status,x.placementValid]),[['valid',true],['unbound',true],['valid',false],['invalid',true]]);
 const end=Date.UTC(2026,1,1,12),start=end-60000;
 const h=await requestHAHistory({...hass,callWS:async req=>{assert.ok(req.entity_ids.includes('light.light'));assert.ok(!req.entity_ids.includes('sensor.secret'));return {'light.light':[{s:'off',lu:start/1000},{s:'on',lu:end/1000,a:{brightness:128}}]};}},model,extra,{start,end,now:end});
 assert.equal(h.frames[0].markers[0].reading,'Aus');assert.match(h.frames[1].markers[0].reading,/50 %/);
});

test('archive placement follows current room geometry without erasing measured state',()=>{
 const at=Date.now()-1000,raum={id:'one',h:2.5,rects:[[0,0,4,3]]},model={rooms:[raum],components:[]};
 const marker={id:'neutral',room:'one',kind:'sensor',label:'Neutral',positionCm:[350,100,120],status:'valid',reading:'21 °C',placementValid:true};
 const archiv=normalizeHistory({version:1,source:'history',frames:[{at,markers:[marker,{...marker,id:'aussen',positionCm:[900,900,100]},{...marker,id:'hoch',positionCm:[100,100,300]}]}]},{now:at});
 const original=structuredClone(archiv),projektion=historyForModel(archiv,model);
 assert.deepEqual(projektion.frames[0].markers.map(m=>m.placementValid),[true,false,false]);
 assert.deepEqual(projektion.frames[0].markers.map(m=>[m.status,m.reading]),Array(3).fill(['valid','21 °C']));
 assert.deepEqual(archiv,original);
 const enger=historyForModel(projektion,{...model,rooms:[{...raum,rects:[[0,0,3,3]]}]});
 assert.deepEqual(enger.frames[0].markers.map(m=>m.placementValid),[false,false,false]);
 assert.deepEqual(enger.frames[0].markers[0].positionCm,marker.positionCm);
 const rundreise=normalizeHistory(JSON.stringify(projektion),{now:at});
 assert.deepEqual(historyForModel(rundreise,model),projektion);
});
test('physical cover position is explicit and never guessed from state',()=>{
 const model={...m,rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[{id:'win',room:'one',wall:'north',type:'window',offset:.2,width:1,sill:1,height:1.1,groupId:'g'},{id:'door',room:'one',wall:'north',type:'balcony',offset:1.2,width:1,sill:0,height:2.1,groupId:'g'}]};
 const marker={id:'shade',room:'one',kind:'cover',label:'Neutral',positionCm:[100,100,210],entity:'cover.test',coverOpenings:['win','door']};
 const bindings={markers:[marker]};
 const snapshot=(state,p)=>collectHASnapshot({...hass,states:{...states,'cover.test':mk(state,p==null?{}:{current_position:p})}},model,bindings);
 const read=(state,p)=>snapshot(state,p).markers[0];
 for(const [state,p,erwartet] of [['closed',65,'invalid'],['open',0,'invalid'],['closed',0,'valid'],['open',100,'valid'],['opening',25,'valid'],['stopped',null,'invalid']]){
   const q=snapshot(state,p),anzeige=studioRoomMetric({r:model.rooms[0]},q,'openings',model);
   assert.equal(q.markers[0].status,erwartet);assert.equal(anzeige.status,erwartet);const szenenstatus=coverOverlay(model,q);assert.equal(szenenstatus.win.status,erwartet);assert.equal(szenenstatus.door.position,erwartet==='valid'?p:null);
   if(erwartet==='invalid'){assert.equal(q.markers[0].coverPosition,null);assert.doesNotMatch(anzeige.text,/1 Rollos offen|65 % offen/);assert.match(anzeige.text,/widersprüchlich/);}
   else{assert.equal(q.markers[0].coverPosition,p);assert.match(anzeige.text,new RegExp(p+' % offen'));}
   const archiv=normalizeHistory({version:1,source:'history',frames:[q]},{now:q.at});
   assert.deepEqual(studioRoomMetric({r:model.rooms[0]},archiv.frames[0],'openings',model),anzeige);
 }

 assert.equal(read('open',35).coverPosition,35);assert.equal(read('closed',0).coverPosition,0);assert.equal(read('open',100).coverPosition,100);
 for(const [state,p] of [['open',0],['closed',99],['open',null],['open',101],['unavailable',35]]){const q=read(state,p);assert.equal(q.status,'invalid');assert.equal(q.coverPosition,null);}
 const unbound=collectHASnapshot(hass,model,{markers:[{...marker,entity:''}]}).markers[0];assert.equal(unbound.status,'unbound');assert.equal(unbound.coverPosition,null);
});

test('per-radiator measured temperatures, valve and flow are explicitly mapped and replayed',async()=>{
 const model={...m,components:[...m.components,{id:'rad',room:'one',type:'radiator'}]};
 const bindings={radiators:{rad:{climate:'climate.test',temperature:'sensor.temp',supply:'sensor.vent',return:'sensor.outside',valvePosition:'sensor.grid',flowRate:'sensor.solar'}}};
 const st={...states,'sensor.vent':mk('55',{unit_of_measurement:'°C'}),'sensor.outside':mk('45',{unit_of_measurement:'°C'}),'sensor.grid':mk('50',{unit_of_measurement:'%'}),'sensor.solar':mk('1.2',{unit_of_measurement:'l/min'})};
 const snapshot=collectHASnapshot({...hass,states:st},model,bindings),q=snapshot.radiators.rad;
 assert.deepEqual(snapshot.radiatorSources.rad.flowRate,{entity:'sensor.solar',attribute:'',unit:null});assert.equal(snapshot.radiatorSources.rad.roomTemp.entity,'sensor.temp');
 const archiv=normalizeHistory({version:1,source:'history',frames:[snapshot]},{now:snapshot.at});assert.deepEqual(archiv.frames[0].radiatorSources.rad,snapshot.radiatorSources.rad);
 const bad=structuredClone(snapshot);bad.radiatorSources.rad.flowRate.entity='switch.fixture';assert.throws(()=>normalizeHistory({version:1,source:'history',frames:[bad]},{now:snapshot.at}),/Invalid radiator source/);
 assert.equal(q.supply.value,55);assert.equal(q.return.value,45);assert.equal(q.flowRate.value,72);assert.equal(q.valvePosition.value,50);assert.equal(q.temperature.value,20);assert.equal(q.climate.currentTempC,21);
 const offline=collectHASnapshot({...hass,states:st,connected:false},model,bindings).radiators.rad;assert.equal(offline.flowRate.value,null);assert.equal(offline.supply.status,'invalid');
 assert.throws(()=>collectHASnapshot(hass,model,{radiators:{window:{supply:'sensor.vent'}}}),/Heizkörper/);
 const end=Date.UTC(2026,1,1,12),start=end-60000;
 const h=await requestHAHistory({...hass,states:st,callWS:async req=>{assert.ok(req.entity_ids.includes('sensor.vent'));assert.ok(req.entity_ids.includes('sensor.solar'));assert.ok(!req.entity_ids.includes('sensor.secret'));return {'sensor.vent':[{s:'55',a:{unit_of_measurement:'°C'},lu:start/1000}],'sensor.solar':[{s:'72',a:{unit_of_measurement:'l/h'},lu:end/1000}]};}},model,bindings,{start,end,now:end});
 assert.equal(h.frames[0].radiators.rad.supply.value,55);assert.equal(h.frames[0].radiators.rad.flowRate.value,null);assert.equal(h.frames[1].radiators.rad.flowRate.value,72);
});


test('an arbitrary explicitly mapped numeric sensor retains its unit in live and historical data',async()=>{
 const zuordnung={devices:[{entity:'sensor.grid',room:'one',kind:'sensor',label:'Neutraler Messwert'}]},live=collectHASnapshot(hass,m,zuordnung);assert.deepEqual(live.devices.find(d=>d.id==='sensor.grid'),{id:'sensor.grid',room:'one',kind:'sensor',label:'Neutraler Messwert',state:'-150',unit:'W'});
 const start=Date.UTC(2026,1,1,12),end=start+60000,archiv=await requestHAHistory({...hass,callWS:async()=>({'sensor.grid':[{s:'0',a:{unit_of_measurement:'W'},lu:start/1000},{s:'unavailable',lu:end/1000}]})},m,zuordnung,{start,end,now:end});assert.equal(archiv.frames[0].devices.find(d=>d.id==='sensor.grid').state,'0');assert.equal(archiv.frames[0].devices.find(d=>d.id==='sensor.grid').unit,'W');assert.equal(archiv.frames[1].devices.find(d=>d.id==='sensor.grid').state,null);
});

test('exact recorder contact transitions between five-minute samples survive replay and do not synthesize temperature',async()=>{
 const end=Date.UTC(2026,1,1,12),start=end-300000;
 const thermal={rooms:[{id:'one',name:'Neutraler Raum',sensor:'sensor.temp'}],components:[{id:'window',room:'one',type:'window',name:'Neutrales Fenster',contactSensor:'binary_sensor.window'}]};
 const response={'sensor.temp':[{s:'20',a:{unit_of_measurement:'°C'},lu:start/1000},{s:'22',a:{unit_of_measurement:'°C'},lu:(start+120000)/1000}],
 'binary_sensor.window':[{s:'off',lu:start/1000},{s:'on',lu:(start+30000)/1000},{s:'unavailable',lu:(start+60000)/1000},{s:'off',lu:(start+90000)/1000}]};
 const raw=await requestHAHistory({...hass,callWS:async()=>response},thermal,{}, {start,end,now:end,stepMs:300000});
 const h=historyForModel(normalizeHistory(raw,{now:end}),thermal);assert.equal(h.frames.length,2);
 const events=h.frames[1].events.filter(e=>e.kontakt);assert.equal(events.length,3);assert.ok(events.every(e=>e.label.includes('Neutraler Raum')&&e.label.includes('Neutrales Fenster')));
 assert.equal(sampleAt(h,start+29999).live.components.window.open,false);
 assert.equal(sampleAt(h,start+30000).live.components.window.open,true);
 assert.equal(sampleAt(h,start+60000).live.components.window.open,null);assert.equal(sampleAt(h,start+60000).live.components.window.status,'invalid');
 assert.equal(sampleAt(h,start+90000).live.components.window.open,false);assert.equal(sampleAt(h,start+200000).live.temps.one,20);assert.equal(sampleAt(h,start+200000).at,start);
 assert.equal(sampleAt(h,end).live.temps.one,22);assert.equal(h.frames[0].live.components.window.open,false);
 const wrong=structuredClone(h);wrong.frames[1].events.find(e=>e.kontakt).kontakt.componentId='foreign';assert.throws(()=>historyForModel(wrong,thermal),/Öffnungskontakt/);
});
test('marker contact polarity is independent in current values and recorder history',async()=>{
 const model={...m,rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}],components:[]},entity='binary_sensor.demo_window',marker={id:'door',room:'one',kind:'door',label:'Neutral',positionCm:[100,100,120],entity};const profile={markers:[marker],contactPolarities:{'marker|door|entity':{entitaet:entity,invertiert:true}}};
 const current=collectHASnapshot({...hass,states:{[entity]:{state:'off'}}},model,profile);assert.equal(current.markers[0].reading,'Offen');assert.equal(current.devices[0].state,'on');const end=Date.now(),start=end-60000;
 const history=await requestHAHistory({...hass,callWS:async()=>({[entity]:[{s:'off',lu:start},{s:'on',lu:end}]})},model,profile,{start,end,now:end});assert.equal(history.frames[0].markers[0].reading,'Offen');assert.equal(history.frames.at(-1).markers[0].reading,'Geschlossen');assert.match(history.frames.at(-1).events[0].label,/Geschlossen/);
});

test('free numeric measurement roles retain owner, units and exact recorder values without contact or energy duplication',async()=>{
 const model={...m,components:m.components.map(c=>({...c,room:'one'}))};const profile={customMeasurements:[{id:'a',scope:'building',object:'',label:'Pressure',entity:'sensor.private_fixture'},{id:'b',scope:'room',object:'one',label:'Custom value',entity:'climate.test',attribute:'extra',unit:'m/s'},{id:'c',scope:'component',object:'window',label:'Voltage',entity:'sensor.neutral_temperature',unit:'V'},{id:'d',scope:'room',object:'one',label:'Optional'}]};const before=JSON.stringify(model);
 const fixture={...hass,states:{...states,'sensor.private_fixture':mk('1013',{unit_of_measurement:'hPa'}),'sensor.neutral_temperature':mk('12',{unit_of_measurement:'mV'}),'climate.test':mk('heat',{extra:0})}};
 const live=collectHASnapshot(fixture,model,profile);assert.deepEqual(live.customMeasurements.map(row=>[row.id,row.room,row.value,row.unit,row.status]),[['a',null,1013,'hPa','valid'],['b','one',0,'m/s','valid'],['c','one',null,'mV','invalid'],['d','one',null,'','unbound']]);assert.equal(live.live.components.window.open,true);assert.equal(live.energy.houseW,null);assert.equal(JSON.stringify(model),before);
 const end=Date.UTC(2026,1,1,12),start=end-60000;let request;const history=await requestHAHistory({...fixture,callWS:async q=>(request=q,{'sensor.private_fixture':[{s:'1000',a:{unit_of_measurement:'hPa'},lu:start/1000}],'climate.test':[{s:'heat',a:{extra:3},lu:start/1000},{s:'heat',a:{},lu:end/1000}]})},model,profile,{start,end,now:end});
 assert.ok(request.entity_ids.includes('sensor.private_fixture'));assert.ok(!request.entity_ids.includes('sensor.secret'));const clean=normalizeHistory(history,end);assert.deepEqual(clean.frames.map(f=>f.customMeasurements.map(r=>r.value)),[[1000,3,null,null],[1000,null,null,null]]);assert.throws(()=>collectHASnapshot(fixture,model,{customMeasurements:[{...profile.customMeasurements[0],entity:'binary_sensor.window'}]}),/Messrolle/);assert.throws(()=>collectHASnapshot(fixture,model,{customMeasurements:[{...profile.customMeasurements[1],attribute:'__proto__'}]}),/Messrolle/);
});

import {tageslichtModell} from '../studio/tageslicht.mjs';
test('actual configured HA sun azimuth and weather cloud coverage, recorded conditions and no invented direction',async()=>{
 const fixture={...hass,states:{...states,'sun.sun':mk('above_horizon',{elevation:30,azimuth:90}),'weather.home':mk('cloudy',{temperature:20,temperature_unit:'C',cloud_coverage:80})}};const frame=collectHASnapshot(fixture,m,extras);assert.equal(frame.weather.sunAzimuth,90);assert.equal(frame.weather.cloudCoverage,80);const light=tageslichtModell(0,frame);assert.ok(light.richtung[0]>.8);assert.ok(Math.abs(light.richtung[2])<1e-10);assert.ok(light.direkt<tageslichtModell(0,{weather:{sunElevation:30,sunAzimuth:90,cloudCoverage:0}}).direkt);assert.equal(tageslichtModell(undefined,frame).richtung,null);assert.equal(tageslichtModell(90,{weather:{sunElevation:30}}).direkt,0);assert.equal(tageslichtModell(90,{weather:{sunElevation:-10,sunAzimuth:270}}).direkt,0);assert.equal(tageslichtModell(0,{}).status,'unknown');const drehen=tageslichtModell(90,frame);assert.ok(drehen.richtung[2]>.8);
 const end=Date.UTC(2026,1,1,12),start=end-60000;const history=await requestHAHistory({...fixture,callWS:async()=>({'sun.sun':[{s:'above_horizon',a:{elevation:25,azimuth:100},lu:start/1000}],'weather.home':[{s:'cloudy',a:{cloud_coverage:70},lu:start/1000}]})},m,extras,{start,end,now:end});const clean=normalizeHistory(history,end);assert.equal(clean.frames[0].weather.sunAzimuth,100);assert.equal(clean.frames[0].weather.cloudCoverage,70);assert.equal(tageslichtModell(0,clean.frames[0]).zeit,start);
});

test('actual light RGB, Kelvin and brightness are carried to placed marker and exact recorded state only',async()=>{
 const model={...m,rooms:[{id:'one',h:2.5,rects:[[0,0,4,3]]}]},marker={id:'lampe',room:'one',kind:'light',label:'Neutral',positionCm:[100,100,200],entity:'light.light'},profile={markers:[marker]};
 const frame=attributes=>collectHASnapshot({...hass,states:{...states,'light.light':mk('on',attributes)}},model,profile);
 const q=frame({brightness:128,rgb_color:[16,128,255],color_temp_kelvin:3100});assert.equal(q.devices[0].lightColor,'#1080ff');assert.equal(q.devices[0].lightKelvin,3100);assert.ok(Math.abs(q.devices[0].brightness-50.196)<.01);assert.equal(q.markers[0].lightColor,'#1080ff');assert.equal(q.markers[0].lightOn,true);assert.match(q.markers[0].reading,/50 %.*3.100 K/);
 const fehlend=frame({rgb_color:[256,0,0],color_temp_kelvin:'unknown'});assert.equal(fehlend.devices[0].lightColor,undefined);assert.equal(fehlend.devices[0].brightness,undefined);assert.equal(fehlend.markers[0].reading,'An');
 const end=Date.UTC(2026,1,1,12),start=end-120000;const archived=await requestHAHistory({...hass,callWS:async req=>{assert.equal(req.no_attributes,false);return {'light.light':[{s:'on',a:{brightness:22,rgb_color:[255,70,0]},lu:start/1000},{s:'off',a:{rgb_color:[255,70,0]},lu:(start+60000)/1000},{s:'on',a:{brightness:255},lu:end/1000}]};}},model,profile,{start,end,now:end});
 const h=normalizeHistory(archived,{now:end});assert.deepEqual(h.frames.map(f=>f.markers[0].lightColor),['#ff4600',undefined,undefined]);assert.deepEqual(h.frames.map(f=>f.markers[0].lightOn),[true,false,true]);assert.equal(h.frames[1].devices[0].lightColor,undefined);assert.equal(h.frames[2].devices[0].brightness,100);assert.equal(sampleAt(h,start).markers[0].lightColor,'#ff4600');assert.ok(h.frames.flatMap(frame=>frame.events).some(e=>e.ziel?.kind==='marker'&&e.ziel.id==='lampe'));assert.doesNotThrow(()=>historyForModel(h,model));
});

test('ventilation keeps independently measured running, direction and temperature in current and recorder states',async()=>{
 const model={...m,components:[{id:'vent',room:'one',type:'ventilation',ventStatus:'fan.test',ventDirectionSensor:'sensor.demo_direction',ventTempSensor:'sensor.vent',ventDirection:'exhaust'}]};
 const actual=collectHASnapshot({...hass,states:{...states,'fan.test':mk('on'),'sensor.demo_direction':mk('unknown'),'sensor.vent':mk('12',{unit_of_measurement:'°C'})}},model,{}).live.components.vent;assert.equal(actual.status,'valid');assert.equal(actual.running,true);assert.equal(actual.direction,null);assert.equal(actual.directionStatus,'invalid');assert.equal(actual.temperature,12);
 const end=Date.UTC(2026,1,1,12),start=end-120000;const archived=await requestHAHistory({...hass,callWS:async()=>({'fan.test':[{s:'on',lu:start/1000},{s:'off',lu:end/1000}],'sensor.demo_direction':[{s:'supply',lu:start/1000},{s:'unknown',lu:(start+60000)/1000}],'sensor.vent':[{s:'12',a:{unit_of_measurement:'°C'},lu:start/1000},{s:'unavailable',lu:(start+60000)/1000}]})},model,{},{start,end,now:end});
 const rows=normalizeHistory(archived,{now:end}).frames.map(f=>f.live.components.vent);assert.deepEqual(rows.map(v=>v.running),[true,true,false]);assert.deepEqual(rows.map(v=>v.direction),['supply',null,null]);assert.deepEqual(rows.map(v=>v.temperature),[12,null,null]);assert.deepEqual(rows.map(v=>v.directionStatus),['valid','invalid','invalid']);
});

test('long-term energy reads only explicitly mapped kWh statistics and requests metadata before completed hourly sums',async()=>{
 const H=3600000,now=Date.UTC(2026,1,1,12,35),end=Math.floor(now/H)*H,queries=[],profile={energyCounters:{houseKWh:'sensor.house',solarKWh:'sensor.solar'},consumers:[{id:'one-counter',room:'one',label:'Neutral',counter:'sensor.grid',power:''}]};
 const result=await requestHAEnergyStatistics({...hass,callWS:async req=>{queries.push(req);if(req.type==='recorder/get_statistics_metadata')return [{statistic_id:'sensor.house',unit_class:'energy',statistics_unit_of_measurement:'Wh',has_sum:true},{statistic_id:'sensor.solar',unit_class:'power',statistics_unit_of_measurement:'W',has_sum:false},{statistic_id:'sensor.secret',unit_class:'energy',statistics_unit_of_measurement:'kWh',has_sum:true}];if(req.type==='recorder/statistics_during_period')return {'sensor.house':[-3,-2,-1].map((h,i)=>({start:end+h*H,end:end+(h+1)*H,sum:100+i*.5}))};throw Error('Unexpected request');}},m,profile,now);
 assert.equal(result.end,end);assert.deepEqual(queries[0].statistic_ids.sort(),['sensor.grid','sensor.house','sensor.solar']);assert.deepEqual(queries[1].statistic_ids,['sensor.house']);assert.equal(queries[1].period,'hour');assert.deepEqual(queries[1].types,['sum']);assert.deepEqual(queries[1].units,{energy:'kWh'});assert.equal(Date.parse(queries[1].start_time),end-721*H);assert.equal(Date.parse(queries[1].end_time),end);const house=result.sources.find(s=>s.key==='houseKWh');assert.equal(house.verified,true);assert.equal(house.periods[24].value,1);assert.equal(house.periods[24].coveredHours,2);assert.equal(result.sources.find(s=>s.key==='solarKWh').verified,false);assert.equal(result.sources.find(s=>s.key==='consumer:one-counter').periods[24].value,null);assert.ok(!JSON.stringify(result).includes('sensor.secret'));await assert.rejects(requestHAEnergyStatistics({...hass,user:{is_admin:false}},m,profile,now));
});

test('explicit HA schedule and automation monitoring, historical data only, no actions',async()=>{
 const end=Date.UTC(2026,1,1,12),start=end-60000;
 const zeitplan={entity:'schedule.fixture',room:'one',kind:'schedule',label:'Neutraler Zeitplan'},automation={entity:'automation.fixture',room:'one',kind:'automation',label:'Neutrale Automation'};
 const profile={devices:[zeitplan,automation]},current={...hass,states:{...states,'schedule.fixture':mk('on',{next_event:new Date(Date.now()+3600000).toISOString()}),'automation.fixture':mk('on',{last_triggered:new Date(Date.now()-10000).toISOString(),current:1})}};
 const live=collectHASnapshot(current,m,profile),plan=live.devices.find(d=>d.kind==='schedule'),auto=live.devices.find(d=>d.kind==='automation');
 assert.equal(plan.state,'on');assert.ok(plan.nextChangeAt>live.at);assert.equal(auto.state,'on');assert.equal(auto.runningCount,1);assert.ok(auto.lastTriggeredAt<=live.at);
 const invalid=collectHASnapshot({...current,states:{...current.states,'schedule.fixture':mk('off',{next_event:'1990-01-01T00:00:00Z'}),'automation.fixture':mk('unavailable',{current:5,last_triggered:new Date().toISOString()})}},m,profile);
 assert.equal(invalid.devices.find(d=>d.kind==='schedule').nextChangeAt,null);assert.equal(invalid.devices.find(d=>d.kind==='automation').runningCount,null);
 const history=await requestHAHistory({...current,callWS:async req=>{assert.equal(req.type,'history/history_during_period');assert.ok(req.entity_ids.includes(zeitplan.entity));assert.ok(req.entity_ids.includes(automation.entity));assert.ok(!req.entity_ids.includes('automation.unassigned'));return {'schedule.fixture':[{s:'off',lu:start/1000,a:{next_event:new Date(end).toISOString()}},{s:'on',lu:end/1000}],'automation.fixture':[{s:'on',lu:start/1000,a:{current:0,last_triggered:new Date(start-3600000).toISOString()}},{s:'off',lu:end/1000,a:{last_triggered:new Date(end+3600000).toISOString()}}]};}},m,profile,{start,end,now:end});
 const archive=normalizeHistory(history,{now:end});
 assert.equal(archive.frames[0].devices.find(d=>d.kind==='schedule').nextChangeAt,end);
 assert.equal(archive.frames[1].devices.find(d=>d.kind==='schedule').nextChangeAt,null);
 assert.equal(archive.frames[0].devices.find(d=>d.kind==='automation').runningCount,0);
 assert.equal(archive.frames[1].devices.find(d=>d.kind==='automation').lastTriggeredAt,null);
 const forged=structuredClone(history);forged.frames[0].devices.find(d=>d.kind==='automation').lastTriggeredAt=end;assert.throws(()=>normalizeHistory(forged,{now:end}),/future timestamp/);
});

test('sub-sample exact discrete light, cover, ventilation and climate changes; no numerical interpolation',async()=>{
 const end=Date.UTC(2026,1,1,12),start=end-300000;
 const thermal={rooms:[{id:'one',name:'Neutraler Raum',h:2.5,rects:[[0,0,4,3]],sensor:'sensor.temp'}],components:[{id:'win',room:'one',wall:'north',type:'window',offset:.2,width:1,sill:1,height:1.1},{id:'vent',room:'one',type:'ventilation',ventStatus:'fan.test',ventDirectionSensor:'sensor.demo_direction',ventTempSensor:'sensor.vent'}]};
 const marker=(id,kind,entity)=>({id,room:'one',kind,label:id,positionCm:[100,100,200],entity});
 const profile={markers:[marker('lampe','light','light.light'),{...marker('rollo','cover','cover.test'),coverOpenings:['win']}],devices:[{entity:'climate.test',kind:'climate',room:'one',label:'Neutral'}]};
 const rec=(seconds,s,a={})=>({s,a,lu:(start+seconds*1000)/1000});
 const records={'sensor.temp':[rec(0,'20',{unit_of_measurement:'°C'}),rec(50,'22',{unit_of_measurement:'°C'})],'light.light':[rec(0,'off'),rec(10,'on',{brightness:128,rgb_color:[10,20,30],color_temp_kelvin:3100}),rec(20,'on',{brightness:200,rgb_color:[20,40,60]}),rec(35,'off')],'cover.test':[rec(0,'closed',{current_position:0}),rec(12,'opening',{current_position:25}),rec(22,'opening',{current_position:75}),rec(32,'open',{current_position:100}),rec(42,'unavailable')],'fan.test':[rec(0,'off'),rec(15,'on'),rec(45,'off')],'sensor.demo_direction':[rec(0,'supply'),rec(25,'exhaust'),rec(55,'unknown')],'sensor.vent':[rec(0,'12',{unit_of_measurement:'°C'}),rec(30,'20',{unit_of_measurement:'°C'})],'climate.test':[rec(0,'heat',{hvac_action:'idle'}),rec(17,'heat',{hvac_action:'heating'}),rec(57,'heat',{hvac_action:'idle'})]};
 const raw=await requestHAHistory({...hass,callWS:async()=>records},thermal,profile,{start,end,now:end,stepMs:300000});
 const h=historyForModel(normalizeHistory(raw,{now:end}),thermal);assert.equal(h.frames.length,2);
 const at=seconds=>sampleAt(h,start+seconds*1000),lampe=seconds=>at(seconds).markers.find(x=>x.id==='lampe'),rollo=seconds=>at(seconds).markers.find(x=>x.id==='rollo'),vent=seconds=>at(seconds).live.components.vent;
 assert.equal(lampe(9).lightOn,false);assert.equal(lampe(10).lightColor,'#0a141e');assert.equal(lampe(20).lightColor,'#14283c');assert.equal(lampe(20).lightKelvin,undefined);assert.equal(lampe(35).lightOn,false);assert.equal(lampe(35).lightColor,undefined);
 assert.equal(rollo(11).coverPosition,0);assert.equal(rollo(12).coverPosition,25);assert.equal(rollo(22).coverPosition,75);assert.equal(rollo(32).coverPosition,100);assert.equal(rollo(42).coverPosition,null);
 assert.equal(vent(14).running,false);assert.equal(vent(15).running,true);assert.equal(vent(25).direction,'exhaust');assert.equal(vent(45).running,false);assert.equal(vent(55).direction,null);assert.equal(vent(55).temperature,12);assert.equal(at(56).live.temps.one,20);assert.equal(at(56).at,start);
 assert.equal(at(17).devices.find(x=>x.kind==='climate').activity,'heating');assert.equal(at(57).devices.find(x=>x.kind==='climate').activity,'idle');assert.equal(at(300).live.temps.one,22);assert.equal(at(300).live.components.vent.temperature,20);
 const forged=structuredClone(raw);forged.frames[1].events.find(x=>x.wechsel?.marker?.kind==='light').wechsel.marker.lightColor='#bad';assert.throws(()=>normalizeHistory(forged,{now:end}),/Invalid light/);
 const foreign=structuredClone(raw);foreign.frames[1].events.find(x=>x.wechsel?.lueftung).wechsel.lueftung.id='win';assert.throws(()=>historyForModel(normalizeHistory(foreign,{now:end}),thermal),/fremdes Lüftungsereignis/);
 const incomplete=structuredClone(h);incomplete.frames[1].contactTransitionsComplete=false;assert.equal(sampleAt(incomplete,start+20000).markers.find(x=>x.id==='lampe').lightOn,false);
});

test('HA connected but incompatible unit versus real unavailability',()=>{const data=collectHASnapshot({...hass,states:{...states,'sensor.temp':mk('20',{unit_of_measurement:'W'})}},m,extras);assert.equal(data.live.temps.one,null);assert.equal(data.live.status.rooms.one.temps.pruefgrund,'daten');assert.equal(data.live.status.rooms.one.humidity.pruefgrund,'verbindung');const ausfall=collectHASnapshot({...hass,connected:false},m,extras);assert.equal(ausfall.live.status.rooms.one.temps.pruefgrund,'verbindung');});

test('one normalized entity record per live snapshot across room, thermostat, target and device consumers',()=>{
 let reads=0,current=21;const mapped={...states};
 Object.defineProperty(mapped,'climate.test',{enumerable:true,get(){reads++;return mk('heat',{current_temperature:current,temperature:22});}});
 const model={...m,rooms:[{...m.rooms[0],sensor:'climate.test'}]};
 const first=collectHASnapshot({...hass,states:mapped},model,extras);
 assert.equal(reads,1);assert.equal(first.live.temps.one,21);assert.equal(first.live.thermostats.one,21);assert.equal(first.live.targets.one,22);assert.equal(first.devices.find(row=>row.id==='climate.test').state,'heat');
 current=24;const second=collectHASnapshot({...hass,states:mapped},model,extras);assert.equal(reads,2);assert.equal(second.live.temps.one,24);assert.equal(first.live.temps.one,21);
 const offline=collectHASnapshot({...hass,states:mapped,connected:false},model,extras);assert.equal(reads,2);assert.equal(offline.live.temps.one,null);
});

test('historical radiator provenance uses one indexed model instead of repeated linear object searches',async()=>{
 const components=[...m.components,{id:'rad',room:'one',type:'radiator'}];
 let searches=0;Object.defineProperty(components,'find',{value:function(...args){searches++;return Array.prototype.find.apply(this,args);}});
 const model={...m,components},bindings={radiators:{rad:{supply:'sensor.vent',return:'sensor.outside'}}};
 const end=Date.UTC(2026,1,1,12),start=end-10*60000;
 const records={'sensor.vent':[{s:'55',a:{unit_of_measurement:'°C'},lu:start/1000}],'sensor.outside':[{s:'45',a:{unit_of_measurement:'°C'},lu:start/1000}],'sensor.temp':[{s:'20',a:{unit_of_measurement:'°C'},lu:start/1000}]};
 const history=await requestHAHistory({...hass,callWS:async()=>records},model,bindings,{start,end,now:end});
 assert.equal(history.frames.length,11);assert.ok(searches<11,'no per-frame component searches: '+searches);
 for(const frame of history.frames){assert.equal(frame.radiatorSources.rad.roomTemp.entity,'sensor.temp');assert.equal(frame.radiators.rad.supply.value,55);}
});

test('one canonical object-role projection per HA live snapshot, current sources revalidated',()=>{
 let zugriffe=0,entitaet='sensor.temp';
 const raum={id:'one',get sensor(){zugriffe++;return entitaet;}},modell={rooms:[raum],components:[{id:'door',room:'one',type:'door',contactSensor:'binary_sensor.window'}]};
 const profil={measurementSources:{'room|one|sensor':{entitaet:'sensor.temp',attribut:'external_temperature',einheit:'\u00b0C'}},contactPolarities:{'component|door|contactSensor':{entitaet:'binary_sensor.window',invertiert:true}}};
 const input={...hass,states:{...states,'sensor.temp':mk('19',{unit_of_measurement:'\u00b0C',external_temperature:23}),'sensor.absent':mk('17',{unit_of_measurement:'\u00b0C'})}};
 const live=collectHASnapshot(input,modell,profil);assert.equal(live.live.temps.one,23);assert.equal(live.live.components.door.open,false);assert.equal(zugriffe,2,'one source mapping + one role projection');
 entitaet='sensor.absent';zugriffe=0;const neu=collectHASnapshot(input,modell,profil);assert.equal(neu.live.temps.one,17);assert.equal(zugriffe,2);
});

test('same exact contact source contract in classic, Studio live and recorder',async()=>{
 const {readFile}=await import('node:fs/promises'),vm=await import('node:vm'),ctx=vm.createContext({});vm.runInContext(await readFile('custom_components/thermobuilder/www/studio/live-data.js','utf8')+';this.classic=LiveData',ctx);
 const id='binary_sensor.demo_window',key='component|neutral|contactSensor',model={rooms:[{id:'one'}],components:[{id:'neutral',room:'one',type:'window',contactSensor:id}]},at=Date.UTC(2026,0,1,12),good={entitaet:id,invertiert:true};
 for(const [zustand,polaritaet,erwartet] of [['on',null,true],['off',good,true],['on',good,false],['off',{...good,unexpected:'neutral'},false],['off',{...good,entitaet:'binary_sensor.demo_contact'},false],['off',{...good,invertiert:'true'},false],['unavailable',good,null],['unknown',null,null]]){
  const profile={contactPolarities:polaritaet?{[key]:polaritaet}:{}},state={state:zustand,attributes:{}};const input={...hass,states:{[id]:state}};
  const classic=ctx.classic.collect(input,ctx.classic.mapping(model),profile).components.neutral,live=collectHASnapshot(input,model,profile).live.components.neutral;
  const archive=await requestHAHistory({...input,callWS:async()=>({[id]:[{s:zustand,a:{},lu:at/1000}]})},model,profile,{start:at,end:at,now:at});
  assert.equal(classic.open??null,erwartet);assert.equal(live.open??null,erwartet);assert.equal(archive.frames[0].live.components.neutral.open??null,erwartet);assert.equal(classic.status,live.status);assert.equal(live.status,archive.frames[0].live.components.neutral.status);
 }
});

test('ventilation direction uses identical manual, unbound and measured status in every view',async()=>{
 const {LiveData}=await import('../custom_components/thermobuilder/www/live-data.module.js');
 const start=Date.UTC(2026,1,1,12),end=start+60000;
 for(const [standard,gebunden,gemessen,erwartet] of [
  [undefined,false,null,[null,'unbound']],['unknown',false,null,[null,'unbound']],
  ['supply',false,null,['supply','valid']],['exhaust',false,null,['exhaust','valid']],
  ['exhaust',true,'supply',['supply','valid']],['supply',true,'exhaust',['exhaust','valid']],
  ['supply',true,'unknown',[null,'invalid']],['exhaust',true,'unavailable',[null,'invalid']],['supply',true,null,[null,'invalid']],
 ]){
  const c={id:'vent',room:'one',type:'ventilation',ventStatus:'fan.test',...(standard===undefined?{}:{ventDirection:standard}),...(gebunden?{ventDirectionSensor:'sensor.neutral_direction'}:{})},modell={...m,components:[c]};
  const states={'fan.test':mk('on'),...(gemessen===null?{}:{'sensor.neutral_direction':mk(gemessen)})};
  const source={...hass,states};
  const archiv=await requestHAHistory({...source,callWS:async()=>({'fan.test':[{s:'on',lu:start/1000}],...(gemessen===null?{}:{'sensor.neutral_direction':[{s:gemessen,lu:start/1000}]})})},modell,{},{start,end,now:end});
  for(const ansicht of [LiveData.collect(source,LiveData.mapping(modell)),collectHASnapshot(source,modell).live,normalizeHistory(archiv,{now:end}).frames.at(-1).live]){
   const q=ansicht.components.vent;assert.deepEqual([q.direction,q.directionStatus],erwartet);assert.equal(q.status,'valid');assert.equal(q.running,true);
  }
 }
});

test('Recorder radiator bindings are validated once per prepared history, not once per frame',async()=>{
 const start=Date.UTC(2026,1,1,12),end=start+86400000,modell={rooms:[{id:'one',name:'Neutral',sensor:'sensor.temp'}],components:[{id:'heater',room:'one',type:'radiator'}]},profil={radiators:{heater:{supply:'sensor.vent',return:'sensor.outside',flowRate:'sensor.solar'}},measurementSources:{'radiator|heater|supply':{entitaet:'sensor.vent',attribut:'actual_temperature',einheit:'°F'}}};
 const rec=(s,a,offset)=>({s,a,lu:(start+offset)/1000});
 const daten={'sensor.vent':[rec('unknown',{actual_temperature:'131'},0),rec('123',{actual_temperature:'131'},600000),rec('unavailable',{},1200000),rec('68',{actual_temperature:'122'},1800000)],'sensor.outside':[rec('104',{unit_of_measurement:'°F'},0),rec('40',{unit_of_measurement:'°C'},600000)],'sensor.solar':[rec('0.06',{unit_of_measurement:'m³/h'},0),rec('unavailable',{},1200000),rec('1',{unit_of_measurement:'l/min'},1800000)],'sensor.temp':[rec('20',{unit_of_measurement:'°C'},0)]};
 const anfragen=[];const fixture={...hass,callWS:async q=>{anfragen.push(q);return daten;}};
 const messen=async stepMs=>{const original=Object.entries;let aufrufe=0;Object.entries=function(o){if(o&&o.supply==='sensor.vent'&&o.return==='sensor.outside'&&o.flowRate==='sensor.solar')aufrufe++;return original(o);};
  try{const history=await requestHAHistory(fixture,modell,profil,{start,end,now:end,stepMs});return {history,aufrufe};}finally{Object.entries=original;}};
 const kurz=await messen(86400000),lang=await messen(300000);assert.equal(kurz.history.frames.length,2);assert.equal(lang.history.frames.length,289);assert.equal(kurz.aufrufe,2);assert.equal(lang.aufrufe,2);
 const frames=lang.history.frames;assert.equal(frames[0].radiators.heater.supply.status,'invalid');assert.ok(Math.abs(frames[2].radiators.heater.supply.value-55)<1e-10);assert.equal(frames[2].radiators.heater.return.value,40);assert.equal(frames[2].radiators.heater.flowRate.value,60);
 assert.equal(frames[4].radiators.heater.supply.status,'invalid');assert.equal(frames[4].radiators.heater.flowRate.status,'invalid');assert.equal(frames[6].radiators.heater.supply.value,50);assert.equal(frames[6].radiators.heater.flowRate.value,60);
 assert.deepEqual(frames[0].radiatorSources.heater.supply,{entity:'sensor.vent',attribute:'actual_temperature',unit:'°F'});assert.deepEqual(frames[6].radiatorSources,frames[0].radiatorSources);assert.deepEqual(kurz.history.frames[1],frames.at(-1));
 assert.equal(anfragen.length,2);await assert.rejects(requestHAHistory(fixture,modell,{radiators:{heater:{supply:'switch.invalid'}}},{start,end,now:end}),/unzulässige Entität/);assert.equal(anfragen.length,2,'invalid bindings must fail before contacting the Recorder');
 const mutable=structuredClone(profil),während=await requestHAHistory({...fixture,callWS:async()=>{mutable.radiators.heater.supply='sensor.outside';return daten;}},modell,mutable,{start,end,now:end,stepMs:300000});
 assert.deepEqual(während.frames,frames,'immutable prepared binding ignores edits during the request');
});
