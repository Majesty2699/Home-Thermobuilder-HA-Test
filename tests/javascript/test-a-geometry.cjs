const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console});vm.runInContext(fs.readFileSync('core.js','utf8')+'\nthis.C=Core;',ctx);const C=ctx.C;
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' != '+b);const room=(id,x,y,w,d)=>Object.assign(C.freshRoom(id,x,y,w,d),{id,confirmed:true});const model=(rs)=>({...C.initial(),rooms:rs,components:[],version:1});const wall=(r,id)=>C.geometry(r).walls.find(w=>w.id===id);const applied=(m,n)=>{assert.equal(n.ok,true,n.reason);C.applyGeometry(m,n)};
{
 let a=room('a',0,0,4,3),b=room('b',4.15,0,3,3),m=model([a,b]);
 C.setWallProperty(m,a,wall(a,'e0'),'thickness',.15);assert.equal(m.version,3);close(b.walls.w0.thickness,.15);
 close(C.geometry(a).area,12);close(C.geometry(b).area,9);
 assert.equal(C.wallContacts(m,a,wall(a,'e0')).length,1);close(C.wallContacts(m,a,wall(a,'e0'))[0].gap,.15);
 b.temp=18;C.setWallProperty(m,a,wall(a,'e0'),'u',1.2);close(b.walls.w0.u,1.2);
 const res=C.calc(m),aa=res.rooms[0].details.find(d=>d.w?.id==='e0'),bb=res.rooms[1].details.find(d=>d.w?.id==='w0');close(aa.q+bb.q,0);
 assert.equal((C.planSVG(m,res).body.match(/data-shared-wall="true"/g)||[]).length,1);assert.ok(C.isoSVG(m,res).body.includes('data-wall-thickness="true"'));
 C.setWallProperty(m,a,wall(a,'e0'),'thickness',.2);close(b.rects[0][0],4.2);close(C.geometry(b).area,9);close(b.walls.w0.thickness,.2);
 let n=C.moveWall(m,'a','e0',.1,true);applied(m,n);close(C.wallContacts(m,a,wall(a,'e0'))[0].gap,.2);
 console.log('PASS explicit thickness, reciprocal shared sections, synchronized U/thickness, rigid gap shift, linked wall movement.');
}
{
 let a=room('a',0,0,4,3),b=room('b',4,0,3,3),m=model([a,b]);C.setWallProperty(m,a,wall(a,'e0'),'thickness',.135);assert.ok(C.calc(m).rooms[0].warnings.some(w=>w.includes('symbolisch')));C.createPhysicalGap(m,a,wall(a,'e0'));close(b.rects[0][0],4.135);close(C.geometry(b).area,9);close(C.wallContacts(m,a,wall(a,'e0'))[0].gap,.135);console.log('PASS touching legacy rooms preserve clear area when physical gap established.');
}
{
 let a=room('a',0,0,4,3),m=model([a]),n=C.addComponent(m,'window',a,wall(a,'n0'),1.8);a.walls.n0={u:.8,neighborT:20,boundary:'outside'};
 applied(m,C.polygonize(m,a));assert.ok(a.points);assert.equal(m.version,3);close(C.geometry(a).area,12);assert.equal(m.components[0].wall,'p3');assert.equal(a.walls.p3?.u,.8);
 const w=C.geometry(a).walls.find(w=>w.id===n.wall);assert.ok(w);assert.ok(C.planSVG(m,C.calc(m),{room:a.id},{editable:true}).body.includes('data-vertex='));
 const points=[[0,0],[4,0],[3,3],[0,3]],r={...a,points};const g=C.geometry(r);close(g.area,10.5);close(g.walls[1].len,Math.sqrt(10));
 assert.ok(C.isoSVG(model([r]),C.calc(model([r]))).body.includes('data-wall="p1"'));
 assert.equal(C.validPoints([[0,0],[4,4],[0,4],[4,0]]),false);assert.equal(C.validPoints([[0,0],[4,0],[4,3],[0,3]]),true);
 console.log('PASS rectangle-to-polygon conversion preserves opening and wall material; free diagonal geometry and exact area.');
}
{
 const a={...room('a',0,0,4,3),points:[[0,0],[4,0],[3,3],[0,3]]},b={...room('b',0,0,4,3),points:[[4,0],[7,0],[6,3],[3,3]]},m=model([a,b]);m.version=3;
 b.temp=18;const w=wall(a,'p1');assert.equal(C.wallContacts(m,a,w).length,1);const res=C.calc(m),qa=res.rooms[0].details.find(d=>d.w?.id==='p1'),qb=res.rooms[1].details.find(d=>d.w?.id==='p3');close(qa.q+qb.q,0);assert.equal(C.roomsOverlap(a,b),false);
 const p=a.points.map(x=>[...x]);p[1]=[5,0];assert.equal(C.editPolygon(m,a.id,p).ok,false);
 const single=model([a]);single.version=3;applied(single,C.editPolygon(single,a.id,[[0,0],[4,0],[2,3],[0,3]]));close(C.geometry(a).area,9);
 let split=a.points.map(x=>[...x]);split.splice(1,0,[2,0]);applied(single,C.editPolygon(single,a.id,split,true));close(C.geometry(a).area,9);assert.ok(C.geometry(a).walls.length===5);
 console.log('PASS sloped shared wall, exact reciprocal heat, overlap protection, add polygon vertex.');
}
{
 let a=room('a',0,0,4,3),m=model([a]),sh=C.freshZone('shaft','Schacht',1,1);C.carveZone(m,sh);m.rooms.push(sh);m.version=2;close(C.geometry(a).area,11.36);assert.equal(C.specialOverlap(m,sh),false);
 const q=C.calc(m).rooms[0].details.filter(d=>d.section?.contact?.r.id===sh.id);assert.equal(q.length,4);assert.ok(q.every(d=>Number.isFinite(d.q)));
 let b=room('b',0,0,4,3),x=model([b]),edge=C.freshZone('chimney','Kamin',-.2,1);C.carveZone(x,edge);x.rooms.push(edge);close(C.geometry(b).area,11.85);
 let c=room('c',0,0,4,3),y=model([c]),cut=C.freshZone('shaft','Schacht',1,-1);cut.rects=[[1,-1,1,5]];assert.throws(()=>C.carveZone(y,cut),/trennen/);close(C.geometry(c).area,12);
 console.log('PASS interior/edge shaft cutout, no overlap, thermal reference sections, reject disconnected rooms.');
}

