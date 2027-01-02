/* Local NeoPlan3D backup -> ThermoBuilder clear-room geometry. No HA/device binding, thermal inference or network access. */
import {validateModel} from './model.mjs?v=1.2.8';
import {importOutdoorAreas} from './services/aussenbereich-import.mjs?v=1.2.8';
const EPS=1e-8,MAX_FLOORS=30,MAX_ROOMS=100,MAX_ITEMS=800;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const label=(v,fallback,max=120)=>typeof v==='string'&&v.trim()?v.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max)||fallback:fallback;
const id=v=>typeof v==='string'&&v.length>=1&&v.length<=240&&!['__proto__','constructor','prototype'].includes(v);
const point=v=>Array.isArray(v)&&v.length===2&&v.every(x=>finite(x,-1000,1000));
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1],norm=v=>Math.hypot(...v);
const distance=(a,b)=>norm(sub(a,b));
const along=(a,b,t)=>a.map((v,i)=>v+b[i]*t);
const unit=(a,b)=>{const d=sub(b,a),len=norm(d);return len>EPS?d.map(v=>v/len):null;};
const list=(v,limit,what)=>{if(!Array.isArray(v)||v.length>limit)throw Error('NeoPlan3D: ungültige oder zu große '+what+'.');return v;};
const optionalList=(v,limit,what)=>v==null?[]:list(v,limit,what);
function uniqueIds(rows,what){const ids=new Set();for(const x of rows){if(!object(x)||!id(x.id)||ids.has(x.id))throw Error('NeoPlan3D: ungültige oder doppelte ID ('+what+').');ids.add(x.id);}}
function validateEnvelope(raw){
 // Bound total input complexity, even for ignored settings; do not copy any unknown fields.
 let nodes=0;function walk(o,depth=0){if(++nodes>150000||depth>32)throw Error('NeoPlan3D: Datei zu komplex.');if(!o||typeof o!=='object')return;for(const [k,v] of Object.entries(o)){if(['__proto__','constructor','prototype'].includes(k))throw Error('NeoPlan3D: ungültiger Projektschlüssel.');walk(v,depth+1);}}
 walk(raw);
 if(!object(raw)||raw.format!=='neonplan3d'||raw.version!==1||!object(raw.building)||raw.building.version!==1)throw Error('Nicht unterstütztes NeoPlan3D-Sicherungsformat (erwartet Exportformat 1).');
 const floors=list(raw.building.floors,MAX_FLOORS,'Etagenliste');if(!floors.length)throw Error('NeoPlan3D: keine Etage vorhanden.');uniqueIds(floors,'Etage');
 return floors;
}
/** Export has its own version 1 (not the NeoPlan3D application version). */
export function listNeonFloors(raw){return validateEnvelope(raw).map((f,i)=>({id:f.id,name:label(f.name,'Etage '+(i+1)),roomCount:list(f.rooms,MAX_ROOMS,'Raumliste').length}));}
function contains(points,p){
 let inside=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){const a=points[j],b=points[i],v=sub(b,a),q=sub(p,a);
  if(Math.abs(v[0]*q[1]-v[1]*q[0])<EPS&&dot(q,v)>=-EPS&&dot(q,v)<=dot(v,v)+EPS)return true;
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
function wallCandidate(Core,w,center,dir){
 const tangent=Core.tangent(w),normal=Core.normal(w),rel=sub(center,w.a);
 return {w,parallel:Math.abs(dot(tangent,dir)),centerAlong:dot(rel,tangent),normalDistance:dot(rel,normal)};
}
function overlapLength(a,b,c,d){return Math.max(0,Math.min(Math.max(a,b),Math.max(c,d))-Math.max(Math.min(a,b),Math.min(c,d)));}
const placeholderWall=(thickness)=>({u:0,boundary:'outside',neighborT:20,...(thickness===null?{}:{thickness})});
/** Only geometry is imported. Source room/floor names are user-local labels; IDs are newly assigned.
 * report.warnings are safe human-readable messages indexed by item number, never HA IDs or raw source data. */
export function importNeonGeometry(raw,Core,{floorId}={}){
 const floors=validateEnvelope(raw);
 if(floorId===undefined&&floors.length!==1)throw Error('NeoPlan3D: bitte eine Etage auswählen.');
 const f=floorId===undefined?floors[0]:floors.find(x=>x.id===floorId);
 if(!f)throw Error('NeoPlan3D: ausgewählte Etage fehlt.');
 const sourceRooms=list(f.rooms,MAX_ROOMS,'Raumliste');if(!sourceRooms.length)throw Error('NeoPlan3D: ausgewählte Etage hat keine Räume.');
 const sourceOpenings=optionalList(f.openings,MAX_ITEMS,'Öffnungsliste'),sourceFurniture=optionalList(f.furniture,MAX_ITEMS,'Objektliste'),sourceWalls=optionalList(f.walls,2000,'Wandliste');
 const sourceOutdoor=optionalList(f.outdoor,MAX_ITEMS,'Außenbereichsliste'),sourcePlacements=optionalList(f.placements,MAX_ITEMS,'Platzierungsliste');
 uniqueIds(sourceRooms,'Raum');uniqueIds(sourceOpenings,'Öffnung');uniqueIds(sourceFurniture,'Objekt');uniqueIds(sourceWalls,'Wand');
 if(sourceOpenings.length+sourceFurniture.length>1600)throw Error('NeoPlan3D: zu viele Bauteile.');
 const floorName=label(f.name,'Etage '+(floors.indexOf(f)+1)),warnings=[],issues=[];
 const issue=(severity,message,target={})=>{warnings.push(message);issues.push({id:'import-issue-'+(issues.length+1),severity,message,...target});};
 let skipped=0,openingCount=0,radiatorCount=0;
 const model={version:5,name:floorName,outside:-10,currentOutside:5,flow:55,return:45,outsideSensor:'',rooms:[],components:[],notes:'Nur Geometrie aus lokalem NeoPlan3D-Export. Sämtliche thermischen Werte sind unbestätigte Format-Platzhalter; keine gültige Heizlast.',geometryOnly:true,geometryImportNotes:warnings};
 const byRoom=new Map(),wallById=new Map(sourceWalls.map(w=>[w.id,w]));
 if(floors.length>1)issue('info',(floors.length-1)+' weitere Etage(n) nicht importiert; nur die ausgewählte Etage wird übernommen.');
 for(const [i,s] of sourceRooms.entries()){
  const nr=i+1,sourcePoints=list(s.points,120,'Raumkontur '+nr);
  if(sourcePoints.length<3||!sourcePoints.every(point))throw Error('NeoPlan3D: ungültige Koordinaten in Raum '+nr+'.');
  // Drop only truly zero-length duplicate consecutive vertices; preserve all nonzero edges and metadata indices.
  const indices=sourcePoints.map((_,j)=>j).filter(j=>sourcePoints[j].some((v,k)=>v!==sourcePoints[(j+1)%sourcePoints.length][k]));
  const points=indices.map(j=>[...sourcePoints[j]]);
  if(!Core.validPoints(points))throw Error('NeoPlan3D: Kontur von Raum '+nr+' ist ungültig oder nicht unterstützt (max. 60 Eckpunkte, keine Selbstüberschneidung).');
  if(indices.length!==sourcePoints.length)issue('warning','Raum '+nr+': '+(sourcePoints.length-indices.length)+' identische aufeinanderfolgende Eckpunkte entfernt; Kontur unverändert.',{room:'neon-room-'+nr});
  const roomHeight=finite(s.ceiling_height,.1,20)?s.ceiling_height:s.ceiling_height==null&&finite(f.height,.1,20)?f.height:null;
  if(roomHeight===null)throw Error('NeoPlan3D: ungültige oder fehlende Raumhöhe für Raum '+nr+'.');
  if(s.ceiling_height==null)issue('warning','Raum '+nr+': Raumhöhe nicht angegeben; explizite Etagenhöhe übernommen.',{room:'neon-room-'+nr});
  if(s.wall_thickness!=null&&(!Array.isArray(s.wall_thickness)||s.wall_thickness.length!==sourcePoints.length))throw Error('NeoPlan3D: Wandstärken passen nicht zur Kontur in Raum '+nr+'.');
  if(s.wall_heights!=null&&(!Array.isArray(s.wall_heights)||s.wall_heights.length!==sourcePoints.length))throw Error('NeoPlan3D: Wandhöhen passen nicht zur Kontur in Raum '+nr+'.');
  const r={id:'neon-room-'+nr,name:label(s.name,'Raum '+nr),points,h:roomHeight,temp:20,actual:20,air:0,ceilU:0,ceilT:20,floorU:0,floorT:20,walls:{},confirmed:false,sensor:'',thermostat:''};
  const geometry=Core.geometry(r),byEdge=new Map();
  for(const [j,sourceIndex] of indices.entries()){
   const t=s.wall_thickness?.[sourceIndex];if(t!=null&&!finite(t,.01,3))throw Error('NeoPlan3D: ungültige Wandstärke in Raum '+nr+'.');

   const h=s.wall_heights?.[sourceIndex];if(h!=null&&h!==0&&!finite(h,.1,20))throw Error('NeoPlan3D: ungültige Wandhöhe in Raum '+nr+'.');

   const w=geometry.walls[j];r.walls[w.id]=placeholderWall(t??null);byEdge.set(sourceIndex,w);
   if(t==null)issue('warning','Raum '+nr+' / Wand '+(j+1)+': Wandstärke fehlt; unbestätigte Standarddarstellung.',{room:r.id,wall:w.id});
   if(h!=null&&h!==0&&Math.abs(h-roomHeight)>EPS)issue('warning','Raum '+nr+' / Wand '+(j+1)+': abweichende Wandhöhe nicht unterstützt; Darstellung mit Raumhöhe, nicht als exaktes Aufmaß verwenden.',{room:r.id,wall:w.id});
  }
  if(model.rooms.some(other=>Core.roomsOverlap(other,r)))throw Error('NeoPlan3D: Räume überlappen sich (Raum '+nr+'); keine Geometrie wurde übernommen.');
  model.rooms.push(r);byRoom.set(s.id,{r,geometry,sourcePoints,byEdge});
 }
 for(const [i,o] of sourceOpenings.entries()){
  const nr=i+1,entry=byRoom.get(o.room_id),skip=(reason,severity='error')=>{issue(severity,'Öffnung '+nr+': '+reason+'; nicht übernommen.',entry?{room:entry.r.id}:{});skipped++;};
  if(!['window','door','balcony'].includes(o.type)){skip('Öffnungstyp nicht unterstützt','warning');continue;}
  if(!entry){skip('zugehöriger Raum fehlt');continue;}
  if(!finite(o.width,.01,100)||!finite(o.height,.01,100)||!finite(o.sill,0,100)||!finite(o.offset,0,2000)){skip('ungültige Abmessungen oder Position');continue;}
  if(o.sill+o.height>entry.r.h+EPS){skip('Öffnung reicht über die Raumhöhe');continue;}
  let candidates=[];
  if(o.wall!=null&&o.wall!==''){
   const explicit=wallById.get(o.wall);
   if(!explicit||!point(explicit.a)||!point(explicit.b)||!finite(explicit.thickness,.01,3)){skip('referenzierte freie Wand fehlt oder ist ungültig');continue;}
   const dir=unit(explicit.a,explicit.b);if(!dir){skip('freie Wand hat keine Länge');continue;}
   const explicitLen=distance(explicit.a,explicit.b);
   if(o.offset< -EPS||o.offset>explicitLen+EPS){skip('Mittelpunkt liegt außerhalb der freien Wand');continue;}
   const center=along(explicit.a,dir,o.offset);
   candidates=entry.geometry.walls.map(w=>wallCandidate(Core,w,center,dir)).filter(x=>
    x.parallel>1-1e-6&&Math.abs(x.normalDistance)<=explicit.thickness/2+.011&&x.centerAlong>=-EPS&&x.centerAlong<=x.w.len+EPS);
  }else{
   if(!Number.isInteger(o.edge)||!entry.byEdge.has(o.edge)){skip('Konturkante fehlt oder hat keine Länge');continue;}
   const a=entry.sourcePoints[o.edge],b=entry.sourcePoints[(o.edge+1)%entry.sourcePoints.length],dir=unit(a,b);
   if(o.offset>distance(a,b)+EPS){skip('Mittelpunkt liegt außerhalb der Konturkante');continue;}
   const center=along(a,dir,o.offset);candidates=[wallCandidate(Core,entry.byEdge.get(o.edge),center,dir)];
  }
  candidates.sort((a,b)=>Math.abs(a.normalDistance)-Math.abs(b.normalDistance));
  if(!candidates.length){skip('keine passende Raumwand');continue;}
  if(candidates.length>1&&Math.abs(Math.abs(candidates[1].normalDistance)-Math.abs(candidates[0].normalDistance))<.001){skip('Wandzuordnung mehrdeutig');continue;}
  const {w,centerAlong}=candidates[0];let start=centerAlong-o.width/2,end=centerAlong+o.width/2,width=o.width,clipped=false;
  if(start< -EPS||end>w.len+EPS){
   const left=Math.max(0,start),right=Math.min(w.len,end);
   // Oversized glass walls in exported geometry can slightly span adjacent wall thickness.
   // Preserve the original value visibly; only show the exact intersection, never silently shift.
   if(o.type==='window'&&o.style==='glass_wall'&&right-left>=.01&&o.width-(right-left)<=.2+EPS){
    start=left;end=right;width=right-left;clipped=true;
   }else{skip('Öffnung reicht über die Wandkante; ursprüngliche Maße bleiben in der Sicherung');continue;}
  }
  if(model.components.some(x=>x.room===entry.r.id&&x.wall===w.id&&x.type!=='radiator'&&overlapLength(start,end,x.offset,x.offset+x.width)>EPS&&overlapLength(o.sill,o.sill+o.height,x.sill,x.sill+x.height)>EPS)){
   skip('überlappt eine bereits übernommene Öffnung');continue;
  }
  model.components.push({id:'neon-opening-'+nr,room:entry.r.id,wall:w.id,type:o.type,width,height:o.height,sill:o.sill,offset:Math.max(0,start),u:0,qn:0,n:1,confirmed:false,...(clipped?{sourceWidth:o.width}:{})});openingCount++;
  if(clipped)issue('warning','Öffnung '+nr+': Glaswand nur innerhalb der Raumkante dargestellt ('+width.toFixed(3)+' m statt '+o.width.toFixed(3)+' m); ursprüngliches Maß erhalten, prüfen.',{room:entry.r.id,component:'neon-opening-'+nr});
 }
 // Standalone separators are not themselves a supported ThermoBuilder object. Room boundary geometry was preserved.
 // Count walls for which no part of an equivalent, approximately thickness-aligned boundary is represented.
 let standalone=0;
 for(const sw of sourceWalls){
  if(!point(sw.a)||!point(sw.b)||!finite(sw.thickness,.01,3)||!unit(sw.a,sw.b)){standalone++;continue;}
  const dir=unit(sw.a,sw.b),length=distance(sw.a,sw.b);
  const represented=[...byRoom.values()].some(e=>e.geometry.walls.some(w=>{
   const tangent=Core.tangent(w),n=Core.normal(w);
   if(Math.abs(dot(tangent,dir))<1-1e-6)return false;
   if(Math.abs(dot(sub(w.a,sw.a),n))>sw.thickness/2+.011)return false;
   return overlapLength(0,length,dot(sub(w.a,sw.a),dir),dot(sub(w.b,sw.a),dir))>EPS;
  }));
  if(!represented)standalone++;
 }
 if(standalone){issue('warning',standalone+' freie Wand/Wände ohne passende Raumkontur nicht übernommen.');skipped+=standalone;}
 let otherFurniture=0;
 for(const [i,o] of sourceFurniture.entries()){
  if(o.type!=='radiator'){otherFurniture++;continue;}
  const nr=i+1,center=[o.x,o.z],rooms=point(center)?[...byRoom.values()].filter(e=>contains(e.r.points,center)):[],skip=reason=>{issue('error','Heizkörper (Objekt '+nr+'): '+reason+'; nicht übernommen.',rooms.length===1?{room:rooms[0].r.id}:{});skipped++;};
  if(!point(center)||!finite(o.w,.01,100)||!finite(o.h,.01,20)||!finite(o.rotation,-360000,360000)||o.scale!=null&&(!finite(o.scale,0,100)||Math.abs(o.scale-1)>EPS)||o.tilt!=null&&(!finite(o.tilt,-360000,360000)||Math.abs(o.tilt)>EPS)){skip('ungültige oder nicht unterstützte Abmessungen, Skalierung oder Ausrichtung');continue;}
  try{Core.radiatorFootprint({visualDepth:o.d});}catch(error){skip(error.message+(typeof o.d==='number'&&Number.isFinite(o.d)?' Importmaß: '+o.d+' m.':''));continue;}
  const theta=o.rotation*Math.PI/180,dir=[Math.cos(theta),Math.sin(theta)];
  const candidates=rooms.flatMap(e=>e.geometry.walls.map(w=>({...wallCandidate(Core,w,center,dir),r:e.r})).filter(x=>
   x.parallel>1-1e-6&&x.normalDistance<=EPS&&x.normalDistance>=-.6-EPS&&x.centerAlong-o.w/2>=-EPS&&x.centerAlong+o.w/2<=x.w.len+EPS));
  candidates.sort((a,b)=>Math.abs(a.normalDistance)-Math.abs(b.normalDistance));
  if(!candidates.length){skip('keine passende nahe Wand im Raum');continue;}
  if(candidates.length>1&&Math.abs(Math.abs(candidates[1].normalDistance)-Math.abs(candidates[0].normalDistance))<.001){skip('Wandzuordnung mehrdeutig');continue;}
  const c=candidates[0],sill=o.mount_y==null?0:o.mount_y;
  if(!finite(sill,0,20)||sill+o.h>c.r.h+EPS){skip('Montagehöhe liegt außerhalb des Raums');continue;}
  model.components.push({id:'neon-radiator-'+nr,room:c.r.id,wall:c.w.id,type:'radiator',width:o.w,height:o.h,sill,offset:Math.max(0,c.centerAlong-o.w/2),visualWallOffset:Math.max(0,Math.min(.6,-c.normalDistance)),visualDepth:o.d,u:0,qn:0,n:1,confirmed:false});radiatorCount++;
  if(o.mount_y==null)issue('warning','Heizkörper (Objekt '+nr+'): Montagehöhe fehlt; Bodenposition dargestellt (0 m, unbestätigt).',{room:c.r.id,component:'neon-radiator-'+nr});
 }
 if(otherFurniture){skipped+=otherFurniture;issue('info',otherFurniture+' weitere Möbel/Geräte nicht übernommen (späterer Modellumfang).');}
 if(sourceOutdoor.length){const outside=importOutdoorAreas(f,Core,{rooms:model.rooms});if(outside.areas.length)model.outdoorAreas=outside.areas;skipped+=outside.counts.skipped;for(const x of outside.issues)issue(x.severity,x.message);}
 if(sourcePlacements.length){skipped+=sourcePlacements.length;issue('info',sourcePlacements.length+' weitere Objektplatzierung(en) nicht übernommen.');}
 issue('info','U-Werte, Nennleistungen und Sensordaten fehlen bzw. wurden bewusst nicht übernommen. Sämtliche Wärmedaten sind unbestätigt; Wärmeberechnung nicht verwenden.');
 issue('info','Farb-/Material-, Öffnungs-, Rollladen- und sonstige Live-Zuordnungen wurden nicht übernommen.');
 if(model.components.length>MAX_ITEMS)throw Error('NeoPlan3D: maximal '+MAX_ITEMS+' übernommene Bauteile.');
 const boundedWarnings=max=>warnings.length<=max?[...warnings]:[...warnings.slice(0,max-1),(warnings.length-max+1)+' weitere Hinweise aus Platzgründen nicht einzeln aufgeführt; Zähler enthalten alle Elemente.'];
 model.geometryImportNotes=boundedWarnings(200);
 const boundedIssues=max=>{
  if(issues.length<=max)return [...issues];
  const ordered=[...issues].sort((a,b)=>Number(!!b.room)-Number(!!a.room)||Number(b.severity==='error')-Number(a.severity==='error'));
  const ausgelassen=ordered.slice(max-1),fehler=ausgelassen.filter(i=>i.severity==='error').length,warnungen=ausgelassen.filter(i=>i.severity==='warning').length,infos=ausgelassen.length-fehler-warnungen;
  const offen=fehler+warnungen,schwere=fehler?'error':warnungen?'warning':'info';
  // Truncation must never convert missing geometry or pending reviews into completed information.
  const meldung=ausgelassen.length+' weitere Hinweise nicht einzeln aufgeführt: '+fehler+' Konflikte, '+warnungen+' Warnungen, '+infos+' Informationen.'+(offen?' '+offen+' offene Prüfpunkte bleiben bestehen. Vollständigen Importbericht und Originalplanung prüfen; bei korrigierter Quelldatei erneut importieren.':' Keine zusätzlichen offenen Prüfpunkte.');
  return [...ordered.slice(0,max-1),{id:'import-issue-summary',severity:schwere,message:meldung}];
 };
 model.geometryImportIssues=boundedIssues(200);
 validateModel(model,Core,{validEntity:()=>false});
 return {model,report:{floorName,counts:{rooms:model.rooms.length,openings:openingCount,radiators:radiatorCount,skipped,...(model.outdoorAreas?.length?{outdoors:model.outdoorAreas.length}:{})},warnings:boundedWarnings(1000),issues:boundedIssues(1000),...(issues.length>200?{vollstaendigePruefpunkte:[...issues]}:{})}};
}
