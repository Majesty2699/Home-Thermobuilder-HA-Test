import {freieMessrollenImRaum,freieMessrollenVorschlag,freieMessrolleAendern} from '../studio/freie-messrollen.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import vm from 'node:vm';
import {enrichRegistry,matchingArea,roomSlots,recommendations,compatible,applyModelRoomBinding,applyProfileRoomBinding,deviceGroups,deviceRoleCandidates,deviceDefaultAssignments,applyRoomBindingBatch,roomDeviceOverview,normalizeRoomSources,normalizeSlotExpectation} from '../studio/room-bindings.mjs';
const m={version:3,rooms:[{id:'r',name:'Großes Bad',sensor:'sensor.assigned'}],components:[{id:'rad',room:'r',type:'radiator',qn:1000},{id:'w',room:'r',type:'window'}]};
const catalog=[{id:'sensor.temp',name:'Temperatur',unit:'°C',deviceClass:'temperature'},{id:'sensor.assigned',name:'Ist',unit:'°C'},{id:'sensor.hidden',name:'Ausgeblendet',unit:'°C'},{id:'sensor.other',unit:'°C'},{id:'binary_sensor.window',deviceClass:'window'},{id:'sensor.hum',deviceClass:'humidity',unit:'%'}];
const areas=[{area_id:'a',name:'Grosses Bad'},{area_id:'b',name:'Flur'}],devices=[{id:'dev',area_id:'a'}],entries=catalog.map(x=>({entity_id:x.id,device_id:'dev',...(x.id==='sensor.other'?{area_id:'b'}:x.id==='sensor.hidden'?{hidden_by:'user'}:{})}));
const data=enrichRegistry(catalog,areas,devices,entries);
test('HA entity area overrides device; exact normalized matching only; excludes already used and hidden',()=>{assert.equal(matchingArea(m.rooms[0],data.areas),'a');assert.equal(matchingArea(m.rooms[0],[...data.areas,{id:'dup',name:'Grosses Bad'}]),'');assert.deepEqual(recommendations(m,{},'r','a',data.entities).map(x=>x.id).sort(),['binary_sensor.window','sensor.hum','sensor.temp']);});
test('compatible choices require sensor roles and explicit selected device',()=>{const slots=roomSlots(m,{},'r');assert.ok(compatible(slots.find(x=>x.object==='rad'&&x.field==='supply'),data.entities[0]));assert.ok(!compatible(slots.find(x=>x.object==='w'),data.entities[0]));assert.ok(!compatible(slots.find(x=>x.field==='humiditySensor'),{id:'sensor.valve',unit:'%'},{recommend:true}));});
test('targeted model save/clear does not alter source or geometry',async()=>{const ctx=vm.createContext({});vm.runInContext(await fs.readFile('custom_components/thermobuilder/www/studio/live-data.js','utf8')+';this.Live=LiveData',ctx);const next=applyModelRoomBinding(m,{scope:'room',object:'r',field:'humiditySensor',entity:'sensor.hum'},ctx.Live);assert.equal(next.version,4);assert.equal(next.rooms[0].humiditySensor,'sensor.hum');assert.equal(m.rooms[0].humiditySensor,undefined);assert.deepEqual(next.components,m.components);const cleared=applyModelRoomBinding(next,{scope:'room',object:'r',field:'humiditySensor',entity:''},ctx.Live);assert.equal(cleared.rooms[0].humiditySensor,undefined);assert.throws(()=>applyModelRoomBinding(m,{scope:'component',object:'w',field:'contactSensor',entity:'switch.invalid'},ctx.Live));assert.throws(()=>applyModelRoomBinding(m,{scope:'room',object:'r',field:'name',entity:'sensor.temp'},ctx.Live));});
test('radiator profile assignment and unassignment preserve other mappings',()=>{const prior={co2:{r:'sensor.co2'},radiators:{rad:{climate:'climate.test'}}};const next=applyProfileRoomBinding(m,prior,{scope:'radiator',object:'rad',field:'supply',entity:'sensor.temp'});assert.equal(next.radiators.rad.supply,'sensor.temp');assert.equal(prior.radiators.rad.supply,undefined);const clear=applyProfileRoomBinding(m,next,{scope:'radiator',object:'rad',field:'climate',entity:''});assert.deepEqual(clear.radiators.rad,{supply:'sensor.temp'});assert.deepEqual(clear.co2,prior.co2);});
test('device wizard distinguishes actual temperature, target and calibration and never guesses ambiguous sensors',()=>{
 const fake=[{id:'climate.test',name:'Thermostat',climateCurrent:true,climateTarget:true},{id:'sensor.temp',name:'Temperatur',deviceClass:'temperature'},{id:'sensor.other',name:'Temperaturkorrektur',unit:'°C',deviceClass:'temperature'},{id:'sensor.assigned',name:'Raumtemperatur',deviceClass:'temperature'},{id:'sensor.hum',name:'Feuchte',deviceClass:'humidity'},{id:'sensor.newtemp',name:'Temperatur',deviceClass:'temperature'}];
 const info=enrichRegistry(fake,areas,[{id:'t',area_id:'a',name:'Thermostat'},{id:'f',area_id:'a',name_by_user:'Fühler'}],fake.map((e,i)=>({entity_id:e.id,device_id:i<3?'t':'f'})));
 const groups=deviceGroups(info.entities,'a'),t=groups.find(g=>g.id==='t'),f=groups.find(g=>g.id==='f');assert.equal(t.kind,'thermostat');assert.equal(f.name,'Fühler');assert.deepEqual(deviceRoleCandidates(t).thermostat.map(e=>e.id),['climate.test','sensor.temp']);assert.deepEqual(deviceDefaultAssignments(t),{thermostat:'climate.test',targetSensor:'climate.test'});assert.deepEqual(deviceDefaultAssignments(f),{sensor:'',humiditySensor:'sensor.hum'});assert.equal(deviceDefaultAssignments(f,{sensor:'sensor.assigned'}).sensor,'sensor.assigned');
});
test('device assignment batch is atomic and only changes explicit room fields',async()=>{const ctx=vm.createContext({});vm.runInContext(await fs.readFile('custom_components/thermobuilder/www/studio/live-data.js','utf8')+';this.Live=LiveData',ctx);const next=applyRoomBindingBatch(m,{scope:'room',object:'r',fields:{sensor:'sensor.newtemp',thermostat:'climate.test',targetSensor:'climate.test'}},ctx.Live);assert.equal(next.rooms[0].sensor,'sensor.newtemp');assert.equal(next.rooms[0].targetSensor,'climate.test');assert.equal(next.version,4);assert.deepEqual(next.components,m.components);assert.equal(m.rooms[0].sensor,'sensor.assigned');assert.throws(()=>applyRoomBindingBatch(m,{scope:'room',object:'r',fields:{sensor:'sensor.newtemp',targetSensor:'switch.invalid'}},ctx.Live));assert.equal(m.rooms[0].sensor,'sensor.assigned');});

