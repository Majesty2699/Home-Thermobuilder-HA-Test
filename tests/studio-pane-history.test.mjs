import test from 'node:test';
import assert from 'node:assert/strict';
import {collectHASnapshot,requestHAHistory} from '../custom_components/thermobuilder/www/studio/ha-source.mjs';
import {normalizeHistory} from '../custom_components/thermobuilder/www/studio/timeline.mjs';
const a='binary_sensor.demo_window',b='binary_sensor.demo_contact';
const leaf=(id,contactSensor)=>({leaf:{id,operation:'turnLeft',direction:'inward',contactSensor}});
const m={rooms:[],components:[{id:'example-window',type:'window',panes:[leaf('a',a),leaf('b',b),{kind:'panel'}]}]};
const hass={user:{is_admin:true},states:{[a]:{state:'on'},[b]:{state:'off'},'binary_sensor.demo':{state:'on'}}};
test('real Studio read path maps leaves separately and keeps existing group state untouched',()=>{const r=collectHASnapshot(hass,m).live.components['example-window'];assert.equal(r.status,'unbound');assert.deepEqual(r.leaves,{a:{status:'valid',open:true},b:{status:'valid',open:false}});const missing=collectHASnapshot({...hass,states:{[a]:{state:'unavailable'}}},m).live.components['example-window'];assert.deepEqual(missing.leaves,{a:{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'},b:{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'}});});
test('real HA history request is bounded, no fallback to current state; normalization retains leaf data',async()=>{const now=Date.now(),start=now-120000;let ids;const history=await requestHAHistory({...hass,callWS:async q=>{assert.equal(q.type,'history/history_during_period');ids=q.entity_ids;return {[a]:[{s:'off',lu:start},{s:'on',lu:start+60000}]};}},m,{}, {start,end:now,now});assert.deepEqual(ids.sort(),[a,b].sort());const out=normalizeHistory(history,{now});assert.deepEqual(out.frames.map(f=>f.live.components['example-window'].leaves),[{a:{status:'valid',open:false},b:{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'}},{a:{status:'valid',open:true},b:{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'}},{a:{status:'valid',open:true},b:{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'}}]);});
test('reject contradictory historical leaf state',()=>{const now=Date.now();assert.throws(()=>normalizeHistory({version:1,source:'history',frames:[{at:now,live:{components:{example:{leaves:{a:{status:'invalid',open:true}}}}}}]},{now}),/Invalid leaf reading/);});

test('explicit contact polarity follows the exact entity/leaf live and at recorder events',async()=>{
 const roomModel={...m,rooms:[{id:'room',name:'Neutral'}],components:[{...m.components[0],room:'room'}]},profile={contactPolarities:{'component|example-window|leaf:a':{entitaet:a,invertiert:true}}};
 const live=collectHASnapshot(hass,roomModel,profile).live.components['example-window'];assert.deepEqual(live.leaves,{a:{status:'valid',open:false},b:{status:'valid',open:false}});
 const missing=collectHASnapshot({...hass,states:{[a]:{state:'unavailable'}}},roomModel,profile).live.components['example-window'];assert.deepEqual(missing.leaves.a,{status:'invalid',open:null,pruefgrund:'verbindung',reason:'HA-Zustand nicht verfügbar'});
 const now=Date.now(),start=now-120000;const history=await requestHAHistory({...hass,callWS:async()=>({[a]:[{s:'off',lu:start},{s:'on',lu:start+30000},{s:'unavailable',lu:start+45000},{s:'off',lu:start+90000}]})},roomModel,profile,{start,end:now,now});const events=history.frames.flatMap(frame=>frame.events).filter(event=>event.kontakt?.leafId==='a');assert.deepEqual(events.map(event=>event.kontakt.open),[false,null,true]);assert.match(events[0].label,/Geschlossen/);assert.match(events[2].label,/Offen/);
 const changed=structuredClone(roomModel);changed.components[0].panes[0].leaf.contactSensor='binary_sensor.demo';assert.equal(collectHASnapshot({...hass,states:{'binary_sensor.demo':{state:'on'}}},changed,profile).live.components['example-window'].leaves.a.open,true);
});

test('actual Recorder contact event appears at its own timestamp, before its enclosing frame',async()=>{
 const {recentEvents}=await import('../studio/insights.mjs'),{sampleAt}=await import('../studio/timeline.mjs');
 const now=Date.now(),start=now-60000;
 const roomModel={...m,rooms:[{id:'room',name:'Neutral'}],components:[{...m.components[0],room:'room'}]};
 const history=normalizeHistory(await requestHAHistory({...hass,callWS:async()=>({[a]:[{s:'off',lu:start},{s:'on',lu:start+15000}],[b]:[{s:'off',lu:start}]})},roomModel,{}, {start,end:now,now}),{now});
 const events=history.frames[1].events.filter(e=>e.kontakt?.leafId==='a');
 assert.equal(history.frames.length,2);assert.equal(events.length,1);assert.equal(events[0].at,start+15000);
 assert.equal(sampleAt(history,start+14000).live.components['example-window'].leaves.a.open,false);
 assert.equal(sampleAt(history,start+20000).live.components['example-window'].leaves.a.open,true);
 for(const offset of [14999,15000,20000,60000]){
   assert.deepEqual(recentEvents(history,start+offset).filter(e=>e.kontakt?.leafId==='a'),offset<15000?[]:events);
 }
 assert.deepEqual(recentEvents(history,start+20000,events),events,'same event identity appears only once');
 assert.deepEqual(recentEvents(history,start+20000,[],0),[],'display limit preserved');
 const gap={frames:[history.frames[0],{...history.frames[1],at:start+1800000}]};
 assert.equal(sampleAt(gap,start+20000).live.components['example-window'].leaves.a.open,false,'no reconstructed contact over a missing sample interval');
 assert.deepEqual(recentEvents(gap,start+14000),[],'future event not shown even in a gap');
});
