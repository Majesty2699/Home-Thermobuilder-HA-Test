/* Benutzerauswahl, nicht Modellzustand. Rendering darf die gespeicherte Auswahl nicht aendern. */
const PlanerAnsichtsprofil=(()=>{
 const key='thermobuilder-planer-ansicht-v1';
 const {standard,normalisieren,validieren,aendern}=typeof module!=='undefined'&&module.exports?require('../../../studio/model/shared/planer-ansichtsvertrag.mjs').PlanerAnsichtsvertrag:PlanerAnsichtsvertrag;
 function lesen(storage){const raw=storage.getItem(key);if(raw!==null&&raw!==undefined)return normalisieren(JSON.parse(raw));const grid=JSON.parse(storage.getItem('thermobuilder-grid-options')||'null');const rawThickness=storage.getItem('thermobuilder-join-thickness');return normalisieren({gridMode:grid?.mode,gridCm:grid?.cm,joinThickness:rawThickness===null?undefined:Number(rawThickness)});}
 function laden(storage){try{return lesen(storage);}catch{return normalisieren(null);}}
 function speichern(storage,profile){try{storage.setItem(key,JSON.stringify(normalisieren(profile)));return true;}catch{return false;}}
 return {key,standard,normalisieren,validieren,laden,lesen,aendern,speichern};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PlanerAnsichtsprofil;
