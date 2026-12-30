/* View: lokale Temperaturdarstellungspräferenz, keine Modelldaten. */
import {standardTemperaturSkala,validiereTemperaturSkala,sichereTemperaturSkala,temperaturLegende} from './temperatur-farbskala.mjs?v=1.1.57';
export function temperaturSkalaEditor({button,dialog,lesen,speichern,vorschau}){
 const felder=Object.fromEntries(['untereGrenze','obereGrenze','kalt','normal','warm'].map(key=>[key,dialog.querySelector('[data-skala="'+key+'"]')])),meldung=dialog.querySelector('[data-skala-meldung]');
 const zeigen=skala=>{for(const [key,feld] of Object.entries(felder))feld.value=skala[key];};
 const entwurf=()=>validiereTemperaturSkala(Object.fromEntries(Object.entries(felder).map(([key,feld])=>[key,feld.type==='number'?feld.value.trim()===''?NaN:Number(feld.value):feld.value])));
 const aktualisieren=()=>{try{const skala=entwurf();meldung.textContent=temperaturLegende(skala).map(zeile=>zeile[1]).join(' | ');dialog.querySelector('#temperatur-skala-speichern').disabled=false;vorschau(skala);}catch(fehler){meldung.textContent=fehler.message;dialog.querySelector('#temperatur-skala-speichern').disabled=true;}};
 button.onclick=()=>{zeigen(sichereTemperaturSkala(lesen()));dialog.showModal();aktualisieren();};for(const feld of Object.values(felder))feld.oninput=aktualisieren;
 dialog.querySelector('#temperatur-skala-standard').onclick=()=>{zeigen(standardTemperaturSkala);aktualisieren();};
 dialog.querySelector('#temperatur-skala-abbrechen').onclick=()=>dialog.close();dialog.addEventListener('close',()=>vorschau(null));
 dialog.querySelector('#temperatur-skala-speichern').onclick=()=>{try{speichern(entwurf());dialog.close();}catch(fehler){meldung.textContent=fehler.message;}};
}
