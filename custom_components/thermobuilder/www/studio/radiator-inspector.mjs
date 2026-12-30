import {normalisiereMesswert,messwertEinheiten,messquelleValidieren,messquellenwert} from './messwerte.mjs?v=1.1.56';
/* Radiator detail inspector. No network, HA command or persistence side effects. */
const kinds=Object.freeze({'11':'Typ 11','21':'Typ 21 (manuell)','21S':'Typ 21 (Purmo 21S)','22':'Typ 22','33':'Typ 33',bath:'Badheizkörper (Katalog / manuell)',custom:'Individuell / unbekannt'});
export const radiatorKinds=kinds;
const badReihen=new Set(['flores2025','santoriniM2025']);const passendeReferenz=(kind,typ)=>typ===kind||kind==='bath'&&badReihen.has(typ);
export const radiatorBindingFields=Object.freeze({
 climate:{label:'Thermostat / Klima',domains:['climate']},
 temperature:{label:'Heizkörper-Temperatursensor',domains:['sensor']},
 valvePosition:{label:'Ventilöffnung (%)',domains:['sensor','number']},
 supply:{label:'Vorlauf-Isttemperatur',domains:['sensor']},
 return:{label:'Rücklauf-Isttemperatur',domains:['sensor']},
 flowRate:{label:'Volumenstrom (l/h)',domains:['sensor']}
});
const finite=Number.isFinite, has=(o,k)=>Object.prototype.hasOwnProperty.call(o??{},k), own=(o,k)=>has(o,k)?o[k]:undefined;
const componentId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,120}$/.test(id)&&!['__proto__','prototype','constructor'].includes(id);
function record(o){return !!o&&typeof o==='object'&&!Array.isArray(o);}
function radiator(c){if(!c||c.type!=='radiator'||!componentId(c.id))throw Error('Kein gültiger Heizkörper ausgewählt.');}
function numberValue(value,label,min,max){
 const raw=typeof value==='string'?value.trim().replace(',','.'):value;
 const n=typeof raw==='number'?raw:typeof raw==='string'&&/^[+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
 if(!finite(n)||n<min||n>max)throw Error(label+' muss zwischen '+min.toLocaleString('de-DE')+' und '+max.toLocaleString('de-DE')+' liegen.');
 return n;
}
export function radiatorDraft(c,{geometryOnly=false}={}){
 radiator(c);
 const kind=has(kinds,c.radiatorKind)?c.radiatorKind:has(kinds,c.radiatorReference?.type)?c.radiatorReference.type:'custom';
 // Unknown nominal values in imported geometry are not real zero or a default exponent.
 const unknown=geometryOnly&&!(c.qn>0)&&c.radiatorNominalConfirmed!==true;
 return {kind,qn:!unknown&&finite(c.qn)&&c.qn>0?c.qn:'',n:!unknown&&finite(c.n)?c.n:'',referenceType:has(kinds,c.radiatorReference?.type)?c.radiatorReference.type:badReihen.has(c.badheizkoerperReferenz?.type)?c.badheizkoerperReferenz.type:null};
}
/** Validated patch only. A null reference is deliberate deletion, not a stored model value. */
export function validateRadiatorPatch(c,draft,Core){
 radiator(c);
 if(!record(draft))throw Error('Ungültige Heizkörperdaten.');
 const kind=own(draft,'kind'),qn=numberValue(own(draft,'qn'),'Nennleistung QN (W)',.01,100000),n=numberValue(own(draft,'n'),'Heizkörperexponent n',.1,5);
 if(!has(kinds,kind))throw Error('Unbekannter Heizkörpertyp.');
 let reference=null;
 const referenceType=own(draft,'referenceType');
 if(referenceType!==undefined&&referenceType!==null&&referenceType!==''){
  if(!passendeReferenz(kind,referenceType)||!has(Core?.radiatorCatalog,referenceType)&&!has(Core?.badheizkoerperKatalog,referenceType))throw Error('Katalogreihe passt nicht zur Typauswahl.');
  // A changed geometry or manually adjusted values invalidate provenance, not the entered QN / n.
  try{
   const ref=Core.radiatorReference(c,referenceType);
   if(Math.abs(qn-ref.qn)<1e-8&&Math.abs(n-ref.n)<1e-8)reference={type:ref.type,height:ref.height,length:ref.length};
  }catch{ /* no current matching catalog reference; retain deliberate manual values */ }
 }
 const patch={qn,n,radiatorKind:kind,radiatorNominalConfirmed:true,radiatorReference:reference};
 if(Core?.validateHeating)Core.validateHeating(applyRadiatorPatch(c,patch));
 return patch;
}
export function applyRadiatorPatch(c,patch){
 radiator(c);
 const out={...c,qn:patch.qn,n:patch.n,radiatorKind:patch.radiatorKind,radiatorNominalConfirmed:patch.radiatorNominalConfirmed===true};
 delete out.radiatorReference;delete out.badheizkoerperReferenz;if(patch.radiatorReference){if(badReihen.has(patch.radiatorReference.type))out.badheizkoerperReferenz={...patch.radiatorReference};else out.radiatorReference={...patch.radiatorReference};}
 return out;
}
/** Targeted, immutable model edit shared by HA bridge and Studio. The backend still validates the full model and revision. */
export function applyStudioRadiatorNominal(model,componentId,patch){
 if(!record(model)||!Array.isArray(model.components)||typeof componentId!=='string'||!record(patch))throw Error('Ungültiger Heizkörper-Speicherauftrag.');
 const allowed=['qn','n','radiatorKind','radiatorNominalConfirmed','radiatorReference'];
 if(Object.keys(patch).length!==allowed.length||Object.keys(patch).some(k=>!allowed.includes(k))||!has(kinds,patch.radiatorKind)||patch.radiatorNominalConfirmed!==true||!finite(patch.qn)||patch.qn<.01||patch.qn>100000||!finite(patch.n)||patch.n<.1||patch.n>5)throw Error('Ungültige Heizkörper-Nenndaten.');
 const ref=patch.radiatorReference;
 if(ref!==null&&(!record(ref)||Object.keys(ref).length!==3||Object.keys(ref).some(k=>!['type','height','length'].includes(k))||!passendeReferenz(patch.radiatorKind,ref.type)||!finite(ref.height)||ref.height<=0||ref.height>20||!finite(ref.length)||ref.length<=0||ref.length>100))throw Error('Ungültiger Katalogverweis.');
 const next=structuredClone(model),i=next.components.findIndex(c=>c.id===componentId&&c.type==='radiator');if(i<0)throw Error('Heizkörper fehlt oder wurde geändert.');
 next.components[i]=applyRadiatorPatch(next.components[i],patch);if(ref)next.version=Math.max(next.version,4);return next;
}
function entityId(field,id){
 return typeof id==='string'&&!id.startsWith('sensor.thermobuilder_')&&id.length<=200&&/^[a-z][a-z0-9_]*\.[a-z0-9_]+$/.test(id)&&radiatorBindingFields[field].domains.includes(id.split('.')[0]);
}
/** Returns a new explicit, nonempty assignment row. Empty values represent unbinding. */
export function validateRadiatorBinding(raw){
 if(raw==null)return {};
 if(!record(raw))throw Error('Ungültige Heizkörper-Zuordnung.');
 const out={};
 for(const [field,id] of Object.entries(raw)){
  if(!has(radiatorBindingFields,field))throw Error('Unbekanntes Heizkörper-Sensorfeld.');
  if(id===''||id===null||id===undefined)continue;
  if(!entityId(field,id))throw Error(radiatorBindingFields[field].label+': unzulässige Entität.');
  out[field]=id;
 }
 return out;
}
/** Per-project assignment map; only known radiator IDs are accepted and empty rows are omitted. */
export function validateRadiatorBindings(raw,model){
 if(raw==null)return {};
 if(!record(raw)||Object.keys(raw).length>200)throw Error('Zu viele oder ungültige Heizkörper-Zuordnungen.');
 const permitted=Array.isArray(model?.components)?new Set(model.components.filter(c=>c.type==='radiator').map(c=>c.id)):null,out={};
 for(const [id,value] of Object.entries(raw)){
  if(!componentId(id)||permitted&&!permitted.has(id))throw Error('Zuordnung enthält einen unbekannten Heizkörper.');
  const row=validateRadiatorBinding(value);if(Object.keys(row).length)out[id]=row;
 }
 return out;
}
const celsius=(rohwert,einheit,min=-80,max=180)=>normalisiereMesswert('temperatur',rohwert,einheit,{min,max});
const climateModes=new Set(['off','heat','cool','heat_cool','auto','dry','fan_only']);
const climateActions=new Set(['off','heating','cooling','idle','drying','fan','preheating','defrosting']);
/** Read only explicitly assigned entities. Raw or recorder-normalized HA state rows accepted.
 * Absence, unsupported units, offline state and implausible values remain null.
 */
export function normaliseRadiatorReadings(raw,states,{temperatureUnit=null,connected=true,messquellen={}}={}){
 const b=validateRadiatorBinding(raw??{}),out={};
 const get=id=>typeof states==='function'?states(id):own(states,id);
 for(const field of Object.keys(radiatorBindingFields)){
  const id=b[field],isClimate=field==='climate';
  const empty=status=>isClimate?{status,mode:null,activity:null,currentTempC:null,targetTempC:null}:{status,value:null};
  if(!id){out[field]=empty('unbound');continue;}
  const s=connected!==false?get(id):null,state=s?.state??s?.s,a=s?.attributes??s?.a??{};
  if(!s||typeof state!=='string'||['unknown','unavailable','offline',''].includes(state)){out[field]=empty('invalid');continue;}
  if(isClimate){
   if(!climateModes.has(state)){out[field]=empty('invalid');continue;}
   const unit=a.temperature_unit??a.unit_of_measurement??temperatureUnit;
   out[field]={status:'valid',mode:state,activity:climateActions.has(a.hvac_action)?a.hvac_action:null,currentTempC:celsius(a.current_temperature,unit,-80,80),targetTempC:celsius(a.temperature,unit,-20,80)};
  }else{
   const unit=a.unit_of_measurement;
   const rolle=field==='flowRate'?'volumenstrom':field==='valvePosition'?'ventil':'temperatur',quelle=messquelleValidieren(own(messquellen,field),id,rolle);const n=quelle?messquellenwert({state,attributes:a},quelle,id,rolle,rolle==='temperatur'?{min:-80,max:field==='temperature'?120:180}:{}):field==='flowRate'?normalisiereMesswert('volumenstrom',state,unit):field==='valvePosition'?normalisiereMesswert('ventil',state,unit):celsius(state,unit,-80,field==='temperature'?120:180);
   const v=finite(n)&&(field!=='valvePosition'||n>=0&&n<=100)&&(field!=='flowRate'||n>=0&&n<=10000)?n:null;out[field]=v===null?empty('invalid'):{status:'valid',value:v};
  }
 }
 return out;
}
/** Passive model output under quasi-steady conditions, separately from water-side energy transport.
 * Actual measured room temperature only, no target substitution. No assumed flow or interpolation.
 */
export function estimateRadiatorOutput(component,readings,roomTempC){
 const value=field=>readings?.[field]?.status==='valid'&&finite(readings[field].value)?readings[field].value:null;
 const supply=value('supply'),ret=value('return'),flow=value('flowRate'),flowLh=flow!==null&&flow>=0&&flow<=10000?flow:null;
 const out={estimatedW:null,waterW:null,deltaLogK:null,spreadK:null,flowLh,estimateReason:'',waterReason:''};
 if(supply===null||ret===null){out.estimateReason=out.waterReason='Vorlauf oder Rücklauf fehlt.';return out;}
 if(supply<ret){out.estimateReason=out.waterReason='Vorlauf unter Rücklauf: keine belastbare Heizleistung im Heizbetrieb.';return out;}
 const spread=supply-ret;out.spreadK=spread;
 if(readings?.steady===false){out.estimateReason=out.waterReason='Nicht stationärer Betrieb gemeldet.';return out;}
 if(flowLh!==null){out.waterW=1.163*flowLh*spread;out.waterReason='Momentane, wasserseitige Wärmeleistung (Näherung für Wasser).';}
 else out.waterReason='Kein gültiger gemessener Volumenstrom.';
 if(!finite(roomTempC)||roomTempC< -80||roomTempC>80){out.estimateReason='Gemessene Raumtemperatur fehlt.';return out;}
 if(ret<=roomTempC){out.estimateReason='Rücklauf liegt nicht über der gemessenen Raumtemperatur.';return out;}
 const qn=component?.qn,n=component?.n;
 if(component?.type!=='radiator'||!finite(qn)||qn<=0||qn>100000||!finite(n)||n<.1||n>5){out.estimateReason='Gültige Nennleistung QN oder Exponent n fehlt.';return out;}
 if(flowLh===0){out.estimateReason='Kein gemessener Durchfluss bei warmem Heizkörper: stationäre Schätzung unzulässig.';return out;}
 const delta=spread<1e-8?(supply+ret)/2-roomTempC:spread/Math.log1p(spread/(ret-roomTempC));
 const reference=10/Math.log(55/45),power=qn*Math.pow(delta/reference,n);
 if(finite(delta)&&delta>0&&finite(power)&&power>=0){out.deltaLogK=delta;out.estimatedW=power;out.estimateReason='Modellschätzung aus EN-442-Nennwerten und logarithmischer Übertemperatur; setzt näherungsweise stationären Heizbetrieb voraus.';}
 else out.estimateReason='Keine gültige logarithmische Übertemperatur.';
 return out;
}
const units=messwertEinheiten.temperatur;
function catalogOptions(field,catalog,{roomClimate,areaId}={}){
 if(!Array.isArray(catalog))return [];
 const seen=new Set(),rows=[];
 for(const q of catalog){
  if(!q||!entityId(field,q.id)||seen.has(q.id))continue;
  if(field==='valvePosition'&&q.unit!=='%')continue;
  if(field==='flowRate'&&!messwertEinheiten.volumenstrom.includes(q.unit))continue;
  if(!['climate','valvePosition','flowRate'].includes(field)&&q.deviceClass!=='temperature'&&!units.includes(q.unit))continue;
  seen.add(q.id);const name=typeof q.name==='string'?q.name.slice(0,200):q.id,preferred=field==='climate'&&q.id===roomClimate,areaMatch=!!areaId&&q.areaId===areaId;rows.push({id:q.id,name:(preferred?'✓ Raumthermostat · ':areaMatch?'✓ HA-Bereich · ':'')+(field==='climate'&&q.deviceName?q.deviceName+' · '+name:name),rank:preferred?0:areaMatch?1:2});
 }
 return rows.sort((a,b)=>a.rank-b.rank||a.name.localeCompare(b.name,'de',{numeric:true})||a.id.localeCompare(b.id));
}
const fmt=(n,unit='',digits=1)=>finite(n)?n.toLocaleString('de-DE',{maximumFractionDigits:digits})+(unit?' '+unit:''):'—';
const modes={off:'Aus',heat:'Heizen',cool:'Kühlen',heat_cool:'Heizen/Kühlen',auto:'Automatik',dry:'Entfeuchten',fan_only:'Lüften'};
const actions={off:'Aus',heating:'Heizt',cooling:'Kühlt',idle:'Inaktiv',drying:'Entfeuchtet',fan:'Lüftet',preheating:'Vorheizen',defrosting:'Abtauen'};
const instances=new WeakMap();
function signature(p){
 const c=p.component,r=p.room??{},b=validateRadiatorBinding(p.bindings??{});
 return JSON.stringify([c.id,c.name,c.width,c.height,c.sill,c.visualDepth,c.qn,c.n,c.radiatorKind,c.radiatorNominalConfirmed,c.radiatorReference,c.badheizkoerperReferenz,r.id,r.name,!!p.geometryOnly,!!p.liveOnly,!!p.editable,!!p.haSave,typeof p.onSave==='function',typeof p.onBind==='function',!!p.canPersistBindings,typeof p.onOpenEditor==='function',p.manualBindings===true||!Array.isArray(p.entityCatalog),b]);
}
function statusFor(field,bound,row){
 if(!bound)return 'unbound';
 if(row?.status!=='valid')return 'invalid';
 return field==='climate'?climateModes.has(row.mode)?'valid':'invalid':finite(row.value)&&(field!=='valvePosition'||row.value>=0&&row.value<=100)&&(field!=='flowRate'||row.value>=0&&row.value<=10000)?'valid':'invalid';
}
/**
 * Render one detail inspector. Calling again with the same component/assignment retains the unsaved
 * form; only concrete readings and the catalog are refreshed, never user-entered nominal values.
 * onSave(patch), onBind(binding,{save:boolean}) are invoked solely from deliberate UI clicks.
 */
export function renderRadiatorInspector(host,props){
 radiator(props.component);
 const sig=signature(props),old=instances.get(host);
 if(old?.signature===sig&&host.contains(old.node)){old.props=props;old.update();return old.node;}
 const state={signature:sig,props},doc=host.ownerDocument??document,c=props.component,r=props.room??{},editable=props.editable===true&&typeof props.onSave==='function';
 const el=(tag,cls='',text=null)=>{const a=doc.createElement(tag);if(cls)a.className=cls;if(text!==null)a.textContent=String(text);return a;};
 const add=(parent,...children)=>(parent.append(...children),parent),button=(label,css='button')=>{const b=el('button',css,label);b.type='button';return b;};
 const node=el('section','radiator-inspector');node.dataset.radiatorId=c.id;
 const header=el('header','ri-header');add(header,add(el('div'),el('span','ri-eyebrow','BAUTEIL · HEIZKÖRPER'),el('h3','ri-title',c.name||'Heizkörper'),el('p','ri-muted',r.name||'Raum nicht benannt')));
 if(typeof props.onClose==='function'){const close=button('Schließen');close.onclick=()=>state.props.onClose?.();header.append(close);}
 node.append(header);
 const labeled=(label,control)=>add(el('label','ri-field'),el('span','',label),control),mark=(status,message,bad=false)=>{status.textContent=message;status.dataset.state=bad?'invalid':'valid';};
 if(!props.liveOnly){
 const dims=el('dl','ri-dimensions');
 const dim=(label,val)=>dims.append(add(el('div'),el('dt','',label),el('dd','',fmt(val,'m',3))));
 dim('Breite',c.width);dim('Höhe',c.height);dim('Unterkante',c.sill);if(finite(c.visualDepth))dim('Tiefe',c.visualDepth);node.append(dims);
 const nominal=el('fieldset','ri-section'),legend=el('legend','','Nenndaten (EN 442 · 75/65/20 °C, ΔT 50 K)');nominal.append(legend);
 const draft=radiatorDraft(c,{geometryOnly:props.geometryOnly}),input=(value,min,max,step)=>{const i=el('input');i.type='number';i.inputMode='decimal';i.min=String(min);i.max=String(max);i.step=String(step);i.value=String(value);i.readOnly=!editable;return i;};
 const form=el('div','ri-grid'),kind=el('select');kind.dataset.riField='kind';kind.disabled=!editable;
 for(const [k,l] of Object.entries(kinds)){const o=el('option','',l);o.value=k;kind.append(o);}
 kind.value=draft.kind;
 const badReihe=el('select');badReihe.dataset.riField='bath-series';for(const [id,reihe] of Object.entries(props.Core?.badheizkoerperKatalog??{})){const option=el('option','',reihe.name+' · '+reihe.tiefe+' mm');option.value=id;badReihe.append(option);}if(badReihen.has(draft.referenceType))badReihe.value=draft.referenceType;badReihe.disabled=!editable;const badFeld=labeled('Badheizkörperreihe',badReihe);badFeld.hidden=kind.value!=='bath';nominal.append(badFeld);const gewaehlteReihe=()=>kind.value==='bath'?badReihe.value:kind.value;
 const qn=input(draft.qn,.01,100000,'any'),exponent=input(draft.n,.1,5,'any');qn.dataset.riField='qn';exponent.dataset.riField='n';
 add(form,labeled('Bauart',kind),labeled('QN gesamt (W)',qn),labeled('Exponent n',exponent));nominal.append(form);
 const source=el('p','ri-muted');
 const updateSource=()=>{
  if(!draft.referenceType){source.textContent='Manuelle Nennwerte / keine bestätigte Katalogreferenz.';return;}
  try{const ref=state.props.Core.radiatorReference(state.props.component,draft.referenceType);source.textContent=Math.abs(Number(qn.value)-ref.qn)<1e-8&&Math.abs(Number(exponent.value)-ref.n)<1e-8?'Katalogreferenz: '+(state.props.Core.badheizkoerperKatalog?.[draft.referenceType]?.name??kinds[draft.referenceType]??draft.referenceType)+'; nur für passende Abmessungen.':'Katalogreferenz weicht von Abmessungen / Nennwerten ab. Manuelle Daten bleiben erhalten; bei Bedarf Katalog neu übernehmen.';}catch{source.textContent='Katalogreferenz passt nicht zur aktuellen Geometrie. Manuelle Daten bleiben erhalten.';}
 };
 updateSource();nominal.append(source);
 const sourceLink=props.Core?.radiatorCatalogSource;
 if(props.Core?.badheizkoerperKatalogQuelle){const a=el('a','ri-source','Badheizkörper-Herstellerdaten 2025, S. 40 / 50');a.href=props.Core.badheizkoerperKatalogQuelle;a.target='_blank';a.rel='noopener noreferrer';nominal.append(a);}
 if(typeof sourceLink==='string'&&sourceLink.startsWith('https://www.purmo.com/')){const a=el('a','ri-source','Hersteller-Katalog (Purmo, 75/65/20)');a.href=sourceLink;a.target='_blank';a.rel='noopener noreferrer';nominal.append(a);}
 const note=el('p','ri-caption',props.geometryOnly?'Nur Geometrie: individuelle Nenndaten ergänzen. Die gesamte Heizlast bleibt bis zur gesonderten Freigabe der thermischen Planung unbekannt.':'QN ist die Nennleistung des Heizkörpers, nicht gemessene Leistung oder Heizlast des Raumes.');nominal.append(note);
 const nominalStatus=el('p','ri-status');nominalStatus.setAttribute('role','status');
 if(editable){
  const row=el('div','ri-actions'),reference=button('Katalogwert übernehmen'),save=button(props.haSave?'Nenndaten in HA speichern':'Nenndaten speichern','button primary');reference.dataset.riAction='reference';save.dataset.riAction='save';row.append(reference,save);nominal.append(row);
  const referenceAvailable=()=>{try{state.props.Core.radiatorReference(state.props.component,gewaehlteReihe());reference.disabled=false;reference.title='Hersteller-Referenz explizit in die Eingabefelder übernehmen.';}catch{reference.disabled=true;reference.title='Für diese Bauart oder Abmessungen ist kein passender Katalogwert vorhanden.';}};
  kind.onchange=()=>{draft.kind=kind.value;badFeld.hidden=kind.value!=='bath';if(!passendeReferenz(kind.value,draft.referenceType))draft.referenceType=null;updateSource();referenceAvailable();};badReihe.onchange=()=>{draft.referenceType=null;updateSource();referenceAvailable();};
  const manual=()=>{draft.referenceType=null;updateSource();};qn.oninput=manual;exponent.oninput=manual;
  reference.onclick=()=>{try{const ref=state.props.Core.radiatorReference(state.props.component,gewaehlteReihe());qn.value=String(ref.qn);exponent.value=String(ref.n);draft.referenceType=ref.type;updateSource();mark(nominalStatus,'Katalogwerte im Entwurf. Erst Speichern übernimmt diese Werte.');}catch(e){mark(nominalStatus,e.message,true);}};
  save.onclick=async()=>{try{save.disabled=true;const patch=validateRadiatorPatch(state.props.component,{kind:kind.value,qn:qn.value,n:exponent.value,referenceType:draft.referenceType},state.props.Core);await state.props.onSave(patch);mark(nominalStatus,'Nenndaten übernommen.');}catch(e){mark(nominalStatus,e.message,true);}finally{save.disabled=false;}};
  referenceAvailable();
 }else{
  nominal.append(el('p','ri-muted','Nenndaten können momentan nicht bearbeitet werden. Studio neu laden oder Planeditor öffnen.'));
  if(typeof props.onOpenEditor==='function'){const b=button('Planeditor öffnen','button primary');b.onclick=()=>state.props.onOpenEditor?.();nominal.append(b);}
 }
 nominal.append(nominalStatus);node.append(nominal);
 }else if(typeof props.onOpenEditor==='function'){
  const edit=button('Im Layout Builder bearbeiten');edit.dataset.riAction='open-editor';edit.onclick=()=>state.props.onOpenEditor?.();node.append(edit);
 }
 const live=el('fieldset','ri-section');live.append(el('legend','','Sensoren · Istwerte'),el('p','ri-caption','Ausschließlich ausdrücklich zugeordnete Entitäten. Zuordnungen steuern keine Geräte. Vorlauf, Rücklauf und optionaler Volumenstrom werden separat angezeigt.'));
 const readRows=el('div','ri-readings'),readNodes={};
 for(const [field,meta] of Object.entries(radiatorBindingFields)){const row=el('div','ri-reading'),value=el('strong','ri-reading-value','—'),detail=el('small','ri-muted',''),badge=el('span','ri-badge');row.dataset.riReading=field;add(row,add(el('div','ri-reading-main'),el('span','',meta.label),value,detail),badge);readNodes[field]={row,value,detail,badge};readRows.append(row);}
 live.append(readRows);
 const powerPanel=el('div','ri-power-panel'),powerGrid=el('dl','ri-dimensions'),passiveValue=el('dd','','—'),waterValue=el('dd','','—'),passiveReason=el('p','ri-muted'),waterReason=el('p','ri-muted');
 add(powerGrid,add(el('div'),el('dt','','Geschätzte Heizkörperleistung'),passiveValue),add(el('div'),el('dt','','Wasserseitige Leistung'),waterValue));
 passiveValue.dataset.riPower='estimated';waterValue.dataset.riPower='water';
 add(powerPanel,el('h4','ri-power-title','Wärmeleistung · Momentaufnahme'),powerGrid,passiveReason,waterReason,el('p','ri-caption','Die Modellschätzung ohne Durchfluss ist keine Messung. Wasserseitiger Wert ≈ 1,163 × l/h × Spreizung; im instationären Betrieb nicht gleich Wärmeabgabe an den Raum.'));live.append(powerPanel);
 const bindings=validateRadiatorBinding(props.bindings??{}),selects={};
 const bindEditable=typeof props.onBind==='function',manualBindings=props.manualBindings===true||!Array.isArray(props.entityCatalog);
 if(bindEditable){
  const grid=el('div','ri-grid ri-bindings'),advanced=el('details','ri-bindings-advanced'),optional=el('div','ri-grid ri-bindings');advanced.append(el('summary','','Weitere Messfühler (optional)'),optional);
  for(const [field,meta] of Object.entries(radiatorBindingFields)){const select=el(manualBindings?'input':'select');select.dataset.riBinding=field;selects[field]=select;if(manualBindings){select.type='text';select.placeholder=meta.domains[0]+'.…';select.maxLength=200;select.spellcheck=false;select.autocomplete='off';select.value=bindings[field]??'';}(field==='climate'?grid:optional).append(labeled(meta.label,select));}
  if(manualBindings)live.append(el('p','ri-muted','HA nicht verbunden: optionale Entitäts-ID manuell vormerken. Lokal keine Sensorabfrage, keine Live-Daten; Zuordnung nur als Sitzungsentwurf.'));
  live.append(grid,advanced,el('p','ri-muted','Ventilöffnung: nur einen tatsächlichen Prozentwert der Ventilstellung auswählen; kein Heizungs-/Feuchtesollwert.'));
  const bindingStatus=el('p','ri-status');bindingStatus.setAttribute('role','status');
  const row=el('div','ri-actions'),apply=button('Zuordnungen übernehmen'),persist=button('Thermostat und Sensoren in HA speichern','button primary');apply.dataset.riAction='bind';persist.dataset.riAction='persist';persist.hidden=!props.canPersistBindings;apply.hidden=props.haSave===true&&props.canPersistBindings;
  const click=save=>async()=>{try{apply.disabled=persist.disabled=true;const next=validateRadiatorBinding(Object.fromEntries(Object.entries(selects).map(([field,s])=>[field,s.value])));await state.props.onBind(next,{save});mark(bindingStatus,save?'Profil-Speicherung angefordert.':'Zuordnungen für diese Sitzung übernommen.');}catch(e){mark(bindingStatus,e.message,true);}finally{apply.disabled=persist.disabled=false;}};
  apply.onclick=click(false);persist.onclick=click(true);row.append(apply,persist);live.append(row,bindingStatus);
 }else live.append(el('p','ri-muted','Sensorzuordnungen und Live-Daten stehen nach Verbindung mit Home Assistant zur Verfügung.'));
 node.append(live);host.replaceChildren(node);
 let catalogSignature=null;
 state.update=()=>{
  const p=state.props,b=validateRadiatorBinding(p.bindings??{});
  for(const [field,nodes] of Object.entries(readNodes)){
   const raw=p.values?.[field],status=statusFor(field,b[field],raw);
   nodes.row.dataset.status=status;nodes.badge.textContent=status==='valid'?'Verfügbar':status==='unbound'?'Nicht zugeordnet':'Nicht verfügbar';
   if(field==='climate'&&status==='valid'){
    nodes.value.textContent=modes[raw.mode]??raw.mode;nodes.detail.textContent=(actions[raw.activity]?actions[raw.activity]+' · ':'')+'Ist '+fmt(raw.currentTempC,'°C')+' · Soll '+fmt(raw.targetTempC,'°C');
   }else{nodes.value.textContent=status==='valid'?fmt(raw.value,field==='valvePosition'?'%':field==='flowRate'?'l/h':'°C'):'—';nodes.detail.textContent=b[field]||'Keine Entität gewählt';}
  }
  const output=estimateRadiatorOutput(p.component,p.values,p.roomTempC);
  passiveValue.textContent=fmt(output.estimatedW,'W',1);waterValue.textContent=fmt(output.waterW,'W',1);
  passiveReason.textContent=output.estimateReason+(output.deltaLogK!==null?' ΔT log '+fmt(output.deltaLogK,'K',2)+'.':'');
  waterReason.textContent=output.waterReason+(output.spreadK!==null?' Spreizung '+fmt(output.spreadK,'K',2)+'.':'');
  if(bindEditable&&!manualBindings){
   const options=Object.fromEntries(Object.keys(selects).map(field=>[field,catalogOptions(field,p.entityCatalog,{roomClimate:p.room?.thermostat,areaId:p.areaId})])),key=JSON.stringify(options);
   if(key!==catalogSignature){
    for(const [field,select] of Object.entries(selects)){
     const selected=catalogSignature===null?bindings[field]??'':select.value,none=el('option','','Nicht zugeordnet');none.value='';select.replaceChildren(none);
     for(const q of options[field]){const opt=el('option','',q.name+' · '+q.id);opt.value=q.id;select.append(opt);}
     if(selected&&!options[field].some(q=>q.id===selected)){const opt=el('option','',selected+' · nicht im aktuellen Katalog');opt.value=selected;select.append(opt);}
     select.value=selected;
    }catalogSignature=key;
   }
  }
 };
 state.node=node;instances.set(host,state);state.update();
 return node;
}
