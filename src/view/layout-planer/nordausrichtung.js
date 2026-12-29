/* Freundliche Grundriss-Ausrichtung: kein Drehen der tatsächlichen Raumgeometrie. */
function erstelleNordausrichtung({document,fachmodell,modellLesen,aendern}){
 const feld=document.getElementById('nord-winkel'),pfeil=document.getElementById('nord-pfeil'),anzeige=document.getElementById('nord-status'),knopf=document.getElementById('nord-speichern'),entfernen=document.getElementById('nord-entfernen');
 function zeichnen(winkel){pfeil.setAttribute('visibility',winkel===null?'hidden':'visible');pfeil.setAttribute('transform',winkel===null?'':'rotate('+winkel+' 24 24)');anzeige.textContent=winkel===null?'Nord nicht festgelegt':'Nord: '+winkel.toLocaleString('de-DE',{maximumFractionDigits:1})+'° im Uhrzeigersinn ab Plan-oben';}
 function render(){const winkel=fachmodell.pruefeNordausrichtung(modellLesen());feld.value=winkel??'';zeichnen(winkel);entfernen.disabled=winkel===null;knopf.disabled=winkel===null;}
 feld.oninput=()=>{try{const wert=feld.value.trim()===''?null:Number(feld.value);if(wert===null)throw Error('Winkel fehlt');fachmodell.pruefeNordausrichtung({northAzimuthDegrees:wert});zeichnen(wert);knopf.disabled=false;}catch{zeichnen(null);knopf.disabled=true;}};
 knopf.onclick=()=>{const wert=Number(feld.value);if(feld.value.trim()===''||knopf.disabled)return;aendern(()=>{modellLesen().northAzimuthDegrees=fachmodell.pruefeNordausrichtung({northAzimuthDegrees:wert});},'Nordausrichtung gespeichert. Raumgeometrie bleibt unverändert.');};
 entfernen.onclick=()=>aendern(()=>{delete modellLesen().northAzimuthDegrees;},'Nordausrichtung entfernt; unbekannt.');return {render};
}