test('individual facade leaf and physical marker mapping are exact and independent',async()=>{
 const ctx=vm.createContext({});vm.runInContext(await fs.readFile('custom_components/thermobuilder/www/studio/live-data.js','utf8')+';this.Live=LiveData',ctx);
 const source=structuredClone(m);source.version=9;source.components[1].panes=[{leaf:{id:'flap-a',role:'door',contactSensor:''}},{leaf:{id:'flap-b',role:'window',contactSensor:'binary_sensor.window'}}];
 const slots=roomSlots(source,{},'r').filter(s=>s.object==='w');assert.deepEqual(slots.map(s=>s.field),['leaf:flap-a','leaf:flap-b']);
 assert.throws(()=>applyModelRoomBinding(source,{scope:'component',object:'w',field:'leaf:flap-a',entity:'binary_sensor.window'},ctx.Live));
 const next=applyModelRoomBinding(source,{scope:'component',object:'w',field:'leaf:flap-b',entity:''},ctx.Live);assert.equal(next.components[1].panes[1].leaf.contactSensor,'');assert.equal(source.components[1].panes[1].leaf.contactSensor,'binary_sensor.window');
 const profile={markers:[{id:'marker-1',kind:'sensor',room:'r',label:'Independent',positionCm:[1,2,3],entity:''}]};const slot=roomSlots(source,profile,'r').find(s=>s.object==='marker-1');assert.equal(slot.scope,'marker');
 const bound=applyProfileRoomBinding(source,profile,{scope:'marker',object:'marker-1',field:'entity',entity:'sensor.temp'});assert.equal(bound.markers[0].entity,'sensor.temp');assert.equal(bound.markers[0].label,'Independent');assert.deepEqual(bound.markers[0].positionCm,[1,2,3]);assert.equal(profile.markers[0].entity,'');assert.throws(()=>applyProfileRoomBinding(source,profile,{scope:'marker',object:'marker-1',field:'entity',entity:'binary_sensor.window'}));
});

