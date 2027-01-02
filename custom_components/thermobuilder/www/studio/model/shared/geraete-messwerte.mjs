import {KontaktMessquelle} from './kontakt-messquelle.mjs?v=1.2.8';
/* Gemeinsame, rein fachliche Projektion von Geräte-, Kontakt-, Licht- und Zeitplanwerten.
 * Kein DOM, HA-Aufruf, Speicherzugriff oder Modelländerung. */
import {messzahl,lichtfarbeAusRgb} from './messwerte.mjs?v=1.2.8';
const TAG_MS=86400000;
const attribut=(objekt,key)=>objekt&&Object.hasOwn(objekt,key)?objekt[key]:undefined;
const begrenzt=(wert,min,max)=>Number.isFinite(wert)&&wert>=min&&wert<=max?wert:null;
const zahl=wert=>messzahl(wert)??NaN;
const format=wert=>wert.toLocaleString('de-DE',{maximumFractionDigits:0});
export const klimaAktivitaeten=new Set(['off','heating','cooling','idle','drying','fan','preheating','defrosting']);
export const diskreteGeraete=new Set(['light','cover','fan','switch','climate']);
const zulaessigeZustaende={light:['on','off'],cover:['open','closed','opening','closing','stopped'],climate:['off','heat','cool','heat_cool','auto','dry','fan_only'],fan:['on','off'],switch:['on','off'],schedule:['on','off'],automation:['on','off'],window:['on','off'],door:['on','off'],contact:['on','off'],binary_sensor:['on','off']};
export function verfuegbarerDatensatz(datensatz){return datensatz&&typeof datensatz.state==='string'&&!['unknown','unavailable','offline',''].includes(datensatz.state);}
export function kontaktOffen(datensatz,invertiert=false){return KontaktMessquelle.offen(datensatz?.state,invertiert);}
export const stateLabel=(kind,value,activity)=>{
 if(value==null||['unknown','unavailable','offline'].includes(String(value)))return 'Nicht verfügbar';
 if(kind==='climate'&&activity){const x={heating:'Heizt',cooling:'Kühlt',idle:'Inaktiv',off:'Aus',drying:'Entfeuchtet',fan:'Lüftet',preheating:'Vorheizen',defrosting:'Abtauen'};return x[activity]??String(activity);}
 if(kind==='schedule'&&['on','off'].includes(value))return value==='on'?'Aktiv':'Inaktiv';
 if(kind==='automation'&&['on','off'].includes(value))return value==='on'?'Aktiviert':'Deaktiviert';
 if(['window','door','balcony','contact'].includes(kind)&&['on','off'].includes(value))return value==='on'?'Offen':'Geschlossen';
 const names={on:'Ein',off:'Aus',open:'Offen',closed:'Geschlossen',opening:'Öffnet',closing:'Schließt',stopped:'Angehalten',heat:'Heizmodus',cool:'Kühlmodus',auto:'Automatik',heating:'Heizt',cooling:'Kühlt',idle:'Inaktiv',dry:'Entfeuchtungsmodus',fan_only:'Lüftermodus',heat_cool:'Heizen/Kühlen'};
 return Object.hasOwn(names,value)?names[value]:String(value);
};

function zeitplanInfo(art,datensatz,zustand,aufnahmezeit){
 if(!['schedule','automation'].includes(art))return {};
 const zeitpunkt=wert=>typeof wert==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(wert)?Date.parse(wert):NaN;
 const attribute=datensatz?.attributes??{};
 if(art==='schedule'){
   const naechsterWechsel=zustand===null?NaN:zeitpunkt(attribut(attribute,'next_event'));
   return {nextChangeAt:Number.isSafeInteger(naechsterWechsel)&&naechsterWechsel>=aufnahmezeit&&naechsterWechsel<=aufnahmezeit+8*TAG_MS?naechsterWechsel:null};
 }
 const ausloesung=zustand===null?NaN:zeitpunkt(attribut(attribute,'last_triggered')),laeufe=zustand===null?null:attribut(attribute,'current');
 return {lastTriggeredAt:Number.isSafeInteger(ausloesung)&&ausloesung>=0&&ausloesung<=aufnahmezeit?ausloesung:null,runningCount:Number.isSafeInteger(laeufe)&&laeufe>=0&&laeufe<=10000?laeufe:null};
}
/** A single live or historical observation; never infer colour, position or activity. */
export function geraeteMessung(geraet,datensatz,aufnahmezeit){
 const art=geraet.kind,verfuegbar=verfuegbarerDatensatz(datensatz),attribute=datensatz?.attributes??{};
 let state=null;
 if(verfuegbar){
   if(art==='sensor')state=Number.isFinite(zahl(datensatz.state))?datensatz.state:null;
   else if(zulaessigeZustaende[art]?.includes(datensatz.state))state=geraet.invertiert&&['window','door','contact'].includes(art)?(datensatz.state==='on'?'off':'on'):datensatz.state;
 }
 const activity=art==='climate'&&state!==null&&klimaAktivitaeten.has(attribute.hvac_action)?attribute.hvac_action:null;
 const position=art==='cover'&&state!==null?begrenzt(zahl(attribute.current_position),0,100):null;
 const brightness=art==='light'&&state==='on'?begrenzt(zahl(attribute.brightness)*100/255,0,100):null;
 const lightColor=art==='light'&&state==='on'?lichtfarbeAusRgb(attribut(attribute,'rgb_color')):null;
 const lightKelvin=art==='light'&&state==='on'?begrenzt(zahl(attribut(attribute,'color_temp_kelvin')),1000,40000):null;
 const unit=art==='sensor'&&typeof attribute.unit_of_measurement==='string'?attribute.unit_of_measurement.slice(0,24):null;
 const {invertiert:intern,...sichtbar}=geraet;
 return {...sichtbar,state,...zeitplanInfo(art,datensatz,state,aufnahmezeit),...(unit?{unit}:{}),...(activity!==null?{activity}:{}),...(position!==null?{position}:{}),...(brightness!==null?{brightness}:{}),...(lightColor?{lightColor}:{}),...(lightKelvin!==null?{lightKelvin}:{})};
}
/** A cover state and position are one observation. Inconsistent values must
 * never be displayed as a valid opening; a physical opening additionally
 * requires an actual measured position (no state-derived substitute). */