{
 const a=room('a',0,0,4,3),m=model([a]),z=C.freshZone('chimney','Kamin',1,1);
 C.addComponent(m,'window',a,wall(a,'n0'),1.8);a.walls.n0={u:.8,neighborT:20,boundary:'outside'};
 C.carveZone(m,z);m.rooms.push(z);m.version=2;const saved=JSON.parse(JSON.stringify(m));
 close(C.geometry(a).area,11.75);assert.equal(C.zoneFillTargets(m,z)[0].id,'a');
 const comps=JSON.stringify(m.components),walls=JSON.stringify(a.rects);
 C.removeZone(m,z.id);assert.equal(m.rooms.length,1);assert.equal(JSON.stringify(m.rooms[0].rects),walls);assert.equal(JSON.stringify(m.components),comps);
 assert.equal(C.calc(m).rooms.length,1);assert.doesNotMatch(C.planSVG(m,C.calc(m)).body,/data-zone-symbol/);
 const filled=JSON.parse(JSON.stringify(saved));C.removeZone(filled,z.id,'a');const f=filled.rooms[0];close(C.geometry(f).area,12);assert.equal(C.geometry(f).walls.length,4);assert.equal(f.walls.n0.u,.8);close(filled.components[0].offset,saved.components[0].offset);
 const locked=JSON.parse(JSON.stringify(saved)),r=locked.rooms[0],inner=C.geometry(r).walls.find(w=>w.len===.5);C.setWallConstraint(locked,r,inner,'length',true);const before=JSON.stringify(locked);assert.throws(()=>C.removeZone(locked,z.id,'a'),/Maßkonflikt/);assert.equal(JSON.stringify(locked),before);
 // The option to remove the zone without filling remains available even if a surrounding wall is locked.
 C.removeZone(locked,z.id);assert.equal(locked.rooms.length,1);close(C.geometry(locked.rooms[0]).area,11.75);
 const detached=model([room('a',0,0,4,3),C.freshZone('shaft','Schacht',8,8)]),zz=detached.rooms[1];assert.equal(C.zoneFillTargets(detached,zz).length,0);assert.throws(()=>C.removeZone(detached,zz.id,'a'),/angrenzenden/);C.removeZone(detached,zz.id);assert.equal(detached.rooms.length,1);
 console.log('PASS delete special zone independently, optional exact interior fill, preserve window and U, reject locked wall loss, detached zone deletion.');
}

