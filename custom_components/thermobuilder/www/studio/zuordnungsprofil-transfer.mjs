import {markerPosition,coverMembers,validateCoverMarkers} from './model.mjs?v=1.2.8';
import {roomSlots,slotKey,gueltigeMessquellen,gueltigeKontaktPolaritaeten} from './room-bindings.mjs?v=1.2.8';
import {validiereFreieMessrollen} from './freie-messrollen.mjs?v=1.2.8';
import {validateRadiatorBinding} from './model/heizung/heizkoerper-daten.mjs?v=1.2.8';
import {istHaEntitaet,haGeraeteDomaene} from './model/shared/objekt-sensorrollen.mjs?v=1.2.8';
/* Fachlogik für private Zuordnungsprofil-Dateien. Keine Modell-, Speicher- oder HA-Schreibbefehle. */
const format='thermobuilder-zuordnungsprofil',maxBytes=60000;
const felder=['co2','energy','energyCounters','weather','sun','devices','consumers','markers','radiators','roomSources','notIntended','expectationMode','expectedSensors','measurementSources','contactPolarities','customMeasurements'];
const labels={co2:'CO2-Sensoren',energy:'Energiemesswerte',energyCounters:'Energiezähler',weather:'Wetter',sun:'Sonnenstand',devices:'Geräte',consumers:'Einzelverbraucher',markers:'Gerätepositionen',radiators:'Heizkörper',roomSources:'HA-Raumfilter',notIntended:'Optionale Funktionen (alt)',expectationMode:'Sensorstandard',expectedSensors:'Vorgesehene Funktionen',measurementSources:'Numerische Quellen',contactPolarities:'Kontaktlogik',customMeasurements:'Freie Messrollen'};
const bytes=wert=>new TextEncoder().encode(JSON.stringify(wert)).length;
// HA validates UTF-8 JSON with a space after each structural comma and colon.
// Profile numbers are integer centimetres; valid strings/booleans use the same
// JSON encoding in either runtime. Keep file size separate from stored size.
function serverBytes(wert){
 function trennzeichen(v){if(Array.isArray(v))return Math.max(0,v.length-1)+v.reduce((n,x)=>n+trennzeichen(x),0);if(v&&typeof v==='object'){const eintraege=Object.values(v);return Math.max(0,eintraege.length-1)+eintraege.length+eintraege.reduce((n,x)=>n+trennzeichen(x),0);}return 0;}
 return bytes(wert)+trennzeichen(wert);
}
// Do not duplicate the server's profile normalization. This preflight uses
// the same raw JSON byte bound; HA also checks the actual normalized result
// (including retained detached records) before accepting a Store write.
function pruefeZuordnungsprofilGroesse(profil){
 if(serverBytes(profil)>maxBytes)throw Error('Zuordnungsprofil überschreitet 60.000 Byte. Zuordnungen oder Gerätenamen reduzieren.');
}
function sichererWert(wert,tiefe=0){
 if(tiefe>16)throw Error('Profil ist zu tief verschachtelt');
 if(wert===null||typeof wert==='string'||typeof wert==='boolean'||typeof wert==='number'&&Number.isFinite(wert))return;
 if(!wert||typeof wert!=='object')throw Error('Ungültiger Profilwert');
 for(const [schluessel,inhalt] of Object.entries(wert)){if(['__proto__','constructor','prototype'].includes(schluessel))throw Error('Ungültiger Profilschlüssel');sichererWert(inhalt,tiefe+1);}
}
function geprueft(profil){
 if(!profil||typeof profil!=='object'||Array.isArray(profil)||Object.keys(profil).some(schluessel=>!felder.includes(schluessel)))throw Error('Unbekannte Zuordnungsfelder');
 sichererWert(profil);pruefeZuordnungsprofilGroesse(profil);return structuredClone(profil);
}
// The source file must satisfy its role/shape contract before it can become a
// comparison or a target draft. Target-object and coupled-unit validation
// remain in pruefeProfilUebernahme, after explicit group/structure selection.
// No catalog presence requirement: temporarily unavailable devices are valid IDs.
export function pruefeProfilRollen(profil){
 const fehler=[],objekt=wert=>!!wert&&typeof wert==='object'&&!Array.isArray(wert),abgelehnt=(pfad,grund)=>fehler.push(pfad+': '+grund);
 const entitaet=(pfad,wert,domains,pflicht=false)=>{
  if(wert===null||wert===undefined||wert===''){if(pflicht)abgelehnt(pfad,'Entität fehlt');return;}
  if(!istHaEntitaet(wert)||!domains.includes(wert.split('.')[0]))abgelehnt(pfad,'unzulässige Entität (erwartet: '+domains.join(' / ')+')');
 };
 const karte=(feld,callback)=>{if(!Object.hasOwn(profil,feld))return;const werte=profil[feld];if(!objekt(werte)){abgelehnt(feld,'Zuordnungstabelle erwartet');return;}for(const [id,wert] of Object.entries(werte))callback(feld+'.'+id,wert,id);};
 const zeilen=(feld,erlaubt,callback)=>{if(!Object.hasOwn(profil,feld))return;const werte=profil[feld];if(!Array.isArray(werte)){abgelehnt(feld,'Liste erwartet');return;}for(const [i,wert] of werte.entries()){
  const pfad=feld+'['+i+']';if(!objekt(wert)||Object.keys(wert).some(key=>!erlaubt.includes(key))){abgelehnt(pfad,'ungültige Felder');continue;}callback(pfad,wert);
 }};
 karte('co2',(pfad,wert)=>entitaet(pfad,wert,['sensor']));
 for(const [feld,rollen] of [['energy',['solarW','gridW','batteryW','houseW','priceEurKWh']],['energyCounters',['solarKWh','houseKWh','gridImportKWh','gridExportKWh','batteryChargeKWh','batteryDischargeKWh']]])karte(feld,(pfad,wert,rolle)=>{if(!rollen.includes(rolle))abgelehnt(pfad,'unbekannte Energierolle');else entitaet(pfad,wert,['sensor']);});
 for(const feld of ['weather','sun'])entitaet(feld,profil[feld],[feld]);
 karte('radiators',(pfad,wert)=>{if(!objekt(wert)){abgelehnt(pfad,'Heizkörperrollen erwartet');return;}for(const [rolle,id] of Object.entries(wert))try{validateRadiatorBinding({[rolle]:id});}catch(e){abgelehnt(pfad+'.'+rolle,e.message);}});
 zeilen('devices',['entity','room','kind','label'],(pfad,wert)=>{
  if(wert.entity==null||wert.entity==='')return;const domain=haGeraeteDomaene(wert.kind);if(!domain){abgelehnt(pfad+'.kind','unbekannte Geräteart');return;}entitaet(pfad+'.entity',wert.entity,[domain],true);
 });
 zeilen('consumers',['id','room','label','power','counter'],(pfad,wert)=>{entitaet(pfad+'.power',wert.power,['sensor']);entitaet(pfad+'.counter',wert.counter,['sensor']);if(!wert.power&&!wert.counter)abgelehnt(pfad,'Mindestens ein Verbrauchssensor erforderlich');});
 zeilen('markers',['id','room','kind','label','positionCm','entity','consumer','coverOpenings'],(pfad,wert)=>{
  if(wert.kind==='consumer'){if(wert.entity!=null&&wert.entity!=='')abgelehnt(pfad+'.entity','Verbraucherobjekt erlaubt keine direkte Entität');return;}
  const domain=haGeraeteDomaene(wert.kind);
  if(!['light','sensor','switch','fan','cover','window','door','climate'].includes(wert.kind)||!domain){abgelehnt(pfad+'.kind','unbekannte Geräteart');return;}
  entitaet(pfad+'.entity',wert.entity,[domain]);if(wert.consumer)abgelehnt(pfad+'.consumer','Verbraucherzuordnung nur für Verbraucherobjekte');
 });
 zeilen('customMeasurements',['id','scope','object','label','entity','attribute','unit'],(pfad,wert)=>{entitaet(pfad+'.entity',wert.entity,['sensor','number','climate']);if(typeof wert.entity==='string'&&wert.entity.startsWith('climate.')&&!wert.attribute)abgelehnt(pfad+'.attribute','Klima-Attribut erforderlich');});
 karte('measurementSources',(pfad,wert)=>{if(!objekt(wert)||Object.keys(wert).sort().join(',')!=='attribut,einheit,entitaet'||typeof wert.attribut!=='string'||typeof wert.einheit!=='string'){abgelehnt(pfad,'ungültige Attributquelle');return;}entitaet(pfad+'.entitaet',wert.entitaet,['sensor','number','climate'],true);});
 karte('contactPolarities',(pfad,wert)=>{if(!objekt(wert)||Object.keys(wert).sort().join(',')!=='entitaet,invertiert'||wert.invertiert!==true){abgelehnt(pfad,'ungültige Kontaktlogik');return;}entitaet(pfad+'.entitaet',wert.entitaet,['binary_sensor'],true);});
 karte('roomSources',(pfad,wert)=>{if(!objekt(wert)||Object.keys(wert).sort().join(',')!=='areaId,labelIds'||typeof wert.areaId!=='string'||!Array.isArray(wert.labelIds)||wert.labelIds.some(label=>typeof label!=='string'))abgelehnt(pfad,'ungültige HA-Raumquelle');});
 for(const feld of ['expectedSensors','notIntended'])if(Object.hasOwn(profil,feld)&&(!Array.isArray(profil[feld])||profil[feld].some(wert=>typeof wert!=='string')))abgelehnt(feld,'Liste von Sensorrollen erwartet');
 if(Object.hasOwn(profil,'expectationMode')&&profil.expectationMode!=='optional')abgelehnt('expectationMode','unbekannter Sensorstandard');
 if(fehler.length)throw Error('Profilimport nicht möglich. '+fehler.join(' · '));
 return profil;
}
async function projektKennung(modell){
 const daten=JSON.stringify([modell.name??'',(modell.rooms??[]).map(raum=>raum.id).sort()]);const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(daten));return Array.from(new Uint8Array(hash),wert=>wert.toString(16).padStart(2,'0')).join('');
}
const sichereId=wert=>typeof wert==='string'&&/^[A-Za-z0-9_-]{1,120}$/.test(wert)&&!['__proto__','constructor','prototype'].includes(wert);
const beschriftung=wert=>typeof wert==='string'?wert.slice(0,120):'';
function modellStruktur(modell){return {raeume:(modell.rooms??[]).map(raum=>({id:raum.id,name:beschriftung(raum.name)})),bauteile:(modell.components??[]).map(bauteil=>({id:bauteil.id,raum:bauteil.room,typ:bauteil.type,name:beschriftung(bauteil.name),fluegel:(bauteil.panes??[]).filter(feld=>feld.leaf).map(feld=>({id:feld.leaf.id,rolle:feld.leaf.role??'window'}))}))};}
function gepruefteStruktur(struktur){
 if(!struktur||Object.keys(struktur).sort().join(',')!=='bauteile,raeume'||!Array.isArray(struktur.raeume)||struktur.raeume.length>200||!Array.isArray(struktur.bauteile)||struktur.bauteile.length>800)throw Error('Ungültige Quellstruktur');sichererWert(struktur);
 const raeume=new Set(),bauteile=new Set();for(const raum of struktur.raeume){if(!raum||Object.keys(raum).sort().join(',')!=='id,name'||!sichereId(raum.id)||raeume.has(raum.id)||typeof raum.name!=='string'||raum.name.length>120)throw Error('Ungültiger Quellraum');raeume.add(raum.id);}
 for(const c of struktur.bauteile){if(!c||Object.keys(c).sort().join(',')!=='fluegel,id,name,raum,typ'||!sichereId(c.id)||bauteile.has(c.id)||!raeume.has(c.raum)||!['radiator','window','balcony','door','ventilation','shutter'].includes(c.typ)||typeof c.name!=='string'||c.name.length>120||!Array.isArray(c.fluegel)||c.fluegel.length>24)throw Error('Ungültiges Quellbauteil');bauteile.add(c.id);const ids=new Set();for(const f of c.fluegel){if(!f||Object.keys(f).sort().join(',')!=='id,rolle'||!sichereId(f.id)||ids.has(f.id)||!['door','window'].includes(f.rolle))throw Error('Ungültiger Quellflügel');ids.add(f.id);}}
 return structuredClone(struktur);
}
function alteQuellstruktur(profil){const ids=new Set(),add=id=>{if(sichereId(id))ids.add(id);};for(const feld of ['co2','roomSources'])Object.keys(profil[feld]??{}).forEach(add);for(const feld of ['devices','consumers','markers'])for(const zeile of profil[feld]??[])add(zeile.room);for(const rolle of profil.customMeasurements??[])if(rolle.scope==='room')add(rolle.object);for(const feld of ['notIntended','expectedSensors','measurementSources','contactPolarities'])for(const key of Array.isArray(profil[feld])?profil[feld]:Object.keys(profil[feld]??{})){const [scope,id]=key.split('|');if(['room','profile'].includes(scope))add(id);}return {raeume:[...ids].map(id=>({id,name:''})),bauteile:[]};}
export async function exportiereZuordnungsprofil(modell,profil){const datei={format,version:2,projekt:await projektKennung(modell),bindings:geprueft(profil),struktur:gepruefteStruktur(modellStruktur(modell))};if(bytes(datei)>120000)throw Error('Zuordnungsdatei zu groß');return datei;}
export async function leseZuordnungsdatei(modell,datei){
 if(!datei||typeof datei!=='object'||Array.isArray(datei)||datei.format!==format||![1,2].includes(datei.version)||Object.keys(datei).sort().join(',')!==(datei.version===1?'bindings,format,projekt,version':'bindings,format,projekt,struktur,version')||typeof datei.projekt!=='string'||!(/^[a-f0-9]{64}$/.test(datei.projekt))||bytes(datei)>120000)throw Error('Falsches Dateiformat');
 const bindings=pruefeProfilRollen(geprueft(datei.bindings)),struktur=datei.version===2?gepruefteStruktur(datei.struktur):alteQuellstruktur(bindings);
 return {bindings,struktur,fremd:datei.projekt!==await projektKennung(modell),version:datei.version};
}
export async function importiereZuordnungsprofil(modell,datei){const eingang=await leseZuordnungsdatei(modell,datei);if(eingang.fremd)throw Error('Anderes Projekt: ausdrückliche Zuordnung erforderlich');return eingang.bindings;}
function validiereZielwahl(quelle,ziel,auswahl,erlaubt){const eingabe=auswahl??{},benutzt=new Set(),ergebnis={};for(const [id,target] of Object.entries(eingabe)){if(!target)continue;if(!quelle.some(row=>row.id===id)||!ziel.some(row=>row.id===target&&erlaubt(quelle.find(q=>q.id===id),row))||benutzt.has(target))throw Error('Ungültige oder doppelte Zielzuordnung');benutzt.add(target);ergebnis[id]=target;}return ergebnis;}
/** Explicit cross-project transfer. Unmapped objects are omitted, unrelated target bindings preserved. No model writes. */
export function profilAufAndereStruktur(modell,aktuell,eingang,{raeume={},bauteile={},fluegel={}}={}){
 const alt=geprueft(aktuell),quelle=pruefeProfilRollen(geprueft(eingang.bindings)),struktur=gepruefteStruktur(eingang.struktur),ziel=modellStruktur(modell),raumMap=validiereZielwahl(struktur.raeume,ziel.raeume,raeume,()=>true),bauteilMap=validiereZielwahl(struktur.bauteile,ziel.bauteile,bauteile,(a,b)=>a.typ===b.typ&&raumMap[a.raum]===b.raum),fluegelMap={},ausgelassen=[];
 for(const [key,target] of Object.entries(fluegel)){if(!target)continue;const [cid,fid,...rest]=key.split('|'),a=struktur.bauteile.find(c=>c.id===cid)?.fluegel.find(f=>f.id===fid),b=ziel.bauteile.find(c=>c.id===bauteilMap[cid])?.fluegel.find(f=>f.id===target);if(rest.length||!a||!b||a.rolle!==b.rolle||Object.entries(fluegelMap).some(([k,v])=>k.startsWith(cid+'|')&&v===target))throw Error('Ungültige oder doppelte Flügelzuordnung');fluegelMap[key]=target;}
 const ergebnis=structuredClone(alt),skip=(group,id,grund='Kein ausdrückliches Ziel')=>ausgelassen.push({gruppe:group,id:String(id),grund}),room=id=>Object.hasOwn(raumMap,id)?raumMap[id]:null,component=id=>Object.hasOwn(bauteilMap,id)?bauteilMap[id]:null;
 const mergeMap=(feld,werte)=>{if(Object.keys(werte).length)ergebnis[feld]={...(ergebnis[feld]??{}),...werte};};
 const mapGruppe=(feld,abbildung)=>{const werte={};for(const [id,wert] of Object.entries(quelle[feld]??{})){const target=abbildung(id);if(!target){skip(feld,id);continue;}werte[target]=wert;}mergeMap(feld,werte);};
 for(const feld of ['energy','energyCounters'])mergeMap(feld,quelle[feld]??{});for(const feld of ['weather','sun'])if(quelle[feld])ergebnis[feld]=quelle[feld];
 for(const feld of ['co2','roomSources'])mapGruppe(feld,room);
 // Only supplied radiator roles are transferred. An explicit empty role removes
 // that one assignment; absent roles and their measurement sources stay intact.
 for(const [id,werte] of Object.entries(quelle.radiators??{})){
  const target=component(id);if(!target||!ziel.bauteile.some(c=>c.id===target&&c.typ==='radiator')){skip('radiators',id);continue;}
  const eingehendeRollen=validateRadiatorBinding(werte),vorher=ergebnis.radiators?.[target]??{},neu={...vorher};
  for(const rolle of Object.keys(werte??{})){
   if(Object.hasOwn(eingehendeRollen,rolle))neu[rolle]=eingehendeRollen[rolle];else delete neu[rolle];
   // A previous attribute bound to a different sensor is no longer applicable.
   // Deletion appears separately in the measurementSources comparison and must
   // be selected together with the radiator group before accepting the draft.
   const key='radiator|'+target+'|'+rolle;
   if(Object.hasOwn(ergebnis.measurementSources??{},key)&&vorher[rolle]!==neu[rolle]&&ergebnis.measurementSources[key].entitaet!==neu[rolle])delete ergebnis.measurementSources[key];
  }
  if(Object.keys(neu).length)mergeMap('radiators',{[target]:neu});else if(ergebnis.radiators)delete ergebnis.radiators[target];
 }
 const mergeRows=(feld,rows,idFunktion)=>{if(!rows.length)return;const neue=new Map((ergebnis[feld]??[]).map(row=>[idFunktion(row),row]));for(const row of rows){const id=idFunktion(row),vorher=neue.get(id);if(vorher&&vorher.room&&row.room&&vorher.room!==row.room){skip(feld,id,'ID / Entität im Ziel bereits einem anderen Raum zugeordnet');continue;}neue.set(id,row);}ergebnis[feld]=[...neue.values()];};
 for(const feld of ['devices','consumers']){const rows=[];for(const row of quelle[feld]??[]){const rid=room(row.room);if(!rid){skip(feld,row.id??row.entity);continue;}rows.push({...row,room:rid});}mergeRows(feld,rows,feld==='devices'?row=>row.entity:row=>row.id);}
 const markerIds=new Set(),markerRows=[];
 for(const row of quelle.markers??[]){const rid=room(row.room),r=modell.rooms.find(x=>x.id===rid);if(!r){skip('markers',row.id);continue;}if(!markerPosition(r,row.positionCm)){skip('markers',row.id,'Position liegt außerhalb des Zielraums');continue;}const neu={...row,room:rid};if(row.consumer&&!(ergebnis.consumers??[]).some(c=>c.id===row.consumer&&c.room===rid)){skip('markers',row.id,'Verbraucher fehlt im Zielraum');continue;}if(row.coverOpenings){neu.coverOpenings=row.coverOpenings.map(component);if(neu.coverOpenings.some(id=>!id)||!coverMembers(modell,rid,neu.coverOpenings)){skip('markers',row.id,'Rollladenöffnung nicht vollständig zugeordnet');continue;}}const vorhanden=(ergebnis.markers??[]).find(m=>m.id===row.id);if(vorhanden&&vorhanden.room!==rid){skip('markers',row.id,'Objekt-ID bereits in anderem Raum');continue;}markerIds.add(row.id);markerRows.push(neu);}
 mergeRows('markers',markerRows,row=>row.id);
 const rollen=[];for(const row of quelle.customMeasurements??[]){const object=row.scope==='building'?'':row.scope==='room'?room(row.object):component(row.object);if(row.scope!=='building'&&!object){skip('customMeasurements',row.id);continue;}const vorhanden=(ergebnis.customMeasurements??[]).find(r=>r.id===row.id);if(vorhanden&&(vorhanden.scope!==row.scope||vorhanden.object!==object)){skip('customMeasurements',row.id,'Messrollen-ID bereits an anderem Objekt');continue;}rollen.push({...row,object});}mergeRows('customMeasurements',rollen,row=>row.id);if(ergebnis.customMeasurements)ergebnis.customMeasurements=validiereFreieMessrollen(ergebnis.customMeasurements,modell);
 const slots=new Set(modell.rooms.flatMap(r=>roomSlots(modell,ergebnis,r.id)).map(slotKey));
 function zielSlot(key){const [scope,id,field,...rest]=key.split('|');if(rest.length)return null;const target=['room','profile'].includes(scope)?room(id):['component','radiator'].includes(scope)?component(id):scope==='marker'&&markerIds.has(id)?id:null;if(!target)return null;let zielFeld=field;if(field?.startsWith('leaf:')){const f=fluegelMap[id+'|'+field.slice(5)];if(!f)return null;zielFeld='leaf:'+f;}const mapped=[scope,target,zielFeld].join('|');return slots.has(mapped)?mapped:null;}
 for(const feld of ['measurementSources','contactPolarities']){const incoming={};for(const [key,value] of Object.entries(quelle[feld]??{})){const mapped=zielSlot(key);if(!mapped){skip(feld,key);continue;}incoming[mapped]=value;}const vorgeschlagen={...ergebnis,[feld]:{...(ergebnis[feld]??{}),...incoming}},valid=feld==='measurementSources'?gueltigeMessquellen(modell,vorgeschlagen):gueltigeKontaktPolaritaeten(modell,vorgeschlagen);for(const key of Object.keys(incoming))if(!Object.hasOwn(valid,key)){skip(feld,key,'Ziel-Sensor muss derselbe sein');delete incoming[key];}mergeMap(feld,incoming);}
 // Different global sensor defaults must never change all unrelated target rooms.
 const quellStandard=quelle.expectationMode==='optional',zielStandard=ergebnis.expectationMode==='optional';
 for(const feld of ['notIntended','expectedSensors']){if(!quelle[feld]?.length)continue;if(quellStandard!==zielStandard){skip(feld,'Sensorstandard','Globaler Standard unterscheidet sich; Zielstandard bleibt erhalten');continue;}const mapped=[];for(const key of quelle[feld]){const k=zielSlot(key);if(k)mapped.push(k);else skip(feld,key);}if(mapped.length)ergebnis[feld]=[...new Set([...(ergebnis[feld]??[]),...mapped])].sort();}
 return {profil:geprueft(ergebnis),ausgelassen};
}
// Reject inconsistent partial group choices before the dialog draft is replaced.
export function pruefeProfilUebernahme(modell,profil){
 pruefeProfilRollen(profil);
 const enthaeltRaum=id=>modell.rooms.some(r=>r.id===id),eindeutig=(werte,text)=>{if(new Set(werte).size!==werte.length)throw Error(text);};
 for(const feld of ['co2','roomSources'])if(Object.keys(profil[feld]??{}).some(id=>!enthaeltRaum(id)))throw Error('Profil enthält fremden Raum');
 if(Object.keys(profil.radiators??{}).some(id=>!modell.components.some(c=>c.id===id&&c.type==='radiator')))throw Error('Heizkörper fehlt im Ziel');
 for(const feld of ['devices','consumers','markers'])if((profil[feld]??[]).some(row=>!enthaeltRaum(row.room)))throw Error('Profil enthält fremden Geräteraum');
 eindeutig(Object.values(profil.energyCounters??{}).filter(Boolean),'Energiezähler doppelt zugeordnet');eindeutig((profil.devices??[]).map(d=>d.entity).filter(Boolean),'Gerät bereits einem Raum zugeordnet');eindeutig((profil.consumers??[]).map(d=>d.id),'Verbraucher-ID doppelt');eindeutig((profil.consumers??[]).flatMap(d=>[d.power,d.counter].filter(Boolean)),'Verbraucher-Sensor doppelt');eindeutig((profil.markers??[]).map(m=>m.id),'Objekt-ID doppelt');eindeutig((profil.markers??[]).map(m=>m.entity).filter(Boolean),'Entität bereits platziert');eindeutig((profil.markers??[]).map(m=>m.consumer).filter(Boolean),'Verbraucher bereits platziert');
 for(const m of profil.markers??[]){if(!markerPosition(modell.rooms.find(r=>r.id===m.room),m.positionCm))throw Error('Objektposition außerhalb des Zielraums');if(m.entity&&(profil.devices??[]).some(d=>d.entity===m.entity&&d.room!==m.room))throw Error('Entität bereits einem anderen Zielraum zugeordnet');if(m.consumer&&!(profil.consumers??[]).some(d=>d.id===m.consumer&&d.room===m.room))throw Error('Verbrauchergruppe gemeinsam übernehmen oder Objekt abwählen');}
 validateCoverMarkers(modell,profil.markers??[]);validiereFreieMessrollen(profil.customMeasurements,modell);
 for(const [feld,geprueft] of [['measurementSources',gueltigeMessquellen(modell,profil)],['contactPolarities',gueltigeKontaktPolaritaeten(modell,profil)]])if(Object.keys(profil[feld]??{}).some(key=>!Object.hasOwn(geprueft,key)))throw Error('Zuordnung und Attribut-/Kontaktlogik gemeinsam übernehmen');
 const slots=new Set(modell.rooms.flatMap(r=>roomSlots(modell,profil,r.id)).map(slotKey));if((profil.expectedSensors??[]).some(key=>!slots.has(key))||(profil.notIntended??[]).some(key=>!slots.has(key)))throw Error('Sensorerwartung ohne Zielobjekt');return profil;
}
function normalisiert(wert){return Array.isArray(wert)?wert.map(normalisiert):wert&&typeof wert==='object'?Object.fromEntries(Object.keys(wert).sort().map(key=>[key,normalisiert(wert[key])])):wert;}
const gleich=(links,rechts)=>JSON.stringify(normalisiert(links))===JSON.stringify(normalisiert(rechts));
function zaehleEintraege(wert){return wert==null?0:typeof wert==='object'?Object.keys(wert).length:1;}
export function profilVergleichen(aktuell,eingang){
 const alt=geprueft(aktuell),neu=geprueft(eingang);return felder.filter(key=>!gleich(alt[key],neu[key])).map(key=>({key,label:labels[key],vorher:zaehleEintraege(alt[key]),nachher:zaehleEintraege(neu[key]),konflikt:Object.hasOwn(alt,key)&&!gleich(alt[key],neu[key]),alt:alt[key]??null,neu:neu[key]??null}));
}
export function profilAuswahlAnwenden(aktuell,eingang,auswahl){
 const ergebnis=geprueft(aktuell),neu=geprueft(eingang),aenderungen=new Set(profilVergleichen(aktuell,eingang).map(zeile=>zeile.key));
 if(!Array.isArray(auswahl)||new Set(auswahl).size!==auswahl.length||auswahl.some(key=>!aenderungen.has(key)))throw Error('Ungültige Profilauswahl');
 for(const key of auswahl){if(Object.hasOwn(neu,key))ergebnis[key]=neu[key];else delete ergebnis[key];}return pruefeProfilRollen(geprueft(ergebnis));
}
