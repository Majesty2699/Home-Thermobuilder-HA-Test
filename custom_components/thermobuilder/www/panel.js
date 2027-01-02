// Home Assistant custom administrator panel. Only mapped readings and candidate metadata cross the iframe boundary.
const release=new URL(import.meta.url).searchParams.get('v');
const asset=relative=>{const u=new URL(relative,import.meta.url);if(/^\d+\.\d+\.\d+$/.test(release??''))u.searchParams.set('v',release);return u.href;};
const {LiveData}=await import(asset('./live-data.module.js'));
// Do not auto-reload or restart HA: an editor tab may hold unsaved measurements.
// Compare actual loaded backend and on-disk manifest, not HACS availability.
const validRelease=v=>typeof v==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v);
// Older cached child bundles do not include version in the ready handshake.
// Both permitted same-origin app pages already expose the exact release label.
function childFrontendVersion(frame,announced){
  try{
    const doc=frame?.contentDocument;
    const label=doc?.querySelector('#version')?.textContent??doc?.querySelector('.brand p')?.textContent;
    const version=label?.match(/(?:Version|Developer|Beta|Stable)\s+(\d{1,4}\.\d{1,4}\.\d{1,4})(?![.\d])/i)?.[1];
    if(validRelease(version))return version;
  }catch{/* cross-origin or inaccessible child: rely only on its verified handshake */}
  return validRelease(announced)?announced:undefined;
}
function frontendVersionNotice(data,panel,child){
  const valid=validRelease;
  if(!valid(data?.loaded)||!valid(data?.installed))return '';
  const {loaded,installed}=data;
  if(loaded!==installed)return 'ThermoBuilder '+installed+' installiert; HA verwendet noch '+loaded+'. Änderungen zuerst speichern. Danach HA Core neu starten und das Frontend neu laden.';
  if(valid(panel)&&panel!==loaded||valid(child)&&child!==loaded)return 'ThermoBuilder '+loaded+' aktiv. Dieses Frontend verwendet noch eine andere Version. Änderungen zuerst speichern, danach Home Assistant im Browser neu laden.';
  return '';
}

// A published same-channel version is an update indication, not an installer.
function releaseNoticeFor(data){
  const kanal={developer:'Developer',beta:'Beta',stable:'Stable'}[data?.channel];
  if(!kanal||!validRelease(data?.installed))return null;
  if(data.state==='unavailable'||data.state==='unknown')return {text:'ThermoBuilder '+kanal+': Updateprüfung derzeit nicht eindeutig verfügbar.',url:null};
  if(data.state!=='available'||!validRelease(data.version))return null;
  const alt=data.installed.split('.').map(Number),neu=data.version.split('.').map(Number),index=neu.findIndex((wert,i)=>wert!==alt[i]);
  if(index<0||neu[index]<=alt[index])return null;
  const kanalVon=nummer=>nummer[2]?'developer':nummer[1]?'beta':'stable';if(kanalVon(alt)!==data.channel||kanalVon(neu)!==data.channel)return null;
  const url='https://github.com/Majesty2699/Smarthome-Thermobuilder/releases/tag/'+data.version;if(data.url!==url)return null;
  return {text:'ThermoBuilder '+data.version+' ('+kanal+') verfügbar. Im HA-Marketplace bei Bedarf „Informationen aktualisieren“.',url};
}

