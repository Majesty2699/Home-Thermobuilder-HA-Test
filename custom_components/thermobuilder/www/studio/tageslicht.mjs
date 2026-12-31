/* Fachlogik für tageszeitabhängiges Licht. HA-Sonnenstand stammt aus der konfigurierten Position und Zeit. */
const gueltig=(wert,min,max)=>typeof wert==='number'&&Number.isFinite(wert)&&wert>=min&&wert<=max;
const begrenze=(wert,min,max)=>Math.max(min,Math.min(max,wert));
// Reine CSS-Ebenen: Tiefe ohne Texturen, Netzwerk oder weitere GPU-Meshes.
export const tageslaufHintergrundVerlauf='radial-gradient(ellipse at 50% 40%,#ffffff38 0%,transparent 55%,#10273e38 100%),linear-gradient(180deg,#b7d5eb29 0%,transparent 43%,#07152355 100%)';
const wetterModelle=Object.freeze({sunny:1,clear_night:1,partlycloudy:.65,cloudy:.3,rainy:.22,pouring:.1,lightning:.12,'lightning-rainy':.1,snowy:.35,'snowy-rainy':.18,fog:.12,hail:.18,windy:.8,'windy-variant':.65,exceptional:null});
export function tageslichtModell(nord,snapshot={}){
 const wetter=snapshot.weather??{},hoehe=wetter.sunElevation,azimut=wetter.sunAzimuth,zeit=gueltig(snapshot.at,0,Number.MAX_SAFE_INTEGER)?snapshot.at:null;
 const sonnendaten=gueltig(hoehe,-90,90),ausgerichtet=gueltig(nord,0,359.999999)&&gueltig(azimut,0,360),wetterFaktor=gueltig(wetter.cloudCoverage,0,100)?1-wetter.cloudCoverage/100*.8:Object.hasOwn(wetterModelle,wetter.condition)?wetterModelle[wetter.condition]:null;
 if(!sonnendaten)return {status:'unknown',zeit,richtung:null,direkt:0,ambient:.9,farbe:'#e6edf2',hintergrund:'#8297a4',hintergrundVerlauf:tageslaufHintergrundVerlauf,wetterQuelle:null,hinweis:'Sonnenstand fehlt – neutrales diffuses Licht'};
 const imUhrzeigersinn=(nord+azimut)*Math.PI/180,rad=hoehe*Math.PI/180;
 const richtung=ausgerichtet&&hoehe>0?[Math.sin(imUhrzeigersinn)*Math.cos(rad),Math.sin(rad),-Math.cos(imUhrzeigersinn)*Math.cos(rad)]:null;
 const tag=begrenze((hoehe+6)/18,0,1),helligkeit=begrenze(Math.sin(Math.max(0,rad))*1.6,0,1),nacht=hoehe<=-6;
 const wolken=wetterFaktor??1,wetterQuelle=gueltig(wetter.cloudCoverage,0,100)?'cloudCoverage':wetterFaktor!==null?'condition':null;
 const direkt=richtung?2.0*helligkeit*wolken:0,ambient=nacht?.34:.32+tag*(.85+.22*(1-wolken)),farbe=hoehe<12?'#ffc49a':'#fff4df',hintergrund=nacht?'#18263d':hoehe<8?'#817f92':wolken<.5?'#8297a4':'#8caac0';
 const hinweis=[nacht?'Nacht':hoehe<=0?'Dämmerung':'Tageslicht',!ausgerichtet&&hoehe>0?'Nordrichtung oder Sonnenazimut fehlt – kein gerichteter Schatten':null,wetterQuelle==='cloudCoverage'?'HA-Bewölkung':wetterQuelle==='condition'?'HA-Wetterzustand · modellierte Lichtdämpfung':'Wetter fehlt · keine Wetterdämpfung'].filter(Boolean).join(' · ');
 return {status:ausgerichtet||hoehe<=0?'valid':'partial',zeit,richtung,direkt,ambient,farbe,hintergrund,hintergrundVerlauf:tageslaufHintergrundVerlauf,wetterQuelle,hinweis};
}
