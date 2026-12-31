/**
 * Vier Arbeitsansichten des Layout-Planers.
 * Verantwortlich ausschließlich für die sichtbaren Inspector-Felder und Prüfübersicht.
 * Abhängigkeiten über den Konstruktor: Fachmodell (nur Lesen), aktuelle Auswahl,
 * DOM und Auswahl-Callback. Keine Persistenz, HA-Kommunikation oder Modelländerung.
 */

function offenePlanungsangaben(fachmodell, modell, raum) {
 const angaben=[], hinweis=(id,feld,ansicht,text)=>angaben.push({id,feld,ansicht,text});
 const vorhanden=(objekt,feld)=>Object.hasOwn(objekt??{},feld);
 const geometrie=fachmodell.geometry(raum);
 for(const wand of geometrie.walls){
  const eigenschaften=raum.walls?.[wand.id];
  if(!vorhanden(eigenschaften,'thickness'))hinweis(wand.id,'wthickness','grundriss','Wandstärke: automatisch ermittelt, nicht ausdrücklich eingetragen');
  if(!vorhanden(eigenschaften,'boundary'))hinweis(wand.id,'wbound','thermo','Wandgrenze: automatische Zuordnung prüfen');
  if(!raum.review?.thermal&&eigenschaften?.boundary!=='adiabatic'){
   const u=eigenschaften?.u,gruppe=eigenschaften?.wallGroup&&fachmodell.wallGroup(modell,eigenschaften.wallGroup);
   if(!(Number.isFinite(u)&&u>0))hinweis(wand.id,'wu','thermo',gruppe?.id===fachmodell.wanddickenOffenId?'U-Wert fehlt (0): keine passende Wanddicken-Vorlage oder Wandgrenze prüfen.':'U-Wert fehlt: kein positiver U-Wert hinterlegt.');
   else if(!gruppe&&(!eigenschaften.uProvenance||eigenschaften.uProvenance==='estimated'))hinweis(wand.id,'wu','thermo','U-Wert '+fachmodell.fmt(u,3)+' W/(m²K) vorhanden · Herkunft noch nicht bestätigt.');
  }
 }
 if(!raum.review?.thermal){
  for(const [feld,bezeichnung] of [['rt','Norm-Raumtemperatur'],['vent-mode','Lüftung / Luftwechsel'],['rcu','Decke · U-Wert und Referenztemperatur'],['rfu','Boden · U-Wert und Referenztemperatur']])hinweis(raum.id,feld,'thermo',bezeichnung+': gespeicherte Werte prüfen');
 }
 for(const bauteil of modell.components.filter(c=>c.room===raum.id)){
  const id=bauteil.id;
  if(bauteil.confirmed!==true)hinweis(id,'cconfirmed','objekte','Position und Maße nicht bestätigt');
  if(!geometrie.walls.some(w=>w.id===bauteil.wall))hinweis(id,'cwall','objekte','Wandzuordnung fehlt oder ist ungültig');
  if(!raum.review?.thermal&&fachmodell.heatOpening(bauteil)){
   const status=['window','balcony'].includes(bauteil.type)?fachmodell.fensterThermoStatus(bauteil):null,u=status?status.uw:fachmodell.uw(bauteil);
   if(!(Number.isFinite(u)&&u>0))hinweis(id,'cu','thermo','U-Wert fehlt / nicht berechenbar'+(status?.fehlend.length?': '+status.fehlend.join(', '):'.'));
   else hinweis(id,'cu','thermo','U-Wert '+fachmodell.fmt(u,3)+' W/(m²K) vorhanden · thermische Freigabe offen.');
  }
  if(['window','balcony'].includes(bauteil.type)){
   if(!bauteil.windowWings?.length)hinweis(id,'window-wings','objekte','Flügelzahl: Bestand / nicht festgelegt');
   for(const [index,bauart] of (bauteil.windowWings??[]).entries())if(bauart==='unknown')hinweis(id,'window-operation-'+index,'objekte','Flügel '+(index+1)+': Öffnungsart / Anschlag nicht festgelegt');
   if(!bauteil.panes?.length&&!(bauteil.glassW>0&&bauteil.glassH>0))hinweis(id,'cgw','objekte','Glasabmessungen nicht eingetragen (schematische Darstellung)');
  }
  if(bauteil.type==='door'){
   if(!bauteil.doorMount||bauteil.doorMount==='legacy')hinweis(id,'door-mount','objekte','Türzarge: bisherige Darstellung / Einbauebene nicht festgelegt');
   if(!bauteil.hinge)hinweis(id,'mirror-door-hinge','objekte','Türanschlag: Vorgabedarstellung überprüfen');
   if(!bauteil.openDirection)hinweis(id,'mirror-door-direction','objekte','Türöffnungsrichtung: Vorgabedarstellung überprüfen');
  }
  if(bauteil.type==='shutter'){
   if(!bauteil.shutterVariant)hinweis(id,'shutter-variant','objekte','Rollladenkasten: Bestand / Bauart nicht näher angegeben');
   if(['aufsatz','vorbau'].includes(bauteil.shutterVariant)&&!vorhanden(bauteil,'shutterDepth'))hinweis(id,'shutter-depth','objekte','Montagetiefe: vorläufige Zeichentiefe');
  }
  if(bauteil.type==='radiator'){
   if(!bauteil.radiatorKind&&!bauteil.radiatorReference?.type)hinweis(id,'rad-kind','objekte','Heizkörpertyp: nicht festgelegt');
   if(!vorhanden(bauteil,'visualDepth'))hinweis(id,'rad-depth','objekte','Heizkörpertiefe: Zeichenvorgabe prüfen');
   if(!vorhanden(bauteil,'visualWallOffset'))hinweis(id,'rad-wall-distance','objekte','Heizkörper-Wandabstand: Zeichenvorgabe prüfen');
   if(!bauteil.thermostatMount)hinweis(id,'rad-thermostat-side','objekte','Thermostatmontage: Vorgabeposition prüfen');
  }
 }
 return angaben;
}

/**
 * A single field ownership catalogue for the inspector and lock controls.
 * Navigation is deliberately shared; only actual edit controls have an owner.
 */
function layoutFeldZustaendigkeit(feldId,datenattribute={},basis='grundriss'){
 const bereich=(ansicht,sperre=ansicht)=>({ansichten:[ansicht],sperren:sperre?[sperre]:[]});
 const navigation=(...ansichten)=>({ansichten,sperren:[]});
 if(['backroom','backwall'].includes(feldId))return navigation('grundriss','objekte','thermo','pruefung');
 if(['edit-frame','edit-glass','select-pane'].includes(feldId))return navigation('objekte','thermo');
 if(datenattribute.treeComp!==undefined||datenattribute.compid!==undefined||datenattribute.wid!==undefined)return navigation(datenattribute.wid!==undefined?'grundriss':'objekte');
 if(/^review-(?:geometry|objects|thermal|migrate)$/.test(feldId))return navigation('pruefung');
 if(feldId==='module-lock-geometry')return navigation('grundriss');
 if(feldId==='module-lock-objects')return navigation('objekte');
 if(feldId==='module-lock-thermal')return navigation('thermo');
 if(feldId==='module-lock-review')return navigation(basis);
 if(feldId==='review-confirm-all-objects')return bereich('pruefung','objekte');
 if(feldId==='review-no-radiator')return bereich('pruefung','thermo');
 if(feldId==='rconfirmed'||feldId==='confirmThickness')return bereich('grundriss');
 if(feldId==='cconfirmed')return bereich('objekte');
 if(feldId==='rad-confirm-nominal'||feldId==='zoneTemp')return bereich('thermo');
 // Manual simulated reading and entity assignments are never locked as design inputs.
 if(feldId==='ra')return navigation('thermo');
 if(/^(rsensor|rtherm|rtarget|rhumidity|contact-sensor|vent-status|vent-dir-sensor|vent-direction|vent-temp|pane-leaf-\d+-(?:sensor|contact|save|transfer))$/.test(feldId))return navigation('objekte');
 if(/^(rt|rn|rcu|rct|rfu|rft|ceil-ref|floor-ref|wu|wt|wbound|resetwall|cu|cug|cuf|cpsi|cqn|cn|fenster-vorgabe-einzel|vent-(?:mode|own-actual|d-|a-).*|shutter-(?:enable|disable|r|rsi|rse)|pane-\d+-(?:ug|psi|up|panelPsi)|pane-reset-\d+|tp-.*|wg-.*|mat-.*|wm-.*|rad-(?:catalog|bath-catalog|apply-bath-catalog|apply-catalog|confirm-nominal|nominal|fan|hyd|valve|flow|pressure|dp|kv|curve|apply-valve-catalog|eclipse|oventrop-aq|store-curve).*|hyd-.*|fan-.*|handle-.*)$/.test(feldId))return bereich('thermo');
 // A genuine conversion of geometry into a thermal-detail model touches both sets of data.
 if(/^(window-wings-thermal|pane-enable|pane-disable|pane-add|pane-(?:remove|to-glass|to-panel|x|z)-\d+)$/.test(feldId))return {ansichten:['objekte'],sperren:['objekte','thermo']};
 if(/^(cwall|coffset|cend|cwidth|cheight|csill|centercomp|delcomp|lock-c-.*|group-.*|distribution-.*|opening-spacing-.*|shutter-fit|shutter-variant|shutter-depth|rad-.*|window-.*|pane-.*|cft|cfb|cfl|cfr|cga|cgw|cgh|uniform-frame-area|door-mount|mirror-door-.*|contact-(?:hinge|direction)|quick.*|door-owner.*)$/.test(feldId)||datenattribute.joincomp!==undefined)return bereich('objekte');
 if(feldId==='cname')return navigation('objekte');
 if(feldId==='rname')return navigation('grundriss');
 if(/^(rh|rkind|wthickness|wmove|wlength|wanchor|physicalgap|connect-room|room-connect-target|addrect|polygonize|flucht-vereinen|segment-endpoint|segment-delete-preview|versatz-.*|wand-teilung-abstand|wand-teilen|delroom|delzone|delzone-fill|zone-fill-target|adjlength\d+|r\d+[xywd]|pt\d+[xy])$/.test(feldId)||['mergeWall','insertVertex','removeVertex','delrect'].some(key=>datenattribute[key]!==undefined))return bereich('grundriss');
 // This particular split may change a thermal boundary as well as the wall topology.
 if(['kontakt-rest-grenze','kontakt-teilung'].includes(feldId))return {ansichten:['grundriss'],sperren:feldId==='kontakt-teilung'?['grundriss','thermo']:[]};
 return navigation(basis);
}

