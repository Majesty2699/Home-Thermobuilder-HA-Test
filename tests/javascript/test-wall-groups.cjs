/* Wall group source-of-truth, shared faces, materialized U parity and rollback guards. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core',ctx);const C=ctx.C;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' != '+b),clone=x=>JSON.parse(JSON.stringify(x));
const old=C.initial();C.assertWallGroups(old);assert.equal(C.requiredProjectVersion(old),1);
const mk=(id,x,w,T)=>{const r=Object.assign(C.freshRoom(id,x,0,w,3),{id,h:2.5,temp:T,actual:T,ceilU:0,floorU:0,air:0,confirmed:true});for(const w of C.geometry(r).walls)r.walls[w.id]={u:0,boundary:'outside',neighborT:20};return r;};
const a=mk('a',0,4,20),b=mk('b',4,3,15),m={...C.initial(),outside:0,currentOutside:0,rooms:[a,b],components:[]},w=(r,id)=>C.geometry(r).walls.find(w=>w.id===id);
const ext=C.addWallGroup(m,'Außenwand ungedämmt',2.5),inner=C.addWallGroup(m,'Gemeinsame Trennwand',2.5);assert.equal(m.version,6);assert.equal(C.requiredProjectVersion(m),6);
C.assignWallGroup(m,a,w(a,'n0'),ext.id);C.assignWallGroup(m,b,w(b,'n0'),ext.id);C.assignWallGroup(m,a,w(a,'e0'),inner.id);
assert.equal(a.walls.e0.wallGroup,inner.id);assert.equal(b.walls.w0.wallGroup,inner.id);C.assertWallGroups(m);
assert.equal(C.wallGroupMembers(m,inner.id).length,2);assert.equal(C.wallGroupMembers(m,ext.id).length,2);
let result=C.calc(m);close(result.rooms[0].details.find(d=>d.id==='e0').q,93.75);close(result.rooms[1].details.find(d=>d.id==='w0').q,-93.75);close(result.total,781.25);
C.updateWallGroup(m,ext.id,'Außenwand saniert',.5);close(a.walls.n0.u,.5);close(b.walls.n0.u,.5);close(a.walls.e0.u,2.5);C.assertWallGroups(m);
assert.equal(C.wallGroup(m,ext.id).name,'Außenwand saniert');C.assignWallGroup(m,b,w(b,'n0'),'');close(b.walls.n0.u,.5);C.updateWallGroup(m,ext.id,'Außenwand saniert',.75);close(a.walls.n0.u,.75);close(b.walls.n0.u,.5);assert.equal(b.walls.n0.wallGroup,undefined);
C.setWallProperty(m,a,w(a,'e0'),'u',1.25);assert.equal(a.walls.e0.wallGroup,undefined);assert.equal(b.walls.w0.wallGroup,undefined);close(b.walls.w0.u,1.25);
C.assignWallGroup(m,b,w(b,'w0'),inner.id);C.removeWallGroup(m,inner.id);close(a.walls.e0.u,2.5);close(b.walls.w0.u,2.5);assert.equal(a.walls.e0.wallGroup,undefined);assert.equal(C.wallGroup(m,inner.id),undefined);C.assertWallGroups(m);
const invalid=clone(m);invalid.rooms[0].walls.n0.u=99;assert.throws(()=>C.assertWallGroups(invalid),/U-Wert/);
const dangling=clone(m);dangling.rooms[0].walls.n0.wallGroup='wg-missing';assert.throws(()=>C.assertWallGroups(dangling),/Wandgruppe/);
assert.throws(()=>C.addWallGroup(m,'Außenwand saniert',1),/vorhanden/);assert.throws(()=>C.addWallGroup(m,'',-1),/Name/);
const invalidShared=clone(m);const g=C.addWallGroup(invalidShared,'Andere Gruppe',2.5);invalidShared.rooms[0].walls.e0.wallGroup=ext.id;invalidShared.rooms[0].walls.e0.u=.75;invalidShared.rooms[1].walls.w0.wallGroup=g.id;assert.throws(()=>C.assertWallGroups(invalidShared),/gemeinsame|verbundene/i);
const prior=JSON.stringify(invalidShared);assert.throws(()=>C.updateWallGroup(invalidShared,ext.id,'Außenwand saniert',.9),/andere Gruppe/);assert.equal(JSON.stringify(invalidShared),prior);
C.removeWallGroup(m,ext.id);assert.equal(m.wallGroups,undefined);assert.equal(m.version,6,'No unsafe automatic downgrade');C.assertWallGroups(m);
console.log('PASS Wall groups: materialized U-values, shared wall thermal flux cancels, update/rename/detach/delete, malformed/invalid references and conflicts rejected.');
{const first=mk('first',0,4,20),second=mk('second',4,4,18),model={...C.initial(),rooms:[first,second],components:[]};first.walls.n0.u=2.8;first.walls.s0.boundary='neighbor';const before=JSON.stringify(model),plan=C.wallDefaultPlan(model,{outside:2.5,inside:1.9,neighbor:1.2});assert.equal(JSON.stringify(model),before);assert.ok(plan.candidates.some(item=>item.kind==='inside'&&item.faces===2));C.configureWallDefaults(model,{outside:2.5,inside:1.9,neighbor:1.2});const a=model.rooms[0],b=model.rooms[1];assert.equal(a.walls.n0.u,2.8);assert.equal(a.walls.s0.u,1.2);assert.equal(a.walls.e0.u,1.9);assert.equal(b.walls.w0.u,1.9);assert.equal(b.walls.n0.u,2.5);assert.equal(b.walls.n0.wallGroup,C.standardWallGroupIds.outside);C.assignWallGroup(model,b,w(b,'n0'),'');C.setWallProperty(model,b,w(b,'n0'),'u',3.1);C.configureWallDefaults(model,{outside:2.7,inside:1.9,neighbor:1.2});assert.equal(model.rooms[1].walls.n0.u,3.1);assert.equal(model.rooms[1].walls.s0.u,2.7);C.applyWallDefault(model,model.rooms[1],w(model.rooms[1],'n0'));assert.equal(model.rooms[1].walls.n0.u,2.7);C.assertWallGroups(model);}
console.log('PASS global typed wall presets are materialized on both shared faces; existing values and overrides preserved.');
