/* Benutzerauswahl, nicht Modellzustand. Rendering darf die gespeicherte Auswahl nicht aendern. */
const PlanerAnsichtsprofil=(()=>{
 const key='thermobuilder-planer-ansicht-v1';
 const standard=Object.freeze({heat:true,arrows:false,measure:true,snap:true,gridMode:'free',gridCm:5,joinThickness:15,view:'both',side:'inside'});
 const checks={heat:v=>typeof v==='boolean',arrows:v=>typeof v==='boolean',measure:v=>typeof v==='boolean',snap:v=>typeof v==='boolean',gridMode:v=>['free','grid'].includes(v),gridCm:v=>Number.isInteger(v)&&v>=1&&v<=100,joinThickness:v=>Number.isFinite(v)&&v>=1&&v<=300,view:v=>['both','plan','iso'].includes(v),side:v=>['inside','outside'].includes(v)};
 function normalisieren(raw){const result={...standard};for(const [field,check] of Object.entries(checks))if(raw&&Object.hasOwn(raw,field)&&check(raw[field]))result[field]=raw[field];return result;}
 function laden(storage){try{const raw=storage.getItem(key);if(raw!==null&&raw!==undefined)return normalisieren(JSON.parse(raw));const grid=JSON.parse(storage.getItem('thermobuilder-grid-options')||'null');const rawThickness=storage.getItem('thermobuilder-join-thickness');return normalisieren({gridMode:grid?.mode,gridCm:grid?.cm,joinThickness:rawThickness===null?undefined:Number(rawThickness)});}catch{return normalisieren(null);}}
 function aendern(profile,field,value){return Object.hasOwn(checks,field)&&checks[field](value)?{...normalisieren(profile),[field]:value}:normalisieren(profile);}
 function speichern(storage,profile){try{storage.setItem(key,JSON.stringify(normalisieren(profile)));return true;}catch{return false;}}
 return {key,standard,normalisieren,laden,aendern,speichern};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PlanerAnsichtsprofil;
