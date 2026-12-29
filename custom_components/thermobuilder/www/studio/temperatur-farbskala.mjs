/* Fachlogik: drei temperaturabhängige Klassen, identische Anzeige und Legende. */
export const standardTemperaturSkala=Object.freeze({untereGrenze:18,obereGrenze:24,kalt:'#68a9ed',normal:'#67e2c4',warm:'#ff9569'});
const farbe=wert=>typeof wert==='string'&&/^#[a-fA-F0-9]{6}$/.test(wert);
export function validiereTemperaturSkala(roh){
 if(!roh||typeof roh!=='object'||Array.isArray(roh)||Object.keys(roh).sort().join(',')!=='kalt,normal,obereGrenze,untereGrenze,warm'||!Number.isFinite(roh.untereGrenze)||!Number.isFinite(roh.obereGrenze)||roh.untereGrenze< -50||roh.obereGrenze>80||roh.untereGrenze>=roh.obereGrenze||!farbe(roh.kalt)||!farbe(roh.normal)||!farbe(roh.warm))throw Error('Zwei aufsteigende Temperaturgrenzen (-50 bis 80 °C) und drei gültige Farben erforderlich.');
 return {untereGrenze:roh.untereGrenze,obereGrenze:roh.obereGrenze,kalt:roh.kalt.toLowerCase(),normal:roh.normal.toLowerCase(),warm:roh.warm.toLowerCase()};
}
export function sichereTemperaturSkala(roh){try{return validiereTemperaturSkala(roh);}catch{return {...standardTemperaturSkala};}}
export function temperaturFarbe(wert,skala=standardTemperaturSkala){if(typeof wert!=='number'||!Number.isFinite(wert)||wert< -50||wert>80)return null;return wert<skala.untereGrenze?skala.kalt:wert>skala.obereGrenze?skala.warm:skala.normal;}
export function temperaturLegende(skala=standardTemperaturSkala){const format=wert=>wert.toLocaleString('de-DE',{maximumFractionDigits:2});return [[skala.kalt,'< '+format(skala.untereGrenze)+' °C'],[skala.normal,format(skala.untereGrenze)+'–'+format(skala.obereGrenze)+' °C'],[skala.warm,'> '+format(skala.obereGrenze)+' °C']];}
