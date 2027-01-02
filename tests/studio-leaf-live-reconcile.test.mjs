import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {reconcileLivePaneContacts} from '../custom_components/thermobuilder/www/studio/pane-leaf.mjs';
import {collectHASnapshot} from '../custom_components/thermobuilder/www/studio/ha-source.mjs';
import {allDevices} from '../custom_components/thermobuilder/www/studio/dashboards.mjs';
import {contactAlerts} from '../custom_components/thermobuilder/www/studio/scene.mjs';
import {normalizeHistory} from '../custom_components/thermobuilder/www/studio/timeline.mjs';
const Core=Function(fs.readFileSync(new URL('../custom_components/thermobuilder/www/studio/core.js',import.meta.url),'utf8')+'\nreturn Core')();
const fixture=()=>{const m=Core.initial(),c=m.components[0];Object.assign(c,{width:2.4,height:1.6,offset:.3,sill:.5});Core.setWindowPanes(c,[{left:.05,bottom:.05,width:.65,height:1.5},{left:.75,bottom:.05,width:.65,height:1.5},{left:1.45,bottom:.05,width:.45,height:1.5},{left:1.95,bottom:.05,width:.4,height:1.5,kind:'panel',up:1,panelPsi:.04}]);for(const [i,id,op] of [[0,'a','turnLeft'],[1,'b','turnRight']])Core.setPaneLeaf(c,i,{id,operation:op,direction:'inward',contactSensor:id==='a'?'binary_sensor.demo_window':'binary_sensor.demo_contact',role:'door'});Core.upgradeProjectVersion(m);return {m,c};};
const snapshot=(m,c,a='on',b='off')=>collectHASnapshot({user:{is_admin:true},states:{'binary_sensor.demo_window':{state:a},'binary_sensor.demo_contact':{state:b}}},m,{devices:[{entity:'binary_sensor.demo_window',room:c.room,kind:'contact'},{entity:'binary_sensor.demo_contact',room:c.room,kind:'contact'}]});
const leaves=(s,c)=>s.live.components[c.id].leaves;
const surface=(m,c,live)=>{const a=[];Core.isoSVG(m,Core.calc(m),{}, {live,cut:false,dashboard:true,onSurface:s=>{if(s.attrs.includes('data-comp="'+c.id+'"'))a.push(s)}});return a;};
const opening=(c,s,m)=>allDevices({model:m,snapshot:s}).find(x=>x.id===c.id);
test('current actual HA bridge produces valid readings and renderer/dashboard agree',()=>{const {m,c}=fixture(),s=snapshot(m,c);assert.deepEqual(leaves(s,c),{a:{status:'valid',open:true},b:{status:'valid',open:false}});assert.equal(reconcileLivePaneContacts(s,m),s);assert.equal(opening(c,s,m).state,'1 / 2 Flügel offen');assert(surface(m,c,s.live).some(x=>x.attrs.includes('data-facade-leaf="a"')&&x.attrs.includes('data-contact-leaf="open"')))});
test('missing leaf payload with current exact-contact devices reconciles, only the correct pane moves',()=>{const {m,c}=fixture(),s=snapshot(m,c);delete s.live.components[c.id].leaves;const base=JSON.stringify(s),r=reconcileLivePaneContacts(s,m);assert.equal(JSON.stringify(s),base);assert.deepEqual(leaves(r,c),{a:{status:'valid',open:true},b:{status:'valid',open:false}});assert.equal(opening(c,r,m).state,'1 / 2 Flügel offen');const closed=reconcileLivePaneContacts(snapshot(m,c,'off','off'),m);const a=surface(m,c,r.live),b=surface(m,c,closed.live);const leaf=o=>o.attrs.includes('data-facade-leaf="a"');assert.notDeepEqual(a.find(leaf).points,b.find(leaf).points);assert.deepEqual(a.filter(x=>!leaf(x)).map(x=>x.points),b.filter(x=>!leaf(x)).map(x=>x.points));assert.equal(contactAlerts(m,r,Core,true).length,contactAlerts(m,closed,Core,true).length);});
test('explicit invalid, unbound, conflict or wrong room never turned into open',()=>{const {m,c}=fixture();for(const q of [{status:'invalid',open:null},{status:'unbound',open:null},{status:'valid',open:false}]){const s=snapshot(m,c);s.live.components[c.id].leaves.a=q;const r=reconcileLivePaneContacts(s,m);assert.deepEqual(leaves(r,c).a,{status:'invalid',open:null});assert.equal(opening(c,r,m).tone,'bad');}const s=snapshot(m,c);delete s.live.components[c.id].leaves; s.devices=s.devices.map(d=>({...d,room:'another_room'}));const r=reconcileLivePaneContacts(s,m);assert.equal(leaves(r,c).a.status,'invalid');assert.equal(opening(c,r,m).state,'Nicht verfügbar');assert(contactAlerts(m,r,Core,true).some(a=>a.id.includes(c.id+'-a')));});
test('no device match means unknown/invalid not closed; imported history never reconciled by main path',()=>{const {m,c}=fixture();const s=snapshot(m,c);delete s.live.components[c.id].leaves;s.devices=[];const r=reconcileLivePaneContacts(s,m);assert.equal(leaves(r,c).a.open,null);assert.equal(opening(c,r,m).state,'Nicht verfügbar');const normalized=normalizeHistory({version:1,source:'history',frames:[s]});assert.equal(normalized.frames[0].live.components[c.id].leaves,undefined);});

