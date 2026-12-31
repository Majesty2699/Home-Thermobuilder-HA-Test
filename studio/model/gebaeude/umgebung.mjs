// This is a separate, deliberately visual environment. No project-format or thermal changes.
export const gebaeudeVorlagen=Object.freeze({
 einfamilienhaus:{titel:'Einfamilienhaus',geschosse:1},
 mehrfamilienhaus:{titel:'Mehrfamilienhaus',geschosse:3},
 hochhaus:{titel:'Hochhaus',geschosse:12}
});
export const umgebungsArten=Object.freeze({weg:'Weg / Platz',gruen:'Grünfläche',baum:'Baum',strauch:'Strauch',nachbar:'Nachbargebäude'});
const begrenzt=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
export function gebaeudeVorlage(typ){
 if(!Object.hasOwn(gebaeudeVorlagen,typ))throw Error('Unbekannte Gebäudevorlage.');
 const geschosse=gebaeudeVorlagen[typ].geschosse;
 return {version:1,typ,geschosse,eigenesGeschoss:0,geschossHoehe:3,umgebung:[]};
}
export function pruefeGebaeudeUmgebung(v){
 if(!v||v.version!==1||!Object.hasOwn(gebaeudeVorlagen,v.typ)||!Number.isInteger(v.geschosse)||!begrenzt(v.geschosse,1,40)||!Number.isInteger(v.eigenesGeschoss)||!begrenzt(v.eigenesGeschoss,0,v.geschosse-1)||!begrenzt(v.geschossHoehe,2,6)||!Array.isArray(v.umgebung)||v.umgebung.length>80)throw Error('Gebäude: 1–40 Geschosse, eigenes Geschoss innerhalb des Gebäudes, Geschosshöhe 2–6 m.');
 const ids=new Set(),umgebung=v.umgebung.map(o=>{
  if(!o||typeof o.id!=='string'||!/^[a-zA-Z0-9_-]{1,60}$/.test(o.id)||ids.has(o.id)||!Object.hasOwn(umgebungsArten,o.art)||!begrenzt(o.x,-500,500)||!begrenzt(o.y,-500,500)||!begrenzt(o.breite,.1,80)||!begrenzt(o.tiefe,.1,80)||!begrenzt(o.hoehe,.1,100)||!begrenzt(o.winkel,0,359.9))throw Error('Umgebung: gültige Position, Größe, Höhe und Winkel erforderlich (max. 80 Elemente).');
  ids.add(o.id);return {id:o.id,art:o.art,x:o.x,y:o.y,breite:o.breite,tiefe:o.tiefe,hoehe:o.hoehe,winkel:o.winkel};
 });
 return {version:1,typ:v.typ,geschosse:v.geschosse,eigenesGeschoss:v.eigenesGeschoss,geschossHoehe:v.geschossHoehe,umgebung};
}
// One profile field owns display mode and the optional preserved visual model.
export const standardGebaeudeKontext=Object.freeze({modus:'aus',umgebung:null});
const genau=(wert,felder)=>!!wert&&typeof wert==='object'&&!Array.isArray(wert)&&Object.keys(wert).length===felder.length&&felder.every(feld=>Object.hasOwn(wert,feld));
export function validiereGebaeudeKontext(roh){
 if(!genau(roh,['modus','umgebung'])||!['aus','unten',...Object.keys(gebaeudeVorlagen)].includes(roh.modus))throw Error('Ungültiger Gebäude-Kontext.');
 let umgebung=null;if(roh.umgebung!==null){
  if(!genau(roh.umgebung,['version','typ','geschosse','eigenesGeschoss','geschossHoehe','umgebung'])||!Array.isArray(roh.umgebung.umgebung)||!roh.umgebung.umgebung.every(o=>genau(o,['id','art','x','y','breite','tiefe','hoehe','winkel'])))throw Error('Ungültige Umgebungsdaten.');
  umgebung=pruefeGebaeudeUmgebung(roh.umgebung);
 }
 if(Object.hasOwn(gebaeudeVorlagen,roh.modus)&&umgebung?.typ!==roh.modus)throw Error('Gebäudevorlage und Ansichtsmodus stimmen nicht überein.');
 return {modus:roh.modus,umgebung};
}
export function sichererGebaeudeKontext(roh){try{return validiereGebaeudeKontext(roh);}catch{return {...standardGebaeudeKontext};}}
