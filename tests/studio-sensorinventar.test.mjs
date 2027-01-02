import {test} from 'node:test';
import assert from 'node:assert/strict';
import {usedEntityIds,recommendations} from '../studio/room-bindings.mjs';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
test('explicit inventory includes global, room, facade, ventilation, radiator, device, energy and custom roles only',async()=>{
 const model={name:'sensor.neutral_temperature',outsideSensor:'sensor.out',rooms:[{id:'one',name:'sensor.neutral_temperature',sensor:'sensor.room',thermostat:'climate.rad',targetSensor:'sensor.demo_t',humiditySensor:'sensor.hum'}],
   thermalZones:[{id:'zone',mode:'sensor',sensor:'sensor.attic'},{id:'fixed',mode:'fixed',sensor:'sensor.invalid'}],
   components:[{id:'door',room:'one',type:'door',name:'sensor.neutral_temperature',contactSensor:'binary_sensor.win',panes:[{leaf:{id:'a',contactSensor:'binary_sensor.demo_window'}}]},
     {id:'vent',room:'one',type:'ventilation',ventStatus:'fan.demo',ventDirectionSensor:'sensor.demo_direction',ventTempSensor:'sensor.air'},{id:'r',room:'one',type:'radiator',name:'sensor.neutral_temperature'}],
   geometryImportIssues:[{message:'sensor.invalid'}]};
 const profil={co2:{one:'sensor.co2',missing:'sensor.invalid'},energy:{solarW:'sensor.solar',houseW:'sensor.house',ignored:'sensor.invalid'},energyCounters:{solarKWh:'sensor.grid'},weather:'weather.home',sun:'sun.sun',
   devices:[{room:'one',entity:'switch.foo',kind:'switch',label:'sensor.neutral_temperature'}],consumers:[{room:'one',id:'a',power:'sensor.w',counter:'sensor.h'}],
   radiators:{r:{supply:'sensor.vent',return:'sensor.temp'}},markers:[{id:'m',room:'one',entity:'sensor.shaft',kind:'sensor',label:'sensor.neutral_temperature'}],
   customMeasurements:[{scope:'building',object:'',entity:'sensor.private_fixture',label:'sensor.neutral_temperature'},{scope:'room',object:'one',entity:'sensor.demo_t'},{scope:'component',object:'r',entity:'sensor.demo_air'}],
   measurementSources:{'room|one|sensor':{entitaet:'sensor.invalid'}},contactPolarities:{'component|door|contactSensor':{entitaet:'binary_sensor.demo_contact',invertiert:true}}};
 const expected=['sensor.out','sensor.room','climate.rad','sensor.demo_t','sensor.hum','sensor.attic','binary_sensor.win','binary_sensor.demo_window','fan.demo','sensor.demo_direction','sensor.air','sensor.co2','sensor.solar','sensor.house','sensor.grid','weather.home','sun.sun','switch.foo','sensor.w','sensor.h','sensor.vent','sensor.temp','sensor.shaft','sensor.private_fixture','sensor.demo_air'];
 assert.deepEqual([...usedEntityIds(model,profil)].sort(),expected.sort());
 const candidate={id:'sensor.neutral_temperature',areaId:'a',deviceClass:'temperature',unit:'°C'};
 const editable={...model,rooms:[{...model.rooms[0],sensor:''}]};
 assert.ok(recommendations(editable,profil,'one','a',[candidate]).some(e=>e.id===candidate.id));
 assert.ok(!recommendations({...editable,rooms:[{...editable.rooms[0],sensor:candidate.id}]},profil,'one','a',[candidate]).some(e=>e.id===candidate.id));
 const context=vm.createContext({});vm.runInContext(await readFile('custom_components/thermobuilder/www/studio/live-data.js','utf8')+';this.classic=LiveData',context);
 const mapped=context.classic.mapping(model);mapped.metadata='sensor.neutral_temperature';mapped.rooms[0].name='sensor.neutral_temperature';mapped.components[0].name='sensor.neutral_temperature';
 assert.deepEqual([...context.classic.mappedIds(mapped)].sort(),['sensor.out','sensor.room','climate.rad','sensor.demo_t','sensor.hum','sensor.attic','binary_sensor.win','binary_sensor.demo_window','fan.demo','sensor.demo_direction','sensor.air'].sort());
});
