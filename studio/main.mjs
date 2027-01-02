import {einzelverbraucherSensorenEindeutig} from './model/shared/energie-zaehlerrollen.mjs';
import {raumObjektUebersicht,messansichtUebersicht,haGeraeteDomaene} from './model/shared/objekt-sensorrollen.mjs';
import {projektDateiname} from './model/shared/projekt-dateiname.mjs';
import * as heizkoerperDaten from './model/heizung/heizkoerper-daten.mjs';
import {erstelleAnsichtszustand,aendereAnsichtszustand,praesentationDarfLaufen} from './model/shared/ansicht-zustand.mjs';
import {erstelleUmgebungsEditor} from './gebaeudekontext.mjs';
import {gebaeudeVorlagen,sichererGebaeudeKontext,standardGebaeudeKontext} from './model/gebaeude/umgebung.mjs';
import {tageslichtModell} from './tageslicht.mjs';
import {validiereHimmelsOrt,erstelleHimmelsBerechner} from './model/shared/himmelsverlauf.mjs';
import {standardTemperaturSkala,sichereTemperaturSkala,validiereTemperaturSkala} from './temperatur-farbskala.mjs';
import {temperaturSkalaEditor} from './temperatur-skala-editor.mjs';
import {sichereMesswertSkala} from './model/shared/messwert-farbskala.mjs';
import {erstelleMesswertSkalaEditor} from './view/shared/messwert-skala-editor.mjs';
import {LokalesAnsichtsprofil} from './services/lokales-ansichtsprofil.mjs';
import {lokaleStudioAnzeigeLesen,ansichtsfeldValidieren,ansichtsAckGueltig,validiereThermostatpfad,haAnsichtsdaten,standardHimmelsgroessen,sichereHimmelsgroessen,studioAnzeigeSchluessel,standardStudioAnzeige,validiereStudioAnzeige,studioAnzeigeAusQuelle} from './model/shared/ansichtsprofil.mjs';
import {raumEreignisse,raumAktuelleHinweise} from './view/shared/raum-info.mjs';
import {zeichneStudioDetailbereiche} from './view/shared/detail-render-ablauf.mjs';
const $=id=>document.getElementById(id),ha=window.parent!==window&&location.hash==='#ha';
const skalenSpeicherschluessel='thermobuilder-temperatur-skala-v1';
let temperaturSkala={...standardTemperaturSkala},temperaturVorschau=null;try{if(!ha)temperaturSkala=sichereTemperaturSkala(JSON.parse(localStorage.getItem(skalenSpeicherschluessel)));}catch{}
const messwertSkalenSchluessel={humidity:'thermobuilder-feuchte-skala-v1',co2:'thermobuilder-co2-skala-v1'};
const messwertSkalen={humidity:sichereMesswertSkala('humidity'),co2:sichereMesswertSkala('co2')},messwertVorschau={};
for(const [art,schluessel] of Object.entries(messwertSkalenSchluessel)){try{if(!ha)messwertSkalen[art]=sichereMesswertSkala(art,JSON.parse(localStorage.getItem(schluessel)));}catch{}}
const aktiveMesswertSkalen=()=>({...messwertSkalen,...messwertVorschau});

import {zeigeProfilTransfer} from './zuordnungsprofil-editor.mjs';
import {validiereFreieMessrollen,freieMessrollenImRaum,freieMessrollenVorschlag,freieMessrolleAendern} from './freie-messrollen.mjs';
import {zeigeMessrollenEditor} from './freie-messrollen-editor.mjs';
import {roomSlots,matchingArea,recommendations,compatible,usedEntityIds,applyProfileRoomBinding,deviceGroups,deviceRoleCandidates,deviceDefaultAssignments,normalizeRoomSources,roomDeviceOverview,slotKey,normalizeSlotExpectation,entityAssignments,normalizeRoomExpectations,contactAssignmentConflict,sensorVorgabenOptional,gueltigeMessquellen,messquelleSpeichern,istKontaktRolle,gueltigeKontaktPolaritaeten,kontaktPolaritaetSpeichern} from './room-bindings.mjs';
import {messwertRolle,messwertEinheiten,normalisiereMesswert} from './messwerte.mjs';
import {observedEvents,recentEvents,ansichtsdaten,aussenMessstatus} from './insights.mjs';
import {reconcileLivePaneContacts} from './pane-leaf.mjs';
import {createStudioScene} from './scene.mjs';
import {overlayLegend,overlayFarbskala,studioRoomMetric} from './view/shared/raum-messwertanzeige.mjs';
import {createTimeline,normalizeHistory} from './timeline.mjs';
import {renderDashboard} from './dashboards.mjs';
import {createDemo} from './demo.mjs';
import {parseProject,validateModel,historyForModel,projectKey,markerKinds,markerPosition,markerPositionUnveraendert,defaultMarkerPosition,encodeMarkerLayout,decodeMarkerLayout,mergeMarkerLayout,coverChoices,validateCoverMarkers,resolveImportIssue,describeImportIssue,offeneImportPruefpunkte,importPruefUebersicht} from './model.mjs';
let studioAnzeige={...standardStudioAnzeige};try{studioAnzeige=studioAnzeigeAusQuelle(ha,null,localStorage);}catch{}
const lokaleStudioSpeicherung=ha?null:LokalesAnsichtsprofil.erstellen({start:studioAnzeige,lesen:()=>lokaleStudioAnzeigeLesen(localStorage),schreiben:profil=>localStorage.setItem(studioAnzeigeSchluessel,JSON.stringify(profil)),validieren:validiereStudioAnzeige});
let studioAnzeigePending=false,messansichtWartet=true;
let himmelsOrt=null,himmelsbahnAktiv=studioAnzeige.skyPaths;
const himmelsgroessenSchluessel='thermobuilder-himmelsgroessen-v1';let himmelsgroessen=standardHimmelsgroessen;
try{if(!ha)himmelsgroessen=sichereHimmelsgroessen(JSON.parse(localStorage.getItem(himmelsgroessenSchluessel)));}catch{}
function himmelsgroessenFelder(){$('sonnen-symbolgroesse').value=himmelsgroessen.sonne;$('mond-symbolgroesse').value=himmelsgroessen.mond;}
himmelsgroessenFelder();
const himmelsBerechnen=erstelleHimmelsBerechner();
function himmelsTaste(){ $('himmelsbahn').textContent='Sonne und Mond: '+(himmelsbahnAktiv?'an':'aus');$('himmelsbahn').setAttribute('aria-pressed',String(himmelsbahnAktiv));}
$('himmelsbahn').onclick=()=>studioAnzeigeAendern('skyPaths',!studioAnzeige.skyPaths);himmelsTaste();$('himmelsort-manuell').hidden=ha;$('himmels-zeitzone').value=Intl.DateTimeFormat().resolvedOptions().timeZone;
$('himmelsort-uebernehmen').onclick=()=>{if(ha)return;const ort=validiereHimmelsOrt({latitude:$('himmels-breite').valueAsNumber,longitude:$('himmels-laenge').valueAsNumber,timeZone:$('himmels-zeitzone').value});if(!ort){status('Gültige Breite, Länge und IANA-Zeitzone eingeben.','bad');return;}himmelsOrt=ort;render();status('Standort nur in dieser Sitzung für die Himmelsdarstellung übernommen.','good');};

let radiatorModule=null,selectedRadiator=null;
let historischesEreignis=null;
let roomAreas=[],roomLabels=[],registryDevices=[],labelRegistryAvailable=false,registryAvailable=false,studioModelRevision=null,roomBindingPending=null;const roomBindingUI=new Map();
let grafikVerlauf=null,grafikAnfrage=null,grafikStatus="idle",grafikFolge=0;
let energieStatistik=null,energieAnfrage=null,energieStatus="idle",energieFolge=0;
let draftId=null,model=null,snapshot=null,history=null,live=null,meta={mode:'live',source:'none'},view='overview',selectedRoom=null,exterior=true,interiorMode='auto',bindings={},catalog=[],real=false;
const status=(msg,kind='')=>{$('status').textContent=msg;$('status').className='status '+kind;};
const post=(type,data={})=>{if(ha){if((type==='studio-save-profile'||type==='studio-bindings')&&data.bindings){const bereinigt={...data.bindings};if(bereinigt.measurementSources)bereinigt.measurementSources=gueltigeMessquellen(model,bereinigt);if(bereinigt.contactPolarities)bereinigt.contactPolarities=gueltigeKontaktPolaritaeten(model,bereinigt);if(bereinigt.customMeasurements)bereinigt.customMeasurements=validiereFreieMessrollen(bereinigt.customMeasurements,model,{veralteteEntfernen:true});data={...data,bindings:bereinigt};}parent.postMessage({thermobuilder:true,type,...data},location.origin);}};
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const guard=fn=>async(...args)=>{try{await fn(...args);}catch(e){status(e.message,'bad');}};
function reviewFeedback(message='',kind=''){const e=$('import-review-feedback');e.hidden=!message;e.textContent=message;e.dataset.kind=kind;}
let nominalPending=null,nominalBlocked=false,metadataPending=null;
let profileState='loading',profileSupported=false,profileSaved=false,profilePending=false,localLayoutKey=null,localLayoutReady=false,localMarkers=null,localGeneration=0;
let importMarkierungenGewuenscht=studioAnzeige.importMarkers,showImportIssues=importMarkierungenGewuenscht,selectedImportIssue=null;
let navOpen=false,detailsOpen=false,miniOpen=true,timelineOpen=false;
const schmaleAnzeige=matchMedia('(max-width: 740px)');let zeitleisteHinterDetails=false;
function detailsAnzeigen(){detailsOpen=true;if(schmaleAnzeige.matches&&timelineOpen){zeitleisteHinterDetails=true;timelineOpen=false;timeline.pause();}}
function detailsSchliessen(){detailsOpen=false;if(zeitleisteHinterDetails){timelineOpen=true;zeitleisteHinterDetails=false;}}
function zeitleisteAnzeigen(){timelineOpen=true;zeitleisteHinterDetails=false;if(schmaleAnzeige.matches)detailsOpen=false;}

let praesentationAktiv=studioAnzeige.presentation,praesentationTimer=null,letztePraesentationEingabe=0,praesentationBereit=false;
const PRAESENTATION_WARTEZEIT=10000;
let previewRoom=null,lastRoomTemps={},liveEvents=[],liveSamples=[],calcCache={model:null,snapshot:null,design:null,result:null};
// The UI mirrors a single state machine. Camera or live callbacks do not
// reset manual viewing choices; only explicit navigation/model loading does.
let ansichtszustand=erstelleAnsichtszustand(praesentationAktiv,studioAnzeige.overlay);$('overlay').value=studioAnzeige.overlay;$('theme').value=studioAnzeige.theme;$('railing-height').value=studioAnzeige.railing;$('innenwand-deckkraft').value=String(studioAnzeige.wallOpacity);$('innentuer-deckkraft').value=String(studioAnzeige.doorOpacity);
function ansichtAktion(aktion){ansichtszustand=aendereAnsichtszustand(ansichtszustand,aktion);({view,selectedRoom,previewRoom,interiorMode,exterior,meta,praesentation:praesentationAktiv}=ansichtszustand);if($('overlay').value!==ansichtszustand.overlay)$('overlay').value=ansichtszustand.overlay;}

const pageLabels={overview:['Hausübersicht','Dein Zuhause auf einen Blick. Doppelklick auf einen Raum für die Detailansicht.'],room:['Raumdetails','Messwerte, Bauteile und Wärmebilanz dieses Raumes.'],climate:['Klimatisierung','Raumtemperaturen, Sollwerte, Luftfeuchtigkeit und Wärmebedarf im Vergleich.'],energy:['Energie','Photovoltaik, Speicher, Stromnetz und Verbrauch.'],devices:['Geräte & Ausstattung','Geräte nach Bereichen gruppiert. Nur Zustandsanzeige.'],schedule:['Zeitpläne & Aktivitäten','Aktivitäten und Zeitpläne der gewählten Momentaufnahme.'],messages:['Ereignisse','Meldungen der gewählten Momentaufnahme.']};
function renderPanels(scenePage){
 document.body.dataset.nav=navOpen?'open':'closed';$('studio-nav').hidden=!navOpen;$('nav-toggle').setAttribute('aria-expanded',String(navOpen));
 const stack=$('dashboard-stack'),detailHost=scenePage?$('scene-wrap'):$('main-grid');if(stack.parentElement!==detailHost)detailHost.append(stack);
 $('main-grid').dataset.details=scenePage&&detailsOpen?'open':'closed';$('dashboard-stack').hidden=scenePage&&!detailsOpen;$('detail-panel-header').hidden=!scenePage;$('details-toggle').setAttribute('aria-expanded',String(detailsOpen));
 $('scene-info').hidden=!scenePage||!miniOpen||detailsOpen||schmaleAnzeige.matches&&timelineOpen;$('info-toggle').setAttribute('aria-expanded',String(miniOpen&&!detailsOpen));const ereignisPanel=$('raum-ereignisse'),raumAktiv=!!(previewRoom??selectedRoom),ereignisHost=schmaleAnzeige.matches?$('stage-card'):$('scene-wrap');if(ereignisPanel.parentElement!==ereignisHost){if(schmaleAnzeige.matches)$('room-strip').before(ereignisPanel);else ereignisHost.append(ereignisPanel);}ereignisPanel.hidden=$('scene-info').hidden||!raumAktiv;
 const timelineCard=$('timeline-card'),host=scenePage?$('scene-wrap'):document.querySelector('.scene-stack');if(timelineCard.parentElement!==host)host.append(timelineCard);timelineCard.hidden=!timelineOpen;$('timeline-toggle').setAttribute('aria-expanded',String(timelineOpen));$('timeline-toggle').textContent=(timelineOpen?'Zeitleiste ausblenden':'Zeitleiste anzeigen')+(meta.mode==='replay'?' · Verlauf':'');
}
function messansichtProjektion(){return messansichtUebersicht(model,bindings,{demo:!real&&history?.source==='demo'});}
 function aktualisiereMessansichten(auslegung,projektion){
  const ansichten=projektion.fuerRaum(view==='room'?selectedRoom:null),heat=auslegung?.rooms?.some(row=>(view!=='room'||row.r.id===selectedRoom)&&!Core.isSpecial(row.r)&&Number.isFinite(row.load));
  for(const opt of $('overlay').options){const sichtbar=opt.value==='heat'?!!heat:ansichten.has(opt.value);opt.hidden=!sichtbar;opt.disabled=!sichtbar;}
  for(const [art,id] of [['humidity','feuchte-skala-oeffnen'],['co2','co2-skala-oeffnen']])$(id).hidden=!ansichten.has(art);
  if($('overlay').selectedOptions[0]?.disabled){if($('overlay').value===studioAnzeige.overlay)messansichtWartet=true;ansichtAktion({typ:'messansicht',overlay:'none'});}
  if(messansichtWartet&&[...$('overlay').options].some(opt=>opt.value===studioAnzeige.overlay&&!opt.disabled)){messansichtWartet=false;ansichtAktion({typ:'messansicht',overlay:studioAnzeige.overlay});}
 }
