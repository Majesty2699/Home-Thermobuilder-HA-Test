/* Lokale astronomische Visualisierung, getrennt von HA-Speicherung und Wärmeberechnung. */
import {getPosition,getMoonPosition,getMoonIllumination} from '../../vendor/suncalc-2.1.4/index.mjs?v=1.1.68';
const endlich=(wert,min,max)=>typeof wert==='number'&&Number.isFinite(wert)&&wert>=min&&wert<=max;
const STUNDE=3600000,ABSTAND=600000;
export function validiereHimmelsOrt(roh){if(!roh||!endlich(roh.latitude,-90,90)||!endlich(roh.longitude,-180,180)||typeof roh.timeZone!=='string'||roh.timeZone.length>80)return null;try{new Intl.DateTimeFormat('de-DE',{timeZone:roh.timeZone}).format(new Date(0));}catch{return null;}return {latitude:roh.latitude,longitude:roh.longitude,timeZone:roh.timeZone};}
function tagesSchluessel(zeit,format){const teile=format.formatToParts(zeit);return ['year','month','day'].map(name=>teile.find(t=>t.type===name)?.value).join('-');}
export function lokalerHimmelsTag(zeit,zone){const format=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}),tag=tagesSchluessel(zeit,format);const gleich=wert=>tagesSchluessel(wert,format)===tag;let von=zeit-36*STUNDE,bis=zeit;while(bis-von>1){const mitte=Math.floor((von+bis)/2);if(gleich(mitte))bis=mitte;else von=mitte;}const start=bis;von=zeit;bis=zeit+36*STUNDE;while(bis-von>1){const mitte=Math.floor((von+bis)/2);if(gleich(mitte))von=mitte;else bis=mitte;}return {tag,start,ende:bis};}
function winkel(roh){return {azimut:(roh.azimuth%360+360)%360,hoehe:roh.altitude};}
export function himmelsPosition(zeit,ort){const datum=new Date(zeit);return {sonne:winkel(getPosition(datum,ort.latitude,ort.longitude)),mond:{...winkel(getMoonPosition(datum,ort.latitude,ort.longitude)),phase:getMoonIllumination(datum).fraction}};}
// A daily apparent sky track is not a closed celestial orbit. At each
// horizon crossing insert the physically calculated zero-altitude point.
// This keeps solid and dashed projections joined even across azimuth 0°.
export function teileHimmelsbahn(werte,ort,art){
 const oben=[],unten=[];
 for(let index=1;index<werte.length;index++){
  const anfang=werte[index-1],ende=werte[index];
  if((anfang.hoehe>=0)===(ende.hoehe>=0)){(anfang.hoehe>=0?oben:unten).push([anfang,ende]);continue;}
  let links=anfang.zeit,rechts=ende.zeit;const positiv=anfang.hoehe>=0;
  while(rechts-links>1000){const mitte=Math.floor((links+rechts)/2);if((himmelsPosition(mitte,ort)[art].hoehe>=0)===positiv)links=mitte;else rechts=mitte;}
  const zeit=Math.round((links+rechts)/2),schnitt={...himmelsPosition(zeit,ort)[art],zeit,hoehe:0};
  (positiv?oben:unten).push([anfang,schnitt]);(positiv?unten:oben).push([schnitt,ende]);
 }
 return {oben,unten};
}
export function erstelleHimmelsBerechner(){let speicher=null;return (ortRoh,nord,zeit)=>{const ort=validiereHimmelsOrt(ortRoh);if(!ort||!endlich(nord,0,359.999999)||!endlich(zeit,0,4102444800000))return null;const key=JSON.stringify(ort);if(!speicher||speicher.key!==key||zeit<speicher.tag.start||zeit>=speicher.tag.ende){const tag=lokalerHimmelsTag(zeit,ort.timeZone);const sonne=[],mond=[];for(let t=tag.start;t<=tag.ende;t+=ABSTAND){const position=himmelsPosition(t,ort);sonne.push({...position.sonne,zeit:t});mond.push({...position.mond,zeit:t});}if(sonne.at(-1)?.zeit!==tag.ende){const position=himmelsPosition(tag.ende,ort);sonne.push({...position.sonne,zeit:tag.ende});mond.push({...position.mond,zeit:tag.ende});}speicher={key,tag,sonne,mond,bahnabschnitte:{sonne:teileHimmelsbahn(sonne,ort,"sonne"),mond:teileHimmelsbahn(mond,ort,"mond")},letztes:null};}if(speicher.letztes?.zeit===zeit&&speicher.letztes?.nord===nord)return speicher.letztes;return speicher.letztes={nord,zeit,tag:speicher.tag.tag,sonne:speicher.sonne,mond:speicher.mond,bahnabschnitte:speicher.bahnabschnitte,aktuell:himmelsPosition(zeit,ort)};};}
export function himmelsWeltpunkt(azimut,hoehe,nord,zentrum,radius){const richtung=(azimut+nord)*Math.PI/180,hoehenwinkel=hoehe*Math.PI/180,waagerecht=Math.cos(hoehenwinkel)*radius;return [zentrum[0]+Math.sin(richtung)*waagerecht,zentrum[1]-Math.cos(richtung)*waagerecht,zentrum[2]+Math.sin(hoehenwinkel)*radius];}