import {allDevices} from '../studio/dashboards.mjs';
test('room object inventory never duplicates assigned HA entity and shows independent contacts',()=>{const x=structuredClone(m);x.components[1].name='North';x.components[1].panes=[{leaf:{id:'flap-a',role:'door',contactSensor:'binary_sensor.window'}},{leaf:{id:'flap-b',role:'window',contactSensor:''}}];const profile={markers:[{id:'marker-1',kind:'sensor',room:'r',label:'Independent',entity:'sensor.temp'}]};const snapshot={live:{temps:{r:20},components:{w:{status:'unbound',leaves:{'flap-a':{status:'valid',open:true},'flap-b':{status:'unbound',open:null}}}}},devices:[{id:'binary_sensor.window',room:'r',label:'Entity name',kind:'window',state:'on'},{id:'sensor.temp',room:'r',label:'Entity name',kind:'sensor',state:'22'}],markers:[{id:'marker-1',status:'valid',reading:'22 °C'}]};const rows=allDevices({model:x,bindings:profile,snapshot});assert.equal(rows.filter(d=>d.id==='w').length,1);assert.equal(rows.find(d=>d.id==='w').label,'North');assert.ok(rows.find(d=>d.id==='w').state.includes('1 / 2 Flügel offen'));assert.equal(rows.filter(d=>d.id==='binary_sensor.window'||d.id==='sensor.temp').length,0);assert.equal(rows.find(d=>d.id==='marker-1').label,'Independent');assert.equal(rows.find(d=>d.id==='marker-1').state,'22 °C');});

test('area/label device inventory deduplicates, honors entity area override, keeps assigned state and role targets',()=>{
 const labels=[{label_id:'label_room',name:'Room label'}],devices=[{id:'dev-area',area_id:'a',name:'Area device'},{id:'dev-label',area_id:'b',labels:['label_room'],name:'Label device'},{id:'empty',area_id:'a',name:'Empty device'}];
 const entries=[{entity_id:'sensor.temp',device_id:'dev-area'},{entity_id:'sensor.other',device_id:'dev-area',area_id:'b'},{entity_id:'sensor.assigned',device_id:'dev-label'},{entity_id:'binary_sensor.window',device_id:'dev-label',labels:['label_room']}];
 const inputs=[...catalog.filter(x=>entries.some(e=>e.entity_id===x.id)),{id:'binary_sensor.window',deviceClass:'window'}].map(e=>({...e,availability:e.id==='binary_sensor.window'?'offline':'available'}));
 const info=enrichRegistry(inputs,areas,devices,entries,labels),filter={areaId:'a',labelIds:['label_room']};
 const groups=roomDeviceOverview(m,{},'r',filter,info.entities,info.devices);assert.equal(groups.length,3);assert.ok(groups.find(g=>g.id==='empty'));const flat=groups.flatMap(g=>g.entities);
 assert.equal(flat.filter(e=>e.id==='binary_sensor.window').length,1);assert.ok(!flat.some(e=>e.id==='sensor.other'));assert.equal(flat.find(e=>e.id==='sensor.assigned').assignment,'assigned');assert.equal(flat.find(e=>e.id==='binary_sensor.window').availability,'offline');assert.ok(flat.find(e=>e.id==='binary_sensor.window').candidates.some(slot=>slot.object==='w'));
 assert.equal(info.labels[0].name,'Room label');assert.ok(recommendations(m,{},'r','a',info.entities,['label_room']).some(e=>e.id==='binary_sensor.window'));
 const prior={radiators:{rad:{climate:'climate.test'}}},next=normalizeRoomSources(m,prior,'r',{areaId:'a',labelIds:['label_room','label_room']});assert.deepEqual(next.roomSources.r,{areaId:'a',labelIds:['label_room']});assert.deepEqual(next.radiators,prior.radiators);assert.equal(prior.roomSources,undefined);assert.throws(()=>normalizeRoomSources(m,prior,'missing',filter));
});

import {deviceAlert} from '../studio/scene.mjs';