test('missing historical device samples are not shown as currently unavailable',()=>{const {m,c}=fixture(),s=snapshot(m,c);delete s.live.components[c.id].leaves;const d=allDevices({model:m,snapshot:s,mode:'replay'}).find(x=>x.id===c.id);assert.equal(d.state,'Kein Messwert');assert.equal(d.tone,'muted');});

test('current malformed leaf telemetry is a warning, not availability failure; no inferred opening',()=>{const {m,c}=fixture(),s=snapshot(m,c,'nonsense','off'),q=reconcileLivePaneContacts(s,m);assert.equal(leaves(q,c).a.pruefgrund,'daten');assert.equal(leaves(q,c).a.open,null);assert(contactAlerts(m,q,Core,true).some(a=>a.id.includes(c.id+'-a')&&a.deviceAlert==='warning'));const history=normalizeHistory({version:1,source:'history',frames:[q]});assert.equal(history.frames[0].live.components[c.id].leaves.a.pruefgrund,'daten');});

test('inverted leaf contact and additional same-room device must agree in the leaf polarity',()=>{
 const {m,c}=fixture(),entity='binary_sensor.demo_window',key='component|'+c.id+'|leaf:a';
 const devices=[{entity,room:c.room,kind:'contact'}];
 for(const invertiert of [false,true])for(const state of ['on','off']){
   const profile={devices,contactPolarities:invertiert?{[key]:{entitaet:entity,invertiert:true}}:{}};
   const hass={user:{is_admin:true},states:{[entity]:{state},'binary_sensor.demo_contact':{state:'off'}}};
   const raw=collectHASnapshot(hass,m,profile),expected={status:'valid',open:(state==='on')!==invertiert};
   assert.deepEqual(leaves(raw,c).a,expected);
   assert.equal(reconcileLivePaneContacts(raw,m,profile),raw,'canonical reading must survive additional device assignment');
   assert.deepEqual(leaves(reconcileLivePaneContacts(collectHASnapshot(hass,m,{...profile,devices:[]}),m,{...profile,devices:[]}),c).a,expected);
   const missing=structuredClone(raw);delete missing.live.components[c.id].leaves;
   assert.deepEqual(leaves(reconcileLivePaneContacts(missing,m,profile),c).a,expected,'legacy compatibility respects assigned polarity');
   const conflict=structuredClone(raw);conflict.devices[0].state=state==='on'?'off':'on';
   assert.deepEqual(leaves(reconcileLivePaneContacts(conflict,m,profile),c).a,{status:'invalid',open:null},'real same-source conflict remains invalid');
 }
});

test('inverted positioned marker and leaf have independent polarity; raw direct row has precedence',()=>{
 const {m,c}=fixture(),entity='binary_sensor.demo_window',marker={id:'marker-contact',entity,room:c.room,kind:'window',label:'Neutral',positionCm:[100,100,100]};
 for(const leafInvertiert of [false,true])for(const markerInvertiert of [false,true])for(const direct of [false,true]){
   const profil={markers:[marker],devices:direct?[{entity,room:c.room,kind:'window'}]:[],contactPolarities:{...(leafInvertiert?{['component|'+c.id+'|leaf:a']:{entitaet:entity,invertiert:true}}:{}),...(markerInvertiert?{['marker|'+marker.id+'|entity']:{entitaet:entity,invertiert:true}}:{})}};
   const raw=collectHASnapshot({user:{is_admin:true},states:{[entity]:{state:'on'},'binary_sensor.demo_contact':{state:'off'}}},m,profil);
   assert.equal(raw.devices[0].state,markerInvertiert&&!direct?'off':'on');
   assert.equal(leaves(raw,c).a.open,!leafInvertiert);
   assert.equal(reconcileLivePaneContacts(raw,m,profil),raw);
 }
});
