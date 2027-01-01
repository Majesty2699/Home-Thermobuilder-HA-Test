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

vm.runInContext(fs.readFileSync('materials.js','utf8')+';this.MaterialTools=MaterialTools;',ctx);vm.runInContext(fs.readFileSync('src/fachlogik/wandmaterial-vorgaben.js','utf8')+';this.WandmaterialVorgaben=WandmaterialVorgaben;',ctx);const M=ctx.MaterialTools,V=ctx.WandmaterialVorgaben;
{const first=mk('material-a',0,4,20),second=mk('material-b',4,4,18),model={...C.initial(),rooms:[first,second],components:[]};first.walls.e0.thickness=.2;second.walls.w0.thickness=.2;first.walls.n0.thickness=.24;second.walls.n0.thickness=.1;first.walls.n0.u=2.5;const material={name:'Concrete test',lambda:2.3,provenance:'derived'},before=JSON.stringify(model),inside=V.vorschau(model,'inside',material,C,M);assert.equal(JSON.stringify(model),before);assert.equal(inside.treffer.length,1);assert.equal(inside.treffer[0].ids.length,2);V.anwenden(model,'inside',material,C,M);close(model.rooms[0].walls.e0.u,1/(.26+.2/2.3),1e-6);close(model.rooms[1].walls.w0.u,model.rooms[0].walls.e0.u);assert.equal(model.rooms[0].walls.e0.uProvenance,'derived');assert.equal(model.rooms[0].walls.e0.uThicknessLinked,true);const a=model.rooms[0],b=model.rooms[1];const geom=JSON.stringify(model.rooms.map(r=>r.rects));V.anwenden(model,'outside',material,C,M);assert.equal(model.rooms[0].walls.n0.u,2.5);close(model.rooms[1].walls.n0.u,1/(.17+.1/2.3),1e-6);assert.equal(JSON.stringify(model.rooms.map(r=>r.rects)),geom);const bRoom=model.rooms[1];C.setWallProperty(model,bRoom,w(bRoom,'n0'),'thickness',.12);close(bRoom.walls.n0.u,1/(.17+.12/2.3),1e-6);C.assertWallGroups(model);const pa=model.rooms[0];V.einzelwand(model,pa,w(pa,'n0'),{...material,provenance:'estimated'},C,M);assert.equal(pa.walls.n0.uProvenance,'estimated');assert.equal(pa.walls.n0.uMaterialGroup,undefined);close(pa.walls.n0.u,1/(.17+.24/2.3),1e-6);C.assertWallGroups(model);assert.equal(JSON.stringify(model.rooms.map(r=>r.rects)),geom);}
console.log('PASS material defaults derive per-wall thickness U, share contact U, preserve explicit individual values, thickness recalc and geometry retained');

