/* ThermoBuilder Home Assistant cards — read-only, native or portable export. */
class ThermoplanCard extends HTMLElement {
 constructor(){
  super();this.attachShadow({mode:'open'});this._native=THERMOPLAN_MODEL===null;this._thermal=false;
  this._yaw=-.65;this._pitch=.65;this._appearance='neon';this._heat=false;this._cut=false;this._interiorMode='auto';this._zoom=1;this._pan=[0,0];this._focus=null;
  this._startPerspektiveAngewendet=false;this._projectId=null;this._studioDeckkraft=null;this._signature='';this._revision=null;this._generation=0;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._warnungsRegistry=[];this._warnungsRegistryAt=0;this._liveData={};this._previousLive=null;
  this._feed=[];this._events=null;this._feedAnsichtZuletzt=null;this._pointers=new Map();this._raf=null;this._gestureFrame=null;this._scene=null;
 }
 connectedCallback(){this._connected=true;this._webglRetried=false;clearInterval(this._timer);if(this._native){this._loadModel();this._timer=setInterval(()=>this._loadModel(),60000);}this._refresh(true);}
 disconnectedCallback(){this._warnungsLeser=null;if(this._renderer){try{this._resume3DView=this._renderer.getView();}catch(e){}}this._dispose3D();this._shell=null;this._connected=false;this._generation++;clearInterval(this._timer);this._loading=false;this._stopAnimation();this._pointers.clear();}
 setConfig(config){this._startPerspektiveAngewendet=false;this._dispose3D();this._resume3DView=null;this._webglRetried=false;this._config=config||{};this._appearance=this._config.appearance==='architectural'?'architectural':'neon';if(!this._native){this._model=JSON.parse(JSON.stringify(THERMOPLAN_MODEL));this._startPerspektiveAnwenden();this._room=this._model.rooms[0]?.id;this._events=null;this._feed=[];}this._signature='';this._shell=null;this._refresh(true);if(this._native&&this._connected)this._loadModel();}
 set hass(hass){
  const previousUser=this._hass?.user?.id;this._hass=hass;
  if(this._native&&(!hass?.user?.is_admin||(previousUser&&previousUser!==hass.user.id))){this._generation++;this._loading=false;this._clearModel();this._error='Administrator-Anmeldung erforderlich.';}
  if(this._native&&!this._model&&this._connected&&hass?.user?.is_admin&&Date.now()-(this._lastLoad||0)>5000)this._loadModel();
  this._refresh();
 }
 _clearModel(){this._warnungsLeser=null;this._startPerspektiveAngewendet=false;this._projectId=null;this._studioDeckkraft=null;this._dispose3D();this._resume3DView=null;this._model=null;this._modellKontextCache=null;this._waermeCache=null;this._result=null;this._normWaermeCache=null;this._schaetzCache=null;this._waermestromSchaetzungen=null;this._szenenModell=null;this._szenenDaten=null;this._revision=null;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._warnungsRegistry=[];this._warnungsRegistryAt=0;this._events=null;this._feed=[];this._feedAnsichtZuletzt=null;this._liveData={};this._previousLive=null;this._signature='';this._room=null;this._focus=null;this._zoom=1;this._pan=[0,0];this._cut=false;this._interiorMode='auto';this._pointers.clear();this._stopAnimation();this._shell=null;this._scene=null;}
 _startPerspektiveAnwenden(profil){if(this._startPerspektiveAngewendet||!this._model)return;this._startPerspektiveAngewendet=true;let p=Core.startPerspektiveStandard;try{p=Core.startPerspektiveAusQuelle(this._native,profil,this._native?null:localStorage);}catch{}const k=Core.startPerspektiveKamera(p,this._model.northAzimuthDegrees);this._yaw=k.yaw;this._pitch=k.pitch;}

