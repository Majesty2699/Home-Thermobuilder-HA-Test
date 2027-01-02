/* #134: templates retain physical radiator geometry, not local binding/review. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('templates.js','utf8')+';this.C=Core;this.T=TemplateTools;',ctx);
const {C,T}=ctx,clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
for(const kind of ['10','22','bath'])for(const side of ['left','right'])for(const level of ['top','bottom'])for(const axis of ['room','along','vertical']){
 const model=C.initial(),r=model.rooms[0],source=model.components[1];
 Object.assign(source,{radiatorKind:kind,visualDepth:.105,visualWallOffset:.22,thermostatMount:{side,level,axis},confirmed:true,radiatorNominalConfirmed:true,contactSensor:'binary_sensor.demo_window',groupId:'local-group',groupLocked:true});
 const original=JSON.stringify(source),template=T.captureComponent(source);
 const physical=['radiatorKind','visualDepth','visualWallOffset','thermostatMount','qn','n'];
 for(const key of physical)assert.deepEqual(clone(template.component[key]),clone(source[key]),kind+' '+key);
 for(const key of ['contactSensor','radiatorNominalConfirmed','groupId','groupLocked','room','id'])assert.equal(template.component[key],undefined);
 const wall=C.geometry(r).walls.find(w=>w.id===source.wall);
 const empty={...model,components:[]},created=T.createComponent(empty,template,r.id,wall.id);
 for(const key of physical)assert.deepEqual(clone(created[key]),clone(source[key]));
 assert.deepEqual(clone(C.thermostatGeometry(created,wall)),clone(C.thermostatGeometry(source,wall)));
 assert.notEqual(created.id,source.id);assert.equal(created.confirmed,false);
 const mirrored=T.createComponent({...model,components:[]},template,r.id,wall.id,true);
 assert.deepEqual(clone(mirrored.thermostatMount),{side:side==='left'?'right':'left',level,axis});
 assert.equal(mirrored.visualDepth,source.visualDepth);assert.equal(mirrored.visualWallOffset,source.visualWallOffset);
 const mirroredRoom=T.createRoom(model,T.captureRoom(model,r),true),roomRadiator=model.components.find(c=>c.room===mirroredRoom.id&&c.type==='radiator');
 assert.deepEqual(clone(roomRadiator.thermostatMount),clone(mirrored.thermostatMount));
 assert.equal(roomRadiator.visualDepth,source.visualDepth);assert.equal(roomRadiator.visualWallOffset,source.visualWallOffset);
 assert.equal(JSON.stringify(source),original);
}
const legacy=C.initial().components[1];assert.equal(T.captureComponent(legacy).component.thermostatMount,undefined);
for(const [key,value] of [['visualDepth',0],['visualWallOffset',.7],['radiatorKind','invalid'],['thermostatMount',{side:'invalid',level:'bottom',axis:'room'}]])assert.throws(()=>T.captureComponent({...legacy,[key]:value}),/Ungültig/);
console.log('PASS #134: 36 combinations of radiator kind and mounting, mirrored room/component, physical geometry, absent legacy fields, invalid inputs, no bindings/reviews.');
