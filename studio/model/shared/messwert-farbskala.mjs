/** Pure display scale. Sensor validity is checked separately; no value is invented. */
const definition=(titel,einheit,min,max,anker)=>Object.freeze({titel,einheit,min,max,standard:Object.freeze({anker:Object.freeze(anker.map(punkt=>Object.freeze(punkt)))})});
export const messwertSkalenDefinitionen=Object.freeze({
 humidity:definition('Luftfeuchtigkeit','%',0,100,[[30,'#e9b86a'],[52.5,'#69dfca'],[75,'#72a5f2']]),
 co2:definition('CO₂','ppm',250,100000,[[400,'#67e2c4'],[1000,'#67e2c4'],[1500,'#e9b86a'],[2000,'#ff7b82']])
});
const farbe=wert=>typeof wert==='string'&&/^#[a-fA-F0-9]{6}$/.test(wert);
export function validiereMesswertSkala(art,roh){
 const vorgabe=messwertSkalenDefinitionen[art];
 if(!vorgabe||!roh||typeof roh!=='object'||Array.isArray(roh)||Object.keys(roh).length!==1||!Array.isArray(roh.anker)||roh.anker.length!==vorgabe.standard.anker.length)throw Error('Ungültige Farbskala');
 let vorher=-Infinity;
 return {anker:roh.anker.map(punkt=>{
  if(!Array.isArray(punkt)||punkt.length!==2||!Number.isFinite(punkt[0])||punkt[0]<vorgabe.min||punkt[0]>vorgabe.max||punkt[0]<=vorher||!farbe(punkt[1]))throw Error('Aufsteigende Grenzen ('+vorgabe.min+'–'+vorgabe.max+' '+vorgabe.einheit+') und gültige Farben erforderlich.');
  vorher=punkt[0];return [punkt[0],punkt[1].toLowerCase()];
 })};
}
export function sichereMesswertSkala(art,roh){try{return validiereMesswertSkala(art,roh);}catch{return validiereMesswertSkala(art,messwertSkalenDefinitionen[art].standard);}}
export function messwertSkalenFarbe(art,wert,skala=messwertSkalenDefinitionen[art]?.standard){
 const definition=messwertSkalenDefinitionen[art];if(!definition||!Number.isFinite(wert)||wert<definition.min||wert>definition.max)return null;
 const anker=skala.anker;
 if(wert<=anker[0][0])return anker[0][1];if(wert>=anker.at(-1)[0])return anker.at(-1)[1];
 const index=anker.findIndex(([grenze])=>wert<=grenze),[lo,farbeLo]=anker[index-1],[hi,farbeHi]=anker[index],f=(wert-lo)/(hi-lo);
 return '#'+[1,3,5].map(i=>Math.round(parseInt(farbeLo.slice(i,i+2),16)*(1-f)+parseInt(farbeHi.slice(i,i+2),16)*f).toString(16).padStart(2,'0')).join('');
}
export function messwertSkalenLegende(art,skala=messwertSkalenDefinitionen[art]?.standard){
 const definition=messwertSkalenDefinitionen[art];
 if(!definition||!skala)return [];
 return skala.anker.map(([wert,farbe])=>[farbe,wert.toLocaleString('de-DE',{maximumFractionDigits:2})+' '+definition.einheit]);
}
