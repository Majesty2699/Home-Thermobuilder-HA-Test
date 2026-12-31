import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {contactAlerts} from '../studio/scene.mjs';
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync('core.js','utf8')+';globalThis.C=Core;',ctx);const C=ctx.C;
const m=C.initial(),a=Object.assign(C.freshRoom('A',0,0,4,3),{id:'a',confirmed:true}),b=Object.assign(C.freshRoom('B',0,3.2,4,3),{id:'b',confirmed:true});b.points=[[0,3.2],[.6,3.2],[1.2,3.2],[4,3.2],[4,6.2],[0,6.2]];delete b.rects;b.walls={};m.rooms=[a,b];m.components=[];m.version=3;
const wa=C.geometry(a).walls.find(w=>w.side==='s'),wb=C.geometry(b).walls.find(w=>w.side==='n'&&w.len>2),outer=C.geometry(a).walls.find(w=>w.side==='n');
for(const r of [a,b])for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.2};
const door=(id,room,w,offset,width=.8)=>({id,room:room.id,wall:w.id,type:'door',width,height:2,sill:0,offset,u:2,qn:0,n:1,confirmed:true});const da=door('door-a',a,wa,.35),db=door('door-b',b,wb,1),dc=door('outer-door',a,outer,1);m.components=[da,db,dc];
const render=(yaw,live,editorStyle=false)=>{const s=[];const svg=C.isoSVG(m,C.calc(m),{}, {yaw,cut:true,editorStyle,heat:false,live,onSurface:x=>s.push(x)});return {s,svg};};
const leaf=(s,id)=>s.filter(x=>x.attrs.includes('data-comp="'+id+'"')&&x.attrs.includes('data-part="door-leaf"'));const frames=(s,id)=>s.filter(x=>x.attrs.includes('data-comp="'+id+'"')&&x.attrs.includes('data-part="door-frame"'));
for(const yaw of [0,Math.PI]){for(const style of [true,false]){const {s,svg}=render(yaw,undefined,style);for(const id of ['door-a','door-b']){assert.equal(leaf(s,id).length,1,'one leaf per shared aperture');assert.equal(frames(s,id).length,3,'legacy door has stationary frame');assert.ok(svg.body.includes('data-comp="'+id+'"'));}}}
const closed={components:{'door-a':{status:'valid',open:false}}},opened={components:{'door-a':{status:'valid',open:true}}};da.contactSensor='binary_sensor.demo_window';const before=render(0,closed).s,after=render(0,opened).s,unknown=render(0,{}).s;assert.notDeepEqual(leaf(before,'door-a')[0].points,leaf(after,'door-a')[0].points);assert.deepEqual(frames(before,'door-a').map(x=>x.points),frames(after,'door-a').map(x=>x.points));assert.ok(leaf(unknown,'door-a')[0].attrs.includes('data-contact-geometry="reference"'));assert.ok(!leaf(unknown,'door-a')[0].attrs.includes('data-component-status="invalid"'));assert.ok(!leaf(unknown,'door-a')[0].attrs.includes('data-contact-leaf="closed"'));assert.equal(leaf(render(Math.PI,{}).s,'outer-door').length,0,'cut exterior door remains hidden');const a1=contactAlerts(m,{live:{components:{'door-a':{status:'invalid'}}}},C,true,null,new Set(['door-a','door-b']));assert.ok(a1.some(x=>x.id==='sensor-door-a'));assert.ok(!a1.some(x=>x.id==='sensor-outer-door'));console.log('PASS cutaway shared doors from both ownership sides, split contact, legacy jamb, actual open and uncertain reference, no floating door alert.');

// Focus the actual wall rather than the owner of the selected opening. Both aperture leaves and jambs remain visible.
const focused=[];C.isoSVG(m,C.calc(m),{room:'a',wall:wa.id,component:da.id},{yaw:0,cut:true,editorStyle:true,heat:false,focus:{room:'a',wall:wa.id,component:da.id},onSurface:x=>focused.push(x)});for(const id of ['door-a','door-b']){assert.equal(leaf(focused,id).length,1);assert.equal(frames(focused,id).length,3);}assert.ok(leaf(focused,'door-b')[0].attrs.includes('data-room="b"'));assert.equal(leaf(focused,'outer-door').length,0);assert.equal(db.room,'b');console.log('PASS direct physical wall shows opposite-side door with original model identity.');