{
 const base=model([room('a',0,0,4,3),room('b',5,0,3,3)]);base.geometryLocked=true;
 for(const modify of [m=>m.rooms[0].rects[0][2]+=.2,m=>m.rooms[0].rects[0][0]+=.2,m=>m.rooms[0].h+=.1,m=>m.rooms.pop(),m=>m.rooms.push(room('c',10,0,2,2)),m=>C.setWallProperty(m,m.rooms[0],wall(m.rooms[0],'n0'),'thickness',.4)]) {
 const next=JSON.parse(JSON.stringify(base));modify(next);assert.throws(()=>C.assertGeometryLock(next,base),/Grundriss gesperrt/);
 }
 const next=JSON.parse(JSON.stringify(base));C.setWallProperty(next,next.rooms[0],wall(next.rooms[0],'n0'),'u',1.2);next.rooms[0].temp=18;C.addComponent(next,'door',next.rooms[0],wall(next.rooms[0],'n0'),1.8);C.assertGeometryLock(next,base);
 console.log('PASS global geometry signature covers footprint, position, height, room count and thickness while allowing U, temperature and components.');
}

// Collinear polygon walls: geometry-only reindexing must preserve measured
// dimensions, component coordinates and the independent thermal sections.
{
 const r=room('neutral',0,0,4,3);delete r.rects;r.points=[[0,0],[2,0],[4,0],[4,3],[0,3]];r.walls={p0:{u:1.2,boundary:'outside',thickness:.2},p1:{thickness:.2,boundary:'outside',u:1.2}};
 const m=model([r]);m.version=3;m.components=[{id:'neutral-window',room:r.id,wall:'p1',type:'window',offset:.4,width:1,height:1,sill:1,u:1.2,confirmed:true}];
 const prior=JSON.stringify(m),before=C.geometry(r),abschnitte=C.fluchtendeWandabschnitte(r,'p1');assert.equal(abschnitte.length,2);close(abschnitte.reduce((sum,w)=>sum+w.len,0),4);assert.match(C.planSVG(m,C.calc(m),{room:r.id,wall:'p1'},{dimensions:true}).body,/data-gesamtwandmass="true"/);assert.match(C.planSVG(m,C.calc(m),{room:r.id,wall:'p1'},{dimensions:true}).body,/4,00 m gesamt/);
 const a=C.vereineFluchtendeTeilwaende(m,r.id,'p1');assert.equal(a.ok,true,a.reason);assert.equal(C.geometry(r).walls.length,4);close(C.geometry(r).area,before.area);close(C.geometry(r).walls.find(w=>w.id===a.wandId).len,4);close(m.components[0].offset,2.4);assert(m.components[0].confirmed);assert(r.confirmed);
 for(const aendern of [x=>x.rooms[0].walls.p1.u=2,x=>x.rooms[0].walls.p1.thickness=.3,x=>x.rooms[0].walls.p1.boundary='neighbor',x=>x.rooms[0].review={geometry:true,thermal:false},x=>x.geometryLocked=true]){const n=JSON.parse(prior);aendern(n);const original=JSON.stringify(n),ergebnis=C.vereineFluchtendeTeilwaende(n,r.id,'p1');assert.equal(ergebnis.ok,false);assert.equal(JSON.stringify(n),original);}
 const n=JSON.parse(prior);n.rooms[0].points[2][1]=.05;assert.equal(C.fluchtendeWandabschnitte(n.rooms[0],'p0').length,1);assert.equal(C.vereineFluchtendeTeilwaende(n,r.id,'p0').ok,false);
 const kontakt=JSON.parse(prior);const nachbar=room('neutral-other',0,-2.2,4,2);nachbar.walls.s0={u:1.2,boundary:r.id,thickness:.2};nachbar.review={geometry:true,thermal:false};kontakt.rooms.push(nachbar);kontakt.version=10;const locked=JSON.stringify(kontakt);const versuch=C.vereineFluchtendeTeilwaende(kontakt,r.id,'p0');assert.equal(versuch.ok,false,versuch.reason);assert.equal(JSON.stringify(kontakt),locked);
 console.log('PASS fluchtende Teilwaende: exakte Gruppe, unveraenderte Kontur und Bauteile, unterschiedliche Eigenschaften sowie gesperrte Nachbarwaende geschuetzt.');
}

{
 const r=room('neutral-auto',0,0,4,3);delete r.rects;r.points=[[0,0],[2,.04],[4,0],[4,3],[0,3]];r.walls={};const vorher=model([r]),nachher=JSON.parse(JSON.stringify(vorher));nachher.rooms[0].points[1][1]=0;
 const auswahl={room:r.id,wall:'p1'};C.normalisiereNeueWandfluchten(nachher,vorher,auswahl);assert.equal(C.geometry(nachher.rooms[0]).walls.length,4);assert.equal(auswahl.wall,'p0');close(C.geometry(nachher.rooms[0]).area,12);
 const unveraendert=JSON.parse(JSON.stringify(vorher));C.normalisiereNeueWandfluchten(unveraendert,vorher,null);assert.equal(JSON.stringify(unveraendert),JSON.stringify(vorher));
 console.log('PASS neue Flucht wird erst bei tatsächlicher Geometrieänderung automatisch vereint; aktuelle Auswahl bleibt erhalten.');
}

{
 const r=room('neutral-step',0,0,4,3);delete r.rects;r.points=[[0,0],[2,0],[2,.2],[4,.2],[4,3],[0,3]];r.walls={p0:{u:1.2,boundary:'outside',thickness:.2},p2:{u:1.2,boundary:'outside',thickness:.2}};const m=model([r]);m.version=3;m.components=[{id:'neutral-window',room:r.id,wall:'p2',type:'window',offset:.4,width:1,height:1,sill:1,u:1.2}];const prior=JSON.parse(JSON.stringify(m));
 const bewegung=C.moveWall(m,r.id,'p2',-.2,true);assert.equal(bewegung.ok,true,bewegung.reason);assert.equal(bewegung.points.length,5);C.applyGeometry(m,bewegung);const auswahl={room:r.id,wall:bewegung.wid};C.normalisiereNeueWandfluchten(m,prior,auswahl);assert.equal(C.geometry(r).walls.length,4);close(C.geometry(r).area,12);close(m.components[0].offset,2.4);close(C.geometry(r).walls.find(w=>w.id===auswahl.wall).len,4);
 const geteilt=JSON.parse(JSON.stringify(m));const gr=geteilt.rooms[0];gr.points.splice(1,0,[2,0]);gr.walls={p0:{u:1.2,thickness:.2},p1:{u:2,thickness:.2}};geteilt.components=[];const move=C.moveWall(geteilt,gr.id,'p0',.1,false);assert.equal(move.ok,true,move.reason);C.applyGeometry(geteilt,move);close(gr.points[0][1],.1);close(gr.points[1][1],.1);close(gr.points[2][1],.1);assert.equal(gr.walls.p1.u,2);
 const block=JSON.parse(JSON.stringify(prior));block.rooms[0].walls.p1={constraints:{length:.2}};assert.equal(C.moveWall(block,r.id,'p2',-.2,true).ok,false);
 console.log('PASS Polygonstufe ausrichten, Nullkante sicher entfernen, Fenster erhalten, gesamte Flucht verschieben und Masssperre beachten.');
}

{
 const polygon=()=>{const r=room('fixture-poly',0,0,4,3);delete r.rects;r.points=[[0,0],[4,0],[4,3],[0,3]];return r;},zone=(rects)=>Object.assign(C.freshZone('shaft','Neutraler Schacht',0,0),{id:'fixture-shaft',rects:[rects]});
 const a=polygon(),m=model([a]);m.version=3;a.walls.p0={u:1.2,boundary:'outside',neighborT:5,thickness:.2};m.components=[{id:'fixture-opening',room:a.id,wall:'p0',type:'window',offset:.5,width:1,height:1,sill:1,u:1.2}];const z=zone([3.5,1,1,1]);
 C.carveZone(m,z);m.rooms.push(z);close(C.geometry(a).area,11.5);assert.equal(a.points.length,8);assert.ok(C.validPoints(a.points));assert.equal(C.specialOverlap(m,z),false);const c=m.components[0],openingWall=wall(a,c.wall);close(c.offset,.5);assert.equal(a.walls[c.wall].u,1.2);assert.equal(openingWall.f,0);assert.equal(C.calc(m).rooms.filter(row=>!C.isSpecial(row.r)).length,1);
 for(const [fixture,shaft,pattern] of [[model([polygon()]),zone([1,1,1,1]),/Innenloch/],[model([polygon()]),zone([1,-1,1,5]),/trennen/],[model([polygon()]),zone([3.99,1,1,1]),/1 cm/]]){
   const before=JSON.stringify(fixture);assert.throws(()=>C.carveZone(fixture,shaft),pattern);assert.equal(JSON.stringify(fixture),before);
 }
 const locked=model([polygon()]);locked.version=10;locked.rooms[0].review={geometry:true,thermal:false};const before=JSON.stringify(locked);assert.throws(()=>C.carveZone(locked,z),/gesperrt/);assert.equal(JSON.stringify(locked),before);
 const diagonal=model([polygon()]);diagonal.rooms[0].points[1]=[4,.3];assert.throws(()=>C.carveZone(diagonal,z),/Diagonale/);
 const shared=model([polygon(),room('fixture-other',4,0,2,3)]);assert.throws(()=>C.carveZone(shared,zone([3.5,1,.5,1])),/Gemeinsame Wand/);
 const opening=model([polygon()]);opening.components=[{id:'fixture-window',room:'fixture-poly',wall:'p1',type:'window',offset:1,width:1,height:1,sill:1,u:1.2}];const beforeOpening=JSON.stringify(opening);assert.throws(()=>C.carveZone(opening,z),/Bauteil/);assert.equal(JSON.stringify(opening),beforeOpening);
 console.log('PASS orthogonal polygon shaft boundary notch, preserving existing window and material, rejection of hole, disjoint, sliver, locked, diagonal, shared wall and opening.');
}