test('not intended is explicit per sensor slot and never hides an assigned unavailable device',()=>{
 const source=structuredClone(m),prior={};const skipped=normalizeSlotExpectation(source,prior,'r','component|w|contactSensor',true);
 assert.equal(roomSlots(source,skipped,'r').find(s=>s.object==='w').notIntended,true);assert.ok(!roomDeviceOverview(source,skipped,'r',{areaId:'a',labelIds:[]},data.entities,data.devices).flatMap(d=>d.entities).find(e=>e.id==='binary_sensor.window').candidates.some(s=>s.object==='w'));
 assert.equal(deviceAlert(false,null,true,true),null);assert.equal(deviceAlert(true,{status:'invalid'},true,true),'offline');
 source.components[1].contactSensor='binary_sensor.window';assert.equal(roomSlots(source,skipped,'r').find(s=>s.object==='w').notIntended,false);
 assert.throws(()=>normalizeSlotExpectation(source,prior,'r','component|w|contactSensor',true));
 assert.deepEqual(normalizeSlotExpectation(m,skipped,'r','component|w|contactSensor',false).notIntended,[]);assert.equal(prior.notIntended,undefined);
});

import {entityAssignments,roomAssignmentStatus,normalizeRoomExpectations,contactAssignmentConflict} from '../studio/room-bindings.mjs';
test('contact chooser excludes diagnostics and reports exact occupied object without invalidating shared climate roles',()=>{
 const fixture=structuredClone(m);fixture.rooms.push({id:'r2',name:'Other room'});fixture.components.push({id:'w2',room:'r2',type:'window',contactSensor:'binary_sensor.used'});const slot=roomSlots(fixture,{},'r').find(s=>s.object==='w');
 assert.ok(!compatible(slot,{id:'binary_sensor.battery',deviceClass:'battery'}));assert.ok(!compatible(slot,{id:'binary_sensor.device_batteriestand'}));assert.ok(!compatible(slot,{id:'binary_sensor.network',deviceClass:'connectivity'}));assert.ok(compatible(slot,{id:'binary_sensor.used',deviceClass:'door'}));assert.ok(compatible(slot,{id:'binary_sensor.unknown'}));assert.ok(!compatible(slot,{id:'binary_sensor.unknown'},{recommend:true}));
 assert.equal(entityAssignments(fixture,{},'binary_sensor.used')[0].roomName,'Other room');assert.equal(contactAssignmentConflict(fixture,{},slot,'binary_sensor.used')[0].object,'w2');assert.equal(contactAssignmentConflict(fixture,{},roomSlots(fixture,{},'r2').find(s=>s.object==='w2'),'binary_sensor.used').length,0);
 const skipped=normalizeRoomExpectations(fixture,{},'r',true),counts=roomAssignmentStatus(fixture,skipped,'r');assert.equal(counts.assigned,1);assert.equal(counts.missing,0);assert.equal(counts.notIntended,counts.total-1);assert.equal(roomAssignmentStatus(fixture,skipped,'r2').notIntended,0);assert.equal(normalizeRoomExpectations(fixture,skipped,'r',false).notIntended.length,0);assert.equal(fixture.rooms[0].sensor,'sensor.assigned');
});


test('manufacturer independent capabilities, shared climate attributes, diagnostic exclusion, real unit compatibility',()=>{
 const fixture=structuredClone(m);fixture.rooms[0].sensor='';fixture.rooms[0].thermostat='climate.test';
 const climate={id:'climate.test',availability:'available',climateCurrent:true,climateTarget:true,areaId:'a'},temp=roomSlots(fixture,{},'r').find(s=>s.field==='sensor'),target=roomSlots(fixture,{},'r').find(s=>s.field==='targetSensor');
 assert.ok(compatible(temp,climate,{recommend:true}));assert.ok(compatible(target,climate,{recommend:true}));assert.ok(!compatible(target,{...climate,climateTarget:false}));assert.ok(!compatible(target,{id:'sensor.temp',unit:'W'}));assert.ok(!compatible({kind:'temperature',scope:'radiator'},climate));
 assert.deepEqual(recommendations(fixture,{},'r','a',[climate]).map(e=>e.id),['climate.test']);
 assert.ok(compatible({kind:'flow'},{id:'sensor.temp',unit:'m3/h'}));assert.ok(compatible({kind:'power'},{id:'sensor.temp',unit:'kW'}));assert.ok(!compatible({kind:'energy'},{id:'sensor.temp',unit:'kWh',stateClass:'measurement'}));assert.ok(!compatible({kind:'run'},{id:'binary_sensor.battery',deviceClass:'battery'}));assert.ok(!compatible({kind:'co2'},{id:'sensor.temp',unit:'ppm',deviceClass:'carbon_monoxide'}));assert.ok(compatible({kind:'co2'},{id:'sensor.temp',unit:'ppm'}));assert.ok(!compatible({kind:'co2'},{id:'sensor.temp',unit:'ppm'},{recommend:true}));
});


