/** Canonical personal planner display settings; no project fields or transient focus. */
const PlanerAnsichtsvertrag=(()=>{
 const standard=Object.freeze({heat:true,arrows:false,measure:true,snap:true,gridMode:'free',gridCm:5,joinThickness:15,view:'both',side:'inside',temperatureMode:'design'});
 const checks={heat:v=>typeof v==='boolean',arrows:v=>typeof v==='boolean',measure:v=>typeof v==='boolean',snap:v=>typeof v==='boolean',gridMode:v=>['free','grid'].includes(v),gridCm:v=>Number.isInteger(v)&&v>=1&&v<=100,joinThickness:v=>Number.isFinite(v)&&v>=1&&v<=300,view:v=>['both','plan','iso'].includes(v),side:v=>['inside','outside'].includes(v),temperatureMode:v=>['design','sim','live'].includes(v)};
 function normalisieren(raw){const result={...standard};for(const [field,check] of Object.entries(checks))if(raw&&Object.hasOwn(raw,field)&&check(raw[field]))result[field]=raw[field];return result;}
 function validieren(raw){if(!raw||typeof raw!=='object'||Array.isArray(raw)||Object.keys(raw).length!==Object.keys(checks).length||!Object.entries(checks).every(([feld,check])=>Object.hasOwn(raw,feld)&&check(raw[feld])))throw Error('Ungültige Planer-Ansichtseinstellungen');return normalisieren(raw);}
 function aendern(profile,field,value){return Object.hasOwn(checks,field)&&checks[field](value)?{...normalisieren(profile),[field]:value}:normalisieren(profile);}
 return {standard,normalisieren,validieren,aendern};
})();
export {PlanerAnsichtsvertrag};