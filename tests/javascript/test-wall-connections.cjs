/* Neutral fixtures: exact/partial shared walls, free topology changes and magnetic alignment. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';globalThis.C=Core;',context);const C=context.C;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,`${a} != ${b}`);
const room=(id,x,y,w,h,temp=20)=>({...C.freshRoom(id,x,y,w,h),id,temp,actual:temp,air:0,ceilU:0,floorU:0,confirmed:true});
const model=(rs,components=[])=>({...C.initial(),rooms:rs,components});
const wall=(r,id)=>C.geometry(r).walls.find(w=>w.id===id);
const apply=(m,n)=>{assert.equal(n.ok,true,n.reason);for(const v of [n,...n.neighbors]){const r=m.rooms.find(x=>x.id===v.rid);r.rects=v.rects;r.walls=v.walls;for(const c of v.components){Object.assign(m.components.find(x=>x.id===c.id),{wall:c.wall,offset:c.offset});}}};
let a=room('a',0,0,4,3,20),b=room('b',4.15,0,3,3,16),m=model([a,b]);
let s=C.snapWall(m,'a','e0',.12,true);close(s.delta,.15);assert.ok(s.guide);close(C.snapWall(m,'a','e0',.12,false).delta,.12);
apply(m,C.moveWall(m,'a','e0',s.delta));close(wall(a,'e0').f,4.15);assert.equal(C.wallContacts(m,a,wall(a,'e0')).length,1);
let res=C.calc(m),east=res.rooms[0].details.find(d=>d.id==='e0'),west=res.rooms[1].details.find(d=>d.id==='w0');close(east.q,3*2.5*4);close(east.q,-west.q);close(east.u,1);
assert.equal((C.planSVG(m,res).body.match(/data-shared-wall="true"/g)||[]).length,1);
assert.equal((C.planSVG(m,res,{room:'b',wall:'w0'}).body.match(/data-shared-wall="true"/g)||[]).length,1);
let next=C.moveWall(m,'a','e0',.2,true);assert.equal(next.neighbors.length,1);apply(m,next);close(wall(a,'e0').f,4.35);close(wall(b,'w0').f,4.35);
next=C.moveWall(m,'a','e0',-.2,false);assert.equal(next.neighbors.length,0);apply(m,next);assert.equal(C.wallContacts(m,a,wall(a,'e0')).length,0);
console.log('PASS magnetic snap, reciprocal heat flow, single shared line, linked movement and detach.');
// One wall is only partly covered by a shorter neighbor. Exposed area still uses outdoor temperature.
a=room('a',0,0,4,4,20);b=room('b',4,1,3,2,16);m=model([a,b]);
let sec=C.wallSections(m,a,wall(a,'e0'));assert.equal(sec.length,3);close(sec[1].hi-sec[1].lo,2);
res=C.calc(m);let shared=res.rooms[0].details.find(d=>d.section?.contact);close(shared.area,5);close(shared.q,20);
let exposed=res.rooms[0].details.filter(d=>d.w?.id==='e0'&&!d.section?.contact);assert.equal(exposed.length,2);close(exposed.reduce((n,d)=>n+d.area,0),5);assert.ok(exposed.every(d=>d.ref===m.outside));
m.components.push({id:'door',room:'b',wall:'w0',type:'door',offset:.5,width:1,height:2,sill:0,u:2,confirmed:true});
res=C.calc(m);const qA=res.rooms[0].details.filter(d=>d.section?.contact).reduce((n,d)=>n+d.q,0),qB=res.rooms[1].details.filter(d=>d.section?.contact).reduce((n,d)=>n+d.q,0);close(qA,28);close(qA,-qB);
a.walls.e0={u:.8,boundary:'outside',neighborT:20};b.walls.w0={u:1.5,boundary:'outside',neighborT:20};res=C.calc(m);assert.equal(res.rooms[0].load,null);assert.ok(res.rooms[0].warnings.some(w=>w.includes('U-Werte')));
console.log('PASS partial shared/exposed area, mirrored door and U conflict.');
// A partial edge belonging to a larger rectangle can be moved and merge into a continuous wall.
a=room('a',0,0,4,3);a.rects=[[0,0,4,3],[2,-1,2,1]];m=model([a],[{id:'win',room:'a',wall:'n1',type:'window',offset:.25,width:1,height:1,sill:1,u:1.2,confirmed:true}]);
next=C.moveWall(m,'a','n1',.3);assert.equal(next.ok,true,next.reason);apply(m,next);close(wall(a,next.wid).f,.3);close(C.geometry(a).area,13.4);
next=C.moveWall(m,'a',next.wid,-1.3);assert.equal(next.ok,true,next.reason);apply(m,next);close(C.geometry(a).area,16);close(wall(a,next.wid).len,4);assert.equal(m.components[0].wall,next.wid);close(m.components[0].offset,.25);
console.log('PASS partial edge movement, topology merge, preserved opening geometry.');
// Collinear adjacent exterior wall segments connect along their endpoints.
a=room('a',0,0,4,3);b=room('b',4,.1,3,3);m=model([a,b]);
s=C.snapWall(m,'b','n0',-.075,true);close(s.delta,-.1);apply(m,C.moveWall(m,'b','n0',s.delta));assert.equal(C.alignedWalls(m,a,wall(a,'n0')).length,1);
next=C.moveWall(m,'a','n0',-.2,true);assert.equal(next.neighbors.length,1);apply(m,next);close(wall(a,'n0').f,-.2);close(wall(b,'n0').f,-.2);
console.log('PASS connected collinear exterior walls.');
// Separate rooms with a 13.5 cm partition: same-facing walls can share a line across the physical gap, including an off-grid target.
a=room('a',0,.135,4,3);b=room('b',4.135,.22,3,3);m=model([a,b]);C.setWallProperty(m,a,wall(a,'e0'),'thickness',.135);
let fl=C.snapWall(m,'b','n0',-.04,true,.05,-.04);close(wall(b,'n0').f+fl.delta,.135);assert.equal(fl.guideTarget.room,'a');assert.match(fl.guide,/Flucht/);
assert.equal(C.wandFluchtBestaetigt(m,'b','n0',fl.guideTarget),false);
assert.doesNotMatch(C.planSVG(m,C.calc(m),{room:'b',wall:'n0'},{guide:fl.guide,guideTarget:fl.guideTarget}).body,/data-wall-flucht="true"/,'do not render stale flush guide for offset parallel wall');
let oldA=JSON.stringify(a);next=C.moveWall(m,'b','n0',fl.delta);assert.equal(next.ok,true,next.reason);apply(m,next);close(wall(b,'n0').f,.135);assert.equal(JSON.stringify(a),oldA);assert.equal(C.wallContacts(m,b,wall(b,'n0')).length,0);assert.equal(C.wallContacts(m,b,wall(b,'w0')).length,1);close(C.wallContacts(m,b,wall(b,'w0'))[0].gap,.135);
assert.equal(C.wandFluchtBestaetigt(m,"b","n0",fl.guideTarget),true);
const guideSvg=C.planSVG(m,C.calc(m),{room:'b',wall:'n0'},{guide:fl.guide,guideTarget:fl.guideTarget}).body;assert.match(guideSvg,/data-wall-flucht="true"/);assert.match(guideSvg,/x1="-0.15" y1="0.135" x2="7.285"/);
let disabled=C.snapWall(m,'b','n0',.035,false,.05,.035);close(wall(b,'n0').f+disabled.delta,.15);assert.equal(disabled.guide,'');
console.log('PASS separate walls align across physical partition at exact off-grid coordinate without unwanted heat contact, and full dashed guide.');


// Same-room wall merging: the two lower segments of an L-room must magnetically join.
a=room('a',0,0,5,3);a.rects=[[0,0,5,3],[4,3,1,.4]];m=model([a]);
s=C.snapWall(m,'a','s1',-.37,true);close(s.delta,-.4);assert.ok(s.guide.includes('Segmente'));
next=C.moveWall(m,'a','s1',s.delta);assert.equal(next.ok,true,next.reason);apply(m,next);
assert.equal(C.geometry(a).walls.length,4);close(wall(a,next.wid).len,5);
console.log('PASS same-room wall alignment closes the L-shaped step.');
// A window/door combination snaps edge-to-edge, and can never overlap while the magnet is enabled.
a=room('a',0,0,6,3);m=model([a],[{id:'door',room:'a',wall:'n0',type:'balcony',offset:.5,width:1,height:2.2,sill:0,u:1.3,confirmed:true},{id:'win',room:'a',wall:'n0',type:'window',offset:1.8,width:1.2,height:1.4,sill:.8,u:1.3,confirmed:true,glassW:1,glassH:1.2,ug:1.1,uf:1.5,psi:.02}]);
let c=m.components[1],w=wall(a,'n0');let snap=C.snapOffset(m,w,c,1.53,true);close(snap.offset,1.5);assert.equal(snap.guide,'Öffnungskante');c.offset=snap.offset;let group=C.openingGroup(m,c);assert.equal(group.length,2);
snap=C.snapOffset(m,w,c,2.1,true,group);assert.ok(snap.offset>=1);const direct=C.isoSVG(m,C.calc(m),{room:'a',wall:'n0',component:'win'},{focus:{room:'a',wall:'n0',component:'win'},highlight:'glass',cut:true,yaw:0,pitch:.06}).body;
assert.ok(direct.includes('data-part="glass" class="part-pulse" data-highlight="glass"'));assert.ok(!direct.includes('data-highlight="frame"'));assert.ok(!direct.includes('data-wall="s0"'));
console.log('PASS joined balcony door/window, focus elevation and glass highlight.');

const win={type:'window',width:1.2,height:1.5,u:1.3,glassW:1,glassH:1.2,ug:1.1,uf:1.5,psi:.02};
let frame=C.windowGeometry(win);close(frame.left,.1);close(frame.top,.15);
C.setWindowFrame(win,{left:.08,right:.12,bottom:.2,top:.1});frame=C.windowGeometry(win);close(frame.gw,1);close(frame.gh,1.2);close(frame.bottom,.2);close(frame.area,1.2);close(C.uw(win),(1.2*1.1+.6*1.5+4.4*.02)/1.8);
C.setWindowGlass(win,.8);frame=C.windowGeometry(win);close(frame.area,.8);close(frame.left/(frame.left+frame.right),.4);close(frame.bottom/(frame.bottom+frame.top),2/3);
assert.throws(()=>C.setWindowFrame(win,{left:.8,right:.8,top:.1,bottom:.1}));assert.throws(()=>C.setWindowGlass(win,2));close(C.windowGeometry(win).area,.8);
C.setWindowGlass(win,1.8);close(C.windowGeometry(win).area,1.8);
console.log('PASS asymmetric frame geometry, exact glass area, Uw, invalid input and legacy dimensions.');
a=room('a',0,0,6,3);m=model([a],[
{id:'wa',room:'a',wall:'n0',type:'window',offset:1,width:1,height:1.2,sill:1,u:1.3},
{id:'wb',room:'a',wall:'n0',type:'window',offset:2,width:1,height:1.2,sill:1,u:1.3},
{id:'hk',room:'a',wall:'n0',type:'radiator',offset:1.4,width:1.2,height:.6,sill:.2},
{id:'other',room:'a',wall:'n0',type:'radiator',offset:4,width:1,height:.6,sill:.2}]);
for(const id of ['wa','wb','hk'])assert.deepEqual(Array.from(C.openingGroup(m,m.components.find(x=>x.id===id)),x=>x.id).sort(),['hk','wa','wb']);
assert.equal(C.openingGroup(m,m.components[3]).length,1);w=wall(a,'n0');let hk=m.components[2],all=C.openingGroup(m,hk);close(C.snapOffset(m,w,hk,100,true,all).offset,4.4);close(C.snapOffset(m,w,hk,100,false,all).offset,4.8);
hk.sill=1.1;assert.equal(C.openingGroup(m,hk).length,1);
console.log('PASS symmetric window-group/radiator attachment, wall limits and vertical separation.');

const cameraModel=C.initial(),selection={room:'demo',wall:'n0',component:'demo-window'},thermal=C.calc(cameraModel);
const inside=C.isoSVG(cameraModel,thermal,selection,{focus:selection,yaw:0,pitch:.06,cut:false}).body;
assert.ok(inside.includes('data-comp="demo-radiator"'));
const outside=C.isoSVG(cameraModel,thermal,selection,{yaw:Math.PI,pitch:.06,cut:false}).body;
assert.ok(outside.includes('mask="url(#iso-rad-'));
const top=C.isoSVG(cameraModel,thermal,selection,{yaw:Math.PI,pitch:1.55,cut:false}).body;
assert.ok(top.includes('data-comp="demo-radiator"'));
console.log('PASS radiator visible from room interior and top, occluded by exterior solid wall.');

let dm=C.initial(),dr=dm.rooms[0],dw=wall(dr,'e0');
let dv=C.planSVG(dm,C.calc(dm),{room:'demo',wall:'e0'},{dimensions:true,snap:false}).body;
assert.ok(dv.includes('data-adjacent-dimension="demo/n0"'));assert.ok(dv.includes('data-adjacent-dimension="demo/s0"'));assert.ok(!dv.includes('data-adjacent-dimension="demo/w0"'));
apply(dm,C.moveWall(dm,'demo','e0',.25));dv=C.planSVG(dm,C.calc(dm),{room:'demo',wall:'e0'},{dimensions:true,snap:false}).body;
assert.ok(dv.includes('4,25 m'));assert.ok(!C.planSVG(dm,C.calc(dm),{room:'demo',wall:'e0'},{dimensions:false}).body.includes('data-adjacent-dimension'));
console.log('PASS adjacent light wall dimensions respond to wall displacement, respect measure setting.');

close(C.gridRound(1.037,0),1.04);close(C.gridRound(1.037,.05),1.05);close(C.gridRound(-.074,.05),-.05);assert.equal(C.snapOffset(C.initial(),wall(C.initial().rooms[0],'n0'),C.initial().components[0],1.037,false).offset,1.037);
const gridSvg=C.planSVG(C.initial(),C.calc(C.initial()),{},{grid:.05}).body;assert.ok(gridSvg.includes('id="plan-grid"'));assert.ok(!C.planSVG(C.initial(),C.calc(C.initial()),{},{grid:0}).body.includes('id="plan-grid"'));
console.log('PASS grid quantization, rasterless centimeter precision and visual grid.');

a=room('a',0,0,4,3);const shaft=C.freshZone('shaft','Schacht',4,1),chimney=C.freshZone('chimney','Kamin',0,3);shaft.id='shaft';chimney.id='chimney';shaft.temp=10;shaft.actual=12;chimney.temp=30;chimney.actual=25;
m=model([a,shaft,chimney]);res=C.calc(m);const rs=res.rooms.find(x=>x.r.id==='shaft'),rc=res.rooms.find(x=>x.r.id==='chimney'),rr=res.rooms.find(x=>x.r.id==='a');
assert.equal(rs.load,null);assert.equal(rc.load,null);assert.equal(rs.power,null);assert.equal(res.total,rr.load);assert.ok(rr.warnings.some(x=>x.includes('Referenztemperatur vorläufig')));
const qshaft=rr.details.find(d=>d.section?.contact?.r.id==='shaft');close(qshaft.ref,10);close(qshaft.q,.8*2.5*10);
const qchimney=rr.details.find(d=>d.section?.contact?.r.id==='chimney');assert.ok(qchimney.q<0);
let live=C.calc(m,'live',{temps:{a:20},outside:5});close(live.rooms.find(x=>x.r.id==='shaft').T,12);shaft.sensor='sensor.shaft';live=C.calc(m,'live',{temps:{a:20,shaft:null},outside:5});assert.equal(live.total,null);
assert.throws(()=>C.addComponent(m,'radiator',shaft,wall(shaft,'n0'),.4));assert.equal(C.specialOverlap(m,shaft,[[3.5,1,.8,.8]]),true);assert.equal(C.specialOverlap(m,shaft),false);
assert.ok(C.planSVG(m,res).body.includes('data-zone-type="shaft"'));assert.ok(C.isoSVG(m,res).body.includes('data-zone-type="chimney"'));
console.log('PASS special reference zones transfer heat, exclude own loads/area, reject overlap/radiators, do not mask unavailable sensors.');

// Upper hemisphere clamp applies in the renderer as well as the UI. Extreme
// angles cannot make the room turn upside down, including stored old settings.
assert.equal(C.roomPitch(99),Math.PI/2);assert.equal(C.roomPitch(-1),.01);
const point=[2,2,1.5],topProj=C.projectIso(cameraModel,.2,Math.PI/2,point);
assert.deepEqual(C.projectIso(cameraModel,.2,2.9,point),topProj);
assert.deepEqual(C.projectIso(cameraModel,.2,-4,point),C.projectIso(cameraModel,.2,0,point));
const atTop=C.isoSVG(cameraModel,thermal,selection,{yaw:0,pitch:Math.PI/2,cut:true}).body;
const clamped=C.isoSVG(cameraModel,thermal,selection,{yaw:0,pitch:2.9,cut:true}).body;
const dropMaskIds=x=>x.replace(/iso-rad-\d+-/g,'iso-rad-X-');assert.equal(dropMaskIds(clamped),dropMaskIds(atTop));
const external=C.isoSVG(cameraModel,thermal,selection,{yaw:Math.PI,pitch:.06,focus:selection,outside:true,cut:false}).body;
assert.ok(external.includes('data-comp="demo-window"'));assert.ok(!external.includes('data-comp="demo-radiator"'));assert.ok(!external.includes('data-cut-wall="true"'));
console.log('PASS upper-hemisphere projection clamp; exterior hides indoor heater.');

let ra=room('grid-a',.004,0,4,3),rb=room('grid-b',4.044,0,3,3),gm=model([ra,rb]),ga=wall(ra,'e0');
const absolute=C.snapWall(gm,ra.id,ga.id,.04,true,.01);close(ga.f+absolute.delta,4.04);assert.equal(absolute.guide,'');
const free=C.snapWall(gm,ra.id,ga.id,.04,true);close(ga.f+free.delta,4.044);
let gc={id:'grid-window',room:ra.id,wall:'n0',type:'window',offset:1.404,width:1.2,height:1.3,sill:.8};gm.components=[gc];let gw=wall(ra,'n0');
close(C.snapOffset(gm,gw,gc,1.411,false,[gc],.01).offset,1.41);close(C.snapOffset(gm,gw,gc,1.411,true,[gc],.01).offset,1.4);
const limit={...gw,len:2.606};close(C.snapOffset(gm,limit,gc,3,false,[gc],.01).offset,1.4);
let such={...gc,width:2.599};const impossible=C.snapOffset(gm,{...gw,len:2.6},such,.5,true,[such],.01);close(impossible.offset,0);
console.log('PASS existing millimeter offsets round to exact grid, off-grid magnets cannot undo rounding, wall bounds respected.');

// Test analytic projected masks: overlapping back face does not occlude; near wall clips half of a radiator.
const rad=[[0,0,0],[10,0,0],[10,10,0],[0,10,0]],maskNear=C.occlusionIso(rad,[[5,-2,2],[12,-2,2],[12,12,2],[5,12,2]]),maskFar=C.occlusionIso(rad,[[5,-2,-2],[12,-2,-2],[12,12,-2],[5,12,-2]]);assert.ok(maskNear.length>=4&&maskNear.every(p=>p[0]>=5-1e-6));assert.equal(maskFar.length,0);const maskCross=C.occlusionIso(rad,[[0,0,-1],[10,0,1],[10,10,1],[0,10,-1]]);assert.ok(maskCross.length>=4&&maskCross.every(p=>p[0]>=5-1e-6));console.log('PASS analytic radiator occlusion: front overlap, rear wall and crossing depth.');

/* Exterior facade geometry: physically offset openings from the clear inner face. */
const facade=C.initial(),facadeRoom=facade.rooms[0];facadeRoom.walls.n0={u:.76,boundary:'outside',neighborT:20,thickness:.30};facade.version=3;
const second=C.freshRoom('Second',4.15,0,3,3);second.id='second';facade.rooms.push(second);
const wallWindow=facade.components.find(c=>c.id==='demo-window'),beforeFacade=JSON.stringify(facade),facadeThermal=C.calc(facade);
const plain=C.isoSVG(facade,facadeThermal,selection,{yaw:Math.PI,pitch:.42,focus:{room:'demo',orbit:true},outside:true,cut:true}).body;
assert.ok(plain.includes('data-room="second"'),'exterior room selection retains entire building');
assert.ok(!plain.includes('data-cut-wall="true"'),'exterior excludes every cut wall');
assert.ok(!plain.includes('data-radiator="true"'));
assert.ok(!plain.includes('Beispielraum</text>'),'no floor labels obscuring shell');
assert.ok(plain.includes('data-wall-thickness="true"'),'wall thickness visible');
const glassPolygon=plain.match(/<polygon[^>]*data-comp="demo-window"[^>]*data-part="glass"[^>]*>/)[0];
const glassPoints=glassPolygon.match(/points="([^"]+)"/)[1].split(' ').map(p=>p.split(',').map(Number));
const glassCenter=glassPoints.reduce((a,p)=>[a[0]+p[0]/4,a[1]+p[1]/4],[0,0]),wg=C.windowGeometry(wallWindow);
const expected=C.projectIso(facade,Math.PI,.42,[wallWindow.offset+wallWindow.width/2+(wg.right-wg.left)/2,-.301,wallWindow.sill+wallWindow.height/2+(wg.bottom-wg.top)/2]);
assert.ok(Math.hypot(glassCenter[0]-expected[0],glassCenter[1]-expected[1])<.2,'glass on outside surface, not on room interior');
for(const yaw of [-Math.PI,-Math.PI/2,0,Math.PI/2,Math.PI]){const e=C.isoSVG(facade,facadeThermal,selection,{yaw,pitch:.34,outside:true,cut:true}).body;assert.ok(!e.includes('data-cut-wall="true"'));assert.ok(e.includes('data-room="second"'));}
const rear=C.isoSVG(facade,facadeThermal,selection,{yaw:0,pitch:.12,outside:true}).body;
assert.ok(rear.includes('mask="url(#iso-facade-'),'far facade apertures masked by nearer opaque walls');
const cutaway=C.isoSVG(facade,facadeThermal,selection,{yaw:0,pitch:.42,outside:false,cut:true}).body;assert.ok(cutaway.includes('data-cut-wall="true"'));
assert.equal(JSON.stringify(facade),beforeFacade);
console.log('PASS full exterior shell, outside glass coordinates, whole-building overview, depth masks, unchanged project and inside cutaway.');

