/* Fachlogik für tageszeitabhängiges Licht. HA-Sonnenstand stammt aus der konfigurierten Position und Zeit. */
import {validiereHimmelsOrt,himmelsPosition} from './model/shared/himmelsverlauf.mjs?v=1.2.8';
const gueltig=(wert,min,max)=>typeof wert==='number'&&Number.isFinite(wert)&&wert>=min&&wert<=max;
const begrenze=(wert,min,max)=>Math.max(min,Math.min(max,wert));
// Reine CSS-Ebenen: Tiefe ohne Texturen, Netzwerk oder weitere GPU-Meshes.
export const tageslaufHintergrundVerlauf='radial-gradient(ellipse at 50% 40%,#ffffff38 0%,transparent 55%,#10273e38 100%),linear-gradient(180deg,#b7d5eb29 0%,transparent 43%,#07152355 100%)';
const wetterModelle=Object.freeze({sunny:1,clear_night:1,partlycloudy:.65,cloudy:.3,rainy:.22,pouring:.1,lightning:.12,'lightning-rainy':.1,snowy:.35,'snowy-rainy':.18,fog:.12,hail:.18,windy:.8,'windy-variant':.65,exceptional:null});
export function tageslichtModell(nord,snapshot={},ortRoh=null){
 const wetter=snapshot.weather??{},zeit=gueltig(snapshot.at,0,Number.MAX_SAFE_INTEGER)?snapshot.at:null;let hoehe=wetter.sunElevation,azimut=wetter.sunAzimuth,sonneErsatz=false;
 // Bei fehlenden HA-Sonnenattributen steht die bereits vorhandene lokale
 // astronomische Berechnung für denselben Ort und Zeitpunkt zur Verfügung.
 // Keine Sensorwerte ersetzen oder über die eigentliche Wärmebilanz speichern.
 if(!gueltig(hoehe,-90,90)||!gueltig(azimut,0,360)){const ort=validiereHimmelsOrt(ortRoh);if(ort&&gueltig(zeit,0,4102444800000)){const sonne=himmelsPosition(zeit,ort).sonne;if(!gueltig(hoehe,-90,90)){hoehe=sonne.hoehe;sonneErsatz=true;}if(!gueltig(azimut,0,360)){azimut=sonne.azimut;sonneErsatz=true;}}}
 const sonnendaten=gueltig(hoehe,-90,90),ausgerichtet=gueltig(nord,0,359.999999)&&gueltig(azimut,0,360),wetterFaktor=gueltig(wetter.cloudCoverage,0,100)?1-wetter.cloudCoverage/100*.8:Object.hasOwn(wetterModelle,wetter.condition)?wetterModelle[wetter.condition]:null;
 if(!sonnendaten)return {status:'unknown',zeit,richtung:null,direkt:0,ambient:.9,farbe:'#e6edf2',hintergrund:'#8297a4',hintergrundVerlauf:tageslaufHintergrundVerlauf,wetterQuelle:null,hinweis:'Sonnenstand fehlt – neutrales diffuses Licht'};
 const imUhrzeigersinn=(nord+azimut)*Math.PI/180,rad=hoehe*Math.PI/180;
 const richtung=ausgerichtet&&hoehe>0?[Math.sin(imUhrzeigersinn)*Math.cos(rad),Math.sin(rad),-Math.cos(imUhrzeigersinn)*Math.cos(rad)]:null;
 const tag=begrenze((hoehe+6)/18,0,1),helligkeit=begrenze(Math.sin(Math.max(0,rad))*1.6,0,1),nacht=hoehe<=-6;
 const wolken=wetterFaktor??1,wetterQuelle=gueltig(wetter.cloudCoverage,0,100)?'cloudCoverage':wetterFaktor!==null?'condition':null;
 const direkt=richtung?2.0*helligkeit*wolken:0,ambient=nacht?.34:.32+tag*(.85+.22*(1-wolken)),farbe=hoehe<12?'#ffc49a':'#fff4df',hintergrund=nacht?'#18263d':hoehe<8?'#817f92':wolken<.5?'#8297a4':'#8caac0';
 const hinweis=[nacht?'Nacht':hoehe<=0?'Dämmerung':'Tageslicht',!ausgerichtet&&hoehe>0?'Nordrichtung oder Sonnenazimut fehlt – kein gerichteter Schatten':null,wetterQuelle==='cloudCoverage'?'HA-Bewölkung':wetterQuelle==='condition'?'HA-Wetterzustand · modellierte Lichtdämpfung':'Wetter fehlt · keine Wetterdämpfung',sonneErsatz?'Sonnenstand aus Ort und Zeitpunkt berechnet (HA-Wert fehlt)':null].filter(Boolean).join(' · ');
 return {status:!sonneErsatz&&(ausgerichtet||hoehe<=0)?'valid':'partial',zeit,richtung,direkt,ambient,farbe,hintergrund,hintergrundVerlauf:tageslaufHintergrundVerlauf,wetterQuelle,hinweis};
}