test('new optional default, explicit required role and assigned offline independent, migration preserves assignments',async()=>{const {sensorVorgabenOptional,effektiveNichtVorgesehen}=await import('../studio/room-bindings.mjs');const legacy={radiators:{rad:{temperature:'sensor.temp'}},notIntended:['component|w|contactSensor']},optional=sensorVorgabenOptional(legacy);assert.equal(optional.expectationMode,'optional');assert.deepEqual(optional.radiators,legacy.radiators);assert.equal(optional.notIntended,undefined);assert.equal(roomAssignmentStatus(m,optional,'r').missing,0);assert.ok(effektiveNichtVorgesehen(m,optional).includes('component|w|contactSensor'));assert.ok(!effektiveNichtVorgesehen(m,optional).includes('radiator|rad|temperature'));const required=normalizeSlotExpectation(m,optional,'r','component|w|contactSensor',false);assert.equal(roomAssignmentStatus(m,required,'r').missing,1);assert.deepEqual(required.expectedSensors,['component|w|contactSensor']);assert.equal(roomAssignmentStatus(m,normalizeRoomExpectations(m,required,'r',true),'r').missing,0);const all=normalizeRoomExpectations(m,optional,'r',false);assert.equal(roomAssignmentStatus(m,all,'r').notIntended,0);assert.ok(recommendations(m,optional,'r','a',data.entities).some(e=>e.id==='binary_sensor.window'));});

import {klassifiziereMeldung,geraeteDiagnosen,meldungsStile} from '../studio/statusmeldungen.mjs';
test('four exact warning states, no false startup alert and explicit device relationship',()=>{
 const m=(wert)=>klassifiziereMeldung({live:true,profilBereit:true,...wert});assert.equal(m({gebunden:false,erwartet:false}),null);assert.equal(m({gebunden:false,profilBereit:false}),null);
 assert.equal(m({gebunden:false}).art,'unbound');assert.equal(m({gebunden:false}).blinken,false);assert.equal(m({gebunden:false}).farbe,'#ff5368');
 const registry=[{entity_id:'sensor.temp',device_id:'deviceA'},{entity_id:'binary_sensor.demo_window',device_id:'deviceA'},{entity_id:'binary_sensor.demo_contact',device_id:'deviceB'}],states={'binary_sensor.demo_window':{state:'on',attributes:{device_class:'battery'}},'binary_sensor.demo_contact':{state:'off',attributes:{device_class:'connectivity'}}};const diagnosen=geraeteDiagnosen(registry,states);assert.equal(diagnosen['sensor.temp'][0].text,'Batterie schwach');assert.equal(diagnosen['binary_sensor.demo_contact'][0].art,'offline');assert.equal(geraeteDiagnosen([] ,states)['sensor.temp'],undefined);
 const warning=m({gebunden:true,lesung:{status:'valid'},diagnosen:diagnosen['sensor.temp'],importPruefung:'Aufmaß prüfen'});assert.equal(warning.art,'warning');assert.equal(warning.farbe,'#ffd16a');assert.equal(warning.blinken,true);assert.equal(warning.gruende.length,2);
 const offline=m({gebunden:true,lesung:{status:'invalid'},diagnosen:diagnosen['sensor.temp'],importPruefung:'Aufmaß prüfen'});assert.equal(offline.art,'offline');assert.equal(offline.farbe,'#ff5368');assert.equal(offline.blinken,true);assert.equal(offline.gruende.length,3);
 assert.equal(m({gebunden:true,lesung:{status:'valid'},importPruefung:'Importprüfung'}).art,'import');assert.equal(meldungsStile.import.blinken,false);assert.equal(m({gebunden:true,live:false,diagnosen:diagnosen['sensor.temp']}),null);
});