// A small geometric gap is not automatically exterior air. The classifier is
// used only for prospective assignment, never to rewrite existing boundaries.
{
 const first=mk('near-a',0,4,20),second=mk('near-b',4.12,3,18);
 second.rects=[[4.12,1,3,1.5]];first.walls.e0.thickness=.15;second.walls.w0.thickness=.15;
 const m={...C.initial(),rooms:[first,second],components:[]},before=JSON.stringify(m),east=w(first,'e0'),west=w(second,'w0');
 assert.equal(C.wallContacts(m,first,east).length,0);
 const review=C.wandGrenzVorschlag(m,first,east);assert.equal(review.kind,'review');close(review.nahe.abstand,.12);close(review.nahe.ueberdeckung,1.5);assert.match(review.reason,/Nahe Gegenwand/);
 assert.equal(C.classifyWallDefault(m,second,west),'review');
 assert.equal(C.classifyWallDefault(m,first,w(first,'w0')),'outside');
 const plan=C.wallDefaultPlan(m,{outside:2.5,inside:1.9,neighbor:1.2});assert.equal(JSON.stringify(m),before);
 assert.ok(plan.skipped.some(a=>a.room===first.id&&a.wall==='e0'&&a.kind==='review'));
 assert.ok(!plan.candidates.some(a=>a.room===first.id&&a.wall==='e0'));
 const material=V.vorschau(m,'outside',{name:'Neutral',lambda:2.3,provenance:'estimated'},C,M,true);
 assert.ok(material.ausgelassen.some(a=>a.room===first.id&&a.wall==='e0'&&a.grund.includes('Nahe Gegenwand')));
 assert.ok(!material.treffer.some(a=>a.room===first.id&&a.wall==='e0'));
 C.configureWallDefaults(m,{outside:2.5,inside:1.9,neighbor:1.2});
 assert.deepEqual(clone(m.rooms[0].walls.e0),clone(first.walls.e0));assert.equal(m.rooms[0].walls.e0.wallGroup,undefined);
 assert.throws(()=>C.applyWallDefault(m,m.rooms[0],w(m.rooms[0],'e0')),/prüfen/);
 assert.deepEqual(clone(m.rooms[0].rects),clone(first.rects));assert.deepEqual(clone(m.rooms[1].rects),clone(second.rects));
 // True full contact remains inside; exact partial contact requires a split.
 const real=mk('verified-b',4.15,3,18);real.walls.w0.thickness=.15;
 assert.equal(C.classifyWallDefault({...m,rooms:[m.rooms[0],real]},m.rooms[0],w(m.rooms[0],'e0')),'inside');
 real.rects=[[4.15,1,3,1.5]];
 assert.match(C.wandGrenzVorschlag({...m,rooms:[m.rooms[0],real]},m.rooms[0],w(m.rooms[0],'e0')).reason,/Teilkontakt/);
 real.rects=[[4.8,0,3,3]];
 assert.equal(C.classifyWallDefault({...m,rooms:[m.rooms[0],real]},m.rooms[0],w(m.rooms[0],'e0')),'outside');
 real.rects=[[4.12,3.2,3,3]];
 assert.equal(C.classifyWallDefault({...m,rooms:[m.rooms[0],real]},m.rooms[0],w(m.rooms[0],'e0')),'outside','no overlapping projection');
 const schraeg={...mk('near-diagonal',4.12,3,18),points:[[4.12,.1],[7.12,.1],[7.16,2.9],[4.16,2.9]]};delete schraeg.rects;
 assert.equal(C.classifyWallDefault({...m,rooms:[m.rooms[0],schraeg]},m.rooms[0],w(m.rooms[0],'e0')),'review','small angular discrepancy cannot be outside proof');
}
console.log('PASS near mismatched gap, partial and angled adjacency are explicit review proposals; actual full contact, exterior and existing inputs preserved');

// Structural regression: one read-only analysis context, all real adjacent
// faces once; new previews recalculate instead of sharing stale state.
{
 const model={...C.initial(),rooms:[mk('indexed-a',0,4,20),mk('indexed-b',4,4,18),mk('indexed-c',8,3,19)],components:[]};
 const material={name:'Neutral',lambda:2.3,provenance:'derived'};
 const berechnet=new Map(),klassifiziert=new Map();let contexts=0;
 const kern={...C,berechnungsKontext(m){contexts++;return C.berechnungsKontext(m,r=>{berechnet.set(r.id,(berechnet.get(r.id)??0)+1);return C.geometry(r);});},wandGrenzVorschlag(m,r,w,k){const id=r.id+'|'+w.id;klassifiziert.set(id,(klassifiziert.get(id)??0)+1);assert.ok(k);return C.wandGrenzVorschlag(m,r,w,k);}};
 const before=JSON.stringify(model),plan=V.vorschau(model,'inside',material,kern,M);assert.equal(contexts,1);assert.equal(berechnet.size,3);assert.ok([...berechnet.values()].every(n=>n===1));assert.ok([...klassifiziert.values()].every(n=>n===1));assert.deepEqual(clone(plan),clone(V.vorschau(model,'inside',material,C,M)));assert.equal(JSON.stringify(model),before);
 assert.equal(plan.treffer.length,2);assert.ok(plan.treffer.every(i=>i.ids.length===2));
 model.rooms[1].rects[0][0]=4.6;const modellPlan=V.vorschau(model,'inside',material,kern,M);assert.equal(contexts,2);assert.notDeepEqual(clone(modellPlan),clone(plan));
 console.log('PASS wall material analysis: one geometry per room, one classification per wall per preview, shared faces once and recalculation after edit.');
}