{
 const host=room('host',0,0,4,3),chim=C.freshZone('chimney','Kamin Mini Test',3.5,2.6,.5,.4),shaft=C.freshZone('shaft','Schacht Mini Test',0,0,.4,.4);chim.id='tiny-chim';shaft.id='tiny-shaft';chim.rects=[[3.5,2.6,.5,.4]];shaft.rects=[[0,0,.4,.4]];
 const m=model([host]);C.carveZone(m,chim);m.rooms.push(chim);C.carveZone(m,shaft);m.rooms.push(shaft);
 const result=C.calc(m),before=JSON.stringify(m),initialHeat=result.total,selection={room:chim.id,wall:'n0'};
 const plan=C.planSVG(m,result,selection,{dimensions:true,editable:true}).body;
 assert.match(plan,/data-zone-symbol="chimney"/);assert.match(plan,/data-zone-symbol="shaft"/);assert.match(plan,/<title>Kamin Mini Test · 0,20 m²/);
 assert.ok(!/<text[^>]*>Kamin Mini Test/.test(plan));assert.ok(!/<text[^>]*>Schacht Mini Test/.test(plan));assert.ok(!plan.includes('>Kamin / Schornstein<'));
 assert.ok(plan.includes('data-room="tiny-chim" data-wall="n0"'));assert.ok(plan.includes('0,50 m'));assert.ok(!plan.includes('data-adjacent-dimension'));
 const iso=C.isoSVG(m,result,{room:chim.id},{cut:true,yaw:-.65,pitch:.63}).body;
 assert.match(iso,/data-room="tiny-chim"[^>]*data-zone-top="true"/);assert.match(iso,/data-room="tiny-shaft"[^>]*data-zone-top="true"/);assert.ok(!/data-room="tiny-chim"[^>]*data-cut-wall="true"/.test(iso));assert.ok(!iso.includes('Kamin Mini Test'));assert.equal(JSON.stringify(m),before);assert.equal(C.calc(m).total,initialHeat);
 console.log('PASS compact technical zone symbols, scaled footprints, selected wall measure, closed 3D columns, unchanged thermal model.');
}

