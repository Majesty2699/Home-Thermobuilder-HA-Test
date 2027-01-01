const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;'+fs.readFileSync('src/fachlogik/waerme/wanddicken-vorgaben.js','utf8')+';this.V=WanddickenVorgaben;',ctx);const C=ctx.C,V=ctx.V;
const cp=x=>JSON.parse(JSON.stringify(x));
function fixture(){const m=C.initial(),r=m.rooms[0];r.confirmed=true;m.version=12;m.components=[];for(const w of C.geometry(r).walls)C.setWallProperty(m,r,w,'thickness',w.id==='n0'?.1:.12);r.walls.s0.u=2.2;r.walls.s0.uProvenance='measured';const other=C.freshRoom('Neutral neighbor',8,8,2,2);other.id='neutral-other';other.review={geometry:true,objects:true,thermal:true};m.rooms.push(other);return m;}
const m=fixture(),old=cp(m),rows=[{kind:'outside',mm:100,u:2.8}];
let plan=V.vorschau(m,rows,C,{bestand:true});assert.deepEqual(cp(m),old);assert.ok(plan.treffer.some(x=>x.wand==='n0'&&x.u===2.8));assert.ok(plan.treffer.some(x=>x.wand==='e0'&&x.u===0));assert.ok(plan.geschuetzt.some(x=>x.wand==='s0'));assert.ok(plan.geschuetzt.some(x=>x.raum==='neutral-other'));
V.anwenden(m,rows,C,{bestand:true});assert.equal(m.rooms[0].walls.n0.u,2.8);assert.equal(m.rooms[0].walls.e0.u,0);assert.equal(m.rooms[0].walls.s0.u,2.2);assert.equal(m.rooms[0].walls.n0.wallGroup,'wg-standard-dicke-outside-100');assert.deepEqual(cp(m.rooms[1]),old.rooms[1]);C.assertWallGroups(m);assert.deepEqual(cp(V.vorlagen(m)),rows);
let prior=cp(m);C.setWallProperty(m,m.rooms[0],C.geometry(m.rooms[0]).walls.find(w=>w.id==='n0'),'thickness',.12);V.nachGeometrie(m,prior,C);assert.equal(m.rooms[0].walls.n0.u,0);assert.equal(m.rooms[0].walls.n0.wallGroup,C.wanddickenOffenId);
V.anwenden(m,[{kind:'outside',mm:120,u:2.3}],C,{bestand:false});assert.equal(m.rooms[0].walls.n0.u,2.3);assert.equal(m.rooms[0].walls.s0.u,2.2);assert.ok(!m.wallGroups.some(g=>g.id==='wg-standard-dicke-outside-100'));C.assertWallGroups(m);
const m2=C.initial(),r=m2.rooms[0];m2.components=[];m2.version=12;const b=C.freshRoom('Neutral angrenzend',4.1,0,3,3);b.id='b';m2.rooms.push(b);C.setWallProperty(m2,r,C.geometry(r).walls.find(w=>w.id==='e0'),'thickness',.1);V.anwenden(m2,[{kind:'inside',mm:100,u:3.3}],C,{bestand:true});assert.equal(r.id,'demo');assert.equal(m2.rooms[0].walls.e0.u,3.3);assert.equal(m2.rooms[1].walls.w0.u,3.3);assert.equal(m2.rooms[0].walls.e0.wallGroup,m2.rooms[1].walls.w0.wallGroup);C.assertWallGroups(m2);
const noch=cp(m2);m2.rooms[1].review={geometry:true,objects:true,thermal:true};const locked=cp(m2);assert.throws(()=>V.anwenden(m2,[{kind:'inside',mm:100,u:3.4}],C,{bestand:true}),/gesperrt/i);assert.deepEqual(cp(m2),locked);assert.throws(()=>V.anwenden(m,[{kind:'outside',mm:100,u:2.8},{kind:'outside',mm:100,u:2.9}],C),/doppelt/i);
console.log('PASS exact thickness templates, zero unmatched, shared-wall consistency, immutable preview, locked and measured values protected, reallocation after geometry and template changes.');

// A large preview must not recompute the same room geometry for each physical-wall query.
{const neutral=C.initial();neutral.components=[];neutral.rooms=Array.from({length:8},(_,i)=>{const r=C.freshRoom('Neutral '+i,i*6,0,4,3);r.id='r'+i;for(const w of C.geometry(r).walls)r.walls[w.id]={u:0,boundary:'outside',neighborT:20,thickness:.1};return r;});const original=cp(neutral);let reads=0;
 const geo=r=>{reads++;return C.geometry(r);};const vorherCore={...C,berechnungsKontext:model=>({geometrie:geo,kontakte:(r,w)=>C.wallContacts(model,r,w,geo)})};const vorherPlan=V.vorschau(neutral,rows,vorherCore,{bestand:true});const vorher=reads;reads=0;
 const nachherCore={...C,berechnungsKontext:model=>C.berechnungsKontext(model,geo)};const nachher=V.vorschau(neutral,rows,nachherCore,{bestand:true});assert.deepEqual(cp(nachher),cp(vorherPlan));assert.deepEqual(cp(neutral),original);assert.equal(reads,8);assert.ok(vorher>reads*10);console.log('Wall preset preview geometry reads: '+vorher+' -> '+reads+'; same 32 physical wall choices, no model changes.');}


