const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const quelle=fs.readFileSync('core.js','utf8'),instrumentiert=quelle.replace('function roomThermalIssues(model,r,kontext=null){','function roomThermalIssues(model,r,kontext=null){globalThis.thermischePruefungen++;');
assert.notEqual(quelle,instrumentiert);
const ctx=vm.createContext({console,Math,thermischePruefungen:0});vm.runInContext(instrumentiert+';this.C=Core;'+fs.readFileSync('src/fachlogik/einrichtung/einrichtungsstand.js','utf8')+';this.E=Einrichtungsstand;',ctx);
const C=ctx.C,E=ctx.E,haus=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json','utf8')),original=JSON.stringify(haus);
for(const raum of haus.rooms){
 const physik=C.roomThermalIssues(haus,raum),snapshot=JSON.stringify(physik);
 assert.equal(JSON.stringify(C.roomReleaseIssues(haus,raum,physik)),JSON.stringify(C.roomReleaseIssues(haus,raum)));
 assert.equal(JSON.stringify(C.roomGeometryIssues(haus,raum,false,physik)),JSON.stringify(C.roomGeometryIssues(haus,raum,false)));
 assert.equal(JSON.stringify(physik),snapshot);
}
ctx.thermischePruefungen=0;const berechnet=C.calc(haus);assert.equal(ctx.thermischePruefungen,haus.rooms.length);assert.equal(berechnet.total,null);
ctx.thermischePruefungen=0;const stand=E.zeige(haus,C);assert.equal(ctx.thermischePruefungen,haus.rooms.length);assert.equal(stand.empfohlen,'grundriss');
assert.equal(JSON.stringify(haus),original);
const fertig=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick.json','utf8'));ctx.thermischePruefungen=0;assert.ok(Math.abs(C.calc(fertig).total-2654.598605)<1e-6);assert.equal(ctx.thermischePruefungen,fertig.rooms.length);
console.log('PASS once-per-room thermal issue derivation in calculation and setup; exact issue lists, untouched snapshot, released and unreleased loads.');
const modern=JSON.parse(JSON.stringify(fertig));modern.version=12;for(const r of modern.rooms)r.review.objects=true;
assert.equal(C.raumFreigabeStatus(modern,modern.rooms[0]).released,true);
const altStatus=JSON.stringify(modern);assert.equal(E.zeige(modern,C).stand.pruefung.text,'6 von 6 Räumen vollständig freigegeben.');assert.equal(JSON.stringify(modern),altStatus);
modern.rooms[0].review.objects=false;
const pause=C.raumFreigabeStatus(modern,modern.rooms[0]);assert.equal(pause.geometry,true);assert.equal(pause.thermal,true);assert.equal(pause.objects,false);assert.equal(pause.issues.length,0);assert.equal(pause.released,false);assert.equal(C.calc(modern).total,null);assert.equal(E.zeige(modern,C).stand.pruefung.text,'5 von 6 Räumen vollständig freigegeben.');
assert.equal(C.raumFreigabeStatus(fertig,fertig.rooms[0]).released,true); // old two-stage project remains valid
vm.runInContext(fs.readFileSync('src/fachlogik/massketten-vorschau.js','utf8')+';this.M=MasskettenVorschau;',ctx);
const basis=C.initial();basis.version=12;basis.rooms[0].review={geometry:false,objects:true,thermal:false};basis.rooms[0].confirmed=false;
const entwurf=JSON.parse(JSON.stringify(basis));entwurf.rooms[0].rects[0][0]+=.2;
assert.match(ctx.M.text(ctx.M.pruefen(basis,entwurf,C),basis),/Objekte gesperrt/);
console.log('PASS unified release status after independent unlock, legacy compatibility, exact setup count and object lock in the geometry preview.');

// Both sides of a dimensional preview are independently indexed, never stale.
{
 const measured=Function('let g=0,c=0;'+quelle.replace('function geometry(room){','function geometry(room){g++;').replace('function wallContacts(model,r,w,geometrieLesen=geometry){','function wallContacts(model,r,w,geometrieLesen=geometry){c++;')+';return {C:Core,reset:()=>{g=0;c=0},counts:()=>[g,c]}')();
 const prior=JSON.parse(JSON.stringify(haus)),candidate=JSON.parse(JSON.stringify(prior)),r=candidate.rooms[0];if(r.points)r.points=r.points.map(p=>[p[0]+.001,p[1]]);else r.rects=r.rects.map(q=>[q[0]+.001,q[1],q[2],q[3]]);
 const a=JSON.stringify(prior),b=JSON.stringify(candidate),expected=ctx.M.pruefen(prior,candidate,C);
 measured.reset();const actual=ctx.M.pruefen(prior,candidate,measured.C);assert.equal(JSON.stringify(actual),JSON.stringify(expected));assert.deepEqual(measured.counts(),[2*prior.rooms.length,2*prior.rooms.reduce((n,r)=>n+C.geometry(r).walls.length,0)]);
 assert.equal(JSON.stringify(prior),a);assert.equal(JSON.stringify(candidate),b);
 if(r.points)r.points=r.points.map(p=>[p[0]+.001,p[1]]);else r.rects=r.rects.map(q=>[q[0]+.001,q[1],q[2],q[3]]);
 measured.reset();assert.notEqual(JSON.stringify(ctx.M.pruefen(prior,candidate,measured.C)),JSON.stringify(actual));assert.equal(measured.counts()[0],2*prior.rooms.length);
 console.log('PASS measure preview: one geometry and one contact analysis per face for each of the two immutable states.');
}