export function rollladenMessstatus(geraet,{positionErforderlich=false}={}){
 const state=geraet?.state,position=begrenzt(geraet?.position,0,100);
 if(!zulaessigeZustaende.cover.includes(state))return {status:'invalid',value:null,position:null,grund:'Zustand unbekannt',positionFehler:false};
 if(position!==null&&(state==='closed'&&position!==0||state==='open'&&position===0))
   return {status:'invalid',value:null,position:null,grund:'Position fehlt / widersprüchlich',positionFehler:true};
 if(position===null&&(positionErforderlich||state==='stopped'))
   return {status:'invalid',value:null,position:null,grund:'Position fehlt / widersprüchlich',positionFehler:true};
 return {status:'valid',value:state,position,grund:null,positionFehler:false};
}
/** Project the reading onto an independently placed marker, not a sensor command. */
export function markerMessung(marker,datensatz,geraet,verbraucher){
 let status='unbound',reading=null,coverPosition=null,lichtdetails={};
 if(marker.device){
   status='invalid';
   if(verfuegbarerDatensatz(datensatz)&&geraet&&geraet.state!==null){
     status='valid';
     if(marker.kind==='sensor'){const unit=datensatz.attributes?.unit_of_measurement;reading=String(geraet.state)+(typeof unit==='string'&&unit.length<=24?' '+unit:'');}
     else if(marker.kind==='cover'){
       const rollladen=rollladenMessstatus(geraet,{positionErforderlich:!!marker.coverRequested});
       status=rollladen.status;
       reading=status==='invalid'?rollladen.grund:rollladen.position!==null?format(rollladen.position)+' % offen':stateLabel(marker.kind,rollladen.value);
       if(status==='valid'&&marker.coverRequested)coverPosition=rollladen.position;
     }
     else if(marker.kind==='light'){
       lichtdetails={lightOn:geraet.state==='on',...(geraet.lightColor?{lightColor:geraet.lightColor}:{}),...(geraet.lightKelvin!==undefined?{lightKelvin:geraet.lightKelvin}:{})};
       reading=geraet.state==='off'?'Aus':['An',Number.isFinite(geraet.brightness)?format(geraet.brightness)+' %':null,geraet.lightKelvin!==undefined?format(geraet.lightKelvin)+' K':null].filter(Boolean).join(' · ');
     }else if(['window','door'].includes(marker.kind)){
       const offen=kontaktOffen(datensatz,marker.invertiert);if(offen===null)status='invalid';else reading=stateLabel(marker.kind,offen?'on':'off');
     }else reading=stateLabel(marker.kind,geraet.state,geraet.activity);
   }
 }else if(marker.consumer){
   status='invalid';
   if(Number.isFinite(verbraucher?.powerW)){status='valid';reading=format(verbraucher.powerW)+' W';}
   else if(Number.isFinite(verbraucher?.counter?.value)){status='valid';reading=verbraucher.counter.value.toLocaleString('de-DE',{maximumFractionDigits:2})+' kWh Zähler';}
 }
 if(marker.coverRequested&&!marker.coverOpenings){status='invalid';reading='Öffnungszuordnung ungültig';}
 return {id:marker.id,room:marker.room,kind:marker.kind,label:marker.label,positionCm:marker.positionCm,status,reading:reading==null?null:String(reading).slice(0,120),placementValid:marker.placementValid,...lichtdetails,...(marker.coverOpenings?{coverOpenings:marker.coverOpenings,coverPosition}:{})};
}