{
 const a=room('delete',0,0,4,3);delete a.rects;a.points=[[0,0],[4,0],[4,2],[3.8,2.1],[4,3],[0,3]];const m=model([a]);m.version=3;const w=C.geometry(a).walls.find(w=>w.vertex===2),adj=C.geometry(a).walls.find(w=>w.vertex===3);a.walls[w.id]={u:1.9,boundary:'outside',neighborT:20,thickness:.15};a.walls[adj.id]={u:1.2,boundary:'outside',neighborT:20,thickness:.2};
 const before=JSON.stringify(m),target=w.a[0]<w.b[0]?'start':'end',p=C.wandsegmentEntfernenVorschau(m,a.id,w.id,target);
 assert(p.ok,p.reason);assert.equal(p.candidate.rooms[0].points.length,5);assert(C.validPoints(p.candidate.rooms[0].points));assert.equal(JSON.stringify(m),before);assert.equal(p.candidate.rooms[0].walls[p.wallId].u,1.2);assert.equal(p.candidate.rooms[0].walls[p.wallId].thickness,.2);assert.equal(p.candidate.rooms[0].confirmed,false);
 const blocked=JSON.parse(before);blocked.rooms[0].review={geometry:true,thermal:false};blocked.version=10;assert(!C.wandsegmentEntfernenVorschau(blocked,a.id,w.id,target).ok);
 const component={id:'blocked-window',room:a.id,wall:w.id,type:'window',width:.1,height:.5,sill:1,offset:0,u:1.2,confirmed:true};m.components.push(component);assert.match(C.wandsegmentEntfernenVorschau(m,a.id,w.id,target).reason,/Bauteile/);
 const plain=room('rectangle',0,0,4,3),rect=model([plain]),r=C.wandsegmentEntfernenVorschau(rect,plain.id,'n0','start');assert(r.ok,r.reason);assert.equal(r.candidate.rooms[0].points.length,3);assert.equal(r.candidate.version,3);
 console.log('PASS direct segment removal: explicit endpoint, valid closed room, surviving material, blocked attached object and lock, rectangle migration, preview non-mutating.');
}

{
 const a=room('magnet',0,0,4,3);delete a.rects;a.points=[[0,0],[1.5,.51],[4,1.333],[4,4],[0,4]];const m=model([a]);m.version=3;const old=JSON.stringify(m);
 const snap=C.polygonWinkelMagnet(a.points,1,true);assert(snap.guide);assert.notDeepEqual(snap.points,a.points);const n=C.editPolygon(m,a.id,snap.points,false,true);assert(n.ok,n.reason);C.applyGeometry(m,n);const w=C.geometry(a).walls[0];assert.equal(C.fluchtendeWandabschnitte(a,w.id).length,2);C.normalisiereNeueWandfluchten(m,JSON.parse(old),{room:a.id});assert.equal(a.points.length,4);
 const p=[[0,0],[1.5,.51],[4,1.333],[4,4],[0,4]];assert.equal(C.polygonWinkelMagnet(p,1,false).guide,null);
 assert.equal(C.polygonWinkelMagnet([[0,0],[1,1],[4,1.333],[4,4],[0,4]],1,true).guide,null);
 const unequal=JSON.parse(old),room2=unequal.rooms[0];room2.walls.p0={u:1,boundary:'outside',neighborT:20};room2.walls.p1={u:2,boundary:'outside',neighborT:20};let n2=C.editPolygon(unequal,room2.id,snap.points,false,true);assert(n2.ok,n2.reason);C.applyGeometry(unequal,n2);C.normalisiereNeueWandfluchten(unequal,JSON.parse(old),{});assert.equal(room2.points.length,5,'different thermal sections must stay separate');
 console.log('PASS precise sloped wall angle magnet, exact fusion, disabled magnet, real kink and distinct thermal properties preserved.');
}
