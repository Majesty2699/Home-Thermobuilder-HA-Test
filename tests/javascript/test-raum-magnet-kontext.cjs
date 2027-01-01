const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
// Count actual geometry construction, not calls to a public wrapper.
const quelle=fs.readFileSync('core.js','utf8'),suchtext='function geometry(room){';
assert.equal(quelle.split(suchtext).length,2);
const ctx=vm.createContext({aufrufe:0});vm.runInContext(quelle.replace(suchtext,suchtext+'globalThis.aufrufe++;')+';this.C=Core;',ctx);
const C=ctx.C,room=(id,x,y,w=3,d=3)=>({...C.freshRoom(id,x,y,w,d),id,confirmed:true}),fixture=(rooms,outdoorAreas=[])=>({...C.initial(),rooms,components:[],outdoorAreas});
function messen(model,raum,operation,args){const original=JSON.stringify(model),raumOriginal=JSON.stringify(raum);ctx.aufrufe=0;const result=C[operation](model,raum,...args),aufrufe=ctx.aufrufe;assert.equal(JSON.stringify(model),original);assert.equal(JSON.stringify(raum),raumOriginal);return {result,aufrufe};}
const weit=fixture(Array.from({length:50},(_,i)=>room('r'+i,i*10,i*11)));
const verb=messen(weit,weit.rooms[0],'roomConnections',[1.5,null,0]);assert.equal(verb.result.length,0);assert.equal(verb.aufrufe,50);
const frei=messen(weit,weit.rooms[0],'snapRoom',[true,0]);assert.equal(frei.result.blocked,false);assert.equal(frei.result.guide,'');assert.equal(frei.result.room,weit.rooms[0]);assert.equal(frei.aufrufe,50);
// An in-place edit in between evaluations must never reuse the previous geometry.
weit.rooms[1].rects=[[3.2,0,3,3]];const frisch=messen(weit,weit.rooms[0],'snapRoom',[true,0]);assert.equal(frisch.result.to,'r1');assert.equal(frisch.result.room.rects[0][0],.2);
const a=room('a',0,.023,4,3),b=room('b',4.2,.05,3,2);a.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.135};
let model=fixture([a,b]);const verbunden=messen(model,b,'snapRoom',[true,.05,.15,[0,.012]]);
assert.equal(verbunden.result.room.rects[0][0],4.135);assert.equal(verbunden.result.room.rects[0][1],.023);assert.equal(verbunden.result.gap,.135);assert.match(verbunden.result.guide,/Wandflucht/);assert.ok(verbunden.aufrufe<=8);
// A different thickness lock disallows the same physical candidate. Existing
// overlap validation against an outdoor polygon remains independent of magnet.
a.walls.e0.constraints={thickness:.18};assert.equal(C.roomConnections(model,b,1.5,'w0',.15).length,0);delete a.walls.e0.constraints;
const balkon={id:'outdoor-fix',type:'balcony',name:'Neutral',points:[[4.135,0],[4.2,0],[4.2,2.05],[4.135,2.05]]};model=fixture([a,b],[balkon]);const blockiert=messen(model,b,'roomConnections',[1.5,'w0',.15]);assert.equal(blockiert.result.length,0);
console.log('PASS Raum-Magnet: 50 entfernte Räume, 50 Geometrien für roomConnections und snapRoom; physische Wandflucht höchstens 8; frischer Edit, Maßsperre, Außenflächen und Mutation geprüft.');
