/* Zeitlich begrenzte, quellengetrennte Wärmeenergie; keine HA- oder View-Abhängigkeit. */
import {heizkoerperAufnahme} from '../heizung/heizkoerper-daten.mjs?v=1.2.6';
const TAG=86400000,MAX_ABSTAND=900000,STUNDEN_IN_MS=3600000;
const wasserFelder=['supply','return','flowRate'],modellFelder=['supply','return','roomTemp'];
const signatur=quelle=>quelle&&typeof quelle.entity==='string'?JSON.stringify([quelle.entity,quelle.attribute??'',quelle.unit??null]):null;
const durchflussIdentitaet=quelle=>quelle&&typeof quelle.entity==='string'?JSON.stringify([quelle.entity,quelle.attribute??'']):null;
// Archived assignments are authoritative at the frame time, including devices
// that have since been removed from the current model. Units are not identity.
function durchflussBelegung(quellen){
 const belegung=new Map();
 for(const zuordnung of Object.values(quellen??{})){const id=durchflussIdentitaet(zuordnung?.flowRate);if(id!==null)belegung.set(id,(belegung.get(id)??0)+1);}
 return belegung;
}
const durchflussGeteilt=(belegung,quelle)=>(belegung.get(durchflussIdentitaet(quelle))??0)>1;
const vollstaendig=(quellen,felder)=>felder.every(feld=>signatur(quellen?.[feld])!==null);
const identisch=(quellen,referenz,felder)=>vollstaendig(referenz,felder)&&felder.every(feld=>signatur(quellen?.[feld])===signatur(referenz[feld]));
const summen=()=>({wasserKWh:null,modellKWh:null,wasserMs:0,modellMs:0});
function addiere(ausgabe,vorher,nachher,dauer){
 for(const [quelle,wert,zeit] of [['wasser','wasserKWh','wasserMs'],['modell','modellKWh','modellMs']]){
   const a=vorher?.[quelle],b=nachher?.[quelle];if(!Number.isFinite(a)||!Number.isFinite(b))continue;
   ausgabe[wert]=(ausgabe[wert]??0)+(a+b)*dauer/(2*STUNDEN_IN_MS*1000);ausgabe[zeit]+=dauer;
 }
}
export function heizenergieVerlauf(modell,aufnahmen,zeitpunkt,aktuell=null,Core,raumId=null){
 const heizkoerper=(modell?.components??[]).filter(bauteil=>bauteil.type==='radiator'),raeume=(modell?.rooms??[]).filter(raum=>!raum.kind||raum.kind==='heated');
 const frames=Number.isFinite(zeitpunkt)?(Array.isArray(aufnahmen)?aufnahmen:[]).filter(frame=>Number.isFinite(frame.at)&&frame.at>=zeitpunkt-TAG&&frame.at<=zeitpunkt&&!(aktuell?.at===zeitpunkt&&frame.at===zeitpunkt)):[];
 if(Number.isFinite(zeitpunkt)&&aktuell?.at===zeitpunkt)frames.push(aktuell);frames.sort((a,b)=>a.at-b.at);const letzte=frames.at(-1),referenzen=letzte?.radiatorSources??{},durchfluesse=durchflussBelegung(referenzen);
 // Keep global radiator numbering and archived flow-source conflict detection,
 // but project costly actual power only for the requested room.
 const geraete=heizkoerper.flatMap((hk,index)=>raumId===null||hk.room===raumId?[{id:hk.id,room:hk.room,name:hk.name||'Heizkörper '+(index+1),doppelteQuelle:durchflussGeteilt(durchfluesse,referenzen[hk.id]?.flowRate),...summen(),wasserW:null,modellW:null}]:[]);
 const raumGeraete=new Map();
 for(const geraet of geraete){if(!raumGeraete.has(geraet.room))raumGeraete.set(geraet.room,[]);raumGeraete.get(geraet.room).push(geraet);}
 const raumwerte=raeume.map(raum=>({id:raum.id,name:raum.name,anzahl:raumGeraete.get(raum.id)?.length??0,...summen(),wasserW:null,modellW:null})).filter(raum=>raum.anzahl>0);
 const index=new Map(heizkoerper.map(hk=>[hk.id,hk]));
 function leistungen(frame){
   const einzel=new Map(),belegung=frame===letzte?durchfluesse:durchflussBelegung(frame.radiatorSources);
   for(const geraet of geraete){
     const hk=index.get(geraet.id),ref=referenzen[geraet.id],{messquellen:quelle,leistung}=heizkoerperAufnahme(hk,frame,null,Core);
     const wasser=!durchflussGeteilt(belegung,quelle?.flowRate)&&identisch(quelle,ref,wasserFelder)?leistung.waterW:null;
     // Passive model uses confirmed today's nominal data, and no room target or missing source.
     const modell=identisch(quelle,ref,modellFelder)?leistung.estimatedW:null;
     einzel.set(geraet.id,{wasser,modell});
   }
   const raum=new Map();
   for(const eintrag of raumwerte){const werte=raumGeraete.get(eintrag.id).map(geraet=>einzel.get(geraet.id)),summe=feld=>werte.every(wert=>Number.isFinite(wert[feld]))?werte.reduce((summe,wert)=>summe+wert[feld],0):null;raum.set(eintrag.id,{wasser:summe('wasser'),modell:summe('modell')});}
   return {einzel,raum};
 }
 let vorher=null,vorherZeit=null;
 for(const frame of frames){
   const nachher=leistungen(frame),dauer=frame.at-vorherZeit;
   if(vorher&&dauer>0&&dauer<=MAX_ABSTAND){for(const geraet of geraete)addiere(geraet,vorher.einzel.get(geraet.id),nachher.einzel.get(geraet.id),dauer);for(const raum of raumwerte)addiere(raum,vorher.raum.get(raum.id),nachher.raum.get(raum.id),dauer);}
   vorher=nachher;vorherZeit=frame.at;
 }
 if(vorher){for(const geraet of geraete){const w=vorher.einzel.get(geraet.id);geraet.wasserW=w.wasser;geraet.modellW=w.modell;}for(const raum of raumwerte){const w=vorher.raum.get(raum.id);raum.wasserW=w.wasser;raum.modellW=w.modell;}}
 return {geraete,raeume:raumwerte,letzteAufnahme:letzte?.at??null,spanMs:frames.length>1?letzte.at-frames[0].at:0};
}