test('free room/object roles are visible in device inventory, metadata labels and explicit revision-safe edits',()=>{
 const pressure={id:'sensor.pressure',name:'Neutraler Messwert',deviceClass:'pressure',unit:'bar',areaId:'a',suggestible:true};
 assert.deepEqual(freieMessrollenVorschlag(pressure),{label:'Druck',unit:'bar',attribute:''});
 assert.equal(freieMessrollenVorschlag({id:'sensor.text',deviceClass:'enum',numericState:false}),null);
 assert.ok(freieMessrollenVorschlag({id:'sensor.count',numericState:true,name:'Anzahl'}));assert.equal(freieMessrollenVorschlag({id:'binary_sensor.leak',deviceClass:'moisture'}),null);
 const profile={customMeasurements:[],roomSources:{r:{areaId:'a',labelIds:[]}}},role={id:'fixture-role',scope:'component',object:'rad',label:'Anlagendruck',entity:pressure.id,attribute:'',unit:'bar'};
 const initial=roomDeviceOverview(m,profile,'r',profile.roomSources.r,[pressure]);assert.equal(initial[0].entities[0].assignment,'available');assert.equal(initial[0].entities[0].freierVorschlag.label,'Druck');
 const next=freieMessrolleAendern(m,profile,'r',role);assert.equal(profile.customMeasurements.length,0);assert.equal(freieMessrollenImRaum(m,next,'r')[0].object,'rad');
 const inventory=roomDeviceOverview(m,next,'r',{areaId:'',labelIds:[]},[pressure]);assert.equal(inventory[0].entities[0].assignment,'assigned');assert.equal(inventory[0].entities[0].freieZuordnungen[0].label,'Anlagendruck');assert.equal(inventory[0].entities[0].assigned.length,0);
 const updated=freieMessrolleAendern(m,next,'r',{...role,label:'Druck am Heizkörper'},role);assert.equal(updated.customMeasurements[0].label,'Druck am Heizkörper');
 assert.throws(()=>freieMessrolleAendern(m,updated,'r',null,role),/inzwischen geändert/);
 assert.throws(()=>freieMessrolleAendern(m,next,'r',{...role,object:'foreign'},role),/ausgewählten Raum/);
 const removed=freieMessrolleAendern(m,updated,'r',null,updated.customMeasurements[0]);assert.equal(removed.customMeasurements.length,0);assert.deepEqual(removed.roomSources,profile.roomSources);
});

test('invalid units are not an offline device indication',()=>{const lesen={gebunden:true,live:true,lesung:{status:'invalid',pruefgrund:'daten',reason:'Einheit prüfen'}};const meldung=klassifiziereMeldung(lesen);assert.equal(meldung.art,'warning');assert.equal(meldung.farbe,'#ffd16a');assert.match(meldung.titel,/Einheit prüfen/);assert.equal(klassifiziereMeldung({...lesen,lesung:{status:'invalid',pruefgrund:'verbindung'}}).art,'offline');assert.equal(klassifiziereMeldung({...lesen,diagnosen:[{art:'offline',text:'Verbindung unterbrochen'}]}).art,'offline');});

