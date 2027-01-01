const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
// Instrument the actual geometry and collision-area calculations in the core.
let quelle=fs.readFileSync('core.js','utf8');const geo='function geometry(room){',paar=/const overlapArea=\(a,b\)=>([^\n;]+);/;
assert.equal(quelle.split(geo).length,2);assert.ok(paar.test(quelle));
quelle=quelle.replace(geo,geo+'globalThis.geometrie++;').replace(paar,'const overlapArea=(a,b)=>(globalThis.paare++,$1);');
const ctx=vm.createContext({geometrie:0,paare:0});vm.runInContext(quelle+';this.C=Core;',ctx);
const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x)),room=(id,x,y,w=10,d=4)=>({...C.freshRoom(id,x,y,w,d),id,confirmed:true});
function fixture(n){const rooms=Array.from({length:n},(_,i)=>room('r'+i,i*20,i*20)),components=rooms.flatMap(r=>Array.from({length:5},(_,i)=>({id:r.id+'-c'+i,room:r.id,wall:'n0',type:'window',offset:i*1.6+.5,width:1,height:1,sill:1,u:1.3,confirmed:true})));return {...C.initial(),rooms,components};}
function pruefen(nachher,vorher,ids,fehler){const a=JSON.stringify(nachher),b=JSON.stringify(vorher);ctx.geometrie=ctx.paare=0;const aktion=()=>C.assertComponentEdits(nachher,vorher,ids);if(fehler)assert.throws(aktion,fehler);else assert.doesNotThrow(aktion);assert.equal(JSON.stringify(nachher),a);assert.equal(JSON.stringify(vorher),b);return {geometrie:ctx.geometrie,paare:ctx.paare};}
let m=fixture(20),vor=clone(m);assert.deepEqual(pruefen(m,vor,m.components.map(c=>c.id)),{geometrie:40,paare:800});
// Moving room/wall ownership must compare the old pair in its old state, not
// inherit an old collision allowance from an unrelated pair in the new room.
vor=fixture(2);vor.components[1].offset=.8;m=clone(vor);pruefen(m,vor,[m.components[0].id,m.components[1].id]); // unchanged imported overlap
m.components[0].width=1.2;pruefen(m,vor,[m.components[0].id],/überlappen/);
m.components[0].wall='s0';pruefen(m,vor,[m.components[0].id]); // old-only overlap disappears
m.components[0].room='r1';m.components[0].wall='n0';pruefen(m,vor,[m.components[0].id],/überlappen/);
m.components[0].wall='s0';pruefen(m,vor,[m.components[0].id]);
m.components[0].wall='invalid';pruefen(m,vor,[m.components[0].id],/Bauteil passt nicht in die Wand/);
// An exterior shutter at the same projection is intentionally independent;
// changing its construction to an integral shutter must reject the new overlap.
vor=fixture(1);m=clone(vor);Object.assign(m.components[1],{type:'shutter',shutterVariant:'vorbau',offset:.5});pruefen(m,vor,[m.components[1].id]);m.components[1].shutterVariant='aufsatz';pruefen(m,vor,[m.components[1].id],/überlappen/);
// Opposite-side junction collision is still checked using the actual geometry.
const a=room('host',0,0,6,4),b=room('counter',1,4.15,3,3);a.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.15};b.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.15};b.walls.w0={u:.8,boundary:'outside',neighborT:20,thickness:.2};b.walls.e0={u:.8,boundary:'outside',neighborT:20,thickness:.25};
vor={...C.initial(),rooms:[a,b],components:[{id:'door-protect',room:a.id,wall:'s0',type:'door',offset:2,width:1,height:2,sill:0,u:2}]};m=clone(vor);m.components[0].offset=3.25;pruefen(m,vor,['door-protect'],/Trennwand/);
// Trapezoidal radiator collisions must not be discarded by the opening index.
const trapez=room('angled',0,0);trapez.points=[[0,0],[4,0],[3,3],[1,3]];delete trapez.rects;const w=C.geometry(trapez).walls.find(w=>w.a[1]===0&&w.b[1]===0);
vor={...C.initial(),rooms:[trapez],components:[{id:'radiator',room:'angled',wall:w.id,type:'radiator',offset:1.5,width:1,height:.6,sill:.15,visualDepth:.2,visualWallOffset:.3,u:0,qn:1000,n:1.3,confirmed:false}]};m=clone(vor);m.components[0].offset=0;pruefen(m,vor,['radiator'],/Heizkörper kollidiert/);m.components[0].offset=.14;pruefen(m,vor,['radiator']);
console.log('PASS Bauteilprüfung: 20 Räume/100 Öffnungen, 40 Geometrien und 800 Paarberechnungen; Alt-Konflikt, Eigentümer-/Wandwechsel, Bauart, physischer Anschluss und Heizkörper getrennt geprüft.');
