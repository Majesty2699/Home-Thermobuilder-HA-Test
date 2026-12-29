/* Independent, geometry-only outdoor areas. No thermal fields, HA lookups or storage. */
export const OUTDOOR_LIMIT=100;
export const outdoorTypes=Object.freeze({
 balcony:Object.freeze({label:'Balkon',fill:'#718997',stroke:'#324d60',neon:'#417b91',neonEdge:'#78cad9'}),
 terrace:Object.freeze({label:'Terrasse',fill:'#ac9274',stroke:'#6f5c48',neon:'#8a7652',neonEdge:'#e5b97c'}),
 garden:Object.freeze({label:'Garten',fill:'#65895d',stroke:'#365a42',neon:'#36735c',neonEdge:'#7ed5ac'}),
 outside:Object.freeze({label:'Außenbereich',fill:'#8c9395',stroke:'#4b5a5e',neon:'#587481',neonEdge:'#9dbbc6'})
});
const own=(o,k)=>Object.hasOwn(o,k);
const allowed=new Set(['id','name','type','points','elevation','thickness']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const point=p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v,-1000,1000));
const areaId=v=>typeof v==='string'&&/^outdoor-[a-zA-Z0-9_-]{1,80}$/.test(v);
const legalName=v=>typeof v==='string'&&v.trim()&&v.length<=120&&!/[\u0000-\u001f\u007f]/.test(v);
const samePoint=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const asPolygon=area=>({id:area.id,points:area.points});
function checkCore(Core){
 if(!Core||typeof Core.validPoints!=='function'||typeof Core.geometry!=='function'||typeof Core.roomsOverlap!=='function')throw Error('Außenbereich benötigt den ThermoBuilder-Geometriekern.');
}
function checkArea(area,Core,n){
 const bad=reason=>{throw Error('Außenbereich '+n+': '+reason+'.');};
 if(!object(area)||Object.keys(area).some(k=>!allowed.has(k)))bad('ungültige oder nicht unterstützte Felder');
 if(!areaId(area.id)||!legalName(area.name)||typeof area.type!=='string'||!own(outdoorTypes,area.type))bad('ungültige ID, Name oder Bereichstyp');
 if(!Array.isArray(area.points)||area.points.length>60||!area.points.every(point)||!Core.validPoints(area.points))bad('Kontur muss ein einfaches, nicht selbstschneidendes Polygon sein');
 const areaGeometry=Core.geometry(asPolygon(area));
 if(!Number.isFinite(areaGeometry.area)||areaGeometry.area<.01||!areaGeometry.triangles?.length)bad('ungültige Polygonfläche');
 if(own(area,'elevation')&&!finite(area.elevation,-100,100))bad('ungültige bekannte Höhenlage');
 if(own(area,'thickness')&&!finite(area.thickness,.01,3))bad('ungültige bekannte Bauteildicke');
 return area;
}
/** Outdoor geometry may touch a room/area boundary but must not overlap it in this single-floor model.
 * Outdoor IDs are distinct from room/thermal/component IDs; no unrecognized fields may be persisted.
 */
export function validateOutdoorAreas(model,Core){
 checkCore(Core);
 if(!object(model))throw Error('Ungültiges Modell für Außenbereiche.');
 if(model.outdoorAreas===undefined)return [];
 const areas=model.outdoorAreas;
 if(!Array.isArray(areas)||areas.length>OUTDOOR_LIMIT)throw Error('Außenbereichsliste ungültig (maximal '+OUTDOOR_LIMIT+').');
 const rooms=model.rooms??[],components=model.components??[],zones=model.thermalZones??[];
 const ids=new Set([...rooms,...components,...zones].map(x=>x.id)),done=[];
 for(const [i,area] of areas.entries()){
   checkArea(area,Core,i+1);
   if(ids.has(area.id))throw Error('Außenbereich '+(i+1)+': doppelte oder bereits verwendete ID.');
   const p=asPolygon(area);
   if(rooms.some(r=>Core.roomsOverlap(r,p)))throw Error('Außenbereich '+(i+1)+': Innenraum wird überlappt.');
   if(done.some(r=>Core.roomsOverlap(r,p)))throw Error('Außenbereich '+(i+1)+': anderer Außenbereich wird überlappt.');
   ids.add(area.id);done.push(p);
 }
 return areas;
}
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
   if(!object(item)||typeof item.type!=='string'||!own(outdoorTypes,item.type)){skip('unbekannter oder nicht unterstützter Typ');continue;}
   const points=cleanPoints(item.points);
   if(!points){skip('fehlende, mehrdeutige oder ungültige Kontur');continue;}
   const area={id,name:outdoorTypes[item.type].label+' '+nr,type:item.type,points};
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
const palette=(type,theme)=>{const a=outdoorTypes[type];return theme==='neon'?{fill:a.neon,stroke:a.neonEdge}:{fill:a.fill,stroke:a.stroke};};
const attrsFor=(a,part)=>'data-outdoor="'+a.id+'" data-outdoor-type="'+a.type+'" data-outdoor-part="'+part+'" data-outdoor-elevation="'+(a.elevation===undefined?'unknown':'known')+'" data-outdoor-thickness="'+(a.thickness===undefined?'unknown':'known')+'"';
/** Display-only railing runs on exposed balcony edges. A detached contour has
 * no known building access, so do not guess where a railing belongs.
 * Wall distances are measured from light inside dimensions to the physical
 * facade. Remove only covered intervals, not a whole partially attached edge.
 * Shared paths to neighbouring outdoor contours are kept clear too.
 */