function renderRaumInfo(raum,feed=null){
 const host=$('raum-ereignisse'),liste=$('raum-ereignisliste'),verweis=$('raum-thermostat-link'),einstellung=$('raum-thermostat-einstellung'),feld=$('raum-thermostat-pfad');
 host.hidden=!raum||$('scene-info').hidden;
 einstellung.hidden=!ha||!real||!raum;
 const link=raum&&ha&&real?Object.hasOwn(thermostatLinks,raum.id)?thermostatLinks[raum.id]:null:null;
 verweis.hidden=!link;verweis.textContent=meta.mode==='replay'?'↗ Better Thermostat Card öffnen (Live)':'↗ Better Thermostat Card öffnen';verweis.onclick=link?()=>post('studio-open-thermostat-link',{room:raum.id}):null;
 if(feld.dataset.raum!==(raum?.id??'')){feld.dataset.raum=raum?.id??'';feld.value=link??'';}
 $('raum-thermostat-name').textContent=raum?.name??'';
 if(!raum)return;
 const zeit=meta.mode==='replay'?meta.requestedAt:snapshot?.at;
 const ereignisse=raumEreignisse({raum:raum.id,ereignisse:feed??recentEvents(history,zeit,real&&meta.mode==='live'?liveEvents:[]),zeit});
 const aktuell=raumAktuelleHinweise(model,raum.id,snapshot);const schluessel=JSON.stringify([raum.id,meta.mode,aktuell,ereignisse,!!snapshot]);
 if(liste.dataset.key===schluessel)return;liste.dataset.key=schluessel;liste.replaceChildren();
 $('raum-ereignis-zeit').textContent=meta.mode==='replay'?'Zeitleiste':'Letzte 24 h';
 if(!ereignisse.length&&!aktuell.length){const leer=document.createElement('p');leer.textContent=snapshot?'Keine aufgezeichneten Raumereignisse.':'Keine Messdaten verfügbar.';liste.append(leer);}
 for(const eintrag of [...aktuell,...ereignisse]){const zeile=document.createElement('div'),symbol=document.createElement('span'),text=document.createElement('span'),zeitpunkt=document.createElement('time');zeile.className='raum-ereignis';symbol.className='raum-ereignis-symbol';symbol.dataset.art=eintrag.art;symbol.textContent=eintrag.symbol;symbol.setAttribute('aria-label',eintrag.art);text.textContent=eintrag.label;zeitpunkt.textContent=eintrag.at===null?'Zustand':new Date(eintrag.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});zeile.append(symbol,text,zeitpunkt);liste.append(zeile);}
}
 function renderMiniInfo(auslegung,momentbedarf,feed=null,projektion=messansichtProjektion()){
 const daten=ansichtsdaten(model,auslegung,snapshot,momentbedarf,previewRoom??selectedRoom,meta.mode==='replay'),raum=daten.raum;renderRaumInfo(raum,feed);
 const werte=raum?[
  ['Raum Ist',daten.temperatur,'°C',1],['Soll',daten.soll,'°C',1],['Feuchte',daten.feuchte,'%',1],['CO₂',daten.co2,'ppm',0],['Auslegung',daten.auslegung,'W',0],['Modellbedarf',daten.modellbedarf,'W',0],['Netto-Wärmebilanz',daten.nettoMoment,'W',0,'Vorzeichen: Verlust positiv, Zufluss negativ']
 ]:[['Außen',daten.aussen,'°C',1,daten.aussenStatus.hinweis],[`Ø Raumtemp. (${daten.temperaturAnzahl}/${daten.raumanzahl})`,daten.durchschnittTemperatur,'°C',1,`${daten.temperaturAnzahl}/${daten.raumanzahl} Räume mit Messwert`],['Räume',daten.raumanzahl,'',0],['Auslegung gesamt',daten.auslegung,'W',0],['Modellbedarf gesamt',daten.modellbedarf,'W',0],['Netto-Wärmebilanz',daten.nettoMoment,'W',0,'Summe der vorzeichenbehafteten Raumwärmeströme; innere Übertragung hebt sich auf'],['Hausverbrauch',daten.hausleistung,'W',0]];
 $('scene-info-title').textContent=raum?.name||model?.name||'Zuhause';const host=$('scene-info-values');host.replaceChildren();
 const messrollen={'Raum Ist':'temperature','Soll':'target','Feuchte':'humidity','CO₂':'co2','Außen':'outside','Hausverbrauch':'housePower'};
 const ansichten=projektion.fuerRaum(raum?.id??null);
 for(const [label,value,unit,stellen=0,hinweis] of werte){const rolle=messrollen[label]??(label.startsWith('Ø Raumtemp.')?'temperature':null);if(rolle&&!ansichten.has(rolle))continue;const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;const cached=label==='Raum Ist'&&!Number.isFinite(value)&&real&&meta.mode==='live'&&raum?.sensor&&lastRoomTemps[raum.id]?.entity===raum.sensor&&Date.now()-lastRoomTemps[raum.id].at<900000?lastRoomTemps[raum.id]:null;dd.textContent=Number.isFinite(value)?fmt(value,stellen)+(unit?' '+unit:''):cached?fmt(cached.value,1)+' °C · zuletzt '+new Date(cached.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):label==='Außen'?daten.aussenStatus.kurz:'—';if(hinweis){dt.title=hinweis;dd.title=hinweis;dd.setAttribute('aria-label',dd.textContent+' · '+hinweis);}if(cached){dd.classList.add('stale-reading');dd.title='Kein aktueller Messwert; letzter verfügbarer Wert, nicht für die Wärmeberechnung verwendet.';}host.append(dt,dd);}
 $('design-kpi-label').textContent=raum?'Raum · Auslegung':'Haus · Auslegung';$('live-kpi-label').textContent=raum?'Raum · Modellbedarf':'Haus · Modellbedarf';$('outside-kpi-label').textContent=raum?'Raumtemperatur':'Außen';
 $('design-kpi').textContent=Number.isFinite(daten.auslegung)?fmt(daten.auslegung)+' W':'—';$('live-kpi').textContent=Number.isFinite(daten.modellbedarf)?fmt(daten.modellbedarf)+' W':'—';const temperatur=raum?daten.temperatur:daten.aussen;$('outside-kpi').textContent=Number.isFinite(temperatur)?fmt(temperatur,1)+' °C':raum?'—':daten.aussenStatus.kurz;$('outside-kpi').title=raum?'':daten.aussenStatus.hinweis;
}
$('timeline-toggle').onclick=()=>{if(timelineOpen){timelineOpen=false;zeitleisteHinterDetails=false;timeline.pause();}else zeitleisteAnzeigen();render();};$('nav-toggle').onclick=()=>{navOpen=!navOpen;render();};$('details-toggle').onclick=()=>{if(previewRoom&&!detailsOpen){selectRoom(previewRoom);return;}if(detailsOpen)detailsSchliessen();else detailsAnzeigen();render();};$('details-close').onclick=()=>{detailsSchliessen();render();};$('mini-open-details').onclick=()=>{if(previewRoom){selectRoom(previewRoom);return;}detailsAnzeigen();render();};$('info-toggle').onclick=()=>{if(detailsOpen){detailsSchliessen();miniOpen=true;}else miniOpen=!miniOpen;render();};$('review-toggle').onclick=()=>{detailsAnzeigen();render();$('import-review').open=true;};
schmaleAnzeige.addEventListener?.('change',()=>{if(schmaleAnzeige.matches&&detailsOpen&&timelineOpen){zeitleisteHinterDetails=true;timelineOpen=false;timeline.pause();}else if(!schmaleAnzeige.matches&&zeitleisteHinterDetails){timelineOpen=true;zeitleisteHinterDetails=false;}render();});
function pageUI(){
 const scenePage=view==='overview'||view==='room',p=pageLabels[view]??pageLabels.overview;renderPanels(scenePage);
 $('main-grid').dataset.page=view==='overview'?'home':view==='room'?'room':'section';$('stage-card').hidden=!scenePage;$('back-home').hidden=view==='overview';$('breadcrumb-separator').hidden=view==='overview';$('breadcrumb-label').textContent=view==='room'?(model?.rooms.find(r=>r.id===selectedRoom)?.name||'Raum'):view==='overview'?'Zuhause':p[0];$('page-title').textContent=view==='room'?(model?.rooms.find(r=>r.id===selectedRoom)?.name||p[0]):p[0];$('page-subtitle').textContent=p[1];$('back-room').hidden=view!=='room';
 for(const b of document.querySelectorAll('[data-view]')){const active=b.dataset.view===view||(view==='room'&&b.dataset.view==='overview');b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
}
function navigate(next){if(!Object.hasOwn(pageLabels,next)||next==='room')return;pausierePraesentation();historischesEreignis=null;const vorherigerRaum=selectedRoom;ansichtAktion({typ:'navigation',seite:next});navOpen=false;detailsSchliessen();selectedImportIssue=null;selectedRadiator=null;if(next==='overview'){miniOpen=true;ansichtTaste();}render();if(next==='overview'&&!vorherigerRaum)scene.reset();}
function preview(id){if(!['overview','room'].includes(view))return;pausierePraesentation();ansichtAktion({typ:'vorschau',id:model?.rooms.some(r=>r.id===id&&!Core.isSpecial(r))?id:null});detailsOpen=false;miniOpen=true;$('scene-label').textContent=previewRoom?(model.rooms.find(r=>r.id===previewRoom)?.name+' · Doppelklick öffnen'):'Ganzes Haus';for(const button of $('room-strip').querySelectorAll('button'))button.classList.toggle('preview',!!previewRoom&&button.dataset.room===previewRoom);renderPanels(true);if(calcCache.design){const nurGeometrie=model.geometryOnly===true&&model.version<10;renderMiniInfo(nurGeometrie?geometryResult(calcCache.design):calcCache.design,nurGeometrie?geometryResult(calcCache.result):calcCache.result);}scene.previewRoom(previewRoom);}

function waermestromAnzeigen({room,detail}){
 const ergebnis=snapshot?calcCache.result:calcCache.design,quelle=meta.source==='demo'?'Demo-Modell':meta.mode==='replay'?'Archiv-Messwerte als Modell-Eingabe':snapshot?'Live-Messwerte als Modell-Eingabe':'Norm-Auslegung';
 const text=Core.waermestromDetailText(ergebnis,room,detail,quelle,snapshot?calcCache.schaetzungen:null);if(!text)return;pausierePraesentation();const dialog=$('heat-detail-dialog');$('heat-detail-text').textContent=text;if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.open=true;}
}
$('heat-detail-close').onclick=()=>{const dialog=$('heat-detail-dialog');if(typeof dialog.close==='function')dialog.close();else dialog.open=false;};
let scene=createStudioScene({onHeatArrowSelect:waermestromAnzeigen,core:Core,host:$('scene-host'),fallback:$('scene-fallback'),roomActivation:'double',componentActivation:ha?'all':'radiator',onRoomSelect:id=>selectRoom(id,false),onRoomPreview:preview,onImportIssueSelect:id=>guard(()=>showImportTarget(id))(),onComponentSelect:(id,hit)=>guard(()=>{const component=model?.components.find(item=>item.id===id);if(!component)return;if(component.type==='radiator'&&hit?.part==='thermostat'||!ha||!real){if(component.type==='radiator')return selectRadiator(id,hit?.part);}else selectRoomObject(component.room,id);})(),onRendererMode:modus=>{$('scene-renderer-status').hidden=modus!=='fallback';}});
let timeline=createTimeline({host:$('timeline-host'),onChange:(s,m)=>{const next=m.gap?null:s,changed=next!==snapshot||m.mode!==meta.mode||m.source!==meta.source||m.gap!==meta.gap||m.requestedAt!==meta.requestedAt;if(historischesEreignis&&(m.mode!=='replay'||m.requestedAt!==historischesEreignis.at))historischesEreignis=null;snapshot=next;ansichtAktion({typ:'zeit',meta:m});if(changed)queueMicrotask(render);},onEvent:ereignis=>ereignisAnzeigen(ereignis)});
function ereignisAnzeigen(ereignis){
 if(!model||meta.mode!=='replay'||meta.requestedAt!==ereignis.at)return;
 pausierePraesentation();timelineOpen=true;selectedRadiator=null;
 const raum=model.rooms.find(r=>r.id===ereignis.room&&!Core.isSpecial(r));
 if(!raum){navigate('overview');return;}
 const kontakt=ereignis.kontakt,bauteilId=kontakt?.componentId??(ereignis.ziel?.kind==='component'?ereignis.ziel.id:null),bauteil=model.components.find(c=>c.id===bauteilId&&c.room===raum.id),blatt=bauteil?.panes?.some(feld=>feld.leaf?.id===kontakt?.leafId)?kontakt.leafId:null;
 const marker=(snapshot?.markers??[]).find(m=>ereignis.ziel?.kind==='marker'&&m.id===ereignis.ziel.id&&m.room===raum.id);
 selectRoom(raum.id,false,false,{at:ereignis.at,component:bauteil?.id??null,leaf:blatt,marker:marker?.id??null});
 if(marker){ansichtAktion({typ:'messansicht',overlay:'objects'});render();}if(bauteil)scene.focusComponent(raum.id,bauteil.id);else scene.focusRoom(raum.id);
 status('Archivereignis: '+String(ereignis.label??'Ereignis').slice(0,240)+' · Nur Ansicht.');
}

function setModel(m,{isReal=false,ansichtsProfil=null}={}){
 if(praesentationTimer!==null)clearTimeout(praesentationTimer);praesentationTimer=null;praesentationBereit=false;
 if(metadataPending){clearTimeout(metadataPending.timer);metadataPending=null;$('rename-save').disabled=false;}validateModel(m,Core,LiveData);$('import-report').hidden=!(Array.isArray(m.geometryImportNotes)||Array.isArray(m.geometryImportIssues));showImportIssues=importMarkierungenGewuenscht;selectedImportIssue=null;reviewFeedback();selectedRadiator=null;messansichtWartet=true;ansichtAktion({typ:'messansicht',overlay:studioAnzeige.overlay});if(isReal)$('ha-config').disabled=true;roomBindingUI.clear();model=m;ansichtAktion({typ:'modell'});ansichtTaste();umgebungsEinstellungLaden(m,ansichtsProfil);if(!ha){himmelsOrt=null;$('himmels-breite').value='';$('himmels-laenge').value='';}grafikVerlaufZuruecksetzen();draftId=null;real=isReal;detailsOpen=false;zeitleisteHinterDetails=false;snapshot=null;live=null;history=null;lastRoomTemps={};bindings={};profileState=ha?'loading':'ready';profileSupported=false;profileSaved=false;profilePending=false;liveEvents=[];liveSamples=[];calcCache={model:null,snapshot:null,design:null,result:null};startPerspektiveAnwenden();timeline.setHistory(null);scene.reset();localMarkers=null;localLayoutReady=false;localLayoutKey=null;if(!ha)restoreLocalLayout(m,++localGeneration);render(true);
}
async function restoreLocalLayout(m,generation){
 $('ha-config').disabled=true;
 try{
  const key='thermobuilder-device-layout-v1:'+await projectKey(m)+':'+encodeURIComponent(m.name??'');
  if(model!==m||generation!==localGeneration)return;
  localLayoutKey=key;const raw=localStorage.getItem(key);
  if(raw){const restored=mergeMarkerLayout([],await decodeMarkerLayout(m,JSON.parse(raw),Core));if(model!==m||generation!==localGeneration)return;bindings={markers:restored};localMarkers=restored;profileSaved=true;render();}
 }catch(error){if(model===m&&generation===localGeneration)status('Lokaler Geräteplan nicht geladen: '+error.message,'bad');}
 finally{if(model===m&&generation===localGeneration){localLayoutReady=true;$('ha-config').disabled=false;}}
}
function grafikVerlaufZuruecksetzen(){grafikVerlauf=null;grafikAnfrage=null;grafikStatus="idle";energieStatistik=null;energieAnfrage=null;energieStatus="idle";}
function energieStatistikLaden(){if(!ha||!real||!model||profileState!=="ready"||meta.mode!=="live"||energieAnfrage)return;energieAnfrage="energie-"+(++energieFolge);energieStatus="loading";post("studio-energy-statistics",{requestId:energieAnfrage});queueMicrotask(render);}
function grafikVerlaufLaden(wiederholen=false){if(!ha||!real||!model||profileState!=="ready"||meta.mode!=="live"||grafikAnfrage||(!wiederholen&&grafikStatus!=="idle")||history?.frames?.length)return;grafikStatus="loading";grafikAnfrage="grafik-"+(++grafikFolge);post("studio-chart-history",{requestId:grafikAnfrage});queueMicrotask(render);}
function setHistory(h,{liveBleibt=false}={}){history=historyForModel(normalizeHistory(h),model);timeline.setHistory(history,{liveBleibt});if(live&&!liveBleibt)timeline.setLive(live,{source:real?'live':'demo'});$('export-history').disabled=!history.frames.length;}
// Zeitleiste und Hausgrafik teilen exakt denselben read-only Recorder-Cache.
function zeitleistenVerlaufAutomatisch(){
 if(!ha||!real||!model||!timelineOpen||profileState!=="ready"||meta.mode!=="live"||history)return;
 if(grafikVerlauf&&grafikStatus==='ready'){setHistory(grafikVerlauf,{liveBleibt:true});return;} // Die Zeitleiste zeigt Messpunkte selbst; keine Speicher-/Fehlermeldung im globalen Status überschreiben.
 grafikVerlaufLaden();
}
function clearPreviewHash(){if(!ha&&location.hash==='#editor-preview')try{window.history.replaceState(null,'',location.pathname+location.search);}catch{}}
function demo(){clearPreviewHash();
 const d=createDemo(Core);d.model.northAzimuthDegrees=0;setModel(d.model);himmelsOrt={latitude:51.4779,longitude:0,timeZone:'Europe/London'};live=d.snapshot;setHistory(d.history);timeline.goLive();status('Neutrales Beispielhaus. Sämtliche Sensor- und Energiewerte sind simuliert.','good');
}
async function selectRadiator(id,part){
 const originModel=model,c=model?.components.find(c=>c.id===id&&c.type==='radiator');if(!c)return;
 try{radiatorModule??=await import('./radiator-inspector.mjs');}catch{throw Error('Heizkörper-Inspektor nicht verfügbar. Studio-Server neu starten.');}
 if(model!==originModel||!model.components.some(x=>x.id===id))return;
 if(selectedRoom!==c.room)selectRoom(c.room);selectedRadiator=id;detailsOpen=true;render();if(part==='thermostat')$('radiator-inspector').querySelector('[data-ri-binding="climate"]')?.focus();
}
$('radiator-picker').onchange=guard(async e=>{if(e.target.value)await selectRadiator(e.target.value);else{selectedRadiator=null;render();}});
function renderRadiator(detailSichtbar=true){
 const picker=$('radiator-picker'),radiators=(model?.components??[]).filter(c=>c.type==='radiator'&&(view!=='room'||c.room===selectedRoom));picker.hidden=!radiators.length||!['overview','room'].includes(view);const key=JSON.stringify(radiators.map(c=>[c.id,c.name,model.rooms.find(r=>r.id===c.room)?.name]));if(picker.dataset.key!==key){picker.dataset.key=key;picker.replaceChildren();const initial=document.createElement('option');initial.value='';initial.textContent='Heizkörper auswählen';picker.append(initial);for(const [i,c] of radiators.entries()){const o=document.createElement('option');o.value=c.id;o.textContent=(model.rooms.find(r=>r.id===c.room)?.name??'Raum')+' · '+(c.name||'Heizkörper '+(i+1));picker.append(o);}}picker.value=selectedRadiator??'';
 const host=$('radiator-inspector'),c=model?.components.find(x=>x.id===selectedRadiator&&x.type==='radiator');
 host.hidden=!detailSichtbar||!c||!radiatorModule||view!=='room';if(host.hidden)return;
 const room=model.rooms.find(r=>r.id===c.room),daten=heizkoerperDaten.heizkoerperAufnahme(c,snapshot,bindings.radiators?.[c.id],Core);
 radiatorModule.renderRadiatorInspector(host,{...daten,room,Core,liveOnly:true,editable:false,haSave:ha,geometryOnly:model.geometryOnly===true,entityCatalog:catalog,areaId:matchingArea(room,roomAreas),manualBindings:!ha,adaptive:true,expected:(bindings.expectedSensors??[]),canPersistBindings:ha&&profileSupported&&!profilePending&&!roomBindingPending,onClose:()=>{selectedRadiator=null;render();},onOpenEditor:guard(()=>editComponentTarget(c.id)),onSave:patch=>{
  const next=heizkoerperDaten.applyStudioRadiatorNominal(model,c.id,patch);next.version=Math.max(next.version,Core.requiredProjectVersion(next));validateModel(next,Core,LiveData);
  if(ha){if(!real)throw Error('Zuerst diesen Grundriss im HA-Planeditor speichern.');if(nominalPending||nominalBlocked||profilePending||roomBindingPending||metadataPending)throw Error('Speicherung läuft oder Studio muss neu geladen werden.');return new Promise((resolve,reject)=>{const requestId=globalThis.crypto?.randomUUID?.()??('nominal-'+Date.now()+'-'+Math.random().toString(36).slice(2)),timer=setTimeout(()=>{if(nominalPending?.requestId===requestId){nominalPending=null;nominalBlocked=true;reject(Error('Speicherbestätigung fehlt. Studio neu laden; nicht erneut speichern.'));status('HA-Speicherbestätigung fehlt. Studio neu laden.','bad');}},30000);nominalPending={requestId,componentId:c.id,originModel:model,resolve,reject,timer};post('studio-save-radiator',{requestId,componentId:c.id,patch});renderRoomBindings();status('Heizkörper-Nenndaten werden im HA-Modell gespeichert.');});}
  model=next;render();status('Heizkörper-Nenndaten in Arbeitskopie übernommen. Plan sichern, um die Daten dauerhaft zu behalten.','good');
 },onBind:(row,{save=false}={})=>{
  if(ha&&(nominalPending||roomBindingPending))throw Error('Bitte die laufende HA-Speicherung abwarten.');
  const next=structuredClone(bindings);next.radiators??={};const mapped=heizkoerperDaten.validateRadiatorBinding(row);if(Object.keys(mapped).length)next.radiators[c.id]=mapped;else delete next.radiators[c.id];
  heizkoerperDaten.validateRadiatorBindings(next.radiators,model);
  if(!ha){bindings=next;render();status('Heizkörper-Sensorzuordnung nur in dieser Sitzung. Kein Home Assistant verbunden, keine Messwerte.','good');return;}
  if(save){if(!profileSupported||profilePending)throw Error('HA-Profil derzeit nicht speicherbar.');profilePending=true;post('studio-save-profile',{bindings:next});status('Heizkörperzuordnung wird in privatem HA-Profil gespeichert.');}
  else{activateBindings(next);post('studio-bindings',{bindings});render();status('Heizkörperzuordnung für diese HA-Sitzung übernommen. Keine Gerätesteuerung.','good');}
 }});
}
function selectRoom(id,focus=true,keepObject=false,ereignis=null){pausierePraesentation();historischesEreignis=ereignis;if(!keepObject&&id&&roomBindingUI.has(id)){const state=roomBindingUI.get(id);Object.assign(state,{directObject:false,object:id,field:'',entity:'',explicit:false});delete state.bulkConfirm;}if(model?.components.find(c=>c.id===selectedRadiator)?.room!==id)selectedRadiator=null;if(!id){navigate('overview');return;}const r=model?.rooms.find(r=>r.id===id&&!Core.isSpecial(r));if(!r)return;if(selectedImportIssue&&resolveImportIssue(model,(model.geometryImportIssues??[]).find(x=>x.id===selectedImportIssue),Core)?.room!==id)selectedImportIssue=null;const gleicherRaum=selectedRoom===id;ansichtAktion({typ:'raum',id});if(ereignis&&schmaleAnzeige.matches)detailsOpen=false;else detailsAnzeigen();miniOpen=true;ansichtTaste();render();if(focus&&gleicherRaum)scene.focusRoom(id);}
function geometryResult(result){return {...result,total:null,netTotal:null,rooms:result.rooms.map(row=>({...row,load:null,details:row.details.map(d=>({...d,q:null}))}))};}