import {verfuegbareMessansichten,effektiveNichtVorgesehen} from '../studio/room-bindings.mjs';
test('available live views depend on configured roles, scopes and not on offline values or stale history',()=>{
 const modell={rooms:[{id:'a',sensor:'sensor.a'},{id:'b'}],components:[{id:'win',room:'b',type:'window'},{id:'rad',room:'a',type:'radiator',qn:1000,n:1.3}]};
 const leer=verfuegbareMessansichten(modell,{});assert(leer.has('temperature'));assert(leer.has('heat'));assert(!leer.has('co2'));assert(!leer.has('openings'));assert(!leer.has('heatingEnergy'));
 const profil={co2:{b:'sensor.co2'},radiators:{rad:{supply:'sensor.temp'}},expectedSensors:['component|win|contactSensor'],expectationMode:'optional'};
 assert(verfuegbareMessansichten(modell,profil,'b').has('co2'));assert(!verfuegbareMessansichten(modell,profil,'a').has('co2'));assert(verfuegbareMessansichten(modell,profil,'b').has('sensors'));assert(!verfuegbareMessansichten(modell,profil,'b').has('openings'));assert(!verfuegbareMessansichten(modell,profil).has('heatingEnergy'));
 profil.radiators.rad.return='sensor.other';assert(verfuegbareMessansichten(modell,profil,'a').has('heatingEnergy'));modell.components[0].contactSensor='binary_sensor.window';assert(verfuegbareMessansichten(modell,profil,'b').has('openings'));delete profil.co2.b;assert(!verfuegbareMessansichten(modell,profil).has('co2'));
});
import {raumObjektUebersicht,raumZuordnungsAufnahme,slotKey,messansichtUebersicht} from '../studio/model/shared/objekt-sensorrollen.mjs';
test('room and each object share one inventory with exact roles and status counts',()=>{
 let gelesen=0,wert='sensor.assigned';const raum={id:'r',name:'Raum',get sensor(){gelesen++;return wert;}};
 const model={rooms:[raum],components:[{id:'rad',room:'r',type:'radiator'},{id:'w',room:'r',type:'window',contactSensor:'binary_sensor.window'},{id:'plate',room:'r',type:'plate'}]},profil={expectationMode:'optional',expectedSensors:['radiator|rad|supply'],markers:[{id:'meter',room:'r',kind:'consumer',label:'Strom'}]};
 const erwartet=roomAssignmentStatus(model,profil,'r'),einzeln=Object.fromEntries(['r','rad','w','plate','meter'].map(id=>[id,roomAssignmentStatus(model,profil,'r',id)]));assert.equal(gelesen,6);gelesen=0;
 const aufnahme=raumObjektUebersicht(model,profil,'r',typ=>typ);assert.equal(gelesen,1);assert.deepEqual(aufnahme.summary,erwartet);assert.deepEqual(aufnahme.objects.map(([id])=>id),['r','rad','w','plate','meter']);for(const [id] of aufnahme.objects){assert.deepEqual(aufnahme.countsNachObjekt.get(id),einzeln[id]);assert.equal(aufnahme.rollenNachObjekt.get(id).every(rolle=>rolle.object===id),true);}
 wert='';const neu=raumObjektUebersicht(model,profil,'r',typ=>typ);assert.equal(neu.summary.assigned,erwartet.assigned-1);assert.equal(aufnahme.summary.assigned,erwartet.assigned);
});

test('all-room sensor role snapshot indexes component and marker ownership once',()=>{
 let bauteilReads=0,markerReads=0;const rooms=Array.from({length:12},(_,i)=>({id:'r'+i,name:'Neutral '+i,sensor:'sensor.a'+'_'+i}));
 const components=rooms.flatMap(r=>Array.from({length:5},(_,i)=>({id:r.id+'-c'+i,type:'window',get room(){bauteilReads++;return r.id;},contactSensor:'binary_sensor.demo_window'+'_'+r.id+'_'+i})));
 const markers=rooms.flatMap(r=>Array.from({length:2},(_,i)=>({id:r.id+'-m'+i,kind:'sensor',get room(){markerReads++;return r.id;},entity:'sensor.a'+'_'+r.id+'_'+i})));
 const model={rooms,components},profil={markers,expectationMode:'optional'};
 const einzeln=new Map(rooms.flatMap(r=>roomSlots(model,profil,r.id)).map(slot=>[slotKey(slot),slot]));assert.equal(bauteilReads,720);assert.equal(markerReads,288);bauteilReads=markerReads=0;
 const aufnahme=raumZuordnungsAufnahme(model,profil);assert.deepEqual(aufnahme,einzeln);assert.equal(bauteilReads,60);assert.equal(markerReads,24);
 components[0].contactSensor='';const neu=raumZuordnungsAufnahme(model,profil);assert.equal(neu.get('component|r0-c0|contactSensor').current,'');assert.notEqual(aufnahme.get('component|r0-c0|contactSensor').current,'');
 console.log('Canonical role ownership reads: components 720 -> 60, markers 288 -> 24; all roles equal.');
});

