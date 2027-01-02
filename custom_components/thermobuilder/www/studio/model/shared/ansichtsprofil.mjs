import {PlanerAnsichtsvertrag} from './planer-ansichtsvertrag.mjs?v=1.2.9';
import {validiereGebaeudeKontext} from '../gebaeude/umgebung.mjs?v=1.2.9';
/** Independent private view preferences, never planning data. */
import {validiereMesswertSkala,sichereMesswertSkala} from './messwert-farbskala.mjs?v=1.2.9';
import {validiereTemperaturSkala,sichereTemperaturSkala} from '../../temperatur-farbskala.mjs?v=1.2.9';
import {messansichtArten} from './ansicht-zustand.mjs?v=1.2.9';

export function validiereThermostatpfad(pfad){
 if(typeof pfad!=='string'||pfad.length>180||!/^\/(?:lovelace|[a-z0-9]+(?:-[a-z0-9]+)+)\/[a-zA-Z0-9_-]+$/.test(pfad)||/^\/(?:api|auth|config|developer-tools|hassio|history|logbook|energy)\//.test(pfad))throw Error('Internen HA-Dashboardpfad mit Ansicht eingeben, z. B. /lovelace/raum');
 return pfad;
}
export function validiereThermostatlinks(roh,modell){
 if(!roh||typeof roh!=='object'||Array.isArray(roh)||Object.keys(roh).length>250)throw Error('Ungültige Raumverweise');
 const raeume=modell?new Set(modell.rooms.map(raum=>raum.id)):null;
 return Object.fromEntries(Object.entries(roh).map(([raum,pfad])=>{
  if(!raum.length||raum.length>100||raeume&&!raeume.has(raum))throw Error('Unbekannter Raum für Thermostatverweis');
  return [raum,validiereThermostatpfad(pfad)];
 }));
}
// Percentages affect only the screen-space icons, never celestial coordinates.
export const standardHimmelsgroessen=Object.freeze({sonne:100,mond:100});
export function validiereHimmelsgroessen(roh){
 if(!roh||typeof roh!=='object'||Array.isArray(roh)||Object.keys(roh).length!==2||!['sonne','mond'].every(art=>Object.hasOwn(roh,art)&&Number.isInteger(roh[art])&&roh[art]>=50&&roh[art]<=250))throw Error('Sonne und Mond: Größe von 50 bis 250 Prozent eingeben.');
 return {sonne:roh.sonne,mond:roh.mond};
}
export function sichereHimmelsgroessen(roh){try{return validiereHimmelsgroessen(roh);}catch{return standardHimmelsgroessen;}}
// These are explicit presentation preferences, never derived from transient scenes.
export const studioAnzeigeSchluessel='thermobuilder-studio-display-v1';
export const standardStudioAnzeige=Object.freeze({theme:'neon',overlay:'none',presentation:true,skyPaths:true,importMarkers:false,railing:'1.0',wallOpacity:20,doorOpacity:30});
const studioAnzeigePruefer={theme:v=>['neon','evening','daylight','tageslauf'].includes(v),overlay:v=>messansichtArten.includes(v),presentation:v=>typeof v==='boolean',skyPaths:v=>typeof v==='boolean',importMarkers:v=>typeof v==='boolean',railing:v=>['0','1.0','1.1','1.2'].includes(v),wallOpacity:gueltigeDeckkraft,doorOpacity:gueltigeDeckkraft};
function gueltigeDeckkraft(wert){return Number.isInteger(wert)&&wert>=10&&wert<=100&&wert%10===0;}
export function validiereStudioAnzeige(roh){
 if(!roh||typeof roh!=='object'||Array.isArray(roh)||Object.keys(roh).length!==Object.keys(studioAnzeigePruefer).length||!Object.entries(studioAnzeigePruefer).every(([feld,pruefen])=>Object.hasOwn(roh,feld)&&pruefen(roh[feld])))throw Error('Ungültige Studio-Ansichtseinstellungen');
 return Object.fromEntries(Object.keys(studioAnzeigePruefer).map(feld=>[feld,roh[feld]]));
}
export function sichereStudioAnzeige(roh){try{
 // A six-field profile predates opacity preferences. Only that exact legacy shape is migrated.
 if(roh&&typeof roh==='object'&&!Array.isArray(roh)&&Object.keys(roh).length===6&&!Object.hasOwn(roh,'wallOpacity')&&!Object.hasOwn(roh,'doorOpacity'))return validiereStudioAnzeige({...roh,wallOpacity:standardStudioAnzeige.wallOpacity,doorOpacity:standardStudioAnzeige.doorOpacity});
 return validiereStudioAnzeige(roh);
 }catch{return {...standardStudioAnzeige};}}
// Strict read on edit: corrupted stored values must not silently become defaults.
export function lokaleStudioAnzeigeLesen(speicher){
 const roh=speicher.getItem(studioAnzeigeSchluessel);
 if(roh!==null){
  const profil=JSON.parse(roh);
  if(profil&&typeof profil==='object'&&!Array.isArray(profil)&&Object.keys(profil).length===6&&!Object.hasOwn(profil,'wallOpacity')&&!Object.hasOwn(profil,'doorOpacity'))return validiereStudioAnzeige({...profil,wallOpacity:standardStudioAnzeige.wallOpacity,doorOpacity:standardStudioAnzeige.doorOpacity});
  return validiereStudioAnzeige(profil);
 }
 const theme=speicher.getItem('thermobuilder-studio-ansicht-v1');
 return {...standardStudioAnzeige,theme:studioAnzeigePruefer.theme(theme)?theme:'neon',presentation:speicher.getItem('thermobuilder-praesentation-v1')!=='aus',skyPaths:speicher.getItem('thermobuilder-himmelsbahn-v1')!=='aus'};
}
export function lokaleStudioAnzeige(speicher){try{return lokaleStudioAnzeigeLesen(speicher);}catch{return {...standardStudioAnzeige};}}
// HA profiles are the sole source in HA, including an empty/new project profile.
// Local preferences never leak into a Home Assistant project or another project.
export function studioAnzeigeAusQuelle(ha,profil,speicher){return ha?sichereStudioAnzeige(profil?.studioDisplay):lokaleStudioAnzeige(speicher);}
// A missing/invalid HA profile is an empty authoritative profile, not a local fallback.
export function haAnsichtsdaten(roh,core,modell){
 const revision=roh&&Number.isSafeInteger(roh.revision)&&roh.revision>=0?roh.revision:null;
 const profil=revision===null?null:roh;
 let thermostatLinks={};try{if(modell)thermostatLinks=validiereThermostatlinks(profil?.thermostatLinks??{},modell);}catch{}
 return {revision,camera:core.startPerspektiveAusQuelle(true,profil),
  temperatureScale:sichereTemperaturSkala(profil?.temperatureScale),humidityScale:sichereMesswertSkala('humidity',profil?.humidityScale),co2Scale:sichereMesswertSkala('co2',profil?.co2Scale),
  skyIconSizes:sichereHimmelsgroessen(profil?.skyIconSizes),thermostatLinks,studioDisplay:studioAnzeigeAusQuelle(true,profil)};
}
export const ansichtsFelder=Object.freeze(['camera','temperatureScale','humidityScale','co2Scale','skyIconSizes','thermostatLinks','studioDisplay','planerDisplay','buildingContext']);
export function ansichtsfeldValidieren(feld,wert,{core,modell}={}){
 if(feld==='camera'){const kamera=core.validiereStartPerspektive(wert);if(!kamera)throw Error('Ungültige Startperspektive');return kamera;}
 if(feld==='temperatureScale')return validiereTemperaturSkala(wert);
 if(feld==='humidityScale'||feld==='co2Scale')return validiereMesswertSkala(feld==='humidityScale'?'humidity':'co2',wert);
 if(feld==='skyIconSizes')return validiereHimmelsgroessen(wert);
 if(feld==='thermostatLinks')return validiereThermostatlinks(wert,modell);
 if(feld==='studioDisplay')return validiereStudioAnzeige(wert);
 if(feld==='planerDisplay')return PlanerAnsichtsvertrag.validieren(wert);
 if(feld==='buildingContext')return validiereGebaeudeKontext(wert);
 throw Error('Unbekannte Ansichtseinstellung');
}
export function ansichtsAckGueltig(antwort,erwartet,{core,modell,revision}){
 if(antwort?.model_revision!==revision||antwort.requestId!==erwartet.requestId||!Number.isSafeInteger(antwort.revision)||antwort.revision!==erwartet.profilRevision+(antwort.unchanged===true?0:1))return false;
 try{
  const wert=ansichtsfeldValidieren(erwartet.feld,antwort[erwartet.feld],{core,modell});
  const canonical=obj=>JSON.stringify(Object.entries(obj).sort(([a],[b])=>a.localeCompare(b)));
  return canonical(wert)===canonical(erwartet.wert);
 }catch{return false;}
}