function erstelleLayoutArbeitsansichten({document, fachmodell, modellLesen, auswahlLesen, bauteilLesen, raumAuswaehlen, htmlMaskieren, pruefungSichtbar=()=>{},modulAktualisieren=()=>{}}) {
 const $=id=>document.getElementById(id);
 const arbeitsansichten=Object.freeze({
  grundriss:{titel:'Grundriss',hinweis:'Raumkonturen, lichte Maße und Wandanschlüsse'},
  objekte:{titel:'Objekte',hinweis:'Bauteile, Konstruktion, Position und Sensorzuordnung'},
  thermo:{titel:'Thermo',hinweis:'U-Werte, Temperaturen, Lüftung und Heizkörperauslegung'},
  pruefung:{titel:'Prüfung & Freigabe',hinweis:'Raumweise Daten prüfen, bestätigen und sperren'}
 });
 let arbeitsansicht='grundriss';
 function layoutKategorien(element,basis){
   return new Set(layoutFeldZustaendigkeit(element.id??'',element.dataset??{},basis).ansichten);
 }
 function layoutKategorieUeberschrift(ueberschrift,bisherigeKategorie){
   if(!ueberschrift.matches?.('h3,h4'))return bisherigeKategorie;
   const text=ueberschrift.textContent.toLowerCase();
   if(/ha-|home assistant|sensor|kontakt|entit|live|bauteile im raum|bauteile an der wand|bauteile an der gegenwand|verbundene bauteile|fensterbauart|glas|rahmen|flügel|türanschlag|einbauebene|einbau des rollladenkastens|thermostatmontage/.test(text))return 'objekte';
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
    // Semantisch markierte Gruppen werden als Einheit angezeigt. Materialeditoren
    // erzeugen ihre Felder dynamisch und besitzen bewusst nicht überall IDs.
    const einzig=element.dataset?.layoutOnly;
    if(einzig){const sichtbar=einzig.split(' ').includes(aktiveAnsicht);if(sichtbar)for(const kind of element.querySelectorAll('.layout-ausgeblendet'))kind.classList.remove('layout-ausgeblendet');return sicht(element,sichtbar);}
    if(element.matches('p[data-effective-u],p[data-u-source]'))return sicht(element,aktiveAnsicht==='thermo');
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
    const gruppenKategorie=eigenschaftsGruppe?({dimensions:bauteilLesen()?'objekte':'grundriss',construction:'objekte',thermal:'thermo',ha:'objekte',connections:'objekte',other:startKategorie}[eigenschaftsGruppe]??basis):basis;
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
   const model=modellLesen(),auswahl=auswahlLesen(),rooms=model.rooms.filter(r=>!fachmodell.isSpecial(r)),rows=rooms.map(r=>({r,...fachmodell.raumFreigabeStatus(model,r),angaben:offenePlanungsangaben(fachmodell,model,r)}));
   const released=rows.filter(q=>q.released).length,section=document.createElement('section');
   section.id='layout-pruefuebersicht';section.className='rect layout-review-overview';
   section.innerHTML='<b>Prüfstatus Wohnung</b><p class="small">'+released+' / '+rows.length+' beheizte Räume für die Heizlast freigegeben</p>'+(model.northAzimuthDegrees===undefined? '<p class="small">Gebäude: <button type="button" id="layout-pruefung-nord">Nordrichtung nicht festgelegt</button> (Tageslichtansicht).</p>':'')+rows.map(q=>'<button type="button" class="layout-review-room '+(auswahl.room===q.r.id?'active':'')+'" data-layout-review-room="'+htmlMaskieren(q.r.id)+'"><span>'+htmlMaskieren(q.r.name)+'</span><small>'+htmlMaskieren((q.geometry?'Geometrie gesperrt':'Geometrie offen')+' · '+(q.objects===undefined?'Alte Prüfung':q.objects?'Objekte gesperrt':'Objekte offen')+' · '+(q.thermal?'Thermo gesperrt':'Thermo offen')+' · '+q.issues.length+' Heizlast-Prüfpunkte · '+q.angaben.length+' offene Planungsangaben')+'</small></button>').join('');
   const nord=section.querySelector('#layout-pruefung-nord');if(nord)nord.onclick=()=>{arbeitsansichtSetzen('grundriss');$('nord-ausrichtung')?.scrollIntoView?.({block:'center'});};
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
   modulAktualisieren(arbeitsansicht);
   eigenschaftenFiltern();
 }
 function arbeitsansichtSetzen(mode){
   if(!Object.hasOwn(arbeitsansichten,mode))return;
   const warPruefung=arbeitsansicht==='pruefung';arbeitsansicht=mode;
   if(warPruefung!==(mode==='pruefung'))pruefungSichtbar(mode==='pruefung');
   if(mode==='pruefung')pruefUebersichtRendern();
   // Kein Speichern oder Neuaufbau: Auswahl und noch ungespeicherte Eingaben bleiben erhalten.
   arbeitsansichtAktualisieren();
 }
 if($('layout-workspaces'))for(const b of $('layout-workspaces').querySelectorAll('[data-layout-workspace]'))b.onclick=()=>arbeitsansichtSetzen(b.dataset.layoutWorkspace);


 return Object.freeze({arbeitsansichtSetzen,pruefUebersichtRendern,aktuelleAnsicht:()=>arbeitsansicht,aktualisieren:arbeitsansichtAktualisieren,beiObjektauswahl(){if(arbeitsansicht==="grundriss")arbeitsansicht="objekte";}});
}
