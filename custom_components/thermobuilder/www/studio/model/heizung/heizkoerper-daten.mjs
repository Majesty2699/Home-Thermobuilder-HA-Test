import {estimateRadiatorOutput} from '../shared/heizkoerper-leistung.mjs?v=1.2.6';
/* Heizkörper-Fachmodell: validierte Nenndaten, Zuordnungen und lesende Messwerte. Kein DOM oder Speicherzugriff. */
import {normalisiereMesswert,messquelleValidieren,messquellenwert} from '../shared/messwerte.mjs?v=1.2.6';
const kinds=Object.freeze({'10':'Typ 10 (1 Platte, ohne Konvektor)','11':'Typ 11','21':'Typ 21 (manuell)','21S':'Typ 21 (Purmo 21S)','22':'Typ 22','33':'Typ 33',bath:'Badheizkörper (Katalog / manuell)',custom:'Individuell / unbekannt'});
export const radiatorKinds=kinds;
const badReihen=new Set(['flores2025','santoriniM2025']);export const passendeHeizkoerperReferenz=(kind,typ)=>!!typ&&(typ===kind||kind==='bath'&&badReihen.has(typ)||kind==='21'&&typ==='21S');
// The HA parent bridge has no classic Core.js instance. Compare its patch contract
// to the same explicit type constraints used by Core (including legacy unknown types).
const referenzBauartPasst=(kind,typ)=>!kind||kind==='custom'||passendeHeizkoerperReferenz(kind,typ);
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
export function pruefeHeizkoerper(c){if(!c||c.type!=='radiator'||!componentId(c.id))throw Error('Kein gültiger Heizkörper ausgewählt.');}
function numberValue(value,label,min,max){
 const raw=typeof value==='string'?value.trim().replace(',','.'):value;
 const n=typeof raw==='number'?raw:typeof raw==='string'&&/^[+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)?Number(raw):NaN;
 if(!finite(n)||n<min||n>max)throw Error(label+' muss zwischen '+min.toLocaleString('de-DE')+' und '+max.toLocaleString('de-DE')+' liegen.');
 return n;
}
export function radiatorDraft(c,{geometryOnly=false}={}){
 pruefeHeizkoerper(c);
 const kind=has(kinds,c.radiatorKind)?c.radiatorKind:badReihen.has(c.badheizkoerperReferenz?.type)?'bath':has(kinds,c.radiatorReference?.type)?c.radiatorReference.type:'custom';
 // Unknown nominal values in imported geometry are not real zero or a default exponent.
 const unknown=geometryOnly&&!(c.qn>0)&&c.radiatorNominalConfirmed!==true;
 return {kind,qn:!unknown&&finite(c.qn)&&c.qn>0?c.qn:'',n:!unknown&&finite(c.n)?c.n:'',referenceType:has(kinds,c.radiatorReference?.type)?c.radiatorReference.type:badReihen.has(c.badheizkoerperReferenz?.type)?c.badheizkoerperReferenz.type:null};
}
/** Validated patch only. A null reference is deliberate deletion, not a stored model value. */
export function validateRadiatorPatch(c,draft,Core){
 pruefeHeizkoerper(c);
 if(!record(draft))throw Error('Ungültige Heizkörperdaten.');
 const kind=own(draft,'kind'),qn=numberValue(own(draft,'qn'),'Nennleistung QN (W)',.01,100000),n=numberValue(own(draft,'n'),'Heizkörperexponent n',.1,5);
 if(!has(kinds,kind))throw Error('Unbekannter Heizkörpertyp.');
 let reference=null;
 const referenceType=own(draft,'referenceType');
 if(referenceType!==undefined&&referenceType!==null&&referenceType!==''){
  if(!passendeHeizkoerperReferenz(kind,referenceType)||!has(Core?.radiatorCatalog,referenceType)&&!has(Core?.badheizkoerperKatalog,referenceType))throw Error('Katalogreihe passt nicht zur Typauswahl.');
  if(!Core.heizkoerperBauartPasst(c,referenceType))throw Error('Leistungsreferenz passt nicht zur Bauart '+c.radiatorKind+'. Bauart unter Objekte prüfen.');
  // A changed geometry or manually adjusted values invalidate provenance, not the entered QN / n.
  try{
   const ref=Core.radiatorReference(c,referenceType);
   if(Math.abs(qn-ref.qn)<1e-8&&Math.abs(n-ref.n)<1e-8)reference={type:ref.type,height:ref.height,length:ref.length};
  }catch{ /* no current matching catalog reference; retain deliberate manual values */ }
 }
 const patch={qn,n,radiatorNominalConfirmed:true,radiatorReference:reference};
 if(Core?.validateHeating)Core.validateHeating(applyRadiatorPatch(c,patch));
 return patch;
}
export function applyRadiatorPatch(c,patch){
 pruefeHeizkoerper(c);
 const out={...c,qn:patch.qn,n:patch.n,radiatorNominalConfirmed:patch.radiatorNominalConfirmed===true};
 delete out.radiatorReference;delete out.badheizkoerperReferenz;if(patch.radiatorReference){if(badReihen.has(patch.radiatorReference.type))out.badheizkoerperReferenz={...patch.radiatorReference};else out.radiatorReference={...patch.radiatorReference};}
 return out;
}
/** Targeted, immutable model edit shared by HA bridge and Studio. The backend still validates the full model and revision. */
export function applyStudioRadiatorNominal(model,componentId,patch){
 if(!record(model)||!Array.isArray(model.components)||typeof componentId!=='string'||!record(patch))throw Error('Ungültiger Heizkörper-Speicherauftrag.');
 const allowed=['qn','n','radiatorNominalConfirmed','radiatorReference'];
 if(Object.keys(patch).length!==allowed.length||Object.keys(patch).some(k=>!allowed.includes(k))||patch.radiatorNominalConfirmed!==true||!finite(patch.qn)||patch.qn<.01||patch.qn>100000||!finite(patch.n)||patch.n<.1||patch.n>5)throw Error('Ungültige Heizkörper-Nenndaten.');
 const ref=patch.radiatorReference;
 if(ref!==null&&(!record(ref)||Object.keys(ref).length!==3||Object.keys(ref).some(k=>!['type','height','length'].includes(k))||!['10','11','21S','22','33'].includes(ref.type)&&!badReihen.has(ref.type)||!finite(ref.height)||ref.height<=0||ref.height>20||!finite(ref.length)||ref.length<=0||ref.length>100))throw Error('Ungültiger Katalogverweis.');
 const next=structuredClone(model),i=next.components.findIndex(c=>c.id===componentId&&c.type==='radiator');if(i<0)throw Error('Heizkörper fehlt oder wurde geändert.');
 if(ref&&!referenzBauartPasst(next.components[i].radiatorKind,ref.type))throw Error('Leistungsreferenz passt nicht zur Bauart. Bauart unter Objekte prüfen.');
 next.components[i]=applyRadiatorPatch(next.components[i],patch);if(ref)next.version=Math.max(next.version,4);return next;
}
export function gueltigeHeizkoerperEntitaet(field,id){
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
  if(!gueltigeHeizkoerperEntitaet(field,id))throw Error(radiatorBindingFields[field].label+': unzulässige Entität.');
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
export function normaliseRadiatorReadings(raw,states,optionen={}){
 return leseValidierteHeizkoerperMesswerte(validateRadiatorBinding(raw??{}),states,optionen);
}
/** Validate/copy the assignment map once for a snapshot or complete Recorder
 * request. Only these immutable rows can use the internal prepared reader;
 * public raw-input reads retain the strict validation above. */
export function vorbereiteteHeizkoerperMessungen(raw,modell){
 const bindungen=validateRadiatorBindings(raw,modell);
 return Object.fromEntries(Object.entries(bindungen).map(([id,bindung])=>{
  Object.freeze(bindung);
  return [id,Object.freeze({bindung,lesen:(states,optionen)=>leseValidierteHeizkoerperMesswerte(bindung,states,optionen)})];
 }));
}
function leseValidierteHeizkoerperMesswerte(b,states,{temperatureUnit=null,connected=true,messquellen={}}={}){
 const out={};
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
export const istBadheizkoerperReihe=typ=>badReihen.has(typ);
export const istKlimamodus=modus=>climateModes.has(modus);

/** One read-only object view for a specific model object and a specific snapshot.
 * Configuration and readings are references to the canonical inputs, not persisted copies.
 * Callers must never change input objects through this view. The derived envelope is immutable.
 * Recorded sources remain distinct from current assignments to prevent false historic energy.
 */
export function heizkoerperAufnahme(bauteil,aufnahme,zuordnung=null,Core){
 pruefeHeizkoerper(bauteil);
 const id=bauteil.id,bindings=validateRadiatorBinding(zuordnung??{});
 const values=aufnahme?.radiators?.[id]??normaliseRadiatorReadings(bindings,{}, {connected:false});
 const roomTempC=aufnahme?.live?.temps?.[bauteil.room]??null;
 return Object.freeze({id,component:bauteil,bindings:Object.freeze(bindings),values,roomTempC,
  zeitpunkt:Number.isFinite(aufnahme?.at)?aufnahme.at:null,
  messquellen:aufnahme?.radiatorSources?.[id]??null,
  leistung:Object.freeze(estimateRadiatorOutput(bauteil,values,roomTempC,Core))});
}