{
 const host=room('corner-host',0,0,4,3),draft=C.freshZone('chimney','Kamin Ecke',-.03,2.45);draft.id='corner-k';const m=model([host]);const old=JSON.stringify(m);
 const s=C.snapZonePlacement(m,draft,true);close(s.room.rects[0][0],0);close(s.room.rects[0][1],2.5);assert.ok(s.guide.includes('Wandflucht'));assert.equal(JSON.stringify(m),old);close(C.snapZonePlacement(m,draft,false).room.rects[0][0],-.03);
 C.carveZone(m,s.room);m.rooms.push(s.room);close(C.geometry(host).area,11.75);close(C.geometry(s.room).area,.25);assert.equal(C.geometry(host).walls.length,6);
 console.log('PASS new chimney snaps exactly into corner without centimeter slivers and keeps its area.');
}

{
 // A long room side touching only part of its next room is not a permanent lock.
 const l=room('large',0,0,6,5),r=room('east',6.15,1,3,3),south=room('south',1,5.3,4,2),m=model([l,r,south]);l.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.15};r.walls.w0={u:1,boundary:'outside',neighborT:20,thickness:.15};l.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.30};south.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.30};
 const old=JSON.stringify(m),width=C.resizeWall(m,l.id,'n0',6.2,'start',true);assert.ok(width.ok,width.reason);assert.equal(width.neighbors.length,1);assert.equal(JSON.stringify(m),old);apply(m,width);close(wall(l,'n0').len,6.2);close(wall(r,'w0').f,6.35);close(C.wallContacts(m,l,wall(l,'e0'))[0].gap,.15);
 const depth=C.resizeWall(m,l.id,'e0',5.2,'start',true);assert.ok(depth.ok,depth.reason);apply(m,depth);close(wall(l,'e0').len,5.2);close(wall(south,'n0').f,5.5);close(C.wallContacts(m,l,wall(l,'s0'))[0].gap,.30);
 C.setWallConstraint(m,r,wall(r,'n0'),'length',true);
 const locked=C.resizeWall(m,l.id,'n0',6.4,'start',true);assert.equal(locked.ok,false);assert.match(locked.reason,/Maßkonflikt/);
 console.log('PASS partially linked room wall lengths, preserves physical separation, real neighbor locks respected.');
}
{
 const a=room('host',0,0,6,4),b=room('counter',1,4.15,3,3),m=model([a,b]);
 a.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.15};b.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.15};
 b.walls.w0={u:.8,boundary:'outside',neighborT:20,thickness:.20};b.walls.e0={u:.8,boundary:'outside',neighborT:20,thickness:.25};
 const w=wall(a,'s0'),z=C.wallJunctions(m,a,w);assert.equal(z.length,2);close(z[0].lo,.8);close(z[0].hi,1);close(z[1].lo,4);close(z[1].hi,4.25);
 const d={id:'door-protect',room:a.id,wall:w.id,type:'door',offset:2,width:1,height:2,sill:0,u:2};m.components=[d];
 let s=C.snapOffset(m,w,d,3.8,true,[d],.05);close(s.offset,3);assert.match(s.guide,/Wandanschluss/);
 s=C.snapOffset(m,w,d,0,false,[d],0);close(s.offset,1);assert.match(s.guide,/Wandanschluss/);
 s=C.snapOffset(m,w,d,4.5,true,[d],.05);close(s.offset,3); // no jumping past the junction
 const before=JSON.parse(JSON.stringify(m));d.offset=3.25;assert.throws(()=>C.assertComponentEdits(m,before,[d.id]),/Trennwand/);assert.ok(C.calc(m).rooms[0].warnings.some(w=>w.includes('Wandanschluss')));
 d.offset=2;const fresh=C.addComponent(m,'door',a,w,4.1);assert.ok(fresh.offset+fresh.width<=4+.001||fresh.offset>=4.25-.001);
 const view=C.planSVG(m,C.calc(m),{room:a.id,wall:w.id,component:d.id},{dimensions:true});assert.equal((view.body.match(/data-opening-junction="true"/g)||[]).length,2);
 console.log('PASS door stops at actual transverse wall thickness even without magnet, no jumping through junction, typed overlap rejects, visual markers and legacy warning.');
}