// A one-millimetre manufacturing/measurement deviation is a nominal match,
// not a geometry correction. Competing templates remain explicitly unresolved.
{
 const model=C.initial(),r=model.rooms[0];model.version=12;model.components=[];
 for(const w of C.geometry(r).walls)r.walls[w.id]={u:0,boundary:'outside',neighborT:20,thickness:{n0:.199,e0:.200,s0:.201,w0:.202}[w.id]};
 const vor=cp(model),rows=[{kind:'outside',mm:200,u:2.88}],plan=V.vorschau(model,rows,C,{bestand:true});
 assert.deepEqual(cp(model),vor);assert.equal(plan.treffer.filter(x=>x.u===2.88).length,3);assert.equal(plan.treffer.find(x=>x.wand==='n0').nennmass,200);assert.equal(plan.treffer.find(x=>x.wand==='w0').u,0);
 const ambiguous=V.vorschau(model,[...rows,{kind:'outside',mm:199,u:2.9}],C,{bestand:true});
 assert.equal(ambiguous.treffer.find(x=>x.wand==='n0').u,0);assert.match(ambiguous.treffer.find(x=>x.wand==='e0').grund,/Mehrere passende/);
 V.anwenden(model,rows,C,{bestand:true});assert.equal(C.geometrySignature(model),C.geometrySignature(vor));assert.equal(model.rooms[0].walls.n0.thickness,.199);assert.equal(model.rooms[0].walls.s0.thickness,.201);
 const locked=cp(model);locked.rooms[0].review={geometry:true,objects:true,thermal:true};const lv=cp(locked);assert.throws(()=>V.anwenden(locked,[{kind:'outside',mm:200,u:2.9}],C),/gesperrt/i);assert.deepEqual(cp(locked),lv);
 console.log('PASS 199/200/201 mm uniquely match nominal 200, 202 stays open, ambiguous templates and locks protected, no geometry change.');
}

const materialFixture=(()=>{
 const model=C.initial(),r=model.rooms[0];model.version=12;model.components=[];
 for(const w of C.geometry(r).walls)r.walls[w.id]={u:0,boundary:'outside',neighborT:20,thickness:w.id==='n0'?.25:.2};
 const alt=cp(model),material={name:'Neutraler Beton',lambda:2.3,provenance:'estimated'},rows=[{kind:'outside',mm:250,material},{kind:'outside',mm:200,u:1.9}];
 assert.deepEqual(cp(V.erfasseWanddicken(model,C)),[{kind:'outside',mm:200,anzahl:3},{kind:'outside',mm:250,anzahl:1}]);assert.deepEqual(cp(model),alt);
 const plan=V.vorschau(model,rows,C,{bestand:true}),u=C.wanddickenMaterialU('outside',250,material);assert.ok(Math.abs(u-1/(.13+.25/2.3+.04))<5e-7);
 assert.equal(plan.treffer.find(x=>x.wand==='n0').u,u);assert.match(plan.treffer.find(x=>x.wand==='n0').grund,/geschätzt/);assert.deepEqual(cp(model),alt);
 V.anwenden(model,rows,C,{bestand:true});assert.equal(model.version,13);assert.equal(C.validiereFensterWertMethode(model),'legacy');assert.equal(C.geometrySignature(model),C.geometrySignature(alt));assert.equal(model.rooms[0].walls.n0.u,u);assert.equal(model.rooms[0].walls.e0.u,1.9);
 const group=model.wallGroups.find(g=>g.id==='wg-standard-dicke-outside-250');assert.deepEqual(cp(group.material),material);assert.deepEqual(cp(V.vorlagen(model).find(x=>x.mm===250)),{kind:'outside',mm:250,u,material});
 const lock=cp(model);lock.rooms[0].review={geometry:true,objects:true,thermal:true};const lv=cp(lock);
 assert.throws(()=>V.anwenden(lock,[{kind:'outside',mm:250,material:{...material,provenance:'derived'}},rows[1]],C),/gesperrt/i);assert.deepEqual(lock,lv);
 const other=cp(lock);other.wallGroups.find(g=>g.id===group.id).material.provenance='derived';assert.throws(()=>C.assertRoomReviewLocks(other,lock),/Wärmedaten/);
 for(const aendern of [m=>m.version=12,m=>m.wallGroups.find(g=>g.id===group.id).material.lambda=3,m=>m.wallGroups.find(g=>g.id===group.id).material.name=' ',m=>m.wallGroups.find(g=>g.id===group.id).material.provenance='measured']){const fehler=cp(model);aendern(fehler);assert.throws(()=>C.assertWallGroups(fehler));}
 assert.throws(()=>V.anwenden(model,[{kind:'outside',mm:250,material:{...material,lambda:0}}],C));assert.deepEqual(cp(model.rooms[0].walls.n0),cp({u,boundary:'outside',neighborT:20,thickness:.25,wallGroup:group.id}));
 console.log('PASS detected recorded thicknesses, direct or material-derived U, explicit source, nominal calculation, lock same-U provenance, strict validation and unchanged geometry.');
 return model;
})();
if(process.argv.includes('--fixture'))process.stdout.write(JSON.stringify({materialFixture,model:noch,issues:Object.fromEntries(noch.rooms.map(r=>[r.id,C.roomThermalIssues(noch,r)]))}));
