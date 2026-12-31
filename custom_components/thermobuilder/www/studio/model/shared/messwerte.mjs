/* Gemeinsame, rein fachliche Messwertnormalisierung. Keine HA-, DOM- oder Speicherabhaengigkeit. */
const numerischesFormat=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
export function messzahl(rohwert){
 const wert=typeof rohwert==='number'?rohwert:typeof rohwert==='string'&&numerischesFormat.test(rohwert.trim())?Number(rohwert):NaN;
 return Number.isFinite(wert)?wert:null;
}
const rollen=Object.freeze({
 temperatur:Object.freeze({einheit:'°C',faktoren:Object.freeze({'°C':1,C:1,celsius:1,'°F':5/9,F:5/9,fahrenheit:5/9}),min:-80,max:80}),
 feuchte:Object.freeze({einheit:'%',faktoren:Object.freeze({'%':1}),min:0,max:100}),
 co2:Object.freeze({einheit:'ppm',faktoren:Object.freeze({ppm:1}),min:0,max:100000}),
 ventil:Object.freeze({einheit:'%',faktoren:Object.freeze({'%':1}),min:0,max:100}),
 volumenstrom:Object.freeze({einheit:'l/h',faktoren:Object.freeze({'l/h':1,'L/h':1,'l/min':60,'L/min':60,'m³/h':1000,'m3/h':1000}),min:0,max:10000}),
 druck:Object.freeze({einheit:'kPa',faktoren:Object.freeze({mPa:.000001,Pa:.001,hPa:.1,kPa:1,MPa:1000,bar:100,cbar:1,mbar:.1,psi:6.894757293,mmHg:.133322387,inHg:3.386389,atm:101.325}),min:-1e6,max:1e6}),
 leistung:Object.freeze({einheit:'W',faktoren:Object.freeze({W:1,kW:1000}),min:-1e9,max:1e9}),
 energie:Object.freeze({einheit:'kWh',faktoren:Object.freeze({Wh:.001,kWh:1,MWh:1000}),min:0,max:1e12}),
 strompreis:Object.freeze({einheit:'EUR/kWh',faktoren:Object.freeze({'EUR/kWh':1,'€/kWh':1,'ct/kWh':.01,'c€/kWh':.01,'EUR cent/kWh':.01}),min:-Infinity,max:Infinity}),
});
export const messwertEinheiten=Object.freeze(Object.fromEntries(Object.entries(rollen).map(([rolle,daten])=>[rolle,Object.freeze(Object.keys(daten.faktoren))])));
export function normalisiereMesswert(rolle,rohwert,einheit,{min,max}={}){
 if(!Object.hasOwn(rollen,rolle))return null;
 const daten=rollen[rolle],wert=messzahl(rohwert);if(wert===null||typeof einheit!=='string'||!Object.hasOwn(daten.faktoren,einheit))return null;
 const normalisiert=rolle==='temperatur'&&['°F','F','fahrenheit'].includes(einheit)?(wert-32)*5/9:rolle==='strompreis'&&daten.faktoren[einheit]===.01?wert/100:wert*daten.faktoren[einheit];
 return Number.isFinite(normalisiert)&&normalisiert>=(min??daten.min)&&normalisiert<=(max??daten.max)?normalisiert:null;
}
export function numerischerEntitaetswert(quelle,rolle,{attribut=null,einheit=null,min,max}={}){
 if(!quelle||typeof quelle.state!=='string'||['','unknown','unavailable','offline'].includes(quelle.state))return null;
 const attribute=quelle.attributes&&typeof quelle.attributes==='object'?quelle.attributes:{};
 const rohwert=attribut===null?quelle.state:typeof attribut==='string'&&Object.hasOwn(attribute,attribut)?attribute[attribut]:null;
 return normalisiereMesswert(rolle,rohwert,einheit??(Object.hasOwn(attribute,'unit_of_measurement')?attribute.unit_of_measurement:null),{min,max});
}

// Quelle ist eine explizite Eigenschaft einer bereits gebundenen Entitaet/Slot-Kombination. Keine stumme Interpretation anderer Attribute.
const rollenZuordnung=Object.freeze({temperature:'temperatur',thermostat:'temperatur',target:'temperatur',humidity:'feuchte',co2:'co2',valve:'ventil',flow:'volumenstrom'});
export function messwertRolle(slot){return Object.hasOwn(rollenZuordnung,slot?.kind)?rollenZuordnung[slot.kind]:null;}
export function messquelleValidieren(quelle,entitaet,rolle){
 if(!quelle||typeof quelle!=='object'||Array.isArray(quelle)||Object.keys(quelle).sort().join(',')!=='attribut,einheit,entitaet'||quelle.entitaet!==entitaet||typeof entitaet!=='string'||!/^(sensor|climate|number)\.[a-z0-9_]+$/.test(entitaet)||typeof quelle.attribut!=='string'||!(/^[a-zA-Z0-9_]{1,64}$/.test(quelle.attribut))||['__proto__','constructor','prototype'].includes(quelle.attribut)||!messwertEinheiten[rolle]?.includes(quelle.einheit))return null;
 return {entitaet,attribut:quelle.attribut,einheit:quelle.einheit};
}
export function messquellenwert(record,quelle,entitaet,rolle,grenzen={}){const geprueft=messquelleValidieren(quelle,entitaet,rolle);return geprueft?numerischerEntitaetswert(record,rolle,{...grenzen,attribut:geprueft.attribut,einheit:geprueft.einheit}):null;}

// Tatsaechlich gemeldete RGB-Farbe, keine Abschaetzung aus Helligkeit oder Farbtemperatur.
export function lichtfarbeAusRgb(rgb){
 if(!Array.isArray(rgb)||rgb.length!==3||!rgb.every(kanal=>Number.isInteger(kanal)&&kanal>=0&&kanal<=255))return null;
 return '#'+rgb.map(kanal=>kanal.toString(16).padStart(2,'0')).join('');
}
export function gueltigeLichtfarbe(farbe){return typeof farbe==='string'&&/^#[a-fA-F0-9]{6}$/.test(farbe)?farbe.toLowerCase():null;}
