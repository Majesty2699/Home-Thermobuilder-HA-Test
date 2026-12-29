/* Neutral reusable-room and component templates, explicit length parsing & rollback. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('templates.js','utf8')+'\n;globalThis.C=Core;globalThis.T=TemplateTools;',context);
const {C,T}=context,clone=v=>JSON.parse(JSON.stringify(v));
for(const [input,expected] of [['350 cm',3.5],['3.50 m',3.5],['3,50 m',3.5],['3500 mm',3.5],['-20 cm',-.2],[' +.5 M ',.5],['3,5',3.5]])assert.equal(T.parseLength(input),expected,input);
for(const value of ['3.5mfoo','1,2.3 m','Infinity','NaN','1e3','1 000 cm','','2 kg'])assert.ok(Number.isNaN(T.parseLength(value)),value);
assert.equal(T.parseLength('10 cm','mm'),100);assert.equal(T.editedLength('350,4 cm','m',3.504,'r0w'),3.504);assert.equal(T.editedLength('350,4 cm','m',3,'r0w'),3.5);assert.equal(T.editedLength('3.504 m','m',3,'cgw'),3.504);assert.equal(T.editedLength('78 mm','mm',80,'cft'),78);
console.log('PASS explicit m/cm/mm, locale decimals, invalid input, legacy precision and intentional cm rounding.');

let m=C.initial(),r=m.rooms[0];r.rects=[[0,0,4,3],[.5,3,3.5,.4]];r.sensor='sensor.private_fixture';r.thermostat='climate.private_fixture';
r.walls.n0={u:.8,boundary:'privateOtherRoom',neighborT:16,thickness:.15,constraints:{length:4}};
let w=m.components[0];Object.assign(w,{glassW:1,glassH:1.2,glassLeft:.06,glassBottom:.1,ug:1.1,uf:1.4,psi:.02,groupId:'local-group',groupLocked:true,groupDetached:false,distanceConstraints:{start:1.4},entity:'binary_sensor.private_fixture'});
const original=JSON.stringify(m),template=T.newTemplate(m,{room:r.id},'L-Room');
assert.ok(!JSON.stringify(template).includes('private_fixture'));assert.ok(!JSON.stringify(template).includes('privateOtherRoom'));assert.ok(!JSON.stringify(template).includes('local-group'));assert.equal(template.room.walls.n0.boundary,'outside');
assert.equal(JSON.stringify(m),original);
const copyRoom=T.createRoom(m,template);assert.notEqual(copyRoom.id,r.id);assert.equal(C.geometry(copyRoom).area,C.geometry(r).area);assert.ok(C.geometry(copyRoom).bbox[0]>C.geometry(r).bbox[2]);assert.equal(copyRoom.confirmed,false);assert.equal(copyRoom.sensor,'');assert.equal(copyRoom.thermostat,'');assert.equal(copyRoom.walls.n0.u,.8);assert.equal(copyRoom.walls.n0.thickness,.15);assert.ok(!copyRoom.walls.n0.constraints);
let duplicate=m.components.filter(c=>c.room===copyRoom.id&&c.type==='window')[0];assert.notEqual(duplicate.id,w.id);assert.equal(duplicate.offset,w.offset);assert.equal(duplicate.width,w.width);assert.equal(duplicate.glassLeft,w.glassLeft);assert.equal(duplicate.confirmed,false);
const mirror=T.createRoom(m,template,true);let mirrored=m.components.find(c=>c.room===mirror.id&&c.type==='window');assert.equal(C.geometry(mirror).area,C.geometry(r).area);assert.equal(mirrored.offset,C.round(4-w.offset-w.width,6));assert.equal(mirrored.glassLeft,.14);assert.equal(C.uw(mirrored),C.uw(w));assert.ok(C.geometry(mirror).bbox[0]>C.geometry(copyRoom).bbox[2]);assert.equal(JSON.stringify(m.rooms[0]),JSON.stringify(JSON.parse(original).rooms[0]));assert.equal(JSON.stringify(m.components[0]),JSON.stringify(JSON.parse(original).components[0]));
console.log('PASS L-room duplication, mirrored wall/component geometry, glass frame flip, fresh IDs and stripped local bindings.');

let part=T.captureComponent(w),a=T.createComponent(m,part,'demo','n0');assert.notEqual(a.id,w.id);assert.ok(a.offset+a.width<=4);assert.ok(a.offset>=0);assert.ok(a.offset>=w.offset+w.width-.001||a.offset+a.width<=w.offset+.001);assert.equal(a.glassW,w.glassW);
let mirroredPart=T.createComponent(m,part,'demo','s1',true);assert.equal(mirroredPart.glassLeft,.14);assert.equal(mirroredPart.room,'demo');assert.equal(mirroredPart.wall,'s1');
let rad=T.captureComponent(m.components.find(c=>c.type==='radiator')),rad2=T.createComponent(m,rad,'demo','s1');assert.equal(rad2.qn,1000);assert.equal(rad2.n,1.3);
assert.throws(()=>T.createComponent(m,part,'demo','not-a-wall'),/Zielwand/);assert.throws(()=>T.createComponent(m,{type:'component',component:{...part.component,width:9}},'demo','s1'),/passt/);
let full=C.initial();full.components[0].offset=0;full.components[0].width=4;const fullSnapshot=JSON.stringify(full);assert.throws(()=>T.createComponent(full,part,'demo','n0'),/Kein freier Platz/);assert.equal(JSON.stringify(full),fullSnapshot);
console.log('PASS window/radiator copy, reusable component on selected wall, mirror, collisions and no-space rejection.');

let memory={};const storage={getItem:k=>memory[k],setItem:(k,v)=>memory[k]=v};
T.writeTemplates(storage,[template]);assert.equal(T.readTemplates(storage).length,1);assert.equal(T.readTemplates(storage)[0].name,'L-Room');assert.throws(()=>T.writeTemplates(storage,Array(41).fill(template)),/40/);
memory['thermobuilder-templates-v1']='not-json';assert.equal(T.readTemplates(storage).length,0);
console.log('PASS reusable local template storage, invalid cache and capacity checks.');