/** Nur für die Live-Lichtdarstellung: kurzzeitige Messlücken verursachen
 * keinen künstlichen Tag-/Nacht- oder Bewölkungswechsel. Die letzte gültige
 * Eingabe bleibt höchstens zwei Minuten im Arbeitsspeicher derselben Szene;
 * im Archiv, bei Projekt-/Quellenwechsel und bei Zeitsprüngen niemals übernehmen.
 */
export function erstelleTageslichtDarstellung(){
 let modellAlt=null,quelleAlt=null,ortAlt=null,zeitAlt=null,sonneAlt=null,wetterAlt=null;
 const aktuell=(wert,zeit)=>wert&&Number.isFinite(zeit)&&zeit>=wert.zeit&&zeit-wert.zeit<=120000;
 return (modell,snapshot={},ort=null,{modus='live',quelle='live'}={})=>{
  const zeit=snapshot?.at,live=modus==='live'&&quelle==='live'&&gueltig(zeit,0,Number.MAX_SAFE_INTEGER),ortKey=ort?[ort.latitude,ort.longitude,ort.timeZone].join('|'):null;
  if(!live||modellAlt!==modell||quelleAlt!==quelle||ortAlt!==ortKey||!Number.isFinite(zeitAlt)||zeit<zeitAlt){sonneAlt=null;wetterAlt=null;}
  modellAlt=modell;quelleAlt=quelle;ortAlt=ortKey;zeitAlt=live?zeit:null;
  const wetter={...snapshot?.weather},hoehe=gueltig(wetter.sunElevation,-90,90),azimut=gueltig(wetter.sunAzimuth,0,360),wolken=gueltig(wetter.cloudCoverage,0,100),zustand=Object.hasOwn(wetterModelle,wetter.condition)&&wetterModelle[wetter.condition]!==null;
  let sonneGehalten=false,wetterGehalten=false;
  if(live){
   if(hoehe&&azimut)sonneAlt={zeit,hoehe:wetter.sunElevation,azimut:wetter.sunAzimuth};
   else if(!validiereHimmelsOrt(ort)&&aktuell(sonneAlt,zeit)){if(!hoehe)wetter.sunElevation=sonneAlt.hoehe;if(!azimut)wetter.sunAzimuth=sonneAlt.azimut;sonneGehalten=true;}
   if(wolken||zustand)wetterAlt={zeit,cloudCoverage:wolken?wetter.cloudCoverage:null,condition:zustand?wetter.condition:null};
   else if(aktuell(wetterAlt,zeit)){wetter.cloudCoverage=wetterAlt.cloudCoverage;wetter.condition=wetterAlt.condition;wetterGehalten=true;}
  }
  const licht=tageslichtModell(modell?.northAzimuthDegrees,{...(snapshot??{}),weather:wetter},ort);
  if(!sonneGehalten&&!wetterGehalten)return licht;
  return {...licht,status:licht.status==='unknown'?'unknown':'partial',wetterQuelle:wetterGehalten?'letzter-wert':licht.wetterQuelle,hinweis:[wetterGehalten?licht.hinweis.replace('HA-Bewölkung','Bewölkungs-Ersatz').replace('HA-Wetterzustand','Wetter-Ersatz'):licht.hinweis,sonneGehalten?'HA-Sonnenstand fehlt – letzter Wert nur für Anzeige (max. 2 min)':null,wetterGehalten?'HA-Wetter fehlt – letzte Dämpfung nur für Anzeige (max. 2 min)':null].filter(Boolean).join(' · ')};
 };
}
