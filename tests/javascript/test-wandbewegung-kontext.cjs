const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
// Instrument the same geometry construction used by the interactive wall preview.
const quelle=fs.readFileSync('core.js','utf8'),suchtext='function geometry(room){';
assert.equal(quelle.split(suchtext).length,2);
const ctx=vm.createContext({aufrufe:0});vm.runInContext(quelle.replace(suchtext,suchtext+'globalThis.aufrufe++;')+';this.C=Core;',ctx);
const C=ctx.C,clone=x=>JSON.parse(JSON.stringify(x));
const room=(id,x,y,w=4,h=3)=>({...C.freshRoom(id,x,y,w,h),id,confirmed:true});
const fixture=rooms=>({...C.initial(),rooms,components:[]});
function messen(model,operation,...args){const vorher=JSON.stringify(model);ctx.aufrufe=0;const result=clone(C[operation](model,...args)),aufrufe=ctx.aufrufe;assert.equal(JSON.stringify(model),vorher,'preview must not mutate model');return {result,aufrufe};}
let m=fixture(Array.from({length:50},(_,i)=>room('r'+i,10*i,0)));
const frei=messen(m,'moveWall','r0','e0',.2,false);
assert.equal(frei.aufrufe,53); // Previous implementation built 101 geometries.
assert.deepEqual(frei.result,{ok:true,rid:'r0',rects:[[0,0,4.2,3]],walls:{},components:[],wid:'e0',neighbors:[]});
// A later edit to an existing room object must be seen by the next preview.
m.rooms[1].rects=[[4.1,0,4,3]];
assert.deepEqual(messen(m,'moveWall','r0','e0',.2,false).result,{ok:false,reason:'Wand würde einen anderen Raum überlappen.'});
m.rooms[1].kind='shaft';
assert.match(messen(m,'moveWall','r0','e0',.2,false).result.reason,/feste Referenzzone \(r1\)/);
// One partially shared wall, two linked opposing faces. Independent movement
// must reject the true collision; the linked preview must preserve all room shapes.
m=fixture([room('a',0,0,4,4),room('b',4,0,3,2),room('c',4,2,3,2)]);
const gemeinsam=messen(m,'moveWall','a','e0',.2,true).result;
assert.equal(gemeinsam.ok,true);assert.deepEqual(gemeinsam.rects,[[0,0,4.2,4]]);
assert.deepEqual(gemeinsam.neighbors.map(({rid,rects})=>({rid,rects})),[{rid:'b',rects:[[4.2,0,2.8,2]]},{rid:'c',rects:[[4.2,2,2.8,2]]}]);
assert.equal(messen(m,'moveWall','a','e0',.2,false).result.ok,false);
// Locks remain in the outer constrained preview, not relaxed by the cache.
m.rooms[1].walls.n0={u:1,boundary:'outside',neighborT:20,constraints:{length:3}};
const locked=messen(m,'constrainedWallMove','a','e0',.2,true).result;
assert.equal(locked.ok,false);assert.match(locked.reason,/Maßkonflikt/);
// Polygon/rectangle contact and proposal reuse use the same prospective reader.
const a=room('a',0,0);a.points=[[0,0],[4,0],[4,3],[0,3]];delete a.rects;
m=fixture([a,room('b',4,0,3,3)]);
const polygon=messen(m,'moveWall','a','p1',.2,true).result;
assert.equal(polygon.ok,true);assert.deepEqual(polygon.points,[[0,0],[4.2,0],[4.2,3],[0,3]]);
assert.deepEqual(polygon.neighbors[0].rects,[[4.2,0,2.8,3]]);
assert.equal(messen(m,'moveWall','a','p1',.2,false).result.ok,false);
console.log('PASS Wandbewegung: 50 entfernte Räume, 53 statt 101 Geometrien; freie und gekoppelte Vorschau, T-Stoß, Polygon, Referenzzone, Maßsperre, frischer Edit und unverändertes Modell.');
