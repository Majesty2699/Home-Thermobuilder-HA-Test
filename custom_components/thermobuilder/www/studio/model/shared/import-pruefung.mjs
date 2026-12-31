/* Shared import findings from current model; original historical reports stay unchanged. */
const ImportPruefung=(()=>{
function importKontext(modell,core){
 const raeume=new Map((modell?.rooms??[]).map(r=>[r.id,r])),bauteile=new Map((modell?.components??[]).map(c=>[c.id,c])),geometrien=new Map();
 return {raum:id=>raeume.get(id),bauteil:(id,raum)=>{const c=bauteile.get(id);return c?.room===raum?c:undefined;},geometrie:raum=>{if(!geometrien.has(raum.id))geometrien.set(raum.id,core.geometry(raum));return geometrien.get(raum.id);}};
}
function importPruefstatus(modell,issue,core,kontext=importKontext(modell,core)){
 const meldung=String(issue?.message??''),standard={offen:issue?.severity!=='info',meldung,aktion:null};
 if(issue?.severity!=='warning')return standard;
 const treffer=/^Heizkörper \(Objekt (\d+)\): Montagehöhe fehlt; Bodenposition dargestellt \(0 m, unbestätigt\)\.$/.exec(meldung);
 if(!treffer||issue.component!=='neon-radiator-'+treffer[1])return standard;
 const bauteil=kontext.bauteil(issue.component,issue.room),raum=kontext.raum(issue.room);
 if(bauteil?.type!=='radiator'||!raum)return standard;
 const wand=kontext.geometrie(raum).walls.find(w=>w.id===bauteil.wall),gueltig=wand&&[bauteil.sill,bauteil.height,bauteil.width,bauteil.offset,raum.h].every(Number.isFinite)&&bauteil.sill>=0&&bauteil.height>0&&bauteil.width>0&&bauteil.offset>=-1e-8&&bauteil.sill+bauteil.height<=raum.h+1e-8&&bauteil.offset+bauteil.width<=wand.len+1e-8;
 if(!gueltig)return {...standard,meldung:'Montagehöhe oder Objektmaße aktuell ungültig.',aktion:'Prüfe die tatsächliche Montagehöhe, Höhe und Wandposition im Editor.'};
 const cm=core.fmt(bauteil.sill*100,1)+' cm';
 if(bauteil.confirmed===true)return {offen:false,meldung:'Montagehöhe '+cm+' eingetragen und Objektmaße bestätigt.',aktion:'Aktuell erledigt; ursprünglicher Importhinweis bleibt im Archiv.'};
 if(bauteil.sill>0)return {offen:true,meldung:'Montagehöhe '+cm+' eingetragen; Bestätigung der Objektmaße fehlt.',aktion:'Prüfe die Montagehöhe und bestätige Position und Maße beim Objekt.'};
 return standard;
}
function offeneImportPruefpunkte(modell,core){const kontext=importKontext(modell,core);return (modell?.geometryImportIssues??[]).filter(issue=>importPruefstatus(modell,issue,core,kontext).offen);}
 return Object.freeze({importKontext,importPruefstatus,offeneImportPruefpunkte});
})();
export {ImportPruefung};
