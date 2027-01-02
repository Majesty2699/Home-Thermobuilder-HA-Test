const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;'+fs.readFileSync('materials.js','utf8')+';this.M=MaterialTools;'+fs.readFileSync('src/fachlogik/wandmaterial-vorgaben.js','utf8')+';this.V=WandmaterialVorgaben;'+fs.readFileSync('src/fachlogik/einrichtung/einrichtungsstand.js','utf8')+';this.E=Einrichtungsstand;',ctx);
const {C,M,V,E}=ctx,copy=x=>JSON.parse(JSON.stringify(x));
const a={name:'Neutral A',lambda:.7,provenance:'derived'},code='wall-material-thickness-conflict';
function basis(shared=false,measured=true){
 const m=C.initial(),r=m.rooms[0];m.version=13;m.components=[];if(shared){m.rooms.push(C.freshRoom('Neutral B',4.25,0,3,3));m.rooms[1].id='neutral-b';}
 for(const room of m.rooms){room.confirmed=true;room.review={geometry:true,objects:true,thermal:false,noRadiator:true};for(const w of C.geometry(room).walls)room.walls[w.id]={u:1,boundary:'outside',neighborT:5,...(measured?{thickness:.25}:{})};}
 if(shared){r.walls.e0.boundary=m.rooms[1].id;m.rooms[1].walls.w0.boundary=r.id;}
 const wall=C.geometry(r).walls.find(w=>w.id===(shared?'e0':'n0'));V.einzelwand(m,r,wall,a,C,M);return m;
}
const fixtures=[];
const check=(name,m,wanted)=>{
 const raw=JSON.stringify(m);C.assertWallGroups(m);
 const issues=m.rooms.map(r=>Array.from(C.roomThermalIssues(m,r).filter(x=>x.code===code),x=>x.id));
 assert.deepEqual(copy(issues),wanted,name);assert.equal(JSON.stringify(m),raw);
 const result=C.calc(m),blocked=wanted.map(x=>!!x.length);
 for(let i=0;i<blocked.length;i++)if(blocked[i])assert.equal(result.rooms[i].thermalReview.released,false,name);
 fixtures.push({name,m,issues,load:result.rooms.map(r=>r.load)});
};
const good=basis();good.rooms[0].review.thermal=true;assert.equal(C.calc(good).rooms[0].thermalReview.released,true);check('matching confirmed wall',good,[[]]);
const stale=copy(good);stale.rooms[0].walls.n0.thickness=.5;check('stale linked locked import',stale,[['n0']]);assert.equal(C.calc(stale).total,null);
const prior=copy(stale);prior.rooms[0].review.thermal=false;assert.throws(()=>C.assertNewRoomReviews(stale,prior),/Raumwärmedaten/);
const status=E.beurteile(stale,C);assert.equal(status.stand.thermo.status,'rot');assert.equal(status.stand.grundriss.status,'gruen');assert.equal(status.stand.objekte.status,'gruen');
assert.match(E.pruefziel(stale,C,stale.rooms[0],{code,id:'n0'}).text,/Schichtdicke/);
const normal=copy(prior),r=normal.rooms[0];C.setWallProperty(normal,r,C.geometry(r).walls.find(w=>w.id==='n0'),'thickness',.5);
assert.equal(r.walls.n0.u,1.130856);assert.equal(r.walls.n0.uConstruction.layers[0].cm,50);r.review.thermal=true;check('normal thickness edit recomputes',normal,[[]]);assert.equal(C.calc(normal).rooms[0].thermalReview.released,true);
const unlinked=copy(stale);delete unlinked.rooms[0].walls.n0.uThicknessLinked;check('explicit independent layers not linked',unlinked,[[]]);assert.equal(C.calc(unlinked).rooms[0].thermalReview.released,true);
const estimated=basis(false,false);estimated.rooms[0].review.thermal=true;check('unchanged estimated fallback geometry',estimated,[[]]);
const tolerance=copy(good);tolerance.rooms[0].walls.n0.thickness=.2504;check('submillimetre tolerated as normal material contract',tolerance,[[]]);
const shared=basis(true);for(const r of shared.rooms)r.review.thermal=true;check('both contact faces consistent',shared,[[],[]]);assert.ok(C.calc(shared).rooms.every(row=>row.thermalReview.released));
const staleShared=copy(shared);const q=staleShared.rooms[0].walls.e0;q.uConstruction.layers[0].cm=50;q.uConstruction.u=q.u=C.round(1/(.13+.13+.5/.7),6);
const p=staleShared.rooms[1].walls.w0;p.uConstruction=copy(q.uConstruction);p.u=q.u;delete p.uThicknessLinked;check('one linked bad layer on both thermal side releases',staleShared,[['e0'],['w0']]);assert.equal(C.calc(staleShared).total,null);
if(process.argv.includes('--fixture')) console.log(JSON.stringify(fixtures));else console.log('PASS #149: stale linked layer thickness detected, both physical wall sides blocked, normal edit recalculates; manual and estimated layers preserved.');
