const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.Core=Core',ctx);const C=ctx.Core;
const fixture=()=>{const m=C.initial(),r=m.rooms[0];r.rects=[[0,0,10,4]];r.h=2.8;
 const part=(id,type,offset,width,sill,height,extra={})=>({id,room:r.id,wall:'n0',type,offset,width,sill,height,u:1.3,confirmed:true,...extra});
 m.components=[part('win-a','window',.5,2,.8,1.3,{groupId:'g-a',groupLocked:false}),part('rad-a','radiator',.9,1.2,.1,.6,{groupId:'g-a',groupLocked:false}),part('win-b','window',5,2,.8,1.3),part('rad-b','radiator',5.4,1.2,.1,.6)];
 return m;};
const wall=m=>C.geometry(m.rooms[0]).walls.find(w=>w.id==='n0'),by=(m,id)=>m.components.find(c=>c.id===id),approx=(a,b)=>assert.ok(Math.abs(a-b)<.00051,a+' != '+b);
{
 const m=fixture(),before=JSON.stringify(m.rooms),p=C.distributeWallComponents(m,m.rooms[0],wall(m));
 assert.equal(p.groups,2);approx(p.margin,2);approx(p.gap,2);approx(by(m,'win-a').offset,2);approx(by(m,'win-b').offset,6);approx(by(m,'rad-a').offset,2.4);approx(by(m,'rad-b').offset,6.4);assert.equal(by(m,'rad-a').groupLocked,false);assert.equal(JSON.stringify(m.rooms),before);assert.equal(by(m,'win-a').confirmed,false);
 const again=JSON.stringify(m);C.distributeWallComponents(m,m.rooms[0],wall(m));assert.equal(JSON.stringify(m),again);
}
{
 const m=fixture(),ret=C.distributeWallComponents(m,m.rooms[0],wall(m),{filter:'radiators',mode:'margin',endGap:1});approx(ret.margin,1);approx(ret.gap,4);approx(by(m,'win-a').offset,1);approx(by(m,'win-b').offset,7);approx(by(m,'rad-a').offset,1.4);approx(by(m,'rad-b').offset,7.4);
}
{
 const m=fixture();m.components=m.components.slice(0,2);const p=C.distributeWallComponents(m,m.rooms[0],wall(m));assert.equal(p.groups,1);approx(by(m,'win-a').offset,4);approx(by(m,'rad-a').offset,4.4);
 const old=JSON.stringify(m);assert.throws(()=>C.distributeWallComponents(m,m.rooms[0],wall(m),{mode:'margin',endGap:1}),/festen Randabstand/);assert.equal(JSON.stringify(m),old);
}
{
 const m=fixture();m.components.push({id:'door',room:'demo',wall:'n0',type:'door',offset:2.6,width:.8,sill:0,height:2.1,u:2,confirmed:true});
 const old=JSON.stringify(m);assert.throws(()=>C.distributeWallComponents(m,m.rooms[0],wall(m)),/überlappen|überdecken/);assert.equal(JSON.stringify(m),old);
}
{
 const m=fixture();C.setComponentConstraint(m,by(m,'win-a'),'start',true);const old=JSON.stringify(m);assert.throws(()=>C.distributeWallComponents(m,m.rooms[0],wall(m)),/Maßkonflikt/);assert.equal(JSON.stringify(m),old);
}
{
 const m=fixture();const old=JSON.stringify(m);assert.throws(()=>C.distributeWallComponents(m,m.rooms[0],wall(m),{mode:'margin',endGap:3.1}),/Randabstand/);assert.equal(JSON.stringify(m),old);
}
{
 const host=C.freshRoom('host',0,0,6,4),other=C.freshRoom('neighbor',1,4.15,3,3),m=C.initial();host.id='host';other.id='neighbor';host.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.w0={u:1,boundary:'outside',neighborT:20,thickness:.2};other.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.25};m.rooms=[host,other];m.components=[{id:'win',room:host.id,wall:'s0',type:'window',offset:4.6,width:1,height:1,sill:1,u:1.3}];const w=C.geometry(host).walls.find(w=>w.id==='s0');assert.equal(C.wallJunctions(m,host,w).length,2);const old=JSON.stringify(m);assert.throws(()=>C.distributeWallComponents(m,host,w),/Wandanschluss/);assert.equal(JSON.stringify(m),old);
}
console.log('PASS equal margins and intervals, rigid explicit/auto window+heater groups, symmetric margin, one centered unit, idempotency, stationary doors, locks and atomic rejection.');
// Collinear split wall: center on full 4.4 m room, not 3.3 m shared wall, without moving other objects.
{const m=C.initial(),r=Object.assign(C.freshRoom('Neutral A',0,0,4.4,3),{id:'a',points:[[0,0],[4.4,0],[4.4,3],[4.2,3],[.9,3],[0,3]],confirmed:true}),other=Object.assign(C.freshRoom('Neutral B',.9,3.2,3.3,1),{id:'b',confirmed:true});delete r.rects;m.rooms=[r,other];m.components=[];m.version=3;const wall=C.geometry(r).walls.find(w=>w.id==='p3'),counter=C.geometry(other).walls.find(w=>w.side==='n');r.walls[wall.id]={u:1,boundary:'b',neighborT:20,thickness:.2};other.walls[counter.id]={u:1,boundary:'a',neighborT:20,thickness:.2};const door=(id,room,w,offset)=>({id,room:room.id,wall:w.id,type:'door',offset,width:.9,height:2,sill:0,u:2,confirmed:true});m.components=[door('left',other,counter,.36),door('right',r,wall,2.05)];const beforeRooms=JSON.stringify(m.rooms);const result=C.distributeSharedOpenings(m,r,wall,{kind:'doors',reference:'room',gap:.79});approx(result.margin,.905);approx(result.referenceSpan,4.4);approx(by(m,'left').offset,.005);approx(by(m,'right').offset,1.695);approx(by(m,'right').offset-by(m,'left').offset-.9,.79);assert.equal(JSON.stringify(m.rooms),beforeRooms);const before=JSON.stringify(m);assert.throws(()=>C.distributeSharedOpenings(m,r,wall,{kind:'doors',reference:'room',gap:1.9}));assert.equal(JSON.stringify(m),before);const left=by(m,'left');left.contactSensor='binary_sensor.demo_window';const ownerBefore=left.room;C.transferDoorOwnership(m,left,r.id,wall.id);assert.notEqual(left.room,ownerBefore);assert.equal(left.room,r.id);assert.equal(left.contactSensor,'binary_sensor.demo_window');approx(left.offset,.005);assert.equal(left.hinge,'right');assert.equal(left.openDirection,'outward');assert.equal(left.doorMount,'opposite');}
console.log('PASS symmetrical opening spacing across both wall ownership sides and full room span, transactional rejection.');
