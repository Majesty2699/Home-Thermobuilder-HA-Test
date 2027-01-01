const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
let quelle=fs.readFileSync('core.js','utf8');for(const [f,k] of [['geometry(room)','geometrie'],['wallContacts(model,r,w,geometrieLesen=geometry)','kontakte'],['wandEigenschaftenBerechnen(model,r,w,kontext=null)','eigenschaften']]){
 const suchtext='function '+f+'{';assert.equal(quelle.split(suchtext).length,2,f);quelle=quelle.replace(suchtext,suchtext+'globalThis.zaehler.'+k+'++;');
}
const ctx=vm.createContext({zaehler:{geometrie:0,kontakte:0,eigenschaften:0}});vm.runInContext(quelle+';this.C=Core;',ctx);
const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x)),modell={...C.initial(),version:12,rooms:[],components:[],geometryLocked:true};
for(let i=0;i<12;i++){
 const r=C.freshRoom('Neutral '+i,4.2*(i%4),3.2*Math.floor(i/4),4,3);r.id='neutral-'+i;r.confirmed=true;
 for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.2,constraints:{length:w.len,thickness:.2}};
 modell.rooms.push(r);for(let n=0;n<2;n++)modell.components.push({id:`c-${i}-${n}`,room:r.id,wall:'n0',type:'window',offset:.2+n*1.5,width:1,height:1,sill:1,u:1.2,confirmed:true,distanceConstraints:{width:1}});
}
function messen(m,methode,alt){for(const k of Object.keys(ctx.zaehler))ctx.zaehler[k]=0;const vor=JSON.stringify(m);const wert=C[methode](m,alt);assert.equal(JSON.stringify(m),vor);return {wert,zaehler:{...ctx.zaehler}};}
const signatur=messen(modell,'geometrySignature');assert.deepEqual(signatur.zaehler,{geometrie:12,kontakte:48,eigenschaften:48});
assert.deepEqual(messen(modell,'assertConstraints').zaehler,signatur.zaehler);
assert.deepEqual(messen(modell,'assertGeometryLock',modell).zaehler,{geometrie:24,kontakte:96,eigenschaften:96});
const thermo=clone(modell);thermo.rooms[0].walls.n0.u=2;assert.equal(C.geometrySignature(thermo),signatur.wert);C.assertGeometryLock(thermo,modell);C.assertConstraints(thermo);
const dicke=clone(modell);dicke.rooms[0].walls.n0.thickness=.21;assert.notEqual(C.geometrySignature(dicke),signatur.wert);assert.throws(()=>C.assertGeometryLock(dicke,modell),/Grundriss gesperrt/);assert.throws(()=>C.assertConstraints(dicke),/Wandstärke/);
const lage=clone(modell);lage.rooms[0].rects[0][0]+=.01;assert.throws(()=>C.assertGeometryLock(lage,modell),/Grundriss gesperrt/);
const objekt=clone(modell);objekt.components[3].width=.87;assert.equal(C.geometrySignature(objekt),signatur.wert);C.assertGeometryLock(objekt,modell);assert.throws(()=>C.assertConstraints(objekt),/Bauteilbreite/);
console.log('PASS geometry and measure locks: 12 room geometries and 48 wall contacts per candidate; equivalent checks, fresh after edits, no mutation.');
