/* View: lokale Temperaturdarstellungspräferenz, keine Modelldaten. */
import {standardTemperaturSkala,temperaturPaletten,validiereTemperaturSkala,sichereTemperaturSkala,temperaturLegende} from './temperatur-farbskala.mjs?v=1.1.63';
export function temperaturSkalaEditor({button,dialog,lesen,speichern,vorschau}){
 const felder=Object.fromEntries(['untereGrenze','obereGrenze','kalt','normal','warm','modus'].map(key=>[key,dialog.querySelector('[data-skala="'+key+'"]')])),meldung=dialog.querySelector('[data-skala-meldung]'),farbstreifen=dialog.querySelector('[data-skala-vorschau]'),paletten=dialog.querySelector('[data-skala-paletten]'),speichernKnopf=dialog.querySelector('#temperatur-skala-speichern');
 let vorschauTimer=null,letzteVorschau=null;
 const abbrechenTimer=()=>{clearTimeout(vorschauTimer);vorschauTimer=null;};
 const zeigen=skala=>{for(const [key,feld] of Object.entries(felder))feld.value=key==='modus'?(skala.modus??'klassen'):skala[key];};
 const entwurf=()=>validiereTemperaturSkala(Object.fromEntries(Object.entries(felder).map(([key,feld])=>[key,feld.type==='number'?feld.value.trim()===''?NaN:Number(feld.value):feld.value])));
 const verlauf=skala=>skala.modus==='verlauf'?`linear-gradient(90deg,${skala.kalt},${skala.normal},${skala.warm})`:`linear-gradient(90deg,${skala.kalt} 0 33.333%,${skala.normal} 33.333% 66.667%,${skala.warm} 66.667% 100%)`;
 const aktualisieren=(live=true)=>{abbrechenTimer();try{const skala=entwurf(),schluessel=JSON.stringify(skala);meldung.textContent=temperaturLegende(skala).map(zeile=>zeile[1]).join(' | ');farbstreifen.style.background=verlauf(skala);speichernKnopf.disabled=false;if(live&&schluessel!==letzteVorschau)vorschauTimer=setTimeout(()=>{vorschauTimer=null;if(dialog.open){letzteVorschau=schluessel;vorschau(skala);}},180);}catch(fehler){meldung.textContent=fehler.message;speichernKnopf.disabled=true;}};
 for(const palette of temperaturPaletten){const auswahl=dialog.ownerDocument.createElement('button');auswahl.type='button';auswahl.className='button skala-palettenknopf';auswahl.dataset.palette=palette.id;const muster=dialog.ownerDocument.createElement('span');muster.className='skala-farbstreifen';muster.style.background=verlauf({...palette,modus:'verlauf'});muster.setAttribute('aria-hidden','true');auswahl.append(muster,palette.name);auswahl.onclick=()=>{for(const key of ['kalt','normal','warm'])felder[key].value=palette[key];felder.modus.value='verlauf';aktualisieren();};paletten.append(auswahl);}
 button.onclick=()=>{const skala=sichereTemperaturSkala(lesen());zeigen(skala);letzteVorschau=JSON.stringify(skala);dialog.showModal();aktualisieren(false);};for(const feld of Object.values(felder))feld.oninput=aktualisieren;
 dialog.querySelector('#temperatur-skala-standard').onclick=()=>{zeigen(standardTemperaturSkala);aktualisieren();};
 dialog.querySelector('#temperatur-skala-abbrechen').onclick=()=>{abbrechenTimer();dialog.close();};dialog.addEventListener('close',()=>{if(dialog.open)return;abbrechenTimer();letzteVorschau=null;vorschau(null);});
 speichernKnopf.onclick=()=>{try{abbrechenTimer();speichern(entwurf());dialog.close();}catch(fehler){meldung.textContent=fehler.message;}};
}
