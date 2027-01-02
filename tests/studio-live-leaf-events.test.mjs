import test from 'node:test';
import assert from 'node:assert/strict';
import {collectHASnapshot} from '../studio/ha-source.mjs';
import {observedEvents} from '../studio/insights.mjs';
import {raumEreignisse} from '../studio/view/shared/raum-info.mjs';
const a='binary_sensor.demo_window',b='binary_sensor.demo_contact',room='room';
const model={rooms:[{id:room,name:'Neutral'}],components:[{id:'neutral-window',room,name:'Neutrales Fenster',type:'window',panes:[
 {leaf:{id:'a',operation:'turnLeft',direction:'inward',contactSensor:a}},
 {leaf:{id:'b',operation:'turnRight',direction:'inward',contactSensor:b}}
]}]};
const profile={contactPolarities:{'component|neutral-window|leaf:a':{entitaet:a,invertiert:true}}};
const start=Date.UTC(2026,1,1,12);
function snap(index,aa,bb,extra={}){
 return {...collectHASnapshot({user:{is_admin:true},states:{[a]:{state:aa},[b]:{state:bb}}},model,{...profile,...extra}),at:start+index*1000};
}
test('direct independent leaf live transitions are uniquely observed, including failure and recovery',()=>{
 for(const devices of [[],[{entity:a,room,kind:'contact',label:'Neutraler Zusatzkontakt'}],[{entity:a,room,kind:'binary_sensor'},{entity:b,room,kind:'window'}]]){
   const s=(i,aa,bb)=>snap(i,aa,bb,{devices}),initial=s(0,'on','off'),open=s(1,'off','on'),closed=s(2,'on','off'),failed=s(3,'unavailable','off'),recovered=s(4,'off','off');
   const e=observedEvents(initial,open,model);assert.equal(e.length,2);
   assert.deepEqual(e.map(x=>[x.kontakt.leafId,x.kontakt.open,x.severity]),[['a',true,'warning'],['b',true,'warning']]);
   assert.ok(e.every(x=>x.kontakt.componentId==='neutral-window'&&x.room===room&&x.at===open.at));
   assert.equal(new Set(e.map(x=>x.id)).size,2);assert.deepEqual(raumEreignisse({raum:room,ereignisse:e,zeit:open.at}).map(x=>x.art),['Öffnung','Öffnung']);
   assert.deepEqual(observedEvents(open,closed,model).map(x=>[x.kontakt.leafId,x.kontakt.open,x.severity]),[['a',false,'info'],['b',false,'info']]);
   assert.deepEqual(observedEvents(closed,failed,model).map(x=>[x.kontakt.leafId,x.kontakt.status,x.kontakt.open,x.severity]),[['a','invalid',null,'error']]);
   assert.deepEqual(observedEvents(failed,recovered,model).map(x=>[x.kontakt.leafId,x.kontakt.status,x.kontakt.open,x.severity]),[['a','valid',true,'success']]);
   assert.deepEqual(observedEvents(recovered,s(5,'off','off'),model),[]);assert.deepEqual(observedEvents(null,open,model),[]);
   assert.deepEqual(observedEvents(initial,{...open,at:start+16*60000},model),[]);
   assert.equal(observedEvents(initial,open,model,{max:1}).length,1);
 }
});
test('unknown or unassigned leaf never creates a speculative state event; unrelated device changes survive',()=>{
 const initial=snap(0,'on','off'),next=snap(1,'off','off');
 delete initial.live.components['neutral-window'].leaves.a;
 assert.deepEqual(observedEvents(initial,next,model),[]);
 const other={id:'light.light',room,kind:'light',label:'Neutraler Lichtwechsel'};
 initial.devices=[{...other,state:'off'}];next.devices=[{...other,state:'on'}];
 const event=observedEvents(initial,next,model);assert.equal(event.length,1);assert.match(event[0].label,/Lichtwechsel/);
});