{
 const host=room('group-host',0,0,6,4),other=room('group-neighbor',1,4.15,3,3),m=model([host,other]);host.walls.s0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.n0={u:1,boundary:'outside',neighborT:20,thickness:.15};other.walls.w0={u:1,boundary:'outside',neighborT:20,thickness:.2};other.walls.e0={u:1,boundary:'outside',neighborT:20,thickness:.25};
 const a={id:'group-door',room:host.id,wall:'s0',type:'balcony',offset:1,width:1,height:2,sill:0,u:1.3},b={id:'group-glass',room:host.id,wall:'s0',type:'window',offset:2,width:1,height:1,sill:1,u:1.3};m.components=[a,b];C.setWindowFrame(b,{left:.08,right:.12,top:.09,bottom:.07});
 C.resizeWindowGroup(m,b,2.6);close(a.offset,1);close(a.width,1.3);close(b.offset,2.3);close(b.width,1.3);close(C.windowGeometry(b).left,.08);close(C.windowGeometry(b).right,.12);close(C.windowGeometry(b).gh,.84);close(C.windowGroupSpan(m,b).width,2.6);
 const unchanged=JSON.stringify(m);assert.throws(()=>C.resizeWindowGroup(m,b,3.2),/Trennwand/);assert.equal(JSON.stringify(m),unchanged);
 assert.throws(()=>C.resizeWindowGroup(m,b,.2),/Rahmenbreiten/);assert.equal(JSON.stringify(m),unchanged);
 const obstacle={id:'obstacle',room:host.id,wall:'s0',type:'door',offset:3.75,width:.2,height:2,sill:0,u:2};m.components.push(obstacle);const prior=JSON.stringify(m);assert.throws(()=>C.resizeWindowGroup(m,b,2.9),/überlappen/);assert.equal(JSON.stringify(m),prior);
 console.log('PASS group total width, exact joined edges, frame dimensions, junction/obstacle/too-small rollback.');
}

