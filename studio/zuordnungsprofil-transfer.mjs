/* Fachlogik für private Zuordnungsprofil-Dateien. Keine Modell-, Speicher- oder HA-Schreibbefehle. */
const format='thermobuilder-zuordnungsprofil',maxBytes=60000;
const felder=['co2','energy','energyCounters','weather','sun','devices','consumers','markers','radiators','roomSources','notIntended','expectationMode','expectedSensors','measurementSources','contactPolarities','customMeasurements'];
const labels={co2:'CO2-Sensoren',energy:'Energiemesswerte',energyCounters:'Energiezähler',weather:'Wetter',sun:'Sonnenstand',devices:'Geräte',consumers:'Einzelverbraucher',markers:'Gerätepositionen',radiators:'Heizkörper',roomSources:'HA-Raumfilter',notIntended:'Optionale Funktionen (alt)',expectationMode:'Sensorstandard',expectedSensors:'Vorgesehene Funktionen',measurementSources:'Numerische Quellen',contactPolarities:'Kontaktlogik',customMeasurements:'Freie Messrollen'};
const bytes=wert=>new TextEncoder().encode(JSON.stringify(wert)).length;
function sichererWert(wert,tiefe=0){
 if(tiefe>16)throw Error('Profil ist zu tief verschachtelt');
 if(wert===null||typeof wert==='string'||typeof wert==='boolean'||typeof wert==='number'&&Number.isFinite(wert))return;
 if(!wert||typeof wert!=='object')throw Error('Ungültiger Profilwert');
 for(const [schluessel,inhalt] of Object.entries(wert)){if(['__proto__','constructor','prototype'].includes(schluessel))throw Error('Ungültiger Profilschlüssel');sichererWert(inhalt,tiefe+1);}
}
function geprueft(profil){
 if(!profil||typeof profil!=='object'||Array.isArray(profil)||Object.keys(profil).some(schluessel=>!felder.includes(schluessel)))throw Error('Unbekannte Zuordnungsfelder');
 sichererWert(profil);if(bytes(profil)>maxBytes)throw Error('Zuordnungsprofil zu groß');return structuredClone(profil);
}
async function projektKennung(modell){
 const daten=JSON.stringify([modell.name??'',(modell.rooms??[]).map(raum=>raum.id).sort()]);const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(daten));return Array.from(new Uint8Array(hash),wert=>wert.toString(16).padStart(2,'0')).join('');
}
export async function exportiereZuordnungsprofil(modell,profil){return {format,version:1,projekt:await projektKennung(modell),bindings:geprueft(profil)};}
export async function importiereZuordnungsprofil(modell,datei){
 if(!datei||typeof datei!=='object'||Array.isArray(datei)||Object.keys(datei).sort().join(',')!=='bindings,format,projekt,version'||datei.format!==format||datei.version!==1||datei.projekt!==await projektKennung(modell))throw Error('Falsches Dateiformat oder anderes Projekt');
 return geprueft(datei.bindings);
}
function normalisiert(wert){return Array.isArray(wert)?wert.map(normalisiert):wert&&typeof wert==='object'?Object.fromEntries(Object.keys(wert).sort().map(key=>[key,normalisiert(wert[key])])):wert;}
const gleich=(links,rechts)=>JSON.stringify(normalisiert(links))===JSON.stringify(normalisiert(rechts));
function zaehleEintraege(wert){return wert==null?0:typeof wert==='object'?Object.keys(wert).length:1;}
export function profilVergleichen(aktuell,eingang){
 const alt=geprueft(aktuell),neu=geprueft(eingang);return felder.filter(key=>!gleich(alt[key],neu[key])).map(key=>({key,label:labels[key],vorher:zaehleEintraege(alt[key]),nachher:zaehleEintraege(neu[key]),konflikt:Object.hasOwn(alt,key)&&!gleich(alt[key],neu[key]),alt:alt[key]??null,neu:neu[key]??null}));
}
export function profilAuswahlAnwenden(aktuell,eingang,auswahl){
 const ergebnis=geprueft(aktuell),neu=geprueft(eingang),aenderungen=new Set(profilVergleichen(aktuell,eingang).map(zeile=>zeile.key));
 if(!Array.isArray(auswahl)||new Set(auswahl).size!==auswahl.length||auswahl.some(key=>!aenderungen.has(key)))throw Error('Ungültige Profilauswahl');
 for(const key of auswahl){if(Object.hasOwn(neu,key))ergebnis[key]=neu[key];else delete ergebnis[key];}return geprueft(ergebnis);
}
