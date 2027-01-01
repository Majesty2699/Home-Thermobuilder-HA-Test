const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const quelle=fs.readFileSync('core.js','utf8'),instrumentiert=quelle.replace('function wandAbschnitteBerechnen(model,r,w,kontext=null){','function wandAbschnitteBerechnen(model,r,w,kontext=null){globalThis.abschnittAufrufe++;').replace('function wandEigenschaftenBerechnen(model,r,w,kontext=null){','function wandEigenschaftenBerechnen(model,r,w,kontext=null){globalThis.wertAufrufe++;').replace('function wandOeffnungenBerechnen(model,r,w,section,geometryOnly=false,kontext=null){','function wandOeffnungenBerechnen(model,r,w,section,geometryOnly=false,kontext=null){globalThis.oeffnungsAufrufe++;');
assert.notEqual(quelle,instrumentiert);
const ctx=vm.createContext({console,Math,abschnittAufrufe:0,wertAufrufe:0,oeffnungsAufrufe:0});vm.runInContext(instrumentiert+';this.C=Core;',ctx);
const C=ctx.C,m=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick.json','utf8')),result=C.calc(m),numWaende=m.rooms.reduce((n,r)=>n+C.geometry(r).walls.length,0);
const vor=JSON.stringify(m),sammle=(result,options={})=>{ctx.abschnittAufrufe=ctx.wertAufrufe=0;const surfaces=[];C.isoFlaechen(m,result,{}, {dashboard:true,cut:false,outside:true,...options,onSurface:s=>surfaces.push(s)});return surfaces;};
const a=sammle(result);assert.equal(ctx.abschnittAufrufe,numWaende);assert.ok(ctx.wertAufrufe<=numWaende);assert.ok(a.length>0);assert.equal(JSON.stringify(m),vor);
const b=sammle(result);assert.equal(JSON.stringify(a),JSON.stringify(b));
const c=m.components.find(c=>c.type==='window');c.width/=2;const resultNeu=C.calc(m),neu=sammle(resultNeu);assert.notEqual(JSON.stringify(a),JSON.stringify(neu));assert.equal(ctx.abschnittAufrufe,numWaende);assert.ok(ctx.wertAufrufe<=numWaende);
console.log('PASS physical wall sections once per wall and wall properties at most once per wall; exact repeat render, new opening dimensions seen immediately, no input mutation.');

// One wall has residual area, an opening and a material patch. All three
// arrows reuse its wall properties rather than rebuilding the contact index.
const neutral=C.initial();neutral.rooms[0].walls.n0={u:1,boundary:'outside',neighborT:20,patches:[{x:0,y:0,width:.5,height:.5,u:.8,name:"Neutral"}]};const nr=C.calc(neutral),vorher=JSON.stringify(nr);ctx.wertAufrufe=ctx.oeffnungsAufrufe=0;
const pfeile=C.heatFlowArrows(neutral,nr);assert.ok(pfeile.filter(x=>x.wall==='n0').length>=3);assert.equal(ctx.wertAufrufe,4,'each exterior wall properties once despite many arrow details');assert.equal(JSON.stringify(nr),vorher);
const raumA=C.freshRoom('Neutral A',0,0,4,4),raumB=C.freshRoom('Neutral B',4.3,1,3,2);raumA.id='neutral-a';raumB.id='neutral-b';raumA.temp=24;raumB.temp=17;const gemeinsam={...C.initial(),rooms:[raumA,raumB],components:[{id:'neutral-door',room:raumB.id,wall:'w0',type:'door',width:1,height:2,sill:0,offset:.5,u:2,confirmed:true}]};for(const r of gemeinsam.rooms)for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.3};
const gr=C.calc(gemeinsam);ctx.oeffnungsAufrufe=0;const gesamt=C.heatFlowArrows(gemeinsam,gr,{room:raumA.id});assert.ok(gesamt.some(x=>x.component==='neutral-door'));assert.equal(ctx.oeffnungsAufrufe,3,'each of three wall sections once, shared section reused for wall plus door');
ctx.wertAufrufe=0;const artefakt=C.isoFlaechen(neutral,nr,{}, {cut:false,outside:false,arrows:true,onHeatArrow:()=>{},onSurface:()=>{}});assert.ok(ctx.wertAufrufe<=4,'3D wall faces and arrows share the wall property index');
console.log('PASS arrow projection: wall properties once per exterior wall, shared opening bounds once, 3D surfaces reuse the same index, no mutation.');

// Calculation and its room review share the same short-lived wall projection.
// Count actual computations; public getter calls are deliberately not counted.
ctx.abschnittAufrufe=ctx.wertAufrufe=ctx.oeffnungsAufrufe=0;
const vorherModell=JSON.stringify(m),berechnung=C.calc(m);
assert.equal(ctx.abschnittAufrufe,numWaende,'calculation and review share one wall section calculation per wall');
assert.equal(ctx.wertAufrufe,numWaende);
assert.equal(JSON.stringify(m),vorherModell);
assert.equal(JSON.stringify(berechnung),JSON.stringify(C.calc(m)));
const k=C.berechnungsKontext(gemeinsam),wandA=k.geometrie(raumA).walls.find(w=>w.id==='e0');
const teile=k.abschnitte(raumA,wandA);
assert.equal(teile,k.abschnitte(raumA,wandA));
assert.equal(JSON.stringify(teile),JSON.stringify(C.wallSections(gemeinsam,raumA,wandA)));
gemeinsam.components.push({id:'neutral-door-opposite',room:raumA.id,wall:'e0',type:'door',width:1,height:2,sill:0,offset:1.5,u:3,confirmed:true});
// A new context is mandatory after any edit, including unchanged wall IDs.
const kNeu=C.berechnungsKontext(gemeinsam),wandNeu=kNeu.geometrie(raumA).walls.find(w=>w.id==='e0'),kontaktNeu=kNeu.abschnitte(raumA,wandNeu).find(s=>s.contact);
const geometrieOeffnungen=kNeu.oeffnungen(raumA,wandNeu,kontaktNeu,true),thermischeOeffnungen=kNeu.oeffnungen(raumA,wandNeu,kontaktNeu,false);
assert.equal(geometrieOeffnungen.conflict,false);
assert.equal(thermischeOeffnungen.conflict,true,'equal geometry is not equal thermal data');
assert.equal(geometrieOeffnungen.openings.length,1);assert.equal(thermischeOeffnungen.openings.length,2);
assert.strictEqual(kNeu.oeffnungen(raumA,wandNeu,kontaktNeu,false),thermischeOeffnungen);
assert.strictEqual(kNeu.oeffnungen(raumA,wandNeu,kontaktNeu,true),geometrieOeffnungen);
console.log('PASS calculation and review reuse physical sections, separate geometry/thermal opening projections, fresh context after edits.');