{
 const m=C.initial(),a=m.components[0],b={id:'locked-b',room:a.room,wall:a.wall,type:'balcony',offset:.55,width:.85,height:2.2,sill:0,u:1.3};m.components.push(b);
 C.setGroupWidthConstraint(m,a,true);assert.ok(a.groupId);close(a.groupWidthConstraint,2.05);C.assertConstraints(m);const before=JSON.stringify(m);
 assert.throws(()=>C.resizeWindowGroup(m,a,2.3),/Gesamtbreite/);assert.equal(JSON.stringify(m),before);
 C.setWindowGlassEqual(a,.8);const f=C.windowGeometry(a);close(f.area,.8);close(f.left,f.top);close(f.right,f.top);close(f.bottom,f.top);C.assertConstraints(m);
 assert.throws(()=>C.setWindowGlassEqual(a,100),/Glasfläche/);
 C.setGroupWidthConstraint(m,a,false);C.resizeWindowGroup(m,a,2.3);close(C.windowGroupSpan(m,a).width,2.3);
 console.log('PASS persistent span lock, automatic grouping, equal frames from measured glass area, unlock and resize.');
}

{
 const r=room('append-host',0,0,4,3),m=model([r]),d={id:'old-door',room:r.id,wall:'n0',type:'door',offset:2.8,width:.8,height:2,sill:0,u:2};m.components=[d];r.walls.n0={u:.8,boundary:'outside',neighborT:20};
 const oldPosition=C.position(wall(r,d.wall),d.offset);
 const naive={...r,rects:[...r.rects,[0,-1,1,1]]};assert.notDeepEqual(C.position(wall(naive,d.wall),d.offset),oldPosition,'old wall ID would relocate door');
 C.appendRoomPart(m,r,[0,-1,1,1]);assert.equal(m.components.length,1);assert.equal(d.id,'old-door');assert.notEqual(d.wall,'n0');assert.deepEqual(C.position(wall(r,d.wall),d.offset),oldPosition);close(r.walls[d.wall].u,.8);close(C.geometry(r).area,13);
 const before=JSON.stringify(m);assert.throws(()=>C.appendRoomPart(m,r,[2.7,-1,1,1]),/Bauteil würde außerhalb/);assert.equal(JSON.stringify(m),before);
 console.log('PASS room-part append remaps existing door by physical position, no new components, blocked covered opening, preserved wall U.');
}

