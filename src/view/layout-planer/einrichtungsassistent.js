/* Contextual setup guide: independent navigation only; no model-write APIs. */
function erstelleEinrichtungsassistent({document,core,modellLesen,ansichtSetzen,raumWaehlen,pruefpunktOeffnen}){
 const $=id=>document.getElementById(id),host=$('einrichtungsassistent'),start=$('einrichtung-start');if(!host||!start)return {aktualisieren(){}};let schritt=null;
 const schritte=Einrichtungsstand.schritte;
 function aktualisieren(){
  if(host.hidden)return;const {stand,empfohlen}=Einrichtungsstand.zeige(modellLesen(),core);if(schritt===null)schritt=schritte.findIndex(s=>s.id===empfohlen);const info=schritte[schritt],daten=stand[info.id];
  $('einrichtung-schritt').textContent='Schritt '+(schritt+1)+' von '+schritte.length+' · '+info.titel;
  $('einrichtung-hilfe').textContent=info.hilfe;$('einrichtung-status').textContent=daten.text;
  const punkt=daten.punkt,hinweis=$('einrichtung-pruefpunkt'),button=$('einrichtung-pruefpunkt-oeffnen');
  hinweis.hidden=!punkt;button.hidden=!punkt;button.textContent=punkt?.code==='freigabe-offen'?'Zur Freigabe':'Prüfpunkt öffnen';hinweis.textContent=punkt?'Nächster Prüfpunkt: '+punkt.raumName+' · '+punkt.zielName+' – '+punkt.text:'';
  $('einrichtung-vor').textContent=schritt===schritte.length-1?'Assistent schließen':info.optional?'Weiter / Überspringen':'Weiter';$('einrichtung-zurueck').disabled=schritt===0;
  $('einrichtung-studio').hidden=info.id!=='ha';if($('einrichtung-neu'))$('einrichtung-neu').hidden=info.id!=='gebaeude';$('einrichtung-aktion').textContent=info.id==='gebaeude'?'Zum Grundriss':info.id==='pruefung'?'Prüfung öffnen':info.id==='ha'?'Zu den Objektzuordnungen':'Zum passenden Arbeitsbereich';
  for(const [i,b] of [...host.querySelectorAll('[data-einrichtung-schritt]')].entries())b.setAttribute('aria-current',i===schritt?'step':'false');
 }
 function schliessen(){host.hidden=true;start.setAttribute('aria-expanded','false');start.focus?.();}
 function oeffnen(){host.hidden=false;start.setAttribute('aria-expanded','true');aktualisieren();}
 start.onclick=()=>host.hidden?oeffnen():schliessen();$('einrichtung-schliessen').onclick=schliessen;
 $('einrichtung-zurueck').onclick=()=>{schritt=Math.max(0,schritt-1);aktualisieren();};$('einrichtung-vor').onclick=()=>{if(schritt===schritte.length-1){schliessen();return;}schritt++;aktualisieren();};
 for(const [i,b] of [...host.querySelectorAll('[data-einrichtung-schritt]')].entries())b.onclick=()=>{schritt=i;aktualisieren();};
 $('einrichtung-aktion').onclick=()=>{const info=schritte[schritt],ziel=Einrichtungsstand.zeige(modellLesen(),core).stand[info.id].ziel;ansichtSetzen(info.ansicht);if(ziel)raumWaehlen(ziel);ansichtSetzen(info.ansicht);};
 $('einrichtung-pruefpunkt-oeffnen').onclick=()=>{const punkt=Einrichtungsstand.zeige(modellLesen(),core).stand[schritte[schritt].id].punkt;if(punkt)pruefpunktOeffnen(punkt);else aktualisieren();};
 $('einrichtung-studio').onclick=()=>$('studio-open')?.click();if($('einrichtung-neu'))$('einrichtung-neu').onclick=()=>{$('project-manager-open')?.click();const feld=$('project-neu-name');if(feld){const box=feld.closest('details');if(box)box.open=true;feld.focus?.();}};
 return Object.freeze({aktualisieren});
}