// Room lock comparison uses one independent context per immutable model,
// not a fresh geometry/contact scan for every lock scope and room.
{
 const measured=Function('let g=0,c=0;'+quelle.replace('function geometry(room){','function geometry(room){g++;').replace('function wallContacts(model,r,w,geometrieLesen=geometry){','function wallContacts(model,r,w,geometrieLesen=geometry){c++;')+';return {C:Core,reset:()=>{g=0;c=0},counts:()=>[g,c]}')();
 const m=JSON.parse(JSON.stringify(fertig));m.version=12;for(const r of m.rooms)r.review.objects=true;
 const candidate=JSON.parse(JSON.stringify(m));candidate.name='Neutraler Name';
 const vor=JSON.stringify(m),nach=JSON.stringify(candidate),walls=m.rooms.reduce((n,r)=>n+C.geometry(r).walls.length,0);
 measured.reset();measured.C.assertRoomReviewLocks(candidate,m);assert.deepEqual(measured.counts(),[2*m.rooms.length,2*walls]);assert.equal(JSON.stringify(m),vor);assert.equal(JSON.stringify(candidate),nach);
 const wrong=JSON.parse(nach);wrong.rooms[0].walls[Object.keys(wrong.rooms[0].walls)[0]].u+=.1;
 assert.throws(()=>measured.C.assertRoomReviewLocks(wrong,m),/Gesperrte Wärmedaten/);
 measured.reset();measured.C.assertRoomReviewLocks(candidate,m);assert.deepEqual(measured.counts(),[2*m.rooms.length,2*walls]);
 console.log('PASS geometry/object/thermal lock signatures share fresh per-model context; retained scope, conflict detection and read-only input.');
}

// One canonical, lazy room/wall object index is shared by calculation, locks
// and 3D rendering. Only references are indexed, never duplicate model data.
{
 const model=JSON.parse(JSON.stringify(fertig));model.version=12;for(const r of model.rooms)r.review.objects=true;
 let scans=0,visits=0;Object.defineProperty(model.components,'filter',{value:function(fn,thisArg){scans++;return Array.prototype.filter.call(this,(v,i,a)=>{visits++;return fn.call(thisArg,v,i,a);})}});
 const count=model.components.length,raw=JSON.stringify(model),kontext=C.berechnungsKontext(model);
 const r=model.rooms.find(r=>Array.prototype.some.call(model.components,c=>c.room===r.id)),c=model.components.find(c=>c.room===r.id),w=C.geometry(r).walls.find(w=>w.id===c.wall);
 assert.ok(kontext.bauteile(r,w).includes(c));assert.ok(kontext.bauteile(r).includes(c));assert.equal(kontext.bauteile(r,w),kontext.bauteile(r,w));
 for(const raum of model.rooms){const expected=Array.prototype.filter.call(model.components,c=>c.room===raum.id);assert.equal(JSON.stringify(kontext.bauteile(raum)),JSON.stringify(expected));}
 const actual=C.calc(model),basis=C.calc(JSON.parse(raw));assert.equal(JSON.stringify(actual),JSON.stringify(basis));assert.equal(scans,0);assert.equal(visits,0);
 const candidate=JSON.parse(raw);candidate.name='Neutral';C.assertRoomReviewLocks(candidate,model);assert.equal(scans,0);
 assert.equal(JSON.stringify(model),raw);assert.equal(model.components.length,count);
 const copy=JSON.parse(raw);copy.components=copy.components.filter(x=>x.id!==c.id);const fresh=C.berechnungsKontext(copy);assert.ok(!fresh.bauteile(copy.rooms.find(x=>x.id===r.id)).some(x=>x.id===c.id));
 assert.ok(kontext.bauteile(r).includes(c)); // previous context only represents its immutable input
 console.log('PASS canonical object references, room/wall ownership index, zero full-array filter scans during heat calculation/lock validation, fresh lookup after edits.');
}
