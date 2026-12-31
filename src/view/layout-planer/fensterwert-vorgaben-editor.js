/* Thermal workspace only. Preview before changing existing component values. */
const FensterwertEditor=(()=>{
 let globalOffen=false;
 function methodenMarkup(modell){
  const aktiv=modell.windowThermalMode??'legacy';
  return '<div class="field wide"><label for="fenster-methode">Fenster-U-Wert · Berechnung im gesamten Projekt</label><select id="fenster-methode">'+
   (aktiv==='legacy'?'<option value="" selected disabled>Bestand: bisherige automatische Auswahl</option>':'')+
   '<option value="pauschal"'+(aktiv==='pauschal'?' selected':'')+'>Pauschal: Uw des gesamten Fensters</option><option value="detail"'+(aktiv==='detail'?' selected':'')+'>Detail: Glas Ug, Rahmen Uf und Glasrand Ψ</option></select>'+
   '<p class="small">Nur die gewählte Methode gilt. Bereits gespeicherte Werte der anderen Methode bleiben erhalten. Fehlende aktive Werte werden nicht ersetzt.</p>'+
   '<button id="fenster-methode-vorschau">Vorschau</button> <button id="fenster-methode-anwenden" disabled>Methode übernehmen</button><div id="fenster-methode-ergebnis" class="small" role="status"></div></div>';
 }
 function methodenWire({document,modellLesen,core,change}){
  const $=id=>document.getElementById(id),wahl=$('fenster-methode'),ausgabe=$('fenster-methode-ergebnis'),anwenden=$('fenster-methode-anwenden');
  if(!wahl||!ausgabe||!anwenden)return;
  let geprueft=null;const signatur=()=>JSON.stringify([modellLesen(),wahl.value]);
  const reset=()=>{geprueft=null;anwenden.disabled=true;ausgabe.textContent='';};
  wahl.onchange=reset;
  $('fenster-methode-vorschau').onclick=()=>{reset();try{
   const p=FensterwertVorgaben.methodenVorschau(modellLesen(),wahl.value,core);
   ausgabe.textContent=p.unveraendert?'Diese Methode ist bereits aktiv.':p.betroffen.length+' betroffene Räume; '+p.offen.length+' Fenster ohne vollständigen aktiven U-Wert.'+(p.gesperrt.length?' Thermofreigabe zuerst lösen: '+p.gesperrt.map(r=>r.name).join(', ')+'.':'');
   if(!p.unveraendert&&!p.gesperrt.length){geprueft=signatur();anwenden.disabled=false;}
  }catch(e){ausgabe.textContent=e.message;}};
  anwenden.onclick=()=>{if(geprueft!==signatur()){reset();ausgabe.textContent='Bitte Vorschau neu berechnen.';return;}change(()=>FensterwertVorgaben.methodeAnwenden(modellLesen(),wahl.value,core),'Globale Fenster-Wertmethode übernommen.');};
 }

 function globalMarkup(modell,num){const v=modell.windowThermalDefaults??{},methode=methodenMarkup(modell);if(modell.windowThermalMode==='pauschal')return methode;return methode+'<details class="field wide" id="fenster-vorgaben"'+(globalOffen?' open':'')+'><summary>Globale Fenster-U-Werte (Uf und Ug)</summary><p class="small">Einmal festlegen für neue Fenster und verglaste Balkontüren. Bestehende Fenster nur nach Vorschau ändern. Gesperrte Räume bleiben unverändert.</p><div class="form-grid">'+num('fenster-vorgabe-uf','Rahmen Uf [W/m²K]',v.uf??'',.01,20,.01)+num('fenster-vorgabe-ug','Glas Ug [W/m²K]',v.ug??'',.01,20,.01)+'</div><label class="small"><input id="fenster-vorgabe-bestand" type="checkbox"> Auch alle vorhandenen, ungesperrten Fenster übernehmen</label><label class="small"><input id="fenster-vorgabe-einzelglas" type="checkbox" disabled> Auch abweichende Ug-Werte einzelner Glasscheiben auf Vorgabe setzen</label><p class="small">Opake Platten, Randverbund Ψ und Maße bleiben gleich. Pauschale Werte bleiben gespeichert; im Detailmodus zählen ausschließlich vollständige Detaildaten.</p><button id="fenster-vorgabe-vorschau">Vorschau</button> <button id="fenster-vorgabe-speichern" disabled>Vorgaben übernehmen</button><div id="fenster-vorgabe-ergebnis" class="small" role="status"></div></details>';}
 function globalWire({document,modellLesen,core,change}){
  methodenWire({document,modellLesen,core,change});
  const $=id=>document.getElementById(id),ausgabe=$('fenster-vorgabe-ergebnis'),speichern=$('fenster-vorgabe-speichern');if(!ausgabe||!speichern)return;
  const bereich=$('fenster-vorgaben');bereich.addEventListener('toggle',()=>{if(bereich.isConnected)globalOffen=bereich.open;});let pruefstand=null;const optionen=()=>({bestehende:$('fenster-vorgabe-bestand').checked,glasEinzelwerte:$('fenster-vorgabe-bestand').checked&&$('fenster-vorgabe-einzelglas').checked}),werte=()=>({uf:$('fenster-vorgabe-uf').valueAsNumber,ug:$('fenster-vorgabe-ug').valueAsNumber}),signatur=()=>JSON.stringify([modellLesen(),werte(),optionen()]);
  const loescheVorschau=()=>{pruefstand=null;speichern.disabled=true;ausgabe.textContent='';$('fenster-vorgabe-einzelglas').disabled=!$('fenster-vorgabe-bestand').checked;};
  for(const id of ['fenster-vorgabe-uf','fenster-vorgabe-ug','fenster-vorgabe-bestand','fenster-vorgabe-einzelglas'])$(id).addEventListener('input',loescheVorschau);
  $('fenster-vorgabe-vorschau').onclick=()=>{try{const p=FensterwertVorgaben.vorschau(modellLesen(),werte(),core,optionen());ausgabe.textContent=p.treffer.length+' vorhandene Fenster werden geändert, '+p.gesperrt.length+' gesperrte bleiben gleich; '+p.pauschal.length+' behalten den eingetragenen pauschalen Uw; '+p.offen.length+' bleiben thermisch offen. '+p.abweichendeGlasfelder.length+' individuelle Glaswerte bleiben erhalten.';pruefstand=signatur();speichern.disabled=false;}catch(e){ausgabe.textContent=e.message;}};
  speichern.onclick=()=>{if(pruefstand!==signatur()){loescheVorschau();ausgabe.textContent='Bitte Vorschau neu berechnen.';return;}change(()=>FensterwertVorgaben.anwenden(modellLesen(),werte(),core,optionen()),'Globale Fensterwerte übernommen.');};
 }
 function einzelMarkup(modell,c,fmt){const v=modell.windowThermalDefaults;if(!v||modell.windowThermalMode==='pauschal')return '';return '<section data-layout-only="thermo" class="rect"><b>Globale Fenstervorgabe</b><p class="small">Uf '+fmt(v.uf,2)+' · Ug '+fmt(v.ug,2)+' W/(m²K). Individuelle Glasscheibenwerte bleiben erhalten.</p><button id="fenster-vorgabe-einzel">Uf und Ug der globalen Vorgabe übernehmen</button></section>';}
 function einzelWire({document,modellLesen,core,change,c}){const b=document.getElementById('fenster-vorgabe-einzel');if(!b)return;b.onclick=()=>change(()=>{const m=modellLesen(),p=FensterwertVorgaben.anwenden(m,m.windowThermalDefaults,core,{bauteilId:c.id});if(p.gesperrt.length)throw Error('Thermische Freigabe zuerst lösen.');},'Globale Fensterwerte für dieses Fenster übernommen.');}
 return Object.freeze({globalMarkup,globalWire,einzelMarkup,einzelWire});
})();
