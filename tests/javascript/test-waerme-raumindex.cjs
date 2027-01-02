const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const quelle=fs.readFileSync('core.js','utf8');
const instrumentiert=quelle.replace('model.rooms.map(raum=>[raum.id,raum])','model.rooms.map(raum=>(globalThis.raumEintraege++,[raum.id,raum]))').replace('(model.thermalZones??[]).map(zone=>[zone.id,zone])','(model.thermalZones??[]).map(zone=>(globalThis.referenzEintraege++,[zone.id,zone]))');
assert.notEqual(quelle,instrumentiert);
const ctx=vm.createContext({raumEintraege:0,referenzEintraege:0});vm.runInContext(instrumentiert+';this.C=Core;',ctx);const C=ctx.C;
const m={...C.initial(),version:12,rooms:[],components:[],thermalZones:[{id:'ref-neutral',name:'Neutral',mode:'fixed',temp:15,actual:17}]};
for(let i=0;i<50;i++){
 const r=C.freshRoom('Neutral '+i,5*(i%10),4*Math.floor(i/10),4,3);
 r.id='neutral-'+i;r.confirmed=true;r.review={geometry:true,objects:true,thermal:true,noRadiator:true};
 for(const w of C.geometry(r).walls)C.setWallProperty(m,r,w,'u',1);
 m.rooms.push(r);
}
const before=JSON.stringify(m),r=C.calc(m);assert.equal(r.rooms.filter(x=>x.thermalReview.released).length,50);assert.equal(r.total,63900);
assert.equal(ctx.raumEintraege,50);assert.equal(ctx.referenzEintraege,0);
assert.equal(JSON.stringify(m),before);
const k=C.berechnungsKontext(m);assert.equal(k.raumNachId('neutral-0'),m.rooms[0]);assert.equal(k.raumNachId('fehlend'),undefined);assert.equal(k.referenzNachId('ref-neutral'),m.thermalZones[0]);assert.equal(k.referenzNachId('fehlend'),undefined);assert.equal(ctx.raumEintraege,100);assert.equal(ctx.referenzEintraege,1);
m.rooms[0].id='neutral-neu';const neu=C.berechnungsKontext(m);assert.equal(neu.raumNachId('neutral-0'),undefined);assert.equal(neu.raumNachId('neutral-neu'),m.rooms[0]);assert.equal(ctx.raumEintraege,150);
console.log('PASS 50-room thermal review: 50 index entries vs previous 10,000 room.find predicates + 2,500 room-map entries; 63,900 W exact; fresh context after edit.');
