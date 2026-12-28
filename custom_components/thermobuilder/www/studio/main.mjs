import {roomSlots,matchingArea,recommendations,compatible,usedEntityIds,applyProfileRoomBinding} from './room-bindings.mjs?v=1.1.27';
import {observedEvents,recentEvents} from './insights.mjs?v=1.1.27';
import {createStudioScene,overlayLegend} from './scene.mjs?v=1.1.27';
import {createTimeline,normalizeHistory} from './timeline.mjs?v=1.1.27';
import {renderDashboard} from './dashboards.mjs?v=1.1.27';
import {createDemo} from './demo.mjs?v=1.1.27';
import {parseProject,validateModel,historyForModel,projectKey,markerKinds,markerPosition,defaultMarkerPosition,encodeMarkerLayout,decodeMarkerLayout,mergeMarkerLayout,coverChoices,validateCoverMarkers,resolveImportIssue,describeImportIssue} from './model.mjs?v=1.1.27';
const $=id=>document.getElementById(id),ha=window.parent!==window&&location.hash==='#ha';
let radiatorModule=null,selectedRadiator=null;
let roomAreas=[],registryAvailable=false,studioModelRevision=null,roomBindingPending=null;const roomBindingUI=new Map();
let draftId=null,model=null,snapshot=null,history=null,live=null,meta={mode:'live',source:'none'},view='overview',selectedRoom=null,exterior=false,bindings={},catalog=[],real=false,sceneError=false;
const status=(msg,kind='')=>{$('status').textContent=msg;$('status').className='status '+kind;};
const post=(type,data={})=>{if(ha)parent.postMessage({thermobuilder:true,type,...data},location.origin);};
const fmt=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const guard=fn=>async(...args)=>{try{await fn(...args);}catch(e){status(e.message,'bad');}};
let nominalPending=null,nominalBlocked=false;
let profileSupported=false,profileSaved=false,profilePending=false,localLayoutKey=null,localLayoutReady=false,localMarkers=null,localGeneration=0;
let showImportIssues=true,selectedImportIssue=null;
let navOpen=false,detailsOpen=false,miniOpen=true;
let previewRoom=null,liveEvents=[],liveSamples=[],calcCache={model:null,snapshot:null,design:null,result:null};
const pageLabels={overview:['Hausübersicht','Dein Zuhause auf einen Blick. Doppelklick auf einen Raum für die Detailansicht.'],room:['Raumdetails','Messwerte, Bauteile und Wärmebilanz dieses Raumes.'],climate:['Klimatisierung','Raumtemperaturen, Sollwerte, Luftfeuchtigkeit und Wärmebedarf im Vergleich.'],energy:['Energie','Photovoltaik, Speicher, Stromnetz und Verbrauch.'],devices:['Geräte & Ausstattung','Geräte nach Bereichen gruppiert. Nur Zustandsanzeige.'],schedule:['Zeitpläne & Aktivitäten','Aktivitäten und Zeitpläne der gewählten Momentaufnahme.'],messages:['Ereignisse','Meldungen der gewählten Momentaufnahme.']};
function renderPanels(scenePage){
 document.body.dataset.nav=navOpen?'open':'closed';$('studio-nav').hidden=!navOpen;$('nav-toggle').setAttribute('aria-expanded',String(navOpen));
 $('main-grid').dataset.details=scenePage&&detailsOpen?'open':'closed';$('dashboard-stack').hidden=scenePage&&!detailsOpen;$('detail-panel-header').hidden=!scenePage;$('details-toggle').setAttribute('aria-expanded',String(detailsOpen));
 $('scene-info').hidden=!scenePage||!miniOpen||detailsOpen;$('info-toggle').setAttribute('aria-expanded',String(miniOpen&&!detailsOpen));
 const timelineCard=$('timeline-card'),host=scenePage?$('scene-wrap'):document.querySelector('.scene-stack');if(timelineCard.parentElement!==host)host.append(timelineCard);
}
function renderMiniInfo(result,measured){const r=model?.rooms.find(x=>x.id===selectedRoom),l=snapshot?.live||{},row=r?result.rooms.find(x=>x.r.id===r.id):null,values=r?[['Raum Ist',l.temps?.[r.id],'°C'],['Soll',l.targets?.[r.id],'°C'],['Feuchte',l.humidity?.[r.id],'%'],[measured?'Wärmebedarf':'Auslegung',row?.load,'W']]:[['Außen',l.outside,'°C'],['Räume',model?.rooms.filter(r=>!Core.isSpecial(r)).length,''],['Wärmebedarf',measured?result.total:null,'W']];$('scene-info-title').textContent=r?.name||'Zuhause';const host=$('scene-info-values');host.replaceChildren();for(const [label,value,unit] of values){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=label;dd.textContent=Number.isFinite(value)?fmt(value,unit==='°C'?1:0)+(unit?' '+unit:''):'–';host.append(dt,dd);}}
$('nav-toggle').onclick=()=>{navOpen=!navOpen;render();};$('details-toggle').onclick=()=>{detailsOpen=!detailsOpen;render();};$('details-close').onclick=()=>{detailsOpen=false;render();};$('mini-open-details').onclick=()=>{detailsOpen=true;render();};$('info-toggle').onclick=()=>{if(detailsOpen){detailsOpen=false;miniOpen=true;}else miniOpen=!miniOpen;render();};$('review-toggle').onclick=()=>{detailsOpen=true;render();$('import-review').open=true;};
function pageUI(){
 const scenePage=view==='overview'||view==='room',p=pageLabels[view]??pageLabels.overview;renderPanels(scenePage);
 $('main-grid').dataset.page=view==='overview'?'home':view==='room'?'room':'section';$('stage-card').hidden=!scenePage;$('back-home').hidden=view==='overview';$('breadcrumb-separator').hidden=view==='overview';$('breadcrumb-label').textContent=view==='room'?(model?.rooms.find(r=>r.id===selectedRoom)?.name||'Raum'):view==='overview'?'Zuhause':p[0];$('page-title').textContent=view==='room'?(model?.rooms.find(r=>r.id===selectedRoom)?.name||p[0]):p[0];$('page-subtitle').textContent=p[1];$('back-room').hidden=view!=='room';
 for(const b of document.querySelectorAll('[data-view]')){const active=b.dataset.view===view||(view==='room'&&b.dataset.view==='overview');b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
}
function navigate(next){if(!Object.hasOwn(pageLabels,next)||next==='room')return;view=next;navOpen=false;detailsOpen=false;selectedRoom=null;previewRoom=null;selectedImportIssue=null;selectedRadiator=null;render();if(next==='overview')scene.reset();}
function preview(id){if(view!=='overview')return;previewRoom=model?.rooms.some(r=>r.id===id&&!Core.isSpecial(r))?id:null;$('scene-label').textContent=previewRoom?(model.rooms.find(r=>r.id===previewRoom)?.name+' · Doppelklick öffnen'):'Ganzes Haus';for(const b of $('room-strip').querySelectorAll('button'))b.classList.toggle('preview',!!previewRoom&&b.dataset.room===previewRoom);}

let scene=createStudioScene({core:Core,host:$('scene-host'),fallback:$('scene-fallback'),roomActivation:'double',onRoomSelect:id=>selectRoom(id,false),onRoomPreview:preview,onImportIssueSelect:id=>guard(()=>showImportTarget(id))(),onComponentSelect:id=>guard(()=>selectRadiator(id))(),onError:()=>{sceneError=true;status('WebGL momentan nicht verfügbar. Interaktive Ersatzansicht aktiv.','bad');}});
let timeline=createTimeline({host:$('timeline-host'),onChange:(s,m)=>{const next=m.gap?null:s,changed=next!==snapshot||m.mode!==meta.mode||m.source!==meta.source||m.gap!==meta.gap;snapshot=next;meta=m;if(changed)queueMicrotask(render);}});
function setModel(m,{isReal=false}={}){
 validateModel(m,Core,LiveData);$('import-report').hidden=!(Array.isArray(m.geometryImportNotes)||Array.isArray(m.geometryImportIssues));showImportIssues=true;selectedImportIssue=null;selectedRadiator=null;const heatOption=Array.from($("overlay").options).find(o=>o.value==="heat");heatOption.disabled=m.geometryOnly===true;if(heatOption.disabled&&$("overlay").value==="heat")$("overlay").value="none";if(isReal)$('ha-config').disabled=true;model=m;draftId=null;real=isReal;view='overview';detailsOpen=false;selectedRoom=null;previewRoom=null;snapshot=null;live=null;history=null;bindings={};profileSupported=false;profileSaved=false;profilePending=false;liveEvents=[];liveSamples=[];calcCache={model:null,snapshot:null,design:null,result:null};timeline.setHistory(null);scene.reset();localMarkers=null;localLayoutReady=false;localLayoutKey=null;if(!ha)restoreLocalLayout(m,++localGeneration);render(true);
}
async function restoreLocalLayout(m,generation){
 $('ha-config').disabled=true;
 try{
  const key='thermobuilder-device-layout-v1:'+await projectKey(m)+':'+encodeURIComponent(m.name??'');
  if(model!==m||generation!==localGeneration)return;
  localLayoutKey=key;const raw=localStorage.getItem(key);
  if(raw){const restored=await decodeMarkerLayout(m,JSON.parse(raw),Core);if(model!==m||generation!==localGeneration)return;bindings={markers:restored};localMarkers=restored;profileSaved=true;render();}
 }catch(error){if(model===m&&generation===localGeneration)status('Lokaler Geräteplan nicht geladen: '+error.message,'bad');}
 finally{if(model===m&&generation===localGeneration){localLayoutReady=true;$('ha-config').disabled=false;}}
}
function setHistory(h){history=historyForModel(normalizeHistory(h),model);timeline.setHistory(history);if(live)timeline.setLive(live,{source:real?'live':'demo'});$('export-history').disabled=!history.frames.length;}
function clearPreviewHash(){if(!ha&&location.hash==='#editor-preview')try{window.history.replaceState(null,'',location.pathname+location.search);}catch{}}
function demo(){clearPreviewHash();
 const d=createDemo(Core);setModel(d.model);live=d.snapshot;setHistory(d.history);timeline.goLive();status('Neutrales Beispielhaus. Sämtliche Sensor- und Energiewerte sind simuliert.','good');
}
async function selectRadiator(id){
 const originModel=model,c=model?.components.find(c=>c.id===id&&c.type==='radiator');if(!c)return;
 try{radiatorModule??=await import('./radiator-inspector.mjs?v=1.1.27');}catch{throw Error('Heizkörper-Inspektor nicht verfügbar. Studio-Server neu starten.');}
 if(model!==originModel||!model.components.some(x=>x.id===id))return;
 if(selectedRoom!==c.room)selectRoom(c.room);selectedRadiator=id;detailsOpen=true;render();
}
$('radiator-picker').onchange=guard(async e=>{if(e.target.value)await selectRadiator(e.target.value);else{selectedRadiator=null;render();}});
function renderRadiator(){
 const picker=$('radiator-picker'),radiators=(model?.components??[]).filter(c=>c.type==='radiator'&&(view!=='room'||c.room===selectedRoom));picker.hidden=!radiators.length||!['overview','room'].includes(view);const key=JSON.stringify(radiators.map(c=>[c.id,c.name,model.rooms.find(r=>r.id===c.room)?.name]));if(picker.dataset.key!==key){picker.dataset.key=key;picker.replaceChildren();const initial=document.createElement('option');initial.value='';initial.textContent='Heizkörper auswählen';picker.append(initial);for(const [i,c] of radiators.entries()){const o=document.createElement('option');o.value=c.id;o.textContent=(model.rooms.find(r=>r.id===c.room)?.name??'Raum')+' · '+(c.name||'Heizkörper '+(i+1));picker.append(o);}}picker.value=selectedRadiator??'';
 const host=$('radiator-inspector'),c=model?.components.find(x=>x.id===selectedRadiator&&x.type==='radiator');
 host.hidden=!c||!radiatorModule||view!=='room';if(host.hidden)return;
 const room=model.rooms.find(r=>r.id===c.room),binding=bindings.radiators?.[c.id]??{};
 const values=snapshot?.radiators?.[c.id]??radiatorModule.normaliseRadiatorReadings(binding,{}, {connected:false});
 radiatorModule.renderRadiatorInspector(host,{component:c,room,Core,editable:!ha||(real&&!nominalBlocked),haSave:ha,geometryOnly:model.geometryOnly===true,entityCatalog:catalog,manualBindings:!ha,values,bindings:binding,roomTempC:snapshot?.live?.temps?.[c.room]??null,canPersistBindings:ha&&profileSupported&&!profilePending&&!roomBindingPending,onClose:()=>{selectedRadiator=null;render();},onOpenEditor:()=>$('editor').click(),onSave:patch=>{
  const next=radiatorModule.applyStudioRadiatorNominal(model,c.id,patch);next.version=Math.max(next.version,Core.requiredProjectVersion(next));validateModel(next,Core,LiveData);
  if(ha){if(!real)throw Error('Zuerst diesen Grundriss im HA-Planeditor speichern.');if(nominalPending||nominalBlocked||profilePending||roomBindingPending)throw Error('Speicherung läuft oder Studio muss neu geladen werden.');return new Promise((resolve,reject)=>{const requestId=globalThis.crypto?.randomUUID?.()??('nominal-'+Date.now()+'-'+Math.random().toString(36).slice(2)),timer=setTimeout(()=>{if(nominalPending?.requestId===requestId){nominalPending=null;nominalBlocked=true;reject(Error('Speicherbestätigung fehlt. Studio neu laden; nicht erneut speichern.'));status('HA-Speicherbestätigung fehlt. Studio neu laden.','bad');}},30000);nominalPending={requestId,componentId:c.id,originModel:model,resolve,reject,timer};post('studio-save-radiator',{requestId,componentId:c.id,patch});renderRoomBindings();status('Heizkörper-Nenndaten werden im HA-Modell gespeichert.');});}
  model=next;render();status('Heizkörper-Nenndaten in Arbeitskopie übernommen. Plan sichern, um die Daten dauerhaft zu behalten.','good');
 },onBind:(row,{save=false}={})=>{
  if(ha&&(nominalPending||roomBindingPending))throw Error('Bitte die laufende HA-Speicherung abwarten.');
  const next=structuredClone(bindings);next.radiators??={};const mapped=radiatorModule.validateRadiatorBinding(row);if(Object.keys(mapped).length)next.radiators[c.id]=mapped;else delete next.radiators[c.id];
  radiatorModule.validateRadiatorBindings(next.radiators,model);
  if(!ha){bindings=next;render();status('Heizkörper-Sensorzuordnung nur in dieser Sitzung. Kein Home Assistant verbunden, keine Messwerte.','good');return;}
  if(save){if(!profileSupported||profilePending)throw Error('HA-Profil derzeit nicht speicherbar.');profilePending=true;post('studio-save-profile',{bindings:next});status('Heizkörperzuordnung wird in privatem HA-Profil gespeichert.');}
  else{activateBindings(next);post('studio-bindings',{bindings});render();status('Heizkörperzuordnung für diese HA-Sitzung übernommen. Keine Gerätesteuerung.','good');}
 }});
}
function selectRoom(id,focus=true){if(model?.components.find(c=>c.id===selectedRadiator)?.room!==id)selectedRadiator=null;if(!id){navigate('overview');return;}const r=model?.rooms.find(r=>r.id===id&&!Core.isSpecial(r));if(!r)return;if(selectedImportIssue&&resolveImportIssue(model,(model.geometryImportIssues??[]).find(x=>x.id===selectedImportIssue),Core)?.room!==id)selectedImportIssue=null;view='room';detailsOpen=true;miniOpen=true;selectedRoom=id;previewRoom=null;if(exterior){exterior=false;$('exterior').textContent='Innen';$('exterior').setAttribute('aria-pressed','false');focus=true;}render();if(focus)scene.focusRoom(id);}
function geometryResult(result){return {...result,total:null,rooms:result.rooms.map(row=>({...row,load:null,details:row.details.map(d=>({...d,q:null}))}))};}

// Contextual controls, one selected object/role at a time; no automatic assignment.
function renderRoomBindings(){
 const host=$('room-bindings'),rid=selectedRoom,r=model?.rooms.find(x=>x.id===rid);
 if(!ha||!real||!r||view!=='room'){host.hidden=true;return;}host.hidden=false;
 const all=roomSlots(model,bindings,rid),objects=[...new Map(all.map(s=>[s.object,s.objectName]))];
 const state=roomBindingUI.get(rid)??{area:matchingArea(r,roomAreas),object:rid,field:'',entity:''};
 if(!state.area&&!state.areaChosen)state.area=matchingArea(r,roomAreas);
 if(selectedRadiator&&objects.some(([id])=>id===selectedRadiator)&&state.follow!==selectedRadiator){state.object=selectedRadiator;state.follow=selectedRadiator;state.field='';state.entity='';}
 else if(!selectedRadiator)state.follow=null;
 if(!objects.some(([id])=>id===state.object))state.object=rid;
 const slots=all.filter(s=>s.object===state.object),slot=slots.find(s=>s.field===state.field)??slots[0];if(!slot){host.hidden=true;return;}state.field=slot.field;roomBindingUI.set(rid,state);
 const key=JSON.stringify([rid,state.area,state.object,state.field,state.entity,slots,catalog,roomAreas,registryAvailable,profileSupported,profilePending,roomBindingPending,!!nominalPending,nominalBlocked]);if(host.dataset.key===key)return;host.dataset.key=key;host.replaceChildren();
 const el=(tag,txt,cls)=>{const a=document.createElement(tag);if(txt)a.textContent=txt;if(cls)a.className=cls;return a;};
 const h=el('h3','Sensoren & Entitäten');host.append(h,el('p',registryAvailable?'Vorschläge aus dem HA-Bereich dieses Raums.':'HA-Bereiche nicht verfügbar. Manuelle Auswahl funktioniert weiterhin.','td-caption'));
 const select=(label,items,value,change)=>{const l=el('label',label,'room-binding-field'),sel=el('select');for(const [v,t] of items){const o=el('option',t);o.value=v;sel.append(o);}sel.value=value;sel.onchange=()=>{change(sel.value);host.dataset.key='';renderRoomBindings();};l.append(sel);host.append(l);return sel;};
 select('HA-Bereich',[['','Kein Bereich / manuell'],...roomAreas.map(a=>[a.id,a.name])],state.area,v=>{state.area=v;state.areaChosen=true;});
 select('Objekt',objects,state.object,v=>{state.object=v;state.field='';state.entity='';});
 select('Sensorfunktion',slots.map(s=>[s.field,s.label]),state.field,v=>{state.field=v;state.entity='';});
 const current=slot.current,cfgPending=profilePending||!!roomBindingPending||!!nominalPending||nominalBlocked;
 const used=usedEntityIds(model,bindings),suggestions=recommendations(model,bindings,rid,state.area,catalog);
 const match=suggestions.filter(e=>compatible(slot,e,{recommend:true}));
 const title=el('p',suggestions.length+' noch nicht zugeordnete Entitäten im HA-Bereich. '+match.length+' passend zur gewählten Sensorfunktion.','td-caption');host.append(title);
 if(suggestions.length){const d=el('details'),sum=el('summary','Vorschläge anzeigen ('+suggestions.length+')');d.append(sum);for(const q of suggestions.slice(0,30)){const row=el('div',null,'room-binding-suggestion'),b=el('button',q.name,'button');b.type='button';b.title=q.id;b.disabled=cfgPending||!all.some(s=>!s.current&&compatible(s,q,{recommend:true}));b.onclick=()=>{const available=all.filter(s=>!s.current&&compatible(s,q,{recommend:true})),target=available.find(s=>s.object===state.object&&s.field===state.field)??available.find(s=>s.object===state.object)??available[0];if(!target)return;state.object=target.object;state.field=target.field;state.entity=q.id;host.dataset.key='';renderRoomBindings();};row.append(b,el('small',q.id,'td-caption'));d.append(row);}host.append(d);}
 const candidates=catalog.filter(q=>compatible(slot,q));const ids=new Set(candidates.map(q=>q.id));const preferred=match.filter(q=>ids.has(q.id)),remaining=candidates.filter(q=>!preferred.some(p=>p.id===q.id));
 const chosen=state.entity||current||'';
 const opts=[['','Nicht zugeordnet'],...preferred.map(q=>[q.id,'★ '+q.name+' · '+q.id]),...remaining.map(q=>[q.id,q.name+' · '+q.id+(used.has(q.id)&&q.id!==current?' (bereits verwendet)':'')])];if(current&&!ids.has(current))opts.push([current,current+' (nicht verfügbar)']);
 if(chosen&&!opts.some(x=>x[0]===chosen))state.entity='';
 const pick=select('Entität',opts,state.entity||current||'',v=>{state.entity=v;state.explicit=true;});
 if(state.explicit&&state.entity==='')pick.value='';
 const action=el('div',null,'room-binding-actions'),save=el('button','Zuordnung speichern','button'),remove=el('button','Verknüpfung entfernen','button');
 save.type=remove.type='button';save.disabled=cfgPending||!profileSupported||!pick.value||pick.value===current;remove.disabled=cfgPending||!profileSupported||!current;
 const submit=value=>{try{if(cfgPending||!profileSupported)return;const patch={scope:slot.scope,object:slot.object,field:slot.field,entity:value};state.entity='';state.explicit=false;if(['profile','radiator'].includes(slot.scope)){const next=applyProfileRoomBinding(model,bindings,patch);profilePending=true;post('studio-save-profile',{bindings:next});}else{const requestId=crypto.randomUUID();roomBindingPending={requestId};post('studio-room-binding',{patch,revision:studioModelRevision,requestId});}host.dataset.key='';renderRoomBindings();status('Zuordnung wird gespeichert.');}catch(e){status(e.message,'bad');}};
 save.onclick=()=>submit(pick.value);remove.onclick=()=>submit('');action.append(save,remove);host.append(action);
 if(current)host.append(el('p','Aktuell: '+current,'td-caption'));
}

function render(fit=false){
 pageUI();
 const measured=!!snapshot,source=meta.source==='demo'?'demo':measured?(meta.mode==='live'?'live':'history'):'none';
 $('source-badge').textContent=source==='demo'?'DEMO · keine echten Daten':source==='live'?'HA · Live-Daten':source==='history'?'ARCHIV · aufgezeichnet':'MODELL · keine Messdaten';
 $('source-badge').className='pill '+(source==='demo'?'demo':source==='live'?'live':source==='history'?'replay':'');
 $('time-mode').textContent=meta.mode==='replay'?(meta.gap?'Aufzeichnungslücke':'Wiedergabe'):measured?'Aktuell':'Keine Daten';
 $('time-mode').className='pill '+(meta.mode==='replay'?'replay':measured?'live':'');
 $('export-history').disabled=!history?.frames.length;
 if(!model){$('scene-info').hidden=true;$('scene-info-values').replaceChildren();$('review-toggle').hidden=true;$('import-review').hidden=true;$('import-review-list').replaceChildren();delete $('import-review-list').dataset.key;$('import-highlight').hidden=true;$('import-highlight-text').textContent='';$('project-name').textContent='Kein Grundriss geladen';$('project-meta').textContent='Projekt laden oder auf Home Assistant warten.';for(const id of ['design-kpi','live-kpi','outside-kpi'])$(id).textContent='—';$('room-strip').replaceChildren();renderDashboard($('dashboard'),{view:view==='overview'?'home':view,source:'none',onNavigate:navigate});return;}
 if(calcCache.model!==model){calcCache={model,snapshot:null,design:Core.calc(model,'design'),result:null};}if(calcCache.snapshot!==snapshot||!calcCache.result){calcCache.snapshot=snapshot;calcCache.result=Core.calc(model,'live',snapshot?.live||{});}const design=model.geometryOnly===true?geometryResult(calcCache.design):calcCache.design,result=model.geometryOnly===true?geometryResult(calcCache.result):calcCache.result;const at=snapshot?.at??meta.requestedAt??null;const historyFrames=history?.frames??[];const frames=real&&meta.mode==='live'?[...historyFrames,...liveSamples.filter(f=>f.at>(historyFrames.at(-1)?.at??0)),...(live&&live.at>(Math.max(historyFrames.at(-1)?.at??0,liveSamples.at(-1)?.at??0))?[live]:[])]:historyFrames;const feed=recentEvents(history,at,real&&meta.mode==='live'?liveEvents:[]);
 $('project-name').textContent=model.name||'ThermoBuilder-Projekt';
 $('project-meta').textContent=model.rooms.filter(r=>!Core.isSpecial(r)).length+' Räume · '+model.components.length+' Bauteile'+(model.outdoorAreas?.length?' · '+model.outdoorAreas.length+' Außenbereiche':'')+' · Projektformat '+model.version+(model.geometryOnly===true?' · Nur Geometrie, Wärmedaten offen':' · Nur Ansicht');
 $('design-kpi').textContent=Number.isFinite(design.total)?fmt(design.total)+' W':'—';
 $('live-kpi').textContent=measured&&Number.isFinite(result.total)?fmt(result.total)+' W':'—';
 $('outside-kpi').textContent=measured?Number.isFinite(snapshot.live?.outside)?fmt(snapshot.live.outside,1)+' °C':'—':'—';
 renderMiniInfo(measured?result:design,measured);const targetIssues=(model.geometryImportIssues??[]).filter(x=>x.severity!=='info'&&resolveImportIssue(model,x,Core));$('review-toggle').hidden=!targetIssues.length;$('review-toggle').textContent='Prüfpunkte '+targetIssues.length;const issueSelected=targetIssues.find(x=>x.id===selectedImportIssue);
 $('toggle-import-issues').hidden=!targetIssues.length;$('toggle-import-issues').setAttribute('aria-pressed',String(showImportIssues));$('toggle-import-issues').textContent=showImportIssues?'Importmarkierungen: an':'Importmarkierungen: aus';
 $('edit-import-focus').hidden=!issueSelected||!StudioTransfer.issueTarget(model,issueSelected.id,Core);$('import-highlight').hidden=!issueSelected||!showImportIssues;$('import-highlight').dataset.severity=issueSelected?.severity??'';$('import-highlight-text').textContent=issueSelected?formatImportIssue(issueSelected):'';renderImportReview();
 const legend=$('overlay-legend'),legendItems=[...overlayLegend($('overlay').value)];if(showImportIssues&&targetIssues.length)legendItems.push(['#ffd16a','Import: prüfen'],['#ff5368','Import: Konflikt']);legend.replaceChildren();legend.hidden=!legendItems.length;for(const [color,label] of legendItems){const tag=document.createElement('span'),dot=document.createElement('i');dot.style.backgroundColor=color;tag.append(dot,document.createTextNode(label));legend.append(tag);}
 $('scene-wrap').dataset.theme=$('theme').value;$('scene-wrap').dataset.overlay=$('overlay').value;
 if(view==='overview'||view==='room')scene.update({model,result:measured?result:design,snapshot:!ha&&localMarkers!==null&&meta.mode!=='replay'?{...(snapshot||{}),markers:localMarkers.map(d=>({...d,status:'unbound'}))}:snapshot||{},theme:$('theme').value,overlay:$('overlay').value,selectedRoom,selectedComponent:selectedRadiator,exterior,fit,showImportIssues,selectedImportIssue});
 $('stage-title').textContent=view==='room'?(model.rooms.find(r=>r.id===selectedRoom)?.name||'Raum')+' · 3D':measured?'3D-Haus · '+(meta.mode==='replay'?'Verlauf':'Live'):'3D-Haus · Auslegungsmodell';
 $('scene-label').textContent=selectedRoom?(model.rooms.find(r=>r.id===selectedRoom)?.name||'Raum'):previewRoom?(model.rooms.find(r=>r.id===previewRoom)?.name+' · Doppelklick öffnen'):'Ganzes Haus';
 const strip=$('room-strip');strip.replaceChildren();for(const r of [{id:null,name:'Alle Räume'},...model.rooms.filter(r=>!Core.isSpecial(r))]){
 const b=document.createElement('button');b.textContent=r.name;b.classList.toggle('active',r.id===selectedRoom);b.classList.toggle('preview',!!previewRoom&&r.id===previewRoom);b.dataset.room=r.id||'';b.onclick=()=>selectRoom(r.id);strip.append(b);}
 renderDashboard($('dashboard'),{view:view==='overview'?'home':view,model,result:measured?result:design,design,snapshot,source,selectedRoom,onRoomSelect:id=>selectRoom(id),onNavigate:navigate,mode:meta.mode,historyFrames:frames,feed,at});
 renderRadiator();$('dashboard').hidden=!!selectedRadiator;renderRoomBindings();
}
let pendingImport=null,previewImport=null,neonModule=null;
function formatImportIssue(issue){const d=describeImportIssue(model,issue,Core);return [d.label,d.message,d.dimensions,d.action].filter(Boolean).join(' · ');}
function renderImportReview(){
 const panel=$('import-review'),list=$('import-review-list'),issues=(model.geometryImportIssues??[]).filter(i=>i.severity!=='info'&&(!selectedRoom||!i.room||i.room===selectedRoom));
 panel.hidden=!issues.length;$('import-review-title').textContent='Import prüfen ('+issues.length+')';
 const key=JSON.stringify([issues.map(i=>[i.id,i.message,describeImportIssue(model,i,Core).label,describeImportIssue(model,i,Core).dimensions]),selectedImportIssue]);if(list.dataset.key===key)return;list.dataset.key=key;list.replaceChildren();
 for(const issue of issues){const d=describeImportIssue(model,issue,Core),li=document.createElement('li'),b=document.createElement('button');li.className='import-review-row';b.type='button';b.dataset.reviewIssue=issue.id;b.className='button import-review-button';b.textContent=(issue.severity==='error'?'Konflikt: ':'Prüfen: ')+d.label;b.title=d.message;b.onclick=guard(()=>d.target?showImportTarget(issue.id):$('import-report').click());const note=document.createElement('p');note.textContent=[d.message,d.dimensions,d.action].filter(Boolean).join(' · ');li.append(b,note);list.append(li);}
}
function showImportTarget(id){
 const target=resolveImportIssue(model,(model.geometryImportIssues??[]).find(x=>x.id===id),Core);if(!target)throw Error('Importbezug nicht mehr vorhanden.');
 selectedImportIssue=id;showImportIssues=true;detailsOpen=true;if($('import-dialog').open)$('import-dialog').close();selectRoom(target.room,false);scene.focusIssue(id);
 status(target.stale?'Raum markiert; nicht übernommene Bauteile werden nicht künstlich eingesetzt.':'Importproblem markiert. Über „Im Editor bearbeiten“ öffnest du die passende Eigenschaft.', 'good');
}
function editImportTarget(id){
 const target=StudioTransfer.issueTarget(model,id,Core);if(!target)throw Error('Importbezug nicht mehr vorhanden.');
 if(ha){StudioTransfer.setIssueFocus(sessionStorage,model,id,'ha',Core);location.href='../index.html?v=1.1.27#ha';return;}
 const draft=StudioTransfer.make(sessionStorage,model,validateTransfer);StudioTransfer.setIssueFocus(sessionStorage,model,id,draft,Core);goDraft(draft);
}
function reportNotes(notes,issues=[],interactive=false){
 const list=$('import-notes');list.replaceChildren();
 if(issues.length){
  for(const issue of issues){
   const li=document.createElement('li'),badge=document.createElement('span'),txt=document.createElement('span');li.className='import-issue';li.dataset.severity=issue.severity;li.dataset.issueId=issue.id;badge.className='import-severity';badge.textContent=issue.severity==='error'?'Konflikt':issue.severity==='warning'?'Prüfen':'Hinweis';txt.textContent=interactive?formatImportIssue(issue):issue.message;li.append(badge,txt);
   const target=interactive?resolveImportIssue(model,issue,Core):null;
   if(target){const b=document.createElement('button');b.type='button';b.className='button import-go';b.textContent=target.kind==='component'?'Bauteil zeigen':target.kind==='wall'?'Wand zeigen':target.stale?'Raum zeigen (Objektbezug nicht mehr vorhanden)':'Raum zeigen';b.dataset.issue=issue.id;b.onclick=guard(()=>{
     showImportTarget(issue.id);
    });li.append(b);const editable=StudioTransfer.issueTarget(model,issue.id,Core);if(editable){const edit=document.createElement('button');edit.type='button';edit.className='button primary import-edit';edit.dataset.issue=issue.id;edit.textContent=editable.kind==='component'?'Bauteil bearbeiten':editable.kind==='wall'?'Wand bearbeiten':'Raum bearbeiten';edit.onclick=guard(()=>editImportTarget(issue.id));li.append(edit);}}
   else if(interactive&&issue.room){const note=document.createElement('small');note.textContent='Bezug nicht mehr im aktuellen Modell.';li.append(note);}
   list.append(li);
  }
 }else for(const note of notes){const li=document.createElement('li');li.textContent=String(note);list.append(li);}
 if(!list.children.length){const li=document.createElement('li');li.textContent='Keine weiteren Abweichungen gemeldet.';list.append(li);}
}
function previewNeon(){
 previewImport=null;$('confirm-import').disabled=true;
 try{
  const {model:m,report}=neonModule.importNeonGeometry(pendingImport,Core,{floorId:$('import-floor').value});
  validateModel(m,Core,LiveData);
  const c=report.counts;
  $('import-summary').textContent=report.floorName+' · '+c.rooms+' Räume · '+c.openings+' Öffnungen · '+c.radiators+' Heizkörper · '+(c.outdoors??0)+' Außenbereiche · '+c.skipped+' nicht übernommene Objekte';
  reportNotes(report.warnings,report.issues);previewImport=m;$('confirm-import').disabled=false;
 }catch(error){$('import-summary').textContent='Import für diese Etage nicht möglich.';reportNotes([error.message]);}
}
async function openNeon(raw){
 try{neonModule??=await import('./neon-import.mjs?v=1.1.27');}catch(error){throw Error('NeoPlan3D-Importmodul nicht verfügbar. Studio-Server neu starten und das Projekt erneut laden. Der aktuelle Grundriss bleibt unverändert.');}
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
 pendingImport=null;previewImport=null;
 $('import-title').textContent='Importbericht';$('import-floor-label').hidden=true;$('confirm-import').hidden=true;$('close-import').textContent='Schließen';
 $('import-summary').textContent=model.rooms.length+' Räume · '+model.components.length+' Bauteile · Wärmedaten offen';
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
function downloadPlan(m,name='ThermoBuilder_Entwurf.json'){const u=URL.createObjectURL(new Blob([JSON.stringify(m,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);}
function goDraft(id){if(!StudioTransfer.validId(id))throw Error('Ungültiger Entwurf.');location.href='../index.html#studio-draft/'+id;}
$('editor-nav').onclick=()=>$('editor').click();
$('editor').onclick=guard(()=>{if(ha){location.href='../index.html?v=1.1.27#ha';return;}if(!model)throw Error('Zuerst einen Plan laden.');const id=StudioTransfer.make(sessionStorage,model,validateTransfer);goDraft(id);});
$('export-model').onclick=guard(()=>{if(!model)throw Error('Kein Plan geladen.');downloadPlan(model);status('Aktueller Plan als JSON exportiert.');});
function showDrafts(){const box=$('drafts-list');box.replaceChildren();const rows=StudioTransfer.list(sessionStorage);if(!rows.length){box.textContent='Noch keine Entwürfe. Öffne einen Plan und wähle Plan bearbeiten.';return;}for(const row of rows){const line=document.createElement('div');line.className='draft-line';const name=document.createElement('strong');name.textContent=row.name;line.append(name);const open=document.createElement('button');open.type='button';open.className='button primary';open.textContent='Fortsetzen';open.onclick=guard(()=>{StudioTransfer.load(sessionStorage,row.id,validateTransfer);goDraft(row.id);});const save=document.createElement('button');save.type='button';save.className='button';save.textContent='JSON';save.onclick=guard(()=>downloadPlan(StudioTransfer.load(sessionStorage,row.id,validateTransfer)));const remove=document.createElement('button');remove.type='button';remove.className='button';remove.textContent='Entfernen';remove.onclick=guard(()=>{if(confirm('Diesen Sitzungsentwurf entfernen? Gespeicherte Originalpläne bleiben unverändert. Bitte zuerst als JSON sichern.')){StudioTransfer.remove(sessionStorage,row.id);showDrafts();}});line.append(open,save,remove);box.append(line);}}
$('drafts-open').onclick=guard(()=>{showDrafts();$('drafts-dialog').showModal();});

for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>navigate(b.dataset.view);
$('back-home').onclick=$('back-room').onclick=()=>navigate('overview');
for(const id of ['theme','overlay'])$(id).onchange=()=>render();
$('fit').onclick=()=>selectRoom(null);
$('toggle-import-issues').onclick=()=>{showImportIssues=!showImportIssues;if(!showImportIssues)selectedImportIssue=null;render();};
$('edit-import-focus').onclick=guard(()=>editImportTarget(selectedImportIssue));
$('clear-import-focus').onclick=()=>{selectedImportIssue=null;render();};
$('exterior').onclick=()=>{exterior=!exterior;$('exterior').textContent=exterior?'Außen':'Innen';$('exterior').setAttribute('aria-pressed',String(exterior));render();};
$('history-import').onclick=()=>$('history-file').click();
$('history-file').onchange=guard(async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;if(!model||f.size>8500000)throw Error('Kein Grundriss oder Verlaufsdatei zu groß.');const data=JSON.parse(await f.text());if(data.format!=='thermobuilder-studio-history'||data.version!==1||data.project!==await projectKey(model))throw Error('Verlauf gehört nicht zu diesem Grundriss.');if(data.history?.source==='demo'&&real)throw Error('Demo-Verlauf darf nicht auf echte HA-Daten angewendet werden.');setHistory(data.history);status('Passendes Archiv geladen. Nur Wiedergabe.','good');});
$('export-history').onclick=guard(async()=>{if(!model||!history)return;const data={format:'thermobuilder-studio-history',version:1,project:await projectKey(model),history};const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='ThermoBuilder_Studio_Verlauf.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);});
function activateBindings(next){bindings=structuredClone(next??{});history=null;liveEvents=[];liveSamples=[];timeline.setHistory(null);live=null;}
function bindingProfileInfo(message=null){if(!ha){$('binding-profile-info').textContent=message??(profileSaved?'Lokaler Geräteplan geladen. Nur ausdrückliches Speichern ist dauerhaft.':'Lokal planen, ohne Sensoren oder Messdaten zuzuordnen.');$('save-binding-profile').hidden=false;$('save-binding-profile').disabled=profilePending||!localLayoutKey;$('apply-bindings').disabled=profilePending;return;}$('binding-profile-info').textContent=message??(profileSupported?(profileSaved?'Gespeichertes HA-Profil geladen. Änderungen nur nach ausdrücklichem Speichern dauerhaft.':'Für diesen Grundriss wurde noch kein Profil gespeichert.'):'Nur Sitzung: HA-Profil derzeit nicht verfügbar.');$('save-binding-profile').classList.add('primary');$('apply-bindings').classList.remove('primary');$('apply-bindings').textContent='Nur für diese Sitzung übernehmen';$('save-binding-profile').textContent='Dauerhaft in HA speichern';$('save-binding-profile').hidden=!profileSupported;$('save-binding-profile').disabled=profilePending;$('apply-bindings').disabled=profilePending;}
// Direct close avoids blocked form submission in HA's sandbox and invalid draft fields.
for(const [button,dialog] of [['close-bindings','bindings-dialog'],['close-drafts','drafts-dialog'],['close-import','import-dialog']])$(button).onclick=()=>$(dialog).close('cancel');
function showBindings(){const bindingModel=model;bindingProfileInfo();
 const host=$('binding-fields');host.replaceChildren();
 if(roomBindingPending||nominalPending){status('Sensorzuordnung wird noch gespeichert.');return;}const add=(parent,label,options,value,change)=>{const l=document.createElement('label'),s=document.createElement('select'),none=document.createElement('option');l.textContent=label;none.value='';none.textContent='Nicht zugeordnet';s.append(none);for(const q of options){const o=document.createElement('option');o.value=q.id;o.textContent=q.name+' · '+q.id;s.append(o);}if(value&&!options.some(q=>q.id===value)){const missing=document.createElement('option');missing.value=value;missing.textContent=value+' (nicht im Katalog)';s.append(missing);}s.value=value||'';s.onchange=()=>change(s.value);l.append(s);parent.append(l);};
 const draft=structuredClone(bindings),grid=document.createElement('div');draft.co2??={};draft.energy??={};draft.energyCounters??={};draft.devices??=[];draft.consumers??=[];draft.markers??=[];grid.className='binding-grid';host.append(grid);
 for(const r of model.rooms.filter(r=>!Core.isSpecial(r)))add(grid,r.name+' · CO₂',catalog.filter(q=>q.domain==='sensor'&&(q.unit==='ppm'||q.deviceClass==='carbon_dioxide')),draft.co2[r.id],v=>draft.co2[r.id]=v);
 for(const [k,l] of Object.entries({solarW:'PV-Erzeugung',gridW:'Netz (+ Bezug / − Einspeisung)',batteryW:'Akku (+ Entladung / − Ladung)',houseW:'Hausverbrauch',priceEurKWh:'Strompreis'}))add(grid,l,catalog.filter(q=>q.domain==='sensor'&&(k==='priceEurKWh'?/kWh/i.test(q.unit):['W','kW'].includes(q.unit))),draft.energy[k],v=>draft.energy[k]=v);
 const heading=document.createElement('p');heading.className='td-caption';heading.textContent='Energiezähler (kWh) – optional. Kumulative, richtungsgetrennte Zähler haben Vorrang. Ohne Zähler wird der Verbrauch aus Watt berechnet.';host.append(heading);
 const counterGrid=document.createElement('div');counterGrid.className='binding-grid';host.append(counterGrid);
 for(const [k,l] of Object.entries({solarKWh:'PV-Ertrag',houseKWh:'Hausverbrauch',gridImportKWh:'Netzbezug',gridExportKWh:'Einspeisung',batteryDischargeKWh:'Akku-Entladung',batteryChargeKWh:'Akku-Ladung'}))add(counterGrid,l+' – Energiezähler',catalog.filter(q=>q.domain==='sensor'&&['Wh','kWh','MWh'].includes(q.unit)&&(!q.stateClass||['total','total_increasing'].includes(q.stateClass))),draft.energyCounters[k],v=>draft.energyCounters[k]=v);
 add(grid,'Wetter',catalog.filter(q=>q.domain==='weather'),draft.weather,v=>draft.weather=v);add(grid,'Sonnenstand',catalog.filter(q=>q.domain==='sun'),draft.sun,v=>draft.sun=v);
 const devices=document.createElement('div');host.append(devices);function rows(){devices.replaceChildren();for(const [i,d] of draft.devices.entries()){const row=document.createElement('div');row.className='binding-device-row';add(row,'Raum',model.rooms.map(r=>({id:r.id,name:r.name})),d.room,v=>d.room=v);add(row,'Gerät',catalog.filter(q=>['light','cover','climate','fan','switch','binary_sensor'].includes(q.domain)),d.entity,v=>{const q=catalog.find(e=>e.id===v);d.entity=v;d.kind=q?.domain==='binary_sensor'?(q.deviceClass==='window'?'window':q.deviceClass==='door'?'door':q.deviceClass==='opening'?'contact':'binary_sensor'):q?.domain;d.label=q?.name;});const b=document.createElement('button');b.type='button';b.textContent='Entfernen';b.onclick=()=>{draft.devices.splice(i,1);rows();};row.append(b);devices.append(row);}const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Gerät hinzufügen';b.disabled=draft.devices.length>=100;b.onclick=()=>{draft.devices.push({room:model.rooms[0]?.id});rows();};devices.append(b);}rows();
 const consumerBox=document.createElement('div');consumerBox.className='binding-consumers';host.append(consumerBox);
 const powerOptions=catalog.filter(q=>q.domain==='sensor'&&['W','kW'].includes(q.unit)),counterOptions=catalog.filter(q=>q.domain==='sensor'&&['Wh','kWh','MWh'].includes(q.unit)&&(!q.stateClass||['total','total_increasing'].includes(q.stateClass)));
 const rooms=model.rooms.filter(r=>!Core.isSpecial(r)).map(r=>({id:r.id,name:r.name}));
 const drawConsumers=()=>{consumerBox.replaceChildren();const h=document.createElement('h3');h.textContent='Einzelne Verbraucher';consumerBox.append(h);const info=document.createElement('p');info.className='td-caption';info.textContent='Ordne Geräte einem Raum zu. W oder kWh reicht; bei beidem hat der Zähler Vorrang. Verbrauchswerte werden nicht zum Hauszähler addiert.';consumerBox.append(info);
 for(const [i,d] of draft.consumers.entries()){const row=document.createElement('div');row.className='binding-consumer-row';const l=document.createElement('label'),name=document.createElement('input');l.textContent='Gerätename';name.type='text';name.maxLength=120;name.value=d.label??'';name.placeholder='z. B. Fernseher';name.oninput=()=>d.label=name.value;l.append(name);row.append(l);
 add(row,'Raum',rooms,d.room,v=>d.room=v);add(row,'Leistung (W/kW)',powerOptions,d.power,v=>d.power=v);add(row,'Energie (kWh)',counterOptions,d.counter,v=>d.counter=v);
 const remove=document.createElement('button');remove.type='button';remove.className='button';remove.textContent='Entfernen';remove.onclick=()=>{draft.consumers.splice(i,1);drawConsumers();};row.append(remove);consumerBox.append(row);}
 const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Verbraucher hinzufügen';b.disabled=draft.consumers.length>=40||!rooms.length;b.onclick=()=>{const id='load-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');draft.consumers.push({id,room:rooms[0].id,label:'',power:'',counter:''});drawConsumers();};consumerBox.append(b);};drawConsumers();
 if(!ha)for(const child of host.children)child.hidden=true;
 const markerBox=document.createElement('div');markerBox.className='binding-consumers';host.append(markerBox);
 const domains={light:'light',sensor:'sensor',switch:'switch',fan:'fan',cover:'cover',window:'binary_sensor',door:'binary_sensor',climate:'climate'};
 function drawMarkers(){markerBox.replaceChildren();const h=document.createElement('h3');h.textContent='Gerätepositionen im Grundriss';markerBox.append(h);
 const hint=document.createElement('p');hint.className='td-caption';hint.textContent='Objekte mit oder ohne Sensor platzieren. Auf die Raumskizze klicken oder X/Y/H in Zentimetern eingeben. Gelb = noch nicht verknüpft; Rot = offline. Keine Gerätesteuerung.';markerBox.append(hint);
 for(const [i,d] of draft.markers.entries()){
   const row=document.createElement('div');row.className='binding-marker-row';const top=document.createElement('div');top.className='binding-consumer-row';row.append(top);
   const nameLabel=document.createElement('label'),name=document.createElement('input');nameLabel.textContent='Objektname';name.type='text';name.maxLength=120;name.value=d.label??'';name.oninput=()=>d.label=name.value;nameLabel.append(name);top.append(nameLabel);
   add(top,'Raum',rooms,d.room,v=>{if(!v)return;d.room=v;d.consumer='';d.entity='';delete d.coverOpenings;d.positionCm=defaultMarkerPosition(model.rooms.find(r=>r.id===v),Core,d.kind);drawMarkers();});
   add(top,'Objektart',Object.entries(markerKinds).map(([id,name])=>({id,name})),d.kind,v=>{if(!v)return;d.kind=v;d.entity='';d.consumer='';delete d.coverOpenings;drawMarkers();});
   if(ha&&d.kind==='consumer')add(top,'Einzelverbraucher',draft.consumers.filter(c=>c.room===d.room).map(c=>({id:c.id,name:c.label||'Verbraucher'})),d.consumer,v=>d.consumer=v);
   else if(ha)add(top,'HA-Entität (optional)',catalog.filter(q=>q.domain===domains[d.kind]),d.entity,v=>d.entity=v);
   if(d.kind==='cover'){const choices=coverChoices(model,d.room);add(top,'Fenster / Fenstergruppe',choices,d.coverOpenings?JSON.stringify([...d.coverOpenings].sort()):'',v=>{if(v)d.coverOpenings=JSON.parse(v);else delete d.coverOpenings;});}
   const r=model.rooms.find(r=>r.id===d.room);if(!r)continue;const g=Core.geometry(r),[x,y,x2,y2]=g.bbox,ww=Math.max(.01,x2-x),hh=Math.max(.01,y2-y),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
   svg.classList.add('marker-picker');svg.setAttribute('viewBox',[-.08,-.08,ww+.16,hh+.16].join(' '));svg.setAttribute('role','img');svg.setAttribute('aria-label','Raumskizze: Geräteposition wählen');
   const shape=(tag,a)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);svg.append(n);return n;};
   if(r.points)shape('polygon',{points:r.points.map(p=>[p[0]-x,p[1]-y].join(',')).join(' '),fill:'#1b5864',stroke:'#76d8e3','stroke-width':.025});else for(const c of g.cells)shape('rect',{x:c[0]-x,y:c[1]-y,width:c[2],height:c[3],fill:'#1b5864',stroke:'#76d8e3','stroke-width':.015});
   const circle=shape('circle',{r:Math.max(.05,Math.min(ww,hh)*.035),fill:'#ffde73',stroke:'#101b28','stroke-width':.025}),fields=document.createElement('div');fields.className='marker-coordinates';const note=document.createElement('small');note.className='td-caption';
   const inputs=['X [cm]','Y [cm]','Höhe [cm]'].map((l,k)=>{const label=document.createElement('label'),inp=document.createElement('input');label.textContent=l;inp.type='number';inp.step='1';inp.min='0';inp.max='100000';inp.value=d.positionCm?.[k]??0;inp.onchange=()=>{d.positionCm??=[0,0,0];d.positionCm[k]=Number(inp.value);update();};label.append(inp);fields.append(label);return inp;});
   function update(){const valid=markerPosition(r,d.positionCm);circle.setAttribute('cx',(d.positionCm?.[0]??0)/100);circle.setAttribute('cy',(d.positionCm?.[1]??0)/100);circle.setAttribute('fill',valid?'#ffde73':'#ff657b');circle.style.display=valid?'':'none';note.textContent=valid?'Position innerhalb der lichten Raumfläche.':'Position außerhalb der Raumfläche oder Raumhöhe – korrigieren.';note.classList.toggle('marker-invalid',!valid);row.dataset.valid=String(!!valid);for(let k=0;k<3;k++)inputs[k].value=d.positionCm?.[k]??0;}
   svg.addEventListener('click',e=>{const matrix=svg.getScreenCTM();if(!matrix)return;const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),cm=[Math.round(p.x*100),Math.round(p.y*100),d.positionCm?.[2]??0];if(!markerPosition(r,cm)){note.textContent='Außerhalb des Raums – Position nicht übernommen.';note.classList.add('marker-invalid');return;}d.positionCm=cm;update();});update();
   row.append(svg,fields,note);const del=document.createElement('button');del.type='button';del.className='button';del.textContent='Objekt entfernen';del.onclick=()=>{draft.markers.splice(i,1);drawMarkers();};row.append(del);markerBox.append(row);
 }
 const b=document.createElement('button');b.type='button';b.className='button';b.textContent='Geräteobjekt platzieren';b.disabled=draft.markers.length>=80||!rooms.length;b.onclick=()=>{const r=model.rooms.find(r=>r.id===rooms[0].id),id='marker-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),v=>v.toString(16).padStart(2,'0')).join('');draft.markers.push({id,room:r.id,kind:'light',label:'Leuchte',entity:'',consumer:'',positionCm:defaultMarkerPosition(r,Core,'light')});drawMarkers();};markerBox.append(b);
 }drawMarkers();
 const checkedDraft=()=>{if(model!==bindingModel)throw Error('Grundriss hat sich geändert. Dialog bitte neu öffnen.');validateCoverMarkers(model,draft.markers);const selected=Object.values(draft.energyCounters).filter(Boolean);if(new Set(selected).size!==selected.length)throw Error('Jeder Energiezähler darf nur einer Energieflussrichtung zugeordnet werden.');const consumerSensors=draft.consumers.flatMap(d=>[d.power,d.counter].filter(Boolean));if(new Set(consumerSensors).size!==consumerSensors.length)throw Error('Ein Energie- oder Leistungssensor darf nur einem Einzelverbraucher zugeordnet werden.');if(draft.consumers.some(d=>!rooms.some(r=>r.id===d.room)||!d.label?.trim()||(!d.power&&!d.counter)))throw Error('Verbraucher: Bitte Namen, Raum und mindestens einen Sensor angeben.');const markerEntities=draft.markers.map(m=>m.entity).filter(Boolean),markerConsumers=draft.markers.map(m=>m.consumer).filter(Boolean);if(new Set(markerEntities).size!==markerEntities.length||new Set(markerConsumers).size!==markerConsumers.length)throw Error('Ein Gerät oder Verbraucher darf nur einmal platziert sein.');for(const m of draft.markers){if(!m.label?.trim()||!markerPosition(model.rooms.find(r=>r.id===m.room),m.positionCm))throw Error('Gerätepositionen prüfen: Name und Position im Raum erforderlich.');if(m.entity&&draft.devices.some(d=>d.entity===m.entity&&d.room!==m.room))throw Error('Entität ist einem anderen Raum zugeordnet.');if(m.consumer&&!draft.consumers.some(c=>c.id===m.consumer&&c.room===m.room))throw Error('Einzelverbraucher fehlt im Raum.');}return draft;};
 const apply=async save=>{try{if(ha&&nominalPending)throw Error('Bitte die HA-Nenndaten-Speicherung abwarten.');const next=checkedDraft();if(!ha){const m=model,gen=localGeneration;if(save){if(!localLayoutKey||profilePending)return;profilePending=true;bindingProfileInfo('Geräteplan wird lokal gespeichert …');const data=await encodeMarkerLayout(m,next.markers,Core);if(model!==m||gen!==localGeneration)return;localStorage.setItem(localLayoutKey,JSON.stringify(data));profileSaved=true;}bindings={markers:structuredClone(next.markers)};localMarkers=bindings.markers;$('bindings-dialog').close();$('overlay').value='objects';navigate('overview');status(save?'Geräteplan privat im Browser gespeichert. Kein HA-Zugriff.':'Geräteplanung nur für diese Sitzung übernommen.','good');return;}if(save){if(!profileSupported||profilePending)return;profilePending=true;bindingProfileInfo('Profil wird in HA gespeichert …');post('studio-save-profile',{bindings:next});return;}activateBindings(next);post('studio-bindings',{bindings});$('bindings-dialog').close();status('Nur für diese Sitzung übernommen. Beim Wechsel des Dashboards gehen diese Änderungen verloren. Für dauerhafte Zuordnung in HA speichern.');}catch(error){if(!ha)profilePending=false;bindingProfileInfo(error.message);}finally{if(!ha){profilePending=false;$('save-binding-profile').disabled=!localLayoutKey;$('apply-bindings').disabled=false;}}};
 const file=$('marker-layout-file'),m=model;
 $('marker-layout-export').onclick=async()=>{try{const data=await encodeMarkerLayout(m,checkedDraft().markers,Core);if(model!==m||!$('bindings-dialog').open)return;downloadPlan(data,'ThermoBuilder_Geraeteplan.json');bindingProfileInfo('Positionsdatei exportiert. Keine HA-Zuordnungen oder Messwerte enthalten.');}catch(error){bindingProfileInfo(error.message);}};
 $('marker-layout-import').onclick=()=>file.click();
 file.onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>100000)throw Error('Geräteplan zu groß.');const incoming=await decodeMarkerLayout(m,JSON.parse(await f.text()),Core);if(model!==m||!$('bindings-dialog').open)return;const merged=mergeMarkerLayout(draft.markers,incoming);validateCoverMarkers(m,merged);draft.markers=merged;drawMarkers();bindingProfileInfo(incoming.length+' Geräte aus Datei im Dialogentwurf. Bestehende HA-Zuordnungen bleiben erhalten. Erst Übernehmen oder Speichern wendet an.');}catch(error){bindingProfileInfo(error.message);}};
 $('apply-bindings').onclick=()=>apply(false);$('save-binding-profile').onclick=()=>apply(true);$('bindings-dialog').showModal();
}
if(ha){
 for(const id of ['open-model','current-project','demo-project','drafts-open'])$(id).hidden=true;
 for(const id of ['ha-config','ha-history'])$(id).hidden=false;
 const historyButton=document.createElement('button');historyButton.type='button';historyButton.id='timeline-ha-history';historyButton.textContent='24h aus HA laden';historyButton.title='Verlauf der zugeordneten Sensoren aus HA laden';historyButton.onclick=()=>$('ha-history').click();$('timeline-host').querySelector('.tb-timeline header').insertBefore(historyButton,$('timeline-host').querySelector('.tb-timeline-live'));
 $('ha-config').onclick=()=>model&&showBindings();$('ha-history').onclick=()=>{if(model){status('24-Stunden-Verlauf wird aus dem HA-Recorder geladen …');post('studio-history');}};
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent||e.data?.thermobuilder!==true)return;const d=e.data;try{
 if(d.type==='studio-model'){studioModelRevision=d.revision;roomBindingPending=null;roomBindingUI.clear();if(d.model)setModel(d.model,{isReal:true});else status('Noch kein gespeichertes HA-Projekt. Bitte zuerst im Plan-Editor speichern.');}
 if(d.type==='studio-profile'&&model){$('ha-config').disabled=false;profileSupported=d.supported===true;profileSaved=!!d.bindings;if(d.bindings)activateBindings(d.bindings);bindingProfileInfo();if(profileSaved)status('Gespeichertes HA-Zuordnungsprofil geladen.','good');renderRoomBindings();}
 if(d.type==='studio-profile-saved'&&model){profilePending=false;profileSupported=true;profileSaved=true;activateBindings(d.bindings);bindingProfileInfo();$('bindings-dialog').close();renderRoomBindings();status('Zuordnungen dauerhaft im privaten HA-Profil gespeichert. Keine Gerätesteuerung.','good');}
 if(d.type==='studio-profile-error'){profilePending=false;renderRoomBindings();bindingProfileInfo(d.message??'Profil konnte nicht gespeichert werden.');status('Profil nicht gespeichert.','bad');}
 if(d.type==='studio-catalog'){catalog=Array.isArray(d.entities)?d.entities:[];roomAreas=Array.isArray(d.areas)?d.areas:[];registryAvailable=d.registryAvailable===true;renderRoomBindings();}
 if(d.type==='studio-room-binding-saved'&&roomBindingPending?.requestId===d.requestId){validateModel(d.model,Core,LiveData);model=d.model;studioModelRevision=d.revision;roomBindingPending=null;history=null;liveEvents=[];liveSamples=[];timeline.setHistory(null);render();status('Sensorzuordnung gespeichert.','good');}
 if(d.type==='studio-room-binding-error'&&roomBindingPending?.requestId===d.requestId){roomBindingPending=null;renderRoomBindings();status(d.message,'bad');}
 if(d.type==='studio-radiator-saved'&&nominalPending&&d.requestId===nominalPending.requestId){const pending=nominalPending;clearTimeout(pending.timer);nominalPending=null;try{validateModel(d.model,Core,LiveData);if(d.componentId!==pending.componentId)throw Error('Speicherbestätigung passt nicht zum Heizkörper.');if(model===pending.originModel&&real){model=d.model;studioModelRevision=d.revision;render();}pending.resolve();status('Heizkörper-Nenndaten dauerhaft in HA gespeichert. Keine Gerätesteuerung.','good');}catch(error){nominalBlocked=true;pending.reject(error);status('Speicherbestätigung nicht eindeutig. Studio neu laden.','bad');}}
 if(d.type==='studio-radiator-error'&&nominalPending&&d.requestId===nominalPending.requestId){const pending=nominalPending;clearTimeout(pending.timer);nominalPending=null;pending.reject(Error(d.message||'Nenndaten nicht gespeichert.'));status('Heizkörper-Nenndaten nicht gespeichert.','bad');}
 if(d.type==='studio-live'&&model){$('ha-config').disabled=false;const next=d.snapshot;if(!next||!Number.isFinite(next.at))return;const events=observedEvents(live,next,model);liveEvents=[...liveEvents,...events].filter(e=>e.at>=next.at-86400000).slice(-2000);if(!liveSamples.length||next.at-liveSamples.at(-1).at>=60000)liveSamples.push(next);liveSamples=liveSamples.filter(s=>s.at>=next.at-86400000).slice(-1441);live=next;timeline.setLive(live,{source:'live'});}
 if(d.type==='studio-history'&&model){setHistory(d.history);status(history.frames.length+' aufgezeichnete Momentaufnahmen geladen. Keine Steueraktionen.','good');}
 if(d.type==='studio-error')status(d.message,'bad');
 if(d.type==='studio-revoke'){location.reload();}
 }catch(err){status(err.message,'bad');}});
 render();post('studio-ready');
}else{$('ha-config').hidden=false;$('ha-config').textContent='Geräteplanung';$('ha-config').onclick=()=>model&&localLayoutReady&&showBindings();$('bindings-heading').textContent='Geräteplanung';$('bindings-description').textContent='Plane Geräte ohne HA. Die Positionsdatei enthält keine Sensorzuordnungen und kann in HA bei exakt demselben Grundriss importiert werden.';$('save-binding-profile').textContent='Lokal speichern';$('apply-bindings').textContent='Planung übernehmen';try{if(location.hash==='#editor-preview'){const p=StudioTransfer.loadPreview(sessionStorage,validateTransfer);if(!p)throw Error('Keine Editorübergabe in diesem Tab. Bitte Projekt laden.');setModel(p.model);draftId=p.draftId;status('Aktueller Plan aus dem Editor als unveränderte Arbeitskopie angezeigt. Keine Messdaten oder Demo-Verläufe übernommen.','good');}else demo();}catch(e){status(e.message,'bad');render();console.error(e);}}