// Free-value provenance is independent of window mode and of wall groups.
{
 const a=mk('source-a',0,4,20),b=mk('source-b',4,3,18),model={...C.initial(),version:12,rooms:[a,b],components:[]};
 for(const r of model.rooms)for(const p of Object.values(r.walls))Object.assign(p,{u:2.5,thickness:.2});
 a.walls.n0.uProvenance='estimated';b.walls.n0.u=0;b.walls.e0.u=1.5;
 const vor=clone(model),plan=V.herkunftsVorschau(model,C);
 assert.deepEqual(clone(model),vor);
 const innen=plan.treffer.find(x=>x.ids.length===2),aussen=plan.treffer.find(x=>x.ids.length===1&&x.ids[0][0]==='source-b'&&x.ids[0][1]==='e0');
 assert.ok(innen&&aussen);assert.ok(!plan.treffer.some(x=>x.ids.some(([r,w])=>w==='n0')));
 assert.equal(V.herkunftsVorschau(model,C,{r:a,w:w(a,'e0')}).treffer[0].id,innen.id);
 V.herkunftAnwenden(model,[{id:innen.id,provenance:'confirmed'},{id:aussen.id,provenance:'manufacturer'}],C);
 assert.equal(model.version,13);assert.equal(C.requiredProjectVersion(model),13);assert.equal(C.validiereFensterWertMethode(model),'legacy');
 assert.equal(model.rooms[0].walls.e0.uProvenance,'confirmed');assert.equal(model.rooms[1].walls.w0.uProvenance,'confirmed');
 assert.equal(model.rooms[1].walls.e0.uProvenance,'manufacturer');assert.equal(model.rooms[0].walls.n0.uProvenance,'estimated');
 assert.equal(model.wallGroups,undefined);assert.equal(C.geometrySignature(model),C.geometrySignature(vor));const ergebnisse=m=>clone(C.calc(m).rooms.map(({load,heatBalance,details})=>({load,heatBalance,details:details.map(({id,q,u,area,ref})=>({id,q,u,area,ref}))})));assert.deepEqual(ergebnisse(model),ergebnisse(vor));
 const locked=clone(vor);locked.rooms[1].review={geometry:true,objects:true,thermal:true};const lv=clone(locked);
 assert.throws(()=>V.herkunftAnwenden(locked,[{id:innen.id,provenance:'confirmed'}],C));assert.deepEqual(locked,lv);
 const conflict=clone(vor);conflict.rooms[1].walls.w0.u=3;assert.ok(V.herkunftsVorschau(conflict,C).ausgelassen.some(x=>x.ids.length===2&&x.grund.includes('abweichende')));
 for(const mutate of [m=>m.version=12,m=>m.rooms[0].walls.e0.u=0,m=>m.rooms[0].walls.e0.uConstruction={},m=>m.rooms[0].walls.e0.wallGroup='invalid']){const invalid=clone(model);mutate(invalid);assert.throws(()=>C.assertWallGroups(invalid));}
 C.setWallProperty(model,model.rooms[0],w(model.rooms[0],'e0'),'u',3);assert.ok(!model.rooms[0].walls.e0.uProvenance&&!model.rooms[1].walls.w0.uProvenance);
 console.log('PASS provenance review uses physical wall faces without new relationships, independent format 13, preserves heat and geometry, rejects locks/conflict, invalidation on U change.');
}

// Validation reads geometry exactly once per room, even with many group members.
// Instrument the actual kernel function without changing production exports.
{
 const source=fs.readFileSync('core.js','utf8'),instrumented=Function('let aufrufe=0;'+source.replace('function geometry(room){','function geometry(room){aufrufe++;')+';return {C:Core,reset:()=>aufrufe=0,count:()=>aufrufe}')(),kern=instrumented.C;
 const model=kern.initial();model.version=6;model.components=[];model.rooms=Array.from({length:12},(_,i)=>{const r=kern.freshRoom('Neutral '+i,4*i,0,4,3);r.id='r'+i;for(const w of kern.geometry(r).walls)r.walls[w.id]={u:1.5,boundary:'outside',neighborT:20,wallGroup:'wg-neutral'};return r;});model.wallGroups=[{id:'wg-neutral',name:'Neutral',u:1.5}];
 const vor=clone(model);instrumented.reset();kern.assertWallGroups(model);assert.equal(instrumented.count(),12);assert.deepEqual(model,vor);
 // A new validation must not reuse stale geometry or hide invalid shared faces.
 model.rooms[1].walls.w0.u=1.6;assert.throws(()=>kern.assertWallGroups(model),/abweichenden U-Wert|weicht vom Gruppenwert/);
 model.rooms[1].walls.w0.u=1.5;model.rooms[1].walls.w0.wallGroup='wg-other';model.wallGroups.push({id:'wg-other',name:'Neutral 2',u:1.5});assert.throws(()=>kern.assertWallGroups(model),/verschiedenen Wandgruppen/);
 model.rooms[1].rects[0][0]=4.6;instrumented.reset();kern.assertWallGroups(model);assert.equal(instrumented.count(),12);
 console.log('PASS group validation: 12 room geometries for 48 members, fresh context after change, consistent conflicts and read-only input.');
}
