/* One contact state and polarity contract for classic, Studio and recorder readings. */
const KontaktMessquelle=(()=>{
 function polaritaetGueltig(eintrag,entitaet){
  return typeof entitaet==='string'&&/^binary_sensor\.[a-z0-9_]+$/.test(entitaet)&&!!eintrag&&typeof eintrag==='object'&&!Array.isArray(eintrag)&&Object.keys(eintrag).sort().join(',')==='entitaet,invertiert'&&eintrag.entitaet===entitaet&&eintrag.invertiert===true;
 }
 function polaritaetAnwenden(offen,invertiert=false){return typeof offen==='boolean'?offen!==(invertiert===true):null;}
 function offen(zustand,invertiert=false){return polaritaetAnwenden(zustand==='on'?true:zustand==='off'?false:null,invertiert);}
 return Object.freeze({polaritaetGueltig,polaritaetAnwenden,offen});
})();
export {KontaktMessquelle};
