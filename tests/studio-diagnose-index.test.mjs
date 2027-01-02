import {test} from 'node:test';
import assert from 'node:assert/strict';
import {geraeteDiagnosen,erstelleGeraeteDiagnoseLeser} from '../studio/statusmeldungen.mjs';
test('registry and assignment indexes survive state changes without retaining any readings',()=>{
 let registrierungszugriffe=0;
 const row=(id,device_id,disabled_by)=>({get entity_id(){registrierungszugriffe++;return id;},device_id,disabled_by});
 const registry=[row('sensor.room','a'),row('binary_sensor.demo_contact','a'),row('binary_sensor.demo_window','a'),row('binary_sensor.demo','b'),row('sensor.out','b'),row('binary_sensor.win','a','user')];
 for(let i=registry.length;i<4000;i++)registry.push(row('sensor.'+i,'other-'+i));
 const zugeordnet=new Set(['sensor.room']),state=(state,device_class)=>({state,attributes:{device_class}}),zustaende=i=>({
   'binary_sensor.demo_contact':state(i%2?'on':'off','battery'),
   'binary_sensor.demo_window':state(i%3?'on':'off','connectivity'),
   'binary_sensor.demo':state('on','problem'),'binary_sensor.win':state('on','tamper')
 });
 const vorher=[];for(let i=0;i<100;i++)vorher.push(geraeteDiagnosen(registry,zustaende(i),zugeordnet));
 const direkt=registrierungszugriffe;registrierungszugriffe=0;
 const lese=erstelleGeraeteDiagnoseLeser(),nachher=[];for(let i=0;i<100;i++)nachher.push(lese(registry,zustaende(i),zugeordnet));
 const indiziert=registrierungszugriffe;assert.equal(indiziert,4000);assert.equal(direkt,400000);assert.deepEqual(nachher,vorher);
 assert.deepEqual(lese(registry,zustaende(1),zugeordnet),{'sensor.room':[{art:'warning',text:'Batterie schwach',entitaet:'binary_sensor.demo_contact'}]});
 assert.deepEqual(lese(registry,zustaende(1),new Set(['sensor.out'])),{'sensor.out':[{art:'warning',text:'Geräteproblem gemeldet',entitaet:'binary_sensor.demo'}]});
 const neu=[{entity_id:'sensor.room',device_id:'b'},...registry.slice(1)];
 assert.deepEqual(lese(neu,zustaende(1),zugeordnet),{'sensor.room':[{art:'warning',text:'Geräteproblem gemeldet',entitaet:'binary_sensor.demo'}]});
 assert.deepEqual(lese(neu,{},zugeordnet),{});
 // The device class may change in a state update, despite identical registry metadata.
 const drift={'binary_sensor.demo':state('off','connectivity')};assert.equal(lese(neu,drift,zugeordnet)['sensor.room'][0].art,'offline');
 console.log('4000 registry rows x100: '+direkt+' -> '+indiziert+' entity_id reads; exact output match');
});
