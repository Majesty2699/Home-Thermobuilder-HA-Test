import {test} from 'node:test';
import assert from 'node:assert/strict';
import {collectHASnapshot,bereiteHASnapshotVor} from '../studio/ha-source.mjs';
test('100 frames reuse immutable model/profile projection with identical current readings',()=>{
 const modell={rooms:[{id:'one',sensor:'sensor.temp'}],components:[{id:'door',room:'one',type:'door',contactSensor:'binary_sensor.window'}]};
 const quellen={'room|one|sensor':{entitaet:'sensor.temp',attribut:'alternate',einheit:'°C'}};
 const polaritaeten={'component|door|contactSensor':{entitaet:'binary_sensor.window',invertiert:true}};
 let projektionszugriffe=0;
 const profil={get measurementSources(){projektionszugriffe++;return quellen;},contactPolarities:polaritaeten};
 const aktuelleLesungen=i=>({user:{is_admin:true},connected:i!==80,states:{'sensor.temp':{state:'19',attributes:{alternate:i%20+20,unit_of_measurement:'°C'}},'binary_sensor.window':{state:i%2?'on':'off'}}});
 const {at:_,...testZeit}=collectHASnapshot(aktuelleLesungen(0),modell,profil);
 assert.equal(testZeit.live.temps.one,20);
 const ohneZeit=(snapshot)=>{const copy=structuredClone(snapshot);delete copy.at;return copy;};
 const vorher=[];projektionszugriffe=0;
 for(let i=0;i<100;i++)vorher.push(ohneZeit(collectHASnapshot(aktuelleLesungen(i),modell,profil)));
 const alt=projektionszugriffe;assert.equal(alt,100);
 projektionszugriffe=0;const lese=bereiteHASnapshotVor(modell,profil),nachher=[];
 for(let i=0;i<100;i++)nachher.push(ohneZeit(lese(aktuelleLesungen(i))));
 assert.equal(projektionszugriffe,1);
 assert.deepEqual(nachher,vorher);
 assert.throws(()=>lese({user:{is_admin:false}}),/administrator/);
 // Explicit owner replacement recomputes role and polarity instead of retaining old data.
 const neuesModell={...modell,rooms:[{id:'one',sensor:'sensor.outside'}]};
 const neuesProfil={measurementSources:{},contactPolarities:{}};
 const aktualisiert=bereiteHASnapshotVor(neuesModell,neuesProfil)({user:{is_admin:true},states:{'sensor.outside':{state:'17',attributes:{unit_of_measurement:'°C'}},'binary_sensor.window':{state:'on'}}});
 assert.equal(aktualisiert.live.temps.one,17);assert.equal(aktualisiert.live.components.door.open,true);
 console.log('100 live frames: '+alt+' -> '+projektionszugriffe+' static source projections; exact output match');
});
