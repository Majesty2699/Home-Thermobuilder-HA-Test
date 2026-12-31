const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({console,Math});vm.runInContext(fs.readFileSync('core.js','utf8')+';this.C=Core;'+fs.readFileSync('src/fachlogik/einrichtung/raumpruef-befehl.js','utf8')+';this.B=raumpruefBefehl;',ctx);
const C=ctx.C,B=ctx.B,clone=o=>JSON.parse(JSON.stringify(o)),m=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json','utf8')),r=m.rooms[0],andere=m.rooms[1],nachbarVor=JSON.stringify(andere);
const ablehnen=(befehl,wert)=>{const vor=JSON.stringify(m);assert.throws(()=>B(C,m,r.id,befehl,wert));assert.equal(JSON.stringify(m),vor)};
const ausfuehren=(befehl,wert)=>{const vor=clone(m);B(C,m,r.id,befehl,wert);C.assertRoomReviewLocks(m,vor);assert.equal(JSON.stringify(andere),nachbarVor)};
ablehnen('geometrie-sperren');ablehnen('objekte-sperren');ablehnen('thermo-sperren');
r.confirmed=true;ausfuehren('geometrie-sperren');assert.equal(r.review.geometry,true);ablehnen('geometrie-sperren');ablehnen('objekte-sperren');
ausfuehren('positionen-bestaetigen');ausfuehren('objekte-sperren');assert.equal(r.review.objects,true);ausfuehren('thermo-sperren');assert.equal(r.review.thermal,true);assert.equal(C.raumFreigabeStatus(m,r).released,true);assert.equal(C.raumFreigabeStatus(m,r).fullyReleased,false);ablehnen('thermo-sperren');ausfuehren('thermo-loesen');
for(const c of m.components.filter(c=>c.room===r.id&&c.type==='radiator'))c.radiatorNominalConfirmed=true;
ausfuehren('thermo-sperren');assert.equal(r.review.thermal,true);ablehnen('kein-heizkoerper',true);
ausfuehren('objekte-loesen');assert.deepEqual(clone(r.review),{geometry:true,objects:false,thermal:true});assert.equal(C.raumFreigabeStatus(m,r).released,false);
ausfuehren('objekte-sperren');assert.equal(C.raumFreigabeStatus(m,r).released,true);
ausfuehren('geometrie-loesen');assert.deepEqual(clone(r.review),{geometry:false,objects:true,thermal:true});ausfuehren('geometrie-sperren');
ausfuehren('thermo-loesen');assert.deepEqual(clone(r.review),{geometry:true,objects:true,thermal:false});ablehnen('kein-heizkoerper',true);ablehnen('unbekannt');
const legacy=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick.json','utf8')),l=legacy.rooms[0],vor=clone(legacy);B(C,legacy,l.id,'pruefung-aktualisieren');C.assertRoomReviewLocks(legacy,vor);assert.deepEqual(clone(l.review),{geometry:true,objects:false,thermal:false});
console.log('PASS explicit room-review commands: sequence, independent unlock, same shared lock validator, rejected commands atomic, legacy migration and untouched neighbor.');
// Minimal DOM adapter test (not a browser) verifies the view only requests
// the central modification callback, and its command uses the latest model.
vm.runInContext(fs.readFileSync('src/fachlogik/einrichtung/einrichtungsstand.js','utf8')+';this.E=Einrichtungsstand;'+fs.readFileSync('src/view/layout-planer/raumpruefung.js','utf8')+';this.V=erstelleRaumpruefungsAnsicht;',ctx);
const nodes=new Map();
class Element{
 constructor(){this.id='';this.disabled=false;this.children=[];}
 set innerHTML(html){this.html=html;for(const match of html.matchAll(/id="([^"]+)"/g)){const node=new Element();node.id=match[1];nodes.set(node.id,node);}}
 get innerHTML(){return this.html??'';}
 prepend(el){this.children.unshift(el);if(el.id)nodes.set(el.id,el);}
 append(el){this.children.push(el);if(el.id)nodes.set(el.id,el);}
 insertBefore(el){this.append(el);}
 querySelector(sel){return sel==='details'?null:new Element();}
 querySelectorAll(){return [];}
}
const inspektor=new Element();nodes.set('inspector',inspektor);
let live=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json','utf8'));live.rooms[0].confirmed=true;
const auftraege=[],view=ctx.V({document:{getElementById:id=>nodes.get(id),createElement:()=>new Element()},core:C,einrichtungsstand:ctx.E,modellLesen:()=>live,raumLesen:()=>live.rooms[0],normErgebnisLesen:()=>C.calc(live),aendern:(fn,text)=>auftraege.push({fn,text}),ansichtSetzen:()=>{},raumWaehlen:()=>{},wandWaehlen:()=>{},bauteilWaehlen:()=>{},pruefpunktOeffnen:()=>{},planungsangabenLesen:()=>[]});
const vorher=JSON.stringify(live);view.render();assert.equal(JSON.stringify(live),vorher);assert.equal(auftraege.length,0);nodes.get('review-geometry').onclick();assert.equal(auftraege.length,1);assert.equal(JSON.stringify(live),vorher);
const vorgaenger=live;live=clone(live);auftraege[0].fn();assert.equal(live.rooms[0].review.geometry,true);assert.equal(vorgaenger.rooms[0].review.geometry,false);
console.log('PASS view renders read-only, explicit command is handed to common change adapter and resolves the current room by ID.');
