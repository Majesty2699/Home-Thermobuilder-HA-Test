/* #203: Wall references follow physical remapping, never reused geometric IDs. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';globalThis.C=Core;',ctx);const C=ctx.C;
const anwenden=vm.runInNewContext(fs.readFileSync('src/fachlogik/grundriss/wandbewegung-anwenden.js','utf8')+';uebernehmeWandbewegung');
const rechteck=[[0,0],[4,0],[4,3],[0,3]],teilung=[[0,0],[2,0],[4,0],[4,3],[0,3]];
const hinweis=(id,severity,wall)=>({id,severity,message:severity==='info'?'Geprüft: Neutral':'Neutraler Wandhinweis',room:'demo',wall});
const projekt=issues=>{const m=C.initial(),r=m.rooms[0];m.version=3;r.points=structuredClone(rechteck);delete r.rects;m.components=[];m.geometryImportIssues=issues;return m;};
const json=v=>JSON.parse(JSON.stringify(v));
(async()=>{
 const {resolveImportIssue,offeneImportPruefpunkte,validateImportIssues}=await import('../../studio/model.mjs');
 const info=hinweis('reviewed','info','p2'),offen=hinweis('open','warning','p2'),fehler=hinweis('error','error','p1');
 const m=projekt(json([info,offen,fehler])),vorher=JSON.stringify(m),ziel=resolveImportIssue(m,offen,C),fehlerZiel=resolveImportIssue(m,fehler,C);
 const v=C.wandkontaktTeilungVorschau(m,'demo','p0',undefined,2);assert.equal(v.ok,true,v.reason);assert.equal(JSON.stringify(m),vorher);
 const direkt=C.editPolygon(m,'demo',teilung,true);assert.equal(direkt.ok,true,direkt.reason);assert.equal(JSON.stringify(m),vorher);
 anwenden(m,direkt,C.uebernehmeImportWandbezuege);
 assert.deepEqual(json(m.geometryImportIssues),json(v.kandidat.geometryImportIssues));assert.deepEqual(json(m.geometryImportIssues[0]),info);
 assert.equal(m.geometryImportIssues[1].wall,'p3');assert.equal(m.geometryImportIssues[2].wall,'p2');
 assert.deepEqual(json(resolveImportIssue(m,m.geometryImportIssues[1],C).position),json(ziel.position));
 assert.deepEqual(json(resolveImportIssue(m,m.geometryImportIssues[2],C).position),json(fehlerZiel.position));
 assert.equal(resolveImportIssue(m,m.geometryImportIssues[0],C),null);assert.equal(offeneImportPruefpunkte(m,C).length,2);
 const restored=json(m);validateImportIssues(restored);assert.deepEqual(json(resolveImportIssue(restored,restored.geometryImportIssues[1],C)),json(resolveImportIssue(m,m.geometryImportIssues[1],C)));
 // A warning on the actual split wall has no unique physical successor; both routes reject without editing.
 const mehrdeutig=projekt([hinweis('unsplit','warning','p0')]),vorMehrdeutig=JSON.stringify(mehrdeutig);
 for(const a of [C.wandkontaktTeilungVorschau(mehrdeutig,'demo','p0',undefined,2),C.editPolygon(mehrdeutig,'demo',teilung,true)]){assert.equal(a.ok,false);assert.match(a.reason,/unsplit.*p0.*nicht eindeutig/);}
 assert.equal(JSON.stringify(mehrdeutig),vorMehrdeutig);
 // Reviewed warnings on a split wall are inert history, but the explicit edit is still allowed.
 const abgeschlossen=projekt([hinweis('reviewed','info','p0')]);assert.equal(C.wandkontaktTeilungVorschau(abgeschlossen,'demo','p0',undefined,2).ok,true);assert.equal(C.editPolygon(abgeschlossen,'demo',teilung,true).ok,true);
 // A later reference edit cannot accidentally commit a preview for an outdated issue set.
 const stale=projekt([hinweis('open','warning','p2')]),entwurf=C.editPolygon(stale,'demo',teilung,true);stale.geometryImportIssues[0].wall='p1';const staleVor=JSON.stringify(stale);
 assert.throws(()=>anwenden(stale,entwurf,C.uebernehmeImportWandbezuege),/zwischen Vorschau/);assert.equal(JSON.stringify(stale),staleVor);
 // Rectangle-to-polygon conversion also reindexes physical walls. One shared application contract handles it.
 const flaeche=C.initial();flaeche.components=[];flaeche.geometryImportIssues=[hinweis('open','warning','s0')];const r=flaeche.rooms[0],alt=resolveImportIssue(flaeche,flaeche.geometryImportIssues[0],C),umwandlung=C.polygonize(flaeche,r);
 assert.equal(umwandlung.ok,true,umwandlung.reason);C.applyGeometry(flaeche,umwandlung);assert.deepEqual(json(resolveImportIssue(flaeche,flaeche.geometryImportIssues[0],C).position),json(alt.position));
 const vereint=C.vereineFluchtendeTeilwaende(m,'demo','p0');assert.equal(vereint.ok,true,vereint.reason);assert.equal(m.geometryImportIssues[1].wall,'p2');assert.deepEqual(json(resolveImportIssue(m,m.geometryImportIssues[1],C).position),json(ziel.position));
 console.log('PASS imported wall references: shared guided/direct split, physical reindex, inert review history, ambiguous-target rejection, atomic stale preview, conversion/merge and JSON roundtrip.');
})().catch(err=>{console.error(err);process.exitCode=1;});
