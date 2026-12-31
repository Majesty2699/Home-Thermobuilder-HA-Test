/* Explicit neutral import transformation; no rendering, storage or HA access. */
import {OUTDOOR_LIMIT,aussenbereichBezeichnungen,checkCore,checkArea} from '../model/gebaeude/aussenbereiche.mjs?v=1.1.68';
const own=(o,k)=>Object.hasOwn(o,k);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v,-1000,1000));
const samePoint=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const asPolygon=area=>({id:area.id,points:area.points});
/** Read only whitelisted meter coordinates and type. Source names/IDs/device metadata/height
 * fields are intentionally not copied. NeoPlan3D height/depth/offset semantics cannot establish
 * a verified elevation or slab thickness; these remain missing, not guessed.
 * Supply already validated ThermoBuilder rooms when available for early overlap reporting.
 */
export function importOutdoorAreas(rawFloor,Core,{rooms}={}){
 checkCore(Core);
 if(!object(rawFloor))throw Error('NeoPlan3D: ungültige Etage für Außenbereiche.');
 const source=rawFloor.outdoor??[];
 if(!Array.isArray(source)||source.length>OUTDOOR_LIMIT)throw Error('NeoPlan3D: Außenbereichsliste ungültig (maximal '+OUTDOOR_LIMIT+').');
 // The importer can also operate without preconverted rooms, using only valid source contours.
 const cleanPoints=points=>{
   if(!Array.isArray(points)||points.length<3||points.length>120||!points.every(point))return null;
   const cleaned=points.filter((p,i)=>!samePoint(p,points[(i+1)%points.length])).map(p=>p.slice());
   return cleaned.length<=60&&Core.validPoints(cleaned)?cleaned:null;
 };
 const roomPolygons=rooms??(Array.isArray(rawFloor.rooms)?rawFloor.rooms.slice(0,100).flatMap(r=>{
   const p=cleanPoints(r?.points);return p?[{points:p}]:[];
 }):[]);
 if(!Array.isArray(roomPolygons)||roomPolygons.length>100)throw Error('NeoPlan3D: ungültige Innenraumliste für Außenbereichsprüfung.');
 const areas=[],issues=[],counts={total:source.length,imported:0,skipped:0};
 const report=(severity,message,outdoor)=>issues.push({severity,message,...(outdoor?{outdoor}:{})});
 for(const [i,item] of source.entries()){
   const nr=i+1,id='outdoor-'+nr,skip=reason=>{report('warning','Außenbereich '+nr+': '+reason+'; nicht übernommen.');counts.skipped++;};
   if(!object(item)||typeof item.type!=='string'||!own(aussenbereichBezeichnungen,item.type)){skip('unbekannter oder nicht unterstützter Typ');continue;}
   const points=cleanPoints(item.points);
   if(!points){skip('fehlende, mehrdeutige oder ungültige Kontur');continue;}
   const area={id,name:aussenbereichBezeichnungen[item.type]+' '+nr,type:item.type,points};
   try{
     checkArea(area,Core,nr);
     if(roomPolygons.some(r=>Core.roomsOverlap(r,asPolygon(area)))){skip('überschneidet einen Innenraum');continue;}
     if(areas.some(r=>Core.roomsOverlap(asPolygon(r),asPolygon(area)))){skip('überschneidet einen bereits übernommenen Außenbereich');continue;}
   }catch{skip('ungültige Geometrie');continue;}
   if(points.length!==item.points.length)report('info','Außenbereich '+nr+': identische, direkt aufeinanderfolgende Eckpunkte entfernt; Kontur unverändert.',id);
   if((item.slope!==undefined&&item.slope!==null&&item.slope!==0)||(item.offset!==undefined&&item.offset!==null&&item.offset!==0)||(item.height!==undefined&&item.height!==null)||(item.depth!==undefined&&item.depth!==null)||item.above===true||own(item,'elevation')||own(item,'thickness'))report('warning','Außenbereich '+nr+': Quellangaben zu Höhe, Versatz oder Neigung sind nicht als verifizierte Höhenlage/Plattendicke übertragbar.',id);
   report('info','Außenbereich '+nr+': nur Grundrisskontur, Höhenlage und Plattendicke offen. In 3D als Projektion an der Etagenebene, nicht als bauliches Aufmaß.',id);
   areas.push(area);counts.imported++;
 }
 // No source object references, source names or HA fields leave the importer.
 return {areas,issues,counts};
}