// Unbound contact and thermostat warnings must not flash until private profile is available.
const pending=[],loaded=[];const rad={...C.initial().components.find(c=>c.type==='radiator'),id:'rad',room:'a',wall:outer.id};m.components.push(rad);C.isoSVG(m,C.calc(m),{}, {yaw:0,cut:false,heat:false,live:{},studioProfileReady:false,studioThermostats:{rad:{}},onSurface:x=>pending.push(x)});C.isoSVG(m,C.calc(m),{}, {yaw:0,cut:false,heat:false,live:{},studioProfileReady:true,studioThermostats:{rad:{notIntended:true}},studioNotIntended:['component|door-b|contactSensor'],onSurface:x=>loaded.push(x)});assert.ok(!pending.some(s=>s.attrs.includes('data-thermostat-state=\"unbound\"')));assert.ok(!pending.some(s=>s.attrs.includes('data-comp=\"door-b\"')&&s.attrs.includes('data-component-status=\"unbound\"')));assert.ok(loaded.some(s=>s.attrs.includes('data-thermostat-state=\"not-intended\"')));assert.ok(!loaded.some(s=>s.attrs.includes('data-comp=\"door-b\"')&&s.attrs.includes('data-component-status=\"unbound\"')));console.log('PASS profile pending and intentional missing sensors never render a false warning.');

// Render-only visibility: physical contact faces and thickness become translucent,
// external walls, doors and all non-Studio render paths stay unchanged.
const studioInnen=[],studioAussen=[],normalInnen=[];
for(const [ziel,options] of [[studioInnen,{studioTransparenteInnenwaende:true,cut:true}],[studioAussen,{studioTransparenteInnenwaende:true,outside:true,cut:false}],[normalInnen,{cut:true}]]){
 C.isoSVG(m,C.calc(m),{}, {yaw:0,heat:false,...options,onSurface:x=>ziel.push(x)});
}
const nurWand=s=>s.attrs.includes('data-wall=')&&!s.attrs.includes('data-comp=');
assert.ok(studioInnen.some(s=>s.attrs.includes('data-studio-innenwand="true"')&&s.attrs.includes('data-wall-thickness="true"')));
assert.ok(studioInnen.filter(s=>s.attrs.includes('data-studio-innenwand="true"')).every(s=>s.opacity===.42));
assert.ok(studioInnen.filter(s=>nurWand(s)&&!s.attrs.includes('data-studio-innenwand="true"')).every(s=>s.opacity===1));
assert.ok(studioAussen.filter(nurWand).every(s=>s.opacity===1&&!s.attrs.includes('data-studio-innenwand="true"')));
assert.ok(normalInnen.filter(nurWand).every(s=>s.opacity===1));
console.log('PASS Studio-only physical interior contact opacity; exterior faces, thickness, non-Studio rendering intact');

const innenDeckkraft=[],aussenDeckkraft=[],editorDeckkraft=[],geschlosseneDaten=JSON.stringify(m),berechnung=JSON.stringify(C.calc(m));
for(const [ziel,options] of [[innenDeckkraft,{studioInnenwandDeckkraft:20,studioInnentuerDeckkraft:30,cut:true}],[aussenDeckkraft,{studioInnenwandDeckkraft:20,studioInnentuerDeckkraft:30,outside:true,cut:false}],[editorDeckkraft,{cut:true}]])C.isoSVG(m,C.calc(m),{}, {yaw:0,heat:false,live:closed,...options,onSurface:x=>ziel.push(x)});
const innenTuer=s=>s.attrs.includes('data-studio-innentuer="true"'),innenWand=s=>s.attrs.includes('data-studio-innenwand="true"');
for(const id of ['door-a','door-b']){assert.ok(leaf(innenDeckkraft,id).every(s=>innenTuer(s)&&s.opacity===.30));assert.ok(frames(innenDeckkraft,id).every(s=>innenTuer(s)&&s.opacity===.30));assert.equal(leaf(innenDeckkraft,id).length,1);assert.equal(frames(innenDeckkraft,id).length,3);}
assert.ok(innenDeckkraft.some(innenWand));assert.ok(innenDeckkraft.filter(innenWand).every(s=>s.opacity===.20));assert.ok(innenDeckkraft.filter(s=>nurWand(s)&&!innenWand(s)).every(s=>s.opacity===1));
assert.ok(!aussenDeckkraft.some(innenTuer));assert.ok(!aussenDeckkraft.some(innenWand));assert.equal(leaf(aussenDeckkraft,'outer-door')[0].opacity,1);assert.ok(!editorDeckkraft.some(innenTuer));assert.ok(!editorDeckkraft.some(innenWand));
assert.equal(JSON.stringify(m),geschlosseneDaten);assert.equal(JSON.stringify(C.calc(m)),berechnung);
console.log('PASS independently adjustable internal wall and door leaf/jamb opacity, exterior and editor unchanged, no model or calculation mutation.');