// Near radiator and floor-to-ceiling glazing overlap on screen: only their physical depth may decide visibility.
{
 const m=C.initial(),r=m.rooms[0],win=m.components[0],rad=m.components[1];
 Object.assign(win,{sill:0,height:2.2});Object.assign(rad,{sill:.1,height:.6,offset:win.offset+.15,width:.5,visualDepth:.04,visualWallOffset:.04});
 const selection={room:r.id,wall:win.wall,component:rad.id},before=JSON.stringify(m),opts={focus:selection,yaw:0,pitch:.06,cut:false,heat:false};
 const result=C.calc(m),body=C.isoSVG(m,result,selection,opts).body;
 const glass=body.match(/<polygon[^>]*data-comp="demo-window"[^>]*data-part="glass"[^>]*>/)[0];
 assert.match(glass,/mask="url\(#iso-component-/,'glass behind shallow radiator clipped at physical overlap');
 assert.ok(body.match(/<polygon[^>]*data-radiator="true"[^>]*>/g).some(tag=>!tag.includes('mask=')),'front radiator face remains visible');
 const unbound=C.isoSVG(m,result,selection,{...opts,live:{components:{}}}).body;
 assert.match(unbound,/data-comp="demo-window"[^>]*data-part="glass"[^>]*data-contact-geometry="reference"/);assert.match(unbound,/data-component-status="unbound"/);assert.ok(!unbound.includes('data-contact-leaf='));
 assert.equal(JSON.stringify(m),before);
}
console.log('PASS geometry remains visible with unbound contact; depth clipping prevents tall glass hiding indoor radiator.');

// Physical orthogonal docking must align a second perpendicular partition, not just its clear line.
{
 const west=room('west-fixture',0,2.25,2,2),north=room('north-fixture',2.25,0,2,2),south=room('south-fixture',2.25,4.5,2,2),moving=room('moving-fixture',2.28,2.29,2,2);
 const prop={u:1,boundary:'outside',neighborT:20,thickness:.25};
 for(const [r,w] of [[west,'e0'],[north,'s0'],[south,'n0'],[moving,'w0'],[moving,'n0'],[moving,'s0']])r.walls[w]={...prop};
 const m=model([west,north,south,moving]);const original=JSON.stringify(m),area=C.geometry(moving).area;
 let snapped=C.snapRoom(m,moving,true,0,.25);close(snapped.room.rects[0][0],2.25);close(snapped.room.rects[0][1],2.25);close(C.geometry(snapped.room).area,area);
 for(const [id,n] of [['w0',west],['n0',north],['s0',south]]){const c=C.wallContacts(m,snapped.room,wall(snapped.room,id));assert.ok(c.some(x=>x.r.id===n.id&&!x.thicknessConflict));close(c[0].gap,.25);}
 assert.ok(snapped.roomGuideTargets.some(t=>t.physical&&t.gap===.25));assert.match(snapped.guide,/Zusätzlich verbunden/);assert.equal(JSON.stringify(m),original);
 const preview={...m,rooms:[west,north,south,snapped.room]};assert.match(C.planSVG(preview,C.calc(preview),{room:moving.id},{roomGuideTargets:snapped.roomGuideTargets,snap:true}).body,/data-room-contact="true"/);
 const disabled=C.snapRoom(m,moving,false,0,.25);close(disabled.room.rects[0][0],2.28);close(disabled.room.rects[0][1],2.29);
 // The same case with an arbitrary polygon and unchanged clear dimensions.
 const poly={...moving,points:[[2.28,2.29],[4.28,2.29],[4.28,4.29],[2.28,4.29]],walls:{p0:{...prop},p2:{...prop},p3:{...prop}}};delete poly.rects;
 const pm=model([west,north,south,poly]);snapped=C.snapRoom(pm,poly,true,0,.25);assert.deepEqual(JSON.parse(JSON.stringify(snapped.room.points)),[[2.25,2.25],[4.25,2.25],[4.25,4.25],[2.25,4.25]]);close(C.geometry(snapped.room).area,4);
 const conflict={...north,walls:{...north.walls,s0:{...prop,thickness:.15}}};const cm=model([west,conflict,moving]);snapped=C.snapRoom(cm,moving,true,0,.25);assert.ok(!snapped.roomGuideTargets?.some(t=>t.room===conflict.id&&t.physical));assert.equal(snapped.room.walls.n0.thickness,.25);assert.equal(conflict.walls.s0.thickness,.15);
 console.log('PASS orthogonal physical docking: rectangle and polygon, two opposite joins simultaneously, marker, explicit thickness conflict and magnet disabled.');
}
