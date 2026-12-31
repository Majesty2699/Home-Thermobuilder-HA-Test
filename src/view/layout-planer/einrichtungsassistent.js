/* Optional help for the active primary working view; never a second navigation state. */
function erstelleEinrichtungsassistent({document,core,modellLesen,ansichtSetzen,ansichtLesen,bewertungLesen,raumWaehlen,pruefpunktOeffnen}){
 const $=id=>document.getElementById(id),host=$('einrichtungsassistent'),start=$('einrichtung-start');if(!host||!start)return {aktualisieren(){}};
 const schritte=Einrichtungsstand.schritte;
 const projektion=()=>Einrichtungsstand.zeige(modellLesen(),core,bewertungLesen?.());
 const index=()=>Math.max(0,schritte.findIndex(s=>s.id===ansichtLesen()));
 function punktLesen(daten,info){
  if(daten.punkt)return daten.punkt;
  const befund=bewertungLesen?.().stand[info.id]?.hinweise??[];
  for(const h of befund){const punkt=Einrichtungsstand.hinweisZiel(modellLesen(),core,h);if(punkt)return punkt;}
  return null;
 }
 function aktualisieren(){
  if(host.hidden)return;const schritt=index(),info=schritte[schritt],daten=projektion().stand[info.id];
  $('einrichtung-schritt').textContent='Schritt '+(schritt+1)+' von '+schritte.length+' · '+info.titel;
  $('einrichtung-hilfe').textContent=info.hilfe;$('einrichtung-status').textContent=daten.text;
  const punkt=punktLesen(daten,info),hinweis=$('einrichtung-pruefpunkt'),button=$('einrichtung-pruefpunkt-oeffnen');
  hinweis.hidden=!punkt;button.hidden=!punkt;button.textContent=punkt?.code==='freigabe-offen'?'Zur Freigabe':'Prüfpunkt öffnen';hinweis.textContent=punkt?'Nächster Prüfpunkt: '+punkt.raumName+' · '+punkt.zielName+' – '+punkt.text:'';
  $('einrichtung-vor').textContent=schritt===schritte.length-1?'Assistent schließen':info.optional?'Weiter / Überspringen':'Weiter';$('einrichtung-zurueck').disabled=schritt===0;
  $('einrichtung-studio').hidden=info.id!=='ha';if($('einrichtung-neu'))$('einrichtung-neu').hidden=info.id!=='gebaeude';
  $('einrichtung-aktion').hidden=!daten.ziel;$('einrichtung-aktion').textContent='Passenden Raum auswählen';
 }
 function schliessen(){host.hidden=true;start.setAttribute('aria-expanded','false');start.focus?.();}
 function oeffnen(){host.hidden=false;start.setAttribute('aria-expanded','true');ansichtSetzen(projektion().empfohlen);aktualisieren();}
 start.onclick=()=>host.hidden?oeffnen():schliessen();$('einrichtung-schliessen').onclick=schliessen;
 $('einrichtung-zurueck').onclick=()=>ansichtSetzen(schritte[Math.max(0,index()-1)].id);
 $('einrichtung-vor').onclick=()=>{const i=index();if(i===schritte.length-1){schliessen();return;}ansichtSetzen(schritte[i+1].id);};
 $('einrichtung-aktion').onclick=()=>{const info=schritte[index()],ziel=projektion().stand[info.id].ziel;if(ziel)raumWaehlen(ziel);ansichtSetzen(info.id);};
 $('einrichtung-pruefpunkt-oeffnen').onclick=()=>{const info=schritte[index()],punkt=punktLesen(projektion().stand[info.id],info);if(punkt)pruefpunktOeffnen(punkt);else aktualisieren();};
 $('einrichtung-studio').onclick=()=>$('studio-open')?.click();if($('einrichtung-neu'))$('einrichtung-neu').onclick=()=>{$('project-manager-open')?.click();const feld=$('project-neu-name');if(feld){const box=feld.closest('details');if(box)box.open=true;feld.focus?.();}};
 return Object.freeze({aktualisieren});
}