class ThermoBuilderPanel extends HTMLElement {
  constructor(){super();this.attachShadow({mode:'open'});this._frame=null;this._hass=null;this._mapping=null;this._kontaktProfil=null;this._layoutRegistry=[];this._last='';this._entitySignature='';this._receive=this._receive.bind(this);this._fitHeight=this._fitHeight.bind(this);}
  connectedCallback(){
    if(!this._frame){this.shadowRoot.innerHTML='<style>:host{display:block;height:100vh;height:100dvh;min-height:0;overflow:hidden;display:flex;flex-direction:column}iframe{display:block;flex:1;min-height:0;border:0;width:100%;background:var(--primary-background-color)}.version-notice,.release-notice{flex:none;padding:8px 12px;color:var(--primary-text-color);background:var(--card-background-color);border-top:2px solid #efa928;font-size:13px}.version-notice[hidden],.release-notice[hidden],.release-notice a[hidden],.source-notice[hidden]{display:none}.release-notice a,.source-notice a{margin-left:8px;color:var(--primary-color)}.source-notice{flex:none;padding:6px 12px;color:var(--primary-text-color);background:var(--card-background-color)}</style><iframe title="ThermoBuilder" sandbox="allow-scripts allow-same-origin allow-downloads" ></iframe><div class="version-notice" role="status" hidden></div><div class="release-notice" role="status" hidden><span></span><a target="_blank" rel="noopener noreferrer" hidden>Versionshinweise</a></div><div class="source-notice" role="status" hidden>Herstellerdokument: <a target="_blank" rel="noopener noreferrer">Dokument öffnen</a> <button type="button" aria-label="Herstellerhinweis schließen">Schließen</button></div>';this._frame=this.shadowRoot.querySelector('iframe');this._frame.src=asset(this.hasAttribute('studio-dashboard')?'./studio/index.html':'./index.html')+'#ha';}
    window.addEventListener('message',this._receive);window.addEventListener('resize',this._fitHeight);window.visualViewport?.addEventListener('resize',this._fitHeight);window.visualViewport?.addEventListener('scroll',this._fitHeight);this._fitHeight();window.requestAnimationFrame?.(()=>{if(this.isConnected)this._fitHeight();});this._timer=setInterval(()=>this._sendValues(),10000);this._versionGeneration=(this._versionGeneration||0)+1;this._versionTimer=setInterval(()=>this._checkFrontendVersion(),60000);this._releaseTimer=setInterval(()=>this._checkReleaseStatus(),60000);this._checkFrontendVersion();this._checkReleaseStatus();
  }
  // HA's custom panel parent can be auto-height. Measure against the available viewport, not a percentage of an indefinite parent.
  _fitHeight(){const top=this.getBoundingClientRect?.().top??0,v=window.visualViewport,bottom=v?v.height+v.offsetTop:window.innerHeight;if(Number.isFinite(bottom)&&this.style){const h=Math.max(0,Math.floor(bottom-Math.max(0,top)));const value=h+'px';if(this.style.height!==value)this.style.height=value;}}
  disconnectedCallback(){this._studioProjektionskontext=null;this._layoutDiagnoseZuordnung=null;this._diagnoseLeser=null;this._studioAnsichtPending=false;clearInterval(this._timer);clearInterval(this._versionTimer);clearInterval(this._releaseTimer);this._releaseRequest=null;this._versionGeneration=(this._versionGeneration||0)+1;this._versionRequest=null;window.removeEventListener('message',this._receive);window.removeEventListener('resize',this._fitHeight);window.visualViewport?.removeEventListener('resize',this._fitHeight);window.visualViewport?.removeEventListener('scroll',this._fitHeight);this._mapping=null;this._kontaktProfil=null;this._layoutRegistry=[];this._last='';this._entitySignature='';}
  set hass(value){const wasAdmin=this._hass?.user?.is_admin===true,previousUser=this._hass?.user?.id;this._hass=value;if(previousUser!==value?.user?.id||wasAdmin!== (value?.user?.is_admin===true)){this._versionGeneration=(this._versionGeneration||0)+1;this._versionRequest=null;this._releaseRequest=null;this._showVersionNotice('');this._showReleaseNotice(null);this._checkFrontendVersion();this._checkReleaseStatus();}if(wasAdmin&&(value?.user?.is_admin!==true||previousUser!==value?.user?.id)){this._studioProjektionskontext=null;this._layoutDiagnoseZuordnung=null;this._diagnoseLeser=null;this._mapping=null;this._kontaktProfil=null;this._layoutRegistry=[];this._last='';this._studioModel=null;this._studioRevision=null;this._studioAnsichtPending=false;this._studioBindings={};this._studioRegistry=[];this._studioGeneration=(this._studioGeneration||0)+1;if(this._studio)this._send('studio-revoke',{});else this._send('editor-revoke',{});this._send('live',{live:{}});this._send('error',{message:'Administrator-Anmeldung erforderlich.'});}if(this._pendingReady&&value?.user){this._pendingReady=false;if(this._studio)this._loadStudio();else this._load();}this._sendValues();}
  _showVersionNotice(text){const e=this.shadowRoot?.querySelector('.version-notice');if(e){e.textContent=text;e.hidden=!text;}}
  _showReleaseNotice(result){const e=this.shadowRoot?.querySelector('.release-notice');if(!e)return;const text=e.querySelector('span'),link=e.querySelector('a');text.textContent=result?.text??'';e.hidden=!result;if(result?.url){link.href=result.url;link.hidden=false;}else{link.removeAttribute('href');link.hidden=true;}}
  async _checkReleaseStatus(){
    if(!this.isConnected||this._hass?.user?.is_admin!==true||this._releaseRequest||!this.shadowRoot?.querySelector('.release-notice'))return;
    const generation=this._versionGeneration,user=this._hass.user.id,request={};this._releaseRequest=request;let timeout;
    try{const data=await Promise.race([this._hass.callWS({type:'thermobuilder/release_status'}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('release check timeout')),22000);})]);if(!this.isConnected||generation!==this._versionGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;this._showReleaseNotice(releaseNoticeFor(data));}
    catch{/* Older backend or disconnected HA does not prove a new release. */}
    finally{clearTimeout(timeout);if(this._releaseRequest===request)this._releaseRequest=null;}
  }
  async _checkFrontendVersion(){
    if(!this.isConnected||this._hass?.user?.is_admin!==true||this._versionRequest)return;
    const generation=this._versionGeneration,user=this._hass.user.id,request={};this._versionRequest=request;
    let timeout;try{const data=await Promise.race([this._hass.callWS({type:'thermobuilder/frontend_version'}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('version check timeout')),8000);})]);if(!this.isConnected||generation!==this._versionGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;this._childVersion=childFrontendVersion(this._frame,this._childVersion);this._showVersionNotice(frontendVersionNotice(data,release,this._childVersion));}
    catch{/* old backend or transient outage is not proof of a version mismatch */}
    finally{clearTimeout(timeout);if(this._versionRequest===request)this._versionRequest=null;}
  }
  _send(type,data){this._frame?.contentWindow?.postMessage({thermobuilder:true,type,...data},location.origin);}
  _sendEntities(){if(this._hass?.user?.is_admin!==true)return;const entities=LiveData.candidates(this._hass),sig=JSON.stringify(entities);if(sig===this._entitySignature)return;this._entitySignature=sig;this._send('entities',{entities});}
  _sendValues(){
    if(this._hass?.user?.is_admin!==true)return;if(this._studio){this._studioValues();return;}if(!this._mapping)return;
    if(this._layoutDiagnoseZuordnung?.mapping!==this._mapping)this._layoutDiagnoseZuordnung={mapping:this._mapping,ids:LiveData.mappedIds(this._mapping)};
    if(!this._diagnoseLeser&&this._statusRegeln)this._diagnoseLeser=this._statusRegeln.erstelleGeraeteDiagnoseLeser();
    const diag=this._diagnoseLeser?.(this._layoutRegistry,this._hass.states,this._layoutDiagnoseZuordnung.ids)??{};const profil=this._editorProject===undefined||this._editorMappingProject===this._editorProject?this._kontaktProfil:null;const live=LiveData.collect(this._hass,this._mapping,profil,diag),signature=JSON.stringify(live);
    if(signature===this._last)return;this._last=signature;this._send('live',{live});
  }
  async _ladeEditorProfil(revision,user){
    const generation=this._studioGeneration,projekt=this._editorProject;
    const aktuell=()=>!this._studio&&this._studioGeneration===generation&&this._hass?.user?.is_admin===true&&this._hass.user.id===user&&this._editorRevision===revision&&this._editorProject===projekt;
    try{const profil=await this._hass.callWS({type:'thermobuilder/get_studio_bindings'});if(aktuell())this._kontaktProfil=profil?.model_revision===revision?profil.bindings??{expectationMode:'optional',expectedSensors:[]}:null;}
    catch{if(aktuell())this._kontaktProfil=null;}
    if(aktuell()){this._last='';this._sendValues();}
  }
  async _load(){
    if(this._hass?.user?.is_admin!==true){this._send('error',{message:'Administrator-Anmeldung erforderlich.'});return;}
    try{const user=this._hass.user.id,data=await this._hass.callWS({type:'thermobuilder/get_model'});if(this._studio||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;this._kontaktProfil=null;this._editorProject=data.project_id;this._editorRevision=data.revision;this._editorMappingProject=undefined;this._send('model',{...data,draftScope:typeof user==='string'?user:null});this._sendEntities();await this._ladeEditorProfil(data.revision,user);if(this._studio||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;try{const [registry,regeln]=await Promise.all([this._hass.callWS({type:'config/entity_registry/list'}),import(asset('./studio/statusmeldungen.mjs'))]);if(this._studio||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;this._layoutRegistry=Array.isArray(registry)?registry:[];this._statusRegeln=regeln;}catch{/* diagnostics optional; never invent relationships */}this._last='';this._sendValues();}
    catch(error){this._send('error',{message:String(error.message||error)});}
  }

  async _studioCatalog(){
    const generation=this._studioGeneration,user=this._hass?.user?.id;if(this._hass?.user?.is_admin!==true)return;
    const allowed=['sensor','number','weather','sun','light','cover','climate','fan','switch','binary_sensor','schedule','automation'];
    const entities=Object.entries(this._hass?.states||{}).filter(([id])=>allowed.includes(id.split('.')[0])&&!id.startsWith('sensor.thermobuilder_')).slice(0,2500).map(([id,s])=>({id,domain:id.split('.')[0],name:String(s.attributes?.friendly_name||id).slice(0,120),unit:String(s.attributes?.unit_of_measurement||'').slice(0,30),deviceClass:String(s.attributes?.device_class||'').slice(0,50),stateClass:String(s.attributes?.state_class||'').slice(0,30),numericState:typeof s.state==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s.state.trim())&&Number.isFinite(Number(s.state)),availability:s.state==='unavailable'?'offline':s.state==='unknown'?'unknown':'available',climateCurrent:id.startsWith('climate.')&&Object.hasOwn(s.attributes||{},'current_temperature'),climateTarget:id.startsWith('climate.')&&Object.hasOwn(s.attributes||{},'temperature')}));
    this._studioCatalogIds=entities.map(entity=>entity.id);this._catalogStatusSignature='';this._send('studio-catalog',{entities,areas:[],labels:[],devices:[],registryAvailable:false,labelRegistryAvailable:false});
    try{const [areas,devices,registry,labels]=await Promise.all([...['config/area_registry/list','config/device_registry/list','config/entity_registry/list'].map(type=>this._hass.callWS({type})),Promise.resolve().then(()=>this._hass.callWS({type:'config/label_registry/list'})).catch(()=>null)]);const {enrichRegistry}=await import(asset('./studio/room-bindings.mjs'));if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;this._studioRegistry=Array.isArray(registry)?registry:[];this._send('studio-catalog',{...enrichRegistry(entities,areas,devices,registry,labels??[]),registryAvailable:true,labelRegistryAvailable:Array.isArray(labels)});this._last='';this._studioSentAt=0;this._sendValues();}catch(error){/* manual selection remains available */}
  }
  async _loadStudio(){
    if(this._hass?.user?.is_admin!==true)return;
    const generation=this._studioGeneration;
    try{const data=await this._hass.callWS({type:'thermobuilder/get_model'});
      if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;
      this._studioModel=data.model;this._studioRevision=data.revision;this._studioViewProfile=data.view_profile;this._send('studio-model',{model:data.model,revision:data.revision,view_profile:data.view_profile});this._sendStudioHimmelsort();this._studioCatalog();
      this._studioProfile=null;
      if(data.model){
        try{const profile=await this._hass.callWS({type:'thermobuilder/get_studio_bindings'});
          if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;
          if(profile.model_revision!==data.revision||!Number.isSafeInteger(profile.profile_revision))throw Error('Aktueller Grundriss hat sich geändert. Studio neu laden.');
          this._studioProfile=profile;this._studioBindings=profile.bindings||{};this._send('studio-profile',{supported:true,...profile});
        }catch(error){if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;this._send('studio-profile',{supported:false});}
      }
      this._studioLoadingProfile=false;this._sendValues();
    }catch(error){this._send('studio-error',{message:String(error.message||error)});}
  }
  async _loadChartHistory(requestId){
    if(typeof requestId!=='string'||!/^grafik-\d{1,12}$/.test(requestId)||!this._studioModel||this._hass?.user?.is_admin!==true)return;
    const generation=this._studioGeneration,model=this._studioModel,bindings=this._studioBindings,user=this._hass.user.id;
    const aktuell=()=>this._studio&&generation===this._studioGeneration&&model===this._studioModel&&bindings===this._studioBindings&&this._hass?.user?.is_admin===true&&this._hass.user.id===user;
    try{const {requestHAHistory}=await import(asset('./studio/ha-source.mjs'));const history=await requestHAHistory(this._hass,model,bindings,{stepMs:300000});if(aktuell())this._send('studio-chart-history',{requestId,history});else if(this._studio&&generation===this._studioGeneration)this._send('studio-chart-history-error',{requestId});}
    catch(error){if(aktuell())this._send('studio-chart-history-error',{requestId,message:String(error.message||error)});}
  }
  async _loadEnergyStatistics(requestId){
    if(typeof requestId!=='string'||!/^energie-\d{1,12}$/.test(requestId)||!this._studioModel||this._hass?.user?.is_admin!==true)return;
    const generation=this._studioGeneration,model=this._studioModel,bindings=this._studioBindings,user=this._hass.user.id;
    const aktuell=()=>this._studio&&generation===this._studioGeneration&&model===this._studioModel&&bindings===this._studioBindings&&this._hass?.user?.is_admin===true&&this._hass.user.id===user;
    // Requests are explicit and a matching request is never repeated while running.
    if(this._energyStatisticsInFlight){this._send('studio-energy-statistics-error',{requestId});return;}this._energyStatisticsInFlight=requestId;
    try{const {requestHAEnergyStatistics}=await import(asset('./studio/ha-source.mjs'));const result=await requestHAEnergyStatistics(this._hass,model,bindings);if(aktuell())this._send('studio-energy-statistics',{requestId,result});else if(this._studio&&generation===this._studioGeneration)this._send('studio-energy-statistics-error',{requestId});}
    catch(error){if(aktuell())this._send('studio-energy-statistics-error',{requestId,message:String(error.message||error)});}finally{if(this._energyStatisticsInFlight===requestId)this._energyStatisticsInFlight=null;}
  }
  async _loadStudioHistory(){
    if(!this._studioModel||this._historyInFlight)return;
    this._historyInFlight=true;const generation=this._studioGeneration;
    try{const {requestHAHistory}=await import(asset('./studio/ha-source.mjs'));const history=await requestHAHistory(this._hass,this._studioModel,this._studioBindings,{stepMs:300000});
      if(this._studio&&generation===this._studioGeneration&&this._hass?.user?.is_admin===true)this._send('studio-history',{history});
    }catch(error){this._send('studio-error',{message:String(error.message||error)});}finally{this._historyInFlight=false;}
  }
  // The local sky does not depend on HA sensor bindings or a delayed catalog.
  _sendStudioHimmelsort(){
    if(!this.isConnected||!this._studio||!this._studioModel||this._hass?.user?.is_admin!==true)return;
    const config=this._hass.config??{},ort={latitude:config.latitude,longitude:config.longitude,timeZone:config.time_zone},signatur=JSON.stringify(ort);if(signatur!==this._studioHimmelsort){this._studioHimmelsort=signatur;this._send('studio-himmelsort',{ort});}
  }
  async _studioValues(){
    this._sendStudioHimmelsort();
    if(!this._studioModel||this._studioLoadingProfile||this._hass?.user?.is_admin!==true)return;
    const hass=this._hass,model=this._studioModel,bindings=this._studioBindings,generation=this._studioGeneration,user=hass.user.id;
    const folge=this._studioWerteFolge=(this._studioWerteFolge||0)+1;
    try{const [{bereiteHASnapshotVor},{erstelleGeraeteDiagnoseLeser},{usedEntityIds}]=await Promise.all([import(asset('./studio/ha-source.mjs')),import(asset('./studio/statusmeldungen.mjs')),import(asset('./studio/room-bindings.mjs'))]);
      if(!this.isConnected||!this._studio||this._studioLoadingProfile||model!==this._studioModel||bindings!==this._studioBindings||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user||folge<=(this._studioWerteGeliefert||0))return;
      this._studioWerteGeliefert=folge;
      // Models and bindings arrive as new objects from the acknowledged HA
      // revision or iframe message; each measured frame reuses only this projection.
      const kontext=this._studioProjektionskontext;
      if(kontext?.modell!==model||kontext.bindungen!==bindings||kontext.generation!==generation||kontext.benutzer!==user)
        this._studioProjektionskontext={modell:model,bindungen:bindings,generation,benutzer:user,lesen:bereiteHASnapshotVor(model,bindings),entitaeten:usedEntityIds(model,bindings)};
      this._diagnoseLeser??=erstelleGeraeteDiagnoseLeser();
      const snapshot=this._studioProjektionskontext.lesen(hass,this._diagnoseLeser(this._studioRegistry,hass.states,this._studioProjektionskontext.entitaeten)),{at,...readings}=snapshot;
      if(Date.now()-(this._catalogStatusAt||0)>=10000){this._catalogStatusAt=Date.now();const updates=(this._studioCatalogIds??[]).map(id=>{const state=this._hass.states?.[id]?.state;return [id,state==null||state==='unavailable'?'offline':state==='unknown'?'unknown':'available'];});const key=JSON.stringify(updates);if(key!==this._catalogStatusSignature){this._catalogStatusSignature=key;this._send('studio-catalog-status',{updates});}}
      // Discrete opening changes must never be swallowed by the analogue-value throttle.
      // Sending an identical contact state remains suppressed; no HA writes or polling added.
      const kontakte=JSON.stringify(Object.entries(snapshot.live?.components??{}).flatMap(([id,wert])=>{
        const eintraege=[];if(Object.hasOwn(wert,'open'))eintraege.push([id,null,wert.status,wert.open]);
        for(const [fluegel,lesung] of Object.entries(wert.leaves??{}))eintraege.push([id,fluegel,lesung.status,lesung.open]);return eintraege;
      }));
      const kontaktGeaendert=kontakte!==this._studioKontaktSignatur;
      const signature=JSON.stringify(readings);if(signature===this._last&&Date.now()-(this._studioSentAt||0)<60000)return;
      if(!kontaktGeaendert&&Date.now()-(this._studioSentAt||0)<1000)return;
      this._studioKontaktSignatur=kontakte;this._last=signature;this._studioSentAt=Date.now();this._send('studio-live',{snapshot});
    }catch(error){this._send('studio-error',{message:String(error.message||error)});}
  }
  async _receive(e){
    if(e.origin!==location.origin||e.source!==this._frame?.contentWindow||e.data?.thermobuilder!==true)return;
    const d=e.data;
    if(d.type==='manufacturer-source'){
      if(this._hass?.user?.is_admin!==true||typeof d.url!=='string'||d.url.length>600)return;
      const generation=this._studioGeneration,user=this._hass.user.id;
      try{const {herstellerQuellen}=await import(asset('./hersteller-quellen.mjs'));if(generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user||!herstellerQuellen.includes(d.url))return;
        const box=this.shadowRoot.querySelector('.source-notice'),link=box?.querySelector('a');if(!box||!link)return;link.href=d.url;box.hidden=false;box.querySelector('button').onclick=()=>{box.hidden=true;link.removeAttribute('href');};
        // If a browser disallows a popup, the genuine parent link remains usable.
        if(navigator.userActivation?.isActive===true)window.open(d.url,'_blank','noopener,noreferrer');
      }catch{/* No arbitrary navigation or change to the iframe sandbox. */}return;
    }
    if(d.type==='ready'||d.type==='studio-ready'){this._childVersion=childFrontendVersion(this._frame,d.version);this._checkFrontendVersion();}
    if(d.type==='studio-ready'){
      this._studioProjektionskontext=null;this._layoutDiagnoseZuordnung=null;this._diagnoseLeser=null;this._studio=true;this._studioModel=null;this._studioRevision=null;this._studioNominalPending=false;this._studioNominalRequest=null;this._studioAnsichtPending=false;this._studioBindings={};this._studioRegistry=[];this._studioProfile=null;this._studioLoadingProfile=true;this._studioSavePending=false;this._mapping=null;this._kontaktProfil=null;this._layoutRegistry=[];this._last='';this._studioSentAt=0;this._studioHimmelsort=null;this._studioGeneration=(this._studioGeneration||0)+1;
      if(!this._hass?.user){this._pendingReady=true;return;}
      if(this._hass.user.is_admin!==true){this._send('studio-error',{message:'Administrator-Anmeldung erforderlich.'});return;}
      await this._loadStudio();return;
    }
    if(d.type==='ready'){this._studioProjektionskontext=null;this._layoutDiagnoseZuordnung=null;this._diagnoseLeser=null;this._studio=false;this._studioModel=null;this._studioAnsichtPending=false;this._studioGeneration=(this._studioGeneration||0)+1;this._last='';}
    if(this._studio){
      if(this._hass?.user?.is_admin!==true)return;
      if(d.type==='studio-refresh-catalog'){await this._studioCatalog();return;}
      if(d.type==='studio-open-thermostat-link'){
        const raum=d.room,links=this._studioViewProfile?.thermostatLinks;
        if(!this._studioModel?.rooms.some(r=>r.id===raum)||!links||!Object.hasOwn(links,raum))return;
        try{const {validiereThermostatpfad}=await import(asset('./studio/model/shared/ansichtsprofil.mjs'));if(this._studioViewProfile?.thermostatLinks!==links||this._hass?.user?.is_admin!==true||!this._studio)return;window.location.assign(validiereThermostatpfad(links[raum]));}catch(error){this._send('studio-error',{message:'Thermostat-Link ungültig. Bitte neu hinterlegen.'});}return;
      }
      if(d.type==='studio-save-view'){
        const requestId=d.requestId;if(typeof requestId!=='string'||requestId.length>100||!this._studioModel||d.model_revision!==this._studioRevision||this._studioAnsichtPending||this._studioSavePending||this._studioNominalPending){this._send('studio-view-error',{requestId,message:'Projekt nicht aktuell oder Speicherung läuft.'});return;}
        // A temporary sensor-preview generation changes only live readings.
        // Own the view write with its own token, invalidated on a new Studio
        // session, authorization loss or teardown, not on binding previews.
        const auftrag={},user=this._hass.user.id,modell=this._studioModel;
        this._studioAnsichtPending=auftrag;
        const aktuell=()=>this.isConnected&&this._studio&&this._studioAnsichtPending===auftrag&&this._hass?.user?.is_admin===true&&this._hass.user.id===user;
        const modellAktuell=()=>this._studioModel===modell&&this._studioRevision===d.model_revision;
        try{
          const {ansichtsFelder}=await import(asset('./studio/model/shared/ansichtsprofil.mjs'));
          if(!aktuell())return;
          if(!modellAktuell())throw Error('Grundriss geändert. Studio neu laden.');
          const felder=ansichtsFelder.filter(feld=>Object.hasOwn(d,feld));
          if(felder.length!==1)throw Error('Genau eine Ansichtseinstellung speichern.');
          const feld=felder[0],saved=await this._hass.callWS({type:'thermobuilder/save_view_profile',model_revision:d.model_revision,profile_revision:d.profile_revision,[feld]:d[feld]});
          if(!aktuell())return;
          if(!modellAktuell()||saved?.model_revision!==d.model_revision||!Number.isSafeInteger(saved.revision)||saved.revision!==d.profile_revision+(saved.unchanged===true?0:1)||!Object.hasOwn(saved,feld))throw Error('Speicherbestätigung unklar. Studio neu laden.');
          this._studioViewProfile=saved;this._send('studio-view-saved',{requestId,...saved});
        }catch(error){if(aktuell())this._send('studio-view-error',{requestId,message:String(error.message||error)});}
        finally{if(this._studioAnsichtPending===auftrag)this._studioAnsichtPending=false;}
        return;
      }
      if(d.type==='studio-model-meta'){
        const requestId=d.requestId;if(typeof requestId!=='string'||requestId.length>100||!this._studioModel||d.revision!==this._studioRevision||this._studioSavePending||this._studioNominalPending||this._studioLoadingProfile){this._send('studio-model-meta-error',{requestId,message:'Projekt nicht aktuell oder Speicherung läuft.'});return;}
        this._studioSavePending=true;const generation=this._studioGeneration,user=this._hass.user.id;
        try{const saved=await this._hass.callWS({type:'thermobuilder/patch_model_metadata',revision:d.revision,patch:d.patch});if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;if((saved.revision!==d.revision+1&&!(saved.unchanged===true&&saved.revision===d.revision))||!saved.model)throw Error('Speicherbestätigung unklar. Studio neu laden.');this._studioModel=saved.model;this._studioRevision=saved.revision;if(this._studioProfile)this._studioProfile={...this._studioProfile,model_revision:saved.revision};this._send('studio-model-meta-saved',{requestId,model:saved.model,revision:saved.revision});this._sendValues();}
        catch(error){if(this._studio&&generation===this._studioGeneration)this._send('studio-model-meta-error',{requestId,message:String(error.message||error)});}finally{this._studioSavePending=false;}return;
      }
      if(d.type==='studio-room-binding'){
        if(this._studioSavePending||this._studioNominalPending||this._studioLoadingProfile||!this._studioModel||d.revision!==this._studioRevision||typeof d.requestId!=='string'){this._send('studio-room-binding-error',{requestId:d.requestId,message:'Modell oder Zuordnung ist nicht aktuell. Studio neu laden.'});return;}
        this._studioSavePending=true;const generation=this._studioGeneration,user=this._hass.user.id;
        try{const {applyModelRoomBinding,applyRoomBindingBatch}=await import(asset('./studio/room-bindings.mjs'));if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;const next=d.patch?.fields?applyRoomBindingBatch(this._studioModel,d.patch,LiveData):applyModelRoomBinding(this._studioModel,d.patch,LiveData);const result=await this._hass.callWS({type:'thermobuilder/save_model',revision:d.revision,model:next});if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;if(!Number.isSafeInteger(result.revision)||(result.revision!==d.revision+1&&!(result.unchanged===true&&result.revision===d.revision)))throw Error('Speicherbestätigung unklar. Studio neu laden.');this._studioModel=next;this._studioRevision=result.revision;if(this._studioProfile)this._studioProfile={...this._studioProfile,model_revision:result.revision};this._studioGeneration++;this._last='';this._studioSentAt=0;this._send('studio-room-binding-saved',{requestId:d.requestId,model:next,revision:result.revision});this._sendValues();}
        catch(error){if(this._studio&&generation===this._studioGeneration)this._send('studio-room-binding-error',{requestId:d.requestId,message:String(error.message||error)});}finally{this._studioSavePending=false;}return;
      }
      if(d.type==='studio-measurement-preview'){
        if(!this._studioModel||typeof d.key!=='string'||typeof d.requestId!=='string'||d.key.length>250)return;
        const generation=this._studioGeneration,user=this._hass.user.id;
        try{const [{roomSlots,slotKey},{messzahl,messwertRolle}]=await Promise.all([import(asset('./studio/room-bindings.mjs')),import(asset('./studio/messwerte.mjs'))]);if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;
          const slot=this._studioModel.rooms.flatMap(r=>roomSlots(this._studioModel,this._studioBindings,r.id)).find(s=>slotKey(s)===d.key);if(!slot?.current||!messwertRolle(slot)||slot.current!==d.entity)throw Error('Messquelle nicht mehr zugeordnet');
          const raw=this._hass.states?.[slot.current],valid=raw&&typeof raw.state==='string'&&!['unknown','unavailable','offline',''].includes(raw.state),attrs=valid?Object.entries(raw.attributes??{}).filter(([k,v])=>/^[A-Za-z0-9_]{1,64}$/.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&messzahl(v)!==null).slice(0,40).map(([name,value])=>({name,value:messzahl(value)})):[];
          this._send('studio-measurement-preview',{requestId:d.requestId,key:d.key,entity:slot.current,attributes:attrs,state:valid?messzahl(raw.state):null,available:!!valid});
        }catch(error){if(this._studio&&generation===this._studioGeneration)this._send('studio-measurement-preview',{requestId:d.requestId,key:d.key,entity:d.entity,attributes:[],state:null,available:false});}return;
      }
      if(d.type==='studio-bindings'){
        if(this._studioSavePending||this._studioNominalPending)return;
        if(!d.bindings||typeof d.bindings!=='object'||JSON.stringify(d.bindings).length>60000)return;
        this._studioBindings=d.bindings;this._studioGeneration++;this._last='';this._studioSentAt=0;this._sendValues();return;
      }
      if(d.type==='studio-save-profile'){
        if(!this._studioProfile||this._studioSavePending||this._studioNominalPending||!d.bindings||typeof d.bindings!=='object'||JSON.stringify(d.bindings).length>60000){this._send('studio-profile-error',{message:'Profil kann momentan nicht gespeichert werden.'});return;}
        this._studioSavePending=true;const generation=this._studioGeneration;
        try{const profile=await this._hass.callWS({type:'thermobuilder/save_studio_bindings',model_revision:this._studioProfile.model_revision,profile_revision:this._studioProfile.profile_revision,bindings:d.bindings});
          if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;
          this._studioProfile=profile;this._studioBindings=profile.bindings;if(profile.unchanged!==true){this._studioGeneration++;this._last='';this._studioSentAt=0;}this._send('studio-profile-saved',{supported:true,...profile});if(profile.unchanged!==true)this._sendValues();
        }catch(error){if(this._studio&&generation===this._studioGeneration&&this._hass?.user?.is_admin===true)this._send('studio-profile-error',{message:String(error.message||error)});}finally{this._studioSavePending=false;}return;
      }
      if(d.type==='studio-save-radiator'){
        const id=d.componentId,requestId=d.requestId;
        if(typeof id!=='string'||typeof requestId!=='string'||requestId.length>100||!this._studioModel||!Number.isSafeInteger(this._studioRevision)||this._studioNominalPending||this._studioSavePending||this._studioLoadingProfile){this._send('studio-radiator-error',{requestId,message:'Nenndaten können momentan nicht gespeichert werden.'});return;}
        this._studioNominalPending=true;this._studioNominalRequest=requestId;const generation=this._studioGeneration,revision=this._studioRevision;
        try{const {applyStudioRadiatorNominal}=await import(asset('./studio/model/heizung/heizkoerper-daten.mjs'));
          if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;
          const next=applyStudioRadiatorNominal(this._studioModel,id,d.patch);
          const saved=await this._hass.callWS({type:'thermobuilder/save_model',revision,model:next});
          if(!this._studio||generation!==this._studioGeneration||this._hass?.user?.is_admin!==true)return;
          if(!Number.isSafeInteger(saved.revision)||(saved.revision!==revision+1&&!(saved.unchanged===true&&saved.revision===revision)))throw Error('Speicherbestätigung unklar. Studio neu laden.');
          this._studioModel=next;this._studioRevision=saved.revision;
          if(this._studioProfile)this._studioProfile={...this._studioProfile,model_revision:saved.revision};
          this._last='';this._send('studio-radiator-saved',{requestId,componentId:id,model:next,revision:saved.revision});this._sendValues();
        }catch(error){if(this._studio&&generation===this._studioGeneration&&this._hass?.user?.is_admin===true)this._send('studio-radiator-error',{requestId,message:String(error.message||error)});}finally{if(this._studioNominalRequest===requestId){this._studioNominalPending=false;this._studioNominalRequest=null;}}return;
      }
      if(d.type==='studio-history')await this._loadStudioHistory();
      if(d.type==='studio-chart-history')await this._loadChartHistory(d.requestId);
      if(d.type==='studio-energy-statistics')await this._loadEnergyStatistics(d.requestId);
      return;
    }

    if(d.type==='ready'&&!this._hass?.user){this._pendingReady=true;return;}
    if(this._hass?.user?.is_admin!==true){this._send('error',{message:'Administrator-Anmeldung erforderlich.'});return;}
    if(d.type==='planer-save-view'){
      const requestId=d.requestId,generation=this._studioGeneration,user=this._hass.user.id;
      if(typeof requestId!=='string'||requestId.length>100||!Number.isSafeInteger(d.model_revision)||!Number.isSafeInteger(d.profile_revision)||this._planerAnsichtPending){this._send('planer-view-error',{requestId,message:'Ansichtsprofil nicht aktuell oder Speicherung läuft.'});return;}
      this._planerAnsichtPending=requestId;const aktuell=()=>!this._studio&&generation===this._studioGeneration&&this._hass?.user?.is_admin===true&&this._hass.user.id===user;
      try{const {ansichtsfeldValidieren}=await import(asset('./studio/model/shared/ansichtsprofil.mjs'));if(!aktuell())return;const wert=ansichtsfeldValidieren('planerDisplay',d.planerDisplay);const saved=await this._hass.callWS({type:'thermobuilder/save_view_profile',model_revision:d.model_revision,profile_revision:d.profile_revision,planerDisplay:wert});if(!aktuell())return;if(saved?.model_revision!==d.model_revision||saved.revision!==d.profile_revision+(saved.unchanged===true?0:1)||!Object.hasOwn(saved,'planerDisplay'))throw Error('Speicherbestätigung unklar. Editor neu laden.');this._send('planer-view-saved',{requestId,...saved});}
      catch(error){if(aktuell())this._send('planer-view-error',{requestId,message:String(error.message||error)});}finally{if(this._planerAnsichtPending===requestId)this._planerAnsichtPending=null;}return;
    }
    try{
       if(d.type==='mapping'){if(!d.mapping||typeof d.mapping!=='object')return;this._mapping=d.mapping;this._editorMappingProject=d.project_target;this._last='';this._sendValues();this._sendEntities();return;}
       if(d.type==='ready'){this._entitySignature='';await this._load();}
       if(d.type==='save'){
         const user=this._hass.user.id,generation=this._studioGeneration;
         const data=await this._hass.callWS({type:'thermobuilder/save_model',revision:d.revision,model:d.model,...(typeof d.project_target==='string'?{project_target:d.project_target}:{})});
         if(this._studio||this._studioGeneration!==generation||this._hass?.user?.is_admin!==true||this._hass.user.id!==user)return;
         if(Object.hasOwn(data,'project_id')){this._editorProject=data.project_id;this._editorRevision=data.revision;this._kontaktProfil=null;this._last='';}
         this._send('saved',data);if(Object.hasOwn(data,'project_id'))await this._ladeEditorProfil(data.revision,user);
       }
    }catch(error){this._send('error',{message:String(error.message||error),code:typeof error.code==='string'?error.code:undefined});}
  }
}
if(!customElements.get('thermobuilder-panel'))customElements.define('thermobuilder-panel',ThermoBuilderPanel);
