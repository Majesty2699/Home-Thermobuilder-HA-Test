/* #136: avoid centimetre rounding of valid template placement. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('templates.js','utf8')+';this.C=Core;this.T=TemplateTools;',ctx);
const {C,T}=ctx,clone=v=>JSON.parse(JSON.stringify(v));
function fixture(gapStart=.103,gapWidth=1){
 const m=C.initial(),r=m.rooms[0];r.rects=[[0,0,3,3]];
 const w=C.geometry(r).walls.find(w=>w.id==='n0'),base={room:r.id,wall:w.id,type:'window',height:1.2,sill:.5,u:1.3,confirmed:true};
 m.components=[{...base,id:'left',offset:0,width:gapStart},{...base,id:'right',offset:C.round(gapStart+gapWidth,9),width:C.round(3-gapStart-gapWidth,9)}];
 return {m,r,w,base};
}
for(const [start,desired,mirror] of [[.103,.103,false],[.103,.1,false],[.103,1.897,true],[.1,.1,false],[.1034,.1034,false],[.1034,.12,false]]){
 const {m,r,w,base}=fixture(start),source={...base,id:'neutral-window',offset:desired,width:1},prior=clone(m);
 const result=T.createComponent(m,T.captureComponent(source),r.id,w.id,mirror);
 assert.equal(result.offset,start);assert.equal(result.width,1);assert.deepEqual(clone(m.components.slice(0,-1)),prior.components);
 assert.doesNotThrow(()=>C.assertComponentEdits(m,prior,[result.id]));assert.equal(C.roomObjectIssues(m,r).filter(i=>i.id===result.id&&!i.code.endsWith('-unconfirmed')).length,0);
}
{
 const {m,r,w,base}=fixture(.103,.999),prior=clone(m);
 assert.throws(()=>T.createComponent(m,T.captureComponent({...base,id:'neutral-window',width:1,offset:.103}),r.id,w.id),/Kein freier Platz/);assert.deepEqual(clone(m),prior);
}
console.log('PASS #136: exact millimetre and fractional-millimetre gaps, desired/adjusted/mirrored positions, real underwidth rejected, existing dimensions undisturbed.');