test('dashboard and scene configuration capabilities share one role projection per render',()=>{
 let reads=0;const rooms=Array.from({length:8},(_,i)=>({id:'r'+i,name:'Neutral '+i,get sensor(){reads++;return i%2?'sensor.a'+'_'+i:''},humiditySensor:i===0?'sensor.humidity':''}));
 const model={rooms,components:[{id:'win',room:'r1',type:'window',contactSensor:'binary_sensor.demo_window'},{id:'rad',room:'r3',type:'radiator',qn:1000,n:1.3}],outsideSensor:'weather.neutral'};
 const profil={expectationMode:'optional',co2:{r2:'sensor.co2'},weather:'weather.neutral',radiators:{rad:{supply:'sensor.temp',return:'sensor.other'}},markers:[{id:'m',room:'r4',kind:'light',entity:'light.light'}],consumers:[{id:'consumer',room:'r5',power:'sensor.house'}],expectedSensors:['room|r6|humiditySensor']};
 const mehrfach=[verfuegbareMessansichten(model,profil),...rooms.map(r=>verfuegbareMessansichten(model,profil,r.id))];const vorher=reads;reads=0;const projection=messansichtUebersicht(model,profil);assert.equal(vorher,9*reads);assert.deepEqual([projection.fuerRaum(),...rooms.map(r=>projection.fuerRaum(r.id))],mehrfach);assert.equal(reads,17);
 assert.deepEqual(projection.nichtVorgesehen,effektiveNichtVorgesehen(model,profil));assert.ok(projection.fuerRaum('r3').has('heatingEnergy'));assert.ok(projection.fuerRaum('r6').has('sensors'));assert.ok(!projection.fuerRaum('r6').has('humidity'));assert.ok(projection.fuerRaum().has('outside'));assert.ok(!projection.fuerRaum('r3').has('outside'));
 delete profil.co2.r2;assert.ok(!messansichtUebersicht(model,profil).fuerRaum('r2').has('co2'));assert.ok(projection.fuerRaum('r2').has('co2'));
 console.log('Capability room temperature reads:',vorher,'-> 17 for global and 8 room views, same configured capabilities.');
});

test('#35 one sensor expectation index per complete role projection',()=>{
 const rooms=Array.from({length:50},(_,i)=>({id:'r'+i,name:'Neutral '+i})),components=rooms.flatMap(r=>Array.from({length:10},(_,i)=>({id:r.id+'-rad'+i,room:r.id,type:'radiator'}))),modell={rooms,components};
 const grundrollen=[...raumZuordnungsAufnahme(modell,{}).values()];
 assert.equal(grundrollen.length,3250);
 const schluessel=grundrollen.slice(0,1600).map(slotKey),vorgabe=new Set(schluessel);
 for(const optional of [false,true]){
  let includes=0,zugriffe=0,indexaufbauten=0;
  const liste=new Proxy(schluessel,{get(ziel,feld,receiver){if(feld==='includes'){includes++;}if(feld===Symbol.iterator){indexaufbauten++;}if(typeof feld==='string'&&/^\d+$/.test(feld))zugriffe++;return Reflect.get(ziel,feld,receiver);}});
  const profil=optional?{expectationMode:'optional',expectedSensors:liste}:{notIntended:liste};
  const erwartet=grundrollen.map(slot=>({...slot,notIntended:optional?!vorgabe.has(slotKey(slot)):vorgabe.has(slotKey(slot))}));
  const rollen=[...raumZuordnungsAufnahme(modell,profil).values()];
  assert.deepEqual(rollen,erwartet);
  console.log('#35',optional?'optional':'legacy','uses:',{includes,zugriffe,indexaufbauten,slots:rollen.length});
  assert.deepEqual({includes,zugriffe,indexaufbauten},{includes:0,zugriffe:1600,indexaufbauten:1});
  includes=zugriffe=indexaufbauten=0;
  const uebersicht=messansichtUebersicht(modell,profil);
  assert.deepEqual(uebersicht.nichtVorgesehen,erwartet.filter(r=>r.notIntended).map(slotKey).sort());
  assert.deepEqual({includes,zugriffe,indexaufbauten},{includes:0,zugriffe:1600,indexaufbauten:1});
  // A new projection after an edit cannot reuse a stale membership set.
  const key=slotKey(grundrollen[0]);schluessel.shift();assert.notEqual(raumZuordnungsAufnahme(modell,profil).get(key).notIntended,rollen[0].notIntended);schluessel.unshift(key);
  // A bound, even offline, sensor takes precedence over an optional/excluded slot.
  rooms[0].sensor='sensor.assigned';assert.equal(raumZuordnungsAufnahme(modell,profil).get(key).notIntended,false);delete rooms[0].sensor;
 }
});
