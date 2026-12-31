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
