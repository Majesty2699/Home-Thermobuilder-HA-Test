/* Kanonische Richtungsquelle einer Lüftung. Keine HA-, DOM- oder Speicherabhängigkeit. */
const LueftungsMessquelle=(()=>{
 function richtung(gebunden,messwert,manuelleRichtung=null){
  const wert=gebunden?messwert:manuelleRichtung;
  return {direction:['supply','exhaust'].includes(wert)?wert:null,directionStatus:['supply','exhaust'].includes(wert)?'valid':gebunden?'invalid':'unbound'};
 }
 return Object.freeze({richtung});
})();
export {LueftungsMessquelle};
