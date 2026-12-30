import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validateModel} from '../custom_components/thermobuilder/www/studio/model.mjs';
import {LiveData} from '../custom_components/thermobuilder/www/live-data.module.js';
const source=fs.readFileSync(new URL('../custom_components/thermobuilder/www/studio/core.js',import.meta.url),'utf8');
const Core=Function(source+'\nreturn Core')();
const fixture=()=>{const m=Core.initial(),c=m.components[0];Object.assign(c,{width:2.4,height:1.6,offset:.3,sill:.5});Core.setWindowPanes(c,[{left:.05,bottom:.05,width:.65,height:1.5},{left:.75,bottom:.05,width:.65,height:1.5},{left:1.45,bottom:.05,width:.45,height:1.5},{left:1.95,bottom:.05,width:.4,height:1.5,kind:'panel',up:1,panelPsi:.04}]);for(const [i,id,op] of [[0,'a','tiltTurnLeft'],[1,'b','turnRight']])Core.setPaneLeaf(c,i,{id,operation:op,role:i===0?'door':'window',direction:'inward',contactSensor:i===0?'binary_sensor.demo_window':'binary_sensor.demo_contact'});Core.upgradeProjectVersion(m);return {m,c};};
const snap=(a,b)=>({components:{'demo-window':{status:'unbound',leaves:{a:{status:a===null?'invalid':'valid',open:a},b:{status:b===null?'invalid':'valid',open:b}}}}});
function surfaces(m,live,previousLive){const list=[];Core.isoSVG(m,Core.calc(m),{}, {live,previousLive,cut:false,dashboard:true,onSurface:s=>{if(s.attrs.includes('data-comp="demo-window"'))list.push(s);}});return list;}
test('format 9 explicit and existing thermal calculation invariant; project validation rejects format 8',()=>{const {m,c}=fixture();assert.equal(m.version,9);assert.doesNotThrow(()=>validateModel(m,Core,LiveData));assert.throws(()=>validateModel({...m,version:8},Core,LiveData));const plain=JSON.parse(JSON.stringify(m));for(const p of plain.components[0].panes)delete p.leaf;assert.equal(Core.uw(c),Core.uw(plain.components[0]));assert.throws(()=>Core.splitWindowPane(c,0,'x'));assert.throws(()=>Core.disableWindowPanes(c));assert.throws(()=>Core.setWindowPaneMaterial(c,0,'panel',1,.04));});
test('real SVG/WebGL surfaces: glass and four volumetric sash profiles move together; fixed facade unchanged',()=>{
 const {m,c}=fixture(),original=JSON.stringify(m),before=Core.uw(c),closed=surfaces(m,snap(false,false)),open=surfaces(m,snap(true,false),snap(false,false));
 const a=s=>s.attrs.includes('data-facade-leaf="a"'),b=s=>s.attrs.includes('data-facade-leaf="b"');
 const opened=open.filter(a),was=closed.filter(a);
 assert.equal(opened.length,22);assert.equal(was.length,22);
 assert.equal(opened.filter(s=>s.attrs.includes('data-part="glass"')).length,6);
 for(const side of ['top','bottom','left','right'])assert.equal(opened.filter(s=>s.attrs.includes('data-sash-part="'+side+'"')).length,4);
 for(const [i,s] of opened.entries()){assert.equal(s.motion.frames.length,9);assert.match(s.motion.label,/Dreh-\/Kippstellung unbekannt/);assert.match(s.attrs,/data-contact-leaf="open"/);assert.notDeepEqual(s.points,was[i].points);const dist=(a,b)=>Math.hypot(...a.map((v,j)=>v-b[j]));assert.ok(s.motion.frames[0].every((p,j)=>dist(p,was[i].points[j])<1e-8));assert.ok(s.motion.frames.at(-1).every((p,j)=>dist(p,s.points[j])<1e-8));for(const q of s.motion.frames)assert.ok(Math.abs(dist(q[0],q[1])-dist(s.points[0],s.points[1]))<1e-8);}
 assert.deepEqual(open.filter(s=>!a(s)).map(s=>s.points),closed.filter(s=>!a(s)).map(s=>s.points));
 assert.equal(open.filter(b).length,22);assert(open.filter(b).every(s=>s.motion.frames===null));
 assert(open.some(s=>s.attrs.includes('data-part="panel"')));
 const front=opened.find(s=>s.attrs.includes('data-sash-part="top"')&&s.attrs.includes('data-sash-face="front"')),back=opened.find(s=>s.attrs.includes('data-sash-part="top"')&&s.attrs.includes('data-sash-face="back"'));for(let i=0;i<9;i++)assert.ok(Math.abs(Math.hypot(...front.motion.frames[i][0].map((x,j)=>x-back.motion.frames[i][0][j]))-.06)<1e-8,'sash retains physical schematic depth throughout motion');
 const offline=surfaces(m,snap(null,false)).filter(a);assert(offline.every(s=>s.motion.frames===null&&s.attrs.includes('data-leaf-status="invalid"')));assert.deepEqual(offline.map(s=>s.points),was.map(s=>s.points));
 assert.equal(JSON.stringify(m),original);assert.equal(Core.uw(c),before);
});
test('tilting leaf sash stays on same opening plane; reduced motion has no animation',()=>{
 const {m,c}=fixture();Core.setPaneLeaf(c,1,{id:'b',operation:'tilt',role:'window',direction:'outward',contactSensor:'binary_sensor.demo_contact'});
 const prev=snap(false,false),now=snap(false,true),a=[],b=[];for(const [reducedMotion,out] of [[false,a],[true,b]])Core.isoSVG(m,Core.calc(m),{}, {live:now,previousLive:prev,cut:false,dashboard:true,reducedMotion,onSurface:s=>{if(s.attrs.includes('data-facade-leaf="b"'))out.push(s);}});
 assert.equal(a.length,22);assert.equal(b.length,22);assert(a.every(s=>s.motion.frames?.length===9));assert(b.every(s=>s.motion.frames===null));assert.deepEqual(a.map(s=>s.points),b.map(s=>s.points));
 const svg=Core.isoSVG(m,Core.calc(m),{}, {live:now,cut:false,dashboard:true}).body;for(const mark of ['top','bottom','left','right'])assert.match(svg,new RegExp('data-sash-part="'+mark+'"'));
});
test('actual 2D plan emits separate leaf markers',()=>{const {m}=fixture();const p=Core.planSVG(m,Core.calc(m),{}, {live:snap(true,false)}).body;assert(p.includes('data-facade-leaf="a"'));assert(p.includes('data-facade-leaf="b"'));});
test('shared live-data mapping retains independent contacts and does not request unnamed sensors',()=>{const {m}=fixture();const mapped=LiveData.mapping(m);const r=LiveData.collect({states:{'binary_sensor.demo_window':{state:'on'},'binary_sensor.demo_contact':{state:'off'}}},mapped).components['demo-window'];assert.deepEqual(r.leaves,{a:{status:'valid',open:true},b:{status:'valid',open:false}});});
test('Studio leaf status indicators are local and replay does not claim off-line',async()=>{const {m}=fixture();const {contactAlerts}=await import('../custom_components/thermobuilder/www/studio/scene.mjs');assert.equal(contactAlerts(m,{live:snap(true,false)},Core,true).length,0);const a=contactAlerts(m,{live:snap(null,false)},Core,true);assert.equal(a.length,1);assert.equal(a[0].id,'sensor-demo-window-a');assert.equal(a[0].deviceAlert,'offline');assert.equal(contactAlerts(m,{live:snap(null,false)},Core,false).length,0);});
