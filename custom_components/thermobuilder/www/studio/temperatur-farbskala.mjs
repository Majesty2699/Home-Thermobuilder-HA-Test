/* Fachlogik: Temperaturklassen oder kontinuierlicher Farbverlauf, identische Anzeige und Legende. */
export const standardTemperaturSkala=Object.freeze({untereGrenze:18,obereGrenze:24,kalt:'#68a9ed',normal:'#67e2c4',warm:'#ff9569'});
export const temperaturPaletten=Object.freeze([
 Object.freeze({id:'klassisch',name:'Blau - Rot',kalt:'#2878df',normal:'#f3eee1',warm:'#d63245'}),
 Object.freeze({id:'waermebild',name:'Blau - Gelb - Rot',kalt:'#1d66cf',normal:'#f5d34c',warm:'#d72c26'}),
 Object.freeze({id:'maritim',name:'Blau - Mint - Koralle',kalt:'#68a9ed',normal:'#67e2c4',warm:'#ff9569'}),
 Object.freeze({id:'kontrast',name:'Violett - Sand - Orange',kalt:'#563c9c',normal:'#f2dfb6',warm:'#c34c18'})
]);
const farbe=wert=>typeof wert==='string'&&/^#[a-fA-F0-9]{6}$/.test(wert);
export function validiereTemperaturSkala(roh){
 if(!roh||typeof roh!=='object'||Array.isArray(roh)||!['kalt,normal,obereGrenze,untereGrenze,warm','kalt,modus,normal,obereGrenze,untereGrenze,warm'].includes(Object.keys(roh).sort().join(','))||('modus' in roh&&!['klassen','verlauf'].includes(roh.modus))||!Number.isFinite(roh.untereGrenze)||!Number.isFinite(roh.obereGrenze)||roh.untereGrenze< -50||roh.obereGrenze>80||roh.untereGrenze>=roh.obereGrenze||!farbe(roh.kalt)||!farbe(roh.normal)||!farbe(roh.warm))throw Error('Zwei aufsteigende Temperaturgrenzen (-50 bis 80 °C) und drei gültige Farben erforderlich.');
 return {untereGrenze:roh.untereGrenze,obereGrenze:roh.obereGrenze,kalt:roh.kalt.toLowerCase(),normal:roh.normal.toLowerCase(),warm:roh.warm.toLowerCase(),...(roh.modus==='verlauf'?{modus:'verlauf'}:{})};
}
export function sichereTemperaturSkala(roh){try{return validiereTemperaturSkala(roh);}catch{return {...standardTemperaturSkala};}}
export function temperaturFarbe(wert,skala=standardTemperaturSkala){if(typeof wert!=='number'||!Number.isFinite(wert)||wert< -50||wert>80)return null;if(skala.modus==='verlauf'){const anteil=Math.max(0,Math.min(1,(wert-skala.untereGrenze)/(skala.obereGrenze-skala.untereGrenze)));const [von,bis,faktor]=anteil<=.5?[skala.kalt,skala.normal,anteil*2]:[skala.normal,skala.warm,(anteil-.5)*2];return '#'+[1,3,5].map(index=>Math.round(parseInt(von.slice(index,index+2),16)*(1-faktor)+parseInt(bis.slice(index,index+2),16)*faktor).toString(16).padStart(2,'0')).join('');}return wert<skala.untereGrenze?skala.kalt:wert>skala.obereGrenze?skala.warm:skala.normal;}
export function temperaturLegende(skala=standardTemperaturSkala){const format=wert=>wert.toLocaleString('de-DE',{maximumFractionDigits:2});if(skala.modus==='verlauf')return [[skala.kalt,'\u2264 '+format(skala.untereGrenze)+' \u00b0C'],[skala.normal,format((skala.untereGrenze+skala.obereGrenze)/2)+' \u00b0C'],[skala.warm,'\u2265 '+format(skala.obereGrenze)+' \u00b0C']];return [[skala.kalt,'< '+format(skala.untereGrenze)+' °C'],[skala.normal,format(skala.untereGrenze)+'–'+format(skala.obereGrenze)+' °C'],[skala.warm,'> '+format(skala.obereGrenze)+' °C']];}
