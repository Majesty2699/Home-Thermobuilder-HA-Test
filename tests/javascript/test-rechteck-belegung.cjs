/* #141: Count actual rectangle-union occupancy predicates without adding a production hook. */
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const source=fs.readFileSync('core.js','utf8'),markierung='const inside=(x,y)=>';
assert.equal(source.split(markierung).length,2,'instrument exactly the rectangle occupancy predicate');
const context=vm.createContext({insideCalls:0});
vm.runInContext(source.replace(markierung,markierung+'(++globalThis.insideCalls,0)||')+';globalThis.C=Core;',context);
const C=context.C;
const faelle=[Array.from({length:30},(_,i)=>[i*.1,i*.1,5,5]),[[0,0,4,3]],[[0,0,4,3],[2,3,2,1]],[[0,0,4,3],[1,1,3,3]],[[0,0,4,1],[0,3,4,1],[0,1,1,2],[3,1,1,2]],[[-2,-3,4,1],[-1,-2,2,2]],[[0,0,1.001,2],[1.001,0,1.002,2]],[[0,0,1,1],[2,2,1,1]],[[0,0,1,1],[1,1,1,1]],[[0,0,1,1],[1,0,1,1]]];
const erwarteteAufrufe=[3481,1,4,6,9,6,2,9,4,2],ergebnisse=[];
for(const [index,rects] of faelle.entries()){
 const raum={id:'neutral',rects},vorher=JSON.stringify(raum);context.insideCalls=0;
 const geometrie=C.geometry(raum);ergebnisse.push(JSON.stringify(geometrie));
 assert.equal(context.insideCalls,erwarteteAufrufe[index],`fixture ${index}: exactly one call per independent cell`);
 assert.equal(JSON.stringify(raum),vorher);
 if(index===0){assert.equal(geometrie.cells.length,2611);assert.equal(geometrie.walls.length,120);assert.equal(geometrie.area,53.71);}
}
// Captured before the correction, from 353a528, using the same ten complete geometry JSONs.
assert.equal(crypto.createHash('sha256').update(JSON.stringify(ergebnisse)).digest('hex'),'bc2e948c67ea04091163219bdd8c7ba96145aa3c9897f585ccdf2bd36bd4764f');
const raum={id:'neutral',rects:[[0,0,2,2]]};assert.equal(C.geometry(raum).area,4);raum.rects[0][2]=3;assert.equal(C.geometry(raum).area,6);
console.log('PASS rectangle occupancy: 13,805 -> 3,481 calls; ten exact geometry JSONs identical incl. holes/disconnected/touching parts; no stale cache after edit.');