export function balconyRailingRuns(area,model,Core){
 if(area.type!=='balcony')return [];
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]];
 const walls=(model.rooms??[]).flatMap(r=>Core.geometry(r).walls.map(w=>({
   a:w.a,b:w.b,normal:w.normal,t:r.walls?.[w.id]?.thickness??.30
 })));
 const adjacent=(model.outdoorAreas??[]).filter(a=>a.id!==area.id).flatMap(a=>a.points.map((p,i)=>({a:p,b:a.points[(i+1)%a.points.length]})));
 const edges=area.points.map((a,i)=>{
   const b=area.points[(i+1)%area.points.length],d=sub(b,a),len=Math.hypot(...d),v=d.map(x=>x/len),n=[-v[1],v[0]];
   const interval=(w,maxGap)=>{
     const p=sub(w.a,a),q=sub(w.b,a),pdist=dot(p,n),qdist=dot(q,n);
     if(Math.abs(pdist-qdist)>.012||Math.max(Math.abs(pdist),Math.abs(qdist))>maxGap)return null;
     if(w.normal && dot(sub(a,w.a),w.normal)<-.012)return null;
     const t0=dot(p,v),t1=dot(q,v),lo=Math.max(0,Math.min(t0,t1)),hi=Math.min(len,Math.max(t0,t1));
     if(hi-lo<.012)return null;
     return [Math.max(0,lo-.02),Math.min(len,hi+.02)];
   };
   const attached=walls.map(w=>interval(w,w.t+.02)).filter(Boolean);
   const clear=[...attached,...adjacent.map(w=>interval(w,.012)).filter(Boolean)].sort((a,b)=>a[0]-b[0]);
   const point=t=>[a[0]+v[0]*t,a[1]+v[1]*t];
   let cursor=0;const runs=[];
   for(const [lo,hi] of clear){if(lo-cursor>.025)runs.push([point(cursor),point(lo)]);cursor=Math.max(cursor,hi);}
   if(len-cursor>.025)runs.push([point(cursor),point(len)]);
   return {attached:attached.length>0,runs};
 });
 return edges.some(e=>e.attached)?edges.flatMap(e=>e.runs):[];
}
/** Return Core-compatible onSurface entry records; never data-room and never kind floor
 * (the standard floor renderer otherwise creates an assumed 0.1 m slab).
 * A concave top is one exact polygon; the 3D renderer triangulates the true boundary.
 * Only explicit elevation plus thickness create side/bottom surfaces.
 */
export function outdoorSurfaces(model,Core,{theme='evening',railingHeight=0}={}){
 const areas=validateOutdoorAreas(model,Core),surfaces=[];
 for(const a of areas){
   const {fill,stroke}=palette(a.type,theme),known=a.elevation!==undefined,z=a.elevation??0;
   const top=a.points.map(([x,y])=>[x,y,z]);
   const add=(points,part,color=fill,opacity=1)=>surfaces.push({points:points.map(p=>p.slice()),fill:color,stroke,opacity,attrs:attrsFor(a,part),kind:'outdoor',motion:null});
   add(top,'top',fill,known?1:.74);
   if(known&&a.thickness!==undefined){
     const bottom=top.map(([x,y,z])=>[x,y,z-a.thickness]);
     add(bottom.slice().reverse(),'bottom',stroke);
     for(let i=0;i<top.length;i++){const j=(i+1)%top.length;add([top[i],top[j],bottom[j],bottom[i]],'edge',stroke);}
   }
   // Schematic guard, not a structural or thermal component. Default rendering
   // remains unchanged unless the 3D view explicitly requests railings.
   if(finite(railingHeight,.6,1.8)){
     const railColor=theme==='neon'?'#65dbe8':'#627f93';
     for(const [p,q] of balconyRailingRuns(a,model,Core)){
       const at=(xy,h)=>[...xy,z+h],length=Math.hypot(q[0]-p[0],q[1]-p[1]),d=q.map((x,i)=>(x-p[i])/length);
       add([at(p,.08),at(q,.08),at(q,railingHeight-.04),at(p,railingHeight-.04)],'railing-panel',railColor,.22);
       add([at(p,railingHeight-.04),at(q,railingHeight-.04),at(q,railingHeight),at(p,railingHeight)],'railing-top',railColor,.95);
       const steps=Math.min(24,Math.max(1,Math.ceil(length/1.1)));
       for(let i=0;i<=steps;i++){
         const t=length*i/steps,lo=Math.max(0,t-.02),hi=Math.min(length,t+.02),l=p.map((x,j)=>x+d[j]*lo),r=p.map((x,j)=>x+d[j]*hi);
         add([at(l,0),at(r,0),at(r,railingHeight),at(l,railingHeight)],'railing-post',railColor,.9);
       }
     }
   }
 }
 return surfaces;
}
/** Bounds for expanding the existing view/fit; null means there is no outdoor geometry. */
export function outdoorBounds(model,Core){
 const points=validateOutdoorAreas(model,Core).flatMap(a=>a.points);
 if(!points.length)return null;
 return [Math.min(...points.map(p=>p[0])),Math.min(...points.map(p=>p[1])),Math.max(...points.map(p=>p[0])),Math.max(...points.map(p=>p[1]))];
}
/** Standalone 2D SVG helper (metres/world coordinates), no thermal room attributes.
 * Caller places polygons below walls/rooms; no user-controlled labels interpolated in markup.
 */
export function outdoorPlanSVG(model,Core,{theme='evening'}={}){
 return validateOutdoorAreas(model,Core).map(a=>{
   const {fill,stroke}=palette(a.type,theme),points=a.points.map(p=>p.join(',')).join(' ');
   return '<polygon '+attrsFor(a,'plan')+' points="'+points+'" fill="'+fill+'" fill-opacity=".72" stroke="'+stroke+'" stroke-width=".025"'+(a.elevation===undefined?' stroke-dasharray=".1 .06"':'')+'/>';
 }).join('');
}
