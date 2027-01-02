/* #135: canonical geometric collisions for templates and direct placement. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('templates.js','utf8')+';this.C=Core;this.T=TemplateTools;',ctx);
const {C,T}=ctx,clone=v=>JSON.parse(JSON.stringify(v));
const fixture=()=>{const m=C.initial(),r=m.rooms[0];m.components=[];return {m,r,w:C.geometry(r).walls.find(w=>w.id==='n0')};};
const component=(r,w,type,props={})=>({id:'neutral-'+type,room:r.id,wall:w.id,type,offset:1,width:1,height:type==='radiator'?.6:1.2,sill:type==='radiator'?.1:.2,u:type==='radiator'?0:1.3,qn:1000,n:1.3,confirmed:true,...props});
const problems=(m,r,id)=>C.roomObjectIssues(m,r).filter(i=>i.id===id&&!i.code.endsWith('-unconfirmed'));
function insert(m,r,w,source,offset){
 const before=clone(m),c=T.createComponent(m,T.captureComponent(source),r.id,w.id);
 assert.equal(c.offset,offset);assert.deepEqual(clone(m.components.slice(0,-1)),before.components);
 assert.equal(problems(m,r,c.id).length,0);assert.doesNotThrow(()=>C.assertComponentEdits(m,before,[c.id]));return c;
}
{
 const {m,r,w}=fixture();const rad=component(r,w,'radiator',{offset:0,width:4});m.components=[rad];
 insert(m,r,w,component(r,w,'window'),1);
}
{
 const {m,r,w}=fixture();m.components=[component(r,w,'window',{offset:0,width:4,sill:0,height:2.2})];
 insert(m,r,w,component(r,w,'radiator'),1);
}
{
 const {m,r,w}=fixture();m.components=[component(r,w,'window',{offset:0,width:2})];
 insert(m,r,w,component(r,w,'window'),2);
 m.components=[component(r,w,'window',{offset:0,width:4})];const before=clone(m);
 assert.throws(()=>T.createComponent(m,T.captureComponent(component(r,w,'window')),r.id,w.id),/Kein freier Platz/);assert.deepEqual(clone(m),before);
}
{
 const {m,r,w}=fixture();m.components=[component(r,w,'radiator',{offset:0,width:4,visualDepth:.15,visualWallOffset:.2})];const before=clone(m);
 assert.throws(()=>T.createComponent(m,T.captureComponent(component(r,w,'radiator',{visualDepth:.15,visualWallOffset:.2})),r.id,w.id),/Kein freier Platz/);assert.deepEqual(clone(m),before);
 insert(m,r,w,component(r,w,'radiator',{visualDepth:.15,visualWallOffset:.45}),1);
}
{
 const {m,r,w}=fixture();const other=C.geometry(r).walls.find(a=>a.id==='w0');
 // Adjacent perpendicular heater projects into the requested body. Select a free alternative.
 m.components=[component(r,other,'radiator',{offset:0,width:1,visualDepth:.2,visualWallOffset:.3})];
 insert(m,r,w,component(r,w,'radiator',{offset:0,visualDepth:.2,visualWallOffset:.3}),.4);
}
{
 const {m,r}=fixture();r.points=[[0,0],[4,0],[3,3],[1,3]];delete r.rects;
 const w=C.geometry(r).walls.find(w=>w.a[1]===0&&w.b[1]===0),c=component(r,w,'radiator',{offset:0,visualDepth:.2,visualWallOffset:.3});
 const mVor=clone(m),result=T.createComponent(m,T.captureComponent(c),r.id,w.id);
 assert.ok(result.offset>=.13);assert.equal(problems(m,r,result.id).length,0);assert.doesNotThrow(()=>C.assertComponentEdits(m,mVor,[result.id]));
}
{
 const host=C.freshRoom('Neutraler Prüfraum',0,0,6,4),other=C.freshRoom('Neutraler Nachbarraum',1,4.15,3,3),m={...C.initial(),rooms:[host,other],components:[]};
 host.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.w0={u:1,boundary:'outside',neighborT:20,thickness:.2};other.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.25};
 const w=C.geometry(host).walls.find(w=>w.id==='s0');assert.deepEqual(clone(C.wallJunctions(m,host,w).map(z=>[z.lo,z.hi])),[[.8,1],[4,4.25]]);
 insert(m,host,w,component(host,w,'door',{offset:3.25,sill:0,height:2}),3);
}
console.log('PASS #135: distinct window/radiator depth planes, ordinary opening conflicts, full-wall and cross-wall radiator body collisions, angled wall containment, no source changes.');
