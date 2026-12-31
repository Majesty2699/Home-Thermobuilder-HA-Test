const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const quelle=fs.readFileSync('core.js','utf8'),instrumentiert=quelle.replace('function geometry(room){','function geometry(room){globalThis.geometrieAufrufe++;').replace('function wallContacts(model,r,w,geometrieLesen=geometry){','function wallContacts(model,r,w,geometrieLesen=geometry){globalThis.kontaktAufrufe++;');
assert.notEqual(quelle,instrumentiert);
const ctx=vm.createContext({console,Math,geometrieAufrufe:0,kontaktAufrufe:0});vm.runInContext(instrumentiert+';this.C=Core;',ctx);
const C=ctx.C,haus=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json','utf8')),fertig=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick.json','utf8'));
const clone=m=>JSON.parse(JSON.stringify(m)),reset=()=>{ctx.geometrieAufrufe=ctx.kontaktAufrufe=0;};
for(const m of [haus,fertig]){
 const vorher=JSON.stringify(m),waende=m.rooms.reduce((n,r)=>n+C.geometry(r).walls.length,0);
 for(const [modus,live] of [['design',{}],['sim',{}],['live',{outside:3,temps:Object.fromEntries(m.rooms.map(r=>[r.id,r.temp]))}]]){
  reset();const result=C.calc(m,modus,live);assert.equal(ctx.geometrieAufrufe,m.rooms.length);assert.equal(ctx.kontaktAufrufe,waende);assert.equal(JSON.stringify(m),vorher);
  // Compare exact contact and section values against the independent, deliberately uncached public queries.
  for(const row of result.rooms)for(const d of row.details.filter(d=>d.section)){const abschnitte=C.wallSections(m,row.r,d.w),section=d.section;assert.equal(JSON.stringify(abschnitte.find(x=>x.lo===section.lo&&x.hi===section.hi&&x.z0===section.z0)),JSON.stringify(section));}
 }
}
const m=clone(fertig),before=C.calc(m);m.rooms[0].rects[0][0]+=.4;const after=C.calc(m);assert.notEqual(JSON.stringify(before.rooms[0].g),JSON.stringify(after.rooms[0].g));const neu=C.geometry(m.rooms[0]);assert.equal(JSON.stringify(after.rooms[0].g),JSON.stringify(neu));
const a=C.freshRoom('Neutral A',0,0,4,3),b=C.freshRoom('Neutral B',1,-2.15,2,2);a.id='a';b.id='b';a.walls.n0={u:1.2,boundary:'outside',neighborT:20,thickness:.15};b.walls.s0={u:1.2,boundary:'outside',neighborT:20,thickness:.15};const teil={...C.initial(),version:3,rooms:[a,b],components:[]};
assert.equal(C.wallContacts(teil,a,C.geometry(a).walls.find(w=>w.id==='n0')).length,1);const vorher=C.calc(teil);b.walls.s0.thickness=.2;const konflikt=C.calc(teil);assert.notEqual(JSON.stringify(vorher),JSON.stringify(konflikt));assert.ok(konflikt.rooms.some(r=>r.warnings.some(w=>w.includes('widersprüchlich'))));
console.log('PASS geometry once per room and wall contact once per wall in actual calculation; uncached section parity, no stale geometry/thickness on next call.');