 _loadSensorExpectations(){return import("/thermobuilder-assets/studio/room-bindings.mjs");}
 async _loadModel(){
  if(!this._native||!this._connected||!this._hass?.user?.is_admin||this._loading)return;
  this._lastLoad=Date.now();this._loading=true;const generation=++this._generation,user=this._hass.user.id;
  try{
   const response=await this._hass.callWS({type:'thermobuilder/get_model'});
   if(generation!==this._generation||!this._connected||!this._hass?.user?.is_admin||user!==this._hass.user.id)return;
   if(!response?.model){this._clearModel();this._error='Noch kein Projekt gespeichert. Öffne ThermoBuilder und speichere dein Modell in HA.';this._render();return;}
   const projekt=typeof response.project_id==='string'&&response.project_id?response.project_id:null;
   // Known project identities must never share view state; legacy responses without
   // an identity may only retain state on compatible geometry.
   if(this._model&&projekt!==this._projectId)this._clearModel();
   this._projectId=projekt;
   const profil=Number.isSafeInteger(response.view_profile?.revision)&&response.view_profile.revision>=0?response.view_profile:null;
   const darstellung=profil?.studioDisplay,deckkraft=(wert,standard)=>Number.isInteger(wert)&&wert>=10&&wert<=100&&wert%10===0?wert:standard,neu={wallOpacity:deckkraft(darstellung?.wallOpacity,20),doorOpacity:deckkraft(darstellung?.doorOpacity,30)},ansichtGeaendert=JSON.stringify(neu)!==JSON.stringify(this._studioDeckkraft);this._studioDeckkraft=neu;
   if(this._revision!==response.revision||!this._model){
    // Compare canonical geometry only when a model revision arrives, never for
    // individual sensor snapshots. A rename or thermal edit is not a new camera.
    const geometrieKompatibel=this._model&&Core.geometrySignature(this._model)===Core.geometrySignature(response.model)&&JSON.stringify(Core.modelBounds(this._model))===JSON.stringify(Core.modelBounds(response.model));
    const fokusVorhanden=!this._focus||response.model.rooms.some(raum=>raum.id===this._focus);
    if(!geometrieKompatibel||!fokusVorhanden){this._stopAnimation();this._pointers.clear();this._resume3DView=null;this._focus=null;this._zoom=1;this._pan=[0,0];this._needs3DFit=true;}
    this._modellKontextCache=null;this._waermeCache=null;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._model=response.model;this._startPerspektiveAnwenden(response.view_profile);this._revision=response.revision;this._room=this._model.rooms.some(r=>r.id===this._room)?this._room:this._model.rooms[0]?.id;this._signature='';this._events=null;this._feed=[];this._previousLive=null;this._liveData={};this._error=null;this._refresh(true);
   }else if(ansichtGeaendert)this._refresh(true);
   // Identical optional/required sensor semantics to the full Studio. Do not flag unbound objects while the profile is unknown.
   try{
    const [profil,regeln]=await Promise.all([this._hass.callWS({type:'thermobuilder/get_studio_bindings'}),this._loadSensorExpectations()]);
    if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;
    if(profil?.model_revision!==response.revision||!Number.isSafeInteger(profil.profile_revision))throw Error('Profile revision mismatch');
    const notIntended=regeln.effektiveNichtVorgesehen(this._model,profil.bindings??regeln.sensorVorgabenOptional());
    if(!this._profileReady||this._profileRevision!==profil.profile_revision||JSON.stringify(notIntended)!==JSON.stringify(this._notIntended)){
      const nextKontakt=profil.bindings??{};if(JSON.stringify(this._kontaktProfil?.contactPolarities??{})!==JSON.stringify(nextKontakt.contactPolarities??{}))this._events=null;this._kontaktProfil=nextKontakt;this._profileReady=true;this._profileRevision=profil.profile_revision;this._notIntended=notIntended;this._refresh(true);
    }
    if(Date.now()-(this._warnungsRegistryAt||0)>300000){this._warnungsRegistryAt=Date.now();try{const regeln=await import('/thermobuilder-assets/studio/statusmeldungen.mjs');if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;this._warnungsRegeln=regeln;this._refresh(true);const registry=await this._hass.callWS({type:'config/entity_registry/list'});if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;this._warnungsRegistry=Array.isArray(registry)?registry:[];this._refresh(true);}catch{/* old or unavailable HA registry: no invented diagnostics */}}
   }catch(error){if(generation===this._generation&&this._profileReady){this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._refresh(true);}}
  }catch(error){if(generation===this._generation){this._clearModel();this._error='HA-Modell nicht verfügbar. Bitte Integrationsstatus prüfen.';this._render();}}
  finally{if(generation===this._generation)this._loading=false;}
 }
 // The model is replaced on a new HA revision, never edited by the read-only card.
 // Keep only model-bound projections; every actual measurement still comes from the current snapshot.
 _modellKontext(){
  if(this._modellKontextCache?.modell!==this._model){
   const mapping=LiveData.mapping(this._model),raumNachId=new Map(),bauteileNachRaum=new Map();
   for(const raum of this._model.rooms){raumNachId.set(raum.id,raum);bauteileNachRaum.set(raum.id,[]);}
   for(const bauteil of this._model.components)bauteileNachRaum.get(bauteil.room)?.push(bauteil);
   this._modellKontextCache={modell:this._model,mapping,entitaeten:LiveData.mappedIds(mapping),raumNachId,bauteileNachRaum,positionen:new Map()};
  }
  return this._modellKontextCache;
 }
 _refresh(force=false){
  if(!this._model){this._render();return;}
  // Model and state snapshots arrive independently. A missing first state snapshot is loading,
  // not a device outage. Preserve actual prior events without displaying stale measurements.
  const zustandsdatenFehlen=!this._hass?.states&&this._hass?.connected!==false&&this._hass?.connection?.connected!==false;
  if(zustandsdatenFehlen){if(force||this._signature!=='ha-zustandsdaten-warten'){this._signature='ha-zustandsdaten-warten';this._previousLive=this._liveData;this._liveData={status:{outside:{status:'pending',reason:'HA-Messdaten werden geladen'}}};this._render(true);}return;}
  const {mapping,entitaeten}=this._modellKontext();if(!this._warnungsLeser&&this._warnungsRegeln)this._warnungsLeser=this._warnungsRegeln.erstelleGeraeteDiagnoseLeser();
  const diag=this._warnungsLeser?.(this._warnungsRegistry,this._hass?.states,entitaeten)??{},live=LiveData.collect(this._hass,mapping,this._native?(this._profileReady?this._kontaktProfil:null):{},diag,entitaeten),signature=JSON.stringify(live);
  if(force||signature!==this._signature){this._signature=signature;this._previousLive=this._liveData;this._liveData=live;if(!this._thermal)this._collectEvents();this._render(force);}
 }
 _live(){return this._liveData;}
 // Core.calc consumes only the model and these measured temperatures. Status,
 // humidity, targets, timestamps and camera updates cannot alter the heat balance.
 _waermeErgebnis(){
  const live=this._live(),schluessel=JSON.stringify({outside:live.outside,temps:live.temps,thermostats:live.thermostats});
  if(this._waermeCache?.modell!==this._model||this._waermeCache.schluessel!==schluessel){
   this._waermeCache={modell:this._model,schluessel,ergebnis:Core.calc(this._model,'live',live)};
  }
  return this._result=this._waermeCache.ergebnis;
 }
 _modellbedarf(res=this._waermeErgebnis()){
  const live=this._live(),bereit=(!this._native||this._profileReady)&&live.status?.outside?.status!=='pending';
  if(this._modellbedarfCache?.ergebnis!==res||this._modellbedarfCache.bereit!==bereit)this._modellbedarfCache={ergebnis:res,bereit,werte:Core.modellbedarfAnzeige(this._model,live,res,bereit)};
  return this._modellbedarfCache.werte;
 }
 _collectEvents(){
  const m=this._model,l=this._liveData,now=Date.now(),next=new Map(),initial=this._events===null,prev=this._events||new Map();
  const add=(id,room,label,kind,state,reason='',source='',pruefgrund=null)=>{if(state==='unbound')return;next.set(id,{room,label,kind,state,reason,source,pruefgrund});};
  add('outside',null,'Außentemperatur','sensor',l.status?.outside?.status||'unbound',l.status?.outside?.reason,m.outsideSensor??'',l.status?.outside?.pruefgrund);
  for(const r of m.rooms){const s=l.status?.rooms?.[r.id]||{};
   for(const [k,label] of [['temps','Raumtemperatur'],['thermostats','Thermostat'],['targets','Solltemperatur'],['humidity','Luftfeuchte']])if(s[k])add('room:'+r.id+':'+k,r.id,r.name+' · '+label,'sensor',s[k].status,s[k].reason,'',s[k].pruefgrund);
  }
  for(const c of m.components){const s=l.components?.[c.id],r=this._modellKontext().raumNachId.get(c.room),label=(r?.name?r.name+' · ':'')+(c.name||Core.types[c.type]?.label||c.type);if(Core.hasPaneLeaves(c)){for(const [i,p] of c.panes.entries()){if(!p.leaf?.contactSensor)continue;const q=Core.leafState(p,s?.leaves);if(q.status==='unknown')continue;const kind=p.leaf.role==='door'?'door':'window';add('leaf:'+c.id+':'+p.leaf.id,c.room,label+' · '+(kind==='door'?'Balkontür':'Flügel')+' '+(i+1),kind,q.status==='valid'?(q.open?'open':'closed'):'invalid',s?.leaves?.[p.leaf.id]?.reason,'',s?.leaves?.[p.leaf.id]?.pruefgrund);}continue;}if(!s||s.status==='unbound'||s.status==='pending')continue;
   if(s.status!=='valid')add('part:'+c.id,c.room,label,'device','invalid',s.reason,'',s.pruefgrund);
   else if(c.type==='ventilation')add('part:'+c.id,c.room,label,'vent',s.running?'running':'stopped');
   else add('part:'+c.id,c.room,label,c.type==='door'?'door':'window',s.open?'open':'closed');
  }
  for(const [id,x] of next){
   const old=prev.get(id);if(x.state==='pending')continue;if(old&&old.state===x.state&&old.kind===x.kind&&old.source===x.source&&old.reason===x.reason&&old.pruefgrund===x.pruefgrund)continue;
   let text='',severity='info',icon='mdi:information-outline';
   if(x.state==='invalid'&&x.pruefgrund==='daten'){text='Messdaten prüfen'+(x.reason?' · '+x.reason:'');severity='warning';icon='mdi:alert-outline';}
   else if(x.state==='invalid'){text=(id==='outside'?'HA-Entität nicht verfügbar':'Nicht verfügbar')+(x.reason?' · '+(id==='outside'&&x.reason==='Offline / unavailable'?'HA-Zustand: unavailable':x.reason):'');severity='error';icon='mdi:alert-circle-outline';}
   else if(old?.state==='invalid'&&x.state!=='invalid'){text=(old.pruefgrund==='daten'?'Messdaten wieder gültig':'Wieder verfügbar')+(x.state==='open'?' · geöffnet':x.state==='running'?' · läuft':x.state==='closed'?' · geschlossen':x.state==='stopped'?' · gestoppt':'');severity='success';icon='mdi:check-circle-outline';}
   else if(x.state==='open'){text=initial||!old?'Ist geöffnet':'Geöffnet';severity='warning';icon=x.kind==='door'?'mdi:door-open':'mdi:window-open-variant';}
   else if(x.state==='running'){text=initial||!old?'Läuft':'Gestartet';icon='mdi:fan';}
   else if(old&&x.state==='closed'){text='Geschlossen';severity='success';icon=x.kind==='door'?'mdi:door-closed':'mdi:window-closed-variant';}
   else if(old&&x.state==='stopped'){text='Gestoppt';icon='mdi:fan-off';}
   if(text)this._feed.unshift({id,room:x.room,label:x.label,text,severity,icon,at:now,initial:!old,state:x.state,source:x.source});
  }
  this._feed=this._feed.slice(0,20);this._events=next;
 }
 _szenenSignatur(live){
  // Room labels display availability and explicit warnings, not raw humidity,
  // target values or timestamps. Component states still fully determine motion.
  const status=Object.fromEntries(Object.entries(live.status?.rooms??{}).map(([id,rollen])=>[id,Object.fromEntries(Object.entries(rollen).map(([rolle,wert])=>[rolle,{status:wert?.status,reason:wert?.reason,pruefgrund:wert?.pruefgrund,deviceAlert:wert?.deviceAlert}]))]));
  return JSON.stringify({outside:live.outside,temps:live.temps,thermostats:live.thermostats,components:live.components,status,geraeteDiagnosen:live.geraeteDiagnosen,sensorErwartungen:live.sensorErwartungen});
 }
 _render(forceScene=false){
  const esc=Core.esc;
  if(!this._model){this._shell=null;this._scene=null;this.shadowRoot.innerHTML='<ha-card><div style="padding:18px"><b>ThermoBuilder</b><p>'+esc(this._error||'Warte auf Home Assistant …')+'</p>'+(this._native?'<button id="refresh-model">Modell neu laden</button>':'')+'</div></ha-card>';const b=this.shadowRoot.getElementById('refresh-model');if(b)b.onclick=()=>this._loadModel();return;}
  if(this._thermal){this._renderThermal();return;}
  if(this._shell!=='object'){this._createObjectShell();forceScene=true;}
  // The scene owns the current heat result; unchanged scene inputs cannot
  // change its calculation. Read-only time metadata still updates in _refresh.
  const szene=this._szenenSignatur(this._live());
  if(forceScene||this._szenenModell!==this._model||this._szenenDaten!==szene){this._szenenModell=this._model;this._szenenDaten=szene;this._renderScene(false);}
  else this._previousLive=null;
  this._renderFeedWennNoetig();this._try3D();
 }
 _createObjectShell(){
  this._shell='object';this.shadowRoot.innerHTML='<style>'+ThermoplanCard.styles+'</style><ha-card class="object"><header><span class="title">'+Core.esc(this._config?.title||'Zuhause')+'</span><div class="actions"><button id="theme" class="icon" title="Ansicht wechseln" aria-label="Ansicht wechseln"><ha-icon icon="mdi:theme-light-dark"></ha-icon></button><button id="heat" class="icon" title="Wärmeströme ein/aus" aria-label="Wärmeströme ein/aus"><ha-icon icon="mdi:heat-wave"></ha-icon></button><button id="side" class="icon" title="Innen-/Außenansicht" aria-label="Innen-/Außenansicht"><ha-icon icon="mdi:home-outline"></ha-icon></button><button id="fit" class="icon" title="Gesamtansicht" aria-label="Gesamtansicht"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button>'+(this._native?'<button id="refresh-model" class="icon" title="Modell neu laden" aria-label="Modell neu laden"><ha-icon icon="mdi:refresh"></ha-icon></button>':'')+'</div></header><div class="stage" id="scene-stage"><div id="focus-label" class="focus-label" hidden></div><svg id="draw" aria-label="Interaktive 3D-Wohnung, mit Maus oder Touch drehen und zoomen" role="application" tabindex="0" preserveAspectRatio="xMidYMid meet"></svg><div id="webgl" class="webgl-host" hidden></div><div class="hint"><ha-icon icon="mdi:gesture-swipe"></ha-icon> Ziehen · Zoomen · Raum antippen</div></div><p id="heat-note" class="small" style="margin:8px 16px" hidden></p><details id="heat-balance" style="margin:8px 16px" hidden><summary>Wärmebilanz je Raum</summary><pre id="heat-balance-text" style="white-space:pre-wrap;max-height:40vh;overflow:auto"></pre></details><section class="feed"><div class="feedhead"><b>Aktivität</b><span>Seit Öffnen der Karte</span></div><div id="events" aria-live="polite"></div><button id="more" class="plain" hidden></button></section><dialog id="heat-detail-dialog" aria-label="Berechneter Wärmestrom" style="color:inherit;background:var(--ha-card-background,#17242c);border:1px solid var(--divider-color,#406071);border-radius:12px;max-width:min(90vw,480px)"><b>Berechneter Wärmestrom</b><pre id="heat-detail-text" style="white-space:pre-wrap;max-height:55vh;overflow:auto"></pre><button id="heat-detail-close" type="button">Schließen</button></dialog></ha-card>';
  const get=id=>this.shadowRoot.getElementById(id);this._scene=get('draw');
  if(get('heat-detail-close'))get('heat-detail-close').onclick=()=>{const dialog=get('heat-detail-dialog');if(typeof dialog?.close==='function')dialog.close();else if(dialog)dialog.open=false;};
  get('theme').onclick=()=>this._toggleAppearance();this._applyStyle();
  get('heat').onclick=()=>{this._heat=!this._heat;this._renderScene(false);};
  get('side').onclick=()=>{this._interiorMode=this._interiorMode==='auto'?'innen':this._interiorMode==='innen'?'aussen':'auto';this._cut=this._interiorMode==='innen';this._renderScene(false);};
  get('fit').onclick=()=>this._resetCamera(true);
  if(get('refresh-model'))get('refresh-model').onclick=()=>this._loadModel();
  get('more').onclick=()=>{this._showMore=!this._showMore;this._renderFeedWennNoetig();};
  const s=this._scene;
  s.onpointerdown=e=>this._pointerDown(e);s.onpointermove=e=>this._pointerMove(e);s.onpointerup=e=>this._pointerUp(e,false);s.onpointercancel=e=>this._pointerUp(e,true);s.onlostpointercapture=e=>{if(this._pointers.has(e.pointerId))this._pointerUp(e,true);};
  s.oncontextmenu=e=>e.preventDefault();s.ondblclick=e=>{e.preventDefault();this._resetCamera(true);};
  if(s.addEventListener)s.addEventListener('wheel',e=>{e.preventDefault();this._stopAnimation();this._releaseFocus();this._zoom=Core.clamp(this._zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?s.clientHeight:1)*.0015),.8,5);this._renderScene(false);},{passive:false});
  s.onkeydown=e=>{const key=e.key,pfeil=e.target.closest?.('[data-heat-arrow]');if(pfeil&&['Enter',' '].includes(key)){e.preventDefault();this._waermestromAnzeigen({room:pfeil.getAttribute('data-heat-room'),detail:pfeil.getAttribute('data-heat-detail')});return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home','Escape'].includes(key))return;e.preventDefault();if(key==='Home'||key==='Escape'){this._resetCamera(true);return;}this._stopAnimation();if(key==='ArrowLeft')this._yaw+=.12;if(key==='ArrowRight')this._yaw-=.12;if(key==='ArrowUp')this._pitch=Core.roomPitch(this._pitch+.10);if(key==='ArrowDown')this._pitch=Core.roomPitch(this._pitch-.10);if(key==='+'){this._releaseFocus();this._zoom=Core.clamp(this._zoom*1.15,.8,5);}if(key==='-'){this._releaseFocus();this._zoom=Core.clamp(this._zoom/1.15,.8,5);}this._renderScene(false);};
 }
 _waermestromAnzeigen({room,detail}){const text=Core.waermestromDetailText(this._result,room,detail,'Live-Messwerte als Modell-Eingabe',this._waermestromSchaetzungen);if(!text)return;const dialog=this.shadowRoot.getElementById('heat-detail-dialog'),inhalt=this.shadowRoot.getElementById('heat-detail-text');if(!dialog||!inhalt)return;inhalt.textContent=text;if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.open=true;}}
 _applyStyle(){
  const q=id=>this.shadowRoot.getElementById(id),isNeon=this._appearance==='neon';q('scene-stage')?.setAttribute?.('data-appearance',this._appearance);
  const control=q('theme');if(control){const title=isNeon?'Plastische Ansicht zeigen':'Neon-Live-Ansicht zeigen';control.setAttribute?.('aria-label',title);control.setAttribute?.('title',title);control.setAttribute?.('aria-pressed',String(isNeon));}
  this._renderer?.setStyle?.(this._appearance);
 }
 _toggleAppearance(){this._appearance=this._appearance==='neon'?'architectural':'neon';this._applyStyle();if(!this._renderer)this._renderScene(false);}
 _dispose3D(){if(this._retry3DTimer&&typeof clearTimeout==='function')clearTimeout(this._retry3DTimer);this._retry3DTimer=null;this._rendererGeneration=(this._rendererGeneration||0)+1;this._rendererLoading=false;try{this._renderer?.dispose();}catch(e){}this._renderer=null;this._rendererAttempted=false;this._cutKey='';}
 _try3D(){
  if(!this._connected||!this._native||this._config?.renderer==='svg'||this._thermal||this._rendererAttempted||typeof document!=='object')return;
  const host=this.shadowRoot.getElementById('webgl'),svg=this._scene;if(!host||!svg)return;
  this._rendererAttempted=true;this._rendererLoading=true;const generation=(this._rendererGeneration||0)+1;this._rendererGeneration=generation;
  Promise.all([import('/thermobuilder-assets/scene-3d.mjs?v=neon-dashboard-2'),import('/thermobuilder-assets/studio/outdoor.mjs').catch(()=>null)]).then(([module,outdoor])=>{
   if(generation!==this._rendererGeneration||!this._connected||!this._model||host!==this.shadowRoot.getElementById('webgl'))return;
   try{
    const startBlick={yaw:this._yaw,pitch:this._pitch};this._outdoorSurfaces=outdoor?.outdoorSurfaces;host.hidden=false;this._renderer=module.createScene3D(host,{style:this._appearance,presentation:'dashboard',heatArrowOverlay:true,schnittAnteilBerechnen:Core.automatischerSchnittAnteil,onHeatArrowSelect:ziel=>this._waermestromAnzeigen(ziel),onRoomSelect:id=>{if(!this._model)return;this._focus=id||null;const warInnen=this._cut;if(id){this._room=id;this._cut=true;this._interiorMode='auto';this._renderer?.setCutawayMode?.('auto');}if(this._heat||id&&!warInnen)this._renderScene(false);this._setFocusLabel();},onFocusChange:id=>{this._focus=id||null;this._setFocusLabel();},onViewChange:v=>{if(!this._renderer||!this._model)return;this._yaw=v.yaw;this._pitch=Core.roomPitch(v.pitch);const key=this._cutSignature();if(key!==this._cutKey)this._renderScene(false);},onError:()=>this._fallback3D(true)});
    svg.setAttribute('hidden','');host.hidden=false;this._needs3DFit=true;this._renderScene(false);if(this._renderer){this._applyStyle();const v=this._resume3DView;this._resume3DView=null;if(v){if(v.focused){this._renderer.setView({yaw:v.yaw,pitch:v.pitch});this._renderer.focusRoom(v.focused,{animate:false});}else{this._renderer.setView(v);}}else this._renderer.setView(startBlick);host.dataset.renderer='webgl';}
   }catch(error){this._fallback3D();}
  }).catch(()=>{if(generation===this._rendererGeneration)this._fallback3D();}).finally(()=>{if(generation===this._rendererGeneration)this._rendererLoading=false;});
 }
 _fallback3D(retry=false){
  const renderer=this._renderer;if(renderer){try{this._resume3DView=renderer.getView();}catch(e){}}this._renderer=null;try{renderer?.dispose();}catch(e){}this._rendererAttempted=true;this._rendererLoading=false;
  const host=this.shadowRoot.getElementById('webgl');if(host){host.hidden=true;host.removeAttribute('data-renderer');}if(this._scene){this._scene.removeAttribute('hidden');if(this._model)this._renderScene(false);}
  if(retry&&this._connected&&this._model&&!this._webglRetried&&typeof setTimeout==='function'){
   this._webglRetried=true;const generation=this._rendererGeneration;
   this._retry3DTimer=setTimeout(()=>{this._retry3DTimer=null;if(this._connected&&this._model&&generation===this._rendererGeneration){this._rendererAttempted=false;this._try3D();}},1200);
  }
 }
 _cutSignature(){if(this._renderer?.setCutawayMode&&this._dynamicExterior)return 'automatic';if(!this._cut||!this._model)return 'outside';const a=Math.sin(this._yaw),b=Math.cos(this._yaw);return this._model.rooms.map(r=>Core.geometry(r).walls.map(w=>{const n=Core.normal(w),v=n[0]*a+n[1]*b;return v>.15?'1':v<-.15?'-':'0';}).join('')).join('|');}
 _renderHeatBalance(res=this._result){const bilanz=this.shadowRoot.getElementById('heat-balance');if(!bilanz)return;bilanz.hidden=!this._heat;const raeume=(res?.rooms??[]).filter(row=>!Core.isSpecial(row.r)&&(!this._focus||row.r.id===this._focus));this.shadowRoot.getElementById('heat-balance-text').textContent=this._heat?raeume.map(Core.waermebilanzText).join('\n\n'):'';}
 _setFocusLabel(){this._renderHeatBalance();const node=this.shadowRoot.getElementById('focus-label');if(!node)return;node.hidden=!this._focus;node.textContent=this._model?.rooms.find(r=>r.id===this._focus)?.name||'';}
 _roomLabels(){const kontext=this._modellKontext();return this._model.rooms.filter(r=>!Core.isSpecial(r)).map(r=>{if(!kontext.positionen.has(r.id))kontext.positionen.set(r.id,[...Core.roomLabelAnchor(r,Core.geometry(r)),.12]);const slots=[],add=(id,key,lesung)=>slots.push({id,key,lesung}),status=this._liveData.status?.rooms?.[r.id]??{};for(const [field,k] of [['sensor','temps'],['thermostat','thermostats'],['targetSensor','targets'],['humiditySensor','humidity']])add(r[field],'room|'+r.id+'|'+field,status[k]);for(const c of kontext.bauteileNachRaum.get(r.id)??[]){const live=this._liveData.components?.[c.id];if(Core.hasPaneLeaves(c)){for(const p of c.panes??[])if(p.leaf)add(p.leaf.contactSensor,'component|'+c.id+'|leaf:'+p.leaf.id,live?.leaves?.[p.leaf.id]);}else if(['window','balcony','door','ventilation'].includes(c.type)){const field=c.type==='ventilation'?'ventStatus':'contactSensor';add(c[field],'component|'+c.id+'|'+field,live);}}const regeln=this._warnungsRegeln,hinweise=slots.flatMap(slot=>{const meldung=regeln?.klassifiziereMeldung({gebunden:!!slot.id,erwartet:!this._notIntended.includes(slot.key),live:true,profilBereit:!this._native||this._profileReady,lesung:slot.lesung,diagnosen:this._liveData.geraeteDiagnosen?.[slot.id]});return meldung?meldung.gruende:[];});const art=['offline','unbound','warning'].find(a=>hinweise.some(h=>h.art===a)),stil=art&&regeln?.meldungsStile[art];return {id:r.id,name:r.name,position:kontext.positionen.get(r.id),...(stil?{deviceAlert:art,color:stil.farbe,title:hinweise.map(h=>h.text).join(' · ')}:{})};});}
 _pointerDown(e){
  if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;this._stopAnimation();const s=this._scene;
  if(!this._pointers.size)this._gestureMoved=false;
  this._pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,room:e.target.closest?.('[data-room]')?.getAttribute('data-room')??null,heatRoom:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-room'),heatDetail:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-detail'),pan:e.button===1||e.button===2||e.shiftKey});
  try{s.setPointerCapture?.(e.pointerId);}catch(err){}if(this._pointers.size>1)this._gestureMoved=true;
 }
 _pointerMove(e){
  const p=this._pointers.get(e.pointerId);if(!p)return;const old=[...this._pointers.values()].map(q=>({...q})),dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;if(Math.hypot(p.x-p.startX,p.y-p.startY)>5)this._gestureMoved=true;
  if(!this._gestureMoved)return;e.preventDefault();const pts=[...this._pointers.values()],s=this._scene,rect=s.getBoundingClientRect?.(),vb=this._currentBox;
  if(pts.length>1){const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d0=dist(old[0],old[1]),d1=dist(pts[0],pts[1]);this._releaseFocus();if(d0>2&&d1>2)this._zoom=Core.clamp(this._zoom*d1/d0,.8,5);if(rect&&vb){this._pan[0]-=((pts[0].x+pts[1].x)-(old[0].x+old[1].x))/2*vb[2]/Math.max(1,rect.width);this._pan[1]-=((pts[0].y+pts[1].y)-(old[0].y+old[1].y))/2*vb[3]/Math.max(1,rect.height);}}
  else if(p.pan&&rect&&vb){this._releaseFocus();this._pan[0]-=dx*vb[2]/Math.max(1,rect.width);this._pan[1]-=dy*vb[3]/Math.max(1,rect.height);}
  else{this._yaw-=dx*.009;this._pitch=Core.roomPitch(this._pitch+dy*.008);}
  if(typeof requestAnimationFrame!=='function')this._renderScene(false);else if(this._gestureFrame===null)this._gestureFrame=requestAnimationFrame(()=>{this._gestureFrame=null;if(this._scene&&this._model)this._renderScene(false);});
 }
 _pointerUp(e,cancel){
  const p=this._pointers.get(e.pointerId);if(!p)return;this._pointers.delete(e.pointerId);
  if(!cancel&&!this._gestureMoved&&!p.pan&&!this._pointers.size){if(p.heatRoom&&p.heatDetail){this._waermestromAnzeigen({room:p.heatRoom,detail:p.heatDetail});return;}if(p.room)this._focusRoom(p.room);else this._resetCamera(true);}
 }
 _focusRoom(id){
  if(!this._model.rooms.some(r=>r.id===id))return;this._focus=id;this._room=id;this._zoom=1;this._pan=[0,0];this._cut=true;this._interiorMode='auto';if(this._renderer){this._renderScene(false);this._renderer.focusRoom(id,{animate:true});this._setFocusLabel();}else this._renderScene(true);
 }
 _releaseFocus(){if(!this._focus)return;const b=this._baseBox,v=this._currentBox;if(b&&v){this._zoom=Core.clamp(Math.min(b[2]/v[2],b[3]/v[3]),.8,5);this._pan=[v[0]+v[2]/2-b[0]-b[2]/2,v[1]+v[3]/2-b[1]-b[3]/2];}this._focus=null;}
 _resetCamera(animate=false){this._stopAnimation();this._focus=null;this._zoom=1;this._pan=[0,0];this._interiorMode='auto';this._cut=false;if(this._renderer){this._renderer.setCutawayMode?.('auto');this._renderer.resetView({animate});this._setFocusLabel();}else this._renderScene(animate);}
 _stopAnimation(){if(this._gestureFrame!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(this._gestureFrame);this._gestureFrame=null;if(this._raf!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(this._raf);this._raf=null;}
 _viewBox(target,animate){
  const s=this._scene;if(!s)return;const from=this._currentBox||target;this._stopAnimation();
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set=b=>{this._currentBox=b;s.setAttribute?.('viewBox',b.join(' '));};
  if(!animate||reduced||typeof requestAnimationFrame!=='function'){set(target);return;}
  let start=null;const step=t=>{if(start===null)start=t;const u=Math.min(1,(t-start)/340),k=1-Math.pow(1-u,3);set(from.map((v,i)=>v+(target[i]-v)*k));if(u<1)this._raf=requestAnimationFrame(step);else this._raf=null;};this._raf=requestAnimationFrame(step);
 }
 _renderScene(animate){
  const s=this._scene;if(!s||!this._model)return;const m=this._model,live=this._live(),res=this._waermeErgebnis();
  this._renderHeatBalance(res);
  this._waermestromSchaetzungen=null;if(this._heat&&(!this._native||this._profileReady)&&live.status?.outside?.status!=='pending'&&res.rooms.some(row=>row.thermalReview?.released&&row.details.some(d=>!Number.isFinite(d.q)&&d.area>0))){
   if(this._normWaermeCache?.modell!==m)this._normWaermeCache={modell:m,ergebnis:Core.calc(m,'design')};
   if(this._schaetzCache?.ergebnis!==res)this._schaetzCache={ergebnis:res,werte:Core.waermestromSchaetzungen(res,this._normWaermeCache.ergebnis)};
   this._waermestromSchaetzungen=this._schaetzCache.werte;
  }
  const hinweis=this.shadowRoot.getElementById('heat-note');if(hinweis){hinweis.hidden=!this._heat;hinweis.textContent='Berechnete Wärmeströme: Orange = Verlust, Blau = Zufluss.'+(live.status?.outside?.status==='pending'?' HA-Messdaten werden geladen; Außenwand- und Fensterströme warten auf gültige Werte.':!Number.isFinite(live.outside)?' Außentemperatur fehlt.':'')+(this._native&&!this._profileReady?' Sensorprofil wird geladen; nur eindeutig belegte Wärmeflüsse werden angezeigt.':'')+(this._waermestromSchaetzungen?.size?' Gelb ~ = Norm-Ersatz für fehlende Temperatur; übrige Live-Werte vorrangig. Keine Messung.':!Number.isFinite(live.outside)&&live.status?.outside?.status!=='pending'?' Flächenströme ohne belegte Referenz werden nicht angezeigt.':'');}
  const surfaces=[],arrows=[];const optionen={waermestromSchaetzungen:this._waermestromSchaetzungen,onSurface:this._renderer?a=>surfaces.push(a):null,onHeatArrow:this._renderer?a=>arrows.push(a):null,dashboard:true,studioInnenwandDeckkraft:this._native?this._studioDeckkraft?.wallOpacity:undefined,studioInnentuerDeckkraft:this._native?this._studioDeckkraft?.doorOpacity:undefined,dashboardStyle:this._renderer?'architectural':this._appearance,compactLabels:true,heatDetails:true,labels:false,studioProfileReady:!this._native||this._profileReady,studioNotIntended:this._native?this._notIntended:[],heat:this._heat,arrows:this._heat,live,previousLive:this._previousLive,reducedMotion:typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches,cut:this._cut,outside:!this._cut,yaw:this._yaw,pitch:this._pitch};
  const selektion={room:this._focus??undefined};let basisBox=null,innen=0;
  if(!this._renderer){basisBox=Core.ansichtOrbitBox(m,this._yaw,this._pitch);const rect=s.getBoundingClientRect?.();innen=Core.automatischerSchnittAnteil({modus:this._interiorMode,fokus:!!this._focus,zoom:this._zoom,breitePx:rect?.width,hoehePx:rect?.height,svgBox:basisBox,bewegungReduziert:optionen.reducedMotion,vorher:Number(s.dataset?.interiorBlend)||0,maxZoom:5});}
  let scene=null;const automatisch=this._renderer?.setCutawayMode?Core.automatischeSchnittFlaechen(m,res,selektion,optionen):null;this._dynamicExterior=!!automatisch;
  if(automatisch){surfaces.push(...automatisch.surfaces);arrows.push(...automatisch.arrows);this._renderer.setCutawayMode(this._interiorMode);}
  else{this._renderer?.setCutawayMode?.(null);if(this._renderer)Core.isoFlaechen(m,res,selektion,{...optionen,cut:this._cut,outside:!this._cut});else scene=Core.isoSVG(m,res,selektion,{...optionen,cut:true,outside:false});}
  this._previousLive=null;
  if(this._renderer){
   try{this._cutKey=this._cutSignature();const fit=!!this._needs3DFit;this._needs3DFit=false;if(this._outdoorSurfaces)try{surfaces.push(...this._outdoorSurfaces(m,Core,{theme:'evening',railingHeight:this._config?.balcony_railings===false?0:(typeof this._config?.railing_height==='number'?this._config.railing_height:1)}));}catch(e){console.warn('ThermoBuilder outdoor geometry unavailable',e.message);}this._renderer.setSurfaces(surfaces,{fit});this._renderer.setRoomLabels?.(automatisch?this._roomLabels().map(l=>({...l,cutaway:[0,0,7,0]})):this._cut?this._roomLabels():[]);this._renderer.setHeatArrows?.(arrows);this._setFocusLabel();const q=id=>this.shadowRoot.getElementById(id);q('heat').setAttribute?.('aria-pressed',String(this._heat));q('side').setAttribute?.('aria-pressed',String(this._interiorMode==='aussen'));q('side').title=this._interiorMode==='auto'?'Automatische Innen-/Außenansicht':this._interiorMode==='innen'?'Innenansicht':'Außenansicht';return;}
   catch(error){this._fallback3D(true);return;}
  }
if(!scene)scene=Core.isoSVG(m,res,selektion,{...optionen,onSurface:null,onHeatArrow:null,cut:true,outside:false});
  const aussenBody=Core.isoSVG(m,res,selektion,{...optionen,onSurface:null,onHeatArrow:null,cut:false,outside:true,arrows:false}).body.replace(/\\bid="([^"]+)"/g,'id="aussen-$1"').replace(/url\\(#([^)]*)\\)/g,'url(#aussen-$1)');
  s.innerHTML='<g data-auto-inside="true" style="opacity:'+innen+';pointer-events:'+(innen>.5?'auto':'none')+'">'+scene.body+'</g><g data-auto-outside="true" style="opacity:'+(1-innen)+';pointer-events:'+(innen<=.5?'auto':'none')+'">'+aussenBody+'</g>';if(s.dataset)s.dataset.interiorBlend=String(innen);
  if(innen>.5)for(const label of this._roomLabels().filter(label=>label.deviceAlert)){const [x,y]=Core.projectIso(m,this._yaw,this._pitch,label.position),dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',String(x-10));dot.setAttribute('cy',String(y-14));dot.setAttribute('r','3.5');dot.setAttribute('fill',label.color);dot.setAttribute('data-device-alert',label.deviceAlert);dot.setAttribute('data-room',label.id);const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=label.title;dot.append(title);s.append(dot);}const base=basisBox??Core.ansichtOrbitBox(m,this._yaw,this._pitch);this._baseBox=base;let target=[base[0]+base[2]*(1-1/this._zoom)/2+this._pan[0],base[1]+base[3]*(1-1/this._zoom)/2+this._pan[1],base[2]/this._zoom,base[3]/this._zoom];
  if(this._focus&&s.querySelectorAll){const roomNodes=[...s.querySelectorAll('[data-room]')].filter(el=>el.getAttribute('data-room')===this._focus&&el.tagName.toLowerCase()==='polygon');const rects=roomNodes.map(n=>{try{return n.getBBox();}catch(e){return null;}}).filter(b=>b&&b.width>=0&&b.height>=0);
   if(rects.length){const l=Math.min(...rects.map(b=>b.x)),t=Math.min(...rects.map(b=>b.y)),r=Math.max(...rects.map(b=>b.x+b.width)),b=Math.max(...rects.map(b=>b.y+b.height));const w=Math.max((r-l)*1.24,base[2]/4),h=Math.max((b-t)*1.30,base[3]/4);target=[(l+r-w)/2,(t+b-h)/2,w,h];}}
  this._viewBox(target,animate);const q=id=>this.shadowRoot.getElementById(id);q('heat').setAttribute?.('aria-pressed',String(this._heat));q('side').setAttribute?.('aria-pressed',String(this._interiorMode==='aussen'));q('side').title=this._interiorMode==='auto'?'Automatische Innen-/Außenansicht':this._interiorMode==='innen'?'Innenansicht':'Außenansicht';this._setFocusLabel();
 }
 _renderFeedWennNoetig(){
  const ziel=this.shadowRoot.getElementById('events');if(!ziel)return;
  // The visual projection includes only displayed fields and the meaning of
  // the current label, never the timestamps of unchanged incoming samples.
  const sichtbar=this._showMore?this._feed:this._feed.slice(0,5),neuesteIds=new Set(),zeilen=sichtbar.map(ereignis=>{
   const zuletzt=!neuesteIds.has(ereignis.id);neuesteIds.add(ereignis.id);
   const zustand=this._events?.get(ereignis.id),aktuell=this._signature!=='ha-zustandsdaten-warten'&&ereignis.initial&&zuletzt&&zustand?.state===ereignis.state&&zustand?.source===ereignis.source;
   return {ereignis,aktuell};
  });
  const schluessel=JSON.stringify([this._showMore===true,this._feed.length,zeilen.map(({ereignis:e,aktuell})=>[e.id,e.room,e.label,e.text,e.severity,e.icon,e.source,aktuell?null:e.at,aktuell])]);
  if(this._feedAnsichtZuletzt?.ziel===ziel&&this._feedAnsichtZuletzt.schluessel===schluessel)return;
  this._renderFeed(ziel,zeilen);this._feedAnsichtZuletzt={ziel,schluessel};
 }
 _renderFeed(target,zeilen){
  const {esc}=Core;
  target.innerHTML=zeilen.length?zeilen.map(({ereignis:e,aktuell},i)=>'<button type="button" class="event '+e.severity+'" data-event-index="'+i+'" '+(!e.room?'disabled':'')+'><span class="badge"><ha-icon icon="'+e.icon+'"></ha-icon></span><span class="eventtext"><b>'+esc(e.label)+'</b><span>'+esc(e.text)+'</span>'+(e.source?'<span>Quelle: '+esc(e.source)+'</span>':'')+'</span><time>'+esc(aktuell?'Aktuell':new Date(e.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}))+'</time></button>').join(''):'<div class="empty"><ha-icon icon="mdi:check-circle-outline"></ha-icon><span>Keine aktuellen Ereignisse</span></div>';
  if(target.querySelectorAll)for(const btn of target.querySelectorAll('[data-event-index]'))btn.onclick=()=>{const e=zeilen[Number(btn.getAttribute('data-event-index'))]?.ereignis;if(e?.room)this._focusRoom(e.room);};
  const more=this.shadowRoot.getElementById('more');more.hidden=this._feed.length<=5;more.textContent=this._showMore?'Weniger anzeigen':'Alle '+this._feed.length+' Meldungen';
 }
 _renderThermal(){
  this._shell='thermal';const m=this._model,live=this._live(),res=this._waermeErgebnis(),bedarf=this._modellbedarf(res),{fmt,esc}=Core,rr=res.rooms.find(x=>x.r.id===this._room)||res.rooms[0],raumbedarf=bedarf.rooms.find(x=>x.r.id===rr?.r.id);
  const val=(x,d,u)=>Number.isFinite(x)?fmt(x,d)+' '+u:'–',metric=(name,x,d,u,icon,geschaetzt=false)=>'<div class="metric"><span><ha-icon icon="'+icon+'"></ha-icon>'+name+'</span><b'+(geschaetzt?' data-heat-value-source="norm-ersatz" style="color:#ffe16a;background:#55420c;border-radius:4px;padding:0 4px" title="Norm-Ersatz für fehlende Temperatur; keine Messung."':'')+'>'+(geschaetzt?'~':'')+val(x,d,u)+'</b></div>';
  this.shadowRoot.innerHTML='<style>'+ThermoplanCard.styles+'</style><ha-card class="metrics"><header><span class="title">'+esc(this._config?.title||'Wärmedaten')+'</span>'+(this._native?'<button id="refresh-model" class="icon" title="Modell neu laden" aria-label="Modell neu laden"><ha-icon icon="mdi:refresh"></ha-icon></button>':'')+'</header><div class="thermal-body"><label class="room-choice">Raum <select id="room">'+m.rooms.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===rr?.r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label><div class="kpis">'+(m.outsideSensor?metric('Außen',res.outside,1,'°C','mdi:thermometer'):'')+(rr?.r.sensor?metric('Raum-Ist',rr?.T,1,'°C','mdi:home-thermometer-outline'):'')+(rr?.r.thermostat?metric('Thermostat-Ist',rr?.thermostat,1,'°C','mdi:radiator'):'')+(rr?.r.targetSensor||String(rr?.r.thermostat??'').startsWith('climate.')?metric('Soll',live.targets?.[rr?.r.id],1,'°C','mdi:target'):'')+(rr?.r.humiditySensor?metric('Feuchte',live.humidity?.[rr?.r.id],1,'%','mdi:water-percent'):'')+metric('Wärmebedarf',raumbedarf?.load,0,'W','mdi:heat-wave',raumbedarf?.bedarfGeschaetzt)+metric('Wärmebedarf gesamt',bedarf.total,0,'W','mdi:heat-wave',bedarf.bedarfGeschaetzt)+'</div><p class="small">Wärmebedarf berechnet, nicht gemessen. Fehlende Sensorwerte bleiben leer; ~ gelb: Modell mit Norm-Ersatz für fehlende Temperatur.</p></div></ha-card>';
  const room=this.shadowRoot.getElementById('room');room.onchange=e=>{this._room=e.target.value;this._renderThermal();};const b=this.shadowRoot.getElementById('refresh-model');if(b)b.onclick=()=>this._loadModel();
 }
 getCardSize(){return this._thermal?4:8;}
 getGridOptions(){return {columns:12,rows:'auto',min_columns:6};}
 static getStubConfig(){return {};}
}
ThermoplanCard.styles=':host{display:block;color:var(--primary-text-color,#edf0f3);font-family:var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif)}ha-card{overflow:hidden;background:var(--ha-card-background,var(--card-background-color,#17242c))}header{display:flex;align-items:center;justify-content:space-between;padding:15px 16px 10px;gap:8px}.title{font-size:17px;font-weight:650;letter-spacing:-.3px}.actions{display:flex;gap:5px;flex-shrink:0}button,select{font:inherit;color:inherit;cursor:pointer}button:focus-visible,select:focus-visible,svg:focus-visible{outline:2px solid var(--primary-color,#58b9f1);outline-offset:2px}.icon{width:34px;height:34px;border:0;border-radius:11px;background:var(--secondary-background-color,rgba(125,155,175,.12));display:grid;place-items:center}.icon:hover,.icon[aria-pressed=true]{color:var(--primary-color,#52b7ef);background:rgba(70,167,223,.15)}ha-icon{--mdc-icon-size:20px;vertical-align:middle}.stage{position:relative;margin:0 10px;background:radial-gradient(ellipse at 50% 40%,#edf2f2 0%,#dfe8eb 65%,#c9d8de 100%);border-radius:16px;overflow:hidden;isolation:isolate}.stage[data-appearance=neon]{background:radial-gradient(ellipse at 50% 35%,#29486d 0%,#14263f 60%,#0a1427 100%);box-shadow:inset 0 0 0 1px #2c779544}.stage[data-appearance=neon] .hint{background:#0b1c2ce6;color:#a8e9f4}.stage[data-appearance=neon] .focus-label{background:#142c40ec;color:#d4fcff;border:1px solid #43c5de55}.stage svg{width:100%;height:clamp(280px,44vh,530px);display:block;touch-action:none;user-select:none;cursor:grab;filter:drop-shadow(0 6px 6px #213c462b)}.stage[data-appearance=neon] #draw{filter:drop-shadow(0 1px 5px #21c7ea22)}.stage svg:active{cursor:grabbing}.stage svg[hidden],.webgl-host[hidden]{display:none!important}.webgl-host{height:clamp(280px,44vh,530px);width:100%;position:relative;overflow:hidden}.webgl-host canvas{display:block;touch-action:none;width:100%;height:100%;outline:none}.stage svg polygon{stroke-linejoin:round}.hint{position:absolute;bottom:9px;left:50%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;color:#46606a;font-size:10px;padding:5px 8px;border-radius:12px;background:#ffffffb8}.hint ha-icon{--mdc-icon-size:15px}.focus-label{position:absolute;left:10px;top:10px;z-index:1;pointer-events:none;background:#fffE;color:#40535d;font-weight:600;font-size:12px;border-radius:12px;padding:6px 10px}.focus-label[hidden]{display:none}.feed{padding:14px 16px 16px}.feedhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px}.feedhead b{font-size:14px}.feedhead span,.small{font-size:11px;color:var(--secondary-text-color,#9baeb7)}.event{display:flex;width:100%;align-items:center;text-align:left;background:transparent;border:none;border-top:1px solid var(--divider-color,#52636b40);padding:10px 0;gap:10px}.event:disabled{cursor:default;opacity:1}.event:not(:disabled):hover{background:var(--secondary-background-color,#39495220)}.badge{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:11px;background:#489dd228;color:#489dd2}.event.error .badge{background:#e66a6928;color:var(--error-color,#e66a69)}.event.warning .badge{background:#e9a43c28;color:var(--warning-color,#e9a43c)}.event.success .badge{background:#52b38d28;color:var(--success-color,#52b38d)}.eventtext{min-width:0;flex:1;display:grid;gap:3px}.eventtext b{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.eventtext span,time{font-size:11px;color:var(--secondary-text-color,#8197a3)}.event time{white-space:nowrap}.empty{display:flex;align-items:center;gap:8px;color:var(--secondary-text-color,#829ba7);font-size:12px;padding:10px 0}.empty ha-icon{color:var(--success-color,#52b38d)}.plain{border:0;background:transparent;color:var(--primary-color,#52b7ef);font-size:12px;padding:8px 0}.plain[hidden]{display:none}.thermal-body{padding:2px 16px 14px}.room-choice{display:flex;align-items:center;gap:10px;font-size:13px;margin:6px 0 12px}.room-choice select{background:var(--secondary-background-color,#2b3c46);border:1px solid var(--divider-color,#647680);border-radius:8px;padding:8px;min-width:0;flex:1}.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.metric{border-radius:12px;padding:11px 9px;background:var(--secondary-background-color,#263843);min-width:0}.metric span{display:flex;align-items:center;gap:5px;color:var(--secondary-text-color,#a8bcc8);font-size:11px}.metric b{display:block;font-size:19px;font-weight:650;margin-top:8px;white-space:nowrap}.metric ha-icon{--mdc-icon-size:16px;color:var(--primary-color,#52b7ef)}@media(max-width:500px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.stage svg,.webgl-host{height:320px}.title{font-size:15px}.icon{width:31px;height:31px}}';
class ThermoplanThermalCard extends ThermoplanCard{constructor(){super();this._thermal=true;}}
const nativeCard=THERMOPLAN_MODEL===null;
class ThermoBuilderDashboardCard extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});}
 setConfig(config){this._config=config||{};if(this.isConnected)this._mount();}
 connectedCallback(){this._mount();}
 disconnectedCallback(){this._mounted=false;this.shadowRoot.replaceChildren();}
 set hass(value){this._hass=value;if(this._panel)this._panel.hass=value;}
 async _mount(){if(this._mounted||!this.isConnected)return;this._mounted=true;this.shadowRoot.innerHTML='<style>:host{display:block;width:100%;min-height:320px}p{padding:16px}</style><p>ThermoBuilder Studio wird geladen.</p>';try{await import('/thermobuilder-assets/panel.js?v=dashboard-2');if(!this.isConnected||!this._mounted)return;const panel=document.createElement('thermobuilder-panel');panel.setAttribute('studio-dashboard','');this._panel=panel;panel.hass=this._hass;this.shadowRoot.replaceChildren(panel);}catch(error){if(this.isConnected){this._mounted=false;this.shadowRoot.querySelector('p').textContent='Studio konnte nicht geladen werden. Integration und Browser-Ressourcen pruefen.';}}}
 getCardSize(){return 12;}
 static getStubConfig(){return {};}
}
if(nativeCard){const type='thermobuilder-dashboard-card';if(!customElements.get(type))customElements.define(type,ThermoBuilderDashboardCard);window.customCards??=[];if(!window.customCards.some(c=>c.type===type))window.customCards.push({type,name:'ThermoBuilder - Studio Dashboard',description:'Vollflaechen-Hausansicht mit Raumdaten, Overlays und Zeitachse (Panel-Ansicht).',preview:false});}
ThermoplanCard.styles+='svg [data-device-alert=offline],svg [data-device-alert=warning]{animation:tb-warning-pulse 1.4s ease-in-out infinite alternate}@keyframes tb-warning-pulse{from{opacity:1}to{opacity:.45}}@media(prefers-reduced-motion:reduce){svg [data-device-alert]{animation:none}}';

for(const [type,klass,name,description] of [
 [nativeCard?'thermobuilder-live-card':'thermoplan-card',ThermoplanCard,'ThermoBuilder – 3D-Zuhause','Interaktive 3D-Ansicht und Live-Ereignisse.'],
 [nativeCard?'thermobuilder-thermal-card':'thermoplan-thermal-card',ThermoplanThermalCard,'ThermoBuilder – Wärmedaten','Temperaturen, Feuchte und berechneter Wärmebedarf je Raum.']
]){
 if(!customElements.get(type))customElements.define(type,klass);
 if(typeof window!=='undefined'){window.customCards??=[];if(!window.customCards.some(c=>c.type===type))window.customCards.push({type,name,description,preview:false});}
}
