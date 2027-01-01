const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;',ctx);const C=ctx.C;
const part=(id,type,offset,width,sill,height,extra={})=>({id,room:'r0',wall:'n0',type,offset,width,sill,height,u:1.3,confirmed:true,...extra});
function fixture(n){const rooms=Array.from({length:n},(_,i)=>({...C.freshRoom('r'+i,i*20,i*20,10,4),id:'r'+i,confirmed:true})),components=rooms.flatMap(r=>Array.from({length:5},(_,i)=>part(r.id+'-c'+i,'window',i*1.6+.5,1,1,1,{room:r.id})));return {...C.initial(),rooms,components};}
const wand=m=>C.geometry(m.rooms[0]).walls.find(w=>w.id==='n0'),ids=groups=>Array.from(groups,g=>Array.from(g.members,c=>c.id));
function messen(m,filter='all'){const before=JSON.stringify(m);let scans=0,visits=0;Object.defineProperty(m.components,'filter',{configurable:true,value:function(fn,thisArg){scans++;return Array.prototype.filter.call(this,(...args)=>{visits++;return fn.apply(thisArg,args);});}});let groups;try{groups=C.wallDistributionGroups(m,m.rooms[0],wand(m),filter);}finally{delete m.components.filter;assert.equal(JSON.stringify(m),before);}return {groups,scans,visits};}
let m=fixture(20),a=messen(m);assert.equal(a.scans,1);assert.equal(a.visits,100);assert.deepEqual(ids(a.groups),[['r0-c0'],['r0-c1'],['r0-c2'],['r0-c3'],['r0-c4']]);
// Joined window/balcony, auto radiator, locked and unlocked explicit groups,
// detached window all retain membership, relative geometry and stable order.
m=fixture(1);m.components=[part('w1','window',0,1,1,1),part('w2','window',1,1,1,1),part('d','balcony',2,1,0,2),part('r','radiator',.2,.6,.1,.6),part('we','window',5,1,1,1,{groupId:'f',groupLocked:true}),part('re','radiator',5.2,.6,.1,.6,{groupId:'f',groupLocked:true}),part('wt','window',6,1,1,1,{groupDetached:true}),part('wu','window',7,1,1,1,{groupId:'g',groupLocked:false}),part('ru','radiator',7.2,.6,.1,.6,{groupId:'g',groupLocked:false})];
a=messen(m);assert.equal(a.scans,1);assert.equal(a.visits,9);assert.deepEqual(ids(a.groups),[['w1','r','w2','d'],['we','re'],['wt'],['wu','ru']]);assert.deepEqual(Array.from(a.groups,g=>[g.start,g.end]),[[0,3],[5,6],[6,7],[7,8]]);assert.deepEqual(ids(messen(m,'radiators').groups),[['w1','r','w2','d'],['we','re'],['wu','ru']]);assert.deepEqual(ids(messen(m,'windows').groups),ids(a.groups));
// Re-evaluation after a real edit drops the previous radiator association.
m.components.find(c=>c.id==='r').sill=1.1;assert.deepEqual(ids(messen(m).groups),[['w1','w2','d'],['r'],['we','re'],['wt'],['wu','ru']]);
// Two superposed but vertically separate windows connected by a taller door:
// tied offsets retain the previous seed-specific stable order.
m.components=[part('z','window',0,1,1,1),part('a','window',0,1,2.1,.5),part('t','door',1,1,.9,1.8),part('r','radiator',0,1,.1,.6)];
assert.deepEqual(Array.from(C.openingGroup(m,m.components[0]),c=>c.id),['z','a','r','t']);assert.deepEqual(Array.from(C.openingGroup(m,m.components[1]),c=>c.id),['a','z','r','t']);assert.deepEqual(ids(messen(m).groups),[['z','a','r','t']]);
// A malformed legacy candidate with conflicting duplicate identities must not
// silently select two ambiguous units. Validation still reports the exact error.
m.components=[part('a','window',0,1,1,1,{groupId:'f',groupLocked:true}),part('duplicate','radiator',.2,.6,.1,.6,{groupId:'f',groupLocked:true}),part('c','window',5,1,1,1,{groupId:'g',groupLocked:false}),part('duplicate','door',6,1,0,2,{groupId:'g',groupLocked:false})];assert.throws(()=>messen(m),/Mehrdeutige Bauteilgruppen/);
m.components=[part('a','window',9.5,1,1,1)];assert.throws(()=>messen(m),/passt nicht innerhalb der Wand/);assert.throws(()=>messen(m,'invalid'),/Ungültige Wand oder Bauteilauswahl/);
console.log('PASS Wandverteilung: 20 Räume/100 Öffnungen, ein globaler Scan/100 Besuche; automatische, explizite, verriegelte und getrennte Gruppen, Gleichstand, frischer Edit und mehrdeutige Alt-Daten geprüft.');