// Contextual controls, one selected object/role at a time; no automatic assignment.
function roomObjectEntries(rid,profile=bindings){return raumObjektUebersicht(model,profile,rid,typ=>Core.types[typ]?.label||typ);}
function selectRoomObject(rid,id){if(!model?.rooms.some(r=>r.id===rid)||!roomObjectEntries(rid).objects.some(([objectId])=>objectId===id))return;selectedRadiator=null;const room=model.rooms.find(r=>r.id===rid),state=roomBindingUI.get(rid)??{area:matchingArea(room,roomAreas),entity:''};if(state.object!==id){delete state.nameDraft;delete state.bulkConfirm;Object.assign(state,{object:id,field:'',entity:'',explicit:false});}Object.assign(state,{directObject:true,sourceOpen:false,advanced:true});roomBindingUI.set(rid,state);selectRoom(rid,selectedRoom!==rid,true);const host=$('room-bindings');host.dataset.key='';renderRoomBindings();host.scrollIntoView({block:'start',inline:'nearest'});host.querySelector('#room-object-heading')?.focus({preventScroll:true});}
function renderRoomBindings(){
 const host=$('room-bindings'),rid=selectedRoom,r=model?.rooms.find(x=>x.id===rid);
 if(['overview','room'].includes(view)&&!detailsOpen){host.hidden=true;return;}
 if(!ha||!real||!r||view!=='room'||selectedRadiator){host.hidden=true;if(host.childElementCount){host.replaceChildren();host.dataset.key='';}return;}host.hidden=false;if(profileState!=='ready'){const key='profile:'+profileState;if(host.dataset.key!==key){host.dataset.key=key;host.replaceChildren();const info=document.createElement('p');info.className='td-caption';info.textContent=profileState==='error'?'HA-Zuordnungsprofil nicht verfügbar. Keine fehlenden Sensoren festgestellt.':'HA-Zuordnungen werden geladen …';host.append(info);}return;}
 const {all,objects,rollenNachObjekt,countsNachObjekt,summary}=roomObjectEntries(rid);
 const state=roomBindingUI.get(rid)??{area:matchingArea(r,roomAreas),object:rid,field:'',entity:''};
 const savedSource=bindings.roomSources?.[rid],sourceKey=JSON.stringify(savedSource??null);if(state.sourceKey!==sourceKey&&!state.sourceDirty){state.area=savedSource?.areaId??matchingArea(r,roomAreas);state.labelIds=[...(savedSource?.labelIds??[])];state.areaChosen=!!savedSource;state.sourceKey=sourceKey;}if(!state.area&&!state.areaChosen)state.area=matchingArea(r,roomAreas); state.labelIds??=[];
 if(selectedRadiator&&objects.some(([id])=>id===selectedRadiator)&&state.follow!==selectedRadiator){state.object=selectedRadiator;state.follow=selectedRadiator;state.field='';state.entity='';}
 else if(!selectedRadiator)state.follow=null;
 if(!objects.some(([id])=>id===state.object))state.object=rid;
 const slots=rollenNachObjekt.get(state.object)??[],slot=slots.find(s=>s.field===state.field)??slots[0];state.field=slot?.field??'';roomBindingUI.set(rid,state);
 const freieRollen=freieMessrollenImRaum(model,bindings,rid);if(state.freieEntwurf?.speichernSoll&&!profilePending){const soll=state.freieEntwurf.speichernSoll,ist=(bindings.customMeasurements??[]).find(rolle=>rolle.id===soll.id);if(JSON.stringify(ist)===JSON.stringify(soll))delete state.freieEntwurf;else delete state.freieEntwurf.speichernSoll;}
 const key=JSON.stringify([rid,state.freieEntwurf?.anker,state.freieEntwurf?.rolle.id,bindings.customMeasurements,state.area,state.labelIds,state.sourceDirty,state.object,state.field,state.entity,state.explicit,state.bulkConfirm,state.deviceSelection,state.deviceDraft,state.deviceChosen,state.advanced,state.directObject,bindings.measurementSources,bindings.contactPolarities,state.polarityDraft,state.measurementPreview,state.measurementDraft,objects,all,catalog,roomAreas,roomLabels,registryDevices,labelRegistryAvailable,registryAvailable,profileSupported,profilePending,roomBindingPending,!!nominalPending,nominalBlocked]);if(host.dataset.key===key)return;host.dataset.key=key;host.replaceChildren();
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
 const h=el('h3',state.directObject?'Zuordnung: '+(state.object===rid?'Raumklima':objects.find(([id])=>id===state.object)?.[1]??r.name):'Zuordnungen dieses Raums');h.id='room-object-heading';h.tabIndex=-1;host.dataset.selectedObject=state.object;host.append(h);
 const summaryLine=el('p',summary.assigned+' zugeordnet · '+summary.missing+' offen · '+summary.notIntended+' nicht vorgesehen · '+freieRollen.filter(rolle=>rolle.entity).length+' freie Messrollen','td-caption');host.append(summaryLine);
 const overview=el('div',null,'room-assignment-overview');overview.setAttribute('aria-label','Objekte und HA-Zuordnungen');for(const [id,name] of objects){const row=el('button',null,'room-assignment-row');row.type='button';row.dataset.objectId=id;row.dataset.object=id;row.setAttribute('aria-pressed',String(state.object===id));const objectSlots=rollenNachObjekt.get(id),counts=countsNachObjekt.get(id);row.append(el('strong',id===rid?'Raumklima':name));const linked=objectSlots.filter(slot=>slot.current);for(const slot of linked)row.append(el('small',slot.label+': '+(catalog.find(entry=>entry.id===slot.current)?.name??slot.current),'td-caption'));const frei=freieRollen.filter(rolle=>rolle.object===id);for(const rolle of frei)row.append(el('small',rolle.label+': '+(catalog.find(entry=>entry.id===rolle.entity)?.name??rolle.entity??'Nicht vorgesehen'),'td-caption'));if(counts.missing||counts.notIntended||!linked.length&&!frei.length)row.append(el('small',counts.missing?counts.missing+' offen'+(counts.notIntended?' · '+counts.notIntended+' nicht vorgesehen':''):counts.notIntended?'Nicht vorgesehen':'Keine Sensorfunktion','td-caption'));row.onclick=()=>selectRoomObject(rid,id);overview.append(row);}host.append(overview);
 const bulk=el('div',null,'room-binding-actions'),skip=el('button','Offene Funktionen: nicht vorgesehen','button'),restore=el('button','Alle optionalen Sensoren vorsehen','button');skip.id='room-expectation-skip';restore.id='room-expectation-restore';skip.type=restore.type='button';const bulkBlocked=profilePending||!!roomBindingPending||!!nominalPending||!!metadataPending||nominalBlocked||!profileSupported;skip.disabled=bulkBlocked||!summary.missing;restore.disabled=bulkBlocked||!summary.notIntended;const setExpectation=value=>{try{const next=normalizeRoomExpectations(model,bindings,rid,value);profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Sensorerwartung wird gespeichert.');}catch(error){status(error.message,'bad');}};const requestExpectation=value=>{state.bulkConfirm=value;host.dataset.key='';renderRoomBindings();};skip.onclick=()=>requestExpectation(true);restore.onclick=()=>requestExpectation(false);bulk.append(skip,restore);host.append(bulk);if(typeof state.bulkConfirm==='boolean'){const confirmation=el('div',null,'room-assignment-confirm');confirmation.append(el('p',state.bulkConfirm?'Alle '+summary.missing+' offenen Funktionen in diesem Raum als nicht vorgesehen markieren? Bestehende Zuordnungen bleiben erhalten.':'Alle nicht vorgesehenen Funktionen in diesem Raum wieder vorsehen?','td-caption'));const yes=el('button','Bestätigen','button primary'),no=el('button','Abbrechen','button');yes.id='room-expectation-confirm';yes.type=no.type='button';yes.disabled=bulkBlocked;yes.onclick=()=>{const value=state.bulkConfirm;delete state.bulkConfirm;setExpectation(value);};no.onclick=()=>{delete state.bulkConfirm;host.dataset.key='';renderRoomBindings();};confirmation.append(yes,no);host.append(confirmation);}
 const select=(label,items,value,change,parent=host)=>{const l=el('label',label,'room-binding-field'),sel=el('select');for(const [v,t] of items){const o=el('option',t);o.value=v;sel.append(o);}sel.value=value;sel.onchange=()=>{change(sel.value);host.dataset.key='';renderRoomBindings();};l.append(sel);parent.append(l);return sel;};
 const cfgPending=profilePending||!!roomBindingPending||!!nominalPending||!!metadataPending||nominalBlocked;
 const roheRolle=rolle=>Object.fromEntries(['id','scope','object','label','entity','attribute','unit'].map(key=>[key,rolle[key]]));
 const freieNeu=(anker,quelle=null,vorhanden=null,owner=rid)=>{
   const vor=vorhanden?roheRolle(vorhanden):null,vorschlag=quelle?freieMessrollenVorschlag(quelle):null,istBauteil=model.components.some(bauteil=>bauteil.id===owner&&bauteil.room===rid);
   state.freieEntwurf={anker,vor,rolle:vor?structuredClone(vor):{id:'messrolle-'+crypto.randomUUID(),scope:istBauteil?'component':'room',object:istBauteil?owner:rid,label:vorschlag?.label??'',entity:quelle?.id??'',attribute:vorschlag?.attribute??'',unit:vorschlag?.unit??''}};
   host.dataset.key='';renderRoomBindings();
 };
 const freieEntfernen=rolle=>{
   try{if(cfgPending||!profileSupported)return;const next=freieMessrolleAendern(model,bindings,rid,null,roheRolle(rolle));profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Freie Messrolle wird entfernt.');}catch(error){status(error.message,'bad');}
 };
 const freieAktionen=(rolle,anker)=>{
   const zeile=el('div',null,'room-source-assignment');zeile.append(el('small',rolle.objectName+' / '+rolle.label+' · Freie Messrolle','td-caption'));
   const bearbeiten=el('button','Bearbeiten','button'),entfernen=el('button','Entfernen','button'),aktionen=el('div',null,'room-binding-actions');bearbeiten.type=entfernen.type='button';bearbeiten.dataset.freeEdit=rolle.id;entfernen.dataset.freeRemove=rolle.id;bearbeiten.disabled=entfernen.disabled=cfgPending||!profileSupported;bearbeiten.onclick=()=>freieNeu(anker,null,rolle);entfernen.onclick=()=>freieEntfernen(rolle);aktionen.append(bearbeiten,entfernen);zeile.append(aktionen);return zeile;
 };
 const freieFormular=(anker,parent)=>{
   const entwurf=state.freieEntwurf;if(!entwurf||entwurf.anker!==anker)return;
   const rolle=entwurf.rolle,box=el('div',null,'binding-room');box.dataset.freeRoleDraft=rolle.id;box.append(el('strong','Freie numerische Messrolle'),el('small','Nur Anzeige; keine neue Wärme-/Energie- oder Sensorerwartung.','td-caption'));
   const optionen=[[rid,'Raumklima'],...model.components.filter(bauteil=>bauteil.room===rid).map(bauteil=>[bauteil.id,bauteil.name||Core.types[bauteil.type]?.label||bauteil.type])];
   select('Zielobjekt',optionen,rolle.object,wert=>{rolle.object=wert;rolle.scope=wert===rid?'room':'component';},box);
   const quellen=[['','Bitte wählen'],...catalog.filter(freieMessrollenVorschlag).map(eintrag=>[eintrag.id,eintrag.name+' · '+eintrag.id])];if(rolle.entity&&!quellen.some(([id])=>id===rolle.entity))quellen.push([rolle.entity,rolle.entity+' (bestehend)']);
   select('HA-Entität',quellen,rolle.entity,wert=>{const vorschlag=freieMessrollenVorschlag(catalog.find(eintrag=>eintrag.id===wert));rolle.entity=wert;rolle.attribute='';rolle.unit=vorschlag?.unit??'';if(!rolle.label)rolle.label=vorschlag?.label??'';},box);
   for(const [feld,titel,maximum] of [['label','Messrollenname',80],['attribute','Numerisches Attribut (optional)',64],['unit','Einheit (bei Attribut explizit)',24]]){const label=el('label',titel,'room-binding-field'),input=el('input');input.type='text';input.maxLength=maximum;input.dataset.freeRoleField=feld;input.value=rolle[feld];input.oninput=()=>rolle[feld]=input.value;label.append(input);box.append(label);}
   const save=el('button','Freie Messrolle speichern','button primary'),cancel=el('button','Abbrechen','button');save.type=cancel.type='button';save.dataset.freeRoleSave=rolle.id;cancel.dataset.freeRoleCancel=rolle.id;save.disabled=cfgPending||!profileSupported||!rolle.entity;
   save.onclick=()=>{try{if(cfgPending||!profileSupported||!rolle.entity)return;const next=freieMessrolleAendern(model,bindings,rid,rolle,entwurf.vor),soll=next.customMeasurements.find(eintrag=>eintrag.id===rolle.id);entwurf.speichernSoll=soll;profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Freie Messrolle wird im privaten HA-Profil gespeichert.');}catch(error){status(error.message,'bad');}};
   cancel.onclick=()=>{delete state.freieEntwurf;host.dataset.key='';renderRoomBindings();};box.append(save,cancel);parent.append(box);
 };
 const kannSpeichern=ziel=>['profile','radiator','marker'].includes(ziel.scope)?profileSupported:Number.isSafeInteger(studioModelRevision);
 const speichereZuordnung=(ziel,wert)=>{try{if(cfgPending||!kannSpeichern(ziel))return;const aktuell=roomSlots(model,bindings,rid).find(eintrag=>slotKey(eintrag)===slotKey(ziel));if(!aktuell||aktuell.current!==ziel.current)throw Error('Zuordnung wurde inzwischen geändert. Bitte erneut auswählen.');if(wert&&contactAssignmentConflict(model,bindings,aktuell,wert).length)throw Error('Kontakt ist bereits einem anderen Objekt zugeordnet.');const patch={scope:aktuell.scope,object:aktuell.object,field:aktuell.field,entity:wert};state.entity='';state.explicit=false;if(aktuell.scope==='room'&&!wert&&state.deviceDraft?.[aktuell.field]===aktuell.current)delete state.deviceDraft[aktuell.field];if(['profile','radiator','marker'].includes(aktuell.scope)){const next=applyProfileRoomBinding(model,bindings,patch);profilePending=true;post('studio-save-profile',{bindings:next});}else{const requestId=crypto.randomUUID();roomBindingPending={requestId};post('studio-room-binding',{patch,revision:studioModelRevision,requestId});}host.dataset.key='';renderRoomBindings();status(wert?'Zuordnung wird gespeichert.':'Zuordnung wird entfernt.');}catch(error){status(error.message,'bad');}};

 const sourceBox=el('details',null,'room-source-browser');sourceBox.id='room-source-browser';sourceBox.open=state.sourceOpen===true;sourceBox.ontoggle=()=>{if(sourceBox.isConnected)state.sourceOpen=sourceBox.open;};sourceBox.append(el('summary','HA-Geräte dieses Raums'));host.append(sourceBox);
 const areaChoices=[['','Kein Bereich / manuell'],...roomAreas.map(a=>[a.id,a.name])];if(state.area&&!roomAreas.some(a=>a.id===state.area))areaChoices.push([state.area,state.area+' (nicht verfügbar)']);
 const areaPicker=select('HA-Bereich',areaChoices,state.area,v=>{state.area=v;state.areaChosen=true;state.sourceDirty=true;state.sourceOpen=true;},sourceBox);areaPicker.id='room-source-area';
 const labelsBox=el('details',null,'room-source-labels');labelsBox.open=state.labelsOpen===true;labelsBox.ontoggle=()=>{if(labelsBox.isConnected)state.labelsOpen=labelsBox.open;};labelsBox.append(el('summary','HA-Labels ('+state.labelIds.length+' ausgewählt)'));sourceBox.append(labelsBox);
 const labelChoices=[...roomLabels,...state.labelIds.filter(id=>!roomLabels.some(label=>label.id===id)).map(id=>({id,name:id+' (nicht verfügbar)'}))];
 if(!labelRegistryAvailable)labelsBox.append(el('small','HA-Labelregister nicht verfügbar; gespeicherte Filter bleiben erhalten.','td-caption'));
 for(const label of labelChoices){const row=el('label',null,'room-source-label'),box=el('input');box.type='checkbox';box.value=label.id;box.checked=state.labelIds.includes(label.id);box.disabled=!labelRegistryAvailable;box.onchange=()=>{state.labelIds=box.checked?[...new Set([...state.labelIds,label.id])]:state.labelIds.filter(id=>id!==label.id);state.sourceDirty=true;host.dataset.key='';renderRoomBindings();};row.append(box,document.createTextNode(label.name));labelsBox.append(row);}
 const sourceActions=el('div',null,'room-binding-actions'),refresh=el('button','HA-Geräte aktualisieren','button'),saveSource=el('button','Raumfilter speichern','button');refresh.type=saveSource.type='button';refresh.id='room-source-refresh';refresh.onclick=()=>post('studio-refresh-catalog');saveSource.id='room-source-save';saveSource.disabled=cfgPending||!profileSupported||!state.sourceDirty;saveSource.onclick=()=>{try{const next=normalizeRoomSources(model,bindings,rid,{areaId:state.area,labelIds:state.labelIds});profilePending=true;state.sourceSavePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Raumfilter werden gespeichert.');}catch(error){status(error.message,'bad');}};sourceActions.append(saveSource,refresh);sourceBox.append(sourceActions);
 const groupsForRoom=roomDeviceOverview(model,bindings,rid,{areaId:state.area,labelIds:state.labelIds},catalog,registryDevices);
 sourceBox.append(el('p',groupsForRoom.length+' Geräte aus Bereich, Labels und bestehenden Zuordnungen.','td-caption'));
 for(const device of groupsForRoom){const item=el('details',null,'room-source-device');item.open=state.expandedSources?.includes(device.id)===true;item.ontoggle=()=>{if(!item.isConnected)return;const set=new Set(state.expandedSources??[]);if(item.open)set.add(device.id);else set.delete(device.id);state.expandedSources=[...set];};item.append(el('summary',device.name+' · '+device.entities.length+' Entitäten'));sourceBox.append(item);
  if(!device.entities.length)item.append(el('small','Keine unterstützte Entität in diesem Raum verfügbar.','td-caption'));
  for(const entry of device.entities){const row=el('div',null,'room-source-entity');row.dataset.entityId=entry.id;const assignment=entry.assignment==='assigned'?'Zugeordnet: '+[...entry.assigned.map(slot=>slot.objectName+' / '+slot.label),...entry.freieZuordnungen.map(rolle=>rolle.objectName+' / '+rolle.label+' (frei)')].join(', '):entry.assignment==='elsewhere'?'Bereits anderweitig verwendet':entry.assignment==='available'?'Nicht zugeordnet':'Keine freie kompatible Sensorfunktion';row.append(el('strong',entry.name||entry.id),el('small',entry.id,'td-caption'),el('small',(entry.availability==='offline'?'Nicht erreichbar':entry.availability==='available'?'Verfügbar':'Status unbekannt')+' · '+assignment,'td-caption'));item.append(row);
   for(const zuordnung of entry.assigned){const zuordnungsZeile=el('div',null,'room-source-assignment');zuordnungsZeile.append(el('small',zuordnung.objectName+' / '+zuordnung.label,'td-caption'));const bedienung=el('div',null,'room-binding-actions'),bearbeiten=el('button','Zuordnung bearbeiten','button'),entfernen=el('button','Entfernen','button');bearbeiten.type=entfernen.type='button';bearbeiten.dataset.sourceEdit=slotKey(zuordnung);entfernen.dataset.sourceRemove=slotKey(zuordnung);entfernen.setAttribute('aria-label','Zuordnung entfernen: '+zuordnung.objectName+' / '+zuordnung.label);entfernen.disabled=cfgPending||!kannSpeichern(zuordnung);bearbeiten.onclick=()=>{state.object=zuordnung.object;state.field=zuordnung.field;state.entity='';state.explicit=false;state.directObject=true;state.advanced=true;state.sourceOpen=false;host.dataset.key='';render();host.querySelector('#room-binding-advanced')?.scrollIntoView({block:'nearest'});};entfernen.onclick=()=>speichereZuordnung(zuordnung,'');bedienung.append(bearbeiten,entfernen);zuordnungsZeile.append(bedienung);row.append(zuordnungsZeile);}
   if(entry.candidates.length){const target=el('select');target.setAttribute('aria-label','Zielobjekt und Sensorfunktion');target.append(new Option('Objekt und Funktion wählen',''));for(const [index,slot] of entry.candidates.entries())target.append(new Option(slot.objectName+' / '+slot.label,String(index)));const choose=el('button','Zuordnung vorbereiten','button');choose.type='button';state.sourceTargets??=Object.create(null);const savedTarget=state.sourceTargets[entry.id],selectedIndex=entry.candidates.findIndex(slot=>slotKey(slot)===savedTarget);target.value=selectedIndex<0?'':String(selectedIndex);choose.disabled=cfgPending||target.value==='';target.onchange=()=>{const selected=entry.candidates[Number(target.value)];if(target.value!==''&&selected)state.sourceTargets[entry.id]=slotKey(selected);else delete state.sourceTargets[entry.id];choose.disabled=cfgPending||target.value==='';};choose.onclick=()=>{const selected=entry.candidates[Number(target.value)];if(!selected||target.value==='')return;delete state.sourceTargets[entry.id];state.object=selected.object;state.field=selected.field;state.entity=entry.id;state.explicit=true;state.advanced=true;state.directObject=true;state.sourceOpen=false;host.dataset.key='';render();host.querySelector('#room-binding-advanced')?.scrollIntoView({block:'nearest'});};row.append(target,choose);}
   for(const rolle of entry.freieZuordnungen)row.append(freieAktionen(rolle,entry.id));
   if(entry.freierVorschlag){const addFree=el('button','Freie Messrolle zuordnen','button');addFree.type='button';addFree.dataset.freeRoleAdd=entry.id;addFree.disabled=cfgPending||!profileSupported;addFree.onclick=()=>freieNeu(entry.id,entry,null,state.directObject?state.object:rid);row.append(addFree);}
   freieFormular(entry.id,row);
  }
 }

 if(!state.directObject)return;
 if(state.object===rid||model.components.some(bauteil=>bauteil.id===state.object&&bauteil.room===rid)){
   const box=el('div',null,'room-source-assignment');box.append(el('strong','Freie Messrollen dieses Objekts'));
   for(const rolle of freieRollen.filter(rolle=>rolle.object===state.object))box.append(freieAktionen(rolle,'object'));
   const addFree=el('button','Freie Messrolle hinzufügen','button');addFree.type='button';addFree.dataset.freeRoleAdd='object';addFree.disabled=cfgPending||!profileSupported;addFree.onclick=()=>freieNeu('object',null,null,state.object);box.append(addFree);freieFormular('object',box);host.append(box);
 }
 const objectPicker=select('Objekt',objects,state.object,v=>{state.object=v;state.field='';state.entity='';state.explicit=false;state.advanced=true;state.directObject=true;delete state.nameDraft;queueMicrotask(render);});objectPicker.id='room-binding-object';
 const component=model.components.find(c=>c.id===state.object),marker=(bindings.markers??[]).find(d=>d.id===state.object),object=component||marker;if(object){const name=el('label','Objektname (unabhängig von HA)','room-binding-field'),input=el('input');input.type='text';input.maxLength=120;input.value=state.nameDraft??object.name??object.label??'';input.oninput=()=>{state.nameDraft=input.value;};input.id='object-name-input';name.append(input);host.append(name);const rename=el('button','Objektname speichern','button');rename.id='object-name-save';rename.disabled=cfgPending||!!marker&&!profileSupported;rename.onclick=()=>{try{if(marker){const value=input.value.trim();if(!value||value.length>120||/[\x00-\x1f]/.test(value))throw Error('Bitte gültigen Objektnamen eingeben.');const next=structuredClone(bindings);next.markers.find(d=>d.id===marker.id).label=value;profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Objektname wird im HA-Profil gespeichert.');}else submitMetadata({op:'rename_component',value:{id:object.id,name:input.value.trim()}});}catch(e){status(e.message,'bad');}};host.append(rename);}
 if(!slot){if(marker?.kind==='consumer'){const options=[['','Nicht zugeordnet'],...(bindings.consumers??[]).filter(d=>d.room===rid).map(d=>[d.id,d.label])],pick=select('Einzelverbraucher',options,marker.consumer??'',()=>{});const save=el('button','Zuordnung speichern','button');save.disabled=cfgPending||!profileSupported;save.onclick=()=>{try{const next=structuredClone(bindings);next.markers.find(d=>d.id===marker.id).consumer=pick.value;profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();}catch(e){status(e.message,'bad');}};host.append(save);}else host.append(el('small','Für dieses Bauteil ist derzeit keine direkte Sensorfunktion definiert.','td-caption'));return;}
 const groups=deviceGroups(catalog,state.area),fieldLabels={sensor:'Raum-Isttemperatur',humiditySensor:'Raumluftfeuchte',thermostat:'Thermostat-Isttemperatur',targetSensor:'Thermostat-Sollwert'};
 const wizard=el('section',null,'device-wizard');wizard.id='device-binding-wizard';wizard.hidden=state.object!==rid;host.append(wizard);state.deviceSelection??={};state.deviceDraft??={};state.deviceChosen??={};
 for(const [kind,title,fields] of [['thermostat','Heizkörperthermostat',['thermostat','targetSensor']],['sensor','Externer Raumfühler',['sensor','humiditySensor']]]){
  const list=groups.filter(g=>g.kind===kind);if(!state.deviceChosen[kind]&&!state.deviceSelection[kind]){const assigned=list.filter(g=>fields.some(f=>r[f]&&g.entities.some(e=>e.id===r[f])));state.deviceSelection[kind]=assigned.length===1?assigned[0].id:'';if(assigned.length===1)Object.assign(state.deviceDraft,deviceDefaultAssignments(assigned[0],r));}
  const choices=[['','Nicht ausgewählt'],...list.map(g=>[g.id,(g.inArea?'✓ ':'')+g.name+(state.area&&!g.inArea?' (anderer / kein HA-Bereich)':'')])],currentDevice=list.find(g=>g.id===state.deviceSelection[kind]);
  const pick=select(title,choices,currentDevice?.id??'',v=>{state.deviceChosen[kind]=true;state.deviceSelection[kind]=v;for(const f of fields)delete state.deviceDraft[f];const g=list.find(g=>g.id===v);if(g)Object.assign(state.deviceDraft,deviceDefaultAssignments(g,r));},wizard);pick.id='device-'+kind;
  if(!currentDevice){const assigned=fields.filter(f=>r[f]).map(f=>fieldLabels[f]);wizard.append(el('small',assigned.length?'Bestehende Zuordnung bleibt unverändert: '+assigned.join(', '):'Nicht zugeordnet.','td-caption'));continue;}
  const roles=deviceRoleCandidates(currentDevice);
  for(const field of fields){const candidates=roles[field]??[],row=el('div',null,'device-role');wizard.append(row);const choice=select(fieldLabels[field],[['','Nicht übernehmen / unverändert lassen'],...candidates.map(e=>[e.id,e.name+(e.id.startsWith('climate.')?(field==='targetSensor'?' · Solltemperatur-Attribut':' · Isttemperatur-Attribut'):'')+' · '+e.id])],state.deviceDraft[field]??'',v=>{state.deviceChosen[kind]=true;state.deviceDraft[field]=v;},row);choice.id='device-role-'+field;const selected=candidates.find(e=>e.id===state.deviceDraft[field]);if(!selected)row.append(el('small',candidates.length>1?'Mehrere passende Entitäten: bitte gezielt auswählen.':candidates.length===0?'Keine eindeutige Entität für diese Funktion gefunden.':'Keine Änderung für diese Funktion.','td-caption'));if(r[field]&&r[field]!==selected?.id)row.append(el('small','Aktuell: '+r[field]+(selected?' → wird ersetzt':' (bleibt erhalten)'),'td-caption'));}
 }
 const proposed={};for(const [kind,fields] of [['thermostat',['thermostat','targetSensor']],['sensor',['sensor','humiditySensor']]]){const g=groups.find(g=>g.kind===kind&&g.id===state.deviceSelection[kind]);if(!g)continue;const roles=deviceRoleCandidates(g);for(const field of fields){const v=state.deviceDraft[field];if(v&&(roles[field]??[]).some(e=>e.id===v)&&v!==r[field])proposed[field]=v;}}
 const apply=el('button',cfgPending?'Speicherung läuft …':'Gerätezuordnung speichern','button primary');apply.id='device-binding-save';apply.type='button';apply.disabled=cfgPending||!Number.isSafeInteger(studioModelRevision)||!Object.keys(proposed).length;apply.onclick=()=>{try{if(apply.disabled)return;const requestId=globalThis.crypto?.randomUUID?.()??('room-'+Date.now());roomBindingPending={requestId};post('studio-room-binding',{patch:{scope:'room',object:rid,fields:proposed},revision:studioModelRevision,requestId});host.dataset.key='';renderRoomBindings();status('Gerätezuordnung wird in HA gespeichert.');}catch(error){status(error.message,'bad');}};wizard.append(apply,el('small','Nur die angezeigten Änderungen werden gemeinsam gespeichert. Keine Gerätesteuerung.','td-caption'));
 const advanced=el('details',null,'room-binding-advanced');advanced.id='room-binding-advanced';advanced.open=true;advanced.append(el('summary','Sensoren & HA-Zuordnung für dieses Objekt'));advanced.ontoggle=()=>{state.advanced=advanced.open;};host.append(advanced);

 const rolePicker=select('Sensorfunktion',slots.map(s=>[s.field,s.label]),state.field,v=>{state.field=v;state.entity='';state.explicit=false;},advanced);rolePicker.id='room-binding-role';
 const current=slot.current;
 if(slot.notIntended)advanced.append(el('p','Nicht vorgesehen – für diese Funktion wird kein Sensor erwartet.','td-caption'));
 const used=usedEntityIds(model,bindings),suggestions=recommendations(model,bindings,rid,state.area,catalog,state.labelIds);
 const match=suggestions.filter(e=>compatible(slot,e,{recommend:true}));
 const title=el('p',suggestions.length+' noch nicht zugeordnete Entitäten aus Bereich oder Labels. '+match.length+' passend zur gewählten Sensorfunktion.','td-caption');advanced.append(title);
 if(suggestions.length){const d=el('details'),sum=el('summary','Vorschläge anzeigen ('+suggestions.length+')');d.append(sum);for(const q of suggestions.slice(0,30)){const row=el('div',null,'room-binding-suggestion'),b=el('button',q.name,'button');b.type='button';b.title=q.id;b.disabled=cfgPending||!all.some(s=>!s.current&&compatible(s,q,{recommend:true}));b.onclick=()=>{const available=all.filter(s=>!s.current&&compatible(s,q,{recommend:true})),target=available.find(s=>s.object===state.object&&s.field===state.field)??available.find(s=>s.object===state.object)??available[0];if(!target)return;state.object=target.object;state.field=target.field;state.entity=q.id;state.explicit=true;host.dataset.key='';renderRoomBindings();};row.append(b,el('small',q.id,'td-caption'));d.append(row);}advanced.append(d);}
 const candidates=catalog.filter(q=>compatible(slot,q));const ids=new Set(candidates.map(q=>q.id));const preferred=match.filter(q=>ids.has(q.id)),remaining=candidates.filter(q=>!preferred.some(p=>p.id===q.id));
 const chosen=state.explicit?state.entity:current||'';
 const optionLabel=q=>{const assigned=entityAssignments(model,bindings,q.id).filter(other=>slotKey(other)!==slotKey(slot));return q.name+' · '+q.id+(assigned.length?' (zugeordnet: '+assigned.map(other=>other.roomName+' / '+other.objectName+' / '+other.label).join(', ')+')':used.has(q.id)&&q.id!==current?' (bereits verwendet)':'');};const opts=[['','Nicht zugeordnet'],...preferred.map(q=>[q.id,optionLabel(q)]),...remaining.map(q=>[q.id,optionLabel(q)])];if(current&&!ids.has(current))opts.push([current,current+' (nicht verfügbar)']);
 if(chosen&&!opts.some(x=>x[0]===chosen)){state.entity='';state.explicit=false;}
 const pick=select('Entität',opts,state.explicit?state.entity:current||'',v=>{state.entity=v;state.explicit=true;},advanced);pick.id='room-binding-entity';
 if(!state.explicit&&!current||state.explicit&&state.entity==='')pick.value='';for(const option of pick.options)if(option.value&&option.value!==current&&contactAssignmentConflict(model,bindings,slot,option.value).length)option.disabled=true;
 const action=el('div',null,'room-binding-actions'),save=el('button','Zuordnung speichern','button'),remove=el('button','Verknüpfung entfernen','button');
 const canSave=kannSpeichern(slot);save.type=remove.type='button';save.id='room-binding-save';remove.id='room-binding-remove';save.disabled=cfgPending||!canSave||!state.explicit||!pick.value||pick.value===current||contactAssignmentConflict(model,bindings,slot,pick.value).length>0;remove.disabled=cfgPending||!canSave||!current;
 const submit=value=>speichereZuordnung(slot,value);
 save.onclick=()=>submit(pick.value);remove.onclick=()=>submit('');action.append(save,remove);advanced.append(action);const expected=el('button',slot.notIntended?'Sensor vorsehen':'Nicht vorgesehen','button');expected.id='sensor-expectation';expected.type='button';expected.disabled=cfgPending||!profileSupported||!!current;expected.onclick=()=>{try{const next=normalizeSlotExpectation(model,bindings,rid,slotKey(slot),!slot.notIntended);profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Sensorerwartung wird gespeichert.');}catch(error){status(error.message,'bad');}};advanced.append(expected);
 if(current&&istKontaktRolle(slot)){
  const key=slotKey(slot),gespeichert=!!gueltigeKontaktPolaritaeten(model,bindings)[key],savedKey=JSON.stringify([key,current,gespeichert]),box=el('div',null,'room-assignment-confirm');if(state.polarityDraft?.savedKey!==savedKey)state.polarityDraft={savedKey,value:gespeichert?'inverted':'normal'};box.id='contact-polarity';box.append(el('p','Kontaktlogik (nur für diese Entität und dieses Objekt)','td-caption'));
  const auswahl=select('Kontaktlogik',[['normal','ON = offen / OFF = geschlossen'],['inverted','ON = geschlossen / OFF = offen']],state.polarityDraft.value,v=>{state.polarityDraft.value=v;},box);auswahl.id='contact-polarity-select';
  const sichern=el('button','Kontaktlogik speichern','button');sichern.id='contact-polarity-save';sichern.type='button';sichern.disabled=cfgPending||!profileSupported||(state.polarityDraft.value==='inverted')===gespeichert;sichern.onclick=()=>{try{const next=kontaktPolaritaetSpeichern(model,bindings,key,auswahl.value==='inverted');profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Kontaktlogik wird gespeichert.');}catch(error){status(error.message,'bad');}};box.append(sichern);advanced.append(box);
 }
 if(current&&messwertRolle(slot)){
  const rolle=messwertRolle(slot),key=slotKey(slot),saved=gueltigeMessquellen(model,bindings)[key],savedKey=JSON.stringify([key,current,saved??null]);
  if(state.measurementDraft?.savedKey!==savedKey)state.measurementDraft={savedKey,attribut:saved?.attribut??'',einheit:saved?.einheit??''};
  const draft=state.measurementDraft,preview=state.measurementPreview?.key===key&&state.measurementPreview?.entity===current?state.measurementPreview:null;
  const sourceBox=el('details',null,'room-assignment-confirm');sourceBox.id='measurement-source';sourceBox.open=!!state.measurementOpen;sourceBox.ontoggle=()=>state.measurementOpen=sourceBox.open;sourceBox.append(el('summary','Messwertquelle (Zustand / Attribut)'));
  sourceBox.append(el('p','Standard nutzt den Zustand beziehungsweise die vorgesehene Thermostat-Eigenschaft. Eine abweichende numerische Eigenschaft wird nur auf ausdrückliche Auswahl verwendet.','td-caption'));
  const laden=el('button','Numerische Attribute anzeigen','button');laden.id='measurement-preview';laden.type='button';laden.disabled=cfgPending||!profileSupported;laden.onclick=()=>{state.measurementRequest={requestId:crypto.randomUUID(),key,entity:current};post('studio-measurement-preview',state.measurementRequest);};sourceBox.append(laden);
  const attrs=[['','Standard (keine individuelle Quelle)'],...(preview?.attributes??[]).map(a=>[a.name,a.name+' · '+fmt(a.value,2)])];if(draft.attribut&&!attrs.some(a=>a[0]===draft.attribut))attrs.push([draft.attribut,draft.attribut+' (gespeichert)']);
  const attribut=select('Numerisches Attribut',attrs,draft.attribut,v=>{draft.attribut=v;},sourceBox);attribut.id='measurement-attribute';
  const einheit=select('Einheit des Attributs',[['','Einheit auswählen'],...(messwertEinheiten[rolle]??[]).map(u=>[u,u])],draft.einheit,v=>{draft.einheit=v;},sourceBox);einheit.id='measurement-unit';einheit.disabled=!draft.attribut;
  const wert=preview?.attributes?.find(a=>a.name===draft.attribut)?.value,normalisiert=draft.attribut?normalisiereMesswert(rolle,wert,draft.einheit):null;const info=el('p',draft.attribut?(Number.isFinite(normalisiert)?'Vorschau des normalisierten Werts: '+fmt(normalisiert,2):'Vorschau fehlt oder Einheit/Wert ungültig. Kein Ersatzwert.'):'Standardquelle bleibt aktiv.','td-caption');info.id='measurement-value';sourceBox.append(info);
  const sichern=el('button','Messwertquelle speichern','button');sichern.id='measurement-save';sichern.type='button';sichern.disabled=cfgPending||!profileSupported||(draft.attribut&&(!draft.einheit||(!preview?.attributes?.some(a=>a.name===draft.attribut)&&draft.attribut!==saved?.attribut)))||(!draft.attribut&&!saved)||(draft.attribut===saved?.attribut&&draft.einheit===saved?.einheit);sichern.onclick=()=>{try{const next=messquelleSpeichern(model,bindings,key,draft.attribut?{entitaet:current,attribut:draft.attribut,einheit:draft.einheit}:null);profilePending=true;post('studio-save-profile',{bindings:next});host.dataset.key='';renderRoomBindings();status('Messwertquelle wird gespeichert.');}catch(e){status(e.message,'bad');}};sourceBox.append(sichern);advanced.append(sourceBox);
 }
 if(current)advanced.append(el('p','Aktuell: '+current,'td-caption'));
}

// Browser confirm() is suppressed inside the restricted HA iframe. Use an
// in-document explicit confirmation without expanding iframe permissions.
let sensorStandardEntwurf=null;
const kannSensorStandardUmstellen=()=>ha&&real&&model&&profileState==='ready'&&profileSaved&&bindings.expectationMode!=='optional'&&!profilePending&&!roomBindingPending&&!nominalPending&&!metadataPending&&!nominalBlocked;
const sensorStandardDialog=$('sensor-standard-dialog');
$('sensor-default-migration').onclick=()=>{if(!kannSensorStandardUmstellen())return;sensorStandardEntwurf={model,bindings:JSON.stringify(bindings)};if(!sensorStandardDialog.open)sensorStandardDialog.showModal();};
$('sensor-standard-cancel').onclick=()=>sensorStandardDialog.close();
sensorStandardDialog.addEventListener('close',()=>{if(!sensorStandardDialog.open)sensorStandardEntwurf=null;});
$('sensor-standard-confirm').onclick=()=>{
 const entwurf=sensorStandardEntwurf;sensorStandardEntwurf=null;sensorStandardDialog.close();
 if(!entwurf||!kannSensorStandardUmstellen()||entwurf.model!==model||entwurf.bindings!==JSON.stringify(bindings)){status('Zuordnungsprofil hat sich geändert. Sensorstandard bitte erneut prüfen.','bad');return;}
 try{const next=sensorVorgabenOptional(bindings);profilePending=true;post('studio-save-profile',{bindings:next});render();status('Sensorstandard wird gespeichert.');}catch(e){profilePending=false;render();status(e.message,'bad');}
};
// Only changed scale data replaces the overlay; smooth cross-fade is independent of 3D geometry updates.
function aktualisiereFarbskala(overlay,skala,importHinweise){
 const host=$('overlay-legend'),daten=overlayFarbskala(overlay,skala,aktiveMesswertSkalen()),legende=overlayLegend(overlay,skala,aktiveMesswertSkalen()),schluessel=JSON.stringify([daten,legende,importHinweise]);if(host.dataset.key===schluessel)return;host.dataset.key=schluessel;
 for(const a of host.querySelectorAll('.legende-alt'))a.remove();const alt=host.querySelector('.legende-aktuell');if(!legende.length&&!importHinweise){host.replaceChildren();host.hidden=true;return;}host.hidden=false;const neu=document.createElement('div');neu.className='legende-aktuell';neu.dataset.overlay=overlay;
 const titel=document.createElement('strong');titel.textContent=daten.titel||'Importprüfung';neu.append(titel);
 const punkt=(farbe,text)=>{const span=document.createElement('span'),dot=document.createElement('i');dot.style.backgroundColor=farbe;span.append(dot,document.createTextNode(text));return span;};
 if(daten.anker.length){const bar=document.createElement('div');bar.className='legende-farbbalken';bar.dataset.scaleMode=daten.modus;const min=daten.anker[0][0],max=daten.anker.at(-1)[0];const stops=daten.modus==='klassen'?daten.anker.flatMap(([,farbe],i)=>[farbe+' '+(i*100/daten.anker.length)+'%',farbe+' '+((i+1)*100/daten.anker.length)+'%']):daten.anker.map(([wert,farbe])=>farbe+' '+((wert-min)/(max-min)*100)+'%');bar.style.background='linear-gradient(to right,'+stops.join(',')+')';neu.append(bar);const grenzen=document.createElement('div');grenzen.className='legende-grenzen';const labels=daten.modus==='klassen'?daten.legende:[daten.legende[0],daten.legende.at(-1)];for(const [farbe,label] of labels)grenzen.append(punkt(farbe,label));neu.append(grenzen);}
 const symbole=document.createElement('div');symbole.className='legende-symbole';const sonst=daten.anker.length?legende.slice(daten.legende.length):legende;for(const [farbe,label] of sonst)symbole.append(punkt(farbe,label));if(importHinweise){symbole.append(punkt('#ffd16a','Import: prüfen'),punkt('#ffd16a','Import: Konflikt'));}if(symbole.childElementCount)neu.append(symbole);
 if(alt){alt.className='legende-alt';alt.setAttribute('aria-hidden','true');setTimeout(()=>alt.remove(),350);}host.prepend(neu);
}
function render(fit=false){
 pageUI();const migration=$('sensor-default-migration');migration.hidden=!ha||!real||profileState!=='ready'||!profileSaved||bindings.expectationMode==='optional';migration.disabled=!kannSensorStandardUmstellen();
 const measured=!!snapshot,source=meta.source==='demo'?'demo':measured?(meta.mode==='live'?'live':'history'):'none';
 // Warnzustand erst nach Profil UND einer passenden aktuellen Live-Aufnahme. Nach Profilwechsel gelten vorherige Snapshots nicht als aktuell.
 const sensorStatusBereit=!ha||profileState==='ready'&&(meta.mode==='replay'||!!live&&!!snapshot&&meta.source==='live'&&snapshot.at===live.at);
 $('source-badge').textContent=source==='demo'?'DEMO · keine echten Daten':source==='live'?'HA · Live-Daten':source==='history'?'ARCHIV · aufgezeichnet':'MODELL · keine Messdaten';
 $('source-badge').className='pill '+(source==='demo'?'demo':source==='live'?'live':source==='history'?'replay':'');
 $('time-mode').textContent=meta.mode==='replay'?(meta.gap?'Aufzeichnungslücke':'Wiedergabe'):measured?'Aktuell':'Keine Daten';
 $('time-mode').className='pill '+(meta.mode==='replay'?'replay':measured?'live':'');
 $('export-history').disabled=!history?.frames.length;
 if(!model){$('raum-ereignisse').hidden=true;$('scene-info').hidden=true;$('scene-info-values').replaceChildren();$('review-toggle').hidden=true;$('import-review').hidden=true;$('import-review-list').replaceChildren();delete $('import-review-list').dataset.key;$('import-highlight').hidden=true;$('import-highlight-text').textContent='';$('project-rename').hidden=true;$('project-name').textContent='Kein Grundriss geladen';$('project-meta').textContent='Projekt laden oder auf Home Assistant warten.';for(const id of ['design-kpi','live-kpi','outside-kpi'])$(id).textContent='—';$('room-strip').replaceChildren();if(!$('dashboard-stack').hidden)renderDashboard($('dashboard'),{view:view==='overview'?'home':view,source:'none',onNavigate:navigate});synchronisierePraesentation();return;}
 if(calcCache.model!==model){calcCache={model,snapshot:null,design:Core.calc(model,'design'),result:null};}if(calcCache.snapshot!==snapshot||!calcCache.result){calcCache.snapshot=snapshot;calcCache.result=Core.calc(model,'live',snapshot?.live||{});calcCache.schaetzungen=snapshot?Core.waermestromSchaetzungen(calcCache.result,calcCache.design):null;}const design=model.geometryOnly===true&&model.version<10?geometryResult(calcCache.design):calcCache.design,result=model.geometryOnly===true&&model.version<10?geometryResult(calcCache.result):calcCache.result;const at=meta.mode==="replay"?meta.requestedAt:snapshot?.at??meta.requestedAt??null;const historyFrames=history?.frames??(real&&meta.mode==="live"?grafikVerlauf?.frames:[])??[];const frames=real&&meta.mode==='live'?[...historyFrames,...liveSamples.filter(f=>f.at>(historyFrames.at(-1)?.at??0)),...(live&&live.at>(Math.max(historyFrames.at(-1)?.at??0,liveSamples.at(-1)?.at??0))?[live]:[])]:historyFrames;const feed=recentEvents(history,at,real&&meta.mode==='live'?liveEvents:[]);
 $('project-name').textContent=model.name||'ThermoBuilder-Projekt';$('project-rename').hidden=false;$('project-rename').disabled=!!metadataPending||(ha&&!real);
 $('project-meta').textContent=model.rooms.filter(r=>!Core.isSpecial(r)).length+' Räume · '+model.components.length+' Bauteile'+(model.outdoorAreas?.length?' · '+model.outdoorAreas.length+' Außenbereiche':'')+' · Projektformat '+model.version+((model.geometryOnly===true||model.version>=10)?(model.version>=10?' · Wärmeplanung '+design.rooms.filter(row=>row.thermalReview?.released).length+'/'+model.rooms.filter(r=>!Core.isSpecial(r)).length+' Räume freigegeben':' · Nur Geometrie, Wärmedaten offen'):' · Nur Ansicht');
 const messansicht=messansichtProjektion();aktualisiereMessansichten(design,messansicht);renderMiniInfo(design,result,feed,messansicht);const importUebersicht=importPruefUebersicht(model,Core),targetIssues=importUebersicht.ziele;$('review-toggle').hidden=!targetIssues.length;$('review-toggle').textContent='Prüfpunkte '+targetIssues.length;const gewaehlterPruefpunkt=targetIssues.find(x=>x.issue.id===selectedImportIssue),issueSelected=gewaehlterPruefpunkt?.issue;if(!issueSelected)selectedImportIssue=null;
 $('toggle-import-issues').hidden=!targetIssues.length;$('toggle-import-issues').setAttribute('aria-pressed',String(showImportIssues));$('toggle-import-issues').textContent=showImportIssues?'Importmarkierungen: an':'Importmarkierungen: aus';
 $('edit-import-focus').hidden=!issueSelected||!StudioTransfer.issueTarget(model,issueSelected.id,Core);$('import-highlight').hidden=!issueSelected||!showImportIssues;$('import-highlight').dataset.severity=issueSelected?.severity??'';$('confirm-import-review').hidden=issueSelected?.severity!=='warning';$('confirm-import-review').disabled=!!metadataPending;$('confirm-import-review').textContent=metadataPending?.patch.op==='review_import'?'Wird gespeichert …':'Als geprüft markieren';$('import-highlight-text').textContent=gewaehlterPruefpunkt?formatImportIssue(issueSelected,gewaehlterPruefpunkt.details):'';renderImportReview(importUebersicht);
 aktualisiereFarbskala($('overlay').value,temperaturVorschau??temperaturSkala,showImportIssues&&targetIssues.length>0);
 $('railing-height').hidden=!model.outdoorAreas?.some(a=>a.type==='balcony');$('scene-wrap').dataset.theme=$('theme').value;$('scene-wrap').dataset.overlay=$('overlay').value;$('waermestrom-ersatz-hinweis').hidden=!measured||$('overlay').value!=='heat'||!calcCache.schaetzungen?.size;$('tageslicht-hinweis').hidden=$('theme').value!=='tageslauf';if(!$('tageslicht-hinweis').hidden){const licht=tageslichtModell(model.northAzimuthDegrees,snapshot??{});$('tageslicht-hinweis').textContent=licht.hinweis+(licht.zeit!==null?' · '+new Date(licht.zeit).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):'');}
 $('himmelsgroessen').hidden=$('theme').value!=='tageslauf'||!himmelsbahnAktiv;const himmel=$('theme').value==='tageslauf'&&himmelsbahnAktiv&&view==='overview'?himmelsBerechnen(himmelsOrt,model.northAzimuthDegrees,meta.mode==='replay'?meta.requestedAt:snapshot?.at??Date.now()):null;$('himmelsbahn-hinweis').textContent=!himmelsOrt?'Standort fehlt. Himmelsbahnen nicht berechnet.':!Number.isFinite(model.northAzimuthDegrees)?'Nordausrichtung fehlt. Himmelsbahnen nicht eingezeichnet.':'Sonnen- und Mondverlauf des lokalen Kalendertags (keine geschlossene Umlaufbahn). Gestrichelt unter Horizont; beim Mond: beleuchteter Anteil.';
 if(view==='overview'||view==='room')scene.update({himmel,himmelsgroessen,model,result:measured?result:design,waermestromSchaetzungen:measured?calcCache.schaetzungen:null,snapshot:!ha&&localMarkers!==null&&meta.mode!=='replay'?{...(snapshot||{}),markers:localMarkers.map(d=>({...d,status:'unbound'}))}:snapshot||{},theme:$('theme').value,temperaturSkala:temperaturVorschau??temperaturSkala,messwertSkalen:aktiveMesswertSkalen(),gebaeudekontext:view==='overview'&&kontextModus==='unten',gebaeudeUmgebung:view==='overview'&&Object.hasOwn(gebaeudeVorlagen,kontextModus)?gebaeudeUmgebung:null,railingHeight:Number($('railing-height').value),wallOpacity:studioAnzeige.wallOpacity,doorOpacity:studioAnzeige.doorOpacity,alertsEnabled:ha&&real&&meta.mode==='live'&&sensorStatusBereit,profileReady:sensorStatusBereit,notIntended:messansicht.nichtVorgesehen,messansichtenProRaum:messansicht.proRaum,radiatorBindings:bindings.radiators??{},radiatorLive:real&&meta.mode==='live'&&meta.source==='live'&&!!live&&snapshot?.at===live.at,overlay:$('overlay').value,presentationMode:praesentationVerfuegbar(),raumlabelModus:'auswahl',selectedRoom,previewRoom,selectedComponent:historischesEreignis?.component??selectedRadiator??(view==='room'&&roomBindingUI.get(selectedRoom)?.directObject?roomBindingUI.get(selectedRoom)?.object:null),selectedLeaf:historischesEreignis?.leaf??null,selectedMarker:historischesEreignis?.marker??null,exterior,autoExterior:true,interiorMode,fit,showImportIssues,selectedImportIssue,importUebersicht});
 $('stage-title').textContent=view==='room'?(model.rooms.find(r=>r.id===selectedRoom)?.name||'Raum')+' · 3D':measured?'3D-Haus · '+(meta.mode==='replay'?'Verlauf':'Live'):'3D-Haus · Auslegungsmodell';
 $('scene-label').textContent=selectedRoom?(model.rooms.find(r=>r.id===selectedRoom)?.name||'Raum'):previewRoom?(model.rooms.find(r=>r.id===previewRoom)?.name+' · Doppelklick öffnen'):'Ganzes Haus';
 const strip=$('room-strip'),raumAuswahl=[{id:null,name:'Alle Räume'},...model.rooms.filter(r=>!Core.isSpecial(r))],raumSchluessel=JSON.stringify(raumAuswahl.map(r=>[r.id,r.name]));
 // Keep touch targets and keyboard focus alive while HA sends new readings.
 if(strip.dataset.key!==raumSchluessel||strip.childElementCount!==raumAuswahl.length){strip.replaceChildren();strip.dataset.key=raumSchluessel;for(const r of raumAuswahl){const b=document.createElement('button');b.textContent=r.name;b.dataset.room=r.id||'';bindeRaumNavigation(b,()=>selectRoom(r.id));strip.append(b);}}
 for(const b of strip.querySelectorAll('button')){const id=b.dataset.room||null;b.classList.toggle('active',id===selectedRoom);b.classList.toggle('preview',!!previewRoom&&id===previewRoom);b.setAttribute('aria-pressed',String(id===selectedRoom));}
 $('dashboard').hidden=!!selectedRadiator;
 zeichneStudioDetailbereiche({sichtbar:!$('dashboard-stack').hidden,heizkoerperAktiv:!!selectedRadiator,dashboardZeichnen:()=>{renderDashboard($('dashboard'),{view:view==='overview'?'home':view,Core,model,result:measured?result:design,design,snapshot,source,selectedRoom,onRoomSelect:id=>selectRoom(id),onObjectSelect:ha&&real?selectRoomObject:null,onEventSelect:ereignis=>timeline.selectEvent(ereignis),hasRecordedEvent:ereignis=>timeline.hasEvent(ereignis),adaptive:true,demo:!real&&history?.source==='demo',bindungenAnsichten:messansicht,bindings:{...bindings,notIntended:messansicht.nichtVorgesehen},onNavigate:navigate,mode:meta.mode,historyFrames:frames,feed,at,lastRoomTemps:real&&meta.mode==='live'?lastRoomTemps:{},profileReady:sensorStatusBereit,energieStatistik:meta.mode==="live"?energieStatistik:null,energieStatistikStatus:ha&&real&&meta.mode==="live"?energieStatus:"unavailable",onEnergyStatistics:energieStatistikLaden,chartStatus:ha&&real&&meta.mode==="live"&&!history?.frames?.length?grafikStatus:"ready",onChartOpen:()=>grafikVerlaufLaden(),onChartRetry:()=>grafikVerlaufLaden(true)});},heizkoerperZeichnen:renderRadiator,zuordnungenZeichnen:renderRoomBindings});
 if(view==="overview"&&detailsOpen&&$("dashboard").dataset.homeMode==="chart")grafikVerlaufLaden();
 zeitleistenVerlaufAutomatisch(); synchronisierePraesentation();
}
let pendingImport=null,previewImport=null,neonModule=null;
function formatImportIssue(issue,d=describeImportIssue(model,issue,Core)){return [d.label,d.message,d.dimensions,d.action].filter(Boolean).join(' · ');}
function renderImportReview(uebersicht){
 const panel=$('import-review'),list=$('import-review-list'),issues=uebersicht.offene.filter(({issue:i})=>!selectedRoom||!i.room||i.room===selectedRoom);
 panel.hidden=!issues.length;$('import-review-title').textContent='Import prüfen ('+issues.length+')';
 const key=JSON.stringify([issues.map(({issue:i,details:d})=>[i.id,i.message,d.label,d.dimensions,d.action,d.message]),selectedImportIssue]);if(list.dataset.key===key)return;list.dataset.key=key;list.replaceChildren();
 for(const {issue,details:d} of issues){const li=document.createElement('li'),b=document.createElement('button');li.className='import-review-row';b.type='button';b.dataset.reviewIssue=issue.id;b.className='button import-review-button';b.textContent=(issue.severity==='error'?'Konflikt: ':'Prüfen: ')+d.label;b.title=d.message;b.onclick=guard(()=>d.target?showImportTarget(issue.id):$('import-report').click());const note=document.createElement('p');note.textContent=[d.message,d.dimensions,d.action].filter(Boolean).join(' · ');li.append(b,note);list.append(li);}
}
function showImportTarget(id){
 const target=resolveImportIssue(model,offeneImportPruefpunkte(model,Core).find(x=>x.id===id),Core);if(!target)throw Error('Importbezug nicht mehr vorhanden.');
 reviewFeedback();selectedImportIssue=id;showImportIssues=true;detailsOpen=true;if($('import-dialog').open)$('import-dialog').close();selectRoom(target.room,false);scene.focusIssue(id);
 status(target.stale?'Raum markiert; nicht übernommene Bauteile werden nicht künstlich eingesetzt.':'Importproblem markiert. Über „Im Editor bearbeiten“ öffnest du die passende Eigenschaft.', 'good');
}
function editImportTarget(id){
 const target=StudioTransfer.issueTarget(model,id,Core);if(!target)throw Error('Importbezug nicht mehr vorhanden.');
 if(ha){StudioTransfer.setIssueFocus(sessionStorage,model,id,'ha',Core);location.href='../index.html#ha';return;}
 const draft=StudioTransfer.make(sessionStorage,model,validateTransfer);StudioTransfer.setIssueFocus(sessionStorage,model,id,draft,Core);goDraft(draft);
}
function editComponentTarget(id){
 if(!model)throw Error('Zuerst einen Plan laden.');
 if(ha){StudioTransfer.setComponentFocus(sessionStorage,model,id,'ha',Core);location.href='../index.html#ha';return;}
 const draft=StudioTransfer.make(sessionStorage,model,validateTransfer);StudioTransfer.setComponentFocus(sessionStorage,model,id,draft,Core);goDraft(draft);
}
function reportNotes(notes,issues=[],interactive=false){
 const list=$('import-notes');list.replaceChildren();
 if(issues.length){
  const uebersicht=interactive?importPruefUebersicht(model,Core,issues):null,active=uebersicht?uebersicht.offene:issues.map(issue=>({issue})),archive=uebersicht?uebersicht.alle.filter(zeile=>!zeile.befund.offen):[];
  for(const {issue,details,target} of active){
   const li=document.createElement('li'),badge=document.createElement('span'),txt=document.createElement('span');li.className='import-issue';li.dataset.severity=issue.severity;li.dataset.issueId=issue.id;badge.className='import-severity';badge.textContent=issue.severity==='error'?'Konflikt':issue.severity==='warning'?'Prüfen':'Hinweis';txt.textContent=interactive?formatImportIssue(issue,details):issue.message;li.append(badge,txt);
   if(target){const b=document.createElement('button');b.type='button';b.className='button import-go';b.textContent=target.kind==='component'?'Bauteil zeigen':target.kind==='wall'?'Wand zeigen':target.stale?'Raum zeigen (Objektbezug nicht mehr vorhanden)':'Raum zeigen';b.dataset.issue=issue.id;b.onclick=guard(()=>{
     showImportTarget(issue.id);
    });li.append(b);const editable=StudioTransfer.issueTarget(model,issue.id,Core);if(editable){const edit=document.createElement('button');edit.type='button';edit.className='button primary import-edit';edit.dataset.issue=issue.id;edit.textContent=editable.kind==='component'?'Bauteil bearbeiten':editable.kind==='wall'?'Wand bearbeiten':'Raum bearbeiten';edit.onclick=guard(()=>editImportTarget(issue.id));li.append(edit);}}
   else if(interactive&&issue.room){const note=document.createElement('small');note.textContent='Bezug nicht mehr im aktuellen Modell.';li.append(note);}
   list.append(li);
  }
  if(interactive&&!active.length){const li=document.createElement('li');li.textContent='Keine offenen Importprüfpunkte.';list.append(li);}
  if(archive.length){const li=document.createElement('li'),details=document.createElement('details'),summary=document.createElement('summary'),history=document.createElement('ul');summary.textContent='Archiv · '+archive.length+' Hinweise / geprüfte Meldungen';for(const {issue,befund} of archive){const item=document.createElement('li');item.textContent=befund.meldung===issue.message?issue.message:befund.meldung+' Ursprünglich: '+issue.message;history.append(item);}details.append(summary,history);li.append(details);list.append(li);}
 }else for(const note of notes){const li=document.createElement('li');li.textContent=String(note);list.append(li);}
 if(!list.children.length){const li=document.createElement('li');li.textContent='Keine weiteren Abweichungen gemeldet.';list.append(li);}
}
function previewNeon(){
 previewImport=null;$('confirm-import').disabled=true;const berichtTaste=$('export-import-report');berichtTaste.hidden=true;berichtTaste.onclick=null;
 try{
  const {model:m,report}=neonModule.importNeonGeometry(pendingImport,Core,{floorId:$('import-floor').value});
  validateModel(m,Core,LiveData);
  const c=report.counts;
  $('import-summary').textContent=report.floorName+' · '+c.rooms+' Räume · '+c.openings+' Öffnungen · '+c.radiators+' Heizkörper · '+(c.outdoors??0)+' Außenbereiche · '+c.skipped+' nicht übernommene Objekte';
  reportNotes(report.warnings,report.issues);previewImport=m;$('confirm-import').disabled=false;
  if(report.vollstaendigePruefpunkte){
   berichtTaste.hidden=false;
   berichtTaste.onclick=guard(()=>downloadPlan({format:'thermobuilder-importbericht',version:1,floorName:report.floorName,counts:report.counts,gespeicherteZusammenfassung:m.geometryImportIssues.find(i=>i.id==='import-issue-summary'),issues:report.vollstaendigePruefpunkte},projektDateiname('Importbericht '+report.floorName)));
  }
 }catch(error){$('import-summary').textContent='Import für diese Etage nicht möglich.';reportNotes([error.message]);}
}
async function openNeon(raw){
 try{neonModule??=await import('./neon-import.mjs');}catch(error){throw Error('NeoPlan3D-Importmodul nicht verfügbar. Studio-Server neu starten und das Projekt erneut laden. Der aktuelle Grundriss bleibt unverändert.');}
 const floors=neonModule.listNeonFloors(raw);
 pendingImport=raw;previewImport=null;
 $('import-title').textContent='NeoPlan3D-Grundriss importieren';$('import-floor-label').hidden=false;$('confirm-import').hidden=false;$('close-import').textContent='Abbrechen';
 const select=$('import-floor');select.replaceChildren();
 for(const f of floors){const option=document.createElement('option');option.value=f.id;option.textContent=f.name+' · '+f.roomCount+' Räume';select.append(option);}
 previewNeon();$('import-dialog').showModal();
}
$('import-floor').onchange=previewNeon;
$('confirm-import').onclick=guard(()=>{
 if(!previewImport)throw Error('Kein gültiger Import ausgewählt.');
 setModel(previewImport);clearPreviewHash();$('import-dialog').close();status('Geometrieimport geladen. U-Werte und Heizleistungen fehlen; keine belastbare Heizlast. Originaldatei unverändert.','good');
});
$('import-dialog').addEventListener('close',()=>{if(!$('import-dialog').open){pendingImport=null;previewImport=null;}});
$('import-report').onclick=guard(()=>{
 if(!model||!(Array.isArray(model.geometryImportNotes)||Array.isArray(model.geometryImportIssues)))return;
 pendingImport=null;previewImport=null;$('export-import-report').hidden=true;$('export-import-report').onclick=null;
 $('import-title').textContent='Importbericht';$('import-floor-label').hidden=true;$('confirm-import').hidden=true;$('close-import').textContent='Schließen';
 $('import-summary').textContent=model.rooms.length+' Räume · '+model.components.length+' Bauteile · '+offeneImportPruefpunkte(model,Core).length+' offene Prüfpunkte';
 reportNotes(model.geometryImportNotes??[],model.geometryImportIssues??[],true);$('import-dialog').showModal();
});
async function importModel(text){
 if(ha)throw Error('HA-Studio zeigt das gespeicherte HA-Modell. Andere Grundrisse bitte im lokalen Studio öffnen.');
 if(typeof text!=='string'||new TextEncoder().encode(text).length>1600000)throw Error('Projektdatei zu groß.');
 const raw=JSON.parse(text);
 if(raw?.format==='neonplan3d'){await openNeon(raw);return;}
 setModel(parseProject(text,Core,LiveData));clearPreviewHash();status(model.geometryOnly===true?'Geometrieimport geladen. U-Werte und Heizleistungen fehlen; keine belastbare Heizlast. '+(model.geometryImportNotes?.length??0)+' Importhinweis(e).':'Privater Grundriss im Arbeitsspeicher geladen. Keine Datei wurde geändert.','good');
}
$('open-model').onclick=()=>$('model-file').click();
$('model-file').onchange=guard(async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(f.size>1600000)throw Error('Projektdatei zu groß.');await importModel(await f.text());});
$('current-project').title='Gespeicherten lokalen Editorstand laden; ohne gespeicherten Stand den aktuellen Plan als Entwurf bearbeiten.';$('current-project').onclick=guard(()=>{const s=localStorage.getItem('thermoplan-project-v1');if(!s){if(!model)throw Error('Zuerst ein Projekt laden.');$('editor').click();return;}return importModel(s);});
$('demo-project').onclick=guard(demo);
const validateTransfer=m=>validateModel(m,Core,LiveData);
function downloadPlan(m,name=projektDateiname(m?.name)){const u=URL.createObjectURL(new Blob([JSON.stringify(m,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);}
function goDraft(id){if(!StudioTransfer.validId(id))throw Error('Ungültiger Entwurf.');location.href='../index.html#studio-draft/'+id;}
$('editor-nav').onclick=()=>$('editor').click();
$('editor').onclick=guard(()=>{if(ha){location.href='../index.html#ha';return;}if(!model)throw Error('Zuerst einen Plan laden.');const id=StudioTransfer.make(sessionStorage,model,validateTransfer);goDraft(id);});
$('export-model').onclick=guard(()=>{if(!model)throw Error('Kein Plan geladen.');downloadPlan(model);status('Aktueller Plan als JSON exportiert.');});
function showDrafts(){const box=$('drafts-list');box.replaceChildren();const rows=StudioTransfer.list(sessionStorage);if(!rows.length){box.textContent='Noch keine Entwürfe. Öffne einen Plan und wähle Plan bearbeiten.';return;}for(const row of rows){const line=document.createElement('div');line.className='draft-line';const name=document.createElement('strong');name.textContent=row.name;line.append(name);const open=document.createElement('button');open.type='button';open.className='button primary';open.textContent='Fortsetzen';open.onclick=guard(()=>{StudioTransfer.load(sessionStorage,row.id,validateTransfer);goDraft(row.id);});const save=document.createElement('button');save.type='button';save.className='button';save.textContent='JSON';save.onclick=guard(()=>{const entwurf=StudioTransfer.load(sessionStorage,row.id,validateTransfer);downloadPlan(entwurf,projektDateiname(entwurf.name,true));});const remove=document.createElement('button');remove.type='button';remove.className='button';remove.textContent='Entfernen';remove.onclick=guard(()=>{if(confirm('Diesen Sitzungsentwurf entfernen? Gespeicherte Originalpläne bleiben unverändert. Bitte zuerst als JSON sichern.')){StudioTransfer.remove(sessionStorage,row.id);showDrafts();}});line.append(open,save,remove);box.append(line);}}
$('drafts-open').onclick=guard(()=>{showDrafts();$('drafts-dialog').showModal();});

for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>navigate(b.dataset.view);
// A touch tap is tied to the button on which it began, not the element now
// beneath the finger if an asynchronous layout/renderer update shifts the UI.
let raumTouchKlickBis=0;
// A synthetic click may hit a completely different element after navigation.
// Consume only that touch-generated click; a new pointer-down clears the guard.
document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')raumTouchKlickBis=0;},true);
document.addEventListener('click',e=>{if(e.detail!==0&&performance.now()<raumTouchKlickBis&&(e.pointerType==='touch'||e.sourceCapabilities?.firesTouchEvents===true||e.pointerType===undefined)){raumTouchKlickBis=0;e.preventDefault();e.stopImmediatePropagation();}},true);
function bindeRaumNavigation(knopf,aktion){
 let kontakt=null;
 knopf.onpointerdown=e=>{if(e.pointerType!=='touch'||e.isPrimary===false)return;kontakt={id:e.pointerId,x:e.clientX,y:e.clientY,bewegt:false};try{knopf.setPointerCapture(e.pointerId);}catch{}};
 knopf.onpointermove=e=>{if(kontakt?.id===e.pointerId&&Math.hypot(e.clientX-kontakt.x,e.clientY-kontakt.y)>12)kontakt.bewegt=true;};
 knopf.onpointercancel=e=>{if(kontakt?.id===e.pointerId)kontakt=null;};
 knopf.onlostpointercapture=e=>{if(kontakt?.id===e.pointerId)kontakt=null;};
 knopf.onpointerup=e=>{if(kontakt?.id!==e.pointerId)return;const gueltig=!kontakt.bewegt&&Math.hypot(e.clientX-kontakt.x,e.clientY-kontakt.y)<=12;kontakt=null;raumTouchKlickBis=performance.now()+750;if(gueltig&&!knopf.disabled)aktion();};
 knopf.onclick=()=>aktion();
}
bindeRaumNavigation($('back-home'),()=>navigate('overview'));bindeRaumNavigation($('back-room'),()=>navigate('overview'));
// Startperspektive nur auf ausdrückliche Auswahl bzw. Modellstart anwenden. Live-Renderings verändern sie nicht.
let startPerspektive=Core.startPerspektiveStandard,ansichtProfilRevision=null,ansichtSpeicherung=null,ansichtBlockiert=false,thermostatLinks={};
try{if(!ha)startPerspektive=Core.startPerspektiveAusQuelle(false,null,localStorage);}catch{}
const richtungsWinkel={nord:0,ost:90,sued:180,west:270};
function startPerspektiveFelder(p){$('start-perspektive-modus').value=p.modus==='kompass'?(Object.keys(richtungsWinkel).find(k=>richtungsWinkel[k]===p.winkel)??'kompass'):p.modus;$('start-perspektive-winkel').value=p.winkel;$('start-perspektive-neigung').value=p.neigung;startPerspektiveFeldsicht();}
function startPerspektiveFeldsicht(){const modus=$('start-perspektive-modus').value;$('start-perspektive-winkel-label').hidden=!['kompass','plan'].includes(modus);$('start-perspektive-neigung-label').hidden=modus==='standard';}
function startPerspektiveAnwenden(){const kamera=Core.startPerspektiveKamera(startPerspektive,model?.northAzimuthDegrees);scene.setPerspective(kamera);$('start-perspektive-hinweis').textContent=ha&&ansichtProfilRevision===null?'HA-Ansichtsprofil fehlt. Standardansicht, nicht gespeichert.':kamera.nordFehlt?'Nordrichtung fehlt. Bis zur Ausrichtung Standardblick.':ha?'Projektweit für alle Geräte in HA.':'Nur Ansichtspräferenz dieses Browsers.';}
$('start-perspektive-modus').onchange=startPerspektiveFeldsicht;
$('start-perspektive-aktuell').onclick=()=>{const p=Core.startPerspektiveAusKamera(scene.getPerspective(),model?.northAzimuthDegrees);if(p)startPerspektiveFelder(p);};
function ansichtsSpeicherStatus(text,fehler=false){$('start-perspektive-hinweis').textContent=text;status(text,fehler?'bad':'good');}
function ansichtKnopfStatus(){for(const id of ['start-perspektive-speichern','temperatur-skala-oeffnen','feuchte-skala-oeffnen','co2-skala-oeffnen','himmelsgroessen-speichern','raum-thermostat-speichern','gebaeudekontext','umgebung-gestalten','umgebung-altstand'])$(id).disabled=!!ansichtSpeicherung||ansichtBlockiert||ha&&ansichtProfilRevision===null;}
function studioAnzeigeFelderAnwenden(feld=null){
 if(!feld||feld==='theme')$('theme').value=studioAnzeige.theme;
 if(!feld||feld==='overlay'){messansichtWartet=true;ansichtAktion({typ:'messansicht',overlay:studioAnzeige.overlay});}
 if(!feld||feld==='presentation')ansichtAktion({typ:'praesentation',aktiv:studioAnzeige.presentation});
 if(!feld||feld==='skyPaths'){himmelsbahnAktiv=studioAnzeige.skyPaths;himmelsTaste();}
 if(!feld||feld==='importMarkers'){importMarkierungenGewuenscht=studioAnzeige.importMarkers;showImportIssues=importMarkierungenGewuenscht;if(!showImportIssues)selectedImportIssue=null;}
 if(!feld||feld==='railing')$('railing-height').value=studioAnzeige.railing;
 if(!feld||feld==='wallOpacity')$('innenwand-deckkraft').value=String(studioAnzeige.wallOpacity);
 if(!feld||feld==='doorOpacity')$('innentuer-deckkraft').value=String(studioAnzeige.doorOpacity);
}
function lokalesStudioProfilAnwenden(antwort,feld=null,explizit=false){
 const vorher=studioAnzeige;studioAnzeige=antwort.profil;
 for(const aktuell of Object.keys(studioAnzeige))if(aktuell===feld||vorher[aktuell]!==studioAnzeige[aktuell])studioAnzeigeFelderAnwenden(aktuell);
 if(model&&(feld||Object.keys(studioAnzeige).some(aktuell=>vorher[aktuell]!==studioAnzeige[aktuell])))render();
 const meldung=$('studio-anzeige-status'),retry=$('studio-anzeige-wiederholen');
 retry.hidden=!antwort.offen;
 if(!antwort.ok){meldung.textContent='Ansicht nicht gespeichert: '+antwort.fehler+' Erneut speichern.';ansichtsSpeicherStatus(meldung.textContent,true);}
 else if(antwort.offen){meldung.textContent='Nicht gespeicherte Ansichtsauswahl. Erneut speichern.';}
 else{meldung.textContent='Ansicht lokal gespeichert.';if(feld||explizit||antwort.geschrieben)ansichtsSpeicherStatus(meldung.textContent);}
}
if(!ha){
 $('studio-anzeige-wiederholen').onclick=()=>lokalesStudioProfilAnwenden(lokaleStudioSpeicherung.speichern(),null,true);
 window.addEventListener('storage',ereignis=>{if(ereignis.storageArea===localStorage&&(ereignis.key===studioAnzeigeSchluessel||ereignis.key===null))lokalesStudioProfilAnwenden(lokaleStudioSpeicherung.aktualisieren());});
}
function studioAnzeigeAendern(feld,wert){
 if(ha&&(!model||ansichtBlockiert)){studioAnzeigeFelderAnwenden(feld);if(model)render();ansichtsSpeicherStatus('HA-Ansichtsprofil zuerst laden bzw. neu laden. Keine lokale Speicherung.',true);return;}
 try{if(!ha){lokalesStudioProfilAnwenden(lokaleStudioSpeicherung.uebernehmen(feld,wert),feld);return;}const neu=validiereStudioAnzeige({...studioAnzeige,[feld]:wert});
  // Without an authoritative profile, display preferences are only a temporary
  // preview of the current model. Never queue a write or consult local storage.
  // A later studio-model message always replaces the preview with its HA profile.
  if(ha&&ansichtProfilRevision===null){studioAnzeige=neu;studioAnzeigeFelderAnwenden(feld);render();ansichtsSpeicherStatus('Nur Vorschau: HA-Ansichtsprofil fehlt. Nicht gespeichert.');return;}
  if(studioAnzeige[feld]===neu[feld]){studioAnzeigeFelderAnwenden(feld);if(model)render();return;}studioAnzeige=neu;studioAnzeigeFelderAnwenden(feld);if(model)render();
  studioAnzeigePending=true;studioAnzeigeSpeichern();
 }catch(fehler){ansichtsSpeicherStatus(fehler.message,true);}
}
function studioAnzeigeSpeichern(){
 if(!studioAnzeigePending||!ha||!model||ansichtSpeicherung||ansichtBlockiert||ansichtProfilRevision===null)return;
 try{studioAnzeigePending=false;speichereAnsichtsfeld('studioDisplay',studioAnzeige);}catch(fehler){studioAnzeigePending=true;ansichtsSpeicherStatus(fehler.message,true);}
}
function ansichtsfeldAnwenden(feld,wert){if(feld==='camera'){startPerspektive=wert;startPerspektiveFelder(wert);startPerspektiveAnwenden();}else if(feld==='temperatureScale'){temperaturSkala=wert;temperaturVorschau=null;}else if(feld==='humidityScale'||feld==='co2Scale'){const art=feld==='humidityScale'?'humidity':'co2';messwertSkalen[art]=wert;delete messwertVorschau[art];}else if(feld==='skyIconSizes'){himmelsgroessen=wert;himmelsgroessenFelder();}else if(feld==='thermostatLinks'){thermostatLinks=wert;delete $('raum-thermostat-pfad').dataset.raum;}else if(feld==='buildingContext'){umgebungAnwenden(wert);$('umgebung-altstand').hidden=true;render(true);if(view==='overview')scene.reset();return;}render();}
function speichereAnsichtsfeld(feld,roh){
 const wert=ansichtsfeldValidieren(feld,roh,{core:Core,modell:model});
 if(ha){
  if(!model||ansichtProfilRevision===null||ansichtSpeicherung||ansichtBlockiert)throw Error('Ansichtsprofil nicht bereit. Studio neu laden.');
  const requestId=globalThis.crypto?.randomUUID?.()??'ansicht-'+Date.now();
  const timer=setTimeout(()=>{if(ansichtSpeicherung?.requestId===requestId){ansichtSpeicherung=null;ansichtBlockiert=true;ansichtKnopfStatus();ansichtsSpeicherStatus('Keine Speicherbestätigung. Studio neu laden.',true);}},20000);
  ansichtSpeicherung={requestId,timer,feld,wert,profilRevision:ansichtProfilRevision};ansichtKnopfStatus();
  ansichtsSpeicherStatus('Ansicht wird projektweit gespeichert …');
  post('studio-save-view',{requestId,model_revision:studioModelRevision,profile_revision:ansichtProfilRevision,[feld]:wert});
  return;
 }
 const schluessel=feld==='camera'?Core.startPerspektiveSpeicher:feld==='temperatureScale'?skalenSpeicherschluessel:feld==='humidityScale'?messwertSkalenSchluessel.humidity:feld==='co2Scale'?messwertSkalenSchluessel.co2:feld==='skyIconSizes'?himmelsgroessenSchluessel:feld==='buildingContext'?umgebungsSchluessel:null;
 if(!schluessel)throw Error('Thermostatverweise sind nur in Home Assistant verfügbar.');
 localStorage.setItem(schluessel,JSON.stringify(wert));ansichtsfeldAnwenden(feld,wert);ansichtsSpeicherStatus('Ansicht in diesem Browser gespeichert.');
}
$('start-perspektive-speichern').onclick=()=>{try{const modus=$('start-perspektive-modus').value,karte=Object.hasOwn(richtungsWinkel,modus);const p=Core.validiereStartPerspektive({modus:karte?'kompass':modus,winkel:karte?richtungsWinkel[modus]:modus==='standard'?0:$('start-perspektive-winkel').valueAsNumber,neigung:modus==='standard'?36.1:$('start-perspektive-neigung').valueAsNumber});if(!p)throw Error('Winkel 0 bis unter 360°, Neigung 3 bis 89° eingeben.');speichereAnsichtsfeld('camera',p);}catch(fehler){ansichtsSpeicherStatus(fehler.message,true);}};
$('himmelsgroessen-speichern').onclick=()=>{try{speichereAnsichtsfeld('skyIconSizes',{sonne:$('sonnen-symbolgroesse').valueAsNumber,mond:$('mond-symbolgroesse').valueAsNumber});}catch(fehler){ansichtsSpeicherStatus(fehler.message,true);}};
$('raum-thermostat-speichern').onclick=()=>{try{const raum=previewRoom??selectedRoom;if(!raum||!model?.rooms.some(r=>r.id===raum))throw Error('Zuerst einen Raum auswählen.');const pfad=$('raum-thermostat-pfad').value.trim(),neu={...thermostatLinks};if(pfad)neu[raum]=validiereThermostatpfad(pfad);else delete neu[raum];speichereAnsichtsfeld('thermostatLinks',neu);}catch(fehler){ansichtsSpeicherStatus(fehler.message,true);}};
startPerspektiveFelder(startPerspektive);ansichtKnopfStatus();
// Reine Ansichts-Praeferenz: keine Modell- oder HA-Schreibzugriffe.
temperaturSkalaEditor({button:$('temperatur-skala-oeffnen'),dialog:$('temperatur-skala-dialog'),lesen:()=>temperaturSkala,speichern:skala=>speichereAnsichtsfeld('temperatureScale',skala),vorschau:skala=>{temperaturVorschau=skala;render();}});
erstelleMesswertSkalaEditor({dialog:$('messskala-dialog'),knoepfe:{humidity:$('feuchte-skala-oeffnen'),co2:$('co2-skala-oeffnen')},lesen:art=>messwertSkalen[art],speichern:(art,skala)=>speichereAnsichtsfeld(art==='humidity'?'humidityScale':'co2Scale',skala),vorschau:(art,skala)=>{if(skala)messwertVorschau[art]=skala;else delete messwertVorschau[art];render();}});
$('theme').onchange=()=>studioAnzeigeAendern('theme',$('theme').value);
const kontextSpeicherSchluessel='thermobuilder-studio-gebaeudekontext-v1';
let kontextModus='aus',gebaeudeUmgebung=null,umgebungsSchluessel=null,umgebungsAltstand=null;
const umgebungsEditor=erstelleUmgebungsEditor(document,Core);
function umgebungAnwenden(wert){kontextModus=wert.modus;gebaeudeUmgebung=wert.umgebung;$('gebaeudekontext').value=kontextModus;}
function umgebungsEinstellungLaden(projekt,profil){
 // HA's revisioned project profile is authoritative; old browser data is
 // deliberately never inferred to belong to a HA project with overlapping room IDs.
 umgebungsSchluessel=null;umgebungsAltstand=null;$('umgebung-altstand').hidden=true;
 if(ha){
  umgebungAnwenden(sichererGebaeudeKontext(profil?.buildingContext));
  // Existing local environments were scoped only by the first room ID. They
  // are NOT an authority; at most offer a conscious one-time adoption.
  if(profil&&!Object.hasOwn(profil,'buildingContext'))try{
   const alt=localStorage.getItem('thermobuilder-studio-umgebung-v1:'+encodeURIComponent('ha:'+(projekt.rooms[0]?.id??'leer')));
   if(alt){umgebungsAltstand=ansichtsfeldValidieren('buildingContext',JSON.parse(alt));$('umgebung-altstand').hidden=false;}
  }catch{}
  return;
 }
 umgebungsSchluessel='thermobuilder-studio-umgebung-v1:'+encodeURIComponent('lokal:'+(projekt.name??'')+':'+(projekt.rooms[0]?.id??'leer'));
 let wert=standardGebaeudeKontext;
 try{const roh=localStorage.getItem(umgebungsSchluessel);
  if(roh)wert=sichererGebaeudeKontext(JSON.parse(roh));
  else if(localStorage.getItem(kontextSpeicherSchluessel)==='unten')wert={modus:'unten',umgebung:null};
 }catch{}
 umgebungAnwenden(wert);
}
function umgebungSpeichern(modus,umgebung){
 if(!model)throw Error('Zuerst ein Projekt laden.');
 // Visible selection remains the last acknowledged value until the shared
 // storage boundary accepts the new profile. No view or model-side cache write.
 $('gebaeudekontext').value=kontextModus;
 speichereAnsichtsfeld('buildingContext',{modus,umgebung});
}
function umgebungOeffnen(typ){
 if(!model)return;
 const projekt=model,revision=studioModelRevision;
 $('gebaeudekontext').value=kontextModus;
 umgebungsEditor.oeffnen({typ,vorhanden:gebaeudeUmgebung,projekt,uebernehmen:neu=>{
  if(model!==projekt||ha&&studioModelRevision!==revision)throw Error('Projekt wurde geändert. Dialog neu öffnen.');
  umgebungSpeichern(neu.typ,neu);
 },verwerfen:()=>{$('gebaeudekontext').value=kontextModus;}});
}
$('gebaeudekontext').onchange=()=>{const modus=$('gebaeudekontext').value;if(Object.hasOwn(gebaeudeVorlagen,modus)){umgebungOeffnen(modus);return;}try{umgebungSpeichern(modus,gebaeudeUmgebung);}catch(error){$('gebaeudekontext').value=kontextModus;ansichtsSpeicherStatus(error.message,true);}};
$('umgebung-gestalten').onclick=()=>umgebungOeffnen(gebaeudeUmgebung?.typ??'einfamilienhaus');
$('umgebung-altstand').onclick=()=>{if(!umgebungsAltstand||!model)return;const alt=umgebungsAltstand,u=alt.umgebung;
 const beschreibung=u?gebaeudeVorlagen[u.typ].titel+', '+u.geschosse+' Geschosse, '+u.umgebung.length+' Umgebungselemente':alt.modus==='unten'?'Wohnung darunter':'Nur Wohnung';
 if(!confirm('Alte lokale Browser-Einstellung: '+beschreibung+'. Sie war nicht eindeutig projektbezogen. Nur übernehmen, wenn sie zu diesem Projekt gehört. Projektweit in HA speichern?'))return;
 try{umgebungSpeichern(alt.modus,u);}catch(error){ansichtsSpeicherStatus(error.message,true);}
};

function praesentationsStatus(text){$('praesentation').setAttribute('aria-pressed',String(praesentationAktiv));$('praesentation').textContent='Präsentation: '+text;}
function praesentationVerfuegbar(){return praesentationDarfLaufen(ansichtszustand,{detailsOffen:detailsOpen,verborgen:document.hidden,modellVorhanden:!!model,messungVorhanden:!!snapshot,profilBereit:!ha||profileState==='ready'});}
function praesentationEinstellung(aktiv){studioAnzeigeAendern('presentation',aktiv);}
function stoppePraesentation(){praesentationEinstellung(false);synchronisierePraesentation();if(model)render();}
function pausierePraesentation(){if(!praesentationAktiv)return;letztePraesentationEingabe=performance.now();praesentationsStatus('wartet');synchronisierePraesentation();}
function synchronisierePraesentation(){
 const bereit=praesentationVerfuegbar();
 if(!bereit){if(praesentationTimer!==null)clearTimeout(praesentationTimer);praesentationTimer=null;praesentationBereit=false;praesentationsStatus(praesentationAktiv?'wartet':'aus');return;}
 if(!praesentationBereit){praesentationBereit=true;letztePraesentationEingabe=performance.now();praesentationsStatus('wartet');}
 planePraesentation();
}
function planePraesentation(){if(!praesentationVerfuegbar()||praesentationTimer!==null)return;const rest=Math.max(0,PRAESENTATION_WARTEZEIT-(performance.now()-letztePraesentationEingabe));praesentationTimer=setTimeout(()=>{praesentationTimer=null;if(!praesentationVerfuegbar()){synchronisierePraesentation();return;}const abgelaufen=performance.now()-letztePraesentationEingabe>=PRAESENTATION_WARTEZEIT;if(!abgelaufen){planePraesentation();return;}letztePraesentationEingabe=performance.now();const aktiv=naechsteDatenansicht();praesentationsStatus(aktiv?'läuft':'wartet');planePraesentation();},rest);}
function naechsteDatenansicht(){
 if(!praesentationVerfuegbar())return;
 const reihenfolge=['none','temperature','lighting','humidity','co2','energy','openings','ventilation','heat'],zeilen=calcCache.result?.rooms??[];
 const verfuegbar=reihenfolge.filter(stil=>stil==='none'||([...$('overlay').options].some(option=>option.value===stil&&!option.disabled)&&zeilen.some(zeile=>{const messung=studioRoomMetric(zeile,snapshot,stil,model);return ['valid','model'].includes(messung.status)&&Number.isFinite(messung.value);})));
 if(verfuegbar.length<2)return false;const index=verfuegbar.indexOf($('overlay').value);ansichtAktion({typ:'messansicht',overlay:verfuegbar[(index+1)%verfuegbar.length]});render();return true;
}
$('praesentation').onclick=()=>{if(praesentationAktiv){stoppePraesentation();return;}if(view!=='overview'||previewRoom||detailsOpen){status('Präsentation ist in der ungewählten Hausübersicht verfügbar.');return;}praesentationEinstellung(true);pausierePraesentation();render();};
// Jede Benutzereingabe pausiert die Rotation, ohne die aktuelle Ansicht umzuschalten.
for(const eingabe of ['pointerdown','pointermove','wheel','keydown','touchstart','input','change'])document.addEventListener(eingabe,pausierePraesentation,{capture:true,passive:true});
document.addEventListener('visibilitychange',pausierePraesentation);
$('overlay').onchange=()=>{pausierePraesentation();studioAnzeigeAendern('overlay',$('overlay').value);};$('railing-height').onchange=()=>studioAnzeigeAendern('railing',$('railing-height').value);$('innenwand-deckkraft').onchange=()=>studioAnzeigeAendern('wallOpacity',Number($('innenwand-deckkraft').value));$('innentuer-deckkraft').onchange=()=>studioAnzeigeAendern('doorOpacity',Number($('innentuer-deckkraft').value));
$('fit').onclick=()=>{if(!model)return;if(view==='room'&&selectedRoom){scene.focusRoom(selectedRoom);status('Aktueller Raum an sichtbaren Bildbereich angepasst.');}else{scene.reset();status('Gesamtes Modell an sichtbaren Bildbereich angepasst.');}};
$('toggle-import-issues').onclick=()=>studioAnzeigeAendern('importMarkers',!showImportIssues);
$('edit-import-focus').onclick=guard(()=>editImportTarget(selectedImportIssue));
function submitMetadata(patch){if(!model||metadataPending||profilePending||roomBindingPending||nominalPending||nominalBlocked)throw Error('Bitte die aktuelle Speicherung abwarten.');if(patch.op==='rename'){patch.value=patch.value.trim();if(!patch.value||patch.value.length>120||/[\x00-\x1f]/.test(patch.value))throw Error('Bitte einen gültigen Projektnamen eingeben.');if(patch.value===model.name){$('rename-dialog').close();return;}}
 if(ha){if(!real)throw Error('Kein gespeicherter HA-Grundriss.');const requestId=globalThis.crypto?.randomUUID?.()??('meta-'+Date.now()+'-'+Math.random().toString(36).slice(2));const timer=setTimeout(()=>{if(metadataPending?.requestId===requestId){if(patch.op==='review_import')reviewFeedback('Keine Speicherbestätigung von HA. Bitte Studio neu laden; bei einem HA-Update Core-Neustart prüfen.','bad');metadataPending=null;nominalBlocked=true;$('rename-save').disabled=false;$('rename-status').textContent='Speicherbestätigung fehlt. Studio neu laden.';status('Speicherbestätigung fehlt. Studio neu laden.','bad');render();}},20000);metadataPending={requestId,patch,timer};if(patch.op==='review_import')reviewFeedback('Prüfstatus wird in HA gespeichert …','pending');$('rename-save').disabled=true;post('studio-model-meta',{requestId,patch,revision:studioModelRevision});render();return;}
 const next=structuredClone(model);if(patch.op==='rename')next.name=patch.value;else if(patch.op==='rename_component'){const item=next.components.find(c=>c.id===patch.value.id);if(!item)throw Error('Objekt nicht gefunden.');if(patch.value.name)item.name=patch.value.name;else delete item.name;}else {const i=next.geometryImportIssues?.find(i=>i.id===patch.value&&i.severity==='warning');if(!i)throw Error('Prüfhinweis nicht mehr vorhanden.');i.severity='info';if(i.message.length<=391)i.message='Geprüft: '+i.message;selectedImportIssue=null;reviewFeedback('Geprüft. Änderung in lokaler Arbeitskopie; Plan sichern.','good');}validateModel(next,Core,LiveData);model=next;$('rename-dialog').close();render();status('Änderung in der lokalen Arbeitskopie. Plan sichern für dauerhafte JSON-Datei.','good');}
$('project-rename').onclick=guard(()=>{if(!model||metadataPending)return;$('rename-input').value=model.name??'';$('rename-status').textContent='Der Geometrie- und Wärmedatenstatus bleibt unverändert.';$('rename-dialog').showModal();});$('rename-close').onclick=()=>{if(!metadataPending)$('rename-dialog').close();};$('rename-save').onclick=guard(()=>submitMetadata({op:'rename',value:$('rename-input').value}));$('confirm-import-review').onclick=()=>{try{if(selectedImportIssue)submitMetadata({op:'review_import',value:selectedImportIssue});}catch(error){reviewFeedback(error.message,'bad');status(error.message,'bad');}};
$('clear-import-focus').onclick=()=>{selectedImportIssue=null;render();};
function ansichtTaste(){$('exterior').textContent=interiorMode==='auto'?'Auto · Innen/Außen':interiorMode==='innen'?'Innen':'Außen';$('exterior').setAttribute('aria-pressed',String(interiorMode==='aussen'));$('exterior').title='Automatisch mit Zoom oder Raumfokus; klicken für Innen, Außen oder Auto';}
 $('exterior').onclick=()=>{ansichtAktion({typ:'schnitt'});ansichtTaste();render();};ansichtTaste();
$('history-import').onclick=()=>$('history-file').click();
$('history-file').onchange=guard(async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!model||f.size>8500000)throw Error('Kein Grundriss oder Verlaufsdatei zu groß.');const data=JSON.parse(await f.text());if(data.format!=='thermobuilder-studio-history'||data.version!==1||data.project!==await projectKey(model))throw Error('Verlauf gehört nicht zu diesem Grundriss.');if(data.history?.source==='demo'&&real)throw Error('Demo-Verlauf darf nicht auf echte HA-Daten angewendet werden.');setHistory(data.history);status('Passendes Archiv geladen. Nur Wiedergabe.','good');});
$('export-history').onclick=guard(async()=>{if(!model||!history)return;const data={format:'thermobuilder-studio-history',version:1,project:await projectKey(model),history};const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ThermoBuilder_Studio_Verlauf.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});
function activateBindings(next){grafikVerlaufZuruecksetzen();bindings=structuredClone(next??{});history=null;liveEvents=[];liveSamples=[];timeline.setHistory(null);live=null;}
function bindingProfileInfo(message=null){if(!ha){$('binding-profile-info').textContent=message??(profileSaved?'Lokaler Geräteplan geladen. Nur ausdrückliches Speichern ist dauerhaft.':'Lokal planen, ohne Sensoren oder Messdaten zuzuordnen.');$('save-binding-profile').hidden=false;$('save-binding-profile').disabled=profilePending||!localLayoutKey;$('apply-bindings').disabled=profilePending;return;}$('binding-profile-info').textContent=message??(profileSupported?(profileSaved?'Gespeichertes HA-Profil geladen. Änderungen nur nach ausdrücklichem Speichern dauerhaft.':'Noch kein Profil gespeichert. Neue Sensorfunktionen sind standardmäßig nicht vorgesehen.'):'Nur Sitzung: HA-Profil derzeit nicht verfügbar.');$('save-binding-profile').classList.add('primary');$('apply-bindings').classList.remove('primary');$('apply-bindings').textContent='Nur für diese Sitzung übernehmen';$('save-binding-profile').textContent='Dauerhaft in HA speichern';$('save-binding-profile').hidden=!profileSupported;$('save-binding-profile').disabled=profilePending;$('apply-bindings').disabled=profilePending;}
// Direct close avoids blocked form submission in HA's sandbox and invalid draft fields.
for(const [button,dialog] of [['close-bindings','bindings-dialog'],['close-drafts','drafts-dialog'],['close-import','import-dialog']])$(button).onclick=()=>$(dialog).close('cancel');
function showBindings(vorbelegterEntwurf=null){const bindingModel=model,bindingProfile=bindings;bindingProfileInfo();
 const bestandsmarker=new Map((ha?bindingProfile?.markers??[]:[]).map(d=>[d.id,d]));
 const positionUnveraendert=d=>markerPositionUnveraendert(d,bestandsmarker.get(d.id));
 const host=$('binding-fields');host.replaceChildren();
 if(roomBindingPending||nominalPending||metadataPending){status('Projekt oder Sensorzuordnung wird noch gespeichert.');return;}const add=(parent,label,options,value,change,area='')=>{const l=document.createElement('label'),s=document.createElement('select'),none=document.createElement('option');l.textContent=label;none.value='';none.textContent='Nicht zugeordnet';s.append(none);const actualEntities=options.some(q=>q.domain),used=actualEntities?usedEntityIds(model,draft):new Set(),groups=new Map();for(const q of options){const o=document.createElement('option');o.value=q.id;o.textContent=q.name+' · '+q.id;if(!actualEntities){s.append(o);continue;}const key=q.id===value?'Aktuell zugeordnet':used.has(q.id)?'Bereits anderswo verwendet':area&&q.areaId===area?'Passender HA-Bereich':'Weitere freie Entitäten';if(!groups.has(key)){const g=document.createElement('optgroup');g.label=key;groups.set(key,g);}groups.get(key).append(o);}for(const key of ['Aktuell zugeordnet','Passender HA-Bereich','Weitere freie Entitäten','Bereits anderswo verwendet'])if(groups.has(key))s.append(groups.get(key));if(value&&!options.some(q=>q.id===value)){const missing=document.createElement('option');missing.value=value;missing.textContent=value+' (nicht im Katalog)';s.append(missing);}s.value=value||'';s.onchange=()=>change(s.value);l.append(s);parent.append(l);};
 const draft=structuredClone(vorbelegterEntwurf??bindings),grid=document.createElement('div');draft.co2??={};draft.energy??={};draft.energyCounters??={};draft.devices??=[];draft.consumers??=[];draft.markers??=[];if(ha)draft.customMeasurements??=[];grid.className='binding-grid';const initialDraft=vorbelegterEntwurf?null:JSON.stringify(draft),section=(title,open=false)=>{const d=document.createElement('details'),sum=document.createElement('summary'),box=document.createElement('div');d.className='binding-section';d.open=open;sum.textContent=title;box.className='binding-section-body';d.append(sum,box);host.append(d);return box;};const roomBox=section('Räume · Klima, Heizkörper, Fenster und Lüftung',true),energyBox=section('Energie · Leistung und Zähler'),weatherBox=section('Wetter und Sonnenstand'),devicesBox=section('Geräteaktivität · Licht, Kontakte, Lüftung, Zeitpläne und Automationen'),consumptionBox=section('Einzelverbraucher'),positionBox=section('Gerätepositionen im Grundriss',!ha);energyBox.append(grid);if(ha){const freieMessrollenBox=section('Freie Messrollen');zeigeMessrollenEditor(freieMessrollenBox,draft,model,catalog);}
 for(const r of model.rooms.filter(r=>!Core.isSpecial(r))){const card=document.createElement('div');card.className='binding-room';const head=document.createElement('div'),label=document.createElement('strong'),button=document.createElement('button');const entries=roomObjectEntries(r.id,draft),counts=entries.summary;label.textContent=r.name+' · '+counts.assigned+' zugeordnet / '+counts.missing+' offen / '+counts.notIntended+' nicht vorgesehen';button.type='button';button.className='button';button.textContent='Raumzuordnung öffnen';button.onclick=()=>{if(JSON.stringify(draft)!==initialDraft){bindingProfileInfo('Bitte Änderungen zuerst speichern oder verwerfen.');return;}$('bindings-dialog').close();selectRoom(r.id);};head.append(label,button);card.append(head);const objectList=document.createElement('div');objectList.className='binding-object-list';for(const [id,name] of entries.objects){const item=document.createElement('button');item.type='button';item.className='button';item.dataset.bindingObject=id;item.dataset.bindingRoom=r.id;const objectSlots=entries.rollenNachObjekt.get(id),counts=entries.countsNachObjekt.get(id);item.textContent=(id===r.id?'Raumklima':name)+' · '+counts.assigned+' zugeordnet / '+counts.missing+' offen / '+counts.notIntended+' nicht vorgesehen';for(const slot of objectSlots.filter(slot=>slot.current)){const detail=document.createElement('small');detail.textContent=slot.label+': '+(catalog.find(entry=>entry.id===slot.current)?.name??slot.current);item.append(detail);}item.onclick=()=>{if(JSON.stringify(draft)!==initialDraft){bindingProfileInfo('Bitte Änderungen zuerst speichern oder verwerfen.');return;}$('bindings-dialog').close();selectRoomObject(r.id,id);};objectList.append(item);}card.append(objectList);add(card,'CO₂',catalog.filter(q=>q.domain==='sensor'&&(q.unit==='ppm'||q.deviceClass==='carbon_dioxide')),draft.co2[r.id],v=>draft.co2[r.id]=v,matchingArea(r,roomAreas));roomBox.append(card);}
 for(const [k,l] of Object.entries({solarW:'PV-Erzeugung',gridW:'Netz (+ Bezug / − Einspeisung)',batteryW:'Akku (+ Entladung / − Ladung)',houseW:'Hausverbrauch',priceEurKWh:'Strompreis'}))add(grid,l,catalog.filter(q=>k==='priceEurKWh'?q.domain==='sensor'&&/kWh/i.test(q.unit):compatible({kind:'power'},q)),draft.energy[k],v=>draft.energy[k]=v);
 const heading=document.createElement('p');heading.className='td-caption';heading.textContent='Energiezähler (kWh) – optional. Kumulative, richtungsgetrennte Zähler haben Vorrang. Ohne Zähler wird der Verbrauch aus Watt berechnet.';energyBox.append(heading);
 const counterGrid=document.createElement('div');counterGrid.className='binding-grid';energyBox.append(counterGrid);
 for(const [k,l] of Object.entries({solarKWh:'PV-Ertrag',houseKWh:'Hausverbrauch',gridImportKWh:'Netzbezug',gridExportKWh:'Einspeisung',batteryDischargeKWh:'Akku-Entladung',batteryChargeKWh:'Akku-Ladung'}))add(counterGrid,l+' – Energiezähler',catalog.filter(q=>compatible({kind:'energy'},q)),draft.energyCounters[k],v=>draft.energyCounters[k]=v);
 const wetterElement=(typ,inhalt,klasse)=>{const element=document.createElement(typ);element.textContent=inhalt;element.className=klasse;return element;};const aussenQuelle=aussenMessstatus(model,meta.mode==='live'?snapshot:null);const aussenHinweis=wetterElement('p',model.outsideSensor?'Außentemperatur (HA): '+aussenQuelle.kurz+' · '+aussenQuelle.hinweis:'Außentemperatur (HA): keine Entität zugeordnet','td-caption');const aussenEditor=wetterElement('button','Außentemperatur im Layout einstellen','button');aussenEditor.id='aussen-layout-oeffnen';aussenEditor.type='button';aussenEditor.onclick=()=>{if(JSON.stringify(draft)!==initialDraft){bindingProfileInfo('Bitte Änderungen zuerst speichern oder verwerfen.');return;}try{sessionStorage.setItem('thermobuilder-layout-ziel','thermo-global');}catch{}$('bindings-dialog').close();$('editor').click();};const aussenErklaerung=wetterElement('p','Im Layout unter Thermo · Globale Thermo-Einstellungen: Außen Ist (manuell), HA Außentemperatur (Live-Sensor oder Wetterentität) und Außen Norm (Auslegung) bleiben getrennt.','td-caption');weatherBox.append(aussenHinweis,aussenEditor,aussenErklaerung);const wetterHinweis=document.createElement('p');wetterHinweis.textContent='Für Tageslauf: HA-Wetterentität und Sonnenstand ausdrücklich auswählen. Die Wetterentität ersetzt nie automatisch die globale Thermo-Quelle. Soll die Wettertemperatur für Wärmeberechnung und Anzeige verwendet werden, wähle dieselbe Entität ausdrücklich im Layout als HA Außentemperatur. Geografisch Nord im Layout festlegen; ohne vollständige Sonnenrichtung bleibt das Licht diffus.';weatherBox.append(wetterHinweis);add(weatherBox,'Wetterentität (HA)',catalog.filter(q=>q.domain==='weather'),draft.weather,v=>draft.weather=v);add(weatherBox,'Sonnenstand (HA)',catalog.filter(q=>q.domain==='sun'),draft.sun,v=>draft.sun=v);
 const devices=document.createElement('div');devicesBox.append(devices);function rows(){devices.replaceChildren();for(const [i,d] of draft.devices.entries()){const row=document.createElement('div');row.className='binding-device-row';add(row,'Raum',model.rooms.map(r=>({id:r.id,name:r.name})),d.room,v=>d.room=v);add(row,'Gerät',catalog.filter(q=>['light','cover','climate','fan','switch','binary_sensor','sensor','schedule','automation'].includes(q.domain)),d.entity,v=>{const q=catalog.find(e=>e.id===v);d.entity=v;d.kind=q?.domain==='binary_sensor'?(q.deviceClass==='window'?'window':q.deviceClass==='door'?'door':q.deviceClass==='opening'?'contact':'binary_sensor'):q?.domain;d.label=q?.name;});const b=document.createElement('button');b.type='button';b.textContent='Entfernen';b.onclick=()=>{draft.devices.splice(i,1);rows();};row.append(b);devices.append(row);}const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Gerät hinzufügen';b.disabled=draft.devices.length>=100;b.onclick=()=>{draft.devices.push({room:model.rooms[0]?.id});rows();};devices.append(b);}rows();
 const consumerBox=document.createElement('div');consumerBox.className='binding-consumers';consumptionBox.append(consumerBox);
 const powerOptions=catalog.filter(q=>compatible({kind:'power'},q)),counterOptions=catalog.filter(q=>compatible({kind:'energy'},q));
 const rooms=model.rooms.filter(r=>!Core.isSpecial(r)).map(r=>({id:r.id,name:r.name}));
 const drawConsumers=()=>{consumerBox.replaceChildren();const h=document.createElement('h3');h.textContent='Einzelne Verbraucher';consumerBox.append(h);const info=document.createElement('p');info.className='td-caption';info.textContent='Ordne Geräte einem Raum zu. W oder kWh reicht; bei beidem hat der Zähler Vorrang. Verbrauchswerte werden nicht zum Hauszähler addiert.';consumerBox.append(info);
 for(const [i,d] of draft.consumers.entries()){const row=document.createElement('div');row.className='binding-consumer-row';const l=document.createElement('label'),name=document.createElement('input');l.textContent='Gerätename';name.type='text';name.maxLength=120;name.value=d.label??'';name.placeholder='z. B. Fernseher';name.oninput=()=>d.label=name.value;l.append(name);row.append(l);
 add(row,'Raum',rooms,d.room,v=>d.room=v);add(row,'Leistung (W/kW)',powerOptions,d.power,v=>d.power=v);add(row,'Energie (kWh)',counterOptions,d.counter,v=>d.counter=v);
 const remove=document.createElement('button');remove.type='button';remove.className='button';remove.textContent='Entfernen';remove.onclick=()=>{draft.consumers.splice(i,1);drawConsumers();};row.append(remove);consumerBox.append(row);}
 const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Verbraucher hinzufügen';b.disabled=draft.consumers.length>=40||!rooms.length;b.onclick=()=>{const id='load-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');draft.consumers.push({id,room:rooms[0].id,label:'',power:'',counter:''});drawConsumers();};consumerBox.append(b);};drawConsumers();
 if(!ha)for(const child of host.children)if(!child.contains(positionBox))child.hidden=true;
 const markerBox=document.createElement('div');markerBox.className='binding-consumers';positionBox.append(markerBox);
 function drawMarkers(){markerBox.replaceChildren();const h=document.createElement('h3');h.textContent='Gerätepositionen im Grundriss';markerBox.append(h);
 const hint=document.createElement('p');hint.className='td-caption';hint.textContent='Objekte mit oder ohne Sensor platzieren. Auf die Raumskizze klicken oder X/Y/H in Zentimetern eingeben. Gelb = noch nicht verknüpft; Rot = offline. Keine Gerätesteuerung.';markerBox.append(hint);
 for(const [i,d] of draft.markers.entries()){
   const row=document.createElement('div');row.className='binding-marker-row';const top=document.createElement('div');top.className='binding-consumer-row';row.append(top);
   const nameLabel=document.createElement('label'),name=document.createElement('input');nameLabel.textContent='Objektname';name.type='text';name.maxLength=120;name.value=d.label??'';name.oninput=()=>d.label=name.value;nameLabel.append(name);top.append(nameLabel);
   add(top,'Raum',rooms,d.room,v=>{if(!v)return;d.room=v;d.consumer='';d.entity='';delete d.coverOpenings;d.positionCm=defaultMarkerPosition(model.rooms.find(r=>r.id===v),Core,d.kind);drawMarkers();});
   add(top,'Objektart',Object.entries(markerKinds).map(([id,name])=>({id,name})),d.kind,v=>{if(!v)return;d.kind=v;d.entity='';d.consumer='';delete d.coverOpenings;drawMarkers();});
   if(ha&&d.kind==='consumer')add(top,'Einzelverbraucher',draft.consumers.filter(c=>c.room===d.room).map(c=>({id:c.id,name:c.label||'Verbraucher'})),d.consumer,v=>d.consumer=v);
   else if(ha)add(top,'HA-Entität (optional)',catalog.filter(q=>q.domain===haGeraeteDomaene(d.kind)),d.entity,v=>d.entity=v);
   if(d.kind==='cover'){const choices=coverChoices(model,d.room);add(top,'Fenster / Fenstergruppe',choices,d.coverOpenings?JSON.stringify([...d.coverOpenings].sort()):'',v=>{if(v)d.coverOpenings=JSON.parse(v);else delete d.coverOpenings;});}
   const r=model.rooms.find(r=>r.id===d.room);if(!r)continue;const g=Core.geometry(r),[x,y,x2,y2]=g.bbox,ww=Math.max(.01,x2-x),hh=Math.max(.01,y2-y),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.classList.add('marker-picker');svg.setAttribute('viewBox',[-.08,-.08,ww+.16,hh+.16].join(' '));svg.setAttribute('role','img');svg.setAttribute('aria-label','Raumskizze: Geräteposition wählen');
   const shape=(tag,a)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);svg.append(n);return n;};
   if(r.points)shape('polygon',{points:r.points.map(p=>[p[0]-x,p[1]-y].join(',')).join(' '),fill:'#1b5864',stroke:'#76d8e3','stroke-width':.025});else for(const c of g.cells)shape('rect',{x:c[0]-x,y:c[1]-y,width:c[2],height:c[3],fill:'#1b5864',stroke:'#76d8e3','stroke-width':.015});
   const circle=shape('circle',{r:Math.max(.05,Math.min(ww,hh)*.035),fill:'#ffde73',stroke:'#101b28','stroke-width':.025}),fields=document.createElement('div');fields.className='marker-coordinates';const note=document.createElement('small');note.className='td-caption';
   const inputs=['X [cm]','Y [cm]','Höhe [cm]'].map((l,k)=>{const label=document.createElement('label'),inp=document.createElement('input');label.textContent=l;inp.type='number';inp.step='1';inp.min='0';inp.max='100000';inp.value=d.positionCm?.[k]??0;inp.onchange=()=>{d.positionCm??=[0,0,0];d.positionCm[k]=Number(inp.value);update();};label.append(inp);fields.append(label);return inp;});
   function update(){const valid=markerPosition(r,d.positionCm);circle.setAttribute('cx',(d.positionCm?.[0]??0)/100);circle.setAttribute('cy',(d.positionCm?.[1]??0)/100);circle.setAttribute('fill',valid?'#ffde73':'#ff657b');circle.style.display=valid?'':'none';note.textContent=valid?'Position innerhalb der lichten Raumfläche.':positionUnveraendert(d)?'Bestandsposition außerhalb des Raums – bitte korrigieren. Andere Zuordnungen können gespeichert werden.':'Position außerhalb der Raumfläche oder Raumhöhe – korrigieren.';note.classList.toggle('marker-invalid',!valid);row.dataset.valid=String(!!valid);for(let k=0;k<3;k++)inputs[k].value=d.positionCm?.[k]??0;}
   svg.addEventListener('click',e=>{const matrix=svg.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),cm=[Math.round(p.x*100),Math.round(p.y*100),d.positionCm?.[2]??0];if(!markerPosition(r,cm)){note.textContent='Außerhalb des Raums – Position nicht übernommen.';note.classList.add('marker-invalid');return;}d.positionCm=cm;update();});update();
   row.append(svg,fields,note);const del=document.createElement('button');del.type='button';del.className='button';del.textContent='Objekt entfernen';del.onclick=()=>{draft.markers.splice(i,1);drawMarkers();};row.append(del);markerBox.append(row);
 }
 const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Geräteobjekt platzieren';b.disabled=draft.markers.length>=80||!rooms.length;b.onclick=()=>{const r=model.rooms.find(r=>r.id===rooms[0].id),id='marker-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');draft.markers.push({id,room:r.id,kind:'light',label:'Leuchte',entity:'',consumer:'',positionCm:defaultMarkerPosition(r,Core,'light')});drawMarkers();};markerBox.append(b);
 }drawMarkers();
 const checkedDraft=()=>{if(model!==bindingModel||ha&&bindings!==bindingProfile)throw Error('Grundriss hat sich geändert. Dialog bitte neu öffnen.');validateCoverMarkers(model,draft.markers);if(ha)draft.customMeasurements=validiereFreieMessrollen(draft.customMeasurements,model);const selected=Object.values(draft.energyCounters).filter(Boolean);if(new Set(selected).size!==selected.length)throw Error('Jeder Energiezähler darf nur einer Energieflussrichtung zugeordnet werden.');if(!einzelverbraucherSensorenEindeutig(draft.consumers.map(d=>[d.power,d.counter])))throw Error('Ein Energie- oder Leistungssensor darf nur einem Einzelverbraucher zugeordnet werden.');if(draft.consumers.some(d=>!rooms.some(r=>r.id===d.room)||!d.label?.trim()||(!d.power&&!d.counter)))throw Error('Verbraucher: Bitte Namen, Raum und mindestens einen Sensor angeben.');const markerEntities=draft.markers.map(m=>m.entity).filter(Boolean),markerConsumers=draft.markers.map(m=>m.consumer).filter(Boolean);if(new Set(markerEntities).size!==markerEntities.length||new Set(markerConsumers).size!==markerConsumers.length)throw Error('Ein Gerät oder Verbraucher darf nur einmal platziert sein.');for(const m of draft.markers){if(!m.label?.trim()||(!markerPosition(model.rooms.find(r=>r.id===m.room),m.positionCm)&&!positionUnveraendert(m)))throw Error('Gerätepositionen prüfen: Name und Position im Raum erforderlich.');if(m.entity&&draft.devices.some(d=>d.entity===m.entity&&d.room!==m.room))throw Error('Entität ist einem anderen Raum zugeordnet.');if(m.consumer&&!draft.consumers.some(c=>c.id===m.consumer&&c.room===m.room))throw Error('Einzelverbraucher fehlt im Raum.');}return draft;};
 const apply=async save=>{try{if(ha&&nominalPending)throw Error('Bitte die HA-Nenndaten-Speicherung abwarten.');const next=checkedDraft();if(!ha){const m=model,gen=localGeneration;if(save){if(!localLayoutKey||profilePending)return;profilePending=true;bindingProfileInfo('Geräteplan wird lokal gespeichert …');const data=await encodeMarkerLayout(m,next.markers,Core);if(model!==m||gen!==localGeneration)return;localStorage.setItem(localLayoutKey,JSON.stringify(data));profileSaved=true;}bindings={markers:structuredClone(next.markers)};localMarkers=bindings.markers;$('bindings-dialog').close();ansichtAktion({typ:'messansicht',overlay:'objects'});navigate('overview');status(save?'Geräteplan privat im Browser gespeichert. Kein HA-Zugriff.':'Geräteplanung nur für diese Sitzung übernommen.','good');return;}if(save){if(!profileSupported||profilePending)return;profilePending=true;bindingProfileInfo('Profil wird in HA gespeichert …');post('studio-save-profile',{bindings:next});return;}activateBindings(next);post('studio-bindings',{bindings});$('bindings-dialog').close();status('Nur für diese Sitzung übernommen. Beim Wechsel des Dashboards gehen diese Änderungen verloren. Für dauerhafte Zuordnung in HA speichern.');}catch(error){if(!ha)profilePending=false;bindingProfileInfo(error.message);}finally{if(!ha){profilePending=false;$('save-binding-profile').disabled=!localLayoutKey;$('apply-bindings').disabled=false;}}};
 const file=$('marker-layout-file'),m=model;
 $('marker-layout-export').onclick=async()=>{try{const data=await encodeMarkerLayout(m,checkedDraft().markers,Core);if(model!==m||!$('bindings-dialog').open)return;downloadPlan(data,'ThermoBuilder_Geraeteplan.json');bindingProfileInfo('Positionsdatei exportiert. Keine HA-Zuordnungen oder Messwerte enthalten.');}catch(error){bindingProfileInfo(error.message);}};
 $('marker-layout-import').onclick=()=>file.click();
 file.onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>100000)throw Error('Geräteplan zu groß.');const incoming=await decodeMarkerLayout(m,JSON.parse(await f.text()),Core);if(model!==m||!$('bindings-dialog').open)return;const entfernteOeffnungen=incoming.filter(d=>d.coverOpenings===null&&draft.markers.some(m=>m.id===d.id&&m.coverOpenings?.length)).length;const merged=mergeMarkerLayout(draft.markers,incoming);validateCoverMarkers(m,merged);draft.markers=merged;drawMarkers();bindingProfileInfo(incoming.length+' Geräte aus Datei im Dialogentwurf. '+(entfernteOeffnungen?entfernteOeffnungen+' Rollladen-Öffnungszuordnung(en) ausdrücklich entfernt. ':'')+'Bestehende HA-Zuordnungen bleiben erhalten. Erst Übernehmen oder Speichern wendet an.');}catch(error){bindingProfileInfo(error.message);}};
 if(ha){const transferBox=section('Privates HA-Zuordnungsprofil',!!vorbelegterEntwurf);zeigeProfilTransfer(transferBox,{modell:bindingModel,entwurf:draft,pruefen:checkedDraft,aktuell:()=>model===bindingModel&&bindings===bindingProfile&&$('bindings-dialog').open,download:downloadPlan,hinweis:bindingProfileInfo,katalog:catalog,uebernehmen:neu=>{$('bindings-dialog').close();showBindings(neu);bindingProfileInfo('Ausgewählte Gruppen nur im Dialogentwurf. Erst In HA speichern übernimmt dauerhaft.');}});}
 $('apply-bindings').onclick=()=>apply(false);$('save-binding-profile').onclick=()=>apply(true);$('bindings-dialog').showModal();
}
if(ha){
 for(const id of ['open-model','current-project','demo-project','drafts-open'])$(id).hidden=true;
 for(const id of ['ha-config','ha-history'])$(id).hidden=false;
 const historyButton=document.createElement('button');historyButton.type='button';historyButton.id='timeline-ha-history';historyButton.textContent='24h aus HA laden';historyButton.title='Verlauf der zugeordneten Sensoren manuell aktualisieren';historyButton.onclick=()=>$('ha-history').click();$('timeline-host').querySelector('.tb-timeline header').insertBefore(historyButton,$('timeline-host').querySelector('.tb-timeline-live'));
 $('ha-config').onclick=()=>model&&showBindings();$('ha-history').onclick=()=>{if(model&&!grafikAnfrage){status('24-Stunden-Verlauf wird aus dem HA-Recorder geladen …');post('studio-history');}};
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.thermobuilder!==true)return;const d=e.data;try{
 if(d.type==='studio-himmelsort'){himmelsOrt=validiereHimmelsOrt(d.ort);render();}
 if(d.type==='studio-view-saved'&&ansichtSpeicherung?.requestId===d.requestId){const erwartet=ansichtSpeicherung;clearTimeout(erwartet.timer);ansichtSpeicherung=null;if(!ansichtsAckGueltig(d,erwartet,{core:Core,modell:model,revision:studioModelRevision})){ansichtBlockiert=true;ansichtKnopfStatus();ansichtsSpeicherStatus('Speicherbestätigung nicht eindeutig. Studio neu laden.',true);}else{ansichtProfilRevision=d.revision;ansichtBlockiert=false;ansichtKnopfStatus();if(erwartet.feld!=='studioDisplay')ansichtsfeldAnwenden(erwartet.feld,erwartet.wert);ansichtsSpeicherStatus('Ansicht projektweit in HA gespeichert.');studioAnzeigeSpeichern();}}
 if(d.type==='studio-view-error'&&ansichtSpeicherung?.requestId===d.requestId){clearTimeout(ansichtSpeicherung.timer);ansichtSpeicherung=null;ansichtBlockiert=true;ansichtKnopfStatus();ansichtsSpeicherStatus(d.message??'Ansicht nicht gespeichert. Studio neu laden.',true);}
 if(d.type==='studio-model'){if(ansichtSpeicherung){clearTimeout(ansichtSpeicherung.timer);ansichtSpeicherung=null;}ansichtBlockiert=false;studioAnzeigePending=false;const profil=d.view_profile,daten=haAnsichtsdaten(profil,Core,d.model);ansichtProfilRevision=daten.revision;studioAnzeige=daten.studioDisplay;studioAnzeigeFelderAnwenden();
  // New authoritative profile invalidates every draft and every preference from the prior model.
  for(const id of ['temperatur-skala-dialog','messskala-dialog'])if($(id).open)$(id).close();temperaturVorschau=null;delete messwertVorschau.humidity;delete messwertVorschau.co2;
  startPerspektive=daten.camera;startPerspektiveFelder(startPerspektive);temperaturSkala=daten.temperatureScale;messwertSkalen.humidity=daten.humidityScale;messwertSkalen.co2=daten.co2Scale;himmelsgroessen=daten.skyIconSizes;himmelsgroessenFelder();thermostatLinks=daten.thermostatLinks;delete $('raum-thermostat-pfad').dataset.raum;
  ansichtKnopfStatus();studioModelRevision=d.revision;roomBindingPending=null;roomBindingUI.clear();if(d.model)setModel(d.model,{isReal:true,ansichtsProfil:ansichtProfilRevision===null?null:profil});else status('Noch kein gespeichertes HA-Projekt. Bitte zuerst im Plan-Editor speichern.');}
 if(d.type==='studio-profile'&&model){$('ha-config').disabled=false;profileState=d.supported===true?'ready':'error';profileSupported=d.supported===true;profileSaved=!!d.bindings;activateBindings(d.bindings??(d.supported===true?sensorVorgabenOptional():{}));bindingProfileInfo();if(profileSaved)status('Gespeichertes HA-Zuordnungsprofil geladen.','good');render();}
 if(d.type==='studio-profile-saved'&&model){const draft=roomBindingUI.get(selectedRoom);if(draft)delete draft.nameDraft;for(const state of roomBindingUI.values())if(state.sourceSavePending){state.sourceDirty=false;state.sourceSavePending=false;state.sourceKey=undefined;}profilePending=false;profileState='ready';profileSupported=true;profileSaved=true;if(d.unchanged===true)bindings=structuredClone(d.bindings??{});else activateBindings(d.bindings);bindingProfileInfo();$('bindings-dialog').close();render();status(d.unchanged===true?'Zuordnungen bereits unverändert gespeichert.':'Zuordnungen dauerhaft im privaten HA-Profil gespeichert. Keine Gerätesteuerung.','good');}
 if(d.type==='studio-profile-error'){for(const state of roomBindingUI.values())state.sourceSavePending=false;profilePending=false;render();bindingProfileInfo(d.message??'Profil konnte nicht gespeichert werden.');status(d.message??'Profil nicht gespeichert.','bad');}
 if(d.type==='studio-measurement-preview'){for(const state of roomBindingUI.values()){if(state.measurementRequest?.requestId!==d.requestId||state.measurementRequest.key!==d.key||state.measurementRequest.entity!==d.entity)continue;delete state.measurementRequest;state.measurementPreview={key:d.key,entity:d.entity,attributes:Array.isArray(d.attributes)?d.attributes:[],available:d.available===true};$('room-bindings').dataset.key='';renderRoomBindings();break;}}
 if(d.type==='studio-catalog'){catalog=Array.isArray(d.entities)?d.entities:[];roomAreas=Array.isArray(d.areas)?d.areas:[];registryAvailable=d.registryAvailable===true;roomLabels=Array.isArray(d.labels)?d.labels:[];registryDevices=Array.isArray(d.devices)?d.devices:[];labelRegistryAvailable=d.labelRegistryAvailable===true;renderRoomBindings();}
  if(d.type==='studio-catalog-status'&&Array.isArray(d.updates)){const statuses=new Map(d.updates);catalog=catalog.map(entry=>statuses.has(entry.id)?{...entry,availability:statuses.get(entry.id)}:entry);renderRoomBindings();}
 if(d.type==='studio-model-meta-saved'&&metadataPending?.requestId===d.requestId){validateModel(d.model,Core,LiveData);const op=metadataPending.patch.op;if(op==='rename_component'){const draft=roomBindingUI.get(selectedRoom);if(draft)delete draft.nameDraft;}clearTimeout(metadataPending.timer);metadataPending=null;model=d.model;studioModelRevision=d.revision;$('rename-save').disabled=false;if(op==='review_import'){selectedImportIssue=null;const remaining=offeneImportPruefpunkte(model,Core).length;reviewFeedback('Dauerhaft in HA als geprüft gespeichert. '+remaining+' offene Prüfpunkte.','good');}if($('rename-dialog').open)$('rename-dialog').close();render();status(op==='rename'?'Projektname dauerhaft in HA gespeichert.':op==='rename_component'?'Objektname dauerhaft in HA gespeichert.':'Importhinweis dauerhaft als geprüft gespeichert.','good');}
 if(d.type==='studio-model-meta-error'&&metadataPending?.requestId===d.requestId){clearTimeout(metadataPending.timer);if(metadataPending.patch.op==='review_import')reviewFeedback('Nicht gespeichert: '+d.message+' · Nach HA-Update Core-Neustart prüfen.','bad');metadataPending=null;$('rename-save').disabled=false;$('rename-status').textContent=d.message;render();status(d.message,'bad');}
 if(d.type==='studio-room-binding-saved'&&roomBindingPending?.requestId===d.requestId){validateModel(d.model,Core,LiveData);model=d.model;studioModelRevision=d.revision;roomBindingPending=null;const roomDraft=roomBindingUI.get(selectedRoom);if(roomDraft){delete roomDraft.deviceSelection;delete roomDraft.deviceDraft;delete roomDraft.deviceChosen;}grafikVerlaufZuruecksetzen();history=null;liveEvents=[];liveSamples=[];timeline.setHistory(null);render();status('Sensorzuordnung gespeichert.','good');}
 if(d.type==='studio-room-binding-error'&&roomBindingPending?.requestId===d.requestId){roomBindingPending=null;renderRoomBindings();status(d.message,'bad');}
 if(d.type==='studio-radiator-saved'&&nominalPending&&d.requestId===nominalPending.requestId){const pending=nominalPending;clearTimeout(pending.timer);nominalPending=null;try{validateModel(d.model,Core,LiveData);if(d.componentId!==pending.componentId)throw Error('Speicherbestätigung passt nicht zum Heizkörper.');if(model===pending.originModel&&real){model=d.model;studioModelRevision=d.revision;render();}pending.resolve();status('Heizkörper-Nenndaten dauerhaft in HA gespeichert. Keine Gerätesteuerung.','good');}catch(error){nominalBlocked=true;pending.reject(error);status('Speicherbestätigung nicht eindeutig. Studio neu laden.','bad');}}
 if(d.type==='studio-radiator-error'&&nominalPending&&d.requestId===nominalPending.requestId){const pending=nominalPending;clearTimeout(pending.timer);nominalPending=null;pending.reject(Error(d.message||'Nenndaten nicht gespeichert.'));status('Heizkörper-Nenndaten nicht gespeichert.','bad');}
 if(d.type==='studio-live'&&model){$('ha-config').disabled=false;const raw=d.snapshot;if(!raw||!Number.isFinite(raw.at))return;const next=reconcileLivePaneContacts(raw,model);for(const r of model.rooms){const t=next.live?.temps?.[r.id],old=lastRoomTemps[r.id];if(!r.sensor||old&&old.entity!==r.sensor)delete lastRoomTemps[r.id];if(r.sensor&&Number.isFinite(t))lastRoomTemps[r.id]={value:t,at:next.at,entity:r.sensor};}const events=observedEvents(live,next,model);liveEvents=[...liveEvents,...events].filter(e=>e.at>=next.at-86400000).slice(-2000);if(!liveSamples.length||next.at-liveSamples.at(-1).at>=60000)liveSamples.push(next);liveSamples=liveSamples.filter(s=>s.at>=next.at-86400000).slice(-1441);live=next;timeline.setLive(live,{source:'live'});}
 if(d.type==='studio-chart-history'&&model&&grafikAnfrage&&d.requestId===grafikAnfrage){grafikAnfrage=null;grafikStatus='ready';grafikVerlauf=historyForModel(normalizeHistory(d.history),model);render();}
 if(d.type==='studio-chart-history-error'&&grafikAnfrage&&d.requestId===grafikAnfrage){grafikAnfrage=null;grafikStatus='error';render();}
 if(d.type==='studio-energy-statistics'&&model&&energieAnfrage&&d.requestId===energieAnfrage){energieAnfrage=null;energieStatistik=d.result;energieStatus='ready';render();}
 if(d.type==='studio-energy-statistics-error'&&energieAnfrage&&d.requestId===energieAnfrage){energieAnfrage=null;energieStatistik=null;energieStatus='error';render();}
 if(d.type==='studio-history'&&model){setHistory(d.history);status(history.frames.length+' aufgezeichnete Momentaufnahmen geladen. Keine Steueraktionen.','good');}
 if(d.type==='studio-error')status(d.message,'bad');
 if(d.type==='studio-revoke'){location.reload();}
 }catch(err){status(err.message,'bad');}});
 render();post('studio-ready',{version:document.querySelector('.brand p')?.textContent.match(/(?:Developer|Beta|Stable)\s+(\d+\.\d+\.\d+)/)?.[1]});
}else{$('ha-config').hidden=false;$('ha-config').textContent='Geräteplanung';$('ha-config').onclick=()=>model&&localLayoutReady&&showBindings();$('bindings-heading').textContent='Geräteplanung';$('bindings-description').textContent='Plane Geräte ohne HA. Die Positionsdatei enthält keine Sensorzuordnungen und kann in HA bei exakt demselben Grundriss importiert werden.';$('save-binding-profile').textContent='Lokal speichern';$('apply-bindings').textContent='Planung übernehmen';try{if(location.hash==='#editor-preview'){const p=StudioTransfer.loadPreview(sessionStorage,validateTransfer);if(!p)throw Error('Keine Editorübergabe in diesem Tab. Bitte Projekt laden.');setModel(p.model);draftId=p.draftId;status('Aktueller Plan aus dem Editor als unveränderte Arbeitskopie angezeigt. Keine Messdaten oder Demo-Verläufe übernommen.','good');}else demo();}catch(e){status(e.message,'bad');render();console.error(e);}}

// Native disclosure menus retain all original command handlers and keyboard semantics.
const compactMenus=[document.getElementById('project-options'),document.getElementById('view-options')].filter(Boolean);
const placeCompactMenu=menu=>{const panel=menu.querySelector('.compact-options-panel'),r=menu.getBoundingClientRect();if(!menu.open)return;const w=panel.getBoundingClientRect().width,edge=8;panel.style.left=Math.max(edge-r.left,Math.min(r.width-w,window.innerWidth-edge-w-r.left))+'px';panel.style.right='auto';};
window.addEventListener('resize',()=>{for(const menu of compactMenus)if(menu.open)placeCompactMenu(menu);});
for(const menu of compactMenus){menu.addEventListener('toggle',()=>{if(menu.open){for(const other of compactMenus)if(other!==menu)other.open=false;placeCompactMenu(menu);}});menu.addEventListener('click',e=>{if(e.target.closest('.compact-options-panel button')&&e.target.id!=='start-perspektive-aktuell')menu.open=false;});menu.addEventListener('change',e=>{if(e.target.matches('select')&&!e.target.closest('.start-perspektive'))menu.open=false;});}
document.addEventListener('pointerdown',e=>{for(const menu of compactMenus)if(menu.open&&!menu.contains(e.target))menu.open=false;});
document.addEventListener('keydown',e=>{if(e.key==='Escape')for(const menu of compactMenus)if(menu.open){menu.open=false;menu.querySelector('summary').focus();}});

document.addEventListener('click',event=>{const link=event.target?.closest?.('a[data-manufacturer-source]');if(!ha||!link||!event.isTrusted)return;event.preventDefault();post('manufacturer-source',{url:link.getAttribute('href')});});
