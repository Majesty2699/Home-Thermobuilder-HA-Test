/* Outdoor display only. Domain validation and import have their own entry points. */
import {validateOutdoorAreas,aussenbereichBezeichnungen} from './model/gebaeude/aussenbereiche.mjs?v=1.1.65';
export {OUTDOOR_LIMIT,validateOutdoorAreas} from './model/gebaeude/aussenbereiche.mjs?v=1.1.65';
export {importOutdoorAreas} from './services/aussenbereich-import.mjs?v=1.1.65'; // compatibility
export const outdoorTypes=Object.freeze({
 balcony:Object.freeze({label:aussenbereichBezeichnungen.balcony,fill:'#718997',stroke:'#324d60',neon:'#417b91',neonEdge:'#78cad9'}),
 terrace:Object.freeze({label:aussenbereichBezeichnungen.terrace,fill:'#ac9274',stroke:'#6f5c48',neon:'#8a7652',neonEdge:'#e5b97c'}),
 garden:Object.freeze({label:aussenbereichBezeichnungen.garden,fill:'#65895d',stroke:'#365a42',neon:'#36735c',neonEdge:'#7ed5ac'}),
 outside:Object.freeze({label:aussenbereichBezeichnungen.outside,fill:'#8c9395',stroke:'#4b5a5e',neon:'#587481',neonEdge:'#9dbbc6'})
});
const finite=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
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
