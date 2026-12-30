/**
 * Vier Arbeitsansichten des Layout-Planers.
 * Verantwortlich ausschließlich für die sichtbaren Inspector-Felder und Prüfübersicht.
 * Abhängigkeiten über den Konstruktor: Fachmodell (nur Lesen), aktuelle Auswahl,
 * DOM und Auswahl-Callback. Keine Persistenz, HA-Kommunikation oder Modelländerung.
 */
function erstelleLayoutArbeitsansichten({document, fachmodell, modellLesen, auswahlLesen, bauteilLesen, raumAuswaehlen, htmlMaskieren}) {
 const $=id=>document.getElementById(id);
 const arbeitsansichten=Object.freeze({
  grundriss:{titel:'Grundriss',hinweis:'Raumkonturen, lichte Maße und Wandanschlüsse'},
  objekte:{titel:'Objekte',hinweis:'Bauteile, Konstruktion, Position und Sensorzuordnung'},
  thermo:{titel:'Thermo',hinweis:'U-Werte, Temperaturen, Lüftung und Heizkörperauslegung'},
  pruefung:{titel:'Prüfung & Freigabe',hinweis:'Raumweise Daten prüfen, bestätigen und sperren'}
 });
 let arbeitsansicht='grundriss';
 const layoutThermoFeld=/^(rt|ra|rn|rcu|rct|rfu|rft|ceil-ref|floor-ref|wu|wt|wbound|resetwall|cu|cug|cuf|cpsi|cqn|cn|vent-(?:mode|own-actual|d-|a-).*|shutter-(?:enable|disable|r|rsi|rse)|pane-\d+-(?:ug|psi|up|panelPsi)|tp-.*|wg-.*|mat-.*|wm-.*|rad-(?:catalog|bath-catalog|apply-bath-catalog|kind|apply-catalog|confirm-nominal|nominal|fan|hyd|valve|flow|pressure|dp|kv|curve).*|hyd-.*|fan-.*|handle-.*)$/;
 const layoutBestaetigung=/^(rconfirmed|cconfirmed|zoneTemp|confirmThickness|rad-confirm-nominal|review-.*)$/;
 const layoutObjektFeld=/^(cname|cwall|coffset|cend|cwidth|cheight|csill|centercomp|delcomp|lock-c-.*|group-.*|shutter-fit|shutter-variant|shutter-depth|rad-.*|window-.*|pane-.*|cft|cfb|cfl|cfr|cga|cgw|cgh|uniform-frame-area|edit-frame|edit-glass|select-pane|door-mount|mirror-door-.*|contact-.*|vent-status|vent-dir-sensor|vent-direction|vent-temp|rsensor|rtherm|rtarget|rhumidity|quick.*)$/;
 function layoutKategorien(element,basis){
   const feldId=element.id??'',datenattribute=element.dataset??{};
   if(layoutBestaetigung.test(feldId))return new Set(['pruefung',...(/^(rconfirmed|confirmThickness)$/.test(feldId)?['grundriss']:feldId==='cconfirmed'?['grundriss','objekte']:['rad-confirm-nominal','zoneTemp'].includes(feldId)?['thermo']:[])]);
   if(layoutThermoFeld.test(feldId))return new Set(['thermo',...(['rad-kind','rad-catalog','rad-apply-catalog','rad-bath-catalog','rad-apply-bath-catalog'].includes(feldId)?['objekte']:[])]);
   if(layoutObjektFeld.test(feldId)||datenattribute.treeComp!==undefined||datenattribute.compid!==undefined||datenattribute.joincomp!==undefined)return new Set(['objekte',...(/^(coffset|cend|cwall|cwidth|cheight|csill|centercomp|lock-c-.*)$/.test(feldId)?['grundriss']:[]),...(/^(edit-frame|edit-glass|select-pane)$/.test(feldId)?['thermo']:[])]);
   if(feldId==='backroom'||feldId==='backwall')return new Set(Object.keys(arbeitsansichten));
   return new Set([basis]);
 }
 function layoutKategorieUeberschrift(ueberschrift,bisherigeKategorie){
   if(!ueberschrift.matches?.('h3,h4'))return bisherigeKategorie;
   const text=ueberschrift.textContent.toLowerCase();
   if(/ha-|home assistant|sensor|kontakt|entit|live|bauteile im raum|bauteile an der wand|verbundene bauteile|fensterbauart|glas|rahmen|flügel|türanschlag|einbauebene|einbau des rollladenkastens|thermostatmontage/.test(text))return 'objekte';
   if(/wärme|u-wert|material|heizkörper|ventil|hydraul|lüftung|decke und boden|teilflächen.*u|norm|^ist/.test(text))return 'thermo';
   if(/maß|wand|raumform|kontur|teilflächen|geometrie|polygon|anschluss/.test(text))return 'grundriss';
   return bisherigeKategorie;
 }
 function eigenschaftenFiltern(){
   const inspektor=$('inspector');if(!inspektor?.querySelectorAll||!inspektor.classList||typeof document.createElement!=='function')return;
   const aktiveAnsicht=arbeitsansicht;
   const startKategorie=bauteilLesen()?'objekte':'grundriss';
   const sicht=(element,sichtbar)=>{element.classList.toggle('layout-ausgeblendet',!sichtbar);return sichtbar;};
   function elementSichtbarkeit(element,basis){
    if(element.dataset?.paneConversion!==undefined)return sicht(element,aktiveAnsicht==='objekte');
    if(element.id==='room-review'||element.id==='layout-pruefuebersicht')return sicht(element,aktiveAnsicht==='pruefung');
    if(element.classList.contains('inspector-title')||element.matches('p[data-effective-u]')&&aktiveAnsicht==='thermo')return sicht(element,true);
    if(element.matches('h3,h4'))return sicht(element,aktiveAnsicht===basis);
    if(element.matches('input,select,button,textarea'))return sicht(element,layoutKategorien(element,basis).has(aktiveAnsicht));
    // Beschriftung und Eingabefeld zusammen anzeigen; DOM-Knoten und Ereignisbehandlung bleiben erhalten.
    if(element.matches('.field,label')&&element.querySelectorAll('input,select,button,textarea').length){
     const bedienelemente=Array.from(element.querySelectorAll('input,select,button,textarea'));
     return sicht(element,bedienelemente.some(bedienelement=>layoutKategorien(bedienelement,basis).has(aktiveAnsicht)));
    }
    const eigenschaftsGruppe=element.dataset?.propertyGroup;
    const gruppenKategorie=eigenschaftsGruppe?({dimensions:'grundriss',construction:'objekte',thermal:'thermo',ha:'objekte',connections:'objekte',other:startKategorie}[eigenschaftsGruppe]??basis):basis;
    if(element.matches('p,ul,ol')&&!element.querySelector('input,select,button,textarea'))return sicht(element,aktiveAnsicht===gruppenKategorie);
    const unterelemente=Array.from(element.children).filter(el=>!el.matches('summary'));
    if(!unterelemente.length)return sicht(element,aktiveAnsicht===gruppenKategorie);
    let kategorie=gruppenKategorie,sichtbaresFeld=false,abschnittTitel=null,abschnittSichtbar=false;
    const abschnittAbschliessen=()=>{if(abschnittTitel)sicht(abschnittTitel,abschnittSichtbar);abschnittTitel=null;abschnittSichtbar=false;};
    for(const unterelement of unterelemente){
      if(unterelement.matches('h3,h4')){abschnittAbschliessen();kategorie=layoutKategorieUeberschrift(unterelement,kategorie);abschnittTitel=unterelement;continue;}
      const elementSichtbar=elementSichtbarkeit(unterelement,kategorie);sichtbaresFeld=sichtbaresFeld||elementSichtbar;abschnittSichtbar=abschnittSichtbar||elementSichtbar;
    }
    abschnittAbschliessen();
    if(eigenschaftsGruppe&&sichtbaresFeld&&['thermo','pruefung'].includes(aktiveAnsicht)&&element.tagName==='DETAILS')element.open=true;
    return sicht(element,sichtbaresFeld);
   }
   let kategorie=startKategorie,titel=null,abschnittHatFelder=false;
   const titelAbschliessen=()=>{if(titel)sicht(titel,abschnittHatFelder);titel=null;abschnittHatFelder=false;};
   for(const element of Array.from(inspektor.children)){
    if(element.classList.contains('inspector-title')||element.matches('p.small')&&element.previousElementSibling?.classList.contains('inspector-title')){sicht(element,true);continue;}
    if(element.matches('h3,h4')){titelAbschliessen();kategorie=layoutKategorieUeberschrift(element,kategorie);titel=element;continue;}
    const elementSichtbar=elementSichtbarkeit(element,kategorie);abschnittHatFelder=abschnittHatFelder||elementSichtbar;
   }titelAbschliessen();
 }
 function pruefUebersichtRendern(){
   const root=$('inspector');if(arbeitsansicht!=='pruefung'||!root?.prepend||typeof document.createElement!=='function')return;
   root.querySelector('#layout-pruefuebersicht')?.remove();
   const model=modellLesen(),auswahl=auswahlLesen(),rooms=model.rooms.filter(r=>!fachmodell.isSpecial(r)),rows=rooms.map(r=>({r,issues:fachmodell.roomReleaseIssues(model,r),geometry:r.review?.geometry===true,thermal:r.review?.thermal===true}));
   const released=rows.filter(q=>q.geometry&&q.thermal&&!q.issues.length).length,section=document.createElement('section');
   section.id='layout-pruefuebersicht';section.className='rect layout-review-overview';
   section.innerHTML='<b>Prüfstatus Wohnung</b><p class="small">'+released+' / '+rows.length+' beheizte Räume vollständig freigegeben</p>'+rows.map(q=>'<button type="button" class="layout-review-room '+(auswahl.room===q.r.id?'active':'')+'" data-layout-review-room="'+htmlMaskieren(q.r.id)+'"><span>'+htmlMaskieren(q.r.name)+'</span><small>'+htmlMaskieren((q.geometry?'Geometrie gesperrt':'Geometrie offen')+' · '+(q.thermal?'Thermo gesperrt':'Thermo offen')+' · '+q.issues.length+' Prüfpunkte')+'</small></button>').join('');
   for(const b of section.querySelectorAll('[data-layout-review-room]'))b.onclick=()=>raumAuswaehlen(b.dataset.layoutReviewRoom);
   root.prepend(section);
 }
 function arbeitsansichtAktualisieren(){
   const tabs=$('layout-workspaces');if(!tabs||typeof document.createElement!=='function')return;
   for(const b of tabs.querySelectorAll('[data-layout-workspace]')){const active=b.dataset.layoutWorkspace===arbeitsansicht;b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);}
   if($('layout-workspace-hint'))$('layout-workspace-hint').textContent=arbeitsansichten[arbeitsansicht].hinweis;
   if($('kpis'))$('kpis').dataset.workspace=arbeitsansicht;
   if($('layout-inspector-heading'))$('layout-inspector-heading').textContent=arbeitsansichten[arbeitsansicht].titel+' · Eigenschaften';
   for(const [id,allowed] of [['layout-palette-area',['grundriss','objekte']],['layout-templates-area',['grundriss']],['layout-geometry-settings',['grundriss']],['layout-thermal-settings',['thermo']],['layout-heat-results',['thermo']],['live-details',['thermo']]])$(id)?.classList.toggle('layout-ausgeblendet',!allowed.includes(arbeitsansicht));
   eigenschaftenFiltern();
 }
 function arbeitsansichtSetzen(mode){
   if(!Object.hasOwn(arbeitsansichten,mode))return;
   arbeitsansicht=mode;
   if(mode==='pruefung')pruefUebersichtRendern();
   // Kein Speichern oder Neuaufbau: Auswahl und noch ungespeicherte Eingaben bleiben erhalten.
   arbeitsansichtAktualisieren();
 }
 if($('layout-workspaces'))for(const b of $('layout-workspaces').querySelectorAll('[data-layout-workspace]'))b.onclick=()=>arbeitsansichtSetzen(b.dataset.layoutWorkspace);


 return Object.freeze({arbeitsansichtSetzen,pruefUebersichtRendern,aktualisieren:arbeitsansichtAktualisieren,beiObjektauswahl(){if(arbeitsansicht==="grundriss")arbeitsansicht="objekte";}});
}
