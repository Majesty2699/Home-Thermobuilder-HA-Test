/* Shared deterministic geometry, thermal model, and orthographic rendering. */
const Core=(()=>{
 const round=(n,p=3)=>Math.round(n*10**p)/10**p, clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'–', esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])), uid=()=>Math.random().toString(36).slice(2,10);
 const types={window:{label:'Fenster',color:'#69bced',u:1.3,width:1.2,height:1.4,sill:.8},balcony:{label:'Balkontür',color:'#3999c9',u:1.3,width:.85,height:2.2,sill:0},door:{label:'Tür',color:'#b88d62',u:2,width:.9,height:2.05,sill:0},shutter:{label:'Rollladenkasten',color:'#a9a0bb',u:3.6,width:1.4,height:.3,sill:2.2},radiator:{label:'Heizkörper',color:'#d6e0e6',width:1,height:.6,sill:.15,qn:1000,n:1.3},ventilation:{label:'Dezentrale Lüftung',color:'#278da0',width:.25,height:.25,sill:1.8,u:0}};
 const sides={n:'oben',e:'rechts',s:'unten',w:'links'}, colors=['#c2dbe5','#e3c9b0','#d3c4e6','#bfd9c5','#f2d5a5','#c6d9e3'];
 const zoneTypes={heated:{label:'Beheizter Raum',color:null},shaft:{label:'Versorgungsschacht',color:'#a8bbc6',ink:'#385a6d',symbol:'S'},chimney:{label:'Kamin / Schornstein',color:'#b8a89b',ink:'#67544a',symbol:'K'}};
 const zoneKind=r=>r?.kind??'heated',isSpecial=r=>zoneKind(r)!=='heated',zoneLabel=r=>zoneTypes[zoneKind(r)]?.label??zoneTypes.heated.label;
 const freshRoom=(name,x,y,w=3.5,d=3.5)=>({id:uid(),name,rects:[[x,y,w,d]],h:2.5,temp:20,actual:20,air:.5,ceilU:1.25,ceilT:15,floorU:2.5,floorT:20,walls:{},confirmed:false,sensor:'',thermostat:''});
 function freshZone(kind,name,x,y){const size=kind==='chimney'?.5:.8,r=freshRoom(name,x,y,size,size);return Object.assign(r,{kind,temp:10,actual:10,zoneTempConfirmed:false});}
 function specialOverlap(model,r,rects=r.rects){const candidate=r.points?r:{...r,rects};return model.rooms.some(b=>b.id!==r.id&&(isSpecial(candidate)||isSpecial(b))&&roomsOverlap(candidate,b));}
 // North points clockwise from the top of the drawn floor plan. Missing is genuinely unknown.
 function pruefeNordausrichtung(modell){const winkel=modell?.northAzimuthDegrees;if(winkel===undefined)return null;if(typeof winkel!=='number'||!Number.isFinite(winkel)||winkel<0||winkel>=360)throw Error('Nordausrichtung muss zwischen 0 und weniger als 360 Grad liegen.');return winkel;}
 // Geografische Startperspektive: rein lokale Ansichtseinstellung, keine Modelldaten.
 const startPerspektiveStandard=Object.freeze({modus:'standard',winkel:0,neigung:36.1});
 const startPerspektiveSpeicher='thermobuilder-start-perspektive-v1';
 function validiereStartPerspektive(p){if(!p||!['standard','kompass','plan'].includes(p.modus)||!Number.isFinite(p.winkel)||p.winkel<0||p.winkel>=360||!Number.isFinite(p.neigung)||p.neigung<3||p.neigung>89)return null;return {modus:p.modus,winkel:p.winkel,neigung:p.neigung};}
 // Native HA views never use a browser's standalone camera, including an absent profile.
 function startPerspektiveAusQuelle(ha,profil,speicher){if(ha)return (profil&&Number.isSafeInteger(profil.revision)&&profil.revision>=0?validiereStartPerspektive(profil.camera):null)??startPerspektiveStandard;try{return validiereStartPerspektive(JSON.parse(speicher?.getItem(startPerspektiveSpeicher)??'null'))??startPerspektiveStandard;}catch{return startPerspektiveStandard;}}
 function startPerspektiveKamera(p,nord){p=validiereStartPerspektive(p)??startPerspektiveStandard;const nordBekannt=Number.isFinite(nord)&&nord>=0&&nord<360;if(p.modus==='standard'||p.modus==='kompass'&&!nordBekannt)return {yaw:-.65,pitch:.63,nordFehlt:p.modus==='kompass'&&!nordBekannt};const winkel=(p.winkel+(p.modus==='kompass'?nord:0))*Math.PI/180;return {yaw:Math.PI-winkel,pitch:p.neigung*Math.PI/180,nordFehlt:false};}
 function startPerspektiveAusKamera(kamera,nord){if(!Number.isFinite(kamera?.yaw)||!Number.isFinite(kamera?.pitch))return null;const bekannt=Number.isFinite(nord)&&nord>=0&&nord<360,winkel=((180-kamera.yaw*180/Math.PI-(bekannt?nord:0))%360+360)%360;return {modus:bekannt?'kompass':'plan',winkel:Math.round(winkel*10)/10%360,neigung:clamp(Math.round(kamera.pitch*180/Math.PI*10)/10,3,89)};}
 // Format 4 carries new thermal inputs that older versions cannot safely interpret.
 function requiredProjectVersion(m){
  const has=(o,keys)=>o&&keys.some(k=>Object.hasOwn(o,k));
  const rooms=m.rooms??[],components=m.components??[];
  if(Object.hasOwn(m,'windowThermalMode')||(m.wallGroups??[]).some(g=>Object.hasOwn(g,'material'))||rooms.some(r=>Object.values(r.walls??{}).some(p=>['confirmed','manufacturer'].includes(p.uProvenance)))||components.some(c=>Array.isArray(c.panes)&&c.panes.some(p=>p?.kind==='panel'&&(!Object.hasOwn(p,'up')||!Object.hasOwn(p,'panelPsi')))))return 13;
  if(rooms.some(r=>r.review&&Object.hasOwn(r.review,'objects')))return 12;
  // Format 11 adds an explicit dynamic outside boundary for horizontal surfaces.
  if(rooms.some(r=>r.ceilRef==='outside'||r.floorRef==='outside'))return 11;
  if(rooms.some(r=>Object.hasOwn(r,'review')))return 10;
  if(usesIndependentLeaves(m))return 9;
  if(components.some(c=>Object.hasOwn(c,'doorMount')))return 8;
  if(components.some(c=>Array.isArray(c.panes)&&c.panes.some(p=>p?.kind==='panel'||Object.hasOwn(p??{},'up')||Object.hasOwn(p??{},'panelPsi'))))return 7;
  if(Object.hasOwn(m,'wallGroups')||rooms.some(r=>Object.values(r.walls??{}).some(p=>Object.hasOwn(p,'wallGroup'))))return 6;
  // Format 5 changes thermal semantics of facade-mounted shutter boxes; old readers must reject it.
  if(m.outdoorAreas?.length||components.some(c=>has(c,['shutterVariant','shutterDepth','windowWings'])))return 5;
  if(Object.hasOwn(m,'underlay')||Object.hasOwn(m,'thermalZones')||rooms.some(r=>r.targetSensor||r.humiditySensor||has(r,['ceilRef','floorRef','ceilPatches','floorPatches','ceilConstruction','floorConstruction','ventilation'])||Object.values(r.walls??{}).some(w=>has(w,['patches','uConstruction'])))||components.some(c=>c.type==='ventilation'||has(c,['panes','shutterThermal','uConstruction','radiatorReference','badheizkoerperReferenz','fanCurve','hydraulic','contactSensor','hinge','openDirection','ventStatus','ventDirectionSensor','ventDirection','ventTempSensor'])))return 4;
  if(rooms.some(r=>r.points||Object.values(r.walls??{}).some(w=>w.thickness!==undefined)))return 3;
  if(rooms.some(isSpecial))return 2;
  return 1;
 }
 function upgradeProjectVersion(m){m.version=Math.max(m.version??1,requiredProjectVersion(m));return m.version;}
 function initial(){const r=freshRoom('Beispielraum',0,0,4,3);r.id='demo';r.confirmed=false;return {version:1,name:'ThermoPlan – Beispiel',outside:-10,currentOutside:5,flow:55,return:45,outsideSensor:'',rooms:[r],components:[{id:'demo-window',room:r.id,wall:'n0',type:'window',offset:1.4,width:1.2,height:1.4,sill:.8,u:1.3,confirmed:false},{id:'demo-radiator',room:r.id,wall:'n0',type:'radiator',offset:1.5,width:1,height:.6,sill:.1,qn:1000,n:1.3,u:0,confirmed:false}],notes:'Neutrales Beispiel. Eigene JSON-Projektdatei lokal laden.'};}
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],mag=a=>Math.hypot(...a),normal=w=>w.normal??({n:[0,-1],s:[0,1],w:[-1,0],e:[1,0]}[w.side]),tangent=w=>w.tangent??(w.side==='n'||w.side==='s'?[1,0]:[0,1]),axisNormal=w=>w.diagonal?normal(w):w.side==='n'||w.side==='s'?[0,1]:[1,0];
 const signedArea=p=>p.reduce((a,x,i)=>a+cross(x,p[(i+1)%p.length]),0)/2;
 const segIntersects=(a,b,c,d)=>{const u=sub(b,a),v=sub(d,c),w=sub(c,a),i=cross(u,v);if(Math.abs(i)<1e-8){if(Math.abs(cross(u,w))>1e-8)return false;const l=dot(u,u),lo=dot(w,u)/l,hi=dot(sub(d,a),u)/l;return Math.max(Math.min(lo,hi),0)<=Math.min(Math.max(lo,hi),1)+1e-9;}const t=cross(w,v)/i,r=cross(w,u)/i;return t>=-1e-9&&t<=1+1e-9&&r>=-1e-9&&r<=1+1e-9;};
 function validPoints(p){if(!Array.isArray(p)||p.length<3||p.length>60||p.some(a=>!Array.isArray(a)||a.length!==2||a.some(x=>!Number.isFinite(x)||Math.abs(x)>1000)))return false;if(Math.abs(signedArea(p))<.01)return false;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],c=p[(i+2)%p.length];if(mag(sub(b,a))<.0099)return false;if(Math.abs(cross(sub(b,a),sub(c,b)))<1e-8&&dot(sub(b,a),sub(c,b))<0)return false;for(let j=i+2;j<p.length;j++){if(i===0&&j===p.length-1)continue;if(segIntersects(a,b,p[j],p[(j+1)%p.length]))return false;}}return true;}
 function triangulate(p){const sign=Math.sign(signedArea(p)),a=p.map((_,i)=>i),out=[];const turn=(x,y,z)=>cross(sub(y,x),sub(z,y))*sign;while(a.length>3){let changed=false;for(let j=0;j<a.length;j++){const i=a[(j+a.length-1)%a.length],k=a[j],l=a[(j+1)%a.length],A=p[i],B=p[k],C=p[l],t=turn(A,B,C);if(Math.abs(t)<1e-9){a.splice(j,1);changed=true;break;}if(t<=0)continue;if(a.some(q=>![i,k,l].includes(q)&&turn(A,B,p[q])>=-1e-9&&turn(B,C,p[q])>=-1e-9&&turn(C,A,p[q])>=-1e-9))continue;out.push([A,B,C]);a.splice(j,1);changed=true;break;}if(!changed)return [];}if(a.length===3&&Math.abs(signedArea(a.map(i=>p[i])))>1e-9)out.push(a.map(i=>p[i]));return out;}
 function polygonGeometry(r){const p=r.points;if(!validPoints(p))return {area:0,cells:[],triangles:[],walls:[],bbox:[0,0,0,0],polygon:true,anchor:[0,0]};const sign=Math.sign(signedArea(p)),walls=p.map((A,i)=>{const B=p[(i+1)%p.length],v=sub(B,A),len=mag(v),out=[v[1]/len*sign,-v[0]/len*sign],side=Math.abs(out[0])>Math.abs(out[1])?(out[0]>0?'e':'w'):(out[1]>0?'s':'n'),a=A[0]<B[0]||A[0]===B[0]&&A[1]<B[1]?A:B,b=a===A?B:A,tan=sub(b,a).map(x=>x/len),diagonal=Math.abs(tan[0])>1e-8&&Math.abs(tan[1])>1e-8,lo=dot(a,tan);return {id:'p'+i,room:r.id,side,a:[...a],b:[...b],normal:out,tangent:tan,diagonal,vertex:i,lo,hi:lo+len,len,f:diagonal?dot(a,out):side==='n'||side==='s'?a[1]:a[0]};});const triangles=triangulate(p),big=[...triangles].sort((a,b)=>Math.abs(signedArea(b))-Math.abs(signedArea(a)))[0]??p,anchor=[big.reduce((n,x)=>n+x[0],0)/big.length,big.reduce((n,x)=>n+x[1],0)/big.length];return {area:round(Math.abs(signedArea(p)),6),cells:[],triangles,walls,bbox:[Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))],polygon:true,anchor};}
 // Visual label anchor: area-weighted centroid of the actual room union, not the
 // arbitrary centroid of the largest triangulation fragment. If the centroid
 // lies in a concave cutout or a hole, choose a central interior point with
 // good clearance from real room boundaries. No geometry or heat calculation changes.
 function roomLabelAnchor(r,g=geometry(r)){
  const pieces=g.polygon?(g.triangles??[]).map(t=>[Math.abs(signedArea(t)),t[0].map((_,i)=>(t[0][i]+t[1][i]+t[2][i])/3)]):(g.cells??[]).map(([x,y,w,h])=>[w*h,[x+w/2,y+h/2]]);
  let total=0,x=0,y=0;
  for(const [a,p] of pieces){if(a<=0)continue;total+=a;x+=a*p[0];y+=a*p[1];}
  if(!(total>0))return g.anchor??[0,0];
  const center=[x/total,y/total],walls=g.walls??[];
  const clearance=p=>{
   let inside=false,near=Infinity;
   for(const {a,b} of walls){
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
    const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,t=l?clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l,0,1):0;
    near=Math.min(near,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy));
   }
   return inside&&near>1e-8?near:-1;
  };
  if(clearance(center)>=.38)return center;
  // Enumerate guaranteed interior faces first, then a small bounded grid and
  // local refinement. A small distance penalty breaks ties toward the area center.
  let best=pieces[0][1],score=-Infinity;
  const consider=p=>{const d=clearance(p);if(d<=0)return;const value=d-.12*Math.hypot(p[0]-center[0],p[1]-center[1]);if(value>score){best=p;score=value;}};
  consider(center);for(const [,p] of pieces)consider(p);
  const [x0,y0,x1,y1]=g.bbox,dx=(x1-x0)/16,dy=(y1-y0)/16;
  for(let i=0;i<16;i++)for(let j=0;j<16;j++)consider([x0+(i+.5)*dx,y0+(j+.5)*dy]);
  for(let i=1;i<=5;i++){const c=best;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)consider([c[0]+j*dx/2**i,c[1]+k*dy/2**i]);}
  return clearance(center)>0&&clearance(center)>=clearance(best)*.85?center:best;
 }
 // Label placement only: estimate a conservative text rectangle and fit it inside
 // the actual room boundary, including recesses or holes.
 function roomLabelLayout(raum,geometrie=geometry(raum),textZeilen=[]){
  const mitte=roomLabelAnchor(raum,geometrie),[x,y]=mitte,waende=geometrie.walls??[];
  if(!waende.length)return {mitte,skalierung:1,drehung:0};
  const halbeBreite=Math.max(.15,...textZeilen.map(([text,groesse])=>Array.from(String(text)).length*groesse*.70))/2+.035,halbeHoehe=.40;
  const istInnen=punkt=>{let innen=false;for(const {a,b} of waende)if((a[1]>punkt[1])!==(b[1]>punkt[1])&&punkt[0]<(b[0]-a[0])*(punkt[1]-a[1])/(b[1]-a[1])+a[0])innen=!innen;return innen;};
  const passt=(faktor,drehung)=>{const hx=(drehung?halbeHoehe:halbeBreite)*faktor,hy=(drehung?halbeBreite:halbeHoehe)*faktor,ecken=[[x-hx,y-hy],[x+hx,y-hy],[x+hx,y+hy],[x-hx,y+hy]];if(!ecken.every(istInnen))return false;return !waende.some(wand=>ecken.some((ecke,index)=>segIntersects(ecke,ecken[(index+1)%4],wand.a,wand.b))||(wand.a[0]>x-hx&&wand.a[0]<x+hx&&wand.a[1]>y-hy&&wand.a[1]<y+hy));};
  const besteSkalierung=drehung=>{if(passt(1,drehung))return 1;let min=0,max=1;for(let i=0;i<12;i++){const test=(min+max)/2;if(passt(test,drehung))min=test;else max=test;}return min;};
  const horizontal=besteSkalierung(0),vertikal=besteSkalierung(90),drehung=vertikal>horizontal+.2?90:0;return {mitte,skalierung:drehung?vertikal:horizontal,drehung};
 }
 function polygonsIntersection(a,b){let p=a.map(x=>[...x]);const sign=Math.sign(signedArea(b));for(let i=0;i<b.length;i++){const v=b[i],w=b[(i+1)%b.length],edge=sub(w,v),side=x=>cross(edge,sub(x,v))*sign,q=[];for(let j=0;j<p.length;j++){const A=p[j],B=p[(j+1)%p.length],u=side(A),v2=side(B);if(u>=-1e-9)q.push(A);if((u>1e-9&&v2<-1e-9)||(u<-1e-9&&v2>1e-9)){const t=u/(u-v2);q.push([A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]);}}p=q;if(p.length<3)return 0;}return Math.abs(signedArea(p));}
 const faces=g=>g.polygon?g.triangles:g.cells.map(([x,y,w,h])=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
 function roomsOverlap(a,b,geometrieLesen=geometry){const A=geometrieLesen(a),B=geometrieLesen(b);if(Math.min(A.bbox[2],B.bbox[2])-Math.max(A.bbox[0],B.bbox[0])<=.001||Math.min(A.bbox[3],B.bbox[3])-Math.max(A.bbox[1],B.bbox[1])<=.001)return false;return faces(A).some(x=>faces(B).some(y=>polygonsIntersection(x,y)>1e-6));}
 const unique=a=>[...new Set(a.map(x=>round(x)))].sort((a,b)=>a-b);
 function geometry(room){if(room.points)return polygonGeometry(room);const rr=room.rects.filter(q=>q.every(Number.isFinite)&&q[2]>0&&q[3]>0); if(!rr.length)return {area:0,cells:[],walls:[],bbox:[0,0,0,0]}; const xs=unique(rr.flatMap(q=>[q[0],q[0]+q[2]])),ys=unique(rr.flatMap(q=>[q[1],q[1]+q[3]]));
 const inside=(x,y)=>rr.some(q=>x>q[0]-1e-8&&x<q[0]+q[2]+1e-8&&y>q[1]-1e-8&&y<q[1]+q[3]+1e-8), groups={},cells=[];let area=0;
 const add=(side,f,a,b)=>{const k=side+'|'+f;(groups[k]??=[]).push([a,b]);};
 // One occupancy lookup per grid cell; neighbor tests read this local matrix.
 const belegung=Array.from({length:xs.length-1},(_,i)=>Array.from({length:ys.length-1},(_,j)=>inside((xs[i]+xs[i+1])/2,(ys[j]+ys[j+1])/2)));
 for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){let x=xs[i],y=ys[j],x2=xs[i+1],y2=ys[j+1];if(!belegung[i][j])continue;cells.push([x,y,x2-x,y2-y]);area+=(x2-x)*(y2-y);if(!belegung[i][j-1])add('n',y,x,x2);if(!belegung[i][j+1])add('s',y2,x,x2);if(!belegung[i-1]?.[j])add('w',x,y,y2);if(!belegung[i+1]?.[j])add('e',x2,y,y2);}
 const ws=[];for(const [k,parts] of Object.entries(groups)){let [s,f]=k.split('|');f=+f;parts.sort((a,b)=>a[0]-b[0]);const a=[];for(let p of parts){if(a.length&&Math.abs(a.at(-1)[1]-p[0])<1e-6)a.at(-1)[1]=p[1];else a.push([...p]);}for(const [lo,hi] of a)ws.push({side:s,f,lo,hi,len:round(hi-lo),a:s==='n'||s==='s'?[lo,f]:[f,lo],b:s==='n'||s==='s'?[hi,f]:[f,hi]});}
 ws.sort((a,b)=>a.side.localeCompare(b.side)||a.f-b.f||a.lo-b.lo);const cnt={};ws.forEach(w=>{w.id=w.side+(cnt[w.side]??0);cnt[w.side]=(cnt[w.side]??0)+1;w.room=room.id;w.normal=normal(w);w.tangent=tangent(w);});return {area:round(area,6),cells,walls:ws,bbox:[xs[0],ys[0],xs.at(-1),ys.at(-1)]};}
 const onGrid=(v,step)=>!step||Math.abs(v-gridRound(v,step))<.00005;
 const gridRound=(v,step=0)=>round(Math.round(v/(Number.isFinite(step)&&step>=.01?step:.01))*(Number.isFinite(step)&&step>=.01?step:.01),2);
 const position=(w,t)=>[w.a[0]+(w.b[0]-w.a[0])*t/w.len,w.a[1]+(w.b[1]-w.a[1])*t/w.len];
 function thickness(r,w){const t=r.walls?.[w.id]?.thickness;return Number.isFinite(t)?t:null;}

// Translate a complete clear-dimension room without altering wall IDs or component offsets.
 function translateRoom(r,dx,dy){return r.points?{...r,points:r.points.map(p=>[round(p[0]+dx,3),round(p[1]+dy,3)])}:{...r,rects:r.rects.map(a=>[round(a[0]+dx,3),round(a[1]+dy,3),a[2],a[3]])};}
 const aussenbereichTypen=Object.freeze({balcony:'Balkon',terrace:'Terrasse',garden:'Garten',outside:'Außenbereich'});
 const aussenbereichFarben=Object.freeze({balcony:'#718997',terrace:'#ac9274',garden:'#65895d',outside:'#8c9395'});
 function pruefeAussenbereich(flaeche,nr){
   const ungueltig=grund=>{throw Error('Außenbereich '+nr+': '+grund+'.');};
   const erlaubt=['id','name','type','points','elevation','thickness'];
   if(!flaeche||typeof flaeche!=='object'||Array.isArray(flaeche)||Object.keys(flaeche).some(feld=>!erlaubt.includes(feld)))ungueltig('ungültige oder nicht unterstützte Felder');
   if(typeof flaeche.id!=='string'||!/^outdoor-[a-zA-Z0-9_-]{1,80}$/.test(flaeche.id)||typeof flaeche.name!=='string'||!flaeche.name.trim()||flaeche.name.length>120||/[\u0000-\u001f\u007f]/.test(flaeche.name)||!Object.hasOwn(aussenbereichTypen,flaeche.type))ungueltig('ungültige ID, Name oder Bereichstyp');
   if(!validPoints(flaeche.points))ungueltig('Kontur muss ein einfaches, nicht selbstschneidendes Polygon sein');
   const geom=geometry({points:flaeche.points});
   if(!Number.isFinite(geom.area)||geom.area<.01||!geom.triangles?.length)ungueltig('ungültige Polygonfläche');
   if(Object.hasOwn(flaeche,'elevation')&&(!Number.isFinite(flaeche.elevation)||flaeche.elevation< -100||flaeche.elevation>100))ungueltig('ungültige bekannte Höhenlage');
   if(Object.hasOwn(flaeche,'thickness')&&(!Number.isFinite(flaeche.thickness)||flaeche.thickness<.01||flaeche.thickness>3))ungueltig('ungültige bekannte Bauteildicke');
   return flaeche;
 }
 function validiereAussenbereiche(modell){
   if(!modell||typeof modell!=='object'||Array.isArray(modell))throw Error('Ungültiges Modell für Außenbereiche.');
   if(modell.outdoorAreas===undefined)return [];
   const flaechen=modell.outdoorAreas;
   if(!Array.isArray(flaechen)||flaechen.length>100)throw Error('Außenbereichsliste ungültig (maximal 100).');
   const raeume=modell.rooms??[],ids=new Set([...raeume,...(modell.components??[]),...(modell.thermalZones??[])].map(eintrag=>eintrag.id)),geprueft=[];
   for(const [index,flaeche] of flaechen.entries()){
     pruefeAussenbereich(flaeche,index+1);
     if(ids.has(flaeche.id))throw Error('Außenbereich '+(index+1)+': doppelte oder bereits verwendete ID.');
     const polygon={id:flaeche.id,points:flaeche.points};
     if(raeume.some(raum=>roomsOverlap(raum,polygon)))throw Error('Außenbereich '+(index+1)+': Innenraum wird überlappt.');
     if(geprueft.some(raum=>roomsOverlap(raum,polygon)))throw Error('Außenbereich '+(index+1)+': anderer Außenbereich wird überlappt.');
     ids.add(flaeche.id);geprueft.push(polygon);
   }
   return flaechen;
 }
 function erstelleAussenbereich(modell,typ,punkte,id='outdoor-'+uid()){
   if(!Object.hasOwn(aussenbereichTypen,typ))throw Error('Unbekannter Außenbereichstyp.');
   const flaeche={id,name:aussenbereichTypen[typ]+' '+((modell.outdoorAreas??[]).length+1),type:typ,points:punkte.map(punkt=>punkt.slice())};
   validiereAussenbereiche({...modell,outdoorAreas:[...(modell.outdoorAreas??[]),flaeche]});return flaeche;
 }
 function aussenbereichBearbeiten(modell,id,neueDaten){
   if(modell.geometryLocked)throw Error('Grundriss gesperrt.');
   const vorher=modell.outdoorAreas??[],index=vorher.findIndex(flaeche=>flaeche.id===id);
   if(index<0)throw Error('Außenbereich nicht gefunden.');
   const naechste=vorher.slice();
   if(neueDaten===null)naechste.splice(index,1);else naechste[index]={...neueDaten,id};
   validiereAussenbereiche({...modell,outdoorAreas:naechste});modell.outdoorAreas=naechste;
 }
 function roomPlacementValid(model,r,geometrieLesen=berechnungsKontext(model).geometrie){return !model.rooms.some(b=>b.id!==r.id&&roomsOverlap(r,b,geometrieLesen))&&!(model.outdoorAreas??[]).some(flaeche=>roomsOverlap(r,flaeche,geometrieLesen));}
 function roomConnections(model,r,maxDistance=1.5,onlyWall=null,defaultGap=0,geometrieLesen=berechnungsKontext(model).geometrie){if(isSpecial(r))return [];const out=[],g=geometrieLesen(r);
 for(const other of model.rooms){if(other.id===r.id||isSpecial(other))continue;for(const w of g.walls){if(onlyWall&&w.id!==onlyWall)continue;for(const a of geometrieLesen(other).walls){
 const n=normal(w),tan=tangent(w);if(dot(n,normal(a))>-.99999||dot(tan,tangent(a))<.99999)continue;
 const oldGap=dot(sub(a.a,w.a),n),own=thickness(r,w),remote=thickness(other,a);if(own!==null&&remote!==null&&Math.abs(own-remote)>.0005)continue;const gap=own??remote??defaultGap,shift=oldGap-gap;
 if(Math.abs(shift)>maxDistance||oldGap<-.35)continue;
 // For nearly aligned endpoints the magnet also makes the common edge flush.
 const ends=[0,a.lo-w.lo,a.hi-w.hi].filter(x=>Math.abs(x)<=.065);for(const along of [...new Set(ends)]){
 const overlap=Math.min(w.hi+along,a.hi)-Math.max(w.lo+along,a.lo);if(overlap<.05)continue;
 const dx=n[0]*shift+tan[0]*along,dy=n[1]*shift+tan[1]*along,next=translateRoom(r,dx,dy);if(gap>0)next.walls={...next.walls,[w.id]:{u:r.walls[w.id]?.u??other.walls[a.id]?.u??1,boundary:'outside',neighborT:20,...next.walls[w.id],thickness:gap}};if(!roomPlacementValid(model,next,geometrieLesen))continue;
 const moved=geometrieLesen(next).walls.find(v=>v.id===w.id);if(!moved||!wallContacts(model,next,moved,geometrieLesen).some(c=>c.r.id===other.id&&c.w.id===a.id))continue;
 if(gap>0&&!connectionFits(model,next,w.id,other.id,a.id,gap,geometrieLesen))continue;
 out.push({room:next,from:w.id,to:other.id,wall:a.id,id:other.id+'|'+a.id,normal:n,along,dist:Math.hypot(dx,dy),oldGap,gap,overlap,guide:'Mit '+other.name+' verbunden · '+(gap?fmt(gap,3)+' m Wandstärke':'symbolische gemeinsame Wand')});
 }}}
 }return out.sort((a,b)=>a.dist-b.dist||b.overlap-a.overlap||a.id.localeCompare(b.id));}

 // Whole-room alignment is geometric only: never replace an opposing physical wall gap.
 // Use the unrounded pointer position to choose a magnet, then apply an exact
 // translation to the already grid-rounded/physically docked room.
 function roomFlucht(model,original,base,connection,pointerOffset=[0,0],geometrieLesen=berechnungsKontext(model).geometrie){
 const originalWalls=geometrieLesen(original).walls,baseWalls=geometrieLesen(base).walls,axes=[[],[]];
 for(const other of model.rooms){if(other.id===base.id||isSpecial(other))continue;for(const w of baseWalls){if(w.diagonal)continue;const horizontal=w.side==='n'||w.side==='s',axis=horizontal?1:0;
 if(connection&&Math.abs(connection.normal[axis])>.00001)continue;const raw=originalWalls.find(x=>x.id===w.id);if(!raw)continue;
 for(const a of geometrieLesen(other).walls){if(a.diagonal||horizontal!==(a.side==='n'||a.side==='s'))continue;
 const separation=Math.max(0,Math.max(a.lo,w.lo)-Math.min(a.hi,w.hi)),opposing=dot(normal(w),normal(a))<-.99999;
 if(opposing&&separation<=.065){
  // When already docked on one axis, also consider a real perpendicular
  // second partition. Never infer a different wall thickness or resize a room.
  const own=thickness(base,w),remote=thickness(other,a),gap=own??remote;
  if(!connection||gap===null||own!==null&&remote!==null&&Math.abs(own-remote)>.0005)continue;
  const target=a.f-normal(w)[axis]*gap,dist=Math.abs(target-(raw.f+pointerOffset[axis]));
  if(dist<=.065+1e-8)axes[axis].push({axis,delta:round(target-w.f,3),dist,separation,opposing,physical:true,gap,from:w.id,room:other.id,wall:a.id,name:other.name});
  continue;
 }
 const dist=Math.abs(a.f-(raw.f+pointerOffset[axis]));if(dist>.065+1e-8)continue;
 axes[axis].push({axis,delta:round(a.f-w.f,3),dist,separation,opposing,physical:false,from:w.id,room:other.id,wall:a.id,name:other.name});
 }}}
 const sorted=axes.map(list=>{const seen=new Set();return list.sort((a,b)=>Number(b.physical)-Number(a.physical)||a.dist-b.dist||a.separation-b.separation||Math.abs(a.delta)-Math.abs(b.delta)||a.room.localeCompare(b.room)||a.wall.localeCompare(b.wall)).filter(c=>{if(seen.has(c.delta))return false;seen.add(c.delta);return true;}).slice(0,8);});
 const candidates=[];for(const x of [null,...sorted[0]])for(const y of [null,...sorted[1]]){if(!x&&!y)continue;const guides=[x,y].filter(Boolean);candidates.push({x,y,guides,count:guides.length,distance:guides.reduce((v,c)=>v+c.dist,0),separation:guides.reduce((v,c)=>v+c.separation,0)});}
 candidates.sort((a,b)=>b.guides.filter(t=>t.physical).length-a.guides.filter(t=>t.physical).length||b.count-a.count||a.distance-b.distance||a.separation-b.separation);
 for(const c of candidates){const next=translateRoom(base,c.x?.delta??0,c.y?.delta??0);if(!roomPlacementValid(model,next,geometrieLesen))continue;
 const g=geometrieLesen(next);
 if(c.guides.some(t=>{const w=g.walls.find(x=>x.id===t.from),other=model.rooms.find(x=>x.id===t.room),a=geometrieLesen(other).walls.find(x=>x.id===t.wall);if(!w||!a)return true;if(t.physical)return !wallContacts(model,next,w,geometrieLesen).some(q=>q.r.id===t.room&&q.w.id===t.wall&&Math.abs(q.gap-t.gap)<=.005&&!q.thicknessConflict)||!connectionFits(model,next,w.id,t.room,t.wall,t.gap,geometrieLesen);return Math.abs(a.f-w.f)>.0005||t.opposing&&Math.max(a.lo,w.lo)-Math.min(a.hi,w.hi)<=.065;}))continue;
 if(connection){const w=g.walls.find(x=>x.id===connection.from);if(!w||!wallContacts(model,next,w,geometrieLesen).some(q=>q.r.id===connection.to&&q.w.id===connection.wall&&Math.abs(q.gap-connection.gap)<.005))continue;if(connection.gap>0&&!connectionFits(model,next,connection.from,connection.to,connection.wall,connection.gap,geometrieLesen))continue;}
 // Geometric alignment must not introduce a zero-gap or conflicting contact
 // where explicit wall thickness requires a physical partition.
 if(g.walls.some(w=>wallContacts(model,next,w,geometrieLesen).some(q=>{const own=thickness(next,w),remote=thickness(q.r,q.w),bad=q.thicknessConflict||[own,remote].some(t=>t!==null&&Math.abs(t-q.gap)>.005);return bad&&!wallContacts(model,base,baseWalls.find(a=>a.id===w.id)||w,geometrieLesen).some(p=>p.r.id===q.r.id&&p.w.id===q.w.id&&Math.abs(p.gap-q.gap)<.005);})))continue;
 return {room:next,moved:Math.abs(c.x?.delta??0)>.0005||Math.abs(c.y?.delta??0)>.0005,targets:c.guides.map(({from,room,wall,physical,gap})=>({from,room,wall,...(physical?{physical:true,gap}:{})})),names:[...new Set(c.guides.filter(t=>!t.physical).map(t=>t.name))],connectedNames:[...new Set(c.guides.filter(t=>t.physical).map(t=>t.name))]};
 }return null;}
 function snapRoom(model,r,enabled=true,step=0,defaultGap=0,pointerOffset=[0,0]){
 // A magnet evaluation is read-only. Reuse geometry by object identity only
 // within this evaluation: translated candidate objects have distinct geometry.
 const geometrieLesen=berechnungsKontext(model).geometrie;
 if(!enabled||isSpecial(r))return {room:r,guide:'',blocked:!roomPlacementValid(model,r,geometrieLesen)};
 const list=roomConnections(model,r,.35,null,defaultGap,geometrieLesen),valid=list.filter(c=>{const bb=geometrieLesen(c.room).bbox;return defaultGap>0?(Math.abs(c.normal[0])>.99999?onGrid(bb[1],step):Math.abs(c.normal[1])>.99999?onGrid(bb[0],step):true):onGrid(bb[0],step)&&onGrid(bb[1],step);});
 const physical=valid[0],base=physical?.room??r,flucht=roomFlucht(model,r,base,physical,pointerOffset,geometrieLesen);
 const lineGuide=flucht?[flucht.names.length?'Wandflucht mit '+flucht.names.join(', '):'',flucht.connectedNames?.length?'Zusätzlich verbunden mit '+flucht.connectedNames.join(', '):''].filter(Boolean).join(' · '):'';
 if(physical)return {...physical,room:flucht?.room??base,guide:physical.guide+(flucht?' · '+lineGuide:''),roomGuideTargets:flucht?.targets??[],blocked:false};
 if(flucht&&(flucht.moved||!list.length))return {room:flucht.room,guide:lineGuide,roomGuideTargets:flucht.targets,blocked:false};
 return {room:r,blocked:!roomPlacementValid(model,r,geometrieLesen),guide:list.length?'Raster verhindert exakte Verbindung – Rasterlos oder Gegenwand verbinden.':''};}
 function attachRoomAtWall(model,r,other,w,p,step=0,defaultGap=0){if(!r.rects||r.rects.length!==1||isSpecial(other))return null;const n=normal(w),t=tangent(w),gap=thickness(other,w)??defaultGap,L=r.rects[0][2],D=r.rects[0][3],center=clamp(wallOffset(w,p.x,p.y),0,w.len),start=gridRound(w.lo+center-L/2,step)-w.lo,corner=position(w,start).map((v,i)=>v+n[i]*gap),points=[corner,corner.map((v,i)=>v+t[i]*L),corner.map((v,i)=>v+t[i]*L+n[i]*D),corner.map((v,i)=>v+n[i]*D)].map(a=>a.map(v=>round(v,3)));
 let next;if(w.diagonal){next={...r,points};delete next.rects;}else{const xs=points.map(a=>a[0]),ys=points.map(a=>a[1]);next={...r,rects:[[Math.min(...xs),Math.min(...ys),round(Math.max(...xs)-Math.min(...xs),3),round(Math.max(...ys)-Math.min(...ys),3)]]};}
 if(!roomPlacementValid(model,next)||geometry(next).area<=0)return null;const wall=geometry(next).walls.find(x=>Math.abs(dot(normal(x),n)+1)<.00001&&Math.abs(dot(sub(x.a,w.a),n)-gap)<.005&&Math.min(x.hi,w.hi)-Math.max(x.lo,w.lo)>.001);if(!wall)return null;if(gap>0){next.walls={...next.walls,[wall.id]:{u:other.walls[w.id]?.u??1,boundary:'outside',neighborT:20,...next.walls[wall.id],thickness:gap}};if(!connectionFits(model,next,wall.id,other.id,w.id,gap))return null;}if(!wallContacts(model,next,wall).some(c=>c.r.id===other.id&&c.w.id===w.id))return null;return next;}

 function connectionFits(model,next,from,to,wid,gap,geometrieLesen=berechnungsKontext(model).geometrie){const other=model.rooms.find(r=>r.id===to),w=geometrieLesen(next).walls.find(a=>a.id===from),a=other&&geometrieLesen(other).walls.find(x=>x.id===wid);if(!w||!a||!Number.isFinite(gap)||gap<.01||gap>3)return false;const opposite={...other,walls:{...other.walls,[wid]:{...other.walls[wid],thickness:gap}}},test={...model,rooms:[...model.rooms.filter(r=>r.id!==next.id&&r.id!==to),next,opposite]};if([next,other].some((r,i)=>{const key=i?wid:from,t=r.walls[key]?.constraints?.thickness;return Number.isFinite(t)&&Math.abs(t-gap)>.00055;}))return false;
 const contacts=wallContacts(test,next,w,geometrieLesen),remote=wallContacts(test,opposite,a,geometrieLesen);if(!contacts.some(c=>c.r.id===to&&c.w.id===wid&&Math.abs(c.gap-gap)<.005)||[...contacts,...remote].some(c=>Math.abs(c.gap-gap)>.005||c.thicknessConflict))return false;
 // A previously linked stationary face may not silently lose a third room.
 if(wallContacts(model,other,a,geometrieLesen).some(c=>c.r.id!==next.id&&!remote.some(q=>q.r.id===c.r.id&&q.w.id===c.w.id)))return false;return true;}
 function applyRoomConnection(model,r,from,to,wid,gap){if(!gap)return;if(!connectionFits(model,r,from,to,wid,gap))throw Error('Wandstärke oder vorhandene Nachbarverbindung widersprüchlich.');const other=model.rooms.find(a=>a.id===to),w=geometry(r).walls.find(a=>a.id===from),a=geometry(other).walls.find(x=>x.id===wid);for(const [rr,ww] of [[r,w],[other,a]])rr.walls={...rr.walls,[ww.id]:{u:r.walls[from]?.u??other.walls[wid]?.u??1,boundary:'outside',neighborT:20,...rr.walls[ww.id],thickness:gap}};model.version=Math.max(model.version??1,3);assertConstraints(model);}
 function nearWall(model,r,w,kontext=null){const exact=(kontext?kontext.kontakte(r,w):wallContacts(model,r,w)).find(c=>c.hi-c.lo>=w.len-.02);if(exact)return exact.r;if(thickness(r,w)!==null)return null;for(const other of model.rooms){if(other.id===r.id)continue;for(const a of (kontext?kontext.geometrie(other):geometry(other)).walls){if(thickness(other,a)!==null||dot(normal(a),normal(w))>-.99999)continue;const d=dot(sub(a.a,w.a),normal(w));if(d>=-.001&&d<=.22&&Math.min(a.hi,w.hi)-Math.max(a.lo,w.lo)>=w.len-.02)return other;}}return null;}
 function wallContacts(model,r,w,geometrieLesen=geometry){const out=[];for(const other of model.rooms){if(other.id===r.id)continue;for(const a of geometrieLesen(other).walls){if(dot(normal(a),normal(w))>-.99999)continue;const d=dot(sub(a.a,w.a),normal(w)),own=thickness(r,w),remote=thickness(other,a),physical=[own,remote].some(t=>t!==null&&Math.abs(d-t)<=.005);if(Math.abs(d)>.0005&&!physical)continue;const lo=Math.max(w.lo,a.lo),hi=Math.min(w.hi,a.hi);if(hi-lo>.001)out.push({r:other,w:a,lo,hi,gap:Math.max(0,d),thicknessConflict:own!==null&&remote!==null&&Math.abs(own-remote)>.0005});}}return out.sort((a,b)=>a.lo-b.lo||a.hi-b.hi||a.r.id.localeCompare(b.r.id));}
 function alignedWalls(model,r,w){
 if(w.diagonal)return [];const out=[];for(const other of model.rooms){if(other.id===r.id)continue;for(const a of geometry(other).walls){
 if(a.diagonal||dot(normal(a),normal(w))<.99999||Math.abs(a.f-w.f)>.0005)continue;
 if(Math.abs(w.hi-a.lo)<.0005||Math.abs(a.hi-w.lo)<.0005)out.push({r:other,w:a});
 }}return out;}
 /* Local, deliberately short-lived read-only calculation context. No editor command
  * or project mutation uses this cache, and each new calc creates a new context. */
 function berechnungsKontext(model,geometrieBerechnen=geometry){
  const geometrien=new Map(),kontakteJeRaum=new Map();
  const geometrie=raum=>{if(!geometrien.has(raum))geometrien.set(raum,geometrieBerechnen(raum));return geometrien.get(raum);};
  const kontakte=(raum,wand)=>{let jeWand=kontakteJeRaum.get(raum);if(!jeWand)kontakteJeRaum.set(raum,jeWand=new Map());if(!jeWand.has(wand.id))jeWand.set(wand.id,wallContacts(model,raum,wand,geometrie));return jeWand.get(wand.id);};
  // One model-scoped object index, built only if requested. Geometry/rendering,
  // validation and thermal calculation all read the same original object.
  let bauteileJeRaum=null;
  const bauteile=(raum,wand=null)=>{
   if(!bauteileJeRaum){bauteileJeRaum=new Map();for(const c of model.components){let eintrag=bauteileJeRaum.get(c.room);if(!eintrag)bauteileJeRaum.set(c.room,eintrag={alle:[],waende:new Map()});eintrag.alle.push(c);let liste=eintrag.waende.get(c.wall);if(!liste)eintrag.waende.set(c.wall,liste=[]);liste.push(c);}}
   const eintrag=bauteileJeRaum.get(raum.id);return (wand?eintrag?.waende.get(wand.id):eintrag?.alle)??[];
  };
  // Shared transient wall projection: the model is immutable for this context.
  // Never reuse across an edit, even when room and wall IDs remain unchanged.
  const abschnitteJeRaum=new Map(),eigenschaftenJeRaum=new Map(),oeffnungenJeRaum=new Map();
  const jeWand=(index,raum,wand,lesen)=>{let daten=index.get(raum);if(!daten)index.set(raum,daten=new Map());if(!daten.has(wand.id))daten.set(wand.id,lesen());return daten.get(wand.id);};
  const abschnitte=(r,w)=>jeWand(abschnitteJeRaum,r,w,()=>wandAbschnitteBerechnen(model,r,w,kontext));
  const eigenschaften=(r,w)=>jeWand(eigenschaftenJeRaum,r,w,()=>wandEigenschaftenBerechnen(model,r,w,kontext));
  const oeffnungen=(r,w,s,nurGeometrie)=>{
   const jeAbschnitt=jeWand(oeffnungenJeRaum,r,w,()=>new Map());
   if(!jeAbschnitt.has(s))jeAbschnitt.set(s,new Map());
   const werte=jeAbschnitt.get(s);
   if(!werte.has(nurGeometrie))werte.set(nurGeometrie,wandOeffnungenBerechnen(model,r,w,s,nurGeometrie,kontext));
   return werte.get(nurGeometrie);
  };
  // Positive/negative pair results are symmetric. Keep both lookup directions
  // in this operation's context, never across geometry edits.
  const ueberlappungenJeRaum=new Map();
  const raeumeUeberlappen=(raum,gegenraum)=>{
   let werte=ueberlappungenJeRaum.get(raum);
   if(!werte)ueberlappungenJeRaum.set(raum,werte=new Map());
   if(werte.has(gegenraum))return werte.get(gegenraum);
   const ueberlappt=roomsOverlap(raum,gegenraum,geometrie);
   werte.set(gegenraum,ueberlappt);
   let gegenwerte=ueberlappungenJeRaum.get(gegenraum);
   if(!gegenwerte)ueberlappungenJeRaum.set(gegenraum,gegenwerte=new Map());
   gegenwerte.set(raum,ueberlappt);
   return ueberlappt;
  };
  // The detailed projection is independent of the selected U-value method;
  // cache it by original component identity. Keep a failed validation as a
  // failure, so legacy callers still throw while explicit detail is unknown.
  const fensterdetails=new Map(),fensterstatus=new Map();
  const fensterDetail=bauteil=>{
   if(!fensterdetails.has(bauteil)){try{fensterdetails.set(bauteil,{wert:windowBreakdown(bauteil)});}catch(fehler){fensterdetails.set(bauteil,{fehler});}}
   const eintrag=fensterdetails.get(bauteil);
   if(Object.hasOwn(eintrag,'fehler'))throw eintrag.fehler;
   return eintrag.wert;
  };
  const fensterStatus=(bauteil,modus)=>{
   let jeModus=fensterstatus.get(bauteil);if(!jeModus)fensterstatus.set(bauteil,jeModus=new Map());
   if(!jeModus.has(modus))jeModus.set(modus,fensterThermoStatus(bauteil,modus,fensterDetail));
   return jeModus.get(modus);
  };
  // Lazily indexed original references, shared by calculation and release checks.
  // Keep the index local to this immutable operation, not to the stored model.
  let raumIndex,referenzIndex;
  const raumNachId=id=>(raumIndex??=new Map(model.rooms.map(raum=>[raum.id,raum]))).get(id);
  const referenzNachId=id=>(referenzIndex??=new Map((model.thermalZones??[]).map(zone=>[zone.id,zone]))).get(id);
  const kontext={geometrie,kontakte,bauteile,abschnitte,eigenschaften,oeffnungen,raeumeUeberlappen,fensterDetail,fensterStatus,raumNachId,referenzNachId};
  return kontext;
 }
 const bauteileLesen=(model,raum,wand,kontext)=>kontext?.bauteile?kontext.bauteile(raum,wand):model.components.filter(c=>c.room===raum.id&&(!wand||c.wall===wand.id));
 function wallSections(model,r,w,kontext=null){return kontext?.abschnitte?kontext.abschnitte(r,w):wandAbschnitteBerechnen(model,r,w,kontext);}
 function wandAbschnitteBerechnen(model,r,w,kontext=null){
 const contacts=kontext?kontext.kontakte(r,w):wallContacts(model,r,w),bounds=[...new Set([w.lo,w.hi,...contacts.flatMap(x=>[x.lo,x.hi])])].sort((a,b)=>a-b),out=[];
 for(let i=0;i<bounds.length-1;i++){const lo=bounds[i],hi=bounds[i+1],mid=(lo+hi)/2,matching=contacts.filter(c=>mid>c.lo&&mid<c.hi),c=matching[0];
 if(!c){out.push({lo,hi,z0:0,z1:r.h});continue;}
 const h=Math.min(r.h,c.r.h),own=r.walls[w.id]?.u,other=c.r.walls[c.w.id]?.u,geometryConflict=matching.length>1||c.thicknessConflict,conflict=geometryConflict||(Number.isFinite(own)&&Number.isFinite(other)&&Math.abs(own-other)>.0005);
 out.push({lo,hi,z0:0,z1:h,contact:c,u:conflict?null:own??other??(wanddickenAktiv(model)?0:standardWallGroup(model,'inside')?.u??1),conflict,geometryConflict,owner:r.id.localeCompare(c.r.id)<0});
 if(r.h>h+.001)out.push({lo,hi,z0:h,z1:r.h});
 }return out;}
 /** Prüft die tatsächlich gerenderte lichte Wandkante, nicht nur den vorherigen Einrastvorschlag. */
 function wandFluchtBestaetigt(model,raumId,wandId,ziel){
  if(!ziel)return false;
  const raum=model.rooms.find(eintrag=>eintrag.id===raumId),zielraum=model.rooms.find(eintrag=>eintrag.id===ziel.room);
  const wand=raum&&geometry(raum).walls.find(eintrag=>eintrag.id===wandId),zielwand=zielraum&&geometry(zielraum).walls.find(eintrag=>eintrag.id===ziel.wall);
  return !!(wand&&zielwand&&!wand.diagonal&&!zielwand.diagonal&&Math.abs(dot(normal(wand),normal(zielwand)))>.99999&&Math.abs(wand.f-zielwand.f)<=.0005);
 }
 function sameRoomAlignment(r,w){return geometry(r).walls.filter(a=>a.id!==w.id&&!a.diagonal&&!w.diagonal&&dot(normal(a),normal(w))>.99999&&Math.abs(a.f-w.f)>.0005&&(Math.abs(a.lo-w.hi)<=.065||Math.abs(a.hi-w.lo)<=.065));}
 // Separate geometric wall-flush alignment from physical/thermal wall contacts.
 function snapWall(model,rid,wid,delta,enabled=true,step=0,pointerDelta=delta){
 const r=model.rooms.find(x=>x.id===rid),w=r&&geometry(r).walls.find(a=>a.id===wid);
 const raw=step&&w?round(gridRound(w.f+delta,step)-w.f,3):round(delta,3);if(!enabled||!w||w.diagonal)return {delta:raw,guide:''};
 const horizontal=['n','s'].includes(w.side),target=w.f+raw,pointer=w.f+pointerDelta,candidates=[];
 for(const other of model.rooms){for(const a of other.id===rid?sameRoomAlignment(r,w):geometry(other).walls){
 if(a.diagonal||horizontal!==['n','s'].includes(a.side))continue;
 const separation=Math.max(0,Math.max(a.lo,w.lo)-Math.min(a.hi,w.hi)),opposing=dot(normal(a),normal(w))<-.99999;
 // Same-facing walls can share a line across an intervening partition or open area.
 // Opposite faces with overlapping projections instead retain the physical wall-gap rule.
 const lineOnly=other.id!==rid&&(!opposing||separation>.065);
 if(!lineOnly&&separation>.065)continue;
 const t=!lineOnly&&opposing?(thickness(r,w)??thickness(other,a)):null,aligned=t===null?a.f:a.f-dot(normal(w),axisNormal(w))*t;
 const dist=Math.abs(aligned-(lineOnly?pointer:target));if(dist>.065||(!lineOnly&&!onGrid(aligned,step)))continue;
 candidates.push({delta:round(aligned-w.f,3),dist,separation,priority:lineOnly?1:0,guide:other.id===rid?'Wand ausgerichtet: Segmente verbinden':lineOnly?'Wand ausgerichtet: Flucht mit '+other.name:'Wand ausgerichtet: '+other.name,...(lineOnly?{guideTarget:{room:other.id,wall:a.id}}:{})});
 }}
 candidates.sort((a,b)=>a.dist-b.dist||a.priority-b.priority||a.separation-b.separation||Math.abs(a.delta)-Math.abs(b.delta));for(const c of candidates){const vorschlag=constrainedWallMove(model,rid,wid,c.delta,true);if(!vorschlag.ok)continue;try{const kandidat=wallMovePreview(model,vorschlag);assertGeometryLock(kandidat,model);assertRoomReviewLocks(kandidat,model);}catch{continue;}return c;}
 return {delta:raw,guide:''};}
 function wallProps(model,r,w,kontext=null){return kontext?.eigenschaften?kontext.eigenschaften(r,w):wandEigenschaftenBerechnen(model,r,w,kontext);}
 function wandEigenschaftenBerechnen(model,r,w,kontext=null){let adj=nearWall(model,r,w,kontext),d={u:wanddickenAktiv(model)?0:standardWallGroup(model,adj?'inside':r.walls?.[w.id]?.boundary&&r.walls[w.id].boundary!=='outside'?'neighbor':'outside')?.u??(adj?1:.76),boundary:adj?adj.id:'outside',neighborT:20,thickness:adj?.15:.30};const opposing=(kontext?kontext.kontakte(r,w):wallContacts(model,r,w)).find(c=>thickness(c.r,c.w)!==null);return {...d,...(opposing?{thickness:thickness(opposing.r,opposing.w)}:{}),...r.walls[w.id]};}
 function setWallProperty(model,r,w,key,value){if(key==='thickness'&&(!Number.isFinite(value)||value<.01||value>3))throw Error('Wandstärke 1–300 cm');const linked=wallContacts(model,r,w);if(key==='thickness'&&[{r,w},...linked].some(a=>Number.isFinite(a.r.walls[a.w.id]?.constraints?.thickness)&&Math.abs(a.r.walls[a.w.id].constraints.thickness-value)>.00055))throw Error('Maßkonflikt: Wandstärke ist gesperrt. Sperre zuerst lösen.');if(key==='thickness'&&linked.some(c=>c.gap>.001&&Math.abs(c.gap-value)>.0005)){if(linked.length!==1)throw Error('Wandstärke bei mehreren Gegenräumen nur mit manueller Lagekorrektur veränderbar.');const c=linked[0],other=c.r;if(geometry(other).walls.some(x=>wallContacts(model,other,x).some(q=>x.id!==c.w.id||q.r.id!==r.id||q.w.id!==w.id)))throw Error('Gegenraum hat weitere verbundene Wände; Lage manuell festlegen.');const d=normal(w).map(x=>x*(value-c.gap)),next={...other,...(other.points?{points:other.points.map(p=>p.map((x,i)=>round(x+d[i])))}:{rects:other.rects.map(a=>[round(a[0]+d[0]),round(a[1]+d[1]),a[2],a[3]])})};if(model.rooms.some(x=>x.id!==other.id&&roomsOverlap(x,next)))throw Error('Neue Wandstärke würde andere Räume überlappen.');Object.assign(other,next,{confirmed:false});}const queue=[{r,w},...(key==='thickness'||key==='u'?linked.map(c=>({r:c.r,w:c.w})):[])],seen=new Set();while(queue.length){const a=queue.shift(),id=a.r.id+'|'+a.w.id;if(seen.has(id))continue;seen.add(id);if(key==='thickness'||key==='u')queue.push(...wallContacts(model,a.r,a.w).map(c=>({r:c.r,w:c.w})));const prior=a.r.walls[a.w.id]??{},props=wallProps(model,a.r,a.w);a.r.walls[a.w.id]={u:props.u,boundary:props.boundary,neighborT:props.neighborT,...prior,[key]:value};if(key==='u'){delete a.r.walls[a.w.id].wallGroup;delete a.r.walls[a.w.id].uProvenance;delete a.r.walls[a.w.id].uThicknessLinked;delete a.r.walls[a.w.id].uMaterialGroup;}if(key==='thickness'&&a.r.walls[a.w.id].uThicknessLinked===true){const p=a.r.walls[a.w.id],k=p.uConstruction,lage=k.layers[0];lage.cm=value*100;const u=round(1/(k.ri+k.re+value/lage.lambda),6);if(!Number.isFinite(u)||u<=0||u>20)throw Error('Abgeleiteter U-Wert ungültig.');p.u=k.u=u;}if(key==='thickness')queue.push(...wallContacts(model,a.r,a.w).map(c=>({r:c.r,w:c.w})));}if(key==='thickness')model.version=Math.max(model.version??1,3);if(key==='boundary'&&!linked.length)wandMaterialGrenzeAnpassen(model,r,w);}

// Wall groups are named thermal presets, not new thermal surfaces.
// The group's value is materialized in every member wall's existing u field.
const wallGroupId=id=>typeof id==='string'&&/^wg-[A-Za-z0-9_-]{1,60}$/.test(id);
function wallGroup(model,id){return (model.wallGroups??[]).find(g=>g.id===id);}
// The same nominal thermal resistance contract is used in the editor and model validation.
function wandUebergangswiderstaende(art){if(!['inside','outside','neighbor'].includes(art))throw Error('Ungültige Wandart.');return art==='outside'?[.13,.04]:[.13,.13];}
function wanddickenMaterialU(art,mm,material){
 if(!Number.isInteger(mm)||mm<10||mm>3000||!material||typeof material!=='object'||Array.isArray(material)||Object.keys(material).sort().join(',')!=='lambda,name,provenance'||typeof material.name!=='string'||!material.name.trim()||material.name.trim()!==material.name||material.name.length>80||!Number.isFinite(material.lambda)||material.lambda<.001||material.lambda>500||!['derived','estimated'].includes(material.provenance))throw Error('Materialname, Nennwanddicke, λ und Herkunft prüfen.');
 const [ri,re]=wandUebergangswiderstaende(art),u=round(1/(ri+mm/1000/material.lambda+re),6);if(!Number.isFinite(u)||u<=0||u>20)throw Error('Berechneter U-Wert außerhalb 0–20 W/(m²K).');return u;
}
function wandgruppenMaterialSignatur(model,raum,geometrie,kontext){
 const material=new Map((model.wallGroups??[]).filter(g=>g.material).map(g=>[g.id,g.material]));if(!material.size)return [];
 const ids=new Set(Object.values(raum.walls??{}).map(p=>p.wallGroup));
 for(const w of geometrie.walls)for(const s of wallSections(model,raum,w,kontext))if(s.contact)ids.add(s.contact.r.walls?.[s.contact.w.id]?.wallGroup);
 return [...ids].filter(id=>material.has(id)).sort().map(id=>[id,material.get(id)]);
}
// Project-wide presets use the existing materialized wall-group contract, not imaginary material values.
const wanddickenOffenId='wg-standard-dicke-offen';
const wanddickenGruppenId=id=>typeof id==='string'&&id.startsWith('wg-standard-dicke-');
function wanddickenAktiv(modell){return (modell.wallGroups??[]).some(g=>g.id===wanddickenOffenId&&g.u===0);}
const standardWallGroupIds={inside:'wg-standard-innen',outside:'wg-standard-aussen',neighbor:'wg-standard-nachbar'};
const standardWallGroupNames={inside:'Vorgabe Innenwand',outside:'Vorgabe Außenwand',neighbor:'Vorgabe Nachbar / Referenz'};
function standardWallGroup(model,kind){return wallGroup(model,standardWallGroupIds[kind]);}
// Review only: a small gap or angular mismatch is not evidence of outside air.
function naheWandgrenze(model,r,w,kontext=null){
 const wandNormale=normal(w),wandRichtung=tangent(w),treffer=[];
 for(const gegenraum of model.rooms){
  if(gegenraum.id===r.id)continue;
  for(const gegenwand of (kontext?kontext.geometrie(gegenraum):geometry(gegenraum)).walls){
   if(dot(normal(gegenwand),wandNormale)>-Math.cos(Math.PI/90))continue;
   const laengen=[gegenwand.a,gegenwand.b].map(p=>dot(sub(p,w.a),wandRichtung)),abstaende=[gegenwand.a,gegenwand.b].map(p=>dot(sub(p,w.a),wandNormale));
   const anfang=Math.max(0,Math.min(...laengen)),ende=Math.min(w.len,Math.max(...laengen)),ueberdeckung=ende-anfang;if(ueberdeckung<=.02)continue;
   const anteil=((anfang+ende)/2-laengen[0])/(laengen[1]-laengen[0]);if(!Number.isFinite(anteil))continue;
   const abstand=abstaende[0]+(abstaende[1]-abstaende[0])*anteil,grenze=Math.max(.30,thickness(r,w)??0,thickness(gegenraum,gegenwand)??0)+.065;
   if(abstand<-.001||abstand>grenze)continue;
   treffer.push({raum:gegenraum.id,wand:gegenwand.id,abstand:Math.max(0,abstand),ueberdeckung});
  }
 }
 return treffer.sort((a,b)=>a.abstand-b.abstand||b.ueberdeckung-a.ueberdeckung)[0]??null;
}
function wandGrenzVorschlag(model,r,w,kontext=null){
 const stored=r.walls?.[w.id],sections=wallSections(model,r,w,kontext),contacts=sections.filter(section=>section.contact);
 if(contacts.some(section=>section.geometryConflict))return {kind:'review',reason:'Widersprüchliche Wanddicke oder mehrere Gegenwände'};
 if(contacts.length&&sections.some(section=>!section.contact))return {kind:'review',reason:'Teilkontakt – verbundene und freie Wandabschnitte zuerst trennen'};
 if(contacts.length){if(contacts.some(section=>isSpecial(section.contact.r)))return {kind:'review',reason:'Thermische Sonderzone als Gegenseite prüfen'};return {kind:'inside'};}
 const nahe=naheWandgrenze(model,r,w,kontext);if(nahe){const name=model.rooms.find(raum=>raum.id===nahe.raum)?.name??nahe.raum;return {kind:'review',reason:'Nahe Gegenwand: '+name+' / '+nahe.wand+' ('+fmt(nahe.abstand*100,1)+' cm Abstand, '+fmt(nahe.ueberdeckung,2)+' m überdeckt). Anschluss oder Außenkontakt prüfen.',nahe};}
 if(nearWall(model,r,w,kontext))return {kind:'review',reason:'Mögliche Gegenwand ohne eindeutigen Kontakt'};
 if(stored?.boundary==='unbekannt')return {kind:'review',reason:'Thermische Gegenseite noch nicht festgelegt'};
 if(stored?.boundary==='adiabatic')return {kind:'review',reason:'Kein Wärmeaustausch festgelegt'};
 if(stored?.boundary==='neighbor')return {kind:'neighbor'};
 if(stored?.boundary&&stored.boundary!=='outside')return model.rooms.some(room=>room.id===stored.boundary)?{kind:'review',reason:'Raum als Gegenseite hinterlegt, aber ohne passenden geometrischen Kontakt'}:{kind:'neighbor'};
 // The model boundary is a suggestion, not proof of actual exposure to outdoor air.
 return {kind:'outside'};
}
// A boundary edit may reassign only an explicitly automatically owned, free
// single wall. Unclear boundaries, unavailable presets or protected values
// remain unchanged and are exposed by the thermal review below.
function wandMaterialGrenzeAnpassen(modell,raum,wand){
 const p=raum.walls?.[wand.id];if(!p?.uMaterialGroup||p.uThicknessLinked!==true||raum.review?.thermal===true||p.wallGroup||p.patches?.length)return;
 const art=wandGrenzVorschlag(modell,raum,wand).kind,vorgabe=modell.wallMaterialDefaults?.[art],dicke=p.thickness;
 if(art==='review'||art===p.uMaterialGroup||!vorgabe||!Number.isFinite(dicke)||dicke<=0)return;
 const [ri,re]=wandUebergangswiderstaende(art),u=round(1/(ri+re+dicke/vorgabe.lambda),6);
 if(!Number.isFinite(u)||u<=0||u>20)return;
 p.u=u;p.uConstruction={method:'layers',kind:'wall',layers:[{name:vorgabe.name,cm:dicke*100,lambda:vorgabe.lambda}],ri,re,u};p.uProvenance=vorgabe.provenance;p.uMaterialGroup=art;
}
function wandMaterialGrenzeGueltig(modell,raum,wand,kontext){
 const p=raum.walls?.[wand.id];if(!p?.uMaterialGroup)return true;
 const art=wandGrenzVorschlag(modell,raum,wand,kontext).kind;
 if(art!==p.uMaterialGroup||art==='review')return false;
 const [ri,re]=wandUebergangswiderstaende(art),k=p.uConstruction;
 return k?.ri===ri&&k?.re===re;
}
// A thickness-linked material represents the physical wall, not a free layer
// assumption. Check both wall faces without altering accepted imported values.
function wandMaterialDickeGueltig(modell,raum,wand,kontext){
 const gueltig=(r,w)=>{const p=r.walls?.[w.id];if(p?.uThicknessLinked!==true)return true;const dicke=wallProps(modell,r,w,kontext).thickness,cm=p.uConstruction?.layers?.[0]?.cm;return Number.isFinite(dicke)&&Number.isFinite(cm)&&Math.abs(dicke-cm/100)<=.0005+1e-8;};
 return gueltig(raum,wand)&&kontext.kontakte(raum,wand).every(({r,w})=>gueltig(r,w));
}
// A nominal template is an automatic category/nominal-dimension assignment,
// not an individual manual choice. Keep mismatched imported values available
// for explicit repair, but never treat them as thermally released.
function wandDickenVorlageStatus(modell,raum,wand,kontext=null){
 const aktuelleId=raum.walls?.[wand.id]?.wallGroup;
 if(!aktuelleId||!/^wg-standard-dicke-(inside|outside|neighbor)-[0-9]+$/.test(aktuelleId))return null;
 kontext??=berechnungsKontext(modell);
 const seiten=wallGroupFaces(modell,[{r:raum,w:wand}],kontext),arten=seiten.map(({r,w})=>wandGrenzVorschlag(modell,r,w,kontext).kind),art=arten[0],dicken=seiten.map(({r,w})=>r.walls?.[w.id]?.thickness).filter(Number.isFinite).map(d=>1000*d);
 const eindeutig=art!=='review'&&arten.every(a=>a===art)&&dicken.length&&Math.max(...dicken)-Math.min(...dicken)<=1+1e-8;
 const passend=eindeutig?(modell.wallGroups??[]).filter(g=>{const m=/^wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)$/.exec(g.id);return m&&m[1]===art&&dicken.every(d=>Math.abs(d-Number(m[2]))<=1+1e-8);}):[];
 return {gueltig:passend.length===1&&passend[0].id===aktuelleId,aktuell:wallGroup(modell,aktuelleId)?.name??aktuelleId,passend:passend.length===1?passend[0].name:null,mehrdeutig:passend.length>1,art};
}
function classifyWallDefault(model,r,w){return wandGrenzVorschlag(model,r,w).kind;}
function wallDefaultPlan(model,values){
 const candidates=[],skipped=[],seen=new Set(),kontext=berechnungsKontext(model);for(const room of model.rooms){if(isSpecial(room))continue;for(const wall of kontext.geometrie(room).walls){const key=room.id+'|'+wall.id;if(seen.has(key))continue;const faces=wallGroupFaces(model,[{r:room,w:wall}],kontext);for(const face of faces)seen.add(face.r.id+'|'+face.w.id);const vorschlag=wandGrenzVorschlag(model,room,wall,kontext),kind=vorschlag.kind,abweichung=faces.map(({r,w})=>wandGrenzVorschlag(model,r,w,kontext)).find(p=>p.kind!==kind);const existing=faces.some(({r,w})=>{const props=r.walls?.[w.id];return r.review?.thermal===true||!!props?.uConstruction||!!props?.patches?.length||!!props?.wallGroup||Number.isFinite(props?.u)&&props.u>0;});if(kind==='review'||abweichung){skipped.push({room:room.id,wall:wall.id,kind:'review',reason:vorschlag.reason??abweichung?.reason??'Wandseiten haben unterschiedliche Grenztypen'});continue;}if(existing){skipped.push({room:room.id,wall:wall.id,reason:'Einzelwert, Gruppe oder Sperre vorhanden'});continue;}if(Number.isFinite(values[kind])&&values[kind]>0)candidates.push({room:room.id,wall:wall.id,kind,faces:faces.length});}}
 return {candidates,skipped};
}
function configureWallDefaults(model,values){
 const candidate=JSON.parse(JSON.stringify(model));for(const kind of Object.keys(standardWallGroupIds)){const value=values[kind];if(value===null||value===undefined)continue;if(!Number.isFinite(value)||value<=0||value>20)throw Error('U-Wert-Vorgabe muss größer 0 und höchstens 20 sein.');const id=standardWallGroupIds[kind],group=standardWallGroup(candidate,kind);if(group){if(group.u!==value)updateWallGroup(candidate,id,group.name,value);}else{if((candidate.wallGroups??[]).length>=50||candidate.wallGroups?.some(g=>g.name===standardWallGroupNames[kind]))throw Error('Name der Standard-Wandgruppe bereits vergeben.');candidate.wallGroups??=[];candidate.wallGroups.push({id,name:standardWallGroupNames[kind],u:value});}}
 const plan=wallDefaultPlan(candidate,values);for(const item of plan.candidates){const room=candidate.rooms.find(r=>r.id===item.room),wall=geometry(room).walls.find(w=>w.id===item.wall);assignWallGroup(candidate,room,wall,standardWallGroupIds[item.kind]);}upgradeProjectVersion(candidate);assertWallGroups(candidate);assertRoomReviewLocks(candidate,model);Object.assign(model,candidate);return plan;
}
function applyWallDefault(model,r,w){const vorschlag=wandGrenzVorschlag(model,r,w),kind=vorschlag.kind,group=standardWallGroup(model,kind);if(!group)throw Error(kind==='review'?(vorschlag.reason??'Gemischte oder unbekannte Wandgrenze zuerst prüfen.'):'Zuerst passende globale U-Wert-Vorgabe festlegen.');if(wallGroupFaces(model,[{r,w}]).some(face=>face.r.review?.thermal||classifyWallDefault(model,face.r,face.w)!==kind))throw Error('Gemeinsame Grenze oder Wärmedatensperre prüfen.');assignWallGroup(model,r,w,group.id);return group;}

function checkWallGroupValue(name,u){if(typeof name!=='string'||!name.trim()||name.trim().length>100||/[\u0000-\u001F]/.test(name)||!Number.isFinite(u)||u<0||u>20)throw Error('Wandgruppe: Name (1–100 Zeichen) und U-Wert 0–20 W/(m²K) erforderlich.');return name.trim();}
function wallGroupFaces(model,entries,kontext=null){
 const queue=entries.slice(),seen=new Set(),out=[];
 while(queue.length){const a=queue.shift(),key=a.r.id+'|'+a.w.id;if(seen.has(key))continue;seen.add(key);out.push(a);queue.push(...(kontext?kontext.kontakte(a.r,a.w):wallContacts(model,a.r,a.w)).map(c=>({r:c.r,w:c.w})));}return out;
}
function wallGroupMembers(model,id){
 const out=[];for(const r of model.rooms){for(const [wid,p] of Object.entries(r.walls)){if(p.wallGroup!==id)continue;const w=geometry(r).walls.find(w=>w.id===wid);if(!w)throw Error('Wandgruppe verweist auf eine nicht vorhandene Wand.');out.push({r,w});}}return out;
}
function pruefeWandMaterialMetadaten(model){
 const vorgaben=model.wallMaterialDefaults;if(vorgaben!==undefined){if(!vorgaben||typeof vorgaben!=='object'||Array.isArray(vorgaben)||Object.keys(vorgaben).some(k=>!['inside','outside','neighbor'].includes(k)))throw Error('Ungültige Wandmaterialvorgaben.');for(const v of Object.values(vorgaben))if(!v||Object.keys(v).sort().join(',')!=='lambda,name,provenance'||typeof v.name!=='string'||!v.name.trim()||v.name.length>80||!Number.isFinite(v.lambda)||v.lambda<.001||v.lambda>500||!['derived','estimated'].includes(v.provenance))throw Error('Ungültige Wandmaterialvorgabe.');}
 for(const r of model.rooms)for(const p of Object.values(r.walls??{})){if(p.uProvenance!==undefined&&!['measured','derived','estimated','confirmed','manufacturer'].includes(p.uProvenance))throw Error('Ungültige U-Wert-Herkunft.');if(['confirmed','manufacturer'].includes(p.uProvenance)&&(model.version<13||!Number.isFinite(p.u)||p.u<=0||p.u>20||p.wallGroup!==undefined||p.uConstruction!==undefined||p.uThicknessLinked!==undefined||p.uMaterialGroup!==undefined))throw Error('Bestätigte Einzel-U-Wert-Herkunft benötigt einen positiven freien U-Wert in Format 13.');if(p.uMaterialGroup!==undefined&&(!Object.hasOwn(vorgaben??{},p.uMaterialGroup)||p.uThicknessLinked!==true))throw Error('Wandmaterialgruppe fehlt.');if(p.uThicknessLinked!==undefined){const k=p.uConstruction,l=k?.layers?.[0];if(p.uThicknessLinked!==true||!['derived','estimated'].includes(p.uProvenance)||p.wallGroup!==undefined||k?.method!=='layers'||!Array.isArray(k.layers)||k.layers.length!==1||!Number.isFinite(l?.lambda)||l.lambda<.001||l.lambda>500||!Number.isFinite(l.cm)||l.cm<=0||!Number.isFinite(k.ri)||!Number.isFinite(k.re)||k.ri<0||k.ri>2||k.re<0||k.re>2||!Number.isFinite(p.u)||p.u<=0||p.u>20||!Number.isFinite(k.u)||Math.abs(p.u-k.u)>1e-6||Math.abs(p.u-round(1/(k.ri+k.re+l.cm/100/l.lambda),6))>1e-6)throw Error('Ungültige dickengebundene Wärmekonstruktion.');}}
}
function assertWallGroups(model){pruefeWandMaterialMetadaten(model);
 if(model.windowThermalDefaults!==undefined){const v=model.windowThermalDefaults;if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).sort().join(',')!=='uf,ug'||!['uf','ug'].every(k=>Number.isFinite(v[k])&&v[k]>0&&v[k]<=20))throw Error('Ungültige globale Fenster-U-Werte.');}
 const groups=model.wallGroups;
 const hasMembers=model.rooms.some(r=>Object.values(r.walls).some(p=>Object.hasOwn(p,'wallGroup')));
 if(groups===undefined&&!hasMembers)return;
 if(!Array.isArray(groups)||groups.length>50)throw Error('Maximal 50 Wandgruppen.');
 const gruppenNachId=new Map(),names=new Set();
 for(const g of groups){if(!g||typeof g!=='object'||Array.isArray(g)||!['id,name,u','id,material,name,u'].includes(Object.keys(g).sort().join(','))||!wallGroupId(g.id)||gruppenNachId.has(g.id)||names.has(g.name)||checkWallGroupValue(g.name,g.u)!==g.name)throw Error('Wandgruppe ungültig oder doppelt.');if(wanddickenGruppenId(g.id)){const m=/^wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)$/.exec(g.id);if(g.id===wanddickenOffenId?g.u!==0:!m||Number(m[2])<10||Number(m[2])>3000||String(Number(m[2]))!==m[2]||g.u<=0)throw Error('Ungültige Wanddicken-Vorlage.');}if(Object.hasOwn(g,'material')){const m=/^wg-standard-dicke-(inside|outside|neighbor)-([0-9]+)$/.exec(g.id);if(model.version<13||!m||Math.abs(g.u-wanddickenMaterialU(m[1],Number(m[2]),g.material))>1e-8)throw Error('Ungültige Material-Wanddicken-Vorlage (Format 13 / U-Wert).');}gruppenNachId.set(g.id,g);names.add(g.name);}
 if(groups.some(g=>wanddickenGruppenId(g.id))&&!wanddickenAktiv(model))throw Error('Fehlende Nullwert-Gruppe für Wanddicken-Vorlagen.');
 const seen=new Set(),kontext=berechnungsKontext(model),waendeJeRaum=new Map();
 const wandLesen=(r,wid)=>{if(!waendeJeRaum.has(r))waendeJeRaum.set(r,new Map(kontext.geometrie(r).walls.map(w=>[w.id,w])));return waendeJeRaum.get(r).get(wid);};
 for(const r of model.rooms){for(const [wid,p] of Object.entries(r.walls)){if(!Object.hasOwn(p,'wallGroup'))continue;const g=gruppenNachId.get(p.wallGroup),w=wandLesen(r,wid);if(!g||!w||!Number.isFinite(p.u)||Math.abs(p.u-g.u)>1e-8||p.uConstruction!==undefined)throw Error('Wandgruppe fehlt, Wand ist ungültig oder U-Wert weicht vom Gruppenwert ab.');
  const key=r.id+'|'+wid;if(seen.has(key))continue;for(const a of wallGroupFaces(model,[{r,w}],kontext)){seen.add(a.r.id+'|'+a.w.id);const other=a.r.walls[a.w.id];if(other?.wallGroup!==undefined&&other.wallGroup!==g.id)throw Error('Verbundene Wände gehören zu verschiedenen Wandgruppen. Gruppen vor dem Verbinden abgleichen.');if(other&&Number.isFinite(other.u)&&Math.abs(other.u-g.u)>1e-8)throw Error('Verbundene Wand hat einen abweichenden U-Wert. Zuerst gemeinsame Wandgruppe zuordnen.');}
 }}
}
function addWallGroup(model,name,u){
 name=checkWallGroupValue(name,u);const list=model.wallGroups??[];if(list.length>=50||list.some(g=>g.name===name))throw Error('Wandgruppe: Name bereits vorhanden oder 50 Gruppen erreicht.');
 let id='wg-'+uid();while(list.some(g=>g.id===id))id='wg-'+uid();
 const g={id,name,u};model.wallGroups=[...list,g];model.version=Math.max(model.version??1,6);return g;
}
function assignWallGroup(model,r,w,id){
 if(!model.rooms.includes(r)||!geometry(r).walls.some(x=>x.id===w?.id))throw Error('Wand nicht vorhanden.');
 const faces=wallGroupFaces(model,[{r,w}]);
 if(id===''){for(const a of faces){if(a.r.walls[a.w.id])delete a.r.walls[a.w.id].wallGroup;}return;}
 const g=wallGroup(model,id);if(!g)throw Error('Wandgruppe nicht vorhanden.');
 setWallProperty(model,r,w,'u',g.u);
 for(const a of faces){const p=a.r.walls[a.w.id];delete p.uConstruction;delete p.uProvenance;delete p.uThicknessLinked;delete p.uMaterialGroup;p.wallGroup=g.id;}
 model.version=Math.max(model.version??1,6);
}
function updateWallGroup(model,id,name,u){
 if(wanddickenGruppenId(id))throw Error('Wanddicken-Vorlagen in den globalen Thermo-Einstellungen bearbeiten.');
 const g=wallGroup(model,id);if(!g)throw Error('Wandgruppe nicht vorhanden.');
 name=checkWallGroupValue(name,u);if(model.wallGroups.some(other=>other.id!==id&&other.name===name))throw Error('Wandgruppenname bereits vorhanden.');
 const members=wallGroupMembers(model,id),faces=wallGroupFaces(model,members);
 if(faces.some(a=>{const key=a.r.walls[a.w.id]?.wallGroup;return key!==undefined&&key!==id;}))throw Error('Gemeinsame Wand besitzt eine andere Gruppe. Zuerst die Zuordnung vereinheitlichen.');
 // Check first, then commit globally. Other thermal fields, patches, and geometry remain unchanged.
 g.name=name;g.u=u;
 const done=new Set();for(const a of faces){const key=a.r.id+'|'+a.w.id;if(done.has(key))continue;const linked=wallGroupFaces(model,[a]);for(const b of linked)done.add(b.r.id+'|'+b.w.id);setWallProperty(model,a.r,a.w,'u',u);for(const b of linked){const p=b.r.walls[b.w.id];delete p.uConstruction;p.wallGroup=id;}}
}
function removeWallGroup(model,id){
 if(wanddickenGruppenId(id))throw Error('Wanddicken-Vorlagen in den globalen Thermo-Einstellungen bearbeiten.');
 if(!wallGroup(model,id))throw Error('Wandgruppe nicht vorhanden.');
 for(const r of model.rooms)for(const p of Object.values(r.walls))if(p.wallGroup===id)delete p.wallGroup;
 model.wallGroups=model.wallGroups.filter(g=>g.id!==id);if(!model.wallGroups.length)delete model.wallGroups;
}

 function wallBand(model,r,w,s,kontext=null){const a=position(w,s.lo-w.lo),b=position(w,s.hi-w.lo),n=normal(w),t=s.contact?(s.contact.gap||(kontext?.eigenschaften?kontext.eigenschaften(r,w):wallProps(model,r,w,kontext)).thickness):(kontext?.eigenschaften?kontext.eigenschaften(r,w):wallProps(model,r,w,kontext)).thickness,from=s.contact&&!s.contact.gap?-t/2:0,to=from+t;return [a,b].map(p=>p.map((x,i)=>x+n[i]*from)).concat([b,a].map(p=>p.map((x,i)=>x+n[i]*to))); }
 // C21/C22: visual ventilation devices do not change heat-transmitting wall area.
 const contactKinds=['window','balcony','door'],visualVent=c=>c.type==='ventilation',shutterVariants=Object.freeze({aufsatz:'Aufsatzkasten (innen)',sturz:'Sturzkasten (Wand)',vorbau:'Vorbaukasten (außen)'}),exteriorShutter=c=>c.type==='shutter'&&c.shutterVariant==='vorbau',heatOpening=c=>!['radiator','ventilation'].includes(c.type)&&!exteriorShutter(c);
 // A facade-mounted box is entirely outside the heat-transmitting envelope: preserve its stored U for a later explicit switch, never subtract its footprint from the wall.
 function setShutterVariant(model,c,variant){if(c.type!=='shutter'||variant!==''&&!Object.hasOwn(shutterVariants,variant))throw Error('Ungültige Rollladenkasten-Bauart.');const prior=JSON.parse(JSON.stringify(model)),next={...c};if(variant){next.shutterVariant=variant;if(variant==='sturz')delete next.shutterDepth;}else{delete next.shutterVariant;delete next.shutterDepth;}validateOpeningThermal(next);const candidate={...model,components:model.components.map(a=>a.id===c.id?next:a)};assertComponentEdits(candidate,prior,[c.id]);if(variant){c.shutterVariant=variant;}else delete c.shutterVariant;if(!Object.hasOwn(next,'shutterDepth'))delete c.shutterDepth;c.confirmed=false;upgradeProjectVersion(model);return c;}
 function shutterVisualDepth(c){return c.shutterDepth??.18;}
 function validateComponentLive(c){
  const entity=(value,domains)=>typeof value==='string'&&(value===''||value.length<=255&&domains.some(domain=>value.startsWith(domain+'.')&&/^[a-z0-9_]+$/.test(value.slice(domain.length+1)))&&!value.startsWith('sensor.thermobuilder_'));
  for(const [k,domains] of [['contactSensor',['binary_sensor']],['ventStatus',['fan','switch','binary_sensor']],['ventDirectionSensor',['sensor']],['ventTempSensor',['sensor']]])if(Object.hasOwn(c,k)&&(!(k==='contactSensor'?contactKinds.includes(c.type):visualVent(c))||!entity(c[k],domains)))throw Error('Ungültige HA-Entität: '+k);
  for(const [k,values] of [['hinge',['left','right']],['openDirection',['inward','outward']],['ventDirection',['supply','exhaust','unknown']]])if(Object.hasOwn(c,k)&&(!(k==='ventDirection'?visualVent(c):contactKinds.includes(c.type))||!values.includes(c[k])))throw Error('Ungültige Bauteilrichtung: '+k);
  if(Object.hasOwn(c,'doorMount')&&(c.type!=='door'||!['room','center','opposite'].includes(c.doorMount)))throw Error('Ungültige Tür-Einbauebene.');
  return true;
 }
 function componentLiveState(c,options={}){
  if(options.live==null||options.studioProfileReady===false||!(contactKinds.includes(c.type)||visualVent(c)))return null;
  let v=Object.hasOwn(options.live.components??{},c.id)?options.live.components[c.id]:null,bound=visualVent(c)?c.ventStatus:c.contactSensor;
  if(v?.status==='pending')return null;
  if(hasPaneLeaves(c)&&!bound)return null;
  const schluessel='component|'+c.id+'|'+(visualVent(c)?'ventStatus':'contactSensor'),profil=options.live.sensorErwartungen,optional=profil?.expectationMode==='optional'?!(profil.expectedSensors??[]).includes(schluessel):(profil?.notIntended??[]).includes(schluessel);if(!bound&&(options.studioProfileReady===false||options.studioNotIntended?.includes(schluessel)||optional))return null;
  if(!bound||v?.status==='unbound')return {status:'unbound',reason:v?.reason||'Keine Zustandssensor-Zuordnung',label:'Nicht verknüpft',color:'#c84141',deviceAlert:'unbound'};
  const diagnosen=options.live.geraeteDiagnosen?.[bound]??[],offline=diagnosen.find(meldung=>meldung.art==='offline'),warnung=diagnosen.find(meldung=>meldung.art==='warning');if(offline)return {status:'invalid',reason:offline.text,label:'Gerät offline',color:'#c84141',deviceAlert:'offline'};const valid=v?.status==='valid'&&(visualVent(c)?typeof v.running==='boolean':typeof v.open==='boolean');
  if(!valid&&v?.pruefgrund==='daten')return {status:'invalid',reason:v.reason||'Messwert oder Einheit prüfen',label:'Messdaten prüfen',color:'#ffd16a',deviceAlert:'warning',pruefgrund:'daten'};
  if(!valid)return {status:'invalid',reason:v?.reason||'Zustand nicht verfügbar oder ungültig',label:'Unbekannt / offline',color:'#c84141',deviceAlert:'offline'};
  if(!visualVent(c))return {status:'valid',open:v.open,label:v.open?(indivisibleContact(c)?'Offen (Flügel/Öffnungsart unbekannt)':einzelFluegelOperation(c)?.startsWith('tiltTurn')?'Offen (Dreh-/Kippstellung unbekannt, schematisch)':'Offen (schematisch)'):'Geschlossen',reason:warnung?.text||v.reason||'Gültiger Kontaktsensor',color:warnung?'#ffd16a':'#307b62',...(warnung?{deviceAlert:'warning'}:{})};
  const direction=v.directionStatus!=='invalid'&&['supply','exhaust'].includes(v.direction)?v.direction:null,temperature=v.tempStatus!=='invalid'&&Number.isFinite(v.temperature)&&v.temperature>=-50&&v.temperature<=80?v.temperature:null;
  return {status:'valid',running:v.running,direction,temperature,label:v.running?'Läuft · '+(direction==='supply'?'Zuluft':direction==='exhaust'?'Abluft':'Richtung unbekannt')+(temperature!==null?' · '+fmt(temperature,1)+' °C':v.tempStatus==='invalid'?' · Temperatur unbekannt':''):'Aus',reason:warnung?.text||v.reason||'Gültiger Betriebszustand',color:warnung?'#ffd16a':'#307b62',...(warnung?{deviceAlert:'warning'}:{})};
 }
 function airColor(temperatur){if(!Number.isFinite(temperatur))return '#8496a3';const anteil=clamp((temperatur+10)/50,0,1);return '#'+[45+200*anteil,140-65*anteil,220-170*anteil].map(kanal=>Math.round(kanal).toString(16).padStart(2,'0')).join('');}
 function leafPose(c,w,a,b,open,fortschritt=1){
  if(!open)return [a,b];
  const operation=einzelFluegelOperation(c),n=normal(w),sign=c.openDirection==='outward'?1:-1;
  if(operation==='tilt'){const versatz=c.height*Math.sin(Math.PI/12*clamp(fortschritt,0,1))*sign;return [a,b].map(p=>p.map((wert,i)=>wert+n[i]*versatz));}
  const reverse=cross(tangent(w),n)>0,anschlag=operation?operation.endsWith('Left')?'left':'right':c.hinge??'left',hingeAtA=(anschlag==='left')!==reverse,p=hingeAtA?a:b,q=hingeAtA?b:a,angle=Math.PI*.3*clamp(fortschritt,0,1);
  const tip=p.map((v,i)=>v+(q[i]-v)*Math.cos(angle)+n[i]*c.width*Math.sin(angle)*sign);
  return hingeAtA?[p,tip]:[tip,p];
 }
 const stateAttrs=st=>st?'data-component-status="'+st.status+'"'+(st.deviceAlert?' data-device-alert="'+st.deviceAlert+'"':'')+' aria-label="'+esc(st.label+' · '+st.reason)+'"':'';
 const liveMotion=(options,c,st)=>{if(options.reducedMotion||st?.status!=='valid')return null;const p=componentLiveState(c,{live:options.previousLive});return p?.status==='valid'&&typeof p.open==='boolean'&&p.open!==st.open?p:null;};
 function planLiveComponent(c,w,a,b,st,options,selected){
  const attrs='data-comp="'+esc(c.id)+'" data-room="'+esc(c.room)+'" class="component" '+stateAttrs(st),n=normal(w),t=tangent(w),mid=a.map((v,i)=>(v+b[i])/2),point=(along,depth)=>mid.map((v,i)=>v+t[i]*along+n[i]*depth),line=(p,q,stroke,extra='')=>'<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" stroke="'+stroke+'" '+extra+'/>';
  if(!visualVent(c)){
   let html='<g '+attrs+'><title>'+esc(st.label+' · '+st.reason)+'</title>'+line(a,b,st.status==='valid'?'#6a8993':st.color,'stroke-width=".15" stroke-linecap="butt" stroke-dasharray=".07 .03" data-contact-baseline="true"');
   if(['window','balcony'].includes(c.type)&&!indivisibleContact(c)){
    // Fixed jamb marks stay on the wall as the schematic sash rotates.
    const trim=Math.min(.035,c.width*.08,c.height*.06);
    for(const distance of [0,c.width-trim])html+=line(a.map((value,index)=>value+t[index]*distance),a.map((value,index)=>value+t[index]*(distance+trim)),'#d9e3e7','stroke-width=".18" stroke-linecap="butt" data-stationary-jamb="true"');
   }
   if(st.status==='valid'){
    const [p,q]=leafPose(c,w,a,b,st.open&&!indivisibleContact(c)),prev=indivisibleContact(c)?null:liveMotion(options,c,st),from=prev?leafPose(c,w,a,b,prev.open):null;let motions='';
    if(from)for(const [attr,i,j] of [['x1',0,0],['y1',0,1],['x2',1,0],['y2',1,1]])motions+='<animate attributeName="'+attr+'" from="'+from[i][j]+'" to="'+[p,q][i][j]+'" dur=".35s" fill="freeze"/>';
    html+='<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" stroke="'+(selected?'#fff':types[c.type].color)+'" stroke-width=".08" stroke-linecap="butt" data-contact-leaf="'+kontaktFluegelAnzeige(c,st.open)+'">'+motions+'</line>';
   }
   const label=point(0,-.20);return html+'<text x="'+label[0]+'" y="'+label[1]+'" text-anchor="middle" font-size=".10" font-weight="bold" fill="'+st.color+'" paint-order="stroke" stroke="#fff" stroke-width=".025" pointer-events="none">'+esc(st.label)+'</text></g>';
  }
  const p=point(0,-.13),radius=Math.max(.06,Math.min(c.width,c.height)*.48),run=st?.status==='valid'&&st.running,stroke=st?.color??types[c.type].color;
  let html='<g '+attrs+' data-ventilation="true"><title>'+esc(st?st.label+' · '+st.reason:'Lüftungsgerät · nur schematisch')+'</title><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+radius+'" fill="#e1edf0" stroke="'+stroke+'" stroke-width=".025"/><g transform="translate('+p.join(' ')+')" data-vent-running="'+!!run+'"><g>';
  for(let i=0;i<3;i++)html+='<path d="M 0 0 L '+(radius*.76)+' '+(-radius*.12)+' Q '+(radius*.80)+' '+(radius*.27)+' '+(radius*.36)+' '+(radius*.31)+' Z" fill="#326777" transform="rotate('+(i*120)+')"/>';
  if(run&&!options.reducedMotion)html+='<animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.8s" repeatCount="indefinite"/>';
  html+='</g></g><circle cx="'+p[0]+'" cy="'+p[1]+'" r="'+(radius*.14)+'" fill="#174552"/>';
  if(run&&st.direction){const from=point(0,st.direction==='supply'?-.18:-.65),to=point(0,st.direction==='supply'?-.65:-.18),tip=to,d=st.direction==='supply'?1:-1,back=tip.map((v,i)=>v+n[i]*d*.13),left=back.map((v,i)=>v+t[i]*.07),right=back.map((v,i)=>v-t[i]*.07),color=airColor(st.temperature);html+='<g data-airflow="'+st.direction+'" pointer-events="none"><line x1="'+from[0]+'" y1="'+from[1]+'" x2="'+to[0]+'" y2="'+to[1]+'" stroke="'+color+'" stroke-width=".035" stroke-dasharray=".10 .04">'+(!options.reducedMotion?'<animate attributeName="stroke-dashoffset" from=".14" to="0" dur=".7s" repeatCount="indefinite"/>':'')+'</line><polygon points="'+pts([tip,left,right])+'" fill="'+color+'"/></g>';}
  if(st){const label=point(0,-.77);html+='<text x="'+label[0]+'" y="'+label[1]+'" text-anchor="middle" font-size=".10" font-weight="bold" fill="'+stroke+'" paint-order="stroke" stroke="#fff" stroke-width=".025" pointer-events="none">'+esc(st.label)+'</text>';}
  return html+'</g>';
 }
 // One project-wide physical calculation contract. Missing selection on an older
 // model retains its original behaviour; explicit selection is format 13 only.
 function fensterWertMethode(model){if(!Object.hasOwn(model,'windowThermalMode'))return 'legacy';const modus=model.windowThermalMode;if(!['pauschal','detail'].includes(modus))throw Error('Ungültige Fenster-Wertmethode.');return modus;}
 function validiereFensterWertMethode(model){const modus=fensterWertMethode(model);if(modus!=='legacy'&&model.version<13)throw Error('Explizite Fenster-Wertmethode erfordert Projektformat 13.');if(modus==='legacy'&&(model.components??[]).some(c=>Array.isArray(c.panes)&&c.panes.some(p=>p?.kind==='panel'&&(!Object.hasOwn(p,'up')||!Object.hasOwn(p,'panelPsi')))))throw Error('Unvollständige Plattenkoeffizienten erfordern eine explizite Fenster-Wertmethode.');return modus;}
 function bauteilUwert(model,bauteil,kontext=null){
  const modus=fensterWertMethode(model);
  if(['window','balcony'].includes(bauteil.type)&&kontext?.fensterStatus){
   if(modus==='legacy')kontext.fensterDetail(bauteil); // invalid geometry still rejected
   return kontext.fensterStatus(bauteil,modus).uw;
  }
  return uw(bauteil,modus);
 }
 function gleicherOeffnungsU(model,a,b,kontext=null){const x=bauteilUwert(model,a,kontext),y=bauteilUwert(model,b,kontext);return x===null&&y===null||Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<.0005;}
 function fensterWertSignatur(model,bauteil){const modus=fensterWertMethode(model);return modus!=='legacy'&&['window','balcony'].includes(bauteil.type)?{windowThermalMode:modus}:{};}
 function sectionOpenings(model,r,w,section,geometryOnly=false,kontext=null){return kontext?.oeffnungen?kontext.oeffnungen(r,w,section,geometryOnly):wandOeffnungenBerechnen(model,r,w,section,geometryOnly,kontext);}
 function wandOeffnungenBerechnen(model,r,w,section,geometryOnly=false,kontext=null){
 const source=(rr,ww)=>bauteileLesen(model,rr,ww,kontext).filter(heatOpening).map(c=>({...c,source:c,lo:ww.lo+c.offset,hi:ww.lo+c.offset+c.width,z0:c.sill,z1:c.sill+c.height}));
 const all=source(r,w);if(section.contact)all.push(...source(section.contact.r,section.contact.w));
 const uniqueOpenings=[];let conflict=all.some(c=>{const rr=c.room===r.id?r:section.contact?.r,ww=c.room===r.id?w:section.contact?.w;return !rr||!ww||c.lo<ww.lo-.001||c.hi>ww.hi+.001||c.z0<0||c.z1>rr.h+.001;});
 for(const c of all){
 const lo=Math.max(section.lo,c.lo),hi=Math.min(section.hi,c.hi),z0=Math.max(section.z0,c.z0),z1=Math.min(section.z1,c.z1);
 if(hi-lo<=.0005||z1-z0<=.0005)continue;
 const a={...c,lo,hi,z0,z1,area:(hi-lo)*(z1-z0)};
 const duplicate=uniqueOpenings.find(b=>['lo','hi','z0','z1'].every(k=>Math.abs(a[k]-b[k])<.0005));
 if(duplicate&&duplicate.room!==a.room&&duplicate.type===a.type&&(geometryOnly||gleicherOeffnungsU(model,duplicate.source,a.source,kontext)))continue;
 if(uniqueOpenings.some(b=>Math.min(a.hi,b.hi)-Math.max(a.lo,b.lo)>.0005&&Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)>.0005))conflict=true;
 uniqueOpenings.push(a);
 }return {openings:uniqueOpenings,conflict};}
 function windowGeometry(c){
 const measured=Number.isFinite(c.glassW)&&Number.isFinite(c.glassH)&&c.glassW>0&&c.glassH>0&&c.glassW<=c.width&&c.glassH<=c.height;
 const inset=Math.min(.09,c.width*.16,c.height*.16),gw=Number.isFinite(c.glassW)&&c.glassW>0&&c.glassW<=c.width?c.glassW:c.width-2*inset,gh=Number.isFinite(c.glassH)&&c.glassH>0&&c.glassH<=c.height?c.glassH:c.height-2*inset;
 const left=clamp(measured&&Number.isFinite(c.glassLeft)?c.glassLeft:(c.width-gw)/2,0,c.width-gw),bottom=clamp(measured&&Number.isFinite(c.glassBottom)?c.glassBottom:(c.height-gh)/2,0,c.height-gh);
 return {measured,gw,gh,left,right:c.width-gw-left,bottom,top:c.height-gh-bottom,area:gw*gh};
 }
 function setWindowFrame(c,edges){
 if(c.panes)throw Error("Für Mehrscheiben-Fenster die einzelnen Glasflächen bearbeiten.");
 const {left,right,top,bottom}=edges,gw=c.width-left-right,gh=c.height-top-bottom;
 if(![left,right,top,bottom,gw,gh].every(Number.isFinite)||Math.min(left,right,top,bottom)<-1e-9||gw<.001-1e-9||gh<.001-1e-9)throw Error('Rahmenbreiten müssen eine positive Glasfläche übrig lassen.');
 Object.assign(c,{glassW:gw,glassH:gh,glassLeft:Math.max(0,left),glassBottom:Math.max(0,bottom)});
 return c;
 }
 function setWindowGlassEqual(c,area){
 if(!Number.isFinite(area)||area<1e-6||area>c.width*c.height+1e-9)throw Error('Glasfläche liegt außerhalb des Fensters.');
 const t=Math.max(0,(c.width*c.height-area)/(c.width+c.height+Math.sqrt((c.width-c.height)**2+4*area)));
 return setWindowFrame(c,{left:t,right:t,top:t,bottom:t});
 }
 function setWindowGlass(c,area,gw=null,gh=null){
 const f=windowGeometry(c);
 if(area!==null){if(!Number.isFinite(area)||area<1e-6||area>c.width*c.height+1e-9)throw Error('Glasfläche liegt außerhalb des Fensters.');gw=clamp(Math.sqrt(area*f.gw/f.gh),Math.max(.001,area/c.height),Math.min(c.width,area/.001));gh=area/gw;}
 else {gw=gw??f.gw;gh=gh??f.gh;}
 if(![gw,gh].every(Number.isFinite)||gw<.001||gh<.001||gw>c.width+1e-9||gh>c.height+1e-9)throw Error('Glasmaße liegen außerhalb des Fensters.');
 gw=Math.min(c.width,gw);gh=Math.min(c.height,gh);
 const rx=f.left+f.right>1e-9?f.left/(f.left+f.right):.5,rz=f.bottom+f.top>1e-9?f.bottom/(f.bottom+f.top):.5;
 const left=(c.width-gw)*rx,bottom=(c.height-gh)*rz;return setWindowFrame(c,{left,right:c.width-gw-left,bottom,top:c.height-gh-bottom});
 }
 const windowOperations=Object.freeze({unknown:'Nicht festgelegt',fixed:'Festverglasung',turnLeft:'Drehflügel, Anschlag links',turnRight:'Drehflügel, Anschlag rechts',tilt:'Kippflügel',tiltTurnLeft:'Dreh-Kipp, Anschlag links',tiltTurnRight:'Dreh-Kipp, Anschlag rechts'});
 // Wing arrangement is a visual construction property, not measured glass or a live contact state.
 function setWindowWings(c,wings){
  if(!['window','balcony'].includes(c.type)||!Array.isArray(wings)||wings.length>3||wings.some(a=>typeof a!=='string'||!Object.hasOwn(windowOperations,a)))throw Error('Ungültige Fensterflügel.');
  if(!wings.length)delete c.windowWings;else c.windowWings=wings.slice();return c;
 }
 function schematicWingPanes(c){
  if(!c.windowWings?.length)return null;const f=windowGeometry(c),n=c.windowWings.length,bar=n>1?Math.min(.06,f.gw/(2*n)):0,width=(f.gw-(n-1)*bar)/n;
  if(width<.001||f.gh<.001)return null;
  return Array.from({length:n},(_,i)=>({left:f.left+i*(width+bar),bottom:f.bottom,width,height:f.gh}));
 }
 function windowVisualPanes(c){return c.panes??schematicWingPanes(c);}
 function wingOperation(c,panes,p){if(!c.windowWings||c.windowWings.length!==panes.length)return null;const sorted=panes.slice().sort((a,b)=>a.left-b.left);if(sorted.some((a,i)=>i>0&&a.left<sorted[i-1].left+sorted[i-1].width+.0005))return null;const i=sorted.indexOf(p);return i<0?null:{index:i,operation:c.windowWings[i]};}
 function adoptWingPanes(c){
  if(c.panes)throw Error('Vorhandene Glasaufteilung bleibt erhalten.');
  const p=schematicWingPanes(c);if(!p)throw Error('Flügelaufteilung passt nicht.');
  return setWindowPanes(c,p);
 }
 // Mounting plane is independent of swing/hinge and of the thermal aperture.
 // Adjacent room may have multiple collinear wall segments. The union of one room's
 // contacts must cover the entire opening before retaining the leaf in cutaway.
 function sharedDoorContact(model,r,w,c,kontext=null){const lo=w.lo+c.offset,hi=lo+c.width,groups=new Map();for(const q of (kontext?kontext.kontakte(r,w):wallContacts(model,r,w))){if(isSpecial(q.r)||c.sill+c.height>Math.min(r.h,q.r.h)+.001)continue;const list=groups.get(q.r.id)??[];list.push(q);groups.set(q.r.id,list);}for(const list of groups.values()){let edge=lo;for(const q of list.sort((a,b)=>a.lo-b.lo)){if(q.hi<edge)continue;if(q.lo>edge+.001)break;edge=Math.max(edge,q.hi);if(edge>=hi-.001)return true;}}return false;}
 function doorMountInfo(model,r,w,c,kontext=null){
  const lo=w.lo+c.offset,hi=lo+c.width,full=(kontext?kontext.kontakte(r,w):wallContacts(model,r,w)).filter(q=>q.lo<=lo+.001&&q.hi>=hi-.001&&c.sill+c.height<=Math.min(r.h,q.r.h)+.001);
  const contact=full.length===1?full[0]:null,t=(kontext?.eigenschaften?kontext.eigenschaften(r,w):wallProps(model,r,w,kontext)).thickness;
  const gap=contact?.gap,origin=contact&&gap<=.001?-t/2:0,depth=contact&&gap>.001?gap:t;
  const plane=c.doorMount==='room'?origin:c.doorMount==='center'?origin+depth/2:c.doorMount==='opposite'?origin+depth:0;
  return {plane,room:r.name,opposite:contact?.r.name??null,depth,origin};
 }
 function setDoorMount(c,mount){
  if(c.type!=='door'||!['room','center','opposite','legacy'].includes(mount))throw Error('Ungültige Tür-Einbauebene.');
  if(mount==='legacy')delete c.doorMount;else c.doorMount=mount;
  return c;
 }
 function mirrorDoor(c,axis){
  if(c.type!=='door'||!['hinge','direction','both'].includes(axis))throw Error('Ungültige Türspiegelung.');
  if(axis==='hinge'||axis==='both')c.hinge=(c.hinge??'left')==='left'?'right':'left';
  if(axis==='direction'||axis==='both')c.openDirection=(c.openDirection??'inward')==='inward'?'outward':'inward';
  return c;
 }
const leafOps=new Set(['turnLeft','turnRight','tilt','tiltTurnLeft','tiltTurnRight']);
const leafIdOk=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s)&&!['__proto__','prototype','constructor'].includes(s);
const leafEntityOk=s=>typeof s==='string'&&(s===''||s.length<=255&&/^binary_sensor\.[a-z0-9_]+$/.test(s));
const leafOwn=(o,k)=>o&&Object.hasOwn(o,k)?o[k]:undefined;
const leafFinite=n=>typeof n==='number'&&Number.isFinite(n);

function validatePaneLeaves(c){
 const ids=new Set(),contacts=new Set();
 if(c?.contactSensor)contacts.add(c.contactSensor);
 for(const p of c?.panes??[]){
  if(!Object.hasOwn(p,'leaf'))continue;
  const l=p.leaf;
  if(!['window','balcony'].includes(c.type)||p.kind==='panel'||!l||typeof l!=='object'||Array.isArray(l)||Object.keys(l).some(k=>!['id','operation','direction','contactSensor','role'].includes(k))||!leafIdOk(l.id)||ids.has(l.id)||!leafOps.has(l.operation)||l.role!==undefined&&!['window','door'].includes(l.role)||l.role==='door'&&l.operation==='tilt'||!['inward','outward'].includes(l.direction)||!leafEntityOk(l.contactSensor)||l.contactSensor&&contacts.has(l.contactSensor))throw Error('Ungültiger oder doppelt zugeordneter Fassadenflügel.');
  ids.add(l.id);if(l.contactSensor)contacts.add(l.contactSensor);
 }
 return true;
}
function usesIndependentLeaves(model){return (model?.components??[]).some(c=>c.panes?.some(p=>Object.hasOwn(p,'leaf')));}
function configuredLeafContacts(c){
 validatePaneLeaves(c);
 return (c.panes??[]).filter(p=>p.leaf).map(({leaf:l})=>({id:l.id,entity:l.contactSensor||null}));
}
function leafReadings(c,read){
 return Object.fromEntries(configuredLeafContacts(c).map(({id,entity})=>{
  const q=entity?read(entity):{status:'unbound'};
  const valid=q?.status==='valid'&&typeof q.value==='boolean';
  return [id,{status:!entity?'unbound':valid?'valid':'invalid',open:valid?q.value:null}];
 }));
}
function leafState(p,snapshot){
 if(!p?.leaf)return null;
 if(!p.leaf.contactSensor)return {status:'unbound',open:null,alert:true};
 if(snapshot==null)return {status:'unknown',open:null,alert:false};
 const q=leafOwn(snapshot,p.leaf.id);
 if(!q)return {status:'unknown',open:null,alert:false};
 if(q.status!=='valid'||typeof q.open!=='boolean')return {status:'invalid',open:null,alert:true,...(q.pruefgrund==='daten'?{deviceAlert:'warning',reason:q.reason??'Messdaten prüfen'}:{})};
 return {status:'valid',open:q.open,alert:false};
}
/** Einheitliche Anzeige der Flügelkontakte für Grundriss und Schnitt. */
function sichtbarerFluegelzustand(bauteil,feld,optionen){
 const schluessel='component|'+bauteil.id+'|leaf:'+feld.leaf.id,profil=optionen.live?.sensorErwartungen;
 const optional=profil?.expectationMode==='optional'?!(profil.expectedSensors??[]).includes(schluessel):(profil?.notIntended??[]).includes(schluessel);
 if(optionen.studioProfileReady===false||!feld.leaf.contactSensor&&(optional||optionen.studioNotIntended?.includes(schluessel)))return {status:'unknown',open:null,alert:false};
 return leafState(feld,optionen.live?.components?.[bauteil.id]?.leaves);
}
const fluegelMeldungsart=zustand=>zustand.alert?(zustand.deviceAlert??(zustand.status==='unbound'?'unbound':'offline')):null;
// Input points are in pane-local metre coordinates, returned as [x,y,z].
// point(x) maps facade x to its real wall-plane world XY; z0 is opening sill.
// Normal points outward. No dimensions/U-values/shapes are mutated.
// A binary contact cannot distinguish turn and tilt; illustrate an open swing with an ambiguous pose.
function paneLeafPose(p,{point,normal,z0},state,fortschritt=1){
 const op=p?.leaf?.operation,dir=p?.leaf?.direction;
 const source=[[p.left,p.bottom],[p.left+p.width,p.bottom],[p.left+p.width,p.bottom+p.height],[p.left,p.bottom+p.height]];
 const flat=source.map(([x,z])=>[...point(x),z0+z]);
 if(!p.leaf||state?.status!=='valid'||state.open!==true)return {points:flat,moving:false,reference:!!p.leaf&&state?.status!=='valid'};
 if(!leafFinite(p.width)||!leafFinite(p.height)||p.width<=0||p.height<=0)throw Error('Ungültige Feldabmessungen.');
 const sign=dir==='outward'?1:-1,angle=(op==='tilt'?Math.PI/12:Math.PI*.3)*clamp(fortschritt,0,1);
 if(op==='tilt'){
  const points=source.map(([x,z])=>{const h=z-p.bottom,xy=point(x);return [xy[0]+normal[0]*h*Math.sin(angle)*sign,xy[1]+normal[1]*h*Math.sin(angle)*sign,z0+p.bottom+h*Math.cos(angle)];});
  return {points,moving:true,reference:false};
 }
 const hinge=op==='turnLeft'||op==='tiltTurnLeft'?p.left:p.left+p.width,origin=point(hinge);
 const points=source.map(([x,z])=>{const xy=point(x),d=Math.abs(x-hinge);return [origin[0]+(xy[0]-origin[0])*Math.cos(angle)+normal[0]*d*Math.sin(angle)*sign,origin[1]+(xy[1]-origin[1])*Math.cos(angle)+normal[1]*d*Math.sin(angle)*sign,z0+z];});
 return {points,moving:true,reference:false,ambiguous:op.startsWith('tiltTurn')};
}
// Rein schematische 3D-Profiltiefe; keine Material- oder U-Wert-Eingabe und kein geometrischer Messwert.
// Die beiden Rahmenringseiten und die Innen-/Außenkanten bilden ein tatsächliches Volumen.
function fluegelVolumen(p,ecken){
 const kanten=ecken[1].map((x,i)=>x-ecken[0][i]),hoehen=ecken[3].map((x,i)=>x-ecken[0][i]);
 const normal=[kanten[1]*hoehen[2]-kanten[2]*hoehen[1],kanten[2]*hoehen[0]-kanten[0]*hoehen[2],kanten[0]*hoehen[1]-kanten[1]*hoehen[0]],laenge=Math.hypot(...normal);if(laenge<1e-10)return [];
 const rand=Math.min(.035,p.width*.14,p.height*.14),u=rand/p.width,v=rand/p.height,profiltiefe=Math.min(.06,p.width*.2,p.height*.2),glastiefe=Math.min(.018,profiltiefe*.5);
 const punkt=(x,z,t)=>ecken[0].map((wert,i)=>wert+x*kanten[i]+z*hoehen[i]+normal[i]/laenge*t);
 const flaeche=(l,r,b,t,d)=>[punkt(l,b,d),punkt(r,b,d),punkt(r,t,d),punkt(l,t,d)];
 const kante=(a,b,tiefe)=>[punkt(...a,-tiefe/2),punkt(...b,-tiefe/2),punkt(...b,tiefe/2),punkt(...a,tiefe/2)];
 const teile=[],seiten=[['bottom',0,1,0,v,[0,0],[1,0],[u,v],[1-u,v]],['top',0,1,1-v,1,[1,1],[0,1],[1-u,1-v],[u,1-v]],['left',0,u,v,1-v,[0,1],[0,0],[u,1-v],[u,v]],['right',1-u,1,v,1-v,[1,0],[1,1],[1-u,v],[1-u,1-v]]];
 for(const [seite,l,r,b,t,aus1,aus2,in1,in2] of seiten){
  for(const [art,d] of [['front',profiltiefe/2],['back',-profiltiefe/2]])teile.push({teil:'frame',seite,art,points:flaeche(l,r,b,t,d)});
  teile.push({teil:'frame',seite,art:'outer',points:kante(aus1,aus2,profiltiefe)},{teil:'frame',seite,art:'inner',points:kante(in1,in2,profiltiefe)});
 }
 for(const [art,d] of [['front',glastiefe/2],['back',-glastiefe/2]])teile.push({teil:'glass',art,points:flaeche(u,1-u,v,1-v,d)});
 const glasrand=[[u,v],[1-u,v],[1-u,1-v],[u,1-v]];
 for(let i=0;i<4;i++)teile.push({teil:'glass',art:'edge-'+i,points:kante(glasrand[i],glasrand[(i+1)%4],glastiefe)});
 return teile;
}
// Schematisches Profilvolumen für Legacy-Einzelflügel; bestehende Rechteckmaße bleiben erhalten.
function rechteckVolumen(punkte,tiefe){
 const a=punkte[1].map((x,i)=>x-punkte[0][i]),b=punkte[3].map((x,i)=>x-punkte[0][i]),n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...n);if(l<1e-10)return [punkte];
 const links=punkte.map(p=>p.map((x,i)=>x+n[i]/l*tiefe/2)),rechts=punkte.map(p=>p.map((x,i)=>x-n[i]/l*tiefe/2));
 return [links,rechts,...punkte.map((_,i)=>[links[i],links[(i+1)%punkte.length],rechts[(i+1)%punkte.length],rechts[i]])];
}
function assertLeafCanSplit(p){
 if(p?.leaf)throw Error('Beweglichen Flügel zuerst ausdrücklich aufheben; Kontakt darf beim Teilen nicht verdoppelt werden.');
}

function setPaneLeaf(c,index,leaf){
 const panes=c.panes?.map(p=>({...p})),p=panes?.[index];
 if(!p)throw Error('Fensterfeld fehlt.');
 if(leaf===null)delete p.leaf;else p.leaf={...leaf};
 return setWindowPanes(c,panes);
}
const hasPaneLeaves=c=>!!c.panes?.some(p=>p.leaf);

 function opaquePane(p){return p?.kind==='panel';}
 // An aggregate contact identifies a single configured movable sash, but never
 // chooses between fields, fixed glazing or individually assigned leaves.
 function einzelFluegelOperation(c){
  const operation=c.windowWings?.length===1?c.windowWings[0]:null;
  return ['window','balcony'].includes(c.type)&&!hasPaneLeaves(c)&&(c.panes?.length??0)<=1&&!c.panes?.some(opaquePane)&&['turnLeft','turnRight','tilt','tiltTurnLeft','tiltTurnRight'].includes(operation)?operation:null;
 }
 function indivisibleContact(c){return hasPaneLeaves(c)||!!c.windowWings&&!einzelFluegelOperation(c)||((c.panes?.length??0)>1)||!!c.panes?.some(opaquePane);}
 // A valid aggregate contact is not proof of any individual sash position.
 function kontaktFluegelAnzeige(bauteil,offen){return offen?(indivisibleContact(bauteil)?'unknown':'open'):'closed';}
 function setWindowPaneMaterial(c,index,kind,up,panelPsi,modus='legacy'){
  const panes=c.panes?.map(p=>({...p})),p=panes?.[index];
  if(!p||!['glass','panel'].includes(kind))throw Error('Ungültiges Fensterfeld.');
  if(kind==='panel'){
   if(modus==='pauschal'&&up===undefined&&panelPsi===undefined){p.kind='panel';delete p.up;delete p.panelPsi;}
   else{if(!Number.isFinite(up)||up<0||up>20||!Number.isFinite(panelPsi)||panelPsi<0||panelPsi>5)throw Error('Für jede opake Platte Up und Randwert Ψp ausdrücklich eingeben.');Object.assign(p,{kind:'panel',up,panelPsi});}
   delete p.ug;delete p.psi;
  }else{delete p.kind;delete p.up;delete p.panelPsi;}
  return setWindowPanes(c,panes);
 }
 function validateOpeningThermal(c){
 // Optional single- and multi-pane values use the same storage bounds as HA.
 for(const [feld,maximum] of [['glassW',100],['glassH',100],['glassLeft',100],['glassBottom',100],['ug',20],['uf',20],['psi',5]])if(Object.hasOwn(c,feld)&&(!Number.isFinite(c[feld])||c[feld]<0||c[feld]>maximum))throw Error('Ungültiger Fensterwert '+feld+' (0–'+maximum+').');
 if(Object.hasOwn(c,'windowWings')&&(!['window','balcony'].includes(c.type)||!Array.isArray(c.windowWings)||c.windowWings.length<1||c.windowWings.length>3||c.windowWings.some(a=>typeof a!=='string'||!Object.hasOwn(windowOperations,a))))throw Error('Ungültige Fensterflügel.');
 if(Object.hasOwn(c,'shutterVariant')&&(c.type!=='shutter'||typeof c.shutterVariant!=='string'||!Object.hasOwn(shutterVariants,c.shutterVariant)))throw Error('Ungültige Rollladenkasten-Bauart.');
 if(Object.hasOwn(c,'shutterDepth')&&(c.type!=='shutter'||!['aufsatz','vorbau'].includes(c.shutterVariant)||!Number.isFinite(c.shutterDepth)||c.shutterDepth<.01||c.shutterDepth>.8))throw Error('Montagetiefe des Rollladenkastens: 1–80 cm; nur Aufsatz oder Vorbau.');
 if(c.panes!==undefined){
  if(!['window','balcony'].includes(c.type)||!Array.isArray(c.panes)||c.panes.length<1||c.panes.length>24)throw Error('Ungültige Mehrscheiben-Fensterdaten.');
  for(const [i,p] of c.panes.entries()){
   if(!p||![p.left,p.bottom,p.width,p.height].every(Number.isFinite)||p.left<0||p.bottom<0||p.width<.01-1e-8||p.height<.01-1e-8||p.left+p.width>c.width+1e-8||p.bottom+p.height>c.height+1e-8||p.ug!==undefined&&(!Number.isFinite(p.ug)||p.ug<0||p.ug>20)||p.psi!==undefined&&(!Number.isFinite(p.psi)||p.psi<0||p.psi>5))throw Error('Glasfläche '+(i+1)+' muss vollständig im Fenster liegen (mind. 1 cm).');
   if(opaquePane(p)){if((Object.hasOwn(p,'up')&&(!Number.isFinite(p.up)||p.up<0||p.up>20))||(Object.hasOwn(p,'panelPsi')&&(!Number.isFinite(p.panelPsi)||p.panelPsi<0||p.panelPsi>5))||Object.hasOwn(p,'ug')||Object.hasOwn(p,'psi'))throw Error('Opake Platte benötigt eigene Up- und Ψp-Werte, keine Glaswerte.');}
   else if(Object.hasOwn(p,'kind')||Object.hasOwn(p,'up')||Object.hasOwn(p,'panelPsi'))throw Error('Ungültiges Feldmaterial.');
   for(const a of c.panes.slice(0,i)){
    const x=Math.min(p.left+p.width,a.left+a.width)-Math.max(p.left,a.left),z=Math.min(p.bottom+p.height,a.bottom+a.height)-Math.max(p.bottom,a.bottom);
    if(x>1e-8&&z>-.001+1e-8||z>1e-8&&x>-.001+1e-8)throw Error('Glasflächen überschneiden sich oder Pfosten/Sprosse schmaler als 1 mm.');
   }
  }
 }
 validatePaneLeaves(c);
 if(c.shutterThermal!==undefined){
  const t=c.shutterThermal;
  if(c.type!=='shutter'||!t||![t.rMaterial,t.rsi,t.rse].every(x=>Number.isFinite(x)&&x>=0&&x<=100)||t.rMaterial+t.rsi+t.rse<.05)throw Error('Ungültiger Wärmewiderstand des Rollladenkastens (R gesamt ≥ 0,05 m²K/W).');
 }
 return true;
 }
 function windowBreakdown(c){
  const A=c.width*c.height;if(!['window','balcony'].includes(c.type)||!Number.isFinite(A)||A<=0)return null;
  validateOpeningThermal(c);
  let panes=c.panes;
  if(panes===undefined&&[c.glassW,c.glassH,c.ug,c.uf,c.psi].every(Number.isFinite)&&c.glassW>0&&c.glassH>0&&c.glassW<=c.width&&c.glassH<=c.height){
   const f=windowGeometry(c);panes=[{left:f.left,bottom:f.bottom,width:f.gw,height:f.gh}];
  }else if(panes===undefined)return null;
  const perPane=panes.map(p=>{const area=p.width*p.height,length=2*(p.width+p.height);
   if(opaquePane(p))return {...p,area,length,hGlass:0,hPanel:area*p.up,hEdge:length*p.panelPsi};
   const ug=p.ug??c.ug,psi=p.psi??c.psi;return {...p,area,length,ug,psi,hGlass:area*ug,hPanel:0,hEdge:length*psi};});
  const Ag=perPane.reduce((s,p)=>s+(opaquePane(p)?0:p.area),0),Ap=perPane.reduce((s,p)=>s+(opaquePane(p)?p.area:0),0),Af=Math.max(0,A-Ag-Ap),hGlass=perPane.reduce((s,p)=>s+p.hGlass,0),hPanel=perPane.reduce((s,p)=>s+p.hPanel,0),hEdge=perPane.reduce((s,p)=>s+p.hEdge,0),hFrame=Af<=1e-8?0:Af*c.uf,U=(hGlass+hPanel+hFrame+hEdge)/A;
  return {A,Ag,Ap,Af,hGlass,hPanel,hFrame,hEdge,length:perPane.reduce((s,p)=>s+p.length,0),panes:perPane,U:Number.isFinite(U)?U:null};
 }
 /** Distinguish frame/glass inputs, a complete physical Uw, and a known scalar.
  * A positive partial sum is never a fully reviewed window coefficient. */
 function fensterThermoStatus(c,modus="legacy",detailLesen=windowBreakdown){
  if(!["legacy","pauschal","detail"].includes(modus))throw Error("Unbekannte Fenster-Wertmethode.");
  const positiv=v=>Number.isFinite(v)&&v>0,rand=v=>Number.isFinite(v)&&v>=0,fehlend=[],pauschal=positiv(c.u)?c.u:null;
  if(!['window','balcony'].includes(c.type))return {quelle:pauschal===null?'offen':'pauschal',uw:pauschal,fehlend,freigabefaehig:pauschal!==null,detail:null};
  if(modus==='pauschal')return {quelle:pauschal===null?'offen':'pauschal',uw:pauschal,fehlend:pauschal===null?['Uw']:[],freigabefaehig:pauschal!==null,detail:null};
  let detail=null;try{detail=detailLesen(c);}catch{fehlend.push('Glas-/Feldgeometrie prüfen');return {quelle:'detail-offen',uw:null,fehlend,freigabefaehig:false,detail:null};}
  if(detail){
   if(detail.Af>1e-8&&!positiv(c.uf))fehlend.push('Uf');
   for(const [index,pane] of detail.panes.entries())if(opaquePane(pane)){if(!positiv(pane.up))fehlend.push('Up Platte '+(index+1));if(!rand(pane.panelPsi))fehlend.push('Ψ Platte '+(index+1));}else{if(!positiv(pane.ug))fehlend.push('Ug Glasfeld '+(index+1));if(!rand(pane.psi))fehlend.push('Ψ Glasfeld '+(index+1));}
   const vollstaendig=!fehlend.length&&positiv(detail.U);return {quelle:vollstaendig?'detail':'detail-offen',uw:vollstaendig?detail.U:null,fehlend,freigabefaehig:vollstaendig,detail};
  }
  if(!c.panes){if(!positiv(c.glassW)||c.glassW>c.width)fehlend.push('Glasbreite');if(!positiv(c.glassH)||c.glassH>c.height)fehlend.push('Glashöhe');}
  if(!positiv(c.ug))fehlend.push('Ug');if(!positiv(c.uf))fehlend.push('Uf');if(!rand(c.psi))fehlend.push('Ψ Glasrand');
  // Legacy scalar mode remains intact for geometry-only windows; an actual
  // incomplete thermal detail model must not masquerade as an independent Uw.
  const detailAngefangen=Number.isFinite(c.glassW)&&Number.isFinite(c.glassH)&&['ug','uf','psi'].some(k=>Object.hasOwn(c,k));
  if(modus==='detail'||c.panes||detailAngefangen)return {quelle:'detail-offen',uw:null,fehlend,freigabefaehig:false,detail:null};
  return {quelle:pauschal===null?'offen':'pauschal',uw:pauschal,fehlend,freigabefaehig:pauschal!==null&&!c.panes,detail:null};
 }
 function setWindowPanes(c,panes){
  const next={...c,panes:panes.map(p=>({...p}))};validateOpeningThermal(next);Object.assign(c,next);return c;
 }
 function enableWindowPanes(c){
  if(c.panes)return c;const f=windowGeometry(c);return setWindowPanes(c,[{left:f.left,bottom:f.bottom,width:f.gw,height:f.gh}]);
 }
 function disableWindowPanes(c,modus='legacy'){
  if(!c.panes)return c;if(hasPaneLeaves(c))throw Error('Bewegliche Flügel zuerst ausdrücklich aufheben.');if(modus==='legacy'){const b=fensterThermoStatus(c);if(b.quelle==='detail')c.u=b.uw;else if(!Number.isFinite(c.u)||c.u<0)c.u=0;}for(const k of ['panes','glassW','glassH','glassLeft','glassBottom'])delete c[k];return c;
 }
 function splitWindowPane(c,index,axis,bar=.06){
  const panes=c.panes?.map(p=>({...p})),p=panes?.[index];if(!p||!['x','z'].includes(axis)||!Number.isFinite(bar)||bar<.001)throw Error('Ungültige Teilung / Pfostenbreite.');
  assertLeafCanSplit(p);
  const size=axis==='x'?'width':'height',pos=axis==='x'?'left':'bottom',half=(p[size]-bar)/2;if(half<.01)throw Error('Scheibe zu klein für diese Teilung.');
  panes.splice(index,1,{...p,[size]:half},{...p,[pos]:p[pos]+half+bar,[size]:half});return setWindowPanes(c,panes);
 }
 // A new split adopts existing profile widths on the same axis. If none are known,
 // a clearly provisional 6 cm profile is used, not a measured value.
 function windowAutoBar(c,index,axis){
  const p=c.panes?.[index],size=axis==='x'?'width':'height';if(!p||!['x','z'].includes(axis))throw Error('Ungültige Teilung.');
  const bars=windowMullions(c).filter(m=>m.axis===axis).map(m=>m.hi-m.lo).sort((a,b)=>a-b),mid=Math.floor(bars.length/2),raw=bars.length?(bars.length%2?bars[mid]:(bars[mid-1]+bars[mid])/2):.06;
  if(p[size]<.021)throw Error('Feld zu klein für eine Teilung.');return {width:Math.min(raw,p[size]-.02),inferred:bars.length>0};
 }
 // Shared profiles are the actual free gap between adjacent fields.
 function windowMullions(c){
  if(!c.panes||!['window','balcony'].includes(c.type))return [];
  const out=[],eps=1e-8,panes=c.panes;
  for(const axis of ['x','z']){
   const pos=axis==='x'?'left':'bottom',size=axis==='x'?'width':'height',across=axis==='x'?'bottom':'left',span=axis==='x'?'height':'width';
   for(let a=0;a<panes.length;a++)for(let b=0;b<panes.length;b++){
    if(a===b)continue;const p=panes[a],q=panes[b],lo=p[pos]+p[size],hi=q[pos],start=p[across],end=start+p[span];
    if(hi-lo<.001-eps||Math.abs(q[across]-start)>eps||Math.abs(q[span]-p[span])>eps)continue;
    if(panes.some((v,i)=>i!==a&&i!==b&&Math.min(hi,v[pos]+v[size])-Math.max(lo,v[pos])>eps&&Math.min(end,v[across]+v[span])-Math.max(start,v[across])>eps))continue;
    out.push({id:axis+'-'+a+'-'+b,axis,a,b,lo,hi,start,end});
   }
   // A continuous T-junction is movable only as a single profile. Build connected
   // groups on the same pair of edges, with complete equal outer extent on both sides.
   const edges=new Map();for(let a=0;a<panes.length;a++)for(let b=0;b<panes.length;b++){
    const p=panes[a],q=panes[b],lo=p[pos]+p[size],hi=q[pos];if(a===b||hi-lo<.001-eps||Math.min(p[across]+p[span],q[across]+q[span])-Math.max(p[across],q[across])<=eps)continue;
    const k=lo.toFixed(8)+'|'+hi.toFixed(8);if(!edges.has(k))edges.set(k,{lo,hi,pairs:[]});edges.get(k).pairs.push([a,b]);
   }
   for(const {lo,hi,pairs} of edges.values()){
    const pending=pairs.slice();while(pending.length){const [a,b]=pending.pop(),as=new Set([a]),bs=new Set([b]);let changed=true;while(changed){changed=false;for(let i=pending.length-1;i>=0;i--){const [x,y]=pending[i];if(as.has(x)||bs.has(y)){as.add(x);bs.add(y);pending.splice(i,1);changed=true;}}}
     if(as.size===1&&bs.size===1)continue;
     const aa=[...as].sort((a,b)=>a-b),bb=[...bs].sort((a,b)=>a-b),ext=ids=>[Math.min(...ids.map(i=>panes[i][across])),Math.max(...ids.map(i=>panes[i][across]+panes[i][span]))],left=ext(aa),right=ext(bb),start=left[0],end=left[1];
     if(Math.abs(start-right[0])>eps||Math.abs(end-right[1])>eps)continue;
     if(panes.some((v,i)=>!as.has(i)&&!bs.has(i)&&Math.min(hi,v[pos]+v[size])-Math.max(lo,v[pos])>eps&&Math.min(end,v[across]+v[span])-Math.max(start,v[across])>eps))continue;
     out.push({id:axis+'-junction-'+aa.join('_')+'-'+bb.join('_'),axis,a:aa[0],b:bb[0],as:aa,bs:bb,lo,hi,start,end});
    }
   }
  }return out;
 }
 function moveWindowMullion(c,id,displacement){
  const m=windowMullions(c).find(x=>x.id===id);
  if(!m||!Number.isFinite(displacement))throw Error('Dieser Steg ist nicht einzeln verschiebbar.');
  const pos=m.axis==='x'?'left':'bottom',size=m.axis==='x'?'width':'height',panes=c.panes.map(p=>({...p})),as=m.as??[m.a],bs=m.bs??[m.b];
  // Clamp movement on the 1 cm grid, without rounding away an imported profile width or untouched outer edge.
  const lo=Math.max(...as.map(i=>Math.ceil((.01-panes[i][size])*100-1e-7))),hi=Math.min(...bs.map(i=>Math.floor((panes[i][size]-.01)*100+1e-7))),steps=clamp(Math.round(displacement*100),lo,hi),delta=steps/100;
  if(delta===0)return 0;
  for(const i of as)panes[i][size]+=delta;for(const i of bs){panes[i][pos]+=delta;panes[i][size]-=delta;}setWindowPanes(c,panes);return delta;
 }
 // Numeric field dimensions are edited directly; a true shared profile stays constant.
 function editPaneDimension(c,index,key,value,{moveProfile=true}={}){
  const p=c.panes?.[index];if(!p||!['left','bottom','width','height'].includes(key)||!Number.isFinite(value))throw Error('Ungültiges Feldmaß.');
  const axis=key==='width'?'x':key==='height'?'z':null;
  const shared=moveProfile&&axis?windowMullions(c).filter(m=>m.axis===axis&&(m.as??[m.a]).includes(index)):[];
  if(shared.length===1){const next={...c,panes:c.panes.map(x=>({...x}))},delta=value-p[key];moveWindowMullion(next,shared[0].id,delta);if(Math.abs(next.panes[index][key]-value)>.00501)throw Error('Das Maß überschreitet die verfügbare Profilbewegung.');return setWindowPanes(c,next.panes);}
  const next=c.panes.map(q=>({...q}));next[index][key]=value;return setWindowPanes(c,next);
 }
 function resizeWindowPanes(c,old){
  if(!old.panes)return c;
  const x0=Math.min(...old.panes.map(p=>p.left)),z0=Math.min(...old.panes.map(p=>p.bottom)),x1=Math.max(...old.panes.map(p=>p.left+p.width)),z1=Math.max(...old.panes.map(p=>p.bottom+p.height));
  const sx=(c.width-(old.width-x1)-x0)/(x1-x0),sz=(c.height-(old.height-z1)-z0)/(z1-z0);
  if(sx<=0||sz<=0)throw Error('Fenstermaß zu klein für den bisherigen Außenrahmen.');
  return setWindowPanes(c,old.panes.map(p=>({...p,left:x0+(p.left-x0)*sx,bottom:z0+(p.bottom-z0)*sz,width:p.width*sx,height:p.height*sz})));
 }
 function shutterBreakdown(c){if(c.type!=='shutter'||!c.shutterThermal)return null;validateOpeningThermal(c);const t=c.shutterThermal,R=t.rMaterial+t.rsi+t.rse;return {...t,R,U:1/R};}
 function setShutterThermal(c,values){
  const next={...c,shutterThermal:{...values}};validateOpeningThermal(next);Object.assign(c,next);return c;
 }
 function enableShutterThermal(c){if(!Number.isFinite(c.u)||c.u<=0||1/c.u<.17-1e-9)throw Error('Pauschal-U passt nicht zum Widerstandsmodell mit Rsi 0,13 und Rse 0,04; Herstellerwert beibehalten oder einen passenden Startwert wählen.');return setShutterThermal(c,{rMaterial:Math.max(0,1/c.u-.17),rsi:.13,rse:.04});}
 function disableShutterThermal(c){if(c.shutterThermal){c.u=shutterBreakdown(c).U;delete c.shutterThermal;}return c;}
 function uw(c,modus="legacy",detailLesen=windowBreakdown){if(["window","balcony"].includes(c.type)){if(modus!=="legacy")return fensterThermoStatus(c,modus,detailLesen).uw;const detail=detailLesen(c);return fensterThermoStatus(c,modus,()=>detail).uw;}return shutterBreakdown(c)?.U??c.u;}
 // Logical thermal reference zones are not geometrical rooms. Each room surface
 // assigned to a zone contributes its (net, optionally split) area*U to the balance.
 const thermalZoneTypes={attic:'Dachboden',cellar:'Keller',stairwell:'Treppenhaus',other:'Sonstiger unbeheizter Bereich'};
 const thermalZone=(model,id)=>(model.thermalZones??[]).find(z=>z.id===id);
 const thermalRange=(n,lo,hi)=>Number.isFinite(n)&&n>=lo&&n<=hi;
 const patchRect=p=>[p.x,p.y,p.width,p.height];
 const patchArea=p=>p.width*p.height;
 const rectIntersection=(a,b)=>Math.max(0,Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]))*Math.max(0,Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]));
 function patchCoverage(g,p){const a=[g.bbox[0]+p.x,g.bbox[1]+p.y,p.width,p.height],corners=[[a[0],a[1]],[a[0]+a[2],a[1]],[a[0]+a[2],a[1]+a[3]],[a[0],a[1]+a[3]]];return g.polygon?g.triangles.reduce((sum,t)=>sum+polygonsIntersection(t,corners),0):g.cells.reduce((sum,c)=>sum+rectIntersection(c,a),0);}
 function checkPatchList(list,g,r,w=null){
  if(list===undefined)return; if(!Array.isArray(list)||list.length>30)throw Error('Maximal 30 Dämm-Teilflächen pro Bauteil.');
  for(let i=0;i<list.length;i++){const p=list[i];if(!p||typeof p.name!=='string'||p.name.length>100||!thermalRange(p.x,0,2000)||!thermalRange(p.y,0,2000)||!thermalRange(p.width,.01,2000)||!thermalRange(p.height,.01,2000)||!thermalRange(p.u,0,20))throw Error('Ungültige Dämm-Teilfläche.');
   if(w?(p.x+p.width>w.len+1e-6||p.y+p.height>r.h+1e-6):Math.abs(patchCoverage(g,p)-patchArea(p))>1e-5)throw Error('Dämm-Teilfläche liegt außerhalb des Bauteils. Abmessungen anpassen oder Teilfläche entfernen.');
   if(list.slice(0,i).some(q=>rectIntersection(patchRect(p),patchRect(q))>1e-8))throw Error('Dämm-Teilflächen dürfen sich nicht überlappen.');
  }
 }
 function assertThermalAreas(model){
  const zones=model.thermalZones??[];if(!Array.isArray(zones)||zones.length>30)throw Error('Maximal 30 thermische Referenzbereiche.');
  const ids=new Set(model.rooms.map(r=>r.id).concat(model.components.map(c=>c.id)));
  for(const z of zones){if(!z||typeof z.id!=='string'||!/^ref-[a-zA-Z0-9_-]{1,76}$/.test(z.id)||ids.has(z.id)||typeof z.name!=='string'||!z.name.trim()||z.name.length>100||!Object.hasOwn(thermalZoneTypes,z.kind)||!['fixed','sensor','balance'].includes(z.mode)||!(z.temp===null||thermalRange(z.temp,-60,70))||!(z.actual===null||thermalRange(z.actual,-60,70))||!(z.outdoorH===null||thermalRange(z.outdoorH,0,100000))||typeof z.sensor!=='string'||(z.sensor&&(!/^sensor\.[a-z0-9_]+$/.test(z.sensor)||z.sensor.startsWith('sensor.thermobuilder_'))))throw Error('Ungültiger thermischer Referenzbereich.');ids.add(z.id);}
  for(const r of model.rooms){const g=geometry(r);
   for(const [key,list] of [['ceilRef',r.ceilPatches],['floorRef',r.floorPatches]]){if(r[key]!==undefined&&r[key]!==''&&!(r[key]==='outside'&&model.version>=11)&&!thermalZone(model,r[key]))throw Error('Thermischer Referenzbereich fehlt.');if(isSpecial(r)&&(r[key]||list?.length))throw Error('Decken-/Boden-Teilflächen nur in beheizten Räumen.');checkPatchList(list,g,r);}
   for(const [id,p] of Object.entries(r.walls)){if(String(p.boundary).startsWith('ref-')&&!thermalZone(model,p.boundary))throw Error('Thermischer Referenzbereich fehlt.');if(p.patches===undefined)continue;const w=g.walls.find(a=>a.id===id);if(!w)throw Error('Dämm-Teilfläche hat keine gültige Wand.');checkPatchList(p.patches,g,r,w);if(p.patches.length&&wallSections(model,r,w).some(s=>s.contact))throw Error('Dämm-Teilflächen an gemeinsamen Wänden zuerst entfernen. Gegenseitige Dämmzuordnung ist noch nicht möglich.');}
  }
 }

 // Wall patch offsets are defined from the wall's local origin. A translation
 // is safe; an edited/merged/split contour requires explicit patch reassignment.
 function assertThermalAreaEdits(model,prior){
  for(const old of prior.rooms){const r=model.rooms.find(a=>a.id===old.id);if(!r||!Object.values(old.walls).some(p=>p.patches?.length))continue;
   const signature=a=>{const g=geometry(a),dx=g.bbox[0],dy=g.bbox[1];return JSON.stringify(g.walls.map(w=>[w.id,w.a.map((x,i)=>round(x-(i?dy:dx),6)),w.b.map((x,i)=>round(x-(i?dy:dx),6))]));};
   if(signature(r)!==signature(old))throw Error('Wandkontur mit Dämm-Teilflächen: Teilflächen vor Geometrieänderung entfernen.');
  }
 }
 function thermalZoneUses(model,id){return model.rooms.filter(r=>r.ceilRef===id||r.floorRef===id||Object.values(r.walls).some(p=>p.boundary===id));}
 // Split a surface into the residual base area and non-overlapping patches.
 // Openings are subtracted from the patch rectangles, never added to opaque area.
 function thermalDetails(base,patches,holes,T,invalid=false){
  const strom=(flaeche,uwert,referenz,fehler)=>fehler||!Number.isFinite(flaeche)||flaeche<0?null:flaeche<=1e-8?0:![uwert,T,referenz].every(Number.isFinite)?null:flaeche*uwert*(T-referenz);
  if(!patches?.length)return [{...base,q:strom(base.area,base.u,base.ref,invalid)}];
  const parts=patches.map((p,i)=>{const A=Math.max(0,patchArea(p)-holes.reduce((sum,h)=>sum+rectIntersection(patchRect(p),h),0));return {...base,id:base.id+'-patch-'+i,name:base.name+' · '+(p.name||'Teilfläche '+(i+1)),area:A,u:p.u,patch:p};});
  const residual=base.area-parts.reduce((a,p)=>a+p.area,0);
  return [{...base,name:base.name+' · Restfläche',area:Math.max(0,residual)},...parts].map(p=>({...p,q:strom(p.area,p.u,p.ref,invalid||residual< -1e-6)}));
 }
 function referenceTemperatures(model,mode,live){
  const zones=model.thermalZones??[],design=mode==='design',actual=mode==='live',outside=design?model.outside:actual?live.outside:model.currentOutside,values=Object.create(null),balanced=zones.filter(z=>z.mode==='balance');
  for(const z of zones)values[z.id]=z.mode==='balance'?0:(!design&&actual&&z.mode==='sensor'?(z.sensor&&thermalRange(live.temps?.[z.id],-60,70)?live.temps[z.id]:null):design?z.temp:z.actual);
  if(!balanced.length)return values;
  // A provisional zero reference lets the existing transparent area/U accounting
  // produce conductances once without duplicating opening or partial-wall logic.
  const provisional=calc(model,mode,live,values);
  for(const z of balanced){let H=z.outdoorH,S=0,invalid=!thermalRange(H,0,100000);
   if(H>0){if(!Number.isFinite(outside))invalid=true;else S=H*outside;}
   for(const rr of provisional.rooms)for(const d of rr.details)if(d.refZone===z.id){if(d.area<=1e-8&&d.q===0)continue;const h=d.area*d.u;if(!Number.isFinite(h)||!Number.isFinite(d.q)){invalid=true;continue;}H+=h;S+=h*rr.T;}
   const T=S/H;values[z.id]=!invalid&&H>0&&thermalRange(T,-80,80)?T:null;
  }return values;
 }
 // B16 - explicit independent outdoor-air paths; the legacy aggregate is never added.
 function validateVentilation(r){
  if(!Object.hasOwn(r,'ventilation'))return;
  const cfg=r.ventilation;
  const profile=p=>p&&typeof p==='object'&&!Array.isArray(p)&&[['infiltration',0,50],['window',0,50],['mechanicalFlow',0,50000],['recovery',0,100]].every(([k,lo,hi])=>Number.isFinite(p[k])&&p[k]>=lo&&p[k]<=hi);
  if(!cfg||typeof cfg!=='object'||Array.isArray(cfg)||!profile(cfg.design)||Object.hasOwn(cfg,'actual')&&!profile(cfg.actual))throw Error('Ungültige detaillierte Lüftungswerte.');
 }
 function ventilationDetails(r,volume,T,outside,design=true){
  const valid=(...x)=>x.every(Number.isFinite),loss=(flow,eta=0)=>{const effektiv=flow*(1-eta/100);return !valid(effektiv)?null:effektiv===0?0:valid(T,outside)?0.34*flow*(1-eta/100)*(T-outside):null;};
  if(!Object.hasOwn(r,'ventilation'))return [{id:'air',name:'Lüftung',area:volume,u:null,ref:outside,q:valid(volume,r.air)?loss(volume*r.air):null}];
  try{validateVentilation(r);}catch{return [{id:'air',name:'Lüftung – ungültige Daten',area:volume,u:null,ref:outside,q:null}];}
  const p=design?r.ventilation.design:r.ventilation.actual??r.ventilation.design;
  const rows=[
   ['air_infiltration','Infiltration ('+fmt(p.infiltration,2)+' 1/h)',volume*p.infiltration,0],
   ['air_window','Fensterlüftung (zeitgemittelt '+fmt(p.window,2)+' 1/h)',volume*p.window,0],
   ['air_mechanical','Mechanische Lüftung (WRG '+fmt(p.recovery,1)+' %)',p.mechanicalFlow,p.recovery]
  ];
  return rows.map(([id,name,flow,eta])=>({id,name,area:flow,unit:'m³/h',u:null,ref:outside,q:loss(flow,eta),effectiveFlow:flow*(1-eta/100)}));
 }
 // Format 10 proposal: explicit room-level physical/thermal review. Stable machine-readable issue ids
 // are shared with HA's Python model. These are engineering input checks, not a norm certificate.
 // Room review is an explicit opt-in lock. Only planning fields are compared; sensors, names and
 // live values never enter a lock signature. Changes to a shared physical opening/wall count too.
 function roomReviewShape(model,r,scope,kontext=berechnungsKontext(model)){
  const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]]));
  const keyed=(o,keys)=>Object.entries(o??{}).map(([id,v])=>[id,pick(v,keys)]).filter(([,v])=>Object.keys(v).length).sort((a,b)=>a[0].localeCompare(b[0]));
  const ordered=list=>list.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  const g=kontext.geometrie(r),components=bauteileLesen(model,r,null,kontext).slice().sort((a,b)=>a.id.localeCompare(b.id));
  // Format 12: compare owned inputs, not derived geometry/area in another module.
  // Shared contacts still protect the actual foreign object/reference inputs.
  if(usesObjectReview(r)&&(scope==='objects'||scope==='thermal')){
   const objektKeys=['id','type','wall','offset','width','height','sill','confirmed','visualDepth','visualWallOffset','doorMount','hinge','openDirection','shutterVariant','shutterDepth','glassW','glassH','glassLeft','glassBottom','windowWings','thermostatMount','radiatorKind','distanceConstraints','groupId','groupLocked','groupDetached','groupWidthConstraint'];
   const thermoKeys=['id','u','ug','uf','psi','uConstruction','shutterThermal','qn','n','radiatorNominalConfirmed','radiatorReference','badheizkoerperReferenz','fanCurve','hydraulic'];
   const objekt=c=>({...pick(c,objektKeys),panes:c.panes?.map(p=>({...pick(p,['left','bottom','width','height','kind']),leaf:p.leaf?pick(p.leaf,['id','role','operation','direction']):null}))??null});
   const thermo=c=>({...pick(c,thermoKeys),...fensterWertSignatur(model,c),panes:c.panes?.map(p=>pick(p,['kind','ug','psi','up','panelPsi']))??null});
   const gegenObjekte=new Map(),gegenThermo=new Map(),kontaktDaten=new Map();
   for(const w of g.walls)for(const abschnitt of wallSections(model,r,w,kontext)){
    const kontakt=abschnitt.contact;if(!kontakt)continue;
    const gegner=kontakt.r,gegenwand=kontakt.w;
    const eigenschaften=gegner.walls?.[gegenwand.id]??{};
    const daten=[gegner.id,gegner.temp??null,pick(eigenschaften,['u','boundary','neighborT','uConstruction','patches','wallGroup','uProvenance','uThicknessLinked','uMaterialGroup'])];
    kontaktDaten.set(JSON.stringify(daten),daten);
    for(const c of bauteileLesen(model,gegner,gegenwand,kontext).filter(c=>heatOpening(c)&&Math.min(abschnitt.hi,gegenwand.lo+c.offset+c.width)-Math.max(abschnitt.lo,gegenwand.lo+c.offset)>.0005&&Math.min(abschnitt.z1,c.sill+c.height)-Math.max(abschnitt.z0,c.sill)>.0005)){
     const objektDaten=objekt(c);delete objektDaten.wall;delete objektDaten.offset;
     // Physical position on the common wall survives a harmless segment-ID remap.
     objektDaten.position=[gegenwand.lo+c.offset,gegenwand.lo+c.offset+c.width];gegenObjekte.set(c.id,objektDaten);gegenThermo.set(c.id,thermo(c));
    }
   }
   if(scope==='objects')return {components:components.map(objekt),sharedOpenings:ordered([...gegenObjekte.values()])};
   const referenceIds=[...new Set([r.ceilRef,r.floorRef,...g.walls.map(w=>wallProps(model,r,w,kontext).boundary)].filter(Boolean))].sort();
   const references=referenceIds.map(id=>[id,pick((!festeWandGrenze(id)?model.rooms.find(x=>x.id===id):null)??(model.thermalZones??[]).find(x=>x.id===id)??{},['temp','kind','zoneTempConfirmed','mode'])]);
   return {references,gruppenMaterial:wandgruppenMaterialSignatur(model,r,g,kontext),noRadiator:r.review?.noRadiator===true,designOutside:model.outside,room:pick(r,['temp','air','ventilation','ceilU','ceilT','ceilRef','ceilConstruction','ceilPatches','floorU','floorT','floorRef','floorConstruction','floorPatches']),walls:keyed(r.walls,['u','boundary','neighborT','uConstruction','patches','wallGroup','uProvenance','uThicknessLinked','uMaterialGroup']),sharedContacts:ordered([...kontaktDaten.values()]),sharedOpenings:ordered([...gegenThermo.values()]),components:components.map(thermo)};
  }
  const boundaries=g.walls.map(w=>[w.id,wallSections(model,r,w,kontext).map(q=>{
   const contact=q.contact;
   const objectKeys=['id','type','wall','offset','width','height','sill','confirmed','visualDepth','visualWallOffset','doorMount','hinge','openDirection','shutterVariant','shutterDepth','glassW','glassH','glassLeft','glassBottom','windowWings'];
   const physical=(rr,ww)=>bauteileLesen(model,rr,ww,kontext).filter(heatOpening).map(c=>[c.id,c.type,Math.max(q.lo,ww.lo+c.offset),Math.min(q.hi,ww.lo+c.offset+c.width),Math.max(q.z0,c.sill),Math.min(q.z1,c.sill+c.height)]).filter(x=>x[3]-x[2]>.0005&&x[5]-x[4]>.0005);
   const base=[q.lo,q.hi,q.z0,q.z1,contact?[contact.r.id,contact.gap,thickness(contact.r,contact.w)]:null];
   if(scope==='geometryOnly')return base;
   if(scope==='objects'){const other=contact?bauteileLesen(model,contact.r,contact.w,kontext).filter(c=>heatOpening(c)&&physical(contact.r,contact.w).some(x=>x[0]===c.id)).map(c=>({...pick(c,objectKeys.filter(key=>!['wall','offset'].includes(key))),position:[contact.w.lo+c.offset,contact.w.lo+c.offset+c.width],panes:c.panes?.map(p=>({...pick(p,['left','bottom','width','height','kind']),leaf:p.leaf?pick(p.leaf,['id','role','operation','direction']):null}))??null})):[];return [...base,ordered([...physical(r,w),...(contact?physical(contact.r,contact.w):[])]),ordered(other)];}
   return scope==='geometry'?[...base,ordered([...physical(r,w),...(contact?physical(contact.r,contact.w):[])])]: [q.lo,q.hi,q.z0,q.z1,q.u??null,contact?.r.walls?.[contact.w.id]?.u??null,contact?.r.temp??null,ordered(sectionOpenings(model,r,w,q,false,kontext).openings.map(c=>[c.id,c.area,bauteilUwert(model,c.source,kontext),...Object.values(fensterWertSignatur(model,c))]))];
  })]);
  if(scope==='geometryOnly')return {room:pick(r,['points','rects','h','kind','confirmed']),walls:keyed(r.walls,['thickness']),boundaries};
  if(scope==='geometry'||scope==='objects')return {room:pick(r,['points','rects','h','kind',...(scope==='geometry'?['confirmed']:[])]),walls:keyed(r.walls,['thickness']),boundaries,components:components.map(c=>({...pick(c,['id','type','wall','offset','width','height','sill','confirmed','visualDepth','visualWallOffset','doorMount','hinge','openDirection','shutterVariant','shutterDepth','glassW','glassH','glassLeft','glassBottom','windowWings',...(scope==='objects'?['thermostatMount','radiatorKind','distanceConstraints','groupId','groupLocked','groupDetached','groupWidthConstraint']:[])]),panes:c.panes?.map(p=>({...pick(p,['left','bottom','width','height','kind']),leaf:p.leaf?pick(p.leaf,['id','role','operation','direction']):null}))??null}))};
  const referenceIds=[...new Set([r.ceilRef,r.floorRef,...g.walls.map(w=>wallProps(model,r,w,kontext).boundary)].filter(Boolean))].sort(),references=referenceIds.map(id=>[id,pick((!festeWandGrenze(id)?model.rooms.find(x=>x.id===id):null)??(model.thermalZones??[]).find(x=>x.id===id)??{},['temp','kind','zoneTempConfirmed','mode'])]);
  return {references,gruppenMaterial:wandgruppenMaterialSignatur(model,r,g,kontext),noRadiator:r.review?.noRadiator===true,designOutside:model.outside,room:pick(r,['temp','air','ventilation','ceilU','ceilT','ceilRef','ceilConstruction','ceilPatches','floorU','floorT','floorRef','floorConstruction','floorPatches']),walls:keyed(r.walls,['u','boundary','neighborT','uConstruction','patches','wallGroup','uProvenance','uThicknessLinked','uMaterialGroup']),boundaries,components:components.map(c=>({...pick(c,['id','u','ug','uf','psi','glassW','glassH','glassLeft','glassBottom','uConstruction','shutterThermal','qn','n','radiatorNominalConfirmed','radiatorReference','badheizkoerperReferenz','fanCurve','hydraulic']),...fensterWertSignatur(model,c),panes:c.panes?.map(p=>pick(p,['kind','ug','psi','up','panelPsi']))??null}))};
 }
 function validateRoomReview(r,version){if(!Object.hasOwn(r,'review'))return true;const v=r.review;if(version<10||!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!['geometry','objects','thermal','noRadiator'].includes(k))||Object.hasOwn(v,'noRadiator')&&typeof v.noRadiator!=='boolean'||typeof v.geometry!=='boolean'||typeof v.thermal!=='boolean'||!Object.hasOwn(v,'objects')&&v.thermal&&!v.geometry||Object.hasOwn(v,'objects')&&(version<12||typeof v.objects!=='boolean'))throw Error('Ungültige Raumfreigabe / Projektformat.');return true;}
 const usesObjectReview=r=>!!r.review&&Object.hasOwn(r.review,'objects');
 function roomGeometryIssues(model,r,legacy=false,knownIssues=null,kontext=null){
  kontext??=berechnungsKontext(model);
  const codes=new Set(['room-geometry-unconfirmed','room-geometry-invalid','shared-wall-symbolic-gap','reference-room',...(legacy?['opening-geometry-unconfirmed','opening-geometry-invalid','wall-geometry-conflict']:[])]);
  const issues=(knownIssues??roomThermalIssues(model,r,kontext)).filter(i=>codes.has(i.code));
  if(!legacy)for(const w of (kontext?kontext.geometrie(r):geometry(r)).walls)if(wallSections(model,r,w,kontext).some(q=>q.geometryConflict))issues.push({code:'wall-geometry-conflict',id:w.id});
  return issues;
 }
 // Pairwise physical object conflicts apply even to previously confirmed objects.
 // A radiator and a window occupy distinct depth planes; never compare their wall projections.
 // Radiator/radiator bodies are oriented rectangles; require positive penetration in XY and Z.
 function objektPaarKonflikte(model,r,g,kontext){
  const valid=c=>{const w=g.walls.find(w=>w.id===c.wall);return w&&[c.offset,c.width,c.height,c.sill].every(Number.isFinite)&&c.width>0&&c.height>0;};
  const objekte=bauteileLesen(model,r,null,kontext).filter(valid),probleme=new Map();
  const add=(code,c)=>probleme.set(code+'|'+c.id,{code,id:c.id});
  const body=c=>{const w=g.walls.find(w=>w.id===c.wall),t=tangent(w),n=normal(w),{near,far}=radiatorFootprint(c),at=(x,d)=>[w.a[0]+x*t[0]-d*n[0],w.a[1]+x*t[1]-d*n[1]];return {axes:[t,n],corners:[at(c.offset,near),at(c.offset+c.width,near),at(c.offset+c.width,far),at(c.offset,far)]};};
  const radiatoren=new Map(objekte.filter(c=>c.type==='radiator').map(c=>[c.id,body(c)]));
  // Wall projections from different walls cannot intersect. Radiator bodies,
  // on the other hand, must be compared across all walls. Group the two
  // independent tests without changing the order of reported conflicts.
  const wandgruppen=new Map(),heizkoerpergruppe=[];
  const pruefobjekte=objekte.map(bauteil=>{
   let gruppe=heizkoerpergruppe;
   if(bauteil.type!=='radiator'){if(!wandgruppen.has(bauteil.wall))wandgruppen.set(bauteil.wall,[]);gruppe=wandgruppen.get(bauteil.wall);}
   const index=gruppe.length;gruppe.push(bauteil);return {bauteil,gruppe,index};
  });
  for(const {bauteil:a,gruppe,index} of pruefobjekte)for(let j=index+1;j<gruppe.length;j++){
   const b=gruppe[j];
   if(a.type!=='radiator'){
    if(overlapArea(a,b)>.000001){add('object-overlap-conflict',a);add('object-overlap-conflict',b);}
    continue;
   }
   if(Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill)<=.001)continue;
   const x=radiatoren.get(a.id),y=radiatoren.get(b.id),ueberlappt=[...x.axes,...y.axes].every(axis=>{
    const v=x.corners.map(p=>dot(p,axis)),w=y.corners.map(p=>dot(p,axis));
    return Math.min(Math.max(...v),Math.max(...w))-Math.max(Math.min(...v),Math.min(...w))>.001;
   });
   if(ueberlappt){add('object-radiator-overlap-conflict',a);add('object-radiator-overlap-conflict',b);}
  }
  return [...probleme.values()];
 }
 function roomObjectIssues(model,r,knownIssues=null,kontext=null){
  kontext??=berechnungsKontext(model);
  const issues=(knownIssues??roomThermalIssues(model,r,kontext)).filter(i=>['opening-geometry-unconfirmed','opening-geometry-invalid','wall-geometry-conflict'].includes(i.code)),g=kontext?kontext.geometrie(r):geometry(r);
  // One positioning rule for all own objects, regardless of earlier confirmation.
  const add=(code,id)=>{if(!issues.some(i=>i.code===code&&i.id===id))issues.push({code,id});};
  for(const c of bauteileLesen(model,r,null,kontext)){
   const w=g.walls.find(w=>w.id===c.wall),oeffnung=heatOpening(c),prefix=oeffnung?'opening':'object';
   if(c.confirmed!==true)add(prefix+'-geometry-unconfirmed',c.id);
   if(!w||![c.offset,c.width,c.height,c.sill].every(Number.isFinite)||c.width<=0||c.height<=0||c.offset<-.001||c.offset+c.width>w.len+.001||c.sill<0||c.sill+c.height>r.h+.001){add(prefix+'-geometry-invalid',c.id);continue;}
   if(junctionOverlap(model,c,kontext)>.001)add('object-junction-conflict',c.id);
   if(c.type==='radiator'&&radiatorCollision(model,c,kontext)>.000001)add('object-radiator-conflict',c.id);
  }
  return [...issues,...objektPaarKonflikte(model,r,g,kontext)];
 }
 // Explicit batch confirmation: only the selected room's own objects. No thermal approvals or import warning acknowledgements.
 function raumObjektSammelpruefung(modell,raum){
  const objekte=modell.components.filter(bauteil=>bauteil.room===raum.id),offen=objekte.filter(bauteil=>bauteil.confirmed!==true),probleme=new Map(),add=(code,id)=>probleme.set(code+'|'+id,{code,id});
  if(usesObjectReview(raum)?raum.review.objects:raum.review?.geometry||raum.review?.thermal)add('object-review-locked',raum.id);
  for(const problem of roomObjectIssues(modell,raum))if(!problem.code.endsWith('-unconfirmed'))add(problem.code,problem.id);
  if(offen.length&&!probleme.size){const kandidat=JSON.parse(JSON.stringify(modell)),ids=new Set(offen.map(bauteil=>bauteil.id));for(const bauteil of kandidat.components)if(ids.has(bauteil.id))bauteil.confirmed=true;try{assertRoomReviewLocks(kandidat,modell);}catch{add('object-review-locked',raum.id);}}
  return {anzahl:offen.length,ids:offen.map(bauteil=>bauteil.id),probleme:[...probleme.values()]};
 }
 function bestaetigeRaumObjekte(modell,raum){
  if(!modell.rooms.includes(raum)||isSpecial(raum))throw Error('Raum nicht vorhanden oder keine Objektprüfung.');
  const pruefung=raumObjektSammelpruefung(modell,raum);if(pruefung.probleme.length)throw Error('Objektpositionen zuerst prüfen; Sammelbestätigung nicht übernommen.');
  const ids=new Set(pruefung.ids);for(const bauteil of modell.components)if(ids.has(bauteil.id))bauteil.confirmed=true;return pruefung.anzahl;
 }
 function assertNewRoomReviews(next,prior=null,kontext=berechnungsKontext(next)){
  const old=new Map((prior?.rooms??[]).map(r=>[r.id,r.review??{}])),newThermal=[];
  for(const r of next.rooms){const review=r.review??{},previous=old.get(r.id)??{},newGeometry=review.geometry===true&&previous.geometry!==true,newObjects=review.objects===true&&previous.objects!==true,thermal=review.thermal===true&&previous.thermal!==true;
   if(usesObjectReview(r)){
    if(!Object.hasOwn(previous,'objects')&&Object.hasOwn(previous,'geometry')&&(review.objects||review.thermal))throw Error('Alte Raumfreigabe zuerst ausdrücklich auf die neue Objektprüfung umstellen.');
    if(newObjects&&!review.geometry||thermal&&(!review.geometry||!review.objects))throw Error('Reihenfolge neuer Freigaben: Geometrie, Objekte, Thermo.');
   }
   if(newGeometry&&roomGeometryIssues(next,r,!usesObjectReview(r),null,kontext).length)throw Error('Raumgeometrie zuerst vollständig prüfen.');
   if(newObjects&&roomObjectIssues(next,r,null,kontext).length)throw Error('Objektpositionen und Maße zuerst vollständig prüfen.');
   if(thermal){if(roomHeatReleaseIssues(next,r,null,kontext).length)throw Error('Raumwärmedaten zuerst vollständig prüfen.');newThermal.push(r.id);}
  }
  if(newThermal.length){const result=calc({...next,version:Math.max(next.version??1,10)},'design');if(newThermal.some(id=>!Number.isFinite(result.rooms.find(row=>row.r.id===id)?.load)))throw Error('Raumwärmebilanz ist nicht vollständig berechenbar.');}
 }
 // A previously confirmed manual capacity needs a new review after its physical size/type changes.
 // This invalidates only the confirmation, never QN/n or another lock.
 function manuelleNennwerteNeuPruefen(vorher,nachher){
  return vorher?.type==='radiator'&&nachher?.type==='radiator'&&vorher.radiatorNominalConfirmed===true&&!nachher.radiatorReference&&!nachher.badheizkoerperReferenz&&['width','height','radiatorKind'].some(feld=>vorher[feld]!==nachher[feld]);
 }
 function assertRoomReviewLocks(next,prior){
  const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
  const signature=x=>JSON.stringify(canonical(x));
  const neuJeId=new Map(next.components.map(c=>[c.id,c]));
  const erneutPruefen=new Set();
  for(const alt of prior.components){
   const neu=neuJeId.get(alt.id);if(!usesObjectReview(prior.rooms.find(r=>r.id===alt.room)??{})||!manuelleNennwerteNeuPruefen(alt,neu))continue;
   if(neu.radiatorNominalConfirmed===true)throw Error('Heizkörpermaße oder Bauart geändert: manuelle Nennleistung erneut bestätigen.');
   erneutPruefen.add(alt.id);
  }
  const altKontext=berechnungsKontext(prior),neuKontext=berechnungsKontext(next),neuRaeume=new Map(next.rooms.map(r=>[r.id,r]));
  for(const old of prior.rooms){
   const r=neuRaeume.get(old.id);
   if(usesObjectReview(old)&&r&&!usesObjectReview(r))throw Error('Die dreistufige Raumprüfung kann nicht auf das alte Prüfverfahren zurückgesetzt werden.');
   if(!old.review?.geometry&&!old.review?.thermal&&!old.review?.objects)continue;
   if(!r||!r.review)throw Error('Gesperrter Raum muss zuerst ausdrücklich freigegeben werden.');
   for(const stage of ['geometry','objects','thermal']){
    if(old.review[stage]!==true)continue;
    const scope=stage==='geometry'&&usesObjectReview(old)?'geometryOnly':stage==='thermal'&&!usesObjectReview(old)?'thermalLegacy':stage;
    const vorher=roomReviewShape(prior,old,scope,altKontext),nachher=roomReviewShape(next,r,scope,neuKontext);
    if(scope==='thermal'){
     // For a known dependency change, the confirmation may be invalidated (not renewed)
     // while the actual locked thermal coefficients/nominal inputs stay protected.
     for(const c of vorher.components??[])if(erneutPruefen.has(c.id)&&c.radiatorNominalConfirmed===true)c.radiatorNominalConfirmed=neuJeId.get(c.id).radiatorNominalConfirmed===false?false:undefined;
    }
    if(signature(vorher)!==signature(nachher))throw Error('Gesperrte '+(stage==='geometry'?'Raumgeometrie':stage==='objects'?'Objekte':'Wärmedaten')+': '+old.name+'. Zuerst ausdrücklich freigeben.');
   }
  }
  assertNewRoomReviews(next,prior,neuKontext);
 }
 function roomThermalIssues(model,r,kontext=null){
  kontext??=berechnungsKontext(model);
  const issues=new Map(),add=(code,id)=>issues.set(code+'|'+id,{code,id}),positive=v=>Number.isFinite(v)&&v>0;
  const g=kontext.geometrie(r);
  if(isSpecial(r))add('reference-room',r.id);
  if(r.confirmed!==true)add('room-geometry-unconfirmed',r.id);
  if(!positive(g.area)||!positive(r.h)||model.rooms.some(x=>x.id!==r.id&&(kontext.raeumeUeberlappen?kontext.raeumeUeberlappen(r,x):roomsOverlap(r,x,kontext.geometrie??geometry))))add('room-geometry-invalid',r.id);
  if(!Number.isFinite(r.temp))add('design-temperature-missing',r.id);
  if(!Number.isFinite(model.outside))add('outdoor-design-temperature-missing',r.id);
  const reference=(id,key)=>{const z=kontext.referenzNachId(id);if(z){if(z.mode==='balance')add('balanced-reference-needs-full-model',key);else if(!Number.isFinite(z.temp))add('reference-temperature-missing',key);return;}const x=kontext.raumNachId(id);if(x){if(!Number.isFinite(x.temp)||isSpecial(x)&&x.zoneTempConfirmed!==true)add('reference-temperature-missing',key);return;}add('boundary-invalid',key);};
  const opening=(c,w,owner)=>{if(c.confirmed!==true)add('opening-geometry-unconfirmed',c.id);if(!w||c.offset<-.001||c.offset+c.width>w.len+.001||c.sill<0||c.sill+c.height>owner.h+.001)add('opening-geometry-invalid',c.id);try{if(['window','balcony'].includes(c.type)?!(kontext.fensterStatus?kontext.fensterStatus(c,fensterWertMethode(model)):fensterThermoStatus(c,fensterWertMethode(model))).freigabefaehig:!positive(bauteilUwert(model,c,kontext)))add('opening-u-missing',c.id);}catch{add('opening-u-missing',c.id);}};
  for(const c of bauteileLesen(model,r,null,kontext).filter(heatOpening))opening(c,g.walls.find(w=>w.id===c.wall),r);
  for(const w of g.walls){const p=r.walls?.[w.id],ss=wallSections(model,r,w,kontext);if(!p)add('wall-input-missing',w.id);if(!wandMaterialGrenzeGueltig(model,r,w,kontext))add('wall-material-boundary-conflict',w.id);if(!wandMaterialDickeGueltig(model,r,w,kontext))add('wall-material-thickness-conflict',w.id);if(wandDickenVorlageStatus(model,r,w,kontext)?.gueltig===false)add('wall-thickness-template-conflict',w.id);
   // Only the real opaque residual area needs an opaque-wall U-value. A full-size
   // window/door is still checked separately and keeps its own thermal boundary.
   const wallOpenings=bauteileLesen(model,r,w,kontext).filter(heatOpening);
   if(!ss.some(s=>s.contact)&&p){try{checkPatchList(p.patches,g,r,w);const net=w.len*r.h-wallOpenings.reduce((sum,c)=>sum+c.width*c.height,0),parts=thermalDetails({id:w.id,name:'',area:net,u:p.u,ref:0},p.patches,wallOpenings.map(c=>[c.offset,c.sill,c.width,c.height]),0);if(p.boundary!=='adiabatic'&&parts.some(part=>part.area>1e-8&&!positive(part.u)))add('wall-u-missing',w.id);}catch{add('wall-geometry-conflict',w.id);}}
   else if(p?.patches?.some(x=>!positive(x.u)))add('wall-u-missing',w.id);
   for(const q of ss){const c=q.contact,o=sectionOpenings(model,r,w,q,false,kontext),area=(q.hi-q.lo)*(q.z1-q.z0),net=area-o.openings.reduce((a,x)=>a+x.area,0);if(q.conflict||o.conflict||net<-.001)add('wall-conflict',w.id);const geom=sectionOpenings(model,r,w,q,true,kontext);if(q.geometryConflict||geom.conflict||area-geom.openings.reduce((a,x)=>a+x.area,0)<-.001)add('wall-geometry-conflict',w.id);
    if(c){const remote=c.r.walls?.[c.w.id];if(net>1e-8&&(!positive(p?.u)||!positive(remote?.u)))add('shared-wall-u-missing',w.id);if(p?.patches?.length||remote?.patches?.length)add('shared-wall-patches-unsupported',w.id);if(c.gap<.001&&(thickness(r,w)!==null||thickness(c.r,c.w)!==null))add('shared-wall-symbolic-gap',w.id);if(!Number.isFinite(c.r.temp)||isSpecial(c.r)&&c.r.zoneTempConfirmed!==true)add('reference-temperature-missing',w.id);for(const x of o.openings)if(x.room!==r.id)opening(x.source,c.w,c.r);}
    else if(p){if(ss.some(s=>s.contact)&&net>1e-8&&p.boundary!=='adiabatic'&&!positive(p.u))add('wall-u-missing',w.id);if(p.boundary==='neighbor'){if(!Number.isFinite(p.neighborT))add('reference-temperature-missing',w.id);}else if(p.boundary==='unbekannt')add('boundary-invalid',w.id);else if(!['outside','adiabatic'].includes(p.boundary))reference(p.boundary,w.id);}
   }
  }
  for(const k of ['ceil','floor']){try{const patches=r[k+'Patches'];checkPatchList(patches,g,r);const parts=thermalDetails({id:k,name:'',area:g.area,u:r[k+'U'],ref:0},patches,[],0);if(parts.some(part=>part.area>1e-8&&!positive(part.u)))add('surface-u-missing',k);}catch{add('surface-geometry-conflict',k);}if(r[k+'Ref']==='outside'){if(model.version<11)add('boundary-invalid',k);}else if(r[k+'Ref'])reference(r[k+'Ref'],k);else if(!Number.isFinite(r[k+'T']))add('reference-temperature-missing',k);}
  try{validateVentilation(r);const p=r.ventilation?.design;if(p?!positive(p.infiltration+p.window+p.mechanicalFlow):!positive(r.air))add('ventilation-missing',r.id);}catch{add('ventilation-invalid',r.id);}
  return [...issues.values()].sort((a,b)=>(a.code+'|'+a.id).localeCompare(b.code+'|'+b.id));
 }
 function roomReleaseIssues(model,r,knownIssues=null,kontext=null,knownObjects=null){
  kontext??=berechnungsKontext(model);
  const issues=[...(knownIssues??roomThermalIssues(model,r,kontext))],radiators=bauteileLesen(model,r,null,kontext).filter(c=>c.type==='radiator');
  if(usesObjectReview(r))for(const issue of (knownObjects??roomObjectIssues(model,r,issues,kontext)))if(!issues.some(v=>v.code===issue.code&&v.id===issue.id))issues.push(issue);
  issues.push(...heizkoerperPruefpunkte(r,radiators));
  return issues.sort((a,b)=>(a.code+'|'+a.id).localeCompare(b.code+'|'+b.id));
 }
 // Emitter readiness is a pure projection of the room and its actual radiators.
 // Geometry/heat loss release, hydraulic sizing and the inverse characteristic
 // all use these same conditions; no old reference is silently reused.
 function heizkoerperPruefpunkte(r,radiators){
  const issues=[];
  if(!radiators.length&&r.review?.noRadiator!==true)issues.push({code:'radiator-plan-unconfirmed',id:r.id});
  if(radiators.length&&r.review?.noRadiator===true)issues.push({code:'radiator-plan-conflict',id:r.id});
  for(const c of radiators){if(!heizkoerperNennwerteFreigegeben(c))issues.push({code:'radiator-nominal-unconfirmed',id:c.id});}
  return issues;
 }
 // Building heat losses are independent of emitter sizing. All geometry, opening and physical data checks remain mandatory.
 const istHeizkoerperPruefpunkt=issue=>['radiator-plan-unconfirmed','radiator-plan-conflict','radiator-nominal-unconfirmed'].includes(issue.code);
 function roomHeatReleaseIssues(model,r,knownIssues=null,kontext=null,knownObjects=null){return roomReleaseIssues(model,r,knownIssues,kontext,knownObjects).filter(issue=>!istHeizkoerperPruefpunkt(issue));}
 // Canonical release status separates building heat balance and emitter readiness; overall completion still requires both.
 function raumFreigabeStatus(model,r,knownPhysics=null,kontext=null,knownObjects=null){
  const geometry=r.review?.geometry===true,objects=r.review?.objects,thermal=r.review?.thermal===true,legacy=!!r.review&&!usesObjectReview(r),issues=roomReleaseIssues(model,r,knownPhysics,kontext,knownObjects);
  const heatIssues=issues.filter(issue=>!istHeizkoerperPruefpunkt(issue)),emitterIssues=issues.filter(istHeizkoerperPruefpunkt),released=model.version>=10&&!isSpecial(r)&&geometry&&thermal&&(!usesObjectReview(r)||objects===true)&&!heatIssues.length;
  return {geometry,objects,thermal,legacy,issues,heatIssues,emitterIssues,emitterReady:!emitterIssues.length,released,fullyReleased:released&&!emitterIssues.length};
 }
 function thermalExportReady(model,designResult=null){if(model.version<10)return model.geometryOnly!==true;const result=designResult??calc(model,'design'),rooms=result.rooms.filter(x=>!isSpecial(x.r));return rooms.length>0&&rooms.every(x=>x.thermalReview?.released&&Number.isFinite(x.load));}
 // Aggregate only the already calculated detail rows, once each. No additional heat path.
 // Synthetic surface/ventilation keys and actual component IDs have different
 // domains. Keep legacy display IDs intact; matching thermal rows uses this key.
 const waermeDetailSchluessel=d=>JSON.stringify([d.c?'opening':d.w?'wall':/^air(?:$|_)/.test(d.id)?'air':'surface',d.id]);
 // The public/detail-view identifier stays unchanged for ordinary projects.
 // Only colliding display IDs need the unambiguous canonical key.
 function waermeDetailKennungen(details){
  const anzahl=new Map();for(const d of details)anzahl.set(d.id,(anzahl.get(d.id)??0)+1);
  return new Map(details.map(d=>[d,anzahl.get(d.id)===1?d.id:waermeDetailSchluessel(d)]));
 }
 function raumWaermebilanz(row){
  const kategorien=[['wall','Wände (Restflächen)'],['opening','Fenster, Türen, Kästen'],['ceil','Decke'],['floor','Boden'],['air','Lüftung'],['other','Sonstige']];
  const gruppen=kategorien.map(([id,name])=>({id,name,werte:[]}));let verlust=0,gewinn=0,fehlend=0;
  for(const d of row?.details??[]){
   const gruppe=d.c?'opening':d.w?'wall':/^ceil(?:$|-)/.test(d.id)?'ceil':/^floor(?:$|-)/.test(d.id)?'floor':/^air(?:$|_)/.test(d.id)?'air':'other';
   gruppen.find(g=>g.id===gruppe).werte.push(d.q);if(!Number.isFinite(d.q))fehlend++;else if(d.q>0)verlust+=d.q;else gewinn+=d.q;
  }
  const komplett=!!row?.details?.length&&!fehlend&&Number.isFinite(row.total);
  return {komplett,fehlend,verlust:komplett?verlust:null,gewinn:komplett?gewinn:null,netto:komplett?row.total:null,bedarf:komplett?row.load:null,gruppen:gruppen.filter(g=>g.werte.length).map(g=>({id:g.id,name:g.name,anzahl:g.werte.length,fehlend:g.werte.filter(v=>!Number.isFinite(v)).length,netto:g.werte.every(Number.isFinite)?g.werte.reduce((a,b)=>a+b,0):null}))};
 }
 // Display-only model demand. Recalculate with the same physical equations
 // and actual ventilation profile, using norm temperatures solely for missing
 // inputs. The strict result, snapshots, radiator power and history stay intact.
 function modellbedarfAnzeige(model,live,strikt,ersatzErlaubt=true){
  const temps=Object.assign(Object.create(null),live?.temps),istFehlend=wert=>!Number.isFinite(wert);
  let angenommen=false,outside=live?.outside;
  if(ersatzErlaubt&&model.version>=10&&strikt?.rooms?.some(row=>!isSpecial(row.r)&&row.thermalReview?.released&&!Number.isFinite(row.load))){
   if(istFehlend(outside)&&Number.isFinite(model.outside)){outside=model.outside;angenommen=true;}
   for(const raum of model.rooms){
    if(isSpecial(raum)&&(!raum.sensor||raum.zoneTempConfirmed!==true))continue;
    if(istFehlend(temps[raum.id])&&Number.isFinite(raum.temp)){temps[raum.id]=raum.temp;angenommen=true;}
   }
   for(const zone of model.thermalZones??[])if(zone.mode==='sensor'&&zone.sensor&&istFehlend(temps[zone.id])&&Number.isFinite(zone.temp)){temps[zone.id]=zone.temp;angenommen=true;}
  }
  const ersatz=angenommen?calc(model,'live',{temps,outside}):null;
  const nachId=new Map((ersatz?.rooms??[]).map(row=>[row.r.id,row]));
  const rooms=(strikt?.rooms??[]).filter(row=>!isSpecial(row.r)).map(row=>{
   if(Number.isFinite(row.load))return {r:row.r,load:row.load,total:row.total,bedarfGeschaetzt:false};
   const wert=nachId.get(row.r.id),geschaetzt=row.thermalReview?.released===true&&wert?.thermalReview?.released===true&&Number.isFinite(wert.load);
   return {r:row.r,load:geschaetzt?wert.load:null,total:geschaetzt?wert.total:null,bedarfGeschaetzt:geschaetzt};
  });
  const summe=feld=>rooms.length&&rooms.every(row=>Number.isFinite(row[feld]))?rooms.reduce((sum,row)=>sum+row[feld],0):null;
  const total=summe('load'),netTotal=summe('total');
  return {rooms,total,netTotal,bedarfGeschaetzt:Number.isFinite(total)&&rooms.some(row=>row.bedarfGeschaetzt),ersatzAnzahl:rooms.filter(row=>row.bedarfGeschaetzt).length};
 }
 // Read-only label projection: never substitutes the design result into measured/live calculations.
 function raumHeizlastAnzeige(liveResult,normResult,mode,modellbedarf=null){
  const norm=new Map((normResult?.rooms??[]).map(row=>[row.r.id,row])),ersatz=new Map((modellbedarf?.rooms??[]).map(row=>[row.r.id,row]));
  return Object.fromEntries((liveResult?.rooms??[]).filter(row=>!isSpecial(row.r)).map(row=>{
   if(Number.isFinite(row.load))return [row.r.id,{value:row.load,quelle:mode==='live'?'live-modell':'modell'}];
   const schaetzung=ersatz.get(row.r.id);
   if(mode==='live'&&modellbedarf)return [row.r.id,{value:schaetzung?.load??null,quelle:schaetzung?.bedarfGeschaetzt?'norm-ersatz':'fehlend'}];
   const design=norm.get(row.r.id);
   if(mode==='live'&&row.thermalReview?.released===true&&design?.thermalReview?.released===true&&Number.isFinite(design.load))return [row.r.id,{value:design.load,quelle:'norm-ersatz'}];
   return [row.r.id,{value:null,quelle:'fehlend'}];
  }));
 }
 function heizlastLabel(rowId,load,options){
  const a=options.heizlastAnzeige?.[rowId],ersatz=a?.quelle==='norm-ersatz';
  return {text:(ersatz?'~':'')+fmt(ersatz?a.value:load,0)+' W',ersatz,attrs:ersatz?' data-heat-value-source="norm-ersatz" class="heat-estimate"':'',title:ersatz?'<title>Norm-Ersatz bei fehlenden Live-Werten; Modellberechnung. Keine Messung.</title>':''};
 }
 function waermebilanzText(row){
  const b=raumWaermebilanz(row),wert=n=>Number.isFinite(n)?(n>0?'+':'')+fmt(n,1)+' W':'nicht verfügbar';
  return [row.r.name+' · Wärmebilanz (Modell, keine Messung)',...b.gruppen.map(g=>g.name+': '+wert(g.netto)+(g.fehlend?' ('+g.fehlend+' fehlende Teilwerte)':'')),'Verluste: '+wert(b.verlust),'Zuflüsse: '+wert(b.gewinn),'Netto: '+wert(b.netto),'Heizbedarf (min. 0): '+wert(b.bedarf)].join('\n');
 }
 // Explicit fixed boundary kinds are not room identifiers. Automatic physical
 // connections carry actual room objects (also for legacy-looking room IDs).
 const festeWandGrenze=id=>['outside','neighbor','adiabatic','unbekannt'].includes(id);
 function wandGegenbereich(model,r,w,pr,kontext){
  const id=pr.boundary,explizit=r.walls[w.id]?.boundary;
  const raum=kontext.raumNachId(id),other=festeWandGrenze(id)?(!explizit&&raum?nearWall(model,r,w,kontext):null):raum;
  const zone=!other&&!festeWandGrenze(id)?kontext.referenzNachId(id):null;
  const art=other?'room':zone?'zone':id==='outside'?'outside':id==='adiabatic'?'adiabatic':id==='unbekannt'?'unknown':'fixed';
  return {other,zone,art};
 }
 function calc(model,mode='design',live={},providedReferences=null){const design=mode==='design', actual=mode==='live',outside=design?model.outside:actual?live.outside:model.currentOutside;const out=[],kontext=berechnungsKontext(model);
 const refTemps=providedReferences??referenceTemperatures(model,mode,live);const tf=r=>design?r.temp:actual?(isSpecial(r)&&!r.sensor?r.actual:live.temps?.[r.id]):r.actual;
 const finite=(...x)=>x.every(Number.isFinite);
 for(const r of model.rooms){const g=kontext.geometrie(r),T=tf(r),details=[],warnings=[];if(isSpecial(r)&&!r.zoneTempConfirmed)warnings.push('Referenztemperatur vorläufig');if(!r.confirmed)warnings.push('Raumgeometrie nicht bestätigt');
  if(actual&&!finite(T,...(isSpecial(r)?[]:[outside])))warnings.push('Temperatursensor fehlt oder nicht verfügbar');
  for(const w of g.walls){const pr=wallProps(model,r,w,kontext),{other,zone:referenzZone,art}=wandGegenbereich(model,r,w,pr,kontext),refZone=referenzZone?.id,to=art==='outside'?outside:other?tf(other):refZone?refTemps[refZone]:art==='adiabatic'?T:art==='unknown'?null:pr.neighborT,gegenName=art==='outside'?'Außen':art==='adiabatic'?'Kein Wärmeaustausch':art==='unknown'?'Nicht festgelegt – prüfen':other?.name??'Feste Nachbartemperatur'; if(refZone&&!finite(to))warnings.push('Referenzbereich '+referenzZone.name+': Temperatur fehlt');
   if(other&&isSpecial(other)&&!other.zoneTempConfirmed)warnings.push(zoneLabel(other)+': Referenztemperatur vorläufig');let cs=kontext.bauteile(r,w).filter(heatOpening),bad=false;for(const c of cs){if(c.offset<-.001||c.offset+c.width>w.len+.001||c.sill<0||c.sill+c.height>r.h+.001){bad=true;warnings.push(types[c.type].label+' außerhalb der Wand');}if(!c.confirmed)warnings.push(types[c.type].label+': Position vorläufig');if(isOpening(c)&&junctionOverlap(model,c,kontext)>.001)warnings.push(types[c.type].label+': Öffnung überlappt Wandanschluss');}
   for(let i=0;i<cs.length;i++)for(let j=i+1;j<cs.length;j++){let a=cs[i],b=cs[j];if(Math.min(a.offset+a.width,b.offset+b.width)-Math.max(a.offset,b.offset)>.001&&Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill)>.001){bad=true;warnings.push('Öffnungen überlappen sich');}}
   const sections=wallSections(model,r,w,kontext),shared=sections.some(s=>s.contact);if(sections.some(s=>s.contact&&s.contact.gap<.001&&(thickness(r,w)!==null||thickness(s.contact.r,s.contact.w)!==null)))warnings.push('Gemeinsame Wand: lichte Flächen berühren sich; Wandstärke im Plan nur symbolisch. Abstand anhand der Wandstärke einrichten.');
   if(!shared){
    let gross=w.len*r.h,net=gross-cs.reduce((sum,c)=>sum+c.width*c.height,0);
    // Nur numerische Null normalisieren; wirkliche Flächenüberschreitungen bleiben Fehler.
    if(net<0&&net>=-1e-8)net=0;if(net<0){bad=true;warnings.push('Öffnungsfläche größer als Wand');}
    const p=r.walls[w.id]?.patches;let invalid=bad;try{checkPatchList(p,g,r,w);}catch(e){invalid=true;warnings.push(e.message);}details.push(...thermalDetails({id:w.id,name:'Wand '+sides[w.side],area:net,u:pr.u,ref:to,w,refZone,gegenName},p,cs.map(c=>[c.offset,c.sill,c.width,c.height]),T,invalid));
    for(const c of cs){let A=c.width*c.height,U=bauteilUwert(model,c,kontext),q=!bad&&finite(A,U,T,to)?A*U*(T-to):null;details.push({id:c.id,name:types[c.type].label,area:A,u:U,ref:to,q,w,c,refZone,gegenName});}
   }else for(const [i,s] of sections.entries()){
    if(s.contact&&isSpecial(s.contact.r)&&!s.contact.r.zoneTempConfirmed)warnings.push(zoneLabel(s.contact.r)+': Referenztemperatur vorläufig');const openings=sectionOpenings(model,r,w,s,false,kontext),U=s.contact?s.u:!r.walls[w.id]&&sections.some(x=>x.contact?.r.id===pr.boundary)?(wanddickenAktiv(model)?0:standardWallGroup(model,'outside')?.u??.76):pr.u;
    const ref=s.contact?tf(s.contact.r):!r.walls[w.id]?.boundary&&sections.some(x=>x.contact?.r.id===pr.boundary)?outside:to;
    const net=(s.hi-s.lo)*(s.z1-s.z0)-openings.openings.reduce((sum,c)=>sum+c.area,0);
    const mixed=!!r.walls[w.id]?.patches?.length||!!(s.contact&&s.contact.r.walls[s.contact.w.id]?.patches?.length);if(mixed)warnings.push('Gemeinsame Wand: Dämm-Teilflächen auflösen.');const invalid=bad||s.conflict||openings.conflict||net<-.001||mixed;const zone=!s.contact&&refZone?refZone:undefined;
    if(s.conflict)warnings.push('Gemeinsame Wand: U-Werte, Wandstärken oder Nachbarräume widersprüchlich');
    if(openings.conflict)warnings.push('Gemeinsame Wand: Öffnungen überlappen sich');
    const suffix=sections.length>1?'@'+i:'',label=s.contact?' · '+s.contact.r.name:'',abschnittGegenName=s.contact?s.contact.r.name:!r.walls[w.id]?.boundary?'Außen / nicht überdeckte Teilfläche':gegenName;
    details.push({id:w.id+suffix,name:'Wand '+sides[w.side]+label,area:Math.max(0,net),u:U,ref,refZone:zone,q:!invalid&&Number.isFinite(net)&&Math.abs(net)<=1e-8?0:!invalid&&finite(net,U,T,ref)?U*Math.max(0,net)*(T-ref):null,w,section:s,gegenName:abschnittGegenName});
    for(const c of openings.openings){const V=bauteilUwert(model,c.source,kontext),q=!invalid&&finite(c.area,V,T,ref)?c.area*V*(T-ref):null;details.push({id:c.id+suffix+'@'+w.id,name:types[c.type].label+label,area:c.area,u:V,ref,refZone:zone,q,w,c:c.source,section:s,gegenName:abschnittGegenName});}
   }
  }
  for(const c of kontext.bauteile(r).filter(c=>!g.walls.some(w=>w.id===c.wall)))warnings.push(types[c.type]?.label+': Wandzuordnung prüfen');
  if(!isSpecial(r))for(const [id,name,u,legacy] of [['ceil','Decke',r.ceilU,r.ceilT],['floor','Boden',r.floorU,r.floorT]]){const zuordnung=r[id+'Ref'],aussenluft=zuordnung==='outside'&&model.version>=11,zone=aussenluft?undefined:zuordnung,ref=aussenluft?outside:zone?refTemps[zone]:legacy,p=r[id+'Patches'];let invalid=false;try{checkPatchList(p,g,r);}catch(e){invalid=true;warnings.push(e.message);}if(aussenluft&&!finite(ref))warnings.push(name+' · Außenluft: Temperatur fehlt');if(zone&&!finite(ref))warnings.push('Referenzbereich '+(kontext.referenzNachId(zone)?.name??zone)+': Temperatur fehlt');details.push(...thermalDetails({id,name:aussenluft?name+' · Außenluft':name,area:g.area,u,ref,refZone:zone||undefined},p,[],T,invalid));}
  if(!isSpecial(r)){details.push(...ventilationDetails(r,g.area*r.h,T,outside,design));if(!design&&actual&&r.ventilation)warnings.push('Lüftung: angenommene Betriebswerte, kein gemessener Luftstrom');}
  let total=details.every(a=>Number.isFinite(a.q))?details.reduce((s,a)=>s+a.q,0):null;let radiators=kontext.bauteile(r).filter(c=>c.type==='radiator'),radiatorPowers=radiators.map(c=>radiatorPower(c,model.flow,model.return,T)),power=finite(T)&&radiatorPowers.every(Number.isFinite)?radiatorPowers.reduce((s,q)=>s+q,0):null;if(radiators.length&&power===null&&finite(T))warnings.push('Heizkörperleistung nicht berechenbar: Vorlauf/Rücklauf im Heizbetrieb prüfen.');for(const c of radiators){if(!heizkoerperReferenzPasst(c))warnings.push('Heizkörperreferenz weicht von Bauart, Maßen oder Nennwerten ab: QN und n neu übernehmen oder korrigieren.');if(c.fanCurve?.enabled&&!heizkoerperLuefterFreigegeben(c))warnings.push('Zusätzliche Lüfterleistung unbestätigt: Quelle fehlt oder Kennlinie ungültig. Auslegung ohne Lüfterzuschlag.');}
  out.push({r,g,T,details,total,load:isSpecial(r)||total===null?null:Math.max(0,total),power:isSpecial(r)?null:power,thermostat:actual&&!isSpecial(r)?live.thermostats?.[r.id]:null,warnings:[...new Set(warnings)]});
 }if(model.geometryOnly===true&&model.version<10){for(const row of out){row.total=row.load=row.power=null;row.details=row.details.map(d=>({...d,u:null,q:null,ref:null}));row.warnings.unshift('Nur Geometrie: thermische Eingaben fehlen / sind nicht freigegeben.');row.heatBalance=raumWaermebilanz(row);}return {rooms:out,outside,referenceTemps:Object.fromEntries(Object.keys(refTemps).map(k=>[k,null])),total:null,netTotal:null};}
 if(model.version>=10){
  for(const row of out){const physicsIssues=roomThermalIssues(model,row.r,kontext),{issues,released,emitterReady,fullyReleased}=raumFreigabeStatus(model,row.r,physicsIssues,kontext);
   const unberechenbar=design?row.details.filter(d=>!Number.isFinite(d.q)).map(d=>({id:d.c?.id??d.w?.id??d.id,name:d.name,grund:!Number.isFinite(row.T)?'Raumtemperatur fehlt':!Number.isFinite(d.ref)?'Gegentemperatur fehlt':!Number.isFinite(d.area)?'Fläche oder Luftstrom fehlt':!Number.isFinite(d.u)?'U-Wert oder Wärmeübergang fehlt':'Widerspruch in Fläche oder Eingaben'})):[];
   row.thermalReview={released,fullyReleased,emitterReady,issues,unberechenbar,preliminaryLoad:design&&!physicsIssues.length&&Number.isFinite(row.load)?row.load:null};
   if(!released){row.total=row.load=row.power=null;row.details=row.details.map(d=>({...d,u:null,q:null,ref:null}));row.warnings.unshift('Raum: thermische Eingaben fehlen oder sind nicht freigegeben.');}
   else if(!emitterReady){row.power=null;row.warnings.push('Wärmebilanz freigegeben; Heizkörper-Nenndaten oder Heizkörperplanung separat prüfen.');}
   row.heatBalance=raumWaermebilanz(row);
  }
  if(!out.some(row=>row.thermalReview.released))return {rooms:out,outside,referenceTemps:Object.fromEntries(Object.keys(refTemps).map(k=>[k,null])),total:null,netTotal:null};
 }for(const row of out)if(!row.heatBalance)row.heatBalance=raumWaermebilanz(row);const heated=out.filter(x=>!isSpecial(x.r));return {rooms:out,outside,referenceTemps:refTemps,total:heated.every(raum=>Number.isFinite(raum.load))?heated.reduce((summe,raum)=>summe+raum.load,0):null,netTotal:heated.every(raum=>Number.isFinite(raum.total))?heated.reduce((summe,raum)=>summe+raum.total,0):null};}

 // B17–B19: passive radiator reference data and explicit fan/hydraulic design.
 // PURMO 2016, pp. 11 and 28 (per running metre, 75/65/20 °C); model-specific values.
 const radiatorCatalogSource='https://www.purmo.com/docs/P_TEC_KHK_1-2016_DE_160308_web.pdf';
 // PURMO Minitechnik 2014, Compact, pp. 12–14: EN 442 nominal W per metre and exponent.
 const radiatorTyp10Quelle='https://www.purmo.com/docs/P_Minitechnik_DE_140401_web.pdf#page=12';
 // PURMO Flachheizkörper 1/2024, p. 45, Compact technical data: referenced body depth 47 mm.
 const radiatorTyp10BautiefeQuelle='https://www.purmo.com/public/prod/bcd2c0f2-6156-46c6-99cd-ddcde7354507/16231/a4d2f8672e8408f47d292ddbe5e30a0f/de-de-files-p_tec_khk_1-2024_de_230830_web.pdf#page=45';
 const radiatorBautiefenMm=Object.freeze({'10':47,'11':60,'21S':70,'22':102,'33':152});
 const radiatorBauarten=Object.freeze({'10':'Typ 10 (1 Platte, ohne Konvektor)','11':'Typ 11','21':'Typ 21 (manuell)','21S':'Typ 21 (Purmo 21S)','22':'Typ 22','33':'Typ 33',bath:'Badheizkörper (Katalog / manuell)',custom:'Individuell / unbekannt'});
 function setRadiatorKind(heizkoerper,typ){
  if(heizkoerper.type!=='radiator'||!Object.hasOwn(radiatorBauarten,typ))throw Error('Ungültiger Heizkörpertyp.');
  const tiefeMm=radiatorBautiefenMm[typ];
  if(tiefeMm!==undefined){const tiefe=tiefeMm/1000,wandabstand=Math.max(0,radiatorFootprint(heizkoerper).near);if(wandabstand+tiefe/2>.6)throw Error('Wandabstand und Tiefe sind zusammen zu groß.');heizkoerper.visualDepth=tiefe;heizkoerper.visualWallOffset=wandabstand+tiefe/2;heizkoerper.confirmed=false;}
  const alterTyp=heizkoerper.radiatorKind;heizkoerper.radiatorKind=typ;
  if(alterTyp!==typ&&heizkoerper.radiatorNominalConfirmed===true&&!heizkoerper.radiatorReference&&!heizkoerper.badheizkoerperReferenz)heizkoerper.radiatorNominalConfirmed=false;
 }

 const radiatorCatalog={
   '10':{500:[546,1.3086],550:[593,1.3001],600:[639,1.2916],900:[903,1.2988]},
   '11':{300:[546,1.2981],400:[711,1.3026],500:[868,1.3070],550:[944,1.3093],600:[1018,1.3115],900:[1427,1.3170]},
   '21S':{500:[1156,1.3076],550:[1249,1.3145],600:[1340,1.322],900:[1861,1.3390],950:[1865,1.3150]},
   '22':{300:[961,1.3094],400:[1221,1.3182],500:[1470,1.3270],550:[1591,1.3314],600:[1709,1.336],900:[2388,1.3561],950:[2388,1.3595]},
   '33':{300:[1347,1.3140],400:[1699,1.3255],500:[2035,1.3371],550:[2197,1.3428],600:[2356,1.3486],900:[3260,1.3600],950:[3265,1.3619]}
 };
 // Purmo technical specification Badheizkörper 1/2025, pp. 40, 50. Fact values: QN total W, n, body depth mm; exact height & width in mm.
 const badheizkoerperKatalogQuelle='https://www.purmo.com/public/prod/bcd2c0f2-6156-46c6-99cd-ddcde7354507/17740/44cdf737d58b79b2d5ccb7176b106c64/de-de-files-p_tec_bad-hk_1-2025_de_241201_web.pdf';
 const badheizkoerperKatalog=Object.freeze({
  flores2025:{name:'Purmo Flores / Flores M',seite:40,tiefe:30,groessen:{862:{450:[378,1.2913],500:[411,1.2868],600:[475,1.2778],750:[601,1.2562]},1222:{450:[534,1.3265],500:[581,1.3115],600:[672,1.2816],750:[858,1.2838]},1537:{450:[674,1.3101],500:[733,1.2994],600:[848,1.2778],750:[1013,1.2778]},1807:{450:[798,1.2962],500:[868,1.2890],600:[1004,1.2745],750:[1166,1.2727]}}},
  santoriniM2025:{name:'Purmo Santorini M',seite:50,tiefe:49,groessen:{714:{400:[314,1.220],500:[374,1.270],600:[437,1.314],750:[529,1.302],900:[617,1.294]},1134:{400:[481,1.284],500:[568,1.322],600:[663,1.314],750:[802,1.302],900:[937,1.291]},1470:{400:[623,1.294],500:[733,1.332],600:[856,1.326],750:[1035,1.316],900:[1208,1.307]},1764:{400:[755,1.303],500:[886,1.341],600:[1035,1.336],750:[1252,1.328],900:[1462,1.321]}}}
 });
 function badheizkoerperReferenz(heizkoerper,typ){const reihe=badheizkoerperKatalog[typ];if(!reihe)return null;const hoehe=Math.round(heizkoerper.height*1000),breite=Math.round(heizkoerper.width*1000),daten=reihe.groessen[hoehe]?.[breite];if(!daten||Math.abs(heizkoerper.height*1000-hoehe)>.001||Math.abs(heizkoerper.width*1000-breite)>.001)throw Error('Kein exakter Katalogwert für diese Höhe und Breite. Manuelle Nennwerte bleiben möglich.');return {type:typ,height:heizkoerper.height,length:heizkoerper.width,qn:daten[0],n:daten[1],depth:reihe.tiefe/1000,label:reihe.name,source:badheizkoerperKatalogQuelle+'#page='+reihe.seite};}
 const heatingNumber=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
 function heizkoerperBauartPasst(heizkoerper,referenz){
  const bauart=heizkoerper.radiatorKind,referenzTyp=Object.hasOwn(badheizkoerperKatalog,referenz)?'bath':referenz;
  return !bauart||bauart==='custom'||bauart===referenzTyp||bauart==='21'&&referenzTyp==='21S';
 }
 function radiatorReference(c,type){
   if(c.type!=='radiator')throw Error('Nur für Heizkörper.');
   const istBadheizkoerper=Object.hasOwn(badheizkoerperKatalog,type),reihe=Object.hasOwn(radiatorCatalog,type)?radiatorCatalog[type]:null;
   if(!istBadheizkoerper&&!reihe)throw Error('Leistungsreferenz auswählen oder QN und n manuell eingeben.');
   if(!heizkoerperBauartPasst(c,type))throw Error('Leistungsreferenz passt nicht zur Bauart '+c.radiatorKind+'. Bauart unter Objekte prüfen.');
   if(istBadheizkoerper)return badheizkoerperReferenz(c,type);
   const h=Math.round(c.height*1000),v=reihe[h],maxLaenge=type==='10'&&h===900?2:3;
   if(!v||Math.abs(c.height*1000-h)>.001)throw Error('Keine Katalogdaten für die vorhandene Höhe '+(c.height*1000).toLocaleString('de-DE',{maximumFractionDigits:2})+' mm. Verfügbare Höhen: '+Object.keys(reihe).join(', ')+' mm. QN und n manuell eingeben.');
   if(!heatingNumber(c.width,.4,maxLaenge))throw Error('Keine Katalogdaten für die vorhandene Länge '+(c.width*1000).toLocaleString('de-DE',{maximumFractionDigits:2})+' mm. Zulässig: 400–'+maxLaenge*1000+' mm. QN und n manuell eingeben.');
   return {type,height:c.height,length:c.width,qn:round(v[0]*c.width,2),n:v[1]};
 }
 function applyRadiatorReference(c,type){const ref=radiatorReference(c,type);c.qn=ref.qn;c.n=ref.n;const referenz={type:ref.type,height:ref.height,length:ref.length};if(ref.depth!==undefined){c.badheizkoerperReferenz=referenz;delete c.radiatorReference;}else{c.radiatorReference=referenz;delete c.badheizkoerperReferenz;}c.radiatorNominalConfirmed=true;}
 // Leistungskatalog ist ein lesender Bezug auf die reale Geometrie, keine Objektbearbeitung.
 function heizkoerperReferenzPasst(c){
  const ref=c.radiatorReference??c.badheizkoerperReferenz;
  if(!ref)return true;
  if(!Number.isFinite(ref.height)||!Number.isFinite(ref.length)||Math.abs(ref.height-c.height)>1e-8||Math.abs(ref.length-c.width)>1e-8)return false;
  try{const soll=radiatorReference(c,ref.type);return Number.isFinite(c.qn)&&Number.isFinite(c.n)&&Math.abs(c.qn-soll.qn)<=1e-8&&Math.abs(c.n-soll.n)<=1e-8;}catch{return false;}
 }
 // A component-level contract shared by room approval, sizing and Studio heat estimation.
 function heizkoerperNennwerteFreigegeben(c){return c?.type==='radiator'&&c.radiatorNominalConfirmed===true&&Number.isFinite(c.qn)&&c.qn>0&&c.qn<=100000&&heatingNumber(c.n,.1,5)&&heizkoerperReferenzPasst(c);}
 function uebernehmeBadheizkoerperBautiefe(c,typ){
  if(c.radiatorKind!=='bath')throw Error('Zuerst die Bauart Badheizkörper festlegen.');
  const ref=radiatorReference(c,typ);if(ref.depth===undefined)throw Error('Keine Badheizkörperreihe.');
  const wandabstand=Math.max(0,radiatorFootprint(c).near);
  if(wandabstand+ref.depth/2>.6)throw Error('Wandabstand und Tiefe sind zusammen zu groß.');
  c.visualDepth=ref.depth;c.visualWallOffset=wandabstand+ref.depth/2;c.confirmed=false;
 }
 // Only explicitly sourced, valid additive curves contribute to the design power.
 function heizkoerperLuefterFreigegeben(c){const f=c?.fanCurve;return c?.type==='radiator'&&f?.enabled===true&&heatingNumber(f.extraQN,0,100000)&&heatingNumber(f.n,.1,5)&&typeof f.source==='string'&&f.source.trim().length>0;}
 // The explicit 'preview' mode is used only to label an unverified assumption, never for sizing.
 function radiatorPower(c,flow,ret,T,includeFan=true,potenz=Math.pow){
   const qn=c.qn??0,n=c.n??1;if(![flow,ret,T,qn,n].every(Number.isFinite))return null;
   if(flow<ret)return null;
   if(flow===T&&ret===T)return 0;
   if(ret<=T)return null;
   const over=((flow+ret)/2-T)/50;
   const passive=qn*potenz(over,n),f=c.fanCurve;
   const zusatz=includeFan===true&&heizkoerperLuefterFreigegeben(c)||includeFan==='preview'&&f?.enabled===true&&heatingNumber(f.extraQN,0,100000)&&heatingNumber(f.n,.1,5);
   return passive+(zusatz?f.extraQN*potenz(over,f.n):0);
 }
 function validateHeating(c){
   if(c.type==='radiator')radiatorFootprint(c);
   if(c.radiatorKind!==undefined&&(c.type!=='radiator'||!Object.hasOwn(radiatorBauarten,c.radiatorKind)))throw Error('Ungültiger Heizkörpertyp.');
   if(c.radiatorNominalConfirmed!==undefined&&(c.type!=='radiator'||typeof c.radiatorNominalConfirmed!=='boolean'))throw Error('Ungültige Nennwertbestätigung.');
   if(c.thermostatMount!==undefined)validateThermostatMount(c);
   if(c.radiatorReference!==undefined){
     const ref=c.radiatorReference;
     if(c.type!=='radiator'||!ref||!Object.hasOwn(radiatorCatalog,ref.type)||!heatingNumber(ref.height,.3,.95)||!heatingNumber(ref.length,.4,3))throw Error('Ungültige Heizkörperreferenz.');
     if(ref.type==='10')radiatorReference({type:'radiator',height:ref.height,width:ref.length},ref.type);
   }
   if(c.badheizkoerperReferenz!==undefined){const ref=c.badheizkoerperReferenz;if(c.type!=='radiator'||c.radiatorReference!==undefined||!ref||!Object.hasOwn(badheizkoerperKatalog,ref.type)||!badheizkoerperReferenz({height:ref.height,width:ref.length},ref.type))throw Error('Ungültige Badheizkörperreferenz.');}
   if(c.fanCurve!==undefined){
     const f=c.fanCurve;
     if(c.type!=='radiator'||!f||typeof f.enabled!=='boolean'||!heatingNumber(f.extraQN,0,100000)||!heatingNumber(f.n,.1,5)||typeof f.source!=='string'||f.source.length>200)throw Error('Ungültige Lüfterkennlinie.');
   }
   if(c.hydraulic!==undefined){
     const h=c.hydraulic,mode=h?.mode??'kv';if(!['kv','flow'].includes(mode)||c.type!=='radiator'||!h||typeof h.valve!=='string'||h.valve.length>200||h.dpKPa!==null&&!heatingNumber(h.dpKPa,.1,300)||!Array.isArray(h.curve)||h.curve.length>30)throw Error('Ungültige Ventildaten.');
     if(h.curve.some((p,i)=>!Array.isArray(p)||p.length!==(mode==='flow'?4:2)||typeof p[0]!=='string'||!p[0].trim()||p[0].length>40||(mode==='flow'?(!heatingNumber(p[1],.1,10000)||!heatingNumber(p[2],.1,300)||!heatingNumber(p[3],p[2],300)):!heatingNumber(p[1],.0001,20))||h.curve.slice(0,i).some(q=>q[0]===p[0])))throw Error('Ungültige oder doppelte Ventilvoreinstellung.');
   }
 }

 // IMI HEIMEIER Eclipse standard 10–150 l/h: manufacturer's datasheet pp. 2, 5, 6.
 // The datasheet lists overlapping 10/15 kPa intervals at exactly 100 l/h;
 // conservatively require 15 kPa at the boundary. Catalog represents scale
 // marks (whole settings); actual Eclipse is stepless.
 const eclipseValveSource='https://assets.imi-hydronic.com/Documents/Catalogues/German_Int/PDF_low/Eclipse_IN_DE_lq.pdf';
 function eclipseValve(){
   return {mode:'flow',valve:'IMI Heimeier Eclipse 10–150 l/h (Datenblatt S. 2, 5, 6)',dpKPa:null,curve:Array.from({length:15},(_,i)=>[String(i+1),(i+1)*10,i<9?10:15,60])};
 }
 // Oventrop AQ: manufacturer datasheet DE-01201-11830-DB-V2335, p. 3.
 // The selected whole-scale marks are 1–17; the physical valve is stepless.
 // 60 kPa is the conservative low-noise design limit, not the 150 kPa control maximum.
 const oventropAqQuelle='https://badfabrik24.de/datasheets/Oventrop/BF24_ovdb_1183264-1.pdf#page=3';
 function oventropAqVentil(){
   const durchflussbereiche=Array.from({length:17},(_,index)=>{
     const einstellmarke=index+1,volumenstromLh=einstellmarke*10;
     return [String(einstellmarke),volumenstromLh,volumenstromLh<=130?10:15,60];
   });
   return {mode:'flow',valve:'Oventrop AQ 10–170 l/h (DE-01201-11830-DB-V2335, S. 3)',dpKPa:null,curve:durchflussbereiche};
 }
 // Pressure-dependent presets: only published tabular scale marks (no interpolated values).
 // P-band describes temperature deviation at the thermostatic head, not water spread.
 const exactSource='https://assets.imi-hydronic.com/Documents/Catalogues/German_Int/PDF_low/V-exact-II_IN_DE_low.pdf';
 const av9Source='https://cdn.oventrop.com/Pools/Files/manual/en/L_118370380_44947ab8-e1c6-4bad-97ba-4519377ba90e.pdf';
 const av6Source='https://download.sankom.net/dk/documentation/oventrop/dane%20techniczne/01%20armatura%20grzejnikowa/db_1183763_de.pdf';
 const valveCatalog={
  'v-exact-ii-1k':{label:'IMI Heimeier V-exact II (1 K)',values:[.049,.082,.130,.215,.246,.303,.335,.343],source:exactSource+'#page=5',pressureSource:exactSource+'#page=3',maxRecommended:20,closing:100,scope:'DN 10/15/20 mit Thermostatkopf; Skala 1–8. Empfohlen zur Geräuschbegrenzung: max. ca. 20 kPa. Schließdifferenzdruck am Thermostatkopf: max. 100 kPa, kein Betriebsziel.'},
  'v-exact-ii-2k':{label:'IMI Heimeier V-exact II (2 K)',values:[.049,.090,.150,.265,.330,.470,.590,.670],source:exactSource+'#page=5',pressureSource:exactSource+'#page=3',maxRecommended:20,closing:100,scope:'DN 10/15/20 mit Thermostatkopf; Skala 1–8. Empfohlen zur Geräuschbegrenzung: max. ca. 20 kPa. Schließdifferenzdruck am Thermostatkopf: max. 100 kPa, kein Betriebsziel.'},
  'av6-1k':{label:'Oventrop AV 6 (1 K)',values:[.055,.141,.221,.247,.28,.32],source:av6Source+'#page=19',pressureSource:av6Source+'#page=2',minRecommended:3,maxRecommended:20,closing:100,scope:'Herstellerdatenblatt 2014 (Archivkopie), AV 6, Skala 1–6. Empfohlener Regelbereich 3–20 kPa; max. Schließdifferenzdruck 100 kPa, kein Betriebsziel.'},
  'av6-1.5k':{label:'Oventrop AV 6 (1,5 K)',values:[.055,.170,.296,.370,.42,.49],source:av6Source+'#page=19',pressureSource:av6Source+'#page=2',minRecommended:3,maxRecommended:20,closing:100,scope:'Herstellerdatenblatt 2014 (Archivkopie), AV 6, Skala 1–6. Empfohlener Regelbereich 3–20 kPa; max. Schließdifferenzdruck 100 kPa, kein Betriebsziel.'},
  'av6-2k':{label:'Oventrop AV 6 (2 K)',values:[.055,.170,.313,.446,.56,.65],source:av6Source+'#page=19',pressureSource:av6Source+'#page=2',minRecommended:3,maxRecommended:20,closing:100,scope:'Herstellerdatenblatt 2014 (Archivkopie), AV 6, Skala 1–6. Empfohlener Regelbereich 3–20 kPa; max. Schließdifferenzdruck 100 kPa, kein Betriebsziel.'},
  'av9-1k':{label:'Oventrop AV 9 (1 K)',values:[.05,.09,.13,.17,.21,.25,.29,.33,.36],source:av9Source+'#page=15',pressureSource:av9Source+'#page=8',minRecommended:3,maxRecommended:20,closing:100,scope:'Hersteller-Betriebsanleitung 2020, AV 9, Skala 1–9. Empfohlener Regelbereich 3–20 kPa; max. Differenzdruck 100 kPa, kein Betriebsziel.'},
  'av9-2k':{label:'Oventrop AV 9 (2 K)',values:[.05,.09,.14,.20,.26,.32,.43,.57,.67],source:av9Source+'#page=16',pressureSource:av9Source+'#page=8',minRecommended:3,maxRecommended:20,closing:100,scope:'Hersteller-Betriebsanleitung 2020, AV 9, Skala 1–9. Empfohlener Regelbereich 3–20 kPa; max. Differenzdruck 100 kPa, kein Betriebsziel.'}
 };
 function catalogValve(key,dpKPa=null){
   const ref=Object.hasOwn(valveCatalog,key)?valveCatalog[key]:null;
   if(!ref)throw Error('Bitte eine Herstellerkennlinie auswählen.');
   return {mode:'kv',valve:ref.label,dpKPa:heatingNumber(dpKPa,.1,300)?dpKPa:null,curve:ref.values.map((kv,i)=>[String(i+1),kv])};
 }
 function valveCatalogMatch(h){
   if(!h||h.mode==='flow'||!Array.isArray(h.curve))return null;
   return Object.keys(valveCatalog).find(k=>h.valve===valveCatalog[k].label&&JSON.stringify(h.curve)===JSON.stringify(catalogValve(k).curve))??null;
 }
 function valveCatalogPressure(h){
   const key=valveCatalogMatch(h);if(!key||!heatingNumber(h.dpKPa,.1,300))return null;
   const ref=valveCatalog[key],p=h.dpKPa;
   return p>ref.closing?'beyond-maximum':p>ref.maxRecommended||p<(ref.minRecommended??0)?'outside-recommended':null;
 }
 function parseValveCurve(text,mode='kv'){
   if(!text.trim())return [];
   return text.trim().split(/\r?\n/).filter(s=>s.trim()).map(s=>{const parts=s.split(';').map(v=>v.trim());if(parts.length!==(mode==='flow'?4:2)||!parts[0]||!parts.slice(1).every(p=>/^\d+(?:[.,]\d+)?$/.test(p)))throw Error(mode==='flow'?'Je Zeile: Voreinstellung; l/h; min. kPa; max. kPa.':'Je Zeile: Voreinstellung; kv in m³/h, z. B. 2; 0,12.');return [parts[0],...parts.slice(1).map(p=>Number(p.replace(',','.')))];});
 }
 function valveMatch(flowLh,hydraulic){
   if(!heatingNumber(flowLh,0,1000000)||!hydraulic)return null;
   if(hydraulic.mode==='flow'){
     if(flowLh===0)return {mode:'flow',status:'off'};
     if(!hydraulic.valve.trim()||!hydraulic.curve.length)return {mode:'flow',status:'no-curve'};
     const candidates=hydraulic.curve.map(([setting,flow,min,max])=>({setting,flow,min,max})).sort((a,b)=>a.flow-b.flow),adequate=candidates.filter(p=>p.flow>=flowLh-1e-8);
     if(!adequate.length)return {mode:'flow',status:'insufficient',maxFlow:candidates.at(-1).flow};
     if(!heatingNumber(hydraulic.dpKPa,.1,300))return {mode:'flow',status:'pressure-unverified',...adequate[0]};
     const match=adequate.find(p=>hydraulic.dpKPa>=p.min&&hydraulic.dpKPa<=p.max);
     return match?{mode:'flow',status:match.flow>flowLh*1.1?'over':'ok',...match}:{mode:'flow',status:'pressure-range',...adequate[0]};
   }
   if(!heatingNumber(hydraulic.dpKPa,.1,300))return null;
   const root=Math.sqrt(hydraulic.dpKPa/100),kv=flowLh/1000/root;
   const candidates=(hydraulic.curve||[]).map(([setting,k])=>({setting,kv:k,flow:1000*k*root})).sort((a,b)=>a.flow-b.flow);
   if(flowLh===0)return {kv,status:'off'};
   if(!candidates.length||!hydraulic.valve.trim())return {kv,status:'no-curve'};
   const match=candidates.find(p=>p.flow>=flowLh-1e-8);
   return match?{kv,status:match.flow>flowLh*1.1?'over':'ok',...match,requiredKv:kv}:{kv,status:'insufficient',maxFlow:candidates.at(-1).flow};
 }
 function hydraulicDesign(model,roomResult,c){
   const d=model.flow-model.return;
   if(!roomResult||!Number.isFinite(roomResult.load))return {status:'missing-load'};
   // Kein Sollvolumenstrom ohne Heizbedarf; eine aktive Spreizung wird erst für
   // eine positive Last benötigt. Die tatsächliche Kennlinie bleibt unverändert geprüft.
   const keinHeizbedarf=roomResult.load===0;
   const abgleichAus=(total,issues=[])=>({status:'off',load:0,designFlow:0,spread:Number.isFinite(d)&&d>=0?d:null,total,valve:{status:'off'},...(issues.length?{issues}:{})});
   if(!keinHeizbedarf&&(!Number.isFinite(d)||d<=0||model.return<=roomResult.T))return {status:'invalid-temperatures'};
   const rs=model.components.filter(x=>x.type==='radiator'&&x.room===c.room),raum=model.rooms?.find(r=>r.id===c.room)??roomResult.r??{id:c.room},pruefpunkte=model.version>=10?heizkoerperPruefpunkte(raum,rs):[];
   if(pruefpunkte.length||model.version>=10&&roomResult.thermalReview?.emitterReady===false){
     const issues=pruefpunkte.length?pruefpunkte:(roomResult.thermalReview.issues??[]).filter(istHeizkoerperPruefpunkt);
     return keinHeizbedarf?abgleichAus(null,issues):{status:'unconfirmed-emitter',issues};
   }
   const p=rs.map(x=>radiatorPower(x,model.flow,model.return,roomResult.T));
   if(!p.every(Number.isFinite))return keinHeizbedarf?abgleichAus(null):{status:'no-capacity'};
   const total=p.reduce((a,b)=>a+b,0),own=p[rs.findIndex(x=>x.id===c.id)];
   if(keinHeizbedarf)return abgleichAus(total);
   if(!(total>0)||!(own>0))return {status:'no-capacity'};
   const load=roomResult.load*own/total,designFlow=load/(1.163*d);
   // Flow at target spread is an energy-balance design target only. With surplus
   // power, a thermostat may throttle, and the actual return is not fixed.
   const adequate=total>=roomResult.load-1e-6;
   let feasibleSpread=null,adjustedFlow=null;
   // At the configured supply, solve the mean-temperature characteristic for
   // each radiator's assigned heat. Refuse returns below the room temperature.
   const minRet=roomResult.T+.1, qMin=radiatorPower(c,model.flow,minRet,roomResult.T),qMax=radiatorPower(c,model.flow,model.flow,roomResult.T);
   if(load>=qMin-1e-8&&load<qMax-1e-8){let lo=minRet,hi=model.flow;for(let i=0;i<60;i++){let mid=(lo+hi)/2;if(radiatorPower(c,model.flow,mid,roomResult.T)<load)lo=mid;else hi=mid;}feasibleSpread=model.flow-hi;if(feasibleSpread>=.1)adjustedFlow=load/(1.163*feasibleSpread);}
   return {status:adequate?'ok':'insufficient',load,total,own,spread:d,designFlow,feasibleSpread,adjustedFlow,
     valve:adequate?valveMatch(designFlow,c.hydraulic):null};
 }
 /** One monotonic inverse of the canonical radiator power law, independent of geometry, HA and UI.
  * Supply temperature is the highest required temperature across heated rooms. Return is either
  * derived from an explicitly specified spread or an explicit fixed/observed return temperature.
  */
 function heiztemperaturAusRaumlast(model,raumlast,optionen){
   const {ruecklaufArt,spreizung,ruecklauf,maxVorlauf=90}=optionen??{},berechnet=ruecklaufArt==='spread';
   if(!['spread','fixed'].includes(ruecklaufArt)||!heatingNumber(maxVorlauf,10,150)||(berechnet?spreizung!==0&&!heatingNumber(spreizung,.1,60):!heatingNumber(ruecklauf,0,150)))return {status:'invalid',rooms:[],flow:null,return:null,load:raumlast?.total??null};
   const heated=(raumlast?.rooms??[]).filter(x=>!isSpecial(x.r)),rows=[],heizkoerper=new Map(),raeume=new Map((model.rooms??[]).map(r=>[r.id,r]));
   for(const bauteil of model.components??[])if(bauteil.type==='radiator'){if(!heizkoerper.has(bauteil.room))heizkoerper.set(bauteil.room,[]);heizkoerper.get(bauteil.room).push(bauteil);}
   for(const r of heated){
     if(!Number.isFinite(r.load)||!Number.isFinite(r.T)){rows.push({name:r.r.name,status:'unknown',load:null});continue;}
     if(r.load<=1e-8){rows.push({name:r.r.name,status:'off',load:0,flow:null});continue;}
     if(berechnet&&spreizung===0)return {status:'invalid',rooms:[],flow:null,return:null,load:raumlast?.total??null};
     const cs=heizkoerper.get(r.r.id)??[];
     const pruefpunkte=model.version>=10?heizkoerperPruefpunkte(raeume.get(r.r.id)??r.r,cs):[];
     if(pruefpunkte.length||model.version>=10&&r.thermalReview?.emitterReady===false||cs.some(c=>!heatingNumber(c.qn,0,1000000)||!heatingNumber(c.n,.1,5))){rows.push({name:r.r.name,status:'unknown',load:r.load,...(pruefpunkte.length?{issues:pruefpunkte}:{})});continue;}
     const low=berechnet?r.T+spreizung+.1:ruecklauf+.1,ret=t=>berechnet?t-spreizung:ruecklauf;
     // Every emitter in one evaluation uses the same temperature difference.
     // Reuse only the exponent term; preserve the canonical formula and
     // addition order exactly (important at the bisection thresholds).
     const capacity=t=>{
       const potenzen=new Map(),rueck=ret(t);
       const potenz=(basis,exponent)=>{if(!potenzen.has(exponent))potenzen.set(exponent,Math.pow(basis,exponent));return potenzen.get(exponent);};
       return cs.reduce((sum,c)=>sum+radiatorPower(c,t,rueck,r.T,true,potenz),0);
     };
     if(!cs.length||low>maxVorlauf||!berechnet&&ruecklauf<r.T+.1||capacity(maxVorlauf)<r.load-1e-7){rows.push({name:r.r.name,status:'insufficient',load:r.load,maxPower:low>maxVorlauf||!berechnet&&ruecklauf<r.T+.1?0:capacity(maxVorlauf)});continue;}
     let lo=low,hi=maxVorlauf;for(let i=0;i<60;i++){const mid=(lo+hi)/2;if(capacity(mid)<r.load)lo=mid;else hi=mid;}
     rows.push({name:r.r.name,status:'ok',load:r.load,flow:hi,minReturn:capacity(low)>=r.load});
   }
   if(!heated.length||rows.some(r=>r.status==='unknown'||r.status==='insufficient'))return {status:'infeasible',rooms:rows,limiting:rows.filter(r=>r.status==='unknown'||r.status==='insufficient').map(r=>r.name).join(', '),flow:null,return:null,load:raumlast?.total??null};
   const needed=rows.filter(r=>r.status==='ok').sort((a,b)=>b.flow-a.flow);
   if(!needed.length)return {status:'off',rooms:rows,flow:null,return:null,load:0};
   const flow=needed[0].flow;return {status:'ok',rooms:rows,flow,return:berechnet?flow-spreizung:ruecklauf,limiting:needed.filter(r=>Math.abs(r.flow-flow)<.01).map(r=>r.name).join(', '),load:raumlast.total,minReturn:needed[0].minReturn};
 }
 function heatCurve(model,outside,spread,maxFlow=90){
   if(!heatingNumber(outside,-80,70)||spread!==0&&!heatingNumber(spread,.1,60)||!heatingNumber(maxFlow,10,150))return {status:'invalid',rooms:[]};
   return heiztemperaturAusRaumlast(model,calc({...model,outside},'design'),{ruecklaufArt:'spread',spreizung:spread,maxVorlauf:maxFlow});
 }
 function modelBounds(model,kontext=null){let bb=[...model.rooms.map(r=>(kontext?kontext.geometrie(r):geometry(r)).bbox),...(model.outdoorAreas??[]).map(flaeche=>geometry({points:flaeche.points}).bbox)];if(!bb.length)return [0,0,8,6];for(const c of model.components.filter(exteriorShutter)){const r=model.rooms.find(r=>r.id===c.room),w=r&&(kontext?kontext.geometrie(r):geometry(r)).walls.find(w=>w.id===c.wall);if(!w)continue;const d=(kontext?.eigenschaften?kontext.eigenschaften(r,w):wallProps(model,r,w,kontext)).thickness+shutterVisualDepth(c),n=normal(w),a=position(w,c.offset).map((v,i)=>v+n[i]*d),b=position(w,c.offset+c.width).map((v,i)=>v+n[i]*d);bb.push([Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[0],b[0]),Math.max(a[1],b[1])]);}return [Math.min(...bb.map(x=>x[0]))-.5,Math.min(...bb.map(x=>x[1]))-.5,Math.max(...bb.map(x=>x[2]))+.5,Math.max(...bb.map(x=>x[3]))+.5];}
 function wallOffset(w,x,y){return clamp(dot(sub([x,y],w.a),tangent(w)),0,w.len);}
 function closestWall(model,x,y,roomId=null){let best=null;for(const r of model.rooms){if(roomId&&r.id!==roomId)continue;for(const w of geometry(r).walls){const offset=wallOffset(w,x,y),p=position(w,offset),dist=mag(sub([x,y],p));if(!best||dist<best.dist)best={r,w,offset,dist};}}return best;}
 function addComponent(model,type,r,w,offset){const t=types[type];if(!t||!r||!w)return null;if(['radiator','ventilation'].includes(type)&&isSpecial(r))throw Error('Keine Heizkörper oder Lüftungsgeräte in einer Referenzzone.');const c={id:uid(),room:r.id,wall:w.id,type,width:Math.min(t.width,w.len),height:Math.min(t.height,r.h),sill:Math.min(t.sill,Math.max(0,r.h-t.height)),offset:0,u:t.u??0,qn:t.qn??1000,n:t.n??1.3,confirmed:false};c.offset=round(clamp(offset-c.width/2,0,w.len-c.width));const range=junctionRange(model,w,c,[c],0,w.len-c.width,c.offset,false);if(!range)throw Error(type==='radiator'?'Kein kollisionsfreier Heizkörperbereich an dieser Wand.':'Kein freier Öffnungsbereich zwischen den Wandanschlüssen.');const low=range.radiator?Math.ceil((range.lo-1e-8)*1000)/1000:range.lo,high=range.radiator?Math.floor((range.hi+1e-8)*1000)/1000:range.hi;if(low>high+1e-8)throw Error('Kein gültiger Abstand innerhalb der Wand.');c.offset=round(clamp(c.offset,low,high));if(['window','balcony'].includes(type)){const methode=fensterWertMethode(model);if(methode!=='legacy')c.u=0;if(methode!=='pauschal'&&model.windowThermalDefaults)Object.assign(c,model.windowThermalDefaults);}if(type==='ventilation'){const previous=JSON.parse(JSON.stringify(model)),limit=w.len-c.width,obs=model.components.filter(x=>x.room===r.id&&x.wall===w.id&&x.type!=='radiator'&&Math.min(x.sill+x.height,c.sill+c.height)-Math.max(x.sill,c.sill)>.001),wanted=c.offset,available=[wanted,0,limit,...obs.flatMap(x=>[x.offset-c.width,x.offset+x.width])].filter(x=>x>=-1e-8&&x<=limit+1e-8).map(x=>clamp(x,0,limit)).filter(x=>!obs.some(o=>Math.min(x+c.width,o.offset+o.width)-Math.max(x,o.offset)>.0005)).sort((x,y)=>Math.abs(x-wanted)-Math.abs(y-wanted));if(!available.length)throw Error('Kein freier Platz für Lüftungsgerät an dieser Wand.');c.offset=available[0];model.components.push(c);try{assertComponentEdits(model,previous,[c.id]);}catch(e){model.components.pop();throw e;}upgradeProjectVersion(model);return c;}model.components.push(c);return c;}
 // The heat table is authoritative: a fully glazed wall has zero residual
 // wall area but the opening still carries its own U*A*dT. Summarize only
 // actual, nonzero areas; preserve unknown and signed gains independently.
 function wandWaermestromBeschriftung(details,wand){
  const rows=details.filter(d=>d.w?.id===wand.id&&Number.isFinite(d.area)&&d.area>1e-8),gruppen=new Map();
  for(const d of rows){const key=d.c?'oeffnung:'+d.c.id:'wand',eintrag=gruppen.get(key)??{name:d.c?types[d.c.type]?.label??'Öffnung':'Wand',werte:[]};eintrag.werte.push(d.q);gruppen.set(key,eintrag);}
  if(![...gruppen.values()].some(e=>e.werte.some(Number.isFinite)))return '';
  return [...gruppen.values()].map(({name,werte})=>name+' '+(werte.every(Number.isFinite)?fmt(werte.reduce((sum,q)=>sum+q,0),0):'–')+' W').join(' · ');
 }
 function colorByQ(q){return !Number.isFinite(q)?'#8596a7':q<-.1?'#4fb7f0':q>100?'#f68e53':q>20?'#f6be69':'#b9cfda';}
 const pts=a=>a.map(p=>p.map(x=>round(x,3)).join(',')).join(' ');
 function componentGaps(w,c){return {start:round(c.offset,3),width:round(c.width,3),end:round(w.len-c.offset-c.width,3),center:round((w.len-c.width)/2,3)};}
 const joinableTypes=['window','balcony','door'];
 const isAutoGrouped=c=>!c.groupId&&!c.groupDetached;
 function explicitGroup(model,c){return c.groupId?model.components.filter(a=>a.groupId===c.groupId&&a.room===c.room&&a.wall===c.wall):[];}
 function assertGroupMetadata(model){
  const groups=new Map();
  for(const c of model.components){
   if(c.groupDetached!==undefined&&typeof c.groupDetached!=='boolean'||c.groupId!==undefined&&(typeof c.groupId!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(c.groupId))||c.groupLocked!==undefined&&typeof c.groupLocked!=='boolean'||(!c.groupId&&c.groupLocked!==undefined)||c.groupId&&c.groupDetached||c.groupId&&typeof c.groupLocked!=='boolean')throw Error('Ungültige Bauteilgruppen-Daten.');
   if(!c.groupId)continue;
   const a=groups.get(c.groupId);if(a&&(a.room!==c.room||a.wall!==c.wall||a.groupLocked!==c.groupLocked))throw Error('Eine Bauteilgruppe muss an derselben Wand bleiben und dieselbe Sperre haben.');groups.set(c.groupId,c);
  }
  return true;
 }
 function setDetached(c){delete c.groupId;delete c.groupLocked;delete c.groupWidthConstraint;c.groupDetached=true;}
 function cleanGroup(model,id){if(!id)return;const rest=model.components.filter(a=>a.groupId===id);if(rest.length===1)setDetached(rest[0]);}
 function unlinkComponent(model,c){if(c.groupWidthConstraint!==undefined)throw Error("Zuerst die Gesamtbreiten-Sperre der Fenstergruppe lösen.");const id=c.groupId;setDetached(c);cleanGroup(model,id);}
 function enableAutoGroup(c){if(c.groupId)throw Error('Zuerst aus der festen Gruppe lösen.');delete c.groupDetached;}
 function linkComponents(model,c,other=null){
  if(other&&other.id===c.id)throw Error('Zwei unterschiedliche Bauteile auswählen.');
  if(other&&(c.room!==other.room||c.wall!==other.wall))throw Error('Nur Bauteile derselben Wand können verbunden werden.');
  const members=[...new Map([...openingGroup(model,c),...(other?openingGroup(model,other):[])].map(a=>[a.id,a])).values()];
  if(members.length<2)throw Error('Mindestens zwei Bauteile auswählen.');
  if(members.some(a=>a.groupWidthConstraint!==undefined))throw Error('Zuerst die Gesamtbreiten-Sperre der Fenstergruppe lösen.');
  const id=c.groupId||other?.groupId||'group-'+uid();
  for(const a of members){a.groupId=id;a.groupLocked=true;delete a.groupDetached;}
  assertGroupMetadata(model);return members;
 }
 function setGroupLocked(model,c,locked){const members=explicitGroup(model,c);if(members.length<2)throw Error('Zuerst Bauteile verbinden.');for(const a of members)a.groupLocked=!!locked;return members;}
 function movementGroup(model,c,snapEnabled){return c.groupId?(c.groupLocked?explicitGroup(model,c):[c]):snapEnabled?openingGroup(model,c):[c];}
 // Compare only newly introduced overlaps. Imported examples can contain existing overlaps/invalid measurements,
 // and must remain loadable while the user corrects them.
 const overlapArea=(a,b)=>a.room!==b.room||a.wall!==b.wall||a.type==='radiator'||b.type==='radiator'||exteriorShutter(a)!==exteriorShutter(b)?0:Math.max(0,Math.min(a.offset+a.width,b.offset+b.width)-Math.max(a.offset,b.offset))*Math.max(0,Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill));

 // Opposite rooms terminate at transverse walls. Their physical wall bands
 // project onto the host wall and form forbidden intervals for openings.
 const isOpening=c=>['door','window','balcony'].includes(c.type)||c.type==='shutter'&&['aufsatz','sturz'].includes(c.shutterVariant);
 function wallJunctions(model,r,w,kontext=null){
 const zones=[];
 for(const c of (kontext?kontext.kontakte(r,w):wallContacts(model,r,w))){const cg=(kontext?kontext.geometrie(c.r):geometry(c.r));for(const point of [c.w.a,c.w.b]){
 const pos=dot(sub(point,w.a),tangent(w));if(pos<=.001||pos>=w.len-.001)continue;
 // Ignore an opposing endpoint outside this actual common segment.
 const global=pos+w.lo;if(global<c.lo-.002||global>c.hi+.002)continue;
 for(const a of cg.walls){if(a.id===c.w.id||Math.min(mag(sub(a.a,point)),mag(sub(a.b,point)))>.0011||Math.abs(dot(tangent(a),tangent(w)))>.99999)continue;
 const along=dot(point,tangent(a)),sec=wallSections(model,c.r,a,kontext).find(s=>s.z0===0&&along>=s.lo-.001&&along<=s.hi+.001),t=sec?.contact?(sec.contact.gap||wallProps(model,c.r,a,kontext).thickness):wallProps(model,c.r,a,kontext).thickness;
 const from=sec?.contact&&!sec.contact.gap?-t/2:0,to=from+t,projection=dot(normal(a),tangent(w));
 const lo=clamp(pos+Math.min(from*projection,to*projection),0,w.len),hi=clamp(pos+Math.max(from*projection,to*projection),0,w.len);
 if(hi-lo>.001)zones.push({lo:round(lo,3),hi:round(hi,3),room:c.r.name});
 }}}
 return zones.sort((a,b)=>a.lo-b.lo||a.hi-b.hi).reduce((out,z)=>{const a=out.at(-1);if(a&&z.lo<=a.hi+.0005){a.hi=Math.max(a.hi,z.hi);return out;}out.push({...z});return out;},[]);
 }
 function junctionOverlap(model,c,kontext=null){if(!isOpening(c))return 0;const r=model.rooms.find(r=>r.id===c.room),w=r&&(kontext?kontext.geometrie(r):geometry(r)).walls.find(w=>w.id===c.wall);return w?wallJunctions(model,r,w,kontext).reduce((sum,z)=>sum+Math.max(0,Math.min(c.offset+c.width,z.hi)-Math.max(c.offset,z.lo)),0):0;}
 function assertJunctionEdits(model,previous,changedIds=null,kontextVorher=berechnungsKontext(previous),kontextNachher=berechnungsKontext(model)){
 const old=new Map(previous.components.map(c=>[c.id,c])),ids=changedIds&&new Set(changedIds);
 for(const c of model.components){if(!isOpening(c)||ids&&!ids.has(c.id))continue;const prior=old.get(c.id),before=prior?junctionOverlap(previous,prior,kontextVorher):0,after=junctionOverlap(model,c,kontextNachher);if(after>Math.max(.001,before+.001))throw Error(types[c.type].label+' – quer anschließende Trennwand liegt im Öffnungsbereich. Abstand oder Wandmaß korrigieren.');}
 }
 // A radiator is a body, not a line/opening. visualWallOffset is the
 // centre plane's measured inward distance (NeoPlan import convention).
 // Thermostat mounting is optional visual metadata, independent of all HA bindings and radiator power.
 const thermostatMountDefault=Object.freeze({side:'left',level:'top',axis:'vertical'});
 function validateThermostatMount(c){const m=c.thermostatMount;if(c.type!=='radiator'||!m||typeof m!=='object'||Array.isArray(m)||Object.keys(m).length!==3||!['left','right'].includes(m.side)||!['top','bottom'].includes(m.level)||!['room','along','vertical'].includes(m.axis))throw Error('Ungültige Thermostatmontage.');return m;}
 function setThermostatMount(c,m){if(c.type!=='radiator')throw Error('Thermostatmontage nur an Heizkörpern.');if(m===null){delete c.thermostatMount;return;}validateThermostatMount({...c,thermostatMount:m});c.thermostatMount={...m};}
 function thermostatGeometry(c,w){
  const body=radiatorFootprint(c),t=tangent(w),n=normal(w),reverse=cross(t,n)>0,room=[-n[0],-n[1],0],vertical=[0,0,1],radius=Math.min(.045,body.depth*.42,c.width*.16,c.thermostatMount?c.height*.16:Infinity),h=radius*1.65;
  const add=(a,b,k)=>a.map((v,i)=>v+b[i]*k),at=(x,d,z)=>[...position(w,c.offset+x).map((v,i)=>v-n[i]*d),z];
  if(!c.thermostatMount){const base=at(Math.min(c.width/2,.095),body.center,c.sill+c.height+.004);return {base,tip:add(base,vertical,h),axis:vertical,u:[...t,0],v:[...n,0],radius,h,legacy:true};}
  const m=validateThermostatMount(c),atStart=(m.side==='left')!==reverse,x=atStart?0:c.width,sign=atStart?-1:1,side=[t[0]*sign,t[1]*sign,0],top=m.level==='top',z=c.sill+(top?c.height-radius:radius);let base,axis,u,v;
  if(m.axis==='room'){base=add(at(x,body.far+.004,z),side,radius*1.05);axis=room;u=[...t,0];v=vertical;}
  else if(m.axis==='along'){base=add(at(x,body.center,z),side,.004);axis=side;u=room;v=vertical;}
  else{base=at(x-sign*Math.min(c.width/2,.095),body.center,c.sill+(top?c.height+.004:-.004));axis=[0,0,top?1:-1];u=[...t,0];v=[...n,0];}
  return {base,tip:add(base,axis,h),axis,u,v,radius,h,legacy:false};
 }
 function radiatorFootprint(c){
  // A drawing default is only for legacy data without a dimension, never for a supplied invalid dimension.
  const depth=Object.hasOwn(c,'visualDepth')?c.visualDepth:.13,center=Object.hasOwn(c,'visualWallOffset')?c.visualWallOffset:.1;
  if(!heatingNumber(depth,.01,2))throw Error('Ungültige Heizkörper-Bautiefe: 0,01 bis 2 m erforderlich.');
  if(!heatingNumber(center,0,.6))throw Error('Ungültiger Heizkörper-Mittelpunktabstand zur Wand: 0 bis 0,6 m erforderlich.');
  return {depth,center,near:center-depth/2,far:center+depth/2};
 }
 function radiatorContext(model,r,w,c,kontext=null){
  const g=kontext?kontext.geometrie(r):geometry(r),t=tangent(w),n=normal(w),local=p=>[dot(sub(p,w.a),t),-dot(sub(p,w.a),n)],body=radiatorFootprint(c),obstacles=[];
  // Faces in a true physical gap are already outside the clear room. Legacy
  // touching shared walls instead have a half-thickness on either side.
  // Account for their transverse bands, but not the radiator's host wall.
  for(const a of g.walls){if(a.id===w.id)continue;const ys=[local(a.a)[1],local(a.b)[1]],thick=wallProps(model,r,a,kontext).thickness;
   if(Math.min(...ys)-thick/2>body.far+.001||Math.max(...ys)+thick/2<body.near-.001)continue;
   if(!(kontext?kontext.kontakte(r,a):wallContacts(model,r,a)).some(x=>!x.gap))continue;
   for(const s of wallSections(model,r,a,kontext)){if(!s.contact||s.contact.gap||Math.min(s.z1,c.sill+c.height)-Math.max(s.z0,c.sill)<=.0005)continue;obstacles.push(wallBand(model,r,a,s,kontext).map(local));}
  }
  return {body,faces:faces(g).map(p=>p.map(local)),boundaries:[...g.walls.map(a=>[local(a.a),local(a.b)]),...obstacles.flatMap(p=>p.map((a,i)=>[a,p[(i+1)%p.length]]))],obstacles};
 }
 function radiatorCollisionAt(ctx,c,offset){
  const {near,far,depth}=ctx.body,x=offset,y=x+c.width,poly=[[x,near],[y,near],[y,far],[x,far]];
  const area=c.width*depth,inside=ctx.faces.reduce((sum,f)=>sum+polygonsIntersection(poly,f),0),blocked=ctx.obstacles.reduce((sum,f)=>sum+polygonsIntersection(poly,f),0);
  return Math.max(0,area-inside)+blocked;
 }
 function radiatorCollision(model,c,kontext=null){if(c.type!=='radiator')return 0;const r=model.rooms.find(r=>r.id===c.room),w=r&&(kontext?kontext.geometrie(r):geometry(r)).walls.find(w=>w.id===c.wall);return w?radiatorCollisionAt(radiatorContext(model,r,w,c,kontext),c,c.offset):0;}
 function radiatorOffsetIntervals(model,r,w,c){
  const max=w.len-c.width;if(max<-.000001)return [];
  const ctx=radiatorContext(model,r,w,c),{near,far}=ctx.body,points=[0,Math.max(0,max)],eps=1e-8,add=x=>{for(const q of [x,x-c.width])if(q>=-eps&&q<=max+eps)points.push(clamp(q,0,Math.max(0,max)));};
  // Every change in containment occurs when a left/right body edge reaches
  // a boundary vertex or a boundary's intersection with either depth edge.
  for(const [a,b] of ctx.boundaries){for(const p of [a,b])if(p[1]>=near-eps&&p[1]<=far+eps)add(p[0]);for(const y of [near,far])if(Math.abs(a[1]-b[1])>eps&&(y-a[1])*(y-b[1])<=eps){const u=(y-a[1])/(b[1]-a[1]);if(u>=-eps&&u<=1+eps)add(a[0]+u*(b[0]-a[0]));}}
  const xs=points.sort((a,b)=>a-b).filter((x,i,a)=>i===0||x-a[i-1]>eps),ranges=[],ok=x=>radiatorCollisionAt(ctx,c,x)<=1e-7;
  for(let i=0;i<xs.length;i++){const x=xs[i],y=xs[i+1];if(ok(x))ranges.push([x,x]);if(y!==undefined&&ok((x+y)/2))ranges.push([x,y]);}
  return ranges.sort((a,b)=>a[0]-b[0]).reduce((out,q)=>{const a=out.at(-1);if(a&&q[0]<=a[1]+eps)a[1]=Math.max(a[1],q[1]);else out.push(q);return out;},[]);
 }
 function assertRadiatorEdits(model,previous,changedIds=null,kontextVorher=berechnungsKontext(previous),kontextNachher=berechnungsKontext(model)){
  const old=new Map(previous.components.map(c=>[c.id,c])),ids=changedIds&&new Set(changedIds),shape=m=>JSON.stringify(m.rooms.map(r=>[r.id,r.points??r.rects,r.h,Object.entries(r.walls??{}).map(([k,v])=>[k,v.thickness])])),geometryChanged=shape(model)!==shape(previous);
  for(const c of model.components){if(c.type!=='radiator'||ids&&!ids.has(c.id))continue;const prior=old.get(c.id);if(prior&&!geometryChanged&&['room','wall','offset','width','sill','height','visualDepth','visualWallOffset'].every(k=>prior[k]===c[k]))continue;
   const before=prior?radiatorCollision(previous,prior,kontextVorher):0,after=radiatorCollision(model,c,kontextNachher);
   if(after>Math.max(.000001,before+.000001))throw Error('Heizkörper kollidiert mit einer Nachbarwand. Breite, Tiefe oder Wandabstand korrigieren.');
  }
 }
 // Compute all allowed positions for a rigid group, then keep the connected
 // free interval containing its start. Dragging cannot jump across a junction.
 function junctionRange(model,w,c,members,min,max,wanted,keepSegment=true){
 const r=model.rooms.find(r=>r.id===c.room);if(!r)return {lo:min,hi:max,limited:false};
 const zs=wallJunctions(model,r,w),forbidden=[];for(const a of members){if(!isOpening(a))continue;const relative=a.offset-c.offset;for(const z of zs)forbidden.push([z.lo-a.width-relative,z.hi-relative]);}
 if(!forbidden.length&&!members.some(a=>a.type==='radiator'))return {lo:min,hi:max,limited:false};
 let allowed=[[min,max]];for(const [lo,hi] of forbidden){allowed=allowed.flatMap(([a,b])=>hi<=a+.0005||lo>=b-.0005?[[a,b]]:[[a,Math.min(b,lo)],[Math.max(a,hi),b]].filter(x=>x[1]>=x[0]-.0005));}
 for(const a of members){if(a.type!=='radiator')continue;const relative=a.offset-c.offset,intervals=radiatorOffsetIntervals(model,r,w,a).map(([lo,hi])=>[lo-relative,hi-relative]);allowed=allowed.flatMap(([l,h])=>intervals.map(([lo,hi])=>[Math.max(l,lo),Math.min(h,hi)]).filter(([lo,hi])=>hi>=lo-1e-8));}
 if(!allowed.length)return null;
 const current=keepSegment&&allowed.find(([a,b])=>c.offset>=a-.0005&&c.offset<=b+.0005),dist=a=>Math.abs(wanted-clamp(wanted,a[0],a[1]));
 const chosen=current||allowed.sort((a,b)=>dist(a)-dist(b)||Math.abs(c.offset-clamp(c.offset,a[0],a[1]))-Math.abs(c.offset-clamp(c.offset,b[0],b[1])))[0];
 return {lo:chosen[0],hi:chosen[1],limited:wanted<chosen[0]-.0005||wanted>chosen[1]+.0005,radiator:members.some(a=>a.type==='radiator')};
 }
 function assertComponentEdits(model,previous,changedIds){
  // Both states are read-only during validation. Their geometry and wall
  // projections must remain separate even if room/component IDs are unchanged.
  const kontextVorher=berechnungsKontext(previous),kontextNachher=berechnungsKontext(model);
  assertJunctionEdits(model,previous,changedIds,kontextVorher,kontextNachher);assertRadiatorEdits(model,previous,changedIds,kontextVorher,kontextNachher);const ids=new Set(changedIds),old=new Map(previous.components.map(c=>[c.id,c]));
  for(const a of model.components){if(!ids.has(a.id))continue;const r=model.rooms.find(x=>x.id===a.room),w=r&&kontextNachher.geometrie(r).walls.find(x=>x.id===a.wall);
   if(!w||a.offset<-.0005||a.offset+a.width>w.len+.0005||a.sill<0||a.sill+a.height>r.h+.0005)throw Error('Bauteil passt nicht in die Wand. Maße oder Abstand korrigieren.');
   // An overlap can only increase on the current room/wall. Old-only peers
   // have zero current overlap; the original ID pair still determines the
   // old overlap for every new peer, including a wall/room reassignment.
   const oldA=old.get(a.id);
   for(const b of kontextNachher.bauteile(r,w)){if(a.id===b.id)continue;const area=overlapArea(a,b),oldB=old.get(b.id),was=oldA&&oldB?overlapArea(oldA,oldB):0;if(area>Math.max(.000001,was+.000001))throw Error('Bauteile würden sich überlappen.');}
  }
 }
 function offsetMembers(model,c,w,wanted,{all=true}={}){
  const members=all&&c.groupId&&c.groupLocked?explicitGroup(model,c):[c],delta=round(wanted-c.offset,3),positions=members.map(a=>({a,offset:round(a.offset+delta,3)}));
  if(!w||positions.some(({a,offset})=>offset<-.0005||offset+a.width>w.len+.0005))throw Error('Bauteilgruppe passt nicht innerhalb der Wand. Sperre lösen oder anderen Abstand wählen.');
  for(const p of positions){if(Math.abs(p.a.offset-p.offset)>=.0005){p.a.offset=p.offset;p.a.confirmed=false;}}return members.map(a=>a.id);
 }

 // One transient projection of all objects on a wall. It is local to a
 // preview/read operation; no grouping state survives an object edit.
 function wandGruppenKontext(bauteile){
  const oeffnungen=bauteile.filter(x=>isAutoGrouped(x)&&joinableTypes.includes(x.type)),heizkoerper=bauteile.filter(x=>x.type==='radiator'&&isAutoGrouped(x));
  const eigeneOeffnungen=new Set(oeffnungen),eindeutigeIds=new Set(oeffnungen.map(x=>x.id)).size===oeffnungen.length;
  const gruppenJeOeffnung=new Map(),zuordnungJeHeizkoerper=new Map();let fenstergruppen=null;
  const cluster=c=>{
   if(!joinableTypes.includes(c.type)||!isAutoGrouped(c))return [c];
   if(gruppenJeOeffnung.has(c))return gruppenJeOeffnung.get(c);
   const group=[c],seen=new Set([c.id]);
   for(let i=0;i<group.length;i++){const a=group[i];for(const b of oeffnungen){if(seen.has(b.id))continue;const touch=Math.abs(a.offset+a.width-b.offset)<=.001||Math.abs(b.offset+b.width-a.offset)<=.001,vertical=Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill)>.001;if(touch&&vertical){seen.add(b.id);group.push(b);}}}
   group.sort((a,b)=>a.offset-b.offset);gruppenJeOeffnung.set(c,group);
   // For distinct offsets, every member has the same sorted connected group.
   // Equal offsets retain the previous seed-specific stable ordering (including
   // ties used for the radiator match); detached/snapshot seeds never alias an
   // actual model object merely because their IDs happen to be equal.
   if(eindeutigeIds&&eigeneOeffnungen.has(c)&&group.every((x,i)=>Number.isFinite(x.offset)&&(i===0||x.offset!==group[i-1].offset)))for(const x of group)gruppenJeOeffnung.set(x,group);
   return group;
  };
  const gruppenMitFenster=()=>{
   if(fenstergruppen===null){fenstergruppen=[];const seen=new Set();for(const a of oeffnungen){if(!['window','balcony'].includes(a.type)||seen.has(a.id))continue;const group=cluster(a);for(const x of group)seen.add(x.id);fenstergruppen.push(group);}}
   return fenstergruppen;
  };
  const heizkoerperZuordnung=c=>{
   if(c.type!=='radiator'||!isAutoGrouped(c))return [];
   if(zuordnungJeHeizkoerper.has(c))return zuordnungJeHeizkoerper.get(c);
   const matches=[];
   for(const group of gruppenMitFenster()){
    const windows=group.filter(x=>x.type==='window'&&c.sill+c.height<=x.sill+.001&&Math.min(x.offset+x.width,c.offset+c.width)-Math.max(x.offset,c.offset)>.001);
    if(!windows.length||group.some(x=>x.type!=='window'&&Math.min(x.offset+x.width,c.offset+c.width)-Math.max(x.offset,c.offset)>.001&&Math.min(x.sill+x.height,c.sill+c.height)-Math.max(x.sill,c.sill)>.001))continue;
    const left=Math.min(...group.map(x=>x.offset)),right=Math.max(...group.map(x=>x.offset+x.width)),center=c.offset+c.width/2,dist=Math.min(Math.abs(center-(left+right)/2),...windows.map(x=>Math.abs(center-x.offset-x.width/2)));
    if(dist<=.045+1e-9)matches.push({group,dist});
   }
   const gruppe=matches.sort((a,b)=>a.dist-b.dist||a.group[0].id.localeCompare(b.group[0].id))[0]?.group??[];zuordnungJeHeizkoerper.set(c,gruppe);return gruppe;
  };
  const gruppe=c=>{
   if(c.groupId)return bauteile.filter(a=>a.groupId===c.groupId).sort((a,b)=>a.offset-b.offset||a.id.localeCompare(b.id));if(c.groupDetached)return [c];
   const group=c.type==='radiator'?heizkoerperZuordnung(c):cluster(c);
   if(!group.length)return [c];if(!group.some(x=>x.type==='window'))return group;
   const ids=new Set(group.map(x=>x.id)),radiators=heizkoerper.filter(x=>heizkoerperZuordnung(x).some(a=>ids.has(a.id)));
   return [...group,...radiators].sort((a,b)=>a.offset-b.offset);
  };
  return {gruppe,cluster};
 }
 function openingCluster(model,c){
  if(!joinableTypes.includes(c.type)||!isAutoGrouped(c))return [c];return wandGruppenKontext(model.components.filter(x=>x.room===c.room&&x.wall===c.wall)).cluster(c);
 }
 function openingGroup(model,c){
  if(!c.groupId&&(c.groupDetached||!joinableTypes.includes(c.type)&&c.type!=='radiator'))return [c];
  return wandGruppenKontext(model.components.filter(x=>x.room===c.room&&x.wall===c.wall)).gruppe(c);
 }
 function fitShutterAbove(model,c){
  if(!['window','balcony'].includes(c.type))throw Error('Ein Fenster oder eine Balkontür auswählen.');
  const candidate=JSON.parse(JSON.stringify(model)),a=candidate.components.find(x=>x.id===c.id),r=candidate.rooms.find(x=>x.id===a?.room),w=r&&geometry(r).walls.find(x=>x.id===a?.wall);if(!a||!w)throw Error('Fenster nicht an einer gültigen Wand.');
  const group=openingGroup(candidate,a),openings=group.filter(isOpening),start=Math.min(...openings.map(x=>x.offset)),end=Math.max(...openings.map(x=>x.offset+x.width)),top=Math.max(...openings.map(x=>x.sill+x.height));
  if(!Number.isFinite(top)||top>=r.h-.01)throw Error('Über der Fenstergruppe ist kein Platz für einen Rollladenkasten.');
  if(wallJunctions(candidate,r,w).some(z=>Math.min(end,z.hi)-Math.max(start,z.lo)>.001))throw Error('Der Rollladenkasten würde einen Wandanschluss überdecken.');
  let boxes=group.filter(x=>x.type==='shutter');if(boxes.length>1)throw Error('Mehrere Rollladenkästen verbunden – bitte zuerst einzeln zuordnen.');
  if(!boxes.length)boxes=candidate.components.filter(x=>x.room===r.id&&x.wall===w.id&&x.type==='shutter'&&!x.groupId&&Math.abs(x.offset-start)<.001&&Math.abs(x.width-(end-start))<.001&&Math.abs(x.sill-top)<.001);
  if(boxes.length>1)throw Error('Mehrere passende Rollladenkästen vorhanden.');
  let box=boxes[0],existing=!!box;if(!box){box={id:uid(),type:'shutter',room:r.id,wall:w.id,u:types.shutter.u,height:Math.min(types.shutter.height,r.h-top),confirmed:false};candidate.components.push(box);}
  Object.assign(box,{offset:start,width:end-start,sill:top,confirmed:false});if(box.sill+box.height>r.h+.0005)throw Error('Vorhandener Rollladenkasten passt nicht oberhalb des Fensters. Höhe zuerst korrigieren.');
  const members=[...new Map([...group,box].map(x=>[x.id,x])).values()],gid=a.groupId||'group-'+uid(),locked=a.groupId?a.groupLocked:true;
  for(const x of members){x.groupId=gid;x.groupLocked=locked;delete x.groupDetached;if(a.groupWidthConstraint!==undefined)x.groupWidthConstraint=a.groupWidthConstraint;}
  // Explicit placement validates the full wall geometry and undo/lock rules, before applying.
  assertComponentEdits(candidate,model,[box.id]);assertGroupMetadata(candidate);assertConstraints(candidate);
  for(const x of members){const prior=model.components.find(y=>y.id===x.id);if(prior){Object.assign(prior,x);delete prior.groupDetached;}else model.components.push(x);}
  return model.components.find(x=>x.id===box.id);
 }
 function windowGroupSpan(model,c){
 const members=openingGroup(model,c),openings=members.filter(isOpening);
 if(openings.length<2||!openings.some(a=>['window','balcony'].includes(a.type)))return null;
 const start=Math.min(...openings.map(a=>a.offset)),end=Math.max(...openings.map(a=>a.offset+a.width));
 return {members,openings,start,end,width:round(end-start,3)};
 }
 function setGroupWidthConstraint(model,c,enabled){
 const span=windowGroupSpan(model,c);if(!span)throw Error('Mindestens zwei verbundene Öffnungen auswählen.');
 if(enabled&&!c.groupId)linkComponents(model,c);
 const members=explicitGroup(model,c);
 for(const a of members){if(enabled)a.groupWidthConstraint=span.width;else delete a.groupWidthConstraint;}
 assertGroupWidths(model);
 }
 function assertGroupWidths(model){
 const visited=new Set();
 for(const c of model.components){
 if(c.groupWidthConstraint===undefined)continue;
 const target=c.groupWidthConstraint;
 if(!c.groupId||!Number.isFinite(target)||target<.02||target>200)throw Error('Ungültige Gesamtbreiten-Sperre.');
 if(visited.has(c.groupId))continue;visited.add(c.groupId);
 const span=windowGroupSpan(model,c);
 if(!span||span.members.some(a=>a.groupWidthConstraint!==target)||Math.abs(span.width-target)>.00055)throw Error('Maßkonflikt: Gesamtbreite der Fenstergruppe ist gesperrt. Sperre zuerst lösen.');
 }
 }
 function resizeWindowGroup(model,c,target){
 const span=windowGroupSpan(model,c),r=model.rooms.find(a=>a.id===c.room),w=r&&geometry(r).walls.find(a=>a.id===c.wall);
 if(!span||!w||!Number.isFinite(target)||target<.02||span.width<=0)throw Error('Ungültige Gesamtbreite der Fenstergruppe.');
 target=round(target,2);if(Math.abs(target-span.width)<.0005)return [];
 if(span.start+target>w.len+.0005)throw Error('Fenstergruppe passt nicht innerhalb der Wand.');
 const candidate=JSON.parse(JSON.stringify(model)),factor=target/(span.end-span.start);
 // Round internal edges from the anchor, so shared edges remain identical.
 const edge=x=>round(span.start+round((x-span.start)*factor,2),3);
 const ids=[];
 for(const a of span.members){
 const b=candidate.components.find(x=>x.id===a.id);
 if(isOpening(a)||a.type==='shutter'){
 const frame=['window','balcony'].includes(a.type)?windowGeometry(a):null;
 b.offset=edge(a.offset);b.width=round(edge(a.offset+a.width)-b.offset,3);
 if(b.width<.01)throw Error('Ein Bauteil würde schmaler als 1 cm.');
 if(a.panes&&Math.abs(b.width-a.width)>.0005)resizeWindowPanes(b,a);else if(frame?.measured&&Math.abs(b.width-a.width)>.0005)setWindowFrame(b,frame);
 }else b.offset=round(edge(a.offset+a.width/2)-a.width/2,3);
 if(Math.abs(b.offset-a.offset)>.0005||Math.abs(b.width-a.width)>.0005){b.confirmed=false;ids.push(b.id);}
 }
 assertComponentEdits(candidate,model,ids);assertConstraints(candidate);
 const zones=wallJunctions(model,r,w);
 for(const a of span.openings){
 const b=candidate.components.find(x=>x.id===a.id);
 if(zones.some(z=>(a.offset+a.width<=z.lo+.001&&b.offset>=z.hi-.001)||(a.offset>=z.hi-.001&&b.offset+b.width<=z.lo+.001)))throw Error('Fenstergruppe kann nicht über einen Wandanschluss hinweg vergrößert oder verkleinert werden.');
 }
 for(const id of ids)Object.assign(model.components.find(a=>a.id===id),candidate.components.find(a=>a.id===id));
 return ids;
 }
 // A window group is centered by its actual openings; accessories follow rigidly.
 function groupCenterTarget(w,c,members){
 const openings=members.filter(isOpening),reference=openings.length&&members.some(a=>['window','balcony'].includes(a.type))?openings:members;
 const lo=Math.min(...reference.map(a=>a.offset)),hi=Math.max(...reference.map(a=>a.offset+a.width));
 return w.len/2+c.offset-(lo+hi)/2;
 }
 function centerComponents(model,c,w){
 if(!w)throw Error('Bauteil ohne gültige Wand.');
 const members=openingGroup(model,c),start=Math.min(...members.map(a=>a.offset)),end=Math.max(...members.map(a=>a.offset+a.width)),
 target=round(groupCenterTarget(w,c,members),3),min=c.offset-start,max=w.len-end+c.offset;
 if(target<min-.0005||target>max+.0005)throw Error('Zentrierte Bauteilgruppe passt nicht innerhalb der Wand.');
 const range=junctionRange(model,w,c,members,min,max,target);
 if(!range||range.limited)throw Error(members.some(a=>a.type==='radiator')?'Zentrierung durch eine Nachbarwand blockiert.':'Zentrierung durch einen Wandanschluss blockiert.');
 const candidate=JSON.parse(JSON.stringify(model)),delta=target-c.offset,ids=members.map(a=>a.id);
 for(const a of members){const b=candidate.components.find(x=>x.id===a.id);b.offset=round(a.offset+delta,3);if(Math.abs(a.offset-b.offset)>.0005)b.confirmed=false;}
 assertComponentEdits(candidate,model,ids);assertConstraints(candidate);assertGroupMetadata(candidate);
 for(const id of ids)Object.assign(model.components.find(a=>a.id===id),candidate.components.find(a=>a.id===id));
 return ids;
 }
 // Explicit wall-level distribution. Rigid units retain every relative offset, including
 // unlocked explicit groups and auto-attached radiators. No geometry/width/sill changes.
 function wallDistributionGroups(model,r,w,filter='all'){
  if(!r||!w||!['all','windows','radiators'].includes(filter))throw Error('Ungültige Wand oder Bauteilauswahl.');
  const peers=model.components.filter(c=>c.room===r.id&&c.wall===w.id),kontext=wandGruppenKontext(peers),seeds=peers.filter(c=>filter==='all'?['window','balcony','radiator'].includes(c.type):filter==='windows'?['window','balcony'].includes(c.type):c.type==='radiator');
  const seen=new Set(),groups=[];
  for(const seed of seeds){
   if(seen.has(seed.id))continue;
   const members=[...new Map(kontext.gruppe(seed).map(c=>[c.id,c])).values()];
   if(members.some(c=>seen.has(c.id)))throw Error('Mehrdeutige Bauteilgruppen. Bitte zuerst die feste Zuordnung prüfen.');
   for(const c of members)seen.add(c.id);
   const start=Math.min(...members.map(c=>c.offset)),end=Math.max(...members.map(c=>c.offset+c.width));
   if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||start<-.0005||end>w.len+.0005)throw Error('Bauteilgruppe passt nicht innerhalb der Wand.');
   groups.push({members,start,end,width:end-start});
  }
  return groups.sort((a,b)=>a.start-b.start||a.end-b.end||a.members[0].id.localeCompare(b.members[0].id));
 }
 // All physical openings on the wall including the other ownership side, without associated heaters.
 function sharedWallOpeningEntries(model,r,w){const entries=[],seen=new Set();const append=(room,wall,lo,hi)=>{for(const component of model.components.filter(c=>c.room===room.id&&c.wall===wall.id&&heatOpening(c)&&!exteriorShutter(c))){const start=wall.lo+component.offset,end=start+component.width;if(seen.has(component.id)||start<lo-.001||end>hi+.001)continue;seen.add(component.id);entries.push({component,room,wall,start,end,lo,hi});}};append(r,w,w.lo,w.hi);for(const q of wallContacts(model,r,w))if(!q.thicknessConflict)append(q.r,q.w,q.lo,q.hi);return entries.sort((a,b)=>a.start-b.start||a.component.id.localeCompare(b.component.id));}
 function oppositeDoorTargets(model,c){const room=model.rooms.find(r=>r.id===c.room),wall=room&&geometry(room).walls.find(w=>w.id===c.wall);if(c.type!=='door'||!wall)return [];const lo=wall.lo+c.offset,hi=lo+c.width;return wallContacts(model,room,wall).filter(q=>!q.thicknessConflict&&!isSpecial(q.r)&&q.lo<=lo+.001&&q.hi>=hi-.001&&c.sill+c.height<=Math.min(room.h,q.r.h)+.001).map(q=>({room:q.r,wall:q.w,offset:round(lo-q.w.lo,3)}));}
 function transferDoorOwnership(model,c,targetRoom,targetWall){const targets=oppositeDoorTargets(model,c),target=targets.find(q=>q.room.id===targetRoom&&q.wall.id===targetWall);if(!target)throw Error('Keine eindeutige passende Gegenwand.');const candidate=JSON.parse(JSON.stringify(model)),next=candidate.components.find(item=>item.id===c.id);if(!next)throw Error('Tür nicht gefunden.');next.room=target.room.id;next.wall=target.wall.id;next.offset=target.offset;next.hinge=(c.hinge??'left')==='left'?'right':'left';next.openDirection=(c.openDirection??'inward')==='inward'?'outward':'inward';next.doorMount=({'legacy':'opposite','room':'opposite','opposite':'room','center':'center'})[c.doorMount??'legacy'];upgradeProjectVersion(candidate);assertComponentEdits(candidate,model,[c.id]);assertConstraints(candidate);assertGroupMetadata(candidate);assertRoomReviewLocks(candidate,model);Object.assign(c,next);model.version=candidate.version;return {room:targetRoom,wall:targetWall};}
 function distributeSharedOpenings(model,r,w,{kind='doors',reference='room',gap}={}){
  if(!['doors','windows'].includes(kind)||!['room','segment'].includes(reference)||!Number.isFinite(gap)||gap<0)throw Error('Ungültiger Zwischenabstand oder Bezug.');
  const entries=sharedWallOpeningEntries(model,r,w),targets=entries.filter(item=>kind==='doors'?item.component.type==='door':['window','balcony'].includes(item.component.type));if(targets.length<2)throw Error('Mindestens zwei passende Öffnungen an derselben physischen Wand erforderlich.');
  const axis=tangent(w),coordinates=geometry(r).walls.flatMap(segment=>[dot(segment.a,axis),dot(segment.b,axis)]),refLo=reference==='room'?Math.min(...coordinates):w.lo,refHi=reference==='room'?Math.max(...coordinates):w.hi,total=targets.reduce((sum,item)=>sum+item.component.width,0)+gap*(targets.length-1),margin=(refHi-refLo-total)/2;if(margin<-.0005)throw Error('Öffnungen und Zwischenabstand passen nicht in die gewählte Bezugsspanne.');
  const candidate=JSON.parse(JSON.stringify(model)),ids=targets.map(item=>item.component.id);let cursor=refLo+margin;
  for(const item of targets){const next=candidate.components.find(component=>component.id===item.component.id),offset=round(cursor-item.wall.lo,3);if(cursor<item.lo-.0005||cursor+next.width>item.hi+.0005)throw Error('Zentrierung würde eine Öffnung über den physischen Wandabschnitt hinaus verschieben.');next.offset=offset;if(Math.abs(next.offset-item.component.offset)>.0005)next.confirmed=false;cursor+=next.width+gap;}
  // Check other-owner apertures in a common coordinate, not just components on the same model wall id.
  const interval=item=>{const component=candidate.components.find(c=>c.id===item.component.id);return {id:component.id,start:item.wall.lo+component.offset,end:item.wall.lo+component.offset+component.width,z0:component.sill,z1:component.sill+component.height};};const final=entries.map(interval);for(let i=0;i<final.length;i++)for(let j=i+1;j<final.length;j++){const a=final[i],b=final[j];if((ids.includes(a.id)||ids.includes(b.id))&&Math.min(a.end,b.end)-Math.max(a.start,b.start)>.001&&Math.min(a.z1,b.z1)-Math.max(a.z0,b.z0)>.001)throw Error('Öffnungen benachbarter Wandseiten würden sich überlappen.');}
  assertComponentEdits(candidate,model,ids);assertConstraints(candidate);assertGroupMetadata(candidate);assertRoomReviewLocks(candidate,model);for(const id of ids)Object.assign(model.components.find(c=>c.id===id),candidate.components.find(c=>c.id===id));return {ids,gap:round(gap,3),margin:round(margin,3),referenceSpan:round(refHi-refLo,3)};
 }
 function distributeWallComponents(model,r,w,{filter='all',mode='equal',endGap}={}){
  if(!['equal','margin'].includes(mode))throw Error('Unbekannte Verteilungsart.');
  const groups=wallDistributionGroups(model,r,w,filter),n=groups.length;if(!n)throw Error('Keine passenden Fenster oder Heizkörper an dieser Wand.');
  const free=w.len-groups.reduce((sum,g)=>sum+g.width,0);
  if(free<-.0005)throw Error('Die Bauteile sind zusammen breiter als die Wand.');
  if(mode==='margin'&&(!Number.isFinite(endGap)||endGap<0||endGap>free/2+.0005))throw Error('Der Randabstand ist zu groß oder ungültig.');
  if(mode==='margin'&&n===1&&Math.abs(2*endGap-free)>.0005)throw Error('Ein einzelnes Bauteil hat in der Wandmitte einen festen Randabstand.');
  const margin=mode==='equal'?Math.max(0,free)/(n+1):endGap;
  const gap=n>1?(Math.max(0,free)-2*margin)/(n-1):0;if(gap<-.0005)throw Error('Für die symmetrische Verteilung ist nicht genug Platz.');
  const candidate=JSON.parse(JSON.stringify(model)),ids=[],old=new Map(model.components.map(c=>[c.id,c])),zones=wallJunctions(model,r,w);
  let cursor=margin;
  for(const g of groups){
   // Derived offsets are rounded only at model precision (1 mm), not independently at cm:
   // otherwise exact equal clearances are unnecessarily lost for measured legacy geometry.
   const delta=cursor-g.start;
   for(const a of g.members){const b=candidate.components.find(x=>x.id===a.id);b.offset=round(a.offset+delta,3);
    if(isOpening(a)&&zones.some(z=>(a.offset+a.width<=z.lo+.001&&b.offset>=z.hi-.001)||(a.offset>=z.hi-.001&&b.offset+b.width<=z.lo+.001)))throw Error('Bauteil kann nicht über einen Wandanschluss hinweg verteilt werden.');
    if(Math.abs(b.offset-a.offset)>.0005)b.confirmed=false;ids.push(b.id);
   }
   cursor+=g.width+gap;
  }
  // Existing generic component validation intentionally excludes all radiators from
  // thermal opening overlap; for explicit distribution never create additional
  // projected overlap with another radiator or movable opening at radiator height.
  const projectedOverlap=(a,b)=>a.room===b.room&&a.wall===b.wall&&!exteriorShutter(a)&&!exteriorShutter(b)&&(a.type==='radiator'||b.type==='radiator')?Math.max(0,Math.min(a.offset+a.width,b.offset+b.width)-Math.max(a.offset,b.offset))*Math.max(0,Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill)):0;
  for(const id of ids){const a=candidate.components.find(c=>c.id===id);for(const b of candidate.components){if(a.id===b.id)continue;const before=projectedOverlap(old.get(a.id),old.get(b.id));if(projectedOverlap(a,b)>Math.max(.000001,before+.000001))throw Error('Heizkörper würde ein anderes Bauteil überdecken.');}}
  assertComponentEdits(candidate,model,ids);assertConstraints(candidate);assertGroupMetadata(candidate);
  for(const id of ids)Object.assign(model.components.find(c=>c.id===id),candidate.components.find(c=>c.id===id));
  return {groups:n,ids,margin:round(margin,3),gap:round(gap,3),mode};
 }
 function snapOffset(model,w,c,offset,enabled=true,group=[c],step=0){
 const members=(enabled||c.groupId&&c.groupLocked)&&group.length?group:[c],start=Math.min(...members.map(a=>a.offset)),end=Math.max(...members.map(a=>a.offset+a.width)),left=c.offset-start,right=end-c.offset,min=left,max=w.len-right,range=junctionRange(model,w,c,members,min,max,offset);if(!range)return {offset:c.offset,guide:members.some(a=>a.type==='radiator')?'Kein kollisionsfreier Heizkörperbereich an dieser Wand.':'Kein freier Öffnungsbereich zwischen den Wandanschlüssen.',blocked:true};const low=step?round(Math.ceil((range.lo-1e-8)/step)*step,3):range.radiator?Math.ceil((range.lo-1e-8)*1000)/1000:range.lo,high=step?round(Math.floor((range.hi+1e-8)/step)*step,3):range.radiator?Math.floor((range.hi+1e-8)*1000)/1000:range.hi;if(low>high+1e-8)return {offset:c.offset,guide:'Kein gültiger Rasterpunkt innerhalb des freien Wandabschnitts.',blocked:true};const raw=clamp(step?gridRound(offset,step):offset,low,high),junctionGuide=range.limited?(range.radiator?'Nachbarwand - Heizkörper stoppt':'Wandanschluss – Öffnung stoppt'):'';
 if(!enabled){if(c.groupId&&c.groupLocked){const shift=raw-c.offset,ids=new Set(members.map(a=>a.id));for(const a of members)for(const b of model.components)if(!ids.has(b.id)&&overlapArea({...a,offset:a.offset+shift},b)>Math.max(.000001,overlapArea(a,b)+.000001))return {offset:c.offset,guide:'Bauteilgruppe kollidiert mit einer Öffnung.',blocked:true};}return {offset:round(raw,3),guide:junctionGuide};}
 const candidates=[{offset:groupCenterTarget(w,c,members),guide:members.length>1?'Einheit in Wandmitte':'Wandmitte',center:true}];
 if(members.some(a=>joinableTypes.includes(a.type))){
 const ids=new Set(members.map(a=>a.id));
 for(const other of model.components){if(ids.has(other.id)||other.room!==c.room||other.wall!==c.wall||!joinableTypes.includes(other.type))continue;
 if(!members.some(a=>joinableTypes.includes(a.type)&&Math.min(a.sill+a.height,other.sill+other.height)-Math.max(a.sill,other.sill)>.001))continue;
 const openings=members.filter(a=>joinableTypes.includes(a.type)),ol=c.offset-Math.min(...openings.map(a=>a.offset)),or=Math.max(...openings.map(a=>a.offset+a.width))-c.offset;candidates.push({offset:other.offset-or,guide:'Öffnungskante'},{offset:other.offset+other.width+ol,guide:'Öffnungskante'});
 }}
 if(members.length===1&&(c.type==='radiator'||c.type==='shutter'))for(const other of model.components){if(other.id!==c.id&&other.room===c.room&&other.wall===c.wall&&['window','balcony'].includes(other.type))candidates.push({offset:other.offset+(other.width-c.width)/2,guide:'Fenstermitte'});}
 const collides=at=>members.some(a=>joinableTypes.includes(a.type)&&model.components.some(b=>!members.some(x=>x.id===b.id)&&b.room===c.room&&b.wall===c.wall&&joinableTypes.includes(b.type)&&Math.min(a.sill+a.height,b.sill+b.height)-Math.max(a.sill,b.sill)>.001&&Math.min(a.offset+at-c.offset+a.width,b.offset+b.width)-Math.max(a.offset+at-c.offset,b.offset)>.001));
 if(c.type==='radiator'&&members.length===1){const handled=new Set();for(const a of model.components.filter(x=>x.room===c.room&&x.wall===c.wall&&x.type==='window'&&c.sill+c.height<=x.sill+.001)){const g=openingCluster(model,a),key=g.map(x=>x.id).sort().join('|');if(handled.has(key))continue;handled.add(key);const lo=Math.min(...g.map(x=>x.offset)),hi=Math.max(...g.map(x=>x.offset+x.width));candidates.push({offset:(lo+hi-c.width)/2,guide:'Fenstergruppenmitte'});}}
 const collision=collides(raw),valid=candidates.filter(a=>(a.center||onGrid(a.offset,step))&&a.offset>=(range.radiator?low-1e-8:range.lo-.0005)&&a.offset<=(range.radiator?high+1e-8:range.hi+.0005)&&(Math.abs((a.center?offset:raw)-a.offset)<=.045||(collision&&a.guide==='Öffnungskante'))&&!collides(a.offset)).sort((a,b)=>Math.abs(offset-a.offset)-Math.abs(offset-b.offset)||(a.guide==='Öffnungskante'?-1:1));
 if(valid.length)return {offset:round(valid[0].offset,3),guide:valid[0].guide};if(step&&collision)return {offset:c.offset,guide:'Rasterposition kollidiert mit einer Öffnung.',blocked:true};if(collision&&!collides(c.offset))return {offset:round(c.offset,3),guide:'Öffnungskante'};return {offset:round(raw,3),guide:junctionGuide};}
 // Wall IDs are geometric indices, not stable identities. Resolve open import
 // findings through the same physical correspondence as wall properties. A
 // reviewed finding remains a historical record; it cannot block later edits.
 function importWandbezugVorschau(modell,raum,alteWaende,zugeordneteWaende){
  const aenderungen=[];
  for(const hinweis of modell.geometryImportIssues??[]){
   if(hinweis.room!==raum.id||!hinweis.wall||hinweis.severity==='info')continue;
   const alt=alteWaende.find(wand=>wand.id===hinweis.wall),ziele=alt?zugeordneteWaende(alt):[];
   if(ziele.length!==1)return {ok:false,reason:'Offene Importprüfung '+hinweis.id+' an Wand '+hinweis.wall+' ist nach der Geometrieänderung nicht eindeutig zuordenbar. Diesen Hinweis zuerst prüfen.'};
   if(ziele[0].id!==hinweis.wall)aenderungen.push({id:hinweis.id,raumId:raum.id,alteWand:hinweis.wall,neueWand:ziele[0].id});
  }
  return {ok:true,...(aenderungen.length?{importWandbezuege:aenderungen}:{})};
 }
 // Verify all remapped reference owners before the first write. The same
 // transition is used by preview, direct editor and guided geometry commands.
 function uebernehmeImportWandbezuege(modell,bewegung){
  const bezuege=[bewegung,...(bewegung.neighbors??[])].flatMap(aenderung=>aenderung.importWandbezuege??[]),gesehen=new Set();
  const ziele=bezuege.map(bezug=>{
   const hinweis=(modell.geometryImportIssues??[]).find(eintrag=>eintrag.id===bezug.id);
   if(!hinweis||gesehen.has(hinweis.id)||hinweis.severity==='info'||hinweis.room!==bezug.raumId||hinweis.wall!==bezug.alteWand)throw Error('Importprüfung wurde zwischen Vorschau und Wandänderung verändert.');
   gesehen.add(hinweis.id);return [hinweis,bezug.neueWand];
  });
  for(const [hinweis,wandId] of ziele)hinweis.wall=wandId;
 }
 function remapGeometry(model,r,next,stable=false){const g=geometry(r),ng=geometry(next),walls={},components=[],matching=(old,keep=stable)=>keep?ng.walls.filter(a=>a.id===old.id):ng.walls.filter(a=>dot(tangent(a),tangent(old))>.99999&&dot(normal(a),normal(old))>.99999&&Math.abs(dot(sub(a.a,old.a),normal(old)))<.001&&Math.min(a.hi,old.hi)-Math.max(a.lo,old.lo)>.0005);
 for(const old of g.walls){const p=r.walls[old.id];if(!p)continue;for(const a of matching(old)){if(walls[a.id]&&JSON.stringify(walls[a.id])!==JSON.stringify(p))return {ok:false,reason:'Wandabschnitte haben unterschiedliche Eigenschaften.'};walls[a.id]={...p};}}
 const reverse=stable?old=>{const a=matching(old)[0];if(!a)return false;const oldStart=mag(sub(old.a,r.points[old.vertex]))<.001,newStart=mag(sub(a.a,next.points[a.vertex]))<.001;return oldStart!==newStart;}:()=>false;
 for(const c of model.components.filter(x=>x.room===r.id)){const old=g.walls.find(a=>a.id===c.wall);if(!old)return {ok:false,reason:'Bauteil ohne gültige Wand.'};let at=stable?(reverse(old)?old.len-c.offset-c.width:c.offset):old.lo+c.offset;const a=matching(old).find(w=>stable?at>=-.001&&at+c.width<=w.len+.001:at>=w.lo-.001&&at+c.width<=w.hi+.001);if(!a)return {ok:false,reason:'Bauteil würde außerhalb seiner Wand liegen.'};components.push({id:c.id,wall:a.id,offset:round(Math.max(0,stable?at:at-a.lo)),moved:stable});}
 const importBezug=importWandbezugVorschau(model,r,g.walls,matching);if(!importBezug.ok)return importBezug;
 return checkWallMove(model,{...importBezug,rid:r.id,rects:next.rects,points:next.points,walls,components,wid:ng.walls[0]?.id});}
 function applyGeometry(model,next){uebernehmeImportWandbezuege(model,next);for(const v of [next,...(next.neighbors??[])]){const r=model.rooms.find(x=>x.id===v.rid);if(!r)continue;if(v.points){r.points=v.points;delete r.rects;model.version=Math.max(model.version??1,3);}else if(v.rects){r.rects=v.rects;delete r.points;}r.walls=v.walls;r.confirmed=false;for(const n of v.components){const c=model.components.find(x=>x.id===n.id);if(c&&(c.wall!==n.wall||c.offset!==n.offset||n.moved)){c.wall=n.wall;c.offset=n.offset;c.confirmed=false;}}}}
 function appendRoomPart(model,r,rect){
 if(r.points)throw Error('Freie Polygonform: Eckpunkte bearbeiten.');
 if(r.rects.length>=30||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite)||rect[2]<=.01||rect[3]<=.01)throw Error('Ungültige Teilfläche oder Teilflächengrenze erreicht.');
 const next={...r,rects:[...r.rects.map(a=>[...a]),[...rect]]};
 // Geometry IDs are ordered by side and coordinate, not permanent surfaces.
 // Remap the existing components and properties by their physical wall and
 // location. Do not copy, create, or silently move an opening to a new wall.
 if(!roomPlacementValid(model,next))throw Error('Raumteil würde einen anderen Raum überlappen.');
 const ch=remapGeometry(model,r,next);
 if(!ch.ok)throw Error(ch.reason);
 applyGeometry(model,ch);
 return ch;
 }
 // Real contact limits are physical coordinates; a single continuous boundary may
 // include several independent adjoining rooms and a remaining exterior/reference span.
 function wandKontaktSchnittpunkte(modell,raum,wand){
  const kontakte=wallContacts(modell,raum,wand);
  if(kontakte.some(c=>c.thicknessConflict)||kontakte.some((c,i)=>i>0&&c.lo<kontakte[i-1].hi-.001))return [];
  return [...new Set(kontakte.flatMap(c=>[c.lo,c.hi]).filter(x=>x-wand.lo>.0099&&wand.hi-x>.0099).map(x=>round(x,9)))].sort((a,b)=>a-b);
 }
 // A temporary mixed-group model is permitted only inside the atomic contact resolver.
 const interneWandgruppenAufteilung=Symbol('wandkontakt-abgleich');
 function wandkontaktTeilungVorschau(modell,raumId,wandId,restGegenseite,manuellerAbstand,internerModus){
  const nein=reason=>({ok:false,reason}),original=modell.rooms.find(r=>r.id===raumId),wand=original&&geometry(original).walls.find(w=>w.id===wandId);
  if(!wand)return nein('Keine gültige Wand ausgewählt.');
  if(modell.geometryLocked||original.review?.geometry)return nein('Raumgeometrie zuerst ausdrücklich entsperren.');
  let schnitte=wandKontaktSchnittpunkte(modell,original,wand);
  if(manuellerAbstand!==undefined){if(!Number.isFinite(manuellerAbstand)||manuellerAbstand<.01||manuellerAbstand>wand.len-.01)return nein('Teilpunkt muss innerhalb der Wand liegen.');const gewuenscht=wand.lo+manuellerAbstand,naechster=schnitte.filter(x=>Math.abs(x-gewuenscht)<=.065).sort((a,b)=>Math.abs(a-gewuenscht)-Math.abs(b-gewuenscht))[0];schnitte=[...new Set([...schnitte,naechster??round(gewuenscht,9)])].sort((a,b)=>a-b);}
  if(!schnitte.length)return nein('Keine klare innere Kontaktgrenze vorhanden.');
  if(original.walls[wand.id]?.patches?.length||hasConstraints(original.walls[wand.id]?.constraints))return nein('Teilflächen oder Maßsperren zuerst prüfen; keine automatische Aufteilung.');
  const kandidat=JSON.parse(JSON.stringify(modell)),raum=kandidat.rooms.find(r=>r.id===raumId);
  if(!raum.points){
   const umwandlung=polygonize(kandidat,raum);if(!umwandlung.ok)return umwandlung;
   const bestaetigt=raum.confirmed,bauteile=new Map(kandidat.components.filter(c=>c.room===raumId).map(c=>[c.id,c.confirmed]));
   applyGeometry(kandidat,umwandlung);raum.confirmed=bestaetigt;for(const c of kandidat.components)if(bauteile.has(c.id))c.confirmed=bauteile.get(c.id);
  }
  const altGeo=geometry(raum),altWand=altGeo.walls.find(w=>mag(sub(w.a,wand.a))<1e-7&&mag(sub(w.b,wand.b))<1e-7);
  if(!altWand)return nein('Kontaktwand nach Konturumwandlung nicht eindeutig.');
  const punkte=raum.points.map(p=>[...p]),vorwaerts=mag(sub(punkte[altWand.vertex],altWand.a))<1e-7;
  const teilpunkte=schnitte.map(x=>position(altWand,x-altWand.lo));if(!vorwaerts)teilpunkte.reverse();
  punkte.splice(altWand.vertex+1,0,...teilpunkte);
  if(!validPoints(punkte))return nein('Teilung erzeugt zu kurze oder ungültige Kanten.');
  const ziel={...raum,points:punkte},neuGeo=geometry(ziel);
  if(Math.abs(neuGeo.area-altGeo.area)>1e-7||Math.abs(neuGeo.walls.reduce((sum,w)=>sum+w.len,0)-altGeo.walls.reduce((sum,w)=>sum+w.len,0))>1e-7)return nein('Lichte Raumkontur würde sich verändern.');
  const zuordnung=remapGeometry(kandidat,raum,ziel);if(!zuordnung.ok)return zuordnung;
  // A component spanning the division or a locked local measurement invalidates the entire preview.
  for(const z of zuordnung.components){const c=kandidat.components.find(c=>c.id===z.id),vor=altGeo.walls.find(w=>w.id===c.wall),nach=neuGeo.walls.find(w=>w.id===z.wall);if(!vor||!nach||mag(sub(position(vor,c.offset),position(nach,z.offset)))>1e-7||mag(sub(position(vor,c.offset+c.width),position(nach,z.offset+c.width)))>1e-7)return nein('Bauteilposition würde sich verändern.');}
  uebernehmeImportWandbezuege(kandidat,zuordnung);raum.points=punkte;delete raum.rects;raum.walls=zuordnung.walls;
  for(const z of zuordnung.components){const c=kandidat.components.find(c=>c.id===z.id);c.wall=z.wall;c.offset=z.offset;}
  const teilwaende=geometry(raum).walls.filter(w=>dot(normal(w),normal(altWand))>1-1e-10&&Math.abs(dot(sub(w.a,altWand.a),normal(altWand)))<1e-7&&w.lo>=altWand.lo-1e-7&&w.hi<=altWand.hi+1e-7).sort((a,b)=>a.lo-b.lo);
  if(teilwaende.length!==schnitte.length+1)return nein('Teilabschnitte nicht eindeutig.');
  const abschnitte=[];
  for(const teil of teilwaende){
   const kontakte=wallContacts(kandidat,raum,teil),voll=kontakte.length===1&&kontakte[0].lo<=teil.lo+.001&&kontakte[0].hi>=teil.hi-.001,gegenraum=voll?kontakte[0].r:null;
   // No assumption about a non-contact residual span. Keep its explicit data;
   // only an explicit selection may change its reference (e.g. neighboring flat).
   if(gegenraum&&gegenraum.h>=raum.h-.001&&raum.walls[teil.id])raum.walls[teil.id].boundary=gegenraum.id;
   if(!gegenraum&&restGegenseite!==undefined){if(!['outside','neighbor','adiabatic',...kandidat.rooms.filter(r=>r.id!==raumId).map(r=>r.id),...(kandidat.thermalZones??[]).map(r=>r.id)].includes(restGegenseite))return nein('Ungültiger Referenzbereich für Restwand.');raum.walls[teil.id]={...wallProps(kandidat,raum,teil),boundary:restGegenseite};}
   abschnitte.push({wandId:teil.id,laenge:teil.len,gegenraum:gegenraum?.id??null,rest:!gegenraum});
  }
  try{upgradeProjectVersion(kandidat);assertGeometryLock(kandidat,modell);assertRoomReviewLocks(kandidat,modell);assertConstraints(kandidat);if(internerModus!==interneWandgruppenAufteilung)assertWallGroups(kandidat);assertThermalAreas(kandidat);assertGroupMetadata(kandidat);assertJunctionEdits(kandidat,modell);assertRadiatorEdits(kandidat,modell);}catch(fehler){return nein(fehler.message);}
  return {ok:true,kandidat,abschnitte};
 }
 // Locate only newly established physical contacts with conflicting stored
 // thermal coefficients/group memberships. The live model is never changed.
 function wandkontaktAbgleichKonflikte(modell,vorher){
  function kontakte(m){
   const paare=[];
   for(const raum of m.rooms)if(!isSpecial(raum))for(const wand of geometry(raum).walls)for(const k of wallContacts(m,raum,wand)){
    if(raum.id.localeCompare(k.r.id)>=0||isSpecial(k.r))continue;
    const a=raum.walls[wand.id],b=k.r.walls[k.w.id];if(!a||!b)continue;
    const gruppeKonflikt=a.wallGroup!==undefined&&b.wallGroup!==undefined&&a.wallGroup!==b.wallGroup;
    const uKonflikt=Number.isFinite(a.u)&&Number.isFinite(b.u)&&Math.abs(a.u-b.u)>1e-8;
    const kanonisch=wert=>Array.isArray(wert)?wert.map(kanonisch):wert&&typeof wert==='object'?Object.fromEntries(Object.keys(wert).sort().map(key=>[key,kanonisch(wert[key])])):wert;
    const materialKonflikt=!!a.uConstruction&&!!b.uConstruction&&JSON.stringify(kanonisch(a.uConstruction))!==JSON.stringify(kanonisch(b.uConstruction))||!!a.wallGroup&&!!b.uConstruction||!!b.wallGroup&&!!a.uConstruction;
    if(!gruppeKonflikt&&!uKonflikt&&!materialKonflikt)continue;
    const signatur=JSON.stringify([raum.id,k.r.id,normal(wand).map(x=>round(x,8)),round(wand.f,8),round(k.w.f,8),round(k.lo,8),round(k.hi,8),round(k.gap,8)]);
    paare.push({signatur,raumId:raum.id,wandId:wand.id,gegenraumId:k.r.id,gegenwandId:k.w.id,lo:k.lo,hi:k.hi,gap:k.gap});
   }
   return paare;
  }
  const alt=new Set(kontakte(vorher).map(p=>p.signatur));
  return kontakte(modell).filter(p=>!alt.has(p.signatur));
 }
 function wandkontaktAbgleichVorschau(modell,vorher,paar,quelle){
  const nein=reason=>({ok:false,reason});
  if(!['raum','gegenraum'].includes(quelle))return nein('Gemeinsamen U-Wert ausdrücklich von einer Wandseite auswählen.');
  const gefunden=wandkontaktAbgleichKonflikte(modell,vorher);
  if(gefunden.length!==1||gefunden[0].signatur!==paar?.signatur)return nein('Mehrere oder veränderte Wandkonflikte. Anschlüsse einzeln bearbeiten.');
  const original=gefunden[0];let kandidat=JSON.parse(JSON.stringify(modell));
  const raum=kandidat.rooms.find(r=>r.id===original.raumId),gegen=kandidat.rooms.find(r=>r.id===original.gegenraumId),wand=geometry(raum).walls.find(w=>w.id===original.wandId),gegenwand=geometry(gegen).walls.find(w=>w.id===original.gegenwandId);
  if(!wand||!gegenwand||Math.abs(raum.h-gegen.h)>.001)return nein('Gegenseiten mit unterschiedlicher Höhe oder fehlender Wand separat prüfen.');
  const kontakt=wallContacts(kandidat,raum,wand),gegenkontakt=wallContacts(kandidat,gegen,gegenwand);
  if(kontakt.length!==1||gegenkontakt.length!==1||kontakt[0].thicknessConflict||gegenkontakt[0].thicknessConflict)return nein('Wand hat mehrere Kontakte oder widersprüchliche Stärken. Zuerst einzeln trennen.');
  if(kontakt[0].gap<.001&&(thickness(raum,wand)!==null||thickness(gegen,gegenwand)!==null))return nein('Lichter Wandabstand stimmt nicht mit der gespeicherten Wandstärke überein.');
  if(!roomPlacementValid(kandidat,raum)||!roomPlacementValid(kandidat,gegen))return nein('Neue Raumlage überschneidet einen anderen Raum oder Außenbereich.');
  if(raum.walls[wand.id]?.patches?.length||gegen.walls[gegenwand.id]?.patches?.length)return nein('Teilflächen an gemeinsamer Wand zuerst prüfen.');
  const ausgang=quelle==='raum'?raum.walls[wand.id]:gegen.walls[gegenwand.id];
  if(!Number.isFinite(ausgang?.u)||ausgang.u<=0)return nein('Ausgewählte Wandseite hat keinen gültigen U-Wert.');
  const thermofelder=['u','uConstruction','uProvenance','uThicknessLinked','uMaterialGroup','wallGroup'],thermowerte=Object.fromEntries(thermofelder.filter(k=>Object.hasOwn(ausgang,k)).map(k=>[k,JSON.parse(JSON.stringify(ausgang[k]))]));
  const teilziele=[];
  for(const [rid,altWand,otherId] of [[raum.id,wand,gegen.id],[gegen.id,gegenwand,raum.id]]){
   let r=kandidat.rooms.find(x=>x.id===rid),w=geometry(r).walls.find(x=>x.id===altWand.id);
   if(!w)return nein('Kontaktwand nach Aufteilung nicht eindeutig.');
   if(wandKontaktSchnittpunkte(kandidat,r,w).length){
    const teilung=wandkontaktTeilungVorschau(kandidat,rid,w.id,undefined,undefined,interneWandgruppenAufteilung);if(!teilung.ok)return teilung;
    kandidat=teilung.kandidat;r=kandidat.rooms.find(x=>x.id===rid);
    w=geometry(r).walls.find(x=>dot(normal(x),normal(altWand))>1-1e-10&&Math.abs(dot(sub(x.a,altWand.a),normal(altWand)))<1e-7&&Math.abs(x.lo-original.lo)<1e-7&&Math.abs(x.hi-original.hi)<1e-7);
   }
   if(!w||Math.abs(w.lo-original.lo)>1e-7||Math.abs(w.hi-original.hi)>1e-7||wallContacts(kandidat,r,w).some(k=>k.r.id!==otherId))return nein('Gemeinsamer Teilabschnitt nicht exakt abgegrenzt.');
   teilziele.push({raumId:rid,wandId:w.id,otherId});
  }
  for(const ziel of teilziele){
   const r=kandidat.rooms.find(x=>x.id===ziel.raumId),w=geometry(r).walls.find(x=>x.id===ziel.wandId);
   if(!w)return nein('Gemeinsame Teilwand fehlt.');
   const p={...r.walls[w.id]};
   for(const key of thermofelder)delete p[key];Object.assign(p,JSON.parse(JSON.stringify(thermowerte)),{boundary:ziel.otherId});r.walls[w.id]=p;
  }
  try{
   upgradeProjectVersion(kandidat);assertGeometryLock(kandidat,vorher);assertRoomReviewLocks(kandidat,vorher);assertConstraints(kandidat);assertWallGroups(kandidat);assertThermalAreas(kandidat);assertThermalAreaEdits(kandidat,vorher);assertGroupMetadata(kandidat);assertJunctionEdits(kandidat,vorher);assertRadiatorEdits(kandidat,vorher);validiereAussenbereiche(kandidat);
  }catch(e){return nein(e.message);}
  return {ok:true,kandidat,teilziele,laenge:original.hi-original.lo,thermowerte};
 }
 // Compare actual contact roles before fusing; adjoining rooms and residual
 // references remain individually selectable, even if their U values coincide.
 function wandKontaktRolle(modell,raum,wand){
  const kontakte=wallContacts(modell,raum,wand);
  if(!kontakte.length)return 'rest';
  if(kontakte.length!==1||kontakte[0].lo>wand.lo+.001||kontakte[0].hi<wand.hi-.001)return 'gemischt:'+wand.id;
  return kontakte[0].r.id+'|'+kontakte[0].w.id;
 }
 // A continuous wall may still contain independent thermal sections. Only
 // exact, touching segments with the same outward normal belong to a group.
 function fluchtendeWandabschnitte(raum,wandId,waende=geometry(raum).walls){
  const ausgang=waende.find(wand=>wand.id===wandId);if(!ausgang)return [];
  const linie=waende.filter(wand=>dot(normal(wand),normal(ausgang))>1-1e-10&&Math.abs(dot(sub(wand.a,ausgang.a),normal(ausgang)))<1e-7&&dot(tangent(wand),tangent(ausgang))>1-1e-10).sort((a,b)=>a.lo-b.lo);
  const index=linie.indexOf(ausgang);let links=index,rechts=index;
  while(links>0&&Math.abs(linie[links-1].hi-linie[links].lo)<1e-7)links--;
  while(rechts+1<linie.length&&Math.abs(linie[rechts].hi-linie[rechts+1].lo)<1e-7)rechts++;
  return linie.slice(links,rechts+1);
 }
 function vereineFluchtendeTeilwaende(modell,raumId,wandId){
  const raum=modell.rooms.find(eintrag=>eintrag.id===raumId),ablehnen=reason=>({ok:false,reason});
  if(!raum?.points)return ablehnen('Keine freie Polygonwand.');
  if(modell.geometryLocked||raum.review?.geometry)return ablehnen('Raumgeometrie gesperrt.');
  const gesamteFlucht=fluchtendeWandabschnitte(raum,wandId);if(gesamteFlucht.length<2)return ablehnen('Keine direkt anschliessende Wand auf derselben Geraden.');
  const kanonisch=wert=>Array.isArray(wert)?wert.map(kanonisch):wert&&typeof wert==='object'?Object.fromEntries(Object.keys(wert).sort().map(key=>[key,kanonisch(wert[key])])):wert;
  // A continuous wall may intentionally contain different thermal sections. Merge
  // only the contiguous compatible run containing the selected segment.
  const eigenschaften=gesamteFlucht.map(wand=>raum.walls[wand.id]??null),auswahlIndex=gesamteFlucht.findIndex(wand=>wand.id===wandId),signatur=JSON.stringify(kanonisch(eigenschaften[auswahlIndex])),vereinbar=index=>{const wert=eigenschaften[index];return index>=0&&index<eigenschaften.length&&!wert?.patches?.length&&!hasConstraints(wert?.constraints)&&JSON.stringify(kanonisch(wert))===signatur&&wandKontaktRolle(modell,raum,gesamteFlucht[index])===wandKontaktRolle(modell,raum,gesamteFlucht[auswahlIndex]);};
  let links=auswahlIndex,rechts=auswahlIndex;if(vereinbar(auswahlIndex)){while(vereinbar(links-1))links--;while(vereinbar(rechts+1))rechts++;}
  const abschnitte=gesamteFlucht.slice(links,rechts+1);
  if(abschnitte.length<2)return ablehnen('Kein direkt anschliessender Teilabschnitt mit gleichen Eigenschaften. Unterschiedliche U-Werte, Wandstaerken, Teilflaechen und Masssperren bleiben getrennt.');
  const ids=new Set(abschnitte.map(wand=>wand.id)),punkte=raum.points.filter((_,index)=>!(ids.has('p'+index)&&ids.has('p'+((index+raum.points.length-1)%raum.points.length))));
  if(!validPoints(punkte))return ablehnen('Keine gueltige zusammengefuehrte Kontur.');
  const kandidatRaum={...raum,points:punkte},vorher=geometry(raum),nachher=geometry(kandidatRaum);
  if(Math.abs(vorher.area-nachher.area)>1e-7||Math.abs(vorher.walls.reduce((summe,wand)=>summe+wand.len,0)-nachher.walls.reduce((summe,wand)=>summe+wand.len,0))>1e-7)return ablehnen('Kontur oder lichte Masse wuerden sich aendern.');
  const aussen=abschnitte[0],letzter=abschnitte.at(-1),ziel=nachher.walls.find(wand=>mag(sub(wand.a,aussen.a))<1e-7&&mag(sub(wand.b,letzter.b))<1e-7);
  if(!ziel)return ablehnen('Gemeinsame Wand nicht eindeutig.');
  // Canonical key ordering avoids false differences after equivalent imports.
  const normRaum={...raum,walls:kanonisch(raum.walls)};const aenderung=remapGeometry(modell,normRaum,kandidatRaum);
  if(!aenderung.ok)return aenderung;
  const kandidat=wallMovePreview(modell,aenderung);
  try{assertGeometryLock(kandidat,modell);assertRoomReviewLocks(kandidat,modell);assertConstraints(kandidat);assertWallGroups(kandidat);assertThermalAreas(kandidat);assertGroupMetadata(kandidat);}catch(fehler){return ablehnen(fehler.message);}
  // Physical component positions and confirmations stay unchanged. Only the
  // wall identifier and its local coordinate are reindexed.
  uebernehmeImportWandbezuege(modell,aenderung);raum.points=punkte;raum.walls=aenderung.walls;for(const zuordnung of aenderung.components){const bauteil=modell.components.find(eintrag=>eintrag.id===zuordnung.id);bauteil.wall=zuordnung.wall;bauteil.offset=zuordnung.offset;}
  return {ok:true,wandId:ziel.id,anzahl:abschnitte.length,laenge:ziel.len};
 }
 // Normalize newly collinear walls only after a real edit, never on loading
 // or while dragging. Existing intentional thermal divisions remain selectable.
 function rastenderWandTrennpunkt(modell,raumId,index){
  const nein=reason=>({ok:false,reason}),raum=modell.rooms.find(r=>r.id===raumId);
  if(!raum?.points||modell.geometryLocked||raum.review?.geometry)return nein('Raumgeometrie gesperrt oder keine freie Kontur.');
  const g=geometry(raum),n=raum.points.length,alt=raum.points[index],links=g.walls.find(w=>w.vertex===(index+n-1)%n),rechts=g.walls.find(w=>w.vertex===index);
  if(!alt||!links||!rechts||dot(normal(links),normal(rechts))<1-1e-10)return nein('Keine gerade durchgehende Wand.');
  if([links,rechts].some(w=>raum.walls[w.id]?.patches?.length||hasConstraints(raum.walls[w.id]?.constraints)))return nein('Teilflächen oder Maßsperren zuerst prüfen.');
  const positionAlt=dot(alt,tangent(links)),kandidaten=[];
  for(const wand of [links,rechts])for(const kontakt of wallContacts(modell,raum,wand)){
   for(const punkt of [kontakt.w.a,kontakt.w.b]){
    const pos=dot(punkt,tangent(wand)),abstand=Math.abs(pos-positionAlt);
    if(abstand>0.065||abstand<1e-7||pos<=Math.min(links.lo,rechts.lo)+.01||pos>=Math.max(links.hi,rechts.hi)-.01)continue;
    if(!geometry(kontakt.r).walls.some(w=>w.id!==kontakt.w.id&&Math.min(mag(sub(w.a,punkt)),mag(sub(w.b,punkt)))<.0011&&Math.abs(dot(tangent(w),tangent(wand)))<.99999))continue;
    kandidaten.push({pos,abstand});
   }
  }
  kandidaten.sort((a,b)=>a.abstand-b.abstand);if(!kandidaten.length)return nein('Kein eindeutiger T-Anschluss in Einrastnähe.');
  if(kandidaten.some(k=>Math.abs(k.abstand-kandidaten[0].abstand)<1e-7&&Math.abs(k.pos-kandidaten[0].pos)>.001))return nein('Mehrere gleich nahe Wandanschlüsse.');
  const ziel=position(links,kandidaten[0].pos-links.lo),kandidat=JSON.parse(JSON.stringify(modell)),r=kandidat.rooms.find(r=>r.id===raumId);
  r.points[index]=ziel;
  if(!validPoints(r.points)||Math.abs(geometry(r).area-g.area)>1e-7)return nein('Kontur würde sich verändern.');
  for(const c of kandidat.components.filter(c=>c.room===raumId&&[links.id,rechts.id].includes(c.wall))){
   const vor=g.walls.find(w=>w.id===c.wall),nach=geometry(r).walls.find(w=>w.id===c.wall),offset=dot(sub(position(vor,c.offset),nach.a),tangent(nach));
   if(offset<-.000001||offset+c.width>nach.len+.000001)return nein('Bauteil würde den Anschluss überdecken.');
   c.offset=round(Math.max(0,offset),9);
   if(mag(sub(position(vor,modell.components.find(x=>x.id===c.id).offset),position(nach,c.offset)))>1e-7)return nein('Bauteilposition würde sich verändern.');
  }
  try{assertGeometryLock(kandidat,modell);assertRoomReviewLocks(kandidat,modell);assertConstraints(kandidat);assertWallGroups(kandidat);assertThermalAreas(kandidat);assertGroupMetadata(kandidat);assertJunctionEdits(kandidat,modell);assertRadiatorEdits(kandidat,modell);}catch(e){return nein(e.message);}
  return {ok:true,kandidat,punkt:ziel};
 }
 function normalisiereNeueWandkontakte(modell,vorher,auswahl){
  if(modell.geometryLocked||!modell.rooms.some(r=>{const alt=vorher.rooms.find(a=>a.id===r.id);return !alt||JSON.stringify([r.points,r.rects])!==JSON.stringify([alt.points,alt.rects]);}))return;
  const muster=(m,r,w)=>JSON.stringify([w.a,w.b,wallContacts(m,r,w).map(c=>[c.r.id,round(c.lo,8),round(c.hi,8)])]);
  for(const id of modell.rooms.map(r=>r.id)){
   let r=modell.rooms.find(r=>r.id===id);if(r.review?.geometry||!r.points||isSpecial(r))continue; // keep rectangle-part and special-zone editors intact; explicit split may convert ordinary rectangles.
   const alt=vorher.rooms.find(a=>a.id===id),alteMuster=new Set(alt?geometry(alt).walls.map(w=>muster(vorher,alt,w)):[]);
   if(r.points&&geometry(r).walls.some(w=>!alteMuster.has(muster(modell,r,w))))for(let ecke=0;ecke<r.points.length;ecke++){const schnapp=rastenderWandTrennpunkt(modell,id,ecke);if(schnapp.ok){Object.assign(modell,schnapp.kandidat);r=modell.rooms.find(r=>r.id===id);}}
   for(let versuche=0;versuche<60;versuche++){
    const wand=geometry(r).walls.find(w=>wandKontaktSchnittpunkte(modell,r,w).length&&!alteMuster.has(muster(modell,r,w)));
    if(!wand)break;
    const vorherAuswahl=auswahl?.room===id&&geometry(r).walls.find(w=>w.id===auswahl.wall),mitte=vorherAuswahl&&position(vorherAuswahl,vorherAuswahl.len/2);
    const vorschau=wandkontaktTeilungVorschau(modell,id,wand.id);if(!vorschau.ok){alteMuster.add(muster(modell,r,wand));continue;}
    Object.assign(modell,vorschau.kandidat);r=modell.rooms.find(r=>r.id===id);
    if(mitte){const neue=geometry(r).walls.find(w=>dot(normal(w),normal(vorherAuswahl))>1-1e-10&&Math.abs(dot(sub(mitte,w.a),normal(w)))<1e-7&&dot(sub(mitte,w.a),tangent(w))>=-1e-7&&dot(sub(mitte,w.a),tangent(w))<=w.len+1e-7);if(neue)auswahl.wall=neue.id;else delete auswahl.wall;}
   }
  }
 }
 function normalisiereNeueWandfluchten(modell,vorher,auswahl){
  for(const raum of modell.rooms){
   const alt=vorher.rooms.find(eintrag=>eintrag.id===raum.id);if(!raum.points||!alt?.points||raum.points.length>alt.points.length||JSON.stringify(raum.points)===JSON.stringify(alt.points))continue;
   const gruppenSignatur=gruppe=>gruppe.map(abschnitt=>[abschnitt.side,round(abschnitt.len,6)]).map(eintrag=>eintrag.join(':')).join('|'),vorherigeGruppen=new Set(geometry(alt).walls.map(wand=>gruppenSignatur(fluchtendeWandabschnitte(alt,wand.id)))),geprueft=new Set();
   // One automatic merge per room per operation, so a renumbered wall can
   // never be mistaken for another newly aligned segment.
   for(const wand of geometry(raum).walls){const gruppe=fluchtendeWandabschnitte(raum,wand.id),schluessel=gruppe.map(abschnitt=>abschnitt.id).join('|');if(gruppe.length<2||vorherigeGruppen.has(gruppenSignatur(gruppe))||geprueft.has(schluessel))continue;geprueft.add(schluessel);
    const vorherAuswahl=auswahl?.room===raum.id&&geometry(raum).walls.find(abschnitt=>abschnitt.id===auswahl.wall),ergebnis=vereineFluchtendeTeilwaende(modell,raum.id,wand.id);if(!ergebnis.ok)continue;
    if(vorherAuswahl){const mitte=position(vorherAuswahl,vorherAuswahl.len/2),neueAuswahl=geometry(raum).walls.find(abschnitt=>dot(normal(abschnitt),normal(vorherAuswahl))>1-1e-10&&Math.abs(dot(sub(mitte,abschnitt.a),normal(abschnitt)))<1e-7&&dot(sub(mitte,abschnitt.a),tangent(abschnitt))>=-1e-7&&dot(sub(mitte,abschnitt.a),tangent(abschnitt))<=abschnitt.len+1e-7);if(neueAuswahl)auswahl.wall=neueAuswahl.id;else delete auswahl.wall;}
    break;
   }
  }
 }
 function polygonize(model,r){if(r.points)return {ok:true,rid:r.id,points:r.points,walls:r.walls,components:[]};let edges=geometry(r).walls.map(w=>['n','e'].includes(w.side)?[w.a,w.b]:[w.b,w.a]);if(!edges.length)return {ok:false,reason:'Raum hat keine Fläche.'};const p=[edges[0][0]],first=edges.shift();let end=first[1];while(edges.length){const i=edges.findIndex(a=>mag(sub(a[0],end))<.001);if(i<0)break;p.push(end);end=edges.splice(i,1)[0][1];}if(edges.length||mag(sub(end,p[0]))>=.001||!validPoints(p))return {ok:false,reason:'Nur zusammenhängende Räume ohne Innenaussparungen als freies Polygon konvertieren.'};return remapGeometry(model,r,{...r,points:p},false);}
 // Remove a selectable segment by dropping one of its endpoints and replacing it
 // with a closed connection to the surviving adjacent wall. Never drop an opening,
 // dimension lock, thermal patch, or an opposing shared wall merely to close a room.
 function wandsegmentEntfernenVorschau(model,rid,wid,endpoint){
  const ablehnen=reason=>({ok:false,reason}),original=model.rooms.find(r=>r.id===rid),selected=original&&geometry(original).walls.find(w=>w.id===wid);
  if(!original||!selected||!['start','end'].includes(endpoint))return ablehnen('Keine eindeutige Wand ausgewählt.');
  if(model.geometryLocked||original.review?.geometry)return ablehnen('Raumgeometrie zuerst ausdrücklich entsperren.');
  const candidate=JSON.parse(JSON.stringify(model)),r=candidate.rooms.find(r=>r.id===rid),gleich=(a,b)=>mag(sub(a,b))<.001;
  try{
   if(!r.points){const converted=polygonize(candidate,r);if(!converted.ok)return converted;applyGeometry(candidate,converted);}
   const w=geometry(r).walls.find(a=>gleich(a.a,selected.a)&&gleich(a.b,selected.b)||gleich(a.a,selected.b)&&gleich(a.b,selected.a));if(!w)return ablehnen('Wandsegment nach Konturumwandlung nicht eindeutig.');
   const n=r.points.length;if(n<=3)return ablehnen('Der Raum muss mindestens drei Eckpunkte behalten.');
   const point=endpoint==='start'?selected.a:selected.b,index=r.points.findIndex(a=>gleich(a,point));if(index<0)return ablehnen('Endpunkt nicht eindeutig.');
   const prev=(index+n-1)%n,nextIndex=(index+1)%n,waende=geometry(r).walls,affected=waende.filter(a=>a.vertex===prev||a.vertex===index),survivor=affected.find(a=>a.id!==w.id);
   if(affected.length!==2||!survivor)return ablehnen('Angrenzende Wandabschnitte nicht eindeutig.');
   for(const a of affected){
    if(wallContacts(candidate,r,a).length)return ablehnen('Verbundene Gegenwand zuerst lösen oder gemeinsam bearbeiten.');
    if(candidate.components.some(c=>c.room===r.id&&c.wall===a.id))return ablehnen('Bauteile an der entfernten oder geänderten Wand zuerst bewusst neu zuordnen.');
    const props=r.walls[a.id];
    if(hasConstraints(props?.constraints)||props?.patches?.length)return ablehnen('Maß-Sperre oder thermische Teilfläche an betroffenem Abschnitt zuerst lösen.');
   }
   const neueVon=r.points[prev],neueBis=r.points[nextIndex],vorArea=geometry(r).area,survivorProps=r.walls[survivor.id]?JSON.parse(JSON.stringify(r.walls[survivor.id])):null,removedProps=r.walls[w.id]??null;
   const points=r.points.filter((_,i)=>i!==index),ergebnis=editPolygon(candidate,rid,points,true);if(!ergebnis.ok)return ergebnis;
   const neu=geometry({...r,points}).walls.find(a=>gleich(a.a,neueVon)&&gleich(a.b,neueBis)||gleich(a.b,neueVon)&&gleich(a.a,neueBis));if(!neu)return ablehnen('Neue geschlossene Anschlusswand nicht eindeutig.');
   // Copy only the surviving adjacent wall's explicitly existing properties.
   // The removed wall's entries are removed with it; the preview identifies this.
   if(survivorProps)ergebnis.walls[neu.id]=survivorProps;else delete ergebnis.walls[neu.id];
   applyGeometry(candidate,ergebnis);
   // Structural reindexing alone is not a changed physical object. Preserve
   // confirmation only after checking both world-space endpoints and wall normal.
   for(const bauteil of candidate.components.filter(c=>c.room===rid)){const alt=model.components.find(c=>c.id===bauteil.id),altWand=geometry(original).walls.find(a=>a.id===alt?.wall),neuWand=geometry(r).walls.find(a=>a.id===bauteil.wall);if(alt&&altWand&&neuWand&&dot(normal(altWand),normal(neuWand))>1-1e-10&&mag(sub(position(altWand,alt.offset),position(neuWand,bauteil.offset)))<1e-7&&mag(sub(position(altWand,alt.offset+alt.width),position(neuWand,bauteil.offset+bauteil.width)))<1e-7){if(Object.hasOwn(alt,'confirmed'))bauteil.confirmed=alt.confirmed;else delete bauteil.confirmed;}}
   upgradeProjectVersion(candidate);assertGeometryLock(candidate,model);assertRoomReviewLocks(candidate,model);assertConstraints(candidate);assertGroupMetadata(candidate);assertWallGroups(candidate);assertThermalAreaEdits(candidate,model);assertJunctionEdits(candidate,model);assertRadiatorEdits(candidate,model);
   return {ok:true,candidate,wallId:neu.id,vorArea,nachArea:geometry(r).area,altLaenge:selected.len,neuLaenge:neu.len,neueVon,neueBis,survivorProps,removedProps};
  }catch(error){return ablehnen(error.message);}
 }
 // Snap only to an actually adjacent straight wall, based on the pointer's
 // current distance and angle. No global angular snapping or automatic edits on load.
 function polygonWinkelMagnet(points,index,enabled=true){
  if(!enabled||!Array.isArray(points)||points.length<4||!Number.isInteger(index))return {points,guide:null};
  const len=points.length,at=i=>points[(i+len)%len],p=at(index),candidates=[];
  const versuch=(a,b,modus)=>{
   const v=sub(b,a),l=mag(v);if(l<.021)return;const t=dot(sub(p,a),v)/(l*l),ziel=[a[0]+t*v[0],a[1]+t*v[1]],dist=mag(sub(ziel,p));
   // Between the two fixed endpoints, or extension beyond the shared endpoint.
   if(modus==='zwischen'&&(t*l<.015||(1-t)*l<.015)||modus==='verlaengern'&&(t-1)*l<.015)return;
   const laenge=modus==='zwischen'?Math.min(mag(sub(p,a)),mag(sub(p,b))):mag(sub(p,b));if(laenge<.015||dist>Math.min(.075,Math.sin(6*Math.PI/180)*laenge)+1e-8)return;
   const kopie=points.map((q,i)=>i===index?ziel.map(x=>round(x,9)):[...q]);if(!validPoints(kopie))return;
   const guide=[a,modus==='zwischen'?b:ziel];
   candidates.push({points:kopie,guide,dist,winkel:round(((Math.atan2(v[1],v[0])*180/Math.PI)%180+180)%180,2)});
  };
  versuch(at(index-1),at(index+1),'zwischen');
  versuch(at(index-2),at(index-1),'verlaengern');
  versuch(at(index+2),at(index+1),'verlaengern');
  candidates.sort((a,b)=>a.dist-b.dist);return candidates[0]??{points,guide:null};
 }
 function editPolygon(model,rid,newPoints,structural=false,precise=false){const r=model.rooms.find(a=>a.id===rid);if(!r?.points||!validPoints(newPoints))return {ok:false,reason:'Ungültige Polygonform: Kanten dürfen sich nicht kreuzen; mindestens 3 Eckpunkte.'};const next={...r,points:newPoints.map((a,i)=>a.map((x,j)=>precise||x===r.points[i]?.[j]?x:round(x,3)))};if(!validPoints(next.points))return {ok:false,reason:'Eckpunkte liegen nach Rundung zu nahe.'};if(model.rooms.some(b=>b.id!==rid&&roomsOverlap(next,b)))return {ok:false,reason:'Polygon würde einen anderen Raum überlappen.'};const g=geometry(r),ng=geometry(next);if(g.walls.some(w=>wallContacts(model,r,w).length&&(!ng.walls.some(a=>mag(sub(a.a,w.a))<.001&&mag(sub(a.b,w.b))<.001))))return {ok:false,reason:'Verbundene Polygonwand: Gegenwand zuerst lösen oder gemeinsam verschieben.'};return remapGeometry(model,r,next,!structural&&r.points.length===newPoints.length);}
 function cutRectangle(a,b){const [x,y,w,h]=a,X=x+w,Y=y+h,lo=Math.max(x,b[0]),hi=Math.min(X,b[0]+b[2]),top=Math.max(y,b[1]),bottom=Math.min(Y,b[1]+b[3]);if(hi-lo<.001||bottom-top<.001)return [a];const parts=[[x,y,lo-x,h],[hi,y,X-hi,h],[lo,y,hi-lo,top-y],[lo,bottom,hi-lo,Y-bottom]];if(parts.some(q=>q[2]>.0001&&q[3]>.0001&&(q[2]<=.01||q[3]<=.01)))throw Error('Aussparung hinterlässt weniger als 1 cm Raumteil.');return parts.filter(q=>q[2]>.01&&q[3]>.01);}
 function connectedRects(r){const cells=geometry(r).cells;if(!cells.length)return false;const seen=new Set([0]),queue=[0];while(queue.length){const a=cells[queue.pop()];for(let j=0;j<cells.length;j++){if(seen.has(j))continue;const b=cells[j],dx=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),dy=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);if((dx>.0005&&dy>=-.0005)||(dy>.0005&&dx>=-.0005)){seen.add(j);queue.push(j);}}}return seen.size===cells.length;}

 // Before carving a new rectangular zone, align its outer footprint to
 // nearby clear room edges. This prevents accidental centimeter-wide slivers.
 function snapZonePlacement(model,zone,enabled=true,pointerOffset=[0,0]){
 if(!enabled||!isSpecial(zone)||zone.points||zone.rects.length!==1)return {room:zone,guide:''};
 const axes=[[],[]];for(const other of model.rooms){if(isSpecial(other))continue;for(const w of geometry(zone).walls){const axis=(w.side==='n'||w.side==='s')?1:0;for(const a of geometry(other).walls){if(a.diagonal||a.side!==w.side)continue;const dist=Math.abs(a.f-(w.f+pointerOffset[axis]));if(dist>.065+1e-8||Math.min(a.hi,w.hi)-Math.max(a.lo,w.lo)<.01)continue;axes[axis].push({delta:round(a.f-w.f,3),dist,name:other.name});}}}
 for(const a of axes)a.sort((x,y)=>x.dist-y.dist||Math.abs(x.delta)-Math.abs(y.delta));
 const candidates=[];for(const x of [null,...axes[0].slice(0,8)])for(const y of [null,...axes[1].slice(0,8)])if(x||y)candidates.push({x,y,count:Number(!!x)+Number(!!y),dist:(x?.dist??0)+(y?.dist??0)});
 candidates.sort((a,b)=>b.count-a.count||a.dist-b.dist);
 for(const {x,y} of candidates){const room=translateRoom(zone,x?.delta??0,y?.delta??0);if(model.rooms.some(r=>isSpecial(r)&&r.id!==zone.id&&roomsOverlap(r,room)))continue;if(!model.rooms.some(r=>!isSpecial(r)&&roomsOverlap(r,room)))continue;return {room,guide:'Sonderzone an Wandflucht ausgerichtet: '+[...new Set([x?.name,y?.name].filter(Boolean))].join(', ')};}
 return {room:zone,guide:''};}
 /** Orthogonal polygon minus a rectangular shaft, retaining a single exact
  * boundary and original wall breakpoints. Internal holes, disconnections and
  * diagonal geometry are explicitly rejected rather than approximated. */
 function polygonSchachtAussparung(raum,schacht){
   const kontur=raum.points,alt=geometry(raum),[sx,sy,sw,sh]=schacht;
   if(alt.walls.some(wand=>wand.diagonal))throw Error('Diagonale Polygonwand: Schachtaussparung bitte manuell zeichnen.');
   const koordinaten=(achse,zusatz)=>{
     const werte=[...new Set(kontur.map(punkt=>punkt[achse]))];
     for(const wert of zusatz)if(!werte.some(altwert=>Math.abs(altwert-wert)<1e-8))werte.push(wert);
     return werte.sort((a,b)=>a-b);
   };
   const [xmin,ymin,xmax,ymax]=alt.bbox,xwerte=koordinaten(0,[sx,sx+sw].filter(x=>x>xmin&&x<xmax)),ywerte=koordinaten(1,[sy,sy+sh].filter(y=>y>ymin&&y<ymax));
   const innen=(x,y)=>{let treffend=false;for(const [index,a] of kontur.entries()){const b=kontur[(index+1)%kontur.length];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])treffend=!treffend;}return treffend;};
   const zellen=new Set(),key=(x,y)=>x+','+y;let verbleibend=0,entfernt=0;
   for(let x=0;x<xwerte.length-1;x++)for(let y=0;y<ywerte.length-1;y++){
     const breite=xwerte[x+1]-xwerte[x],tiefe=ywerte[y+1]-ywerte[y],mitteX=xwerte[x]+breite/2,mitteY=ywerte[y]+tiefe/2;
     if(!innen(mitteX,mitteY))continue;
     if(mitteX>sx&&mitteX<sx+sw&&mitteY>sy&&mitteY<sy+sh){entfernt+=breite*tiefe;continue;}
     if(breite<=.01+1e-9||tiefe<=.01+1e-9)throw Error('Aussparung hinterlässt weniger als 1 cm Raumteil.');
     zellen.add(key(x,y));verbleibend+=breite*tiefe;
   }
   if(entfernt<=.0001||verbleibend<.01||Math.abs(verbleibend+entfernt-alt.area)>1e-5)throw Error('Ungültige Polygon-Aussparung.');
   const kanten=new Map(),kante=(x1,y1,x2,y2)=>{const a=key(x1,y1);if(kanten.has(a))throw Error('Aussparung würde den Raum trennen oder eine mehrdeutige Kontur erzeugen.');kanten.set(a,{a:[x1,y1],b:[x2,y2]});};
   for(const zelle of zellen){const [x,y]=zelle.split(',').map(Number);
     if(!zellen.has(key(x,y-1)))kante(x,y,x+1,y);
     if(!zellen.has(key(x+1,y)))kante(x+1,y,x+1,y+1);
     if(!zellen.has(key(x,y+1)))kante(x+1,y+1,x,y+1);
     if(!zellen.has(key(x-1,y)))kante(x,y+1,x,y);
   }
   const start=kanten.keys().next().value,folge=[],gesehen=new Set();let aktuell=start;
   while(kanten.has(aktuell)&&!gesehen.has(aktuell)){gesehen.add(aktuell);const {a,b}=kanten.get(aktuell);folge.push([xwerte[a[0]],ywerte[a[1]]]);aktuell=key(...b);}
   if(aktuell!==start||gesehen.size!==kanten.size)throw Error('Aussparung würde den Raum trennen oder ein Innenloch im Polygon erzeugen; bitte Freiform manuell anpassen.');
   // Keep exact former wall divisions when still lying on the boundary.
   const punkte=folge.filter((punkt,index)=>kontur.some(altpunkt=>mag(sub(altpunkt,punkt))<1e-8)||Math.abs(cross(sub(punkt,folge[(index+folge.length-1)%folge.length]),sub(folge[(index+1)%folge.length],punkt)))>1e-9);
   if(!validPoints(punkte)||Math.abs(Math.abs(signedArea(punkte))-verbleibend)>1e-5)throw Error('Polygon-Aussparung erzeugt keine gültige geschlossene Kontur.');
   return {...raum,points:punkte};
 }
 function carveZone(model,zone){
   if(model.geometryLocked===true)throw Error('Grundriss gesperrt.');
   if(!isSpecial(zone)||zone.points||zone.rects.length!==1)throw Error('Sonderzone als einfaches Rechteck platzieren.');
   if((model.outdoorAreas??[]).some(flaeche=>roomsOverlap(zone,{points:flaeche.points})))throw Error('Sonderzone überlappt einen Außenbereich.');
   const changes=[];
   for(const r of model.rooms){
     if(r.id===zone.id||!roomsOverlap(r,zone))continue;
     if(isSpecial(r))throw Error('Sonderzonen dürfen sich nicht überlappen.');
     if(r.review?.geometry===true)throw Error('Raumgeometrie ist bestätigt und gesperrt.');
     let next;
     if(r.points){
       next=polygonSchachtAussparung(r,zone.rects[0]);
       const alt=geometry(r),neu=geometry(next);
       for(const wand of alt.walls){
         const unveraendert=neu.walls.some(eintrag=>mag(sub(eintrag.a,wand.a))<1e-8&&mag(sub(eintrag.b,wand.b))<1e-8);
         if(!unveraendert&&(wallContacts(model,r,wand).length||r.walls[wand.id]?.patches?.length))throw Error('Gemeinsame Wand oder thermische Teilfläche würde verändert. Bitte vorher prüfen.');
       }
     }else{
       const rects=geometry(r).cells.flatMap(a=>cutRectangle(a,zone.rects[0]));next={...r,rects};
       if(rects.length>30||!connectedRects(next))throw Error('Aussparung würde den Raum trennen oder auflösen.');
     }
     const removed=geometry(r).area-geometry(next).area;if(removed<=.0001||geometry(next).area<.01)throw Error('Ungültige Aussparung.');
     const change=remapGeometry(model,r,next);if(!change.ok)throw Error(change.reason);changes.push(change);
   }
   // Check all affected rooms together before mutating the actual model.
   const candidate=JSON.parse(JSON.stringify(model));for(const a of changes)applyGeometry(candidate,a);
   if(!candidate.rooms.some(raum=>raum.id===zone.id))candidate.rooms.push(zone);
   assertGeometryLock(candidate,model);assertRoomReviewLocks(candidate,model);assertThermalAreaEdits(candidate,model);assertWallGroups(candidate);assertJunctionEdits(candidate,model);assertRadiatorEdits(candidate,model);assertConstraints(candidate);validiereAussenbereiche(candidate);
   for(const a of changes)applyGeometry(model,a);return changes;
 }
 // Deleting an explicit reference zone preserves the surrounding clear geometry by default.
 // Restoration is a separate, deliberate assignment of its footprint to one touching heated room.
 function zoneFillTargets(model,zone){
 if(!isSpecial(zone)||zone.points)return [];
 const ids=new Set(geometry(zone).walls.flatMap(w=>wallContacts(model,zone,w).filter(c=>c.gap<.001&&!isSpecial(c.r)&&!c.r.points).map(c=>c.r.id)));
 return model.rooms.filter(r=>ids.has(r.id));
 }
 function removeZone(model,rid,fillRoomId=null){
 const zone=model.rooms.find(r=>r.id===rid);if(!zone||!isSpecial(zone))throw Error('Sonderzone nicht gefunden.');
 if(fillRoomId!==null&&!zoneFillTargets(model,zone).some(r=>r.id===fillRoomId))throw Error('Nur einen direkt angrenzenden Rechteckraum auswählen.');
 const candidate=JSON.parse(JSON.stringify(model));
 candidate.rooms=candidate.rooms.filter(r=>r.id!==rid);candidate.components=candidate.components.filter(c=>c.room!==rid);
 // Retain explicit fixed-temperature references rather than leave dangling room IDs.
 for(const r of candidate.rooms)for(const p of Object.values(r.walls))if(p.boundary===rid){p.boundary='neighbor';p.neighborT=zone.temp;}
 if(fillRoomId!==null){
 const r=candidate.rooms.find(a=>a.id===fillRoomId),rects=[...r.rects.map(a=>[...a]),...geometry(zone).cells.map(a=>a.map(x=>round(x)))];
 let parts=geometry({...r,rects}).cells.map(a=>a.map(x=>round(x)));
 let changed=true;while(changed){changed=false;search:for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
 const a=parts[i],b=parts[j];let merged=null;
 if(Math.abs(a[1]-b[1])<.0005&&Math.abs(a[3]-b[3])<.0005&&(Math.abs(a[0]+a[2]-b[0])<.0005||Math.abs(b[0]+b[2]-a[0])<.0005))merged=[Math.min(a[0],b[0]),a[1],a[2]+b[2],a[3]];
 else if(Math.abs(a[0]-b[0])<.0005&&Math.abs(a[2]-b[2])<.0005&&(Math.abs(a[1]+a[3]-b[1])<.0005||Math.abs(b[1]+b[3]-a[1])<.0005))merged=[a[0],Math.min(a[1],b[1]),a[2],a[3]+b[3]];
 if(merged){parts[i]=merged.map(x=>round(x));parts.splice(j,1);changed=true;break search;}
 }}
 const next={...r,rects:parts};if(parts.length>30||parts.some(a=>a[2]<=.01||a[3]<=.01)||!connectedRects(next)||!roomPlacementValid(candidate,next))throw Error('Fläche kann nicht ohne Konflikt in den Raum übernommen werden.');
 const ch=remapGeometry(candidate,r,next);if(!ch.ok)throw Error(ch.reason);
 applyGeometry(candidate,ch);
 }
 assertJunctionEdits(candidate,model);assertConstraints(candidate);assertGroupMetadata(candidate);
 model.rooms=candidate.rooms;model.components=candidate.components;if(candidate.geometryImportIssues)model.geometryImportIssues=candidate.geometryImportIssues;
 return fillRoomId??model.rooms[0]?.id;
 }
 function createPhysicalGap(model,r,w){const contact=wallContacts(model,r,w);if(contact.length!==1||contact[0].gap>.001||contact[0].hi-contact[0].lo<w.len-.001||contact[0].hi-contact[0].lo<contact[0].w.len-.001)throw Error('Nur eine vollständig passende, berührende Gegenwand kann automatisch versetzt werden.');const c=contact[0],other=c.r,t=thickness(r,w)??thickness(other,c.w);if(!Number.isFinite(t))throw Error('Zuerst Wandstärke eingeben.');if(geometry(other).walls.some(x=>x.id!==c.w.id&&wallContacts(model,other,x).length))throw Error('Gegenraum hat weitere verbundene Wände; bitte Lage manuell festlegen.');const d=normal(w).map(x=>x*t),next={...other,...(other.points?{points:other.points.map(p=>p.map((x,i)=>round(x+d[i])))}:{rects:other.rects.map(a=>[round(a[0]+d[0]),round(a[1]+d[1]),a[2],a[3]])})};if(model.rooms.some(x=>x.id!==other.id&&roomsOverlap(x,next)))throw Error('Gegenraum würde einen anderen Raum überlappen.');Object.assign(other,next,{confirmed:false});model.version=Math.max(model.version??1,3);}
 function polygonWandVersatzMitNullkante(modell,raum,ausgewaehlt,punkte){
  const ablehnen=reason=>({ok:false,reason}),gleich=(a,b)=>mag(sub(a,b))<1e-7,anzahl=punkte.length;
  const kompakt=punkte.filter((punkt,index)=>!gleich(punkt,punkte[(index+anzahl-1)%anzahl]));
  if(kompakt.length===punkte.length||!validPoints(kompakt))return ablehnen('Ungültige Polygonform durch Wandverschiebung.');
  const neueWaende=geometry({...raum,points:kompakt}).walls,alteWaende=geometry(raum).walls,zuordnung=new Map(),waende={},bauteile=[];
  for(const alteWand of alteWaende){const a=punkte[alteWand.vertex],b=punkte[(alteWand.vertex+1)%anzahl],eigenschaften=raum.walls[alteWand.id];
   if(gleich(a,b)){
    if(modell.components.some(bauteil=>bauteil.room===raum.id&&bauteil.wall===alteWand.id)||hasConstraints(eigenschaften?.constraints)||eigenschaften?.patches?.length||eigenschaften?.uConstruction)return ablehnen('Verschwindende Teilwand enthält Bauteile, Masssperren oder Materialdaten.');
    if(wallContacts(modell,raum,alteWand).length)return ablehnen('Verschwindende Teilwand hat eine Gegenwand.');
    continue;
   }
   const neueWand=neueWaende.find(wand=>gleich(wand.a,a)&&gleich(wand.b,b)||gleich(wand.a,b)&&gleich(wand.b,a));if(!neueWand)return ablehnen('Wand nach der Ausrichtung nicht eindeutig.');
   zuordnung.set(alteWand.id,{wand:neueWand,umgekehrt:gleich(alteWand.a,raum.points[alteWand.vertex])!==gleich(neueWand.a,a)});if(eigenschaften)waende[neueWand.id]={...eigenschaften};
  }
  for(const bauteil of modell.components.filter(eintrag=>eintrag.room===raum.id)){const ziel=zuordnung.get(bauteil.wall);if(!ziel)return ablehnen('Bauteil würde seine Wand verlieren.');const offset=ziel.umgekehrt?ziel.wand.len-bauteil.offset-bauteil.width:bauteil.offset;if(offset<-.001||offset+bauteil.width>ziel.wand.len+.001)return ablehnen('Bauteil würde ausserhalb seiner Wand liegen.');bauteile.push({id:bauteil.id,wall:ziel.wand.id,offset:round(Math.max(0,offset)),moved:true});}
  const ziel=zuordnung.get(ausgewaehlt.id);if(!ziel)return ablehnen('Gewählte Wand würde verschwinden.');
  const importBezug=importWandbezugVorschau(modell,raum,alteWaende,wand=>zuordnung.has(wand.id)?[zuordnung.get(wand.id).wand]:[]);if(!importBezug.ok)return importBezug;
  return checkWallMove(modell,{...importBezug,rid:raum.id,points:kompakt,walls:waende,components:bauteile,wid:ziel.wand.id});
 }
 function moveOne(model,r,w,delta){
 if(r.points){const deltaVektor=axisNormal(w).map(x=>x*delta),verschobeneEcken=new Set(fluchtendeWandabschnitte(r,w.id).flatMap(abschnitt=>[abschnitt.vertex,(abschnitt.vertex+1)%r.points.length])),punkte=r.points.map((punkt,index)=>verschobeneEcken.has(index)?punkt.map((wert,achse)=>round(wert+deltaVektor[achse])):[...punkt]);
  if(!validPoints(punkte))return polygonWandVersatzMitNullkante(model,r,w,punkte);
  const aenderung=remapGeometry(model,r,{...r,points:punkte},true);return {...aenderung,wid:w.id};}
 const g=geometry(r),horizontal=['n','s'].includes(w.side),f=round(w.f+delta),outer=['n','w'].includes(w.side)?delta<0:delta>0;
 if(Math.abs(delta)<.0005)return {ok:true,rid:r.id,rects:r.rects.map(a=>[...a]),walls:{...r.walls},components:model.components.filter(c=>c.room===r.id).map(c=>({id:c.id,wall:c.wall,offset:c.offset})),wid:w.id};
 const strip=horizontal?[w.lo,Math.min(w.f,f),w.len,Math.abs(delta)]:[Math.min(w.f,f),w.lo,Math.abs(delta),w.len];
 const cut=(a,b)=>{const [x,y,ww,hh]=a,X=x+ww,Y=y+hh,lo=Math.max(x,b[0]),hi=Math.min(X,b[0]+b[2]),top=Math.max(y,b[1]),bottom=Math.min(Y,b[1]+b[3]);if(hi-lo<.0005||bottom-top<.0005)return [a];
 return [[x,y,lo-x,hh],[hi,y,X-hi,hh],[lo,y,hi-lo,top-y],[lo,bottom,hi-lo,Y-bottom]].filter(q=>q[2]>.0005&&q[3]>.0005);};
 // Keep ordinary rectangular dimensions in their original order where possible.
 let rects=r.rects.map(a=>[...a]),covered=0,partial=false;
 for(const a of rects){let [x,y,b,h]=a,edge={n:y,s:y+h,w:x,e:x+b}[w.side],lo=horizontal?x:y,hi=horizontal?x+b:y+h;if(Math.abs(edge-w.f)>.002||Math.min(hi,w.hi)-Math.max(lo,w.lo)<=.002)continue;
 if(lo<w.lo-.002||hi>w.hi+.002){partial=true;break;}covered++;if(w.side==='n'){a[1]=round(y+delta);a[3]=round(h-delta);}if(w.side==='s')a[3]=round(h+delta);if(w.side==='w'){a[0]=round(x+delta);a[2]=round(b-delta);}if(w.side==='e')a[2]=round(b+delta);
 }
 // An overlapping backing rectangle can survive in the cut strip even if the visible edge's source rectangle was resized. Test the actual union, not the rectangle IDs.
 const retainedStrip=!outer&&rects.length>1&&geometry({...r,rects}).cells.some(a=>Math.min(a[0]+a[2],strip[0]+strip[2])-Math.max(a[0],strip[0])>.0005&&Math.min(a[1]+a[3],strip[1]+strip[3])-Math.max(a[1],strip[1])>.0005);
 if(partial||!covered||retainedStrip||rects.some(a=>a[2]<.1||a[3]<.1)){
  rects=outer?[...g.cells.map(a=>[...a]),strip]:g.cells.flatMap(a=>cut(a,strip));
  // Compact the union into a small non-overlapping set of rectangles.
  rects=geometry({...r,rects}).cells.map(a=>a.map(x=>round(x)));
  let changed=true;while(changed){changed=false;search:for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){let a=rects[i],b=rects[j],merged=null;
   if(Math.abs(a[1]-b[1])<.0005&&Math.abs(a[3]-b[3])<.0005&&(Math.abs(a[0]+a[2]-b[0])<.0005||Math.abs(b[0]+b[2]-a[0])<.0005))merged=[Math.min(a[0],b[0]),a[1],a[2]+b[2],a[3]];
   if(Math.abs(a[0]-b[0])<.0005&&Math.abs(a[2]-b[2])<.0005&&(Math.abs(a[1]+a[3]-b[1])<.0005||Math.abs(b[1]+b[3]-a[1])<.0005))merged=[a[0],Math.min(a[1],b[1]),a[2],a[3]+b[3]];
   if(merged){rects[i]=merged.map(x=>round(x));rects.splice(j,1);changed=true;break search;}
  }}
 }
 if(!rects.length||rects.length>30||rects.some(a=>a[2]<.02||a[3]<.02))return {ok:false,reason:'Raumgrenze erreicht (mindestens 2 cm Teilfläche).'};
 const ng=geometry({...r,rects});
 const seen=new Set([0]),stack=[0];while(stack.length){let i=stack.pop(),a=ng.cells[i];for(let j=0;j<ng.cells.length;j++){if(seen.has(j))continue;const b=ng.cells[j],dx=Math.min(a[0]+a[2],b[0]+b[2])-Math.max(a[0],b[0]),dy=Math.min(a[1]+a[3],b[1]+b[3])-Math.max(a[1],b[1]);if((dx>.0005&&dy>=-.0005)||(dy>.0005&&dx>=-.0005)){seen.add(j);stack.push(j);}}}
 if(ng.cells.length!==seen.size||ng.area<.01)return {ok:false,reason:'Wand würde den Raum trennen oder auflösen.'};
 const corresponding=(old,next)=>old.side===next.side&&Math.abs(next.f-(old.id===w.id?f:old.f))<.002&&Math.min(old.hi,next.hi)-Math.max(old.lo,next.lo)>.0005;
 const walls={};for(const next of ng.walls){
 const props=g.walls.filter(old=>corresponding(old,next)&&r.walls[old.id]).map(old=>r.walls[old.id]);
 if(props.length&&props.some(p=>p.u!==props[0].u||p.boundary!==props[0].boundary||p.neighborT!==props[0].neighborT))return {ok:false,reason:'Wandabschnitte haben unterschiedliche U-Werte/Gegenseiten. Vor dem Zusammenführen angleichen.'};
 if(props.length)walls[next.id]={...props[0]};
 }
 const components=[];for(const c of model.components.filter(x=>x.room===r.id)){
 const a=g.walls.find(x=>x.id===c.wall);if(!a)return {ok:false,reason:'Bauteil ohne gültige Wand.'};
 const start=a.lo+c.offset,end=start+c.width;
 const b=ng.walls.find(x=>x.side===a.side&&Math.abs(x.f-(a.id===w.id?f:a.f))<.002&&start>=x.lo-.001&&end<=x.hi+.001);
 if(!b)return {ok:false,reason:'Bauteil würde außerhalb seiner Wand liegen.'};
 components.push({id:c.id,wall:b.id,offset:Math.max(0,round(start-b.lo,3)),moved:a.id===w.id});
 }
 const selected=ng.walls.filter(x=>corresponding(w,x)).sort((a,b)=>b.len-a.len)[0];
 const importBezug=importWandbezugVorschau(model,r,g.walls,old=>ng.walls.filter(neu=>corresponding(old,neu)));if(!importBezug.ok)return importBezug;
 return {...importBezug,rid:r.id,rects,walls,components,wid:selected?.id};
 }
 function moveWall(model,rid,wid,delta,linked=true){
 const r=model.rooms.find(x=>x.id===rid),w=r&&geometry(r).walls.find(a=>a.id===wid);if(!w)return {ok:false,reason:'Wand fehlt'};delta=round(delta,3);
 const main=moveOne(model,r,w,delta);if(!main.ok)return main;
 const changes=[main];
 // Connected opposing faces, including partial overlaps, move together.
 // Technical zones are not resized implicitly; the overlap guard protects them.
 if(linked&&!isSpecial(r)&&Math.abs(delta)>.0005){const wandgruppe=(raum,wand)=>raum.points?fluchtendeWandabschnitte(raum,wand.id):[wand],queue=wandgruppe(r,w).map(wand=>({r,w:wand})),seen=new Set(queue.map(eintrag=>eintrag.r.id+'|'+eintrag.w.id));while(queue.length){const a=queue.shift(),contacts=wallContacts(model,a.r,a.w).filter(c=>!isSpecial(c.r));
 for(const c of [...contacts,...alignedWalls(model,a.r,a.w).filter(c=>!isSpecial(c.r))]){
 const key=c.r.id+'|'+c.w.id;if(seen.has(key))continue;
 if(changes.some(x=>x.rid===c.r.id))return {ok:false,reason:'Mehrere unabhängige verbundene Wände im selben Raum. Keine eindeutige gemeinsame Verschiebung.'};
 const other=moveOne(model,c.r,c.w,delta*dot(axisNormal(w),axisNormal(c.w)));if(!other.ok)return {...other,reason:c.r.name+': '+other.reason};changes.push(other);for(const wand of wandgruppe(c.r,c.w)){seen.add(c.r.id+'|'+wand.id);queue.push({r:c.r,w:wand});}
 }}}

 // Each room has one prospective identity per command. Use the existing
 // short-lived geometry reader only for this immutable overlap projection.
 const aenderungenJeRaum=new Map(changes.map(aenderung=>[aenderung.rid,aenderung]));
 const vorschauRaeume=model.rooms.map(raum=>{const aenderung=aenderungenJeRaum.get(raum.id);return aenderung?{...raum,rects:aenderung.rects,points:aenderung.points}:raum;});
 const {geometrie}=berechnungsKontext(model);
 for(let i=0;i<model.rooms.length;i++)for(let j=i+1;j<model.rooms.length;j++){const a=model.rooms[i],b=model.rooms[j];if((aenderungenJeRaum.has(a.id)||aenderungenJeRaum.has(b.id))&&roomsOverlap(vorschauRaeume[i],vorschauRaeume[j],geometrie))return {ok:false,reason:'Wand würde '+(isSpecial(a)||isSpecial(b)?'eine feste Referenzzone ('+(isSpecial(a)?a.name:b.name)+')':'einen anderen Raum')+' überlappen.'};}
 return {...main,neighbors:changes.slice(1)};
 }


 // Explicit, persisted CAD constraints. Values are metres or undirected degrees relative to the X axis.
 const wallAngle=w=>round(((Math.atan2(w.b[1]-w.a[1],w.b[0]-w.a[0])*180/Math.PI)%180+180)%180,4)%180;
 const wallMeasurements=(model,r,w,kontext=null)=>{const props=wallProps(model,r,w,kontext);return {length:w.len,angle:wallAngle(w),thickness:props.thickness??(props.boundary==='outside'?.30:.15)};};
 const constraintLabels={length:'Wandlänge',angle:'Wandwinkel',thickness:'Wandstärke',start:'Abstand zum Wandanfang',end:'Abstand zum Wandende',width:'Bauteilbreite'};
 const hasConstraints=o=>o&&Object.keys(o).length>0;
 function setWallConstraint(model,r,w,key,enabled){
  const values=wallMeasurements(model,r,w);if(!Object.hasOwn(values,key))throw Error('Unbekannte Wandmaß-Sperre.');
  const p={...wallProps(model,r,w)},locks={...p.constraints};if(enabled){locks[key]=values[key];if(key==='thickness')p.thickness=values.thickness;}else delete locks[key];
  if(Object.keys(locks).length)p.constraints=locks;else delete p.constraints;r.walls[w.id]=p;
 }
 function setComponentConstraint(model,c,key,enabled){
  const r=model.rooms.find(x=>x.id===c.room),w=r&&geometry(r).walls.find(x=>x.id===c.wall);if(!w)throw Error('Bauteil ohne gültige Wand.');
  const values=componentGaps(w,c);if(!['start','end','width'].includes(key))throw Error('Unbekannte Bauteilmaß-Sperre.');
  const locks={...c.distanceConstraints};if(enabled){if(values[key]<0)throw Error('Ein negativer Abstands-Wert kann nicht gesperrt werden.');locks[key]=values[key];}else delete locks[key];
  if(Object.keys(locks).length)c.distanceConstraints=locks;else delete c.distanceConstraints;
 }
 // A project-wide editing guard, independent of individual dimension locks.
 function geometrySignature(model){const kontext=berechnungsKontext(model);return JSON.stringify({raeume:[...model.rooms].sort((a,b)=>a.id.localeCompare(b.id)).map(r=>[r.id,r.h,zoneKind(r),r.points??null,r.rects??null,kontext.geometrie(r).walls.map(w=>[w.id,wallMeasurements(model,r,w,kontext).thickness])]),aussen:[...(model.outdoorAreas??[])].sort((links,rechts)=>links.id.localeCompare(rechts.id)).map(flaeche=>[flaeche.id,flaeche.type,flaeche.points,flaeche.elevation??null,flaeche.thickness??null])});}
 function assertGeometryLock(model,previous){if(previous.geometryLocked===true&&geometrySignature(model)!==geometrySignature(previous))throw Error('Grundriss gesperrt. Zum Ändern von Räumen oder Wandmaßen zuerst die Grundriss-Sperre lösen.');}
 function assertConstraints(model){
  assertGroupWidths(model);const kontext=berechnungsKontext(model),raeume=new Map(model.rooms.map(r=>[r.id,r]));
  const check=(locks,values,keys,name)=>{if(locks===undefined)return;if(!locks||typeof locks!=='object'||Array.isArray(locks))throw Error('Ungültige Maß-Sperren: '+name);
   for(const [k,v] of Object.entries(locks)){if(!keys.includes(k)||!Number.isFinite(v)||v<0||(k==='angle'&&v>=180))throw Error('Ungültiger Sperrwert: '+name);
    const actual=values[k],diff=k==='angle'?Math.min(Math.abs(v-actual),180-Math.abs(v-actual)):Math.abs(v-actual);
    if(!Number.isFinite(actual)||diff>(k==='angle'?.01:.00055))throw Error('Maßkonflikt: '+name+' – '+constraintLabels[k]+' ist auf '+fmt(v,k==='angle'?2:3)+(k==='angle'?'°':' m')+' gesperrt. Sperre zuerst lösen.');}
  };
  for(const r of model.rooms){let ws;for(const [wid,p] of Object.entries(r.walls??{})){if(p?.constraints===undefined)continue;ws??=kontext.geometrie(r).walls;const w=ws.find(a=>a.id===wid);
    if(!w&&hasConstraints(p.constraints))throw Error('Maßkonflikt: Gesperrte Wand '+r.name+' / '+wid+' würde verschwinden.');
    check(p.constraints,w?wallMeasurements(model,r,w,kontext):{},['length','angle','thickness'],r.name+' / '+wid);}
  }
  for(const c of model.components){if(c.distanceConstraints===undefined)continue;const r=raeume.get(c.room),w=r&&kontext.geometrie(r).walls.find(x=>x.id===c.wall);if(!w&&hasConstraints(c.distanceConstraints))throw Error('Maßkonflikt: Gesperrtes Bauteil hat keine gültige Wand.');
   check(c.distanceConstraints,w?componentGaps(w,c):{},['start','end','width'],types[c.type]?.label??c.id);}
  return model;
 }
 // Validate a prospective movement before touching live geometry. Preserve all lock records even
 // when the underlying rectangle wall-merger renumbers segments.
 function wallMovePreview(model,next){
  if(!next.ok)return next;const candidate=JSON.parse(JSON.stringify(model));uebernehmeImportWandbezuege(candidate,next);
  for(const n of [next,...(next.neighbors??[])]){
    const rr=candidate.rooms.find(x=>x.id===n.rid);if(!rr)continue;if(n.rects!==undefined)rr.rects=n.rects;if(n.points!==undefined)rr.points=n.points;rr.walls=n.walls;
    for(const val of n.components??[]){const c=candidate.components.find(x=>x.id===val.id);if(c){c.offset=val.offset;c.wall=val.wall;}}
  }return candidate;
 }
 const wallLockSignatures=r=>Object.values(r.walls??{}).filter(p=>hasConstraints(p?.constraints)).map(p=>JSON.stringify(Object.entries(p.constraints).sort(([a],[b])=>a.localeCompare(b)))).sort().join('|');
 function checkWallMove(model,next){
  if(!next.ok)return next;
  if(!model.rooms.some(r=>wallLockSignatures(r))&&!model.components.some(c=>hasConstraints(c.distanceConstraints)||isOpening(c)||c.type==='radiator'))return next;
  const candidate=wallMovePreview(model,next);
  try{assertJunctionEdits(candidate,model);assertRadiatorEdits(candidate,model);for(const r of model.rooms){const after=candidate.rooms.find(x=>x.id===r.id);if(after&&wallLockSignatures(r)!==wallLockSignatures(after))throw Error('Maßkonflikt: Eine gesperrte Wand würde beim Zusammenfügen oder Aufteilen verändert. Sperre zuerst lösen.');}assertConstraints(candidate);}catch(e){return {ok:false,reason:e.message};}
  return next;
 }
 function constrainedWallMove(model,rid,wid,delta,linked=true){return checkWallMove(model,moveWall(model,rid,wid,delta,linked));}
 // Explicit nominal thickness correction with the selected face as the fixed plane.
 // A millimetre correction can move the opposing inner faces, not whole rooms.
 // All affected contours are staged together, and no existing contact may be lost.
 function wandnennmassKorrektur(model,rid,wid,wert){
  const nein=reason=>({ok:false,reason}),eps=1e-8,toleranz=.001;
  if(!Number.isFinite(wert)||wert<.01||wert>3)return nein('Ungültige Nennwandstärke.');
  const k=berechnungsKontext(model),r=model.rooms.find(x=>x.id===rid),w=r&&k.geometrie(r).walls.find(a=>a.id===wid);
  if(!w||isSpecial(r))return nein('Wand fehlt oder gehört zu einer Referenzzone.');
  const seiten=wallGroupFaces(model,[{r,w}],k),normale=normal(w),ebene=dot(w.a,normale);
  if(!seiten.some(a=>Number.isFinite(thickness(a.r,a.w))))return nein('Wandstärke zuerst tatsächlich eintragen.');
  const aenderungen=[],betroffene=new Set(),schluessel=(raum,wand)=>JSON.stringify([raum.id,wand.id]),idSet=new Set(seiten.map(a=>schluessel(a.r,a.w)));
  for(const a of seiten){
   if(isSpecial(a.r))return nein('Angrenzende Referenzzone kann nicht automatisch korrigiert werden.');
   const dicke=thickness(a.r,a.w);if(dicke!==null&&Math.abs(dicke-wert)>toleranz+eps)return nein('Wandstärke weicht in '+a.r.name+' um mehr als 1 mm ab. Maße ausdrücklich prüfen.');
   if(Number.isFinite(a.r.walls?.[a.w.id]?.constraints?.thickness)&&Math.abs(a.r.walls[a.w.id].constraints.thickness-wert)>.00055)return nein('Maßkonflikt: Wandstärke in '+a.r.name+' gesperrt.');
   const gleich=dot(normal(a.w),normale);if(Math.abs(gleich)<.99999)return nein('Nicht parallele Wandseiten. Kontur ausdrücklich prüfen.');
   const ziel=ebene+(gleich>0?0:wert),diff=ziel-dot(a.w.a,normale);
   if(Math.abs(diff)>toleranz+eps)return nein('Lichter Abstand in '+a.r.name+' weicht um mehr als 1 mm vom Nennmaß ab.');
   if(Math.abs(diff)<=eps)continue;
   if(a.w.diagonal)return nein('Schräge Wand: Nennmaßzugabe nicht eindeutig millimetergenau ausführbar.');
   if(betroffene.has(a.r.id))return nein('Mehrere unabhängige Anschlusswände im selben Raum '+a.r.name+'. Kontur ausdrücklich prüfen.');
   const delta=diff/dot(axisNormal(a.w),normale),bewegung=moveOne(model,a.r,a.w,delta);
   if(!bewegung.ok)return nein(a.r.name+': '+bewegung.reason);
   aenderungen.push(bewegung);betroffene.add(a.r.id);
  }
  let kandidat=JSON.parse(JSON.stringify(model));
  if(aenderungen.length)kandidat=JSON.parse(JSON.stringify(wallMovePreview(model,{...aenderungen[0],neighbors:aenderungen.slice(1)})));
  // Keep the selected face and the identity of every existing wall.
  for(const alt of model.rooms){
   const neu=kandidat.rooms.find(q=>q.id===alt.id),aw=k.geometrie(alt).walls,nw=geometry(neu).walls;
   if(aw.length!==nw.length||aw.some(x=>!nw.some(y=>y.id===x.id)))return nein('Wandsegmentierung würde sich in '+alt.name+' ändern.');
   if(betroffene.has(alt.id))neu.confirmed=false;
  }
  const kn=berechnungsKontext(kandidat),nr=kandidat.rooms.find(q=>q.id===rid),nw=kn.geometrie(nr).walls.find(q=>q.id===wid);
  const neuSeiten=wallGroupFaces(kandidat,[{r:nr,w:nw}],kn);
  if(neuSeiten.length!==seiten.length||neuSeiten.some(a=>!idSet.has(schluessel(a.r,a.w))))return nein('Wandkontakt würde verloren gehen oder neu entstehen.');
  for(const a of neuSeiten){
   const ziel=ebene+(dot(normal(a.w),normale)>0?0:wert);
   if(Math.abs(dot(a.w.a,normale)-ziel)>.00005)return nein('Nennmaß ist geometrisch nicht exakt erreichbar: '+a.r.name+'.');
  }
  // Retain every physical contact and all other gaps, including T-junctions.
  const kontakte=(m,kontext)=>{const map=new Map();for(const rr of m.rooms)for(const ww of kontext.geometrie(rr).walls)for(const c of kontext.kontakte(rr,ww)){
   const a=schluessel(rr,ww),b=schluessel(c.r,c.w);if(a>b)continue;const key=JSON.stringify([a,b]);map.set(key,{a,b,gap:c.gap,lo:c.lo,hi:c.hi,conflict:c.thicknessConflict});}return map;};
  const vorher=kontakte(model,k),nachher=kontakte(kandidat,kn);
  if(vorher.size!==nachher.size)return nein('Wandkontakt würde verloren gehen oder neu entstehen.');
  for(const [id,alt] of vorher){const neu=nachher.get(id),zielkontakt=idSet.has(alt.a)&&idSet.has(alt.b);
   if(!neu||Math.abs(alt.lo-neu.lo)>toleranz+eps||Math.abs(alt.hi-neu.hi)>toleranz+eps||!zielkontakt&&(Math.abs(alt.gap-neu.gap)>.00005||neu.conflict&&!alt.conflict))return nein('Ein weiterer Anschluss würde verändert. Kontur ausdrücklich prüfen.');
   if(zielkontakt&&Math.abs(neu.gap-wert)>.00005)return nein('Gemeinsamer Wandabstand entspricht nicht dem Nennmaß.');
  }
  for(let i=0;i<kandidat.rooms.length;i++)for(let j=i+1;j<kandidat.rooms.length;j++)if((betroffene.has(kandidat.rooms[i].id)||betroffene.has(kandidat.rooms[j].id))&&roomsOverlap(kandidat.rooms[i],kandidat.rooms[j]))return nein('Nennmaßkorrektur würde Räume überlappen.');
  try{setWallProperty(kandidat,nr,nw,'thickness',wert);
   for(const a of neuSeiten){const neu=a.r.walls[a.w.id],alt=model.rooms.find(rr=>rr.id===a.r.id)?.walls?.[a.w.id];for(const c of kn.kontakte(a.r,a.w)){const vorGegen=model.rooms.find(rr=>rr.id===c.r.id)?.walls?.[c.w.id],nachGegen=c.r.walls[c.w.id];if(Number.isFinite(alt?.u)&&Number.isFinite(vorGegen?.u)&&Math.abs(alt.u-vorGegen.u)<=.0005&&Number.isFinite(neu?.u)&&Number.isFinite(nachGegen?.u)&&Math.abs(neu.u-nachGegen.u)>.0005)throw Error('Nennmaß ändert den verknüpften Material-U-Wert einseitig. Gemeinsamen Materialaufbau zuerst prüfen.');}}
   assertGeometryLock(kandidat,model);assertRoomReviewLocks(kandidat,model);assertConstraints(kandidat);assertWallGroups(kandidat);assertJunctionEdits(kandidat,model);assertRadiatorEdits(kandidat,model);assertThermalAreaEdits(kandidat,model);}
  catch(e){return nein(e.message);}
  return {ok:true,kandidat,raumId:rid,wandId:wid,beteiligte:seiten.map(a=>[a.r.id,a.w.id]),verschoben:aenderungen.length};
 }
 function resizeWall(model,rid,wid,target,hold='start',linked=true){
  const r=model.rooms.find(x=>x.id===rid),ws=r&&geometry(r).walls,w=ws?.find(a=>a.id===wid);
  if(!w||!Number.isFinite(target)||target<.02||target>100||!['start','end'].includes(hold))return {ok:false,reason:'Ungültiges Zielmaß (2 cm bis 100 m).'};
  const no=reason=>({ok:false,reason}),near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.0011;
  if(Math.abs(target-w.len)<.0005){const same=constrainedWallMove(model,rid,wid,0,linked);return {...same,selectedWid:wid};}
  const fixed=hold==='start'?w.a:w.b,other=hold==='start'?w.b:w.a,len=Math.hypot(other[0]-fixed[0],other[1]-fixed[1]),unit=[(other[0]-fixed[0])/len,(other[1]-fixed[1])/len];
  const wanted=[round(fixed[0]+unit[0]*target),round(fixed[1]+unit[1]*target)],dx=wanted[0]-other[0],dy=wanted[1]-other[1];
  if(Array.isArray(r.points)&&typeof editPolygon==='function'){
   const i=r.points.findIndex(q=>near(q,other));if(i<0)return no('Polygon-Eckpunkt nicht eindeutig.');
   const points=r.points.map((q,j)=>j===i?wanted:[...q]),next=checkWallMove(model,editPolygon(model,rid,points));if(!next.ok)return next;
   const candidate=wallMovePreview(model,next),after=candidate.rooms.find(x=>x.id===rid),matched=geometry(after).walls.filter(a=>[a.a,a.b].some(p=>near(p,fixed))&&[a.a,a.b].some(p=>near(p,wanted))&&Math.abs(a.len-target)<.0011);
   return matched.length===1?{...next,selectedWid:matched[0].id}:no('Zielmaß würde die ausgewählte Wand auflösen. Anderen Endpunkt verwenden.');
  }
  // Each rectangle corner has a perpendicular neighboring wall; moving it adjusts the measured side
  // while the chosen endpoint stays in place. Reject ambiguous T-junctions and diagonal segments.
  const neighbors=ws.filter(a=>a.id!==wid&&[a.a,a.b].some(p=>near(p,other)));
  if(neighbors.length!==1)return no('Zielmaß nicht eindeutig: an diesem Endpunkt sind keine oder mehrere Anschlusswände vorhanden.');
  const n=neighbors[0],nh=Math.abs(n.a[1]-n.b[1])<.0005,nv=Math.abs(n.a[0]-n.b[0])<.0005,wh=Math.abs(w.a[1]-w.b[1])<.0005,wv=Math.abs(w.a[0]-w.b[0])<.0005;
  if(!(wh&&nv||wv&&nh))return no('Zielmaß benötigt momentan einen rechtwinkligen Anschluss. Eckpunkte der schrägen Wand direkt bearbeiten.');
  const next=constrainedWallMove(model,rid,n.id,nh?dy:dx,linked);if(!next.ok)return next;
  const candidate=wallMovePreview(model,next),after=candidate.rooms.find(x=>x.id===rid),matched=geometry(after).walls.filter(a=>[a.a,a.b].some(p=>near(p,fixed))&&[a.a,a.b].some(p=>near(p,wanted))&&Math.abs(a.len-target)<.0011);
  if(matched.length!==1)return no('Zielmaß würde die ausgewählte Wand auflösen oder weitere Maße verändern. Anderen Endpunkt verwenden.');
  return {...next,selectedWid:matched[0].id};
 }
 function adjacentDimensions(model,r,w){
 const connected=[{r,w},...wallContacts(model,r,w).filter(a=>Math.abs(a.lo-w.lo)<.001&&Math.abs(a.hi-w.hi)<.001).map(a=>({r:a.r,w:a.w})),...alignedWalls(model,r,w).map(a=>({r:a.r,w:a.w}))];
 const keys=new Set(connected.map(x=>x.r.id+'|'+x.w.id)),seenGeometry=new Set(),out=[];
 for(const a of connected)for(const b of geometry(a.r).walls){if(keys.has(a.r.id+'|'+b.id)||![a.w.a,a.w.b].some(p=>[b.a,b.b].some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.001)))continue;
 const key=[b.a.join(','),b.b.join(',')].sort().join('|');if(seenGeometry.has(key))continue;seenGeometry.add(key);out.push({r:a.r,w:b});}
 return out;
 }
 function dimensionsSVG(model,selection,options){const c=model.components.find(x=>x.id===selection.component),r=model.rooms.find(x=>x.id===(c?.room||selection.room)),w=r&&geometry(r).walls.find(a=>a.id===(c?.wall||selection.wall));if(!w||w.len<=0||options.secondary&&isSpecial(r))return '';const compact=isSpecial(r)&&!c;const inward=normal(w).map(x=>-x),horizontal=w.side==='n'||w.side==='s',point=(t,d)=>{const a=position(w,t);return [round(a[0]+inward[0]*d),round(a[1]+inward[1]*d)];};let body='';
 const line=(a,b,color='#205d73',width=.014,dash='')=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${width}" ${dash}/>`;
 const label=(t,d,text,color='#164a61')=>{const [x,y]=point(t,d);return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size=".115" font-weight="700" fill="${color}" stroke="#f4f9fa" stroke-width=".025" paint-order="stroke" ${horizontal?'':`transform="rotate(-90 ${x} ${y})"`}>${esc(text)}</text>`;};
 if(options.dimensions!==false){const d=compact?-.15:options.secondary?.22:.33,ends=c?[0,c.offset,c.offset+c.width,w.len]:[0,w.len];for(const z of ends){body+=line(point(z,compact?-.02:.03),point(z,d+(compact?-.10:.10)),'#528195',.01,'stroke-dasharray=".03 .02"');body+=line(point(z,d-.08),point(z,d+.08),'#205d73',.014);}
 const g=c&&componentGaps(w,c),segments=c?[[0,c.offset,g.start],[c.offset,c.offset+c.width,g.width],[c.offset+c.width,w.len,g.end]]:[[0,w.len,w.len]];segments.forEach(([a,b,value],i)=>{const col=value<0?'#ab2638':options.secondary?'#08705d':'#205d73';body+=line(point(a,d),point(b,d),col,.018);body+=label((a+b)/2,d+(compact?-.11:.14)+(Math.abs(b-a)<.35?i*.12:0),fmt(value,2)+' m'+((c?i===0?Object.hasOwn(c.distanceConstraints??{},'start'):i===1?Object.hasOwn(c.distanceConstraints??{},'width'):Object.hasOwn(c.distanceConstraints??{},'end'):Object.hasOwn(r.walls[w.id]?.constraints??{},'length'))?' 🔒':''),col);});}
 if(!c&&!compact&&!options.secondary&&options.dimensions!==false){const flucht=fluchtendeWandabschnitte(r,w.id);if(flucht.length>1){const von=flucht[0].lo-w.lo,bis=flucht.at(-1).hi-w.lo,abstand=.70;body+=line(point(von,.04),point(von,abstand+.08),'#08705d',.01,'stroke-dasharray=".03 .02"');body+=line(point(bis,.04),point(bis,abstand+.08),'#08705d',.01,'stroke-dasharray=".03 .02"');body+=line(point(von,abstand),point(bis,abstand),'#08705d',.018,'data-gesamtwandmass="true"');body+=label((von+bis)/2,abstand+.13,fmt(bis-von,2)+' m gesamt','#08705d');}}
 if(!c&&options.snap!==false&&options.guide?.startsWith('Wand ausgerichtet')&&(!options.guide.includes('Flucht mit')||wandFluchtBestaetigt(model,r.id,w.id,options.guideTarget))){const ref=model.rooms.find(x=>x.id===options.guideTarget?.room),a=ref&&geometry(ref).walls.find(x=>x.id===options.guideTarget.wall),lo=a&&Math.abs(a.f-w.f)<.001?Math.min(0,a.lo-w.lo):0,hi=a&&Math.abs(a.f-w.f)<.001?Math.max(w.len,a.hi-w.lo):w.len;body+=line(point(lo-.15,0),point(hi+.15,0),'#0c8b87',.035,'stroke-dasharray=".10 .04" data-wall-flucht="true"');body+=label(w.len/2,.67,options.guide,'#0c8b87');}
 if(c&&isOpening(c)){for(const z of wallJunctions(model,r,w))body+=line(point(z.lo,0),point(z.hi,0),'#bb5c24',.07,'stroke-linecap="butt" data-opening-junction="true"');}
 if(c&&options.snap!==false){const mid=w.len/2,center=c.offset+c.width/2,aligned=Math.abs(mid-center)<.002,guide=options.guide==='Fenstermitte'?center:mid,color=aligned||options.guide?'#0c8b87':'#718b98';body+=line(point(guide,.02),point(guide,.82),color,.021,'stroke-dasharray=".06 .04"');body+=label(guide,.91,options.guide||'Wandmitte',color);}
 if(!c&&!compact&&options.dimensions!==false&&!options.secondary)for(const a of adjacentDimensions(model,r,w).filter(eintrag=>eintrag.r.id!==r.id||!fluchtendeWandabschnitte(r,w.id).some(abschnitt=>abschnitt.id===eintrag.w.id)))body+=dimensionsSVG(model,{room:a.r.id,wall:a.w.id},{...options,secondary:true,guide:null,snap:false});
 return '<g pointer-events="none" data-dimension-overlay="true"'+(options.secondary?' data-adjacent-dimension="'+r.id+'/'+w.id+'"':'')+'>'+body+'</g>';}

 // A technical zone is a schematic opening/column, not another furnished
 // room. Paint the actual footprint above room wall bands; keep wall hit
 // targets and exact thermal dimensions separate from the symbol.
 function zonePlanSVG(model,r,g,T,selection,options){
 const type=zoneTypes[zoneKind(r)],active=selection.room===r.id,pattern='zone-hatch-'+zoneKind(r),title=r.name+' · '+fmt(g.area,2)+' m² · '+fmt(T)+' °C · '+zoneLabel(r),attr='data-room="'+r.id+'" data-zone-type="'+zoneKind(r)+'" class="room-floor"',fill='url(#'+pattern+')';
 let body='<g data-zone-symbol="'+zoneKind(r)+'" data-room="'+r.id+'"><title>'+esc(title)+'</title>';
 if(g.polygon)body+='<polygon points="'+pts(r.points)+'" fill="'+fill+'" '+attr+'/>';
 else for(const [x,y,w,h] of g.cells)body+='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" '+attr+'/>';
 const box=g.polygon?g.bbox:g.cells.reduce((a,b)=>b[2]*b[3]>a[2]*a[3]?b:a,[0,0,0,0]),center=g.polygon?g.anchor:[box[0]+box[2]/2,box[1]+box[3]/2],small=g.polygon?Math.min(g.bbox[2]-g.bbox[0],g.bbox[3]-g.bbox[1]):Math.min(box[2],box[3]);
 if(small>=.15){const font=Math.min(.21,small*.46),radius=font*.7;body+='<g pointer-events="none"><circle cx="'+center[0]+'" cy="'+center[1]+'" r="'+radius+'" fill="'+type.ink+'" stroke="#eef3f6" stroke-width=".012"/><text x="'+center[0]+'" y="'+center[1]+'" font-size="'+font+'" font-weight="700" fill="#ffffff" text-anchor="middle" dominant-baseline="central">'+type.symbol+'</text></g>';}
 for(const w of g.walls){const selected=active&&selection.wall===w.id,stroke=selected?'#13a7c7':active?'#128692':type.ink,hit=Math.min(.12,Math.max(.025,small*.2));body+='<line x1="'+w.a[0]+'" y1="'+w.a[1]+'" x2="'+w.b[0]+'" y2="'+w.b[1]+'" stroke="'+stroke+'" stroke-width="'+(selected?.035:.018)+'" data-room="'+r.id+'" data-wall="'+w.id+'"/><line x1="'+w.a[0]+'" y1="'+w.a[1]+'" x2="'+w.b[0]+'" y2="'+w.b[1]+'" stroke="transparent" stroke-width="'+hit+'" class="wall hit" data-room="'+r.id+'" data-wall="'+w.id+'"/>';}

 // Keep existing access doors and other allowed wall components editable.
 for(const c of model.components.filter(c=>c.room===r.id)){const w=g.walls.find(w=>w.id===c.wall);if(!w)continue;const a=position(w,c.offset),b=position(w,c.offset+c.width),selected=selection.component===c.id;body+='<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+(selected?'#ffffff':types[c.type].color)+'" stroke-width=".08" stroke-linecap="butt" data-room="'+r.id+'" data-comp="'+c.id+'" class="component"/>';}
 if(options.editable&&g.polygon&&active&&!selection.wall&&!selection.component)for(let k=0;k<r.points.length;k++){const p=r.points[k];body+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r=".075" fill="#fff" stroke="#0c8b87" stroke-width=".025" data-room="'+r.id+'" data-vertex="'+k+'" class="vertex"/>';}
 return body+'</g>';
 }

 // C23: heat-flow vectors are based exclusively on the already calculated
 // signed U*A*dT rows. They are schematic visual aids, not measured flux
 // vectors or CFD. Unknown or invalid rows never acquire invented arrows.
 function heatArrowCell(bounds,holes=[]){
  const [x0,z0,x1,z1]=bounds,inside=(x,z)=>holes.some(h=>x>h[0]&&x<h[2]&&z>h[1]&&z<h[3]);
  const xs=unique([x0,x1,...holes.flatMap(h=>[clamp(h[0],x0,x1),clamp(h[2],x0,x1)])]),zs=unique([z0,z1,...holes.flatMap(h=>[clamp(h[1],z0,z1),clamp(h[3],z0,z1)])]);
  let best=null,area=0;for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
   const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2,A=(xs[i+1]-xs[i])*(zs[j+1]-zs[j]);
   if(A>area&&!inside(x,z)){area=A;best=[x,z];}
  }return best;
 }
 function heatArrowSurfaceAnchor(r,g,d,kind){
  if(d.patch)return [g.bbox[0]+d.patch.x+d.patch.width/2,g.bbox[1]+d.patch.y+d.patch.height/2];
  const patches=(kind==='ceil'?r.ceilPatches:r.floorPatches)??[],holes=patches.map(p=>[g.bbox[0]+p.x,g.bbox[1]+p.y,g.bbox[0]+p.x+p.width,g.bbox[1]+p.y+p.height]);
  if(!g.polygon){let best=null,size=0;for(const [x,y,w,h] of g.cells){const p=heatArrowCell([x,y,x+w,y+h],holes);if(p&&w*h>size){const shifted=[p[0]+(kind==='ceil'?-1:1)*Math.min(.38,w*.18),p[1]];best=shifted[0]>x&&shifted[0]<x+w&&!holes.some(a=>shifted[0]>a[0]&&shifted[0]<a[2]&&shifted[1]>a[1]&&shifted[1]<a[3])?shifted:p;size=w*h;}}if(best)return best;}
  const polygons=faces(g),candidates=polygons.flatMap(face=>{const center=[face.reduce((v,p)=>v+p[0],0)/face.length,face.reduce((v,p)=>v+p[1],0)/face.length],v=face[kind==='ceil'?0:face.length-1];return [[(center[0]*.78+v[0]*.22),(center[1]*.78+v[1]*.22)],center,...face.map(p=>[(center[0]+p[0])/2,(center[1]+p[1])/2])];});
  return candidates.find(p=>!holes.some(h=>p[0]>h[0]&&p[0]<h[2]&&p[1]>h[1]&&p[1]<h[3]))??g.anchor??candidates[0]??null;
 }
 // A display-only estimate uses available live temperatures first; only missing
 // temperatures receive the corresponding reviewed design input. No live result
 // or room totals are mutated, and invalid geometry/U-values cannot be repaired here.
 function waermestromSchaetzungen(liveErgebnis,normErgebnis){
  const schaetzungen=new Map(),norm=new Map((normErgebnis?.rooms??[]).map(raum=>[raum.r.id,raum]));
  for(const raum of liveErgebnis?.rooms??[]){
   const soll=norm.get(raum.r.id);if(!raum.thermalReview?.released||!soll?.thermalReview?.released)continue;
   const details=new Map();for(const d of soll.details){const key=waermeDetailSchluessel(d);details.set(key,details.has(key)?null:d);}
   for(const d of raum.details){
    if(Number.isFinite(d.q)||!(Number.isFinite(d.u)&&d.u>0&&Number.isFinite(d.area)&&d.area>0)||!d.w&&!/^(ceil|floor)(?:$|-patch-)/.test(d.id))continue;
    const normdetail=details.get(waermeDetailSchluessel(d));if(!normdetail||!Number.isFinite(normdetail.q)||normdetail.u!==d.u||normdetail.area!==d.area)continue;
    const ersatzRaum=!Number.isFinite(raum.T),ersatzGegen=!Number.isFinite(d.ref);if(!ersatzRaum&&!ersatzGegen)continue;
    const T=ersatzRaum?soll.T:raum.T,ref=ersatzGegen?normdetail.ref:d.ref;if(!Number.isFinite(T)||!Number.isFinite(ref))continue;
    const q=d.area*d.u*(T-ref);if(Number.isFinite(q))schaetzungen.set(d,{q,T,ref,ersatzRaum,ersatzGegen});
   }
  }return schaetzungen;
 }
 function heatFlowArrows(model,result,selection={},options={},kontext=renderKontext(model)){
  const focus=options.focus,exterior=options.outside===true,visible=result.rooms.filter(({r})=>!focus?.room||r.id===focus.room||exterior&&!focus.wall),sichtbareRaeume=new Map(visible.map(a=>[a.r.id,a])),out=[],oeffnungsGrenzen=new Map();
  for(const {r,g,details} of visible){const kennungen=waermeDetailKennungen(details);for(const d of details){
   const schaetzung=options.waermestromSchaetzungen?.get(d),q=schaetzung?.q??d.q;
   // Zero heat transfer has no physical direction. Keep small genuine fluxes;
   // formatting may show decimals rather than making them look like zero.
   if(!Number.isFinite(q)||q===0||!(d.area>0))continue;
   const w=d.w,c=d.c,kind=w?(c?'opening':'wall'):d.id==='ceil'||d.id.startsWith('ceil-patch-')?'ceil':d.id==='floor'||d.id.startsWith('floor-patch-')?'floor':null;
   if(!kind||focus?.wall&&(!w||w.id!==focus.wall)||focus?.component&&c?.id!==focus.component)continue;
   const contact=d.section?.contact;
   // Shared surfaces appear on both room balances. Show ONE arrow from the
   // chosen viewpoint: selected room first, then heated side, then owner.
   if(contact&&sichtbareRaeume.has(contact.r.id)&&!focus?.wall){
    const peer=sichtbareRaeume.get(contact.r.id);const preferred=peer?.thermalReview&&!peer.thermalReview.released?r.id:selection.room===r.id?r.id:selection.room===contact.r.id?contact.r.id:isSpecial(r)&&!isSpecial(contact.r)?contact.r.id:!isSpecial(r)&&isSpecial(contact.r)?r.id:d.section.owner?r.id:contact.r.id;
    if(preferred!==r.id)continue;
   }
   let anchor,normal3,th=0;
   if(w){
    const sec=d.section??{lo:w.lo,hi:w.hi,z0:0,z1:r.h},limits=[sec.lo-w.lo,sec.z0,sec.hi-w.lo,sec.z1],schluessel=d.section??w;
    if(!oeffnungsGrenzen.has(schluessel))oeffnungsGrenzen.set(schluessel,d.section?sectionOpenings(model,r,w,sec,false,kontext).openings.map(o=>[o.lo-w.lo,o.z0,o.hi-w.lo,o.z1]):kontext.bauteile(r,w).filter(heatOpening).map(o=>[o.offset,o.sill,o.offset+o.width,o.sill+o.height]));
    const openings=oeffnungsGrenzen.get(schluessel);
    let at;
    if(c){
     const owner=c.room===r.id?r:contact?.r,source=owner&&kontext.geometrie(owner).walls.find(a=>a.id===c.wall);if(!source)continue;
     const x0=Math.max(limits[0],source.lo+c.offset-w.lo),x1=Math.min(limits[2],source.lo+c.offset+c.width-w.lo),z0=Math.max(limits[1],c.sill),z1=Math.min(limits[3],c.sill+c.height);
     if(x1<=x0||z1<=z0)continue;at=[(x0+x1)/2,(z0+z1)/2];
    }else{
     let bounds=limits,holes=openings.slice();if(d.patch){const p=d.patch;bounds=[Math.max(bounds[0],p.x),Math.max(bounds[1],p.y),Math.min(bounds[2],p.x+p.width),Math.min(bounds[3],p.y+p.height)];}
     else for(const p of r.walls[w.id]?.patches??[])holes.push([p.x,p.y,p.x+p.width,p.y+p.height]);
     if(bounds[2]<=bounds[0]||bounds[3]<=bounds[1])continue;
     at=heatArrowCell(bounds,holes);if(!at)continue;
    }
    const p=position(w,at[0]),n=normal(w);anchor=[...p,at[1]];normal3=[...n,0];th=contact?contact.gap:kontext.eigenschaften(r,w).thickness;
   }else{
    const p=heatArrowSurfaceAnchor(r,g,d,kind);if(!p)continue;anchor=[...p,kind==='ceil'?r.h:0];normal3=[0,0,kind==='ceil'?1:-1];
   }
   // The extension on either side reflects log-scaled magnitude. Thickness
   // is the modeled plan band (or actually connected wall gap); no thermal
   // simulation of the material's internal streamlines is implied.
   const magnitude=Math.abs(q),extent=clamp(.17+.075*Math.log10(1+magnitude),.17,.43),thickness=Number.isFinite(th)?Math.max(0,th):0;
   let from=anchor.map((v,i)=>v-normal3[i]*extent),to=anchor.map((v,i)=>v+normal3[i]*(thickness+extent));
   if(q<0)[from,to]=[to,from];
   const qLabel=(schaetzung?'~ ':'')+(q>0?'+':'\u2212')+(magnitude<.001?'<0,001':fmt(magnitude,magnitude<1?Math.min(3,Math.max(1,Math.ceil(-Math.log10(magnitude))+1)):0))+' W';
   out.push({room:r.id,wall:w?.id,component:c?.id,detail:kennungen.get(d),kind,q,qLabel,farbe:q>0?'#d87529':'#2583c4',...(schaetzung?{quelle:'norm-ersatz'}:{}),from,to,anchor,normal:normal3,name:d.name,roomName:r.name,width:clamp(.025+.009*Math.log10(1+magnitude),.025,.060)});
  }}return out;
 }
 function waermestromDetailText(ergebnis,raumId,detailId,quelle='Berechnetes Modell',schaetzungen=null){
  const raum=ergebnis?.rooms?.find(zeile=>zeile.r.id===raumId),kennungen=waermeDetailKennungen(raum?.details??[]),details=raum?.details?.filter(zeile=>kennungen.get(zeile)===detailId)??[];
  if(details.length!==1||!(details[0].area>0))return null;
  const original=details[0],schaetzung=schaetzungen?.get(original),detail=schaetzung?{...original,q:schaetzung.q,ref:schaetzung.ref}:original,T=schaetzung?.T??raum.T;if(!Number.isFinite(detail.q))return null;
  const wert=(zahl,stellen,einheit)=>Number.isFinite(zahl)?fmt(zahl,stellen)+' '+einheit:'Nicht verfügbar';
  return [raum.r.name+' · '+detail.name,(schaetzung?'Gelb ~: Norm-Ersatz für '+[...(schaetzung.ersatzRaum?['Raumtemperatur']:[]),...(schaetzung.ersatzGegen?['Gegentemperatur']:[])].join(' und ')+'; übrige verfügbare Live-Eingaben beibehalten':quelle)+' · keine gemessene Wärmeleistung',detail.q>0?'Wärmeverlust aus diesem Raum':detail.q<0?'Wärmezufluss in diesen Raum':'Kein Netto-Wärmestrom',
   'Wärmestrom: '+(schaetzung?'~ ':'')+(detail.q>0?'+':'')+wert(detail.q,Math.abs(detail.q)<1?3:1,'W'),
   'Wirksame Fläche: '+wert(detail.area,3,'m²'),'U-Wert: '+wert(detail.u,3,'W/(m²·K)'),'Raumtemperatur: '+wert(T,2,'°C'),'Gegentemperatur: '+wert(detail.ref,2,'°C'),
   'Temperaturdifferenz: '+wert(Number.isFinite(T)&&Number.isFinite(detail.ref)?T-detail.ref:null,2,'K'),'Q = U × A × (T Raum − T Gegen)','',''+(schaetzung?'Unveränderte Live-Bilanz (ohne Ersatzwert):\n':'')+waermebilanzText(raum)].join('\n');
 }
 // Shared native/dashboard closed and three angular interior versions. Identical
 // surfaces receive one mask rather than duplicate geometry; bit 8 marks exterior.
 function automatischeSchnittFlaechen(model,result,selection={},options={}){
  const varianten=new Map(),arrows=[],normen=new Map(),bauteile=new Map(),kontext=renderKontext(model);
  for(const r of model.rooms)for(const w of kontext.geometrie(r).walls)normen.set(r.id+'|'+w.id,normal(w));
  for(const c of model.components)bauteile.set(c.id,normen.get(c.room+'|'+c.wall));
  const attr=(s,key)=>String(s.attrs??'').match(new RegExp('(?:^|\\s)data-'+key+'="([^"]*)"'))?.[1];
  for(const [richtung,mask,aussen] of [[undefined,8,true],[-1,1,false],[0,2,false],[1,4,false]]){
   isoFlaechen(model,result,selection,{...options,cut:!aussen,outside:aussen,cutFacingOverride:richtung,onHeatArrow:a=>{if(mask===1)arrows.push(a);},onSurface:s=>{
    const attrs=String(s.attrs??'').replace(/\\sdata-cut-wall="[^"]*"/g,'');const key=JSON.stringify({...s,attrs}),bisher=varianten.get(key);if(bisher){bisher.mask|=mask;return;}
    const norm=bauteile.get(s.component??attr(s,'comp'))??normen.get((s.room??attr(s,'room'))+'|'+attr(s,'wall'));varianten.set(key,{s,norm,mask});
   }},kontext);
  }
  if(varianten.size>22000)return null;
  return {surfaces:[...varianten.values()].map(({s,norm,mask})=>mask===15?s:{...s,cutaway:[norm?.[0]??0,norm?.[1]??0,mask&7,mask&8?1:0]}),arrows};
 }
 function heatFlowOverlay(model,result,selection,options,project=null,kontext){
  if(options.arrows!==true)return '';
  const is3=!!project,scale=is3?90:1,items=heatFlowArrows(model,result,selection,options,kontext);if(options.onHeatArrow)for(const a of items)options.onHeatArrow(a);let svg='';
  const f=p=>project?project(p):[p[0],p[1],p[2]],attr=(a,p,q)=>'data-heat-arrow="'+a.kind+'" '+(a.quelle==='norm-ersatz'?'data-heat-source="norm-ersatz" ':'')+'data-heat-room="'+esc(a.room)+'" data-heat-detail="'+esc(a.detail)+'" data-heat-q="'+a.q+'" data-heat-from="'+a.from.map(x=>round(x,3)).join(',')+'" data-heat-to="'+a.to.map(x=>round(x,3)).join(',')+'" '+(a.wall?'data-heat-wall="'+esc(a.wall)+'" ':'')+(a.component?'data-heat-component="'+esc(a.component)+'" ':'')+'data-screen-from="'+p.slice(0,2).map(x=>round(x,3)).join(',')+'" data-screen-to="'+q.slice(0,2).map(x=>round(x,3)).join(',')+'"';
  for(const a of items){
   const p=f(a.from),q=f(a.to),x=q[0]-p[0],y=q[1]-p[1],len=Math.hypot(x,y),mid=[(p[0]+q[0])/2,(p[1]+q[1])/2],color=a.farbe,stroke=a.width*scale,halo='#fbfdfe',label=(a.kind==='ceil'?'Decke ':a.kind==='floor'?'Boden ':a.kind==='opening'?(is3?'':'Öffnung '):'')+a.qLabel;
   const title=a.roomName+' · '+a.name+' · '+a.qLabel+' ('+(a.quelle==='norm-ersatz'?'Norm-Ersatz für fehlende Temperatur, geschätzt':'berechnet/modelliert')+', keine Messung; '+(a.q>0?'Verlust aus diesem Raum':'Zufluss in diesen Raum')+')';
   svg+='<g '+attr(a,p,q)+(options.heatDetails?' role="button" tabindex="0" aria-label="'+esc(title)+'" style="cursor:pointer;pointer-events:painted"':'')+'><title>'+esc(title)+'</title>';
   let lx=mid[0],ly=mid[1];
   if(len<.07*scale){
    const radius=.07*scale,near=q[2]>p[2];svg+='<circle cx="'+lx+'" cy="'+ly+'" r="'+radius+'" fill="'+halo+'" stroke="'+color+'" stroke-width="'+(.014*scale)+'"/>';
    if(near)svg+='<circle cx="'+lx+'" cy="'+ly+'" r="'+(.026*scale)+'" fill="'+color+'"/>';
    else for(const sign of [-1,1])svg+='<line x1="'+(lx-radius*.47)+'" y1="'+(ly-radius*.47*sign)+'" x2="'+(lx+radius*.47)+'" y2="'+(ly+radius*.47*sign)+'" stroke="'+color+'" stroke-width="'+(.016*scale)+'"/>';
    ly-=radius+.08*scale;
   }else{
    const ux=x/len,uy=y/len,h=Math.min(len*.43,.13*scale),b=[q[0]-ux*h,q[1]-uy*h],head=[q.slice(0,2),[b[0]+uy*h*.50,b[1]-ux*h*.50],[b[0]-uy*h*.50,b[1]+ux*h*.50]];
    svg+='<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+halo+'" stroke-width="'+(stroke+.025*scale)+'" stroke-linecap="round"/><line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+color+'" stroke-width="'+stroke+'" stroke-linecap="round"/><polygon points="'+pts(head)+'" fill="'+color+'" stroke="'+halo+'" stroke-width="'+(.010*scale)+'"/>';
    if(options.heatDetails)svg+='<line x1="'+p[0]+'" y1="'+p[1]+'" x2="'+q[0]+'" y2="'+q[1]+'" stroke="transparent" stroke-width="'+Math.max(stroke,.16*scale)+'" style="pointer-events:stroke"/>';
    const side=uy>0?-1:1;lx+=uy*.12*scale*side;ly-=ux*.12*scale*side;
   }
   if(a.quelle==='norm-ersatz')svg+='<circle data-heat-estimate-marker="true" cx="'+p[0]+'" cy="'+p[1]+'" r="'+(.038*scale)+'" fill="#f1bb3f" stroke="'+halo+'" stroke-width="'+(.009*scale)+'"/>';
   svg+='<text x="'+lx+'" y="'+(ly+.025*scale)+'" font-size="'+(.105*scale)+'" text-anchor="middle" font-weight="700" fill="#284654" paint-order="stroke" stroke="'+halo+'" stroke-width="'+(.035*scale)+'">'+esc(label)+'</text></g>';
  }
  return '<g pointer-events="none" data-heat-streams="modeled" aria-label="Berechnete Wärmeströme; orange Verlust, blau Zufluss; Punkt zum Blick, Kreuz vom Blick weg.">'+svg+'</g>';
 }
 // D26: bounded raster underlay; no source filename, paths or vector payload.
 const UNDERLAY_MAX=250000,UNDERLAY_SIDE=2200;
 function jpegDimensions(data){
  if(typeof data!=='string'||data.length>UNDERLAY_MAX||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data))return null;
  const chars=data.slice(23),alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';if(chars.length%4)return null;
  const bytes=new Uint8Array(chars.length*3/4);let n=0;
  for(let i=0;i<chars.length;i+=4){const a=alphabet.indexOf(chars[i]),b=alphabet.indexOf(chars[i+1]),c=alphabet.indexOf(chars[i+2]),d=alphabet.indexOf(chars[i+3]);if(a<0||b<0||c<0&&chars[i+2]!=='='||d<0&&chars[i+3]!=='='||c<0&&d>=0)return null;bytes[n++]=(a<<2)|(b>>4);if(c>=0)bytes[n++]=(b<<4)|(c>>2);if(d>=0)bytes[n++]=(c<<6)|d;}
  if(n<8||bytes[0]!==255||bytes[1]!==216||bytes[n-2]!==255||bytes[n-1]!==217)return null;
  for(let i=2;i<n-4;){if(bytes[i++]!==255)return null;while(bytes[i]===255)i++;const m=bytes[i++];if(m===217||m===218)return null;if(m===1||m>=208&&m<=215)continue;const size=bytes[i]*256+bytes[i+1];if(size<2||i+size>n)return null;if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(m)){if(size<8)return null;return {height:bytes[i+3]*256+bytes[i+4],width:bytes[i+5]*256+bytes[i+6]};}i+=size;}
  return null;
 }
 function underlayWorld(u,p){const a=u.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),[x,y]=p.map(v=>v*u.metersPerPixel);return [u.x+x*c-y*s,u.y+x*s+y*c];}
 function underlayPixel(u,p){const a=u.rotation*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=p[0]-u.x,y=p[1]-u.y;return [(x*c+y*s)/u.metersPerPixel,(-x*s+y*c)/u.metersPerPixel];}
 function underlayBounds(u){const p=[[0,0],[u.pixelWidth,0],[u.pixelWidth,u.pixelHeight],[0,u.pixelHeight]].map(p=>underlayWorld(u,p));return [Math.min(...p.map(a=>a[0])),Math.min(...p.map(a=>a[1])),Math.max(...p.map(a=>a[0])),Math.max(...p.map(a=>a[1]))];}
 function validateUnderlay(u){
  const n=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi,dim=u&&jpegDimensions(u.data);
  if(!u||!dim||!Number.isInteger(u.pixelWidth)||!Number.isInteger(u.pixelHeight)||dim.width!==u.pixelWidth||dim.height!==u.pixelHeight||!n(u.pixelWidth,1,UNDERLAY_SIDE)||!n(u.pixelHeight,1,UNDERLAY_SIDE)||u.pixelWidth*u.pixelHeight>4000000||!n(u.x,-1000,1000)||!n(u.y,-1000,1000)||!n(u.metersPerPixel,.00001,1)||Math.max(u.pixelWidth,u.pixelHeight)*u.metersPerPixel>300||!n(u.rotation,-180,180)||!n(u.opacity,.05,1)||typeof u.visible!=='boolean'||typeof u.calibrated!=='boolean')throw Error('Ungültige, zu große oder nicht unterstützte Grundrissvorlage.');
  if(u.calibration!==undefined){const c=u.calibration,valid=p=>Array.isArray(p)&&p.length===2&&n(p[0],0,u.pixelWidth)&&n(p[1],0,u.pixelHeight);if(!u.calibrated||!c||!valid(c.p1)||!valid(c.p2)||!n(c.distance,.01,200)||Math.abs(Math.hypot(c.p2[0]-c.p1[0],c.p2[1]-c.p1[1])*u.metersPerPixel-c.distance)>.00001)throw Error('Ungültige Kalibrierung der Grundrissvorlage.');}
  return true;
 }
 function calibrateUnderlay(u,p1,p2,distance,align='keep'){
  validateUnderlay(u);const valid=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=0&&p[0]<=u.pixelWidth&&p[1]>=0&&p[1]<=u.pixelHeight;
  if(!valid(p1)||!valid(p2)||!Number.isFinite(distance)||distance<.01||distance>200||!['keep','horizontal','vertical'].includes(align))throw Error('Zwei gültige Bildpunkte und die lichte Referenzlänge eingeben.');
  const dx=p2[0]-p1[0],dy=p2[1]-p1[1],pixels=Math.hypot(dx,dy);if(pixels<2)throw Error('Kalibrierpunkte liegen zu nahe beieinander.');
  const anchor=underlayWorld(u,p1),rotation=align==='keep'?u.rotation:(((align==='vertical'?90:0)-Math.atan2(dy,dx)*180/Math.PI+540)%360)-180;
  const next={...u,metersPerPixel:distance/pixels,rotation,x:0,y:0,calibrated:true,calibration:{p1:[...p1],p2:[...p2],distance}},rel=underlayWorld(next,p1);next.x=anchor[0]-rel[0];next.y=anchor[1]-rel[1];validateUnderlay(next);Object.assign(u,next);return u;
 }
 function underlaySVG(u,points=[]){
  if(!u?.visible)return '';validateUnderlay(u);const w=u.pixelWidth*u.metersPerPixel,h=u.pixelHeight*u.metersPerPixel;
  let html='<image href="'+u.data+'" x="0" y="0" width="'+w+'" height="'+h+'" opacity="'+u.opacity+'" transform="translate('+u.x+' '+u.y+') rotate('+u.rotation+')" preserveAspectRatio="none" pointer-events="none" data-underlay="true"/>';
  if(points.length){const p=points.map(a=>underlayWorld(u,a));if(p.length>1)html+='<line x1="'+p[0][0]+'" y1="'+p[0][1]+'" x2="'+p[1][0]+'" y2="'+p[1][1]+'" stroke="#b8427b" stroke-width=".025" stroke-dasharray=".1 .04" pointer-events="none"/>';for(const [i,a] of p.entries())html+='<g pointer-events="none" data-underlay-point="'+(i+1)+'"><circle cx="'+a[0]+'" cy="'+a[1]+'" r=".08" fill="#fff" stroke="#b8427b" stroke-width=".025"/><text x="'+a[0]+'" y="'+(a[1]-.12)+'" font-size=".15" text-anchor="middle" fill="#942b60">'+(i+1)+'</text></g>';}
  return html;
 }
 function windowPlanBars(c,w,a,b){if(!c.windowWings||c.windowWings.length<2)return '';const panes=windowVisualPanes(c);if(!panes||panes.length<2)return '';const sorted=panes.slice().sort((a,b)=>a.left-b.left),t=tangent(w),n=normal(w),reverse=cross(t,n)>0;return sorted.slice(1).map((p,i)=>{const prev=sorted[i],gap=p.left-prev.left-prev.width;if(gap<.001)return '';const x=prev.left+prev.width+gap/2,pt=a.map((v,j)=>v+t[j]*(reverse?c.width-x:x));const p1=pt.map((v,j)=>v+n[j]*.07),p2=pt.map((v,j)=>v-n[j]*.07);return '<line x1="'+p1[0]+'" y1="'+p1[1]+'" x2="'+p2[0]+'" y2="'+p2[1]+'" stroke="#344e65" stroke-width=".02" pointer-events="none" data-window-divider="true"/>';}).join('');}
 function planSVG(model,result,selection={},options={}){const kontext=renderKontext(model),bb=modelBounds(model,kontext),image=model.underlay?.visible&&options.underlay!==false?model.underlay:null,ib=image?underlayBounds(image):null,bounds=ib?[Math.min(bb[0],ib[0]),Math.min(bb[1],ib[1]),Math.max(bb[2],ib[2]),Math.max(bb[3],ib[3])]:bb,vb=[bounds[0]-.2,bounds[1]-.2,bounds[2]-bounds[0]+.4,bounds[3]-bounds[1]+.4],show=options.heat!==false;let body=image?underlaySVG(image):'';let heizkoerperEbene='';const auswahl=model.components.find(a=>a.id===selection.component),auswahlgruppe=new Set(auswahl&&(auswahl.groupId||options.snap!==false)?openingGroup(model,auswahl).map(x=>x.id):[]);
 for(const flaeche of model.outdoorAreas??[]){
   const geo=geometry({points:flaeche.points}),anker=roomLabelAnchor({points:flaeche.points},geo),ausgewaehlt=selection.outdoor===flaeche.id;
   body+='<polygon data-outdoor="'+flaeche.id+'" points="'+pts(flaeche.points)+'" fill="'+aussenbereichFarben[flaeche.type]+'" fill-opacity=".72" stroke="'+(ausgewaehlt?'#13a7c7':'#4b6471')+'" stroke-width="'+(ausgewaehlt?'.06':'.025')+'"><title>'+esc(flaeche.name)+' · '+fmt(geo.area,2)+' m² außerhalb der Heizfläche</title></polygon>';
   if(anker)body+='<text x="'+anker[0]+'" y="'+anker[1]+'" text-anchor="middle" font-size=".15" fill="#213b48" pointer-events="none">'+esc(flaeche.name)+'</text>';
 }
 // All room fills first so a later room cannot obscure the shared wall.
 for(const [i,{r,g}] of result.rooms.entries()){if(isSpecial(r))continue;if(g.polygon)body+='<polygon points="'+pts(r.points)+'" fill="'+(zoneTypes[zoneKind(r)]?.color??colors[i%colors.length])+'" fill-opacity="'+(image?.visible?'.25':'.9')+'" data-room="'+r.id+'" data-zone-type="'+zoneKind(r)+'" class="room-floor"/>';for(const [x,y,w,h] of g.cells)body+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${zoneTypes[zoneKind(r)]?.color??colors[i%colors.length]}" fill-opacity="${image?.visible?'.25':'.9'}" data-room="${r.id}" data-zone-type="${zoneKind(r)}" class="room-floor"/>`;}
 for(const {r,g} of result.rooms){if(isSpecial(r))continue;for(const [key,stroke] of [['floorPatches','#178d57'],['ceilPatches','#9138a7']])for(const p of r[key]??[]){if(!p||!Number.isFinite(p.x))continue;body+='<rect data-thermal-patch="'+key+'" x="'+(g.bbox[0]+p.x)+'" y="'+(g.bbox[1]+p.y)+'" width="'+p.width+'" height="'+p.height+'" fill="'+stroke+'" fill-opacity=".08" stroke="'+stroke+'" stroke-width=".025" stroke-dasharray="'+(key==='ceilPatches'?'.12 .04':'.04 .025')+'" pointer-events="none"><title>'+esc((key==='floorPatches'?'Boden':'Decke')+' · '+p.name+' · '+fmt(p.width*p.height,2)+' m² · U '+fmt(p.u,3))+'</title></rect>';}}
 if(options.grid>=.01){const step=options.grid*Math.max(1,Math.ceil(.15/options.grid));body+=`<defs><pattern id="plan-grid" width="${step}" height="${step}" patternUnits="userSpaceOnUse"><path d="M ${step} 0 L 0 0 0 ${step}" fill="none" stroke="#54798a" stroke-opacity=".22" stroke-width=".006"/></pattern></defs><rect x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" fill="url(#plan-grid)" pointer-events="none"/>`;}
 const line=(a,b,stroke,w,extra='')=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
 for(let i=0;i<result.rooms.length;i++){let {r,g,T,load,details}=result.rooms[i];if(isSpecial(r))continue;
 for(const w of g.walls){const ds=details.filter(a=>a.w?.id===w.id&&!a.c),q=ds.every(d=>Number.isFinite(d.q))?ds.reduce((sum,d)=>sum+d.q,0):null,selected=selection.room===r.id&&selection.wall===w.id;
 for(const s of kontext.abschnitte(r,w).filter(s=>s.z0===0)){
 const linked=s.contact,otherSelected=linked&&selection.room===linked.r.id&&selection.wall===linked.w.id;if(linked&&!isSpecial(linked.r)&&(otherSelected||(!selected&&!s.owner)))continue;
 const a=position(w,s.lo-w.lo),b=position(w,s.hi-w.lo),stroke=selected||otherSelected?'#13a7c7':linked?'#168d83':show?colorByQ(q):'#324b5b',attr=`data-room="${r.id}" data-wall="${w.id}" class="wall" ${linked?'data-shared-wall="true"':''}`;
 const band=wallBand(model,r,w,s,kontext);body+='<polygon points="'+pts(band)+'" fill="'+stroke+'" fill-opacity=".62" stroke="'+stroke+'" stroke-width=".01" '+attr+'/>';body+=line(a,b,stroke,selected||otherSelected?.045:.025,attr.replace('data-shared-wall="true"',''));body+=line(a,b,'transparent',.22,`data-room="${r.id}" data-wall="${w.id}" class="wall hit"`);
 }for(const p of r.walls[w.id]?.patches??[]){const a=position(w,p.x),b=position(w,p.x+p.width),n=normal(w);body+=line(a.map((x,i)=>x-n[i]*.09),b.map((x,i)=>x-n[i]*.09),'#178d57',.06,'data-thermal-patch="wall" pointer-events="none" stroke-dasharray=".1 .03"');}const waermeText=show&&options.labels!==false&&selection.room===r.id&&(w.len>.8||details.some(d=>d.w?.id===w.id&&d.c&&d.area>1e-8))?wandWaermestromBeschriftung(details,w):'';if(waermeText){let m=position(w,w.len/2),n=normal(w);body+=`<text data-thermal-wall-label="${esc(w.id)}" x="${m[0]+n[0]*.2}" y="${m[1]+n[1]*.2+.035}" text-anchor="middle" font-size=".12" font-weight="bold" fill="#284654" paint-order="stroke" stroke="#d9e7ea" stroke-width=".025" pointer-events="none">${esc(waermeText)}</text>`;}}
 for(const c of kontext.bauteile(r)){let w=g.walls.find(x=>x.id===c.wall);if(!w)continue;let a=position(w,c.offset),b=position(w,c.offset+c.width),sel=selection.component===c.id||auswahlgruppe.has(c.id),shift=c.type==='shutter'?(c.shutterVariant==='vorbau'?-kontext.eigenschaften(r,w).thickness-shutterVisualDepth(c)/2:c.shutterVariant==='sturz'?-kontext.eigenschaften(r,w).thickness/2:c.shutterVariant==='aufsatz'?shutterVisualDepth(c)/2:.14):c.type==='radiator'?radiatorFootprint(c).center:0,depth=c.type==='door'&&c.doorMount?doorMountInfo(model,r,w,c,kontext).plane:-shift,dx=normal(w)[0]*depth,dy=normal(w)[1]*depth;a=[a[0]+dx,a[1]+dy];b=[b[0]+dx,b[1]+dy];const st=componentLiveState(c,options);if(st&&!hasPaneLeaves(c)||visualVent(c)){body+=planLiveComponent(c,w,a,b,st,options,sel);body+=windowPlanBars(c,w,a,b);continue;}if(c.type==='door'&&options.editable){const [pa,pb]=leafPose(c,w,a,b,true);body+=line(pa,pb,'#334d63',.027,'data-door-construction="true" pointer-events="none" stroke-dasharray=".06 .025"');}if(c.type==='radiator'){
 const breite=radiatorFootprint(c).depth,richtung=tangent(w),rand=.018,start=a.map((wert,index)=>wert-richtung[index]*rand/2),ende=b.map((wert,index)=>wert+richtung[index]*rand/2),attribute=`data-comp="${esc(c.id)}" data-room="${esc(r.id)}" stroke-linecap="butt" class="component" data-radiator-plan="true"`;
 heizkoerperEbene+=line(start,ende,sel?'#075f94':'#263d4d',breite+rand,'data-radiator-outline="true" pointer-events="none" stroke-linecap="butt"');
 heizkoerperEbene+=line(a,b,sel?'#d9f3ff':c.confirmed?'#fffdfa':'#ffe2a8',breite,attribute);
 if(!c.confirmed)heizkoerperEbene+=line(a,b,'#79521d',Math.min(.018,breite*.2),'data-radiator-unconfirmed="true" pointer-events="none" stroke-dasharray=".075 .035" stroke-linecap="butt"');
 }else body+=line(a,b,sel?'#ffffff':types[c.type].color,c.type==='shutter'?.1:.14,`data-comp="${c.id}" data-room="${r.id}" stroke-linecap="butt" class="component" ${c.shutterVariant?'data-shutter-variant="'+c.shutterVariant+'"':''} ${c.confirmed?'':'stroke-dasharray=".12 .025"'}`);body+=windowPlanBars(c,w,a,b);
 if(c.type==='radiator'&&options.editable&&(selection.component===c.id||c.thermostatMount)){const t=thermostatGeometry(c,w),a=t.base,b=t.tip,attrs='data-comp="'+esc(c.id)+'" data-room="'+esc(c.room)+'" data-part="thermostat" data-thermostat-plan="true" data-thermostat-axis="'+(c.thermostatMount?.axis??'vertical')+'" data-thermostat-level="'+(c.thermostatMount?.level??'top')+'"';if(Math.hypot(a[0]-b[0],a[1]-b[1])>.001){heizkoerperEbene+=line(a,b,'#314552',t.radius*2.15,attrs+' stroke-linecap="round"');heizkoerperEbene+=line(a,b,'#dcebf0',t.radius*1.65,attrs+' stroke-linecap="round"');}else heizkoerperEbene+='<circle cx="'+a[0]+'" cy="'+a[1]+'" r="'+t.radius+'" fill="#dcebf0" stroke="#314552" stroke-width=".01" '+attrs+'/>';}
 if(options.live!=null&&hasPaneLeaves(c)){const t=tangent(w),n=normal(w),reverse=cross(t,n)>0,point=x=>a.map((v,i)=>v+t[i]*(reverse?c.width-x:x));for(const p of c.panes.filter(p=>p.leaf)){const state=sichtbarerFluegelzustand(c,p,options),meldung=fluegelMeldungsart(state),pose=paneLeafPose(p,{point,normal:n,z0:c.sill},state),[u,v]=p.leaf.operation==='tilt'?pose.points.slice(2,4):pose.points.slice(0,2);body+=line(u,v,meldung==='warning'?'#ffd16a':state.alert?'#ff5368':'#36778e',.08,'data-comp="'+esc(c.id)+'" data-room="'+esc(c.room)+'" data-facade-leaf="'+esc(p.leaf.id)+'" data-leaf-status="'+state.status+'"'+(meldung?' data-device-alert="'+meldung+'"':'')+' stroke-linecap="butt"');}}
 }
 const heizlabel=heizlastLabel(r.id,load,options),beschriftung=roomLabelLayout(r,g,[[r.name,.17],[fmt(g.area,2)+" m2 "+fmt(T)+" C",.14],[isSpecial(r)?zoneLabel(r):heizlabel.text,.15]]);let [x,y]=beschriftung.mitte,w=0,h=0;if(options.editable&&g.polygon&&selection.room===r.id&&!selection.wall&&!selection.component)for(let k=0;k<r.points.length;k++){const p=r.points[k];body+='<circle cx="'+p[0]+'" cy="'+p[1]+'" r=".075" fill="#fff" stroke="#0c8b87" stroke-width=".025" data-room="'+r.id+'" data-vertex="'+k+'" class="vertex"/>'; }body+=`<g data-room-label="${esc(r.id)}" pointer-events="none" text-anchor="middle" fill="#123342" paint-order="stroke" stroke="#edf8fa" stroke-width=".012" stroke-linejoin="round"${beschriftung.skalierung<.999||beschriftung.drehung?' transform="translate('+x+' '+y+') rotate('+beschriftung.drehung+') scale('+Math.max(.05,beschriftung.skalierung)+') translate('+-x+' '+-y+')"':''}><text x="${x+w/2}" y="${y+h/2-.16}" font-size=".17" font-weight="700">${esc(r.name)}</text><text x="${x+w/2}" y="${y+h/2+.10}" font-size=".14">${fmt(g.area,2)} m² · ${fmt(T)} °C</text><text x="${x+w/2}" y="${y+h/2+.33}" font-size=".15" font-weight="700"${heizlabel.attrs}${heizlabel.ersatz?' fill="#9a5a00"':''}>${isSpecial(r)?esc(zoneLabel(r)):esc(heizlabel.text)}${heizlabel.title}</text></g>`;
 }const zones=result.rooms.filter(x=>isSpecial(x.r));if(zones.length){body+='<defs>'+['shaft','chimney'].map(k=>'<pattern id="zone-hatch-'+k+'" width=".10" height=".10" patternUnits="userSpaceOnUse"><rect width=".10" height=".10" fill="'+zoneTypes[k].color+'"/><path d="M -.025 .025 L .025 -.025 M 0 .10 L .10 0 M .075 .125 L .125 .075" stroke="'+zoneTypes[k].ink+'" stroke-opacity=".28" stroke-width=".012"/></pattern>').join('')+'</defs>';for(const {r,g,T} of zones)body+=zonePlanSVG(model,r,g,T,selection,options);}body+=heizkoerperEbene;body+=dimensionsSVG(model,selection,options);if(options.snap!==false&&Array.isArray(options.vertexGuide)&&options.vertexGuide.length===2){const [a,b]=options.vertexGuide;body+=line(a,b,'#0c8b87',.035,'stroke-dasharray=".10 .04" data-angle-snap="true" pointer-events="none"');}if(options.snap!==false&&options.roomGuideTargets?.length){const rr=model.rooms.find(r=>r.id===selection.room);if(rr)for(const t of options.roomGuideTargets){const w=geometry(rr).walls.find(w=>w.id===t.from),other=model.rooms.find(r=>r.id===t.room),a=other&&geometry(other).walls.find(w=>w.id===t.wall);if(!w||!a)continue;const horizontal=w.side==='n'||w.side==='s';if(t.physical){const c=wallContacts(model,rr,w).find(q=>q.r.id===t.room&&q.w.id===t.wall&&Math.abs(q.gap-t.gap)<=.005&&!q.thicknessConflict);if(!c)continue;const mid=(w.f+a.f)/2;body+=line(horizontal?[c.lo,mid]:[mid,c.lo],horizontal?[c.hi,mid]:[mid,c.hi],'#0c8b87',.035,'stroke-dasharray=".10 .04" data-room-contact="true" pointer-events="none"');continue;}if(Math.abs(w.f-a.f)>.001)continue;const lo=Math.min(w.lo,a.lo)-.15,hi=Math.max(w.hi,a.hi)+.15;body+=line(horizontal?[lo,w.f]:[w.f,lo],horizontal?[hi,w.f]:[w.f,hi],'#0c8b87',.035,'stroke-dasharray=".10 .04" data-room-flucht="true" pointer-events="none"');}}if(image&&options.underlayPoints?.length)body+=underlaySVG(image,options.underlayPoints).replace(/^<image[^>]+\/>/,'');return {viewBox:vb.join(' '),body:body+heatFlowOverlay(model,result,selection,options,null,kontext)};}
 // Room cameras are restricted to the upper hemisphere. Orthographic elevation
// and direct object views use their own smaller, but never negative, pitch.
function isoPitch(value=.63){return clamp(Number.isFinite(value)?value:.63,0,Math.PI/2);}
function roomPitch(value=.63){return clamp(isoPitch(value),.01,Math.PI/2);}
// Common orthographic projection with camera depth. Preserve the exact sign and
// arithmetic used by SVG faces and heat-flow point/cross symbols.
function isoProjektorAusGrenzen(bb,yaw,pitch){
 pitch=isoPitch(pitch);const cx=(bb[0]+bb[2])/2,cy=(bb[1]+bb[3])/2,ca=Math.cos(yaw),sa=Math.sin(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
 return ([x,y,z])=>{x-=cx;y-=cy;const xx=x*ca-y*sa,yy=x*sa+y*ca;return [xx*90,(yy*sp-z*cp)*90,yy*cp+z*sp];};
}
function isoProjektor(model,yaw,pitch,kontext=null){return isoProjektorAusGrenzen(modelBounds(model,kontext),yaw,pitch);}
// Caller owns this projection for one immutable drawing pass, not as a
// model cache. The same bounds also define the sky radius and centre.
function isoPunktProjektor(grenzen,yaw,pitch){const projektion=isoProjektorAusGrenzen(grenzen,yaw,pitch);return punkt=>projektion(punkt).slice(0,2);}
function projectIso(model,yaw,pitch,point){return isoProjektor(model,yaw,pitch)(point).slice(0,2);}
function isoWaermepfeileSVG(model,result,selection={},options={}){
 if(options.arrows!==true)return '';
 return heatFlowOverlay(model,result,selection,options,isoProjektor(model,options.yaw??-.65,options.pitch));
}
// Intersection of a convex projected face with a half-plane. Depth is affine in
// screen coordinates for planar polygons; this is not average-depth sorting.
function clipIso(poly,signed){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],fa=signed(a),fb=signed(b),ina=fa>=-1e-8,inb=fb>=-1e-8;if(ina)out.push(a);if(ina!==inb){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;}
function depthIso(pp){const a=pp[0];for(let i=1;i<pp.length-1;i++){const b=pp[i],c=pp[i+1],dx=b[0]-a[0],dy=b[1]-a[1],ex=c[0]-a[0],ey=c[1]-a[1],det=dx*ey-dy*ex;if(Math.abs(det)>1e-7){const u=((b[2]-a[2])*ey-(c[2]-a[2])*dy)/det,v=(dx*(c[2]-a[2])-ex*(b[2]-a[2]))/det;return p=>a[2]+u*(p[0]-a[0])+v*(p[1]-a[1]);}}return null;}
function occlusionIso(radiator,wall){const rd=depthIso(radiator),wd=depthIso(wall);if(!rd||!wd)return [];let poly=radiator.map(p=>p.slice(0,2));const sign=Math.sign(wall.reduce((area,p,i)=>area+p[0]*wall[(i+1)%wall.length][1]-p[1]*wall[(i+1)%wall.length][0],0));if(!sign)return [];for(let i=0;i<wall.length&&poly.length;i++){const a=wall[i],b=wall[(i+1)%wall.length];poly=clipIso(poly,p=>sign*((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0])));}return poly.length>2?clipIso(poly,p=>wd(p)-rd(p)-1e-6):[];}
let isoRenderSerial=0;
 function isoMotionHTML(motion,project,options){
  let content=motion.label?'<title>'+esc(motion.label)+'</title>':'';
  if(motion.frames?.length&&!options.reducedMotion){const values=motion.frames.map(frame=>pts(frame.map(project).map(q=>q.slice(0,2)))).join(';');content+='<animate attributeName="points" values="'+values+'" dur="'+(motion.loop?'1.8s':'.35s')+'" '+(motion.loop?'repeatCount="indefinite"':'fill="freeze"')+'/>';}
  if(motion.pulse&&!options.reducedMotion)content+='<animate attributeName="fill-opacity" values=".45;1;.45" dur=".8s" repeatCount="indefinite"/>';return content;
 }
/** Automatischer Innen-/Außenwechsel nach sichtbarer Größe, ohne Kamerabewegung.
 * Der feste Desktop-Übergang bleibt erhalten. In kompakten Zeichenflächen
 * soll ein Meter Fassadenbreite mindestens etwa 26–44 CSS-Pixel einnehmen,
 * bevor der Schnitt beginnt bzw. vollständig sichtbar ist. Die Zoomgrenze
 * bleibt erreichbar, auch wenn ein sehr großes Modell weniger Platz bietet.
 * SVG-Projektion: 90 Einheiten je Meter (isoProjektor); WebGL: Pixel/Meter.
 */
function automatischerSchnittAnteil({zoom,breitePx,hoehePx,fitPixelProMeter,svgBox,modus='auto',fokus=false,bewegungReduziert=false,vorher=0,maxZoom=8}={}){
 if(modus==='innen')return 1;if(modus==='aussen')return 0;if(fokus)return 1;
 let beginn=1.10,ende=1.95;
 if((breitePx<900||hoehePx<400)&&breitePx>0&&hoehePx>0){
  const massstab=Array.isArray(svgBox)&&svgBox[2]>0&&svgBox[3]>0?90*Math.min(breitePx/svgBox[2],hoehePx/svgBox[3]):fitPixelProMeter;
  if(Number.isFinite(massstab)&&massstab>0){ende=Math.min(maxZoom,Math.max(ende,44/massstab));beginn=Math.min(ende-.85,Math.max(beginn,26/massstab));}
 }
 const q=clamp((zoom-beginn)/(ende-beginn),0,1);
 // Hysterese bei diskreter, bewegungsreduzierter Ansicht; kontinuierliche
 // Übergänge sind in beiden Zoomrichtungen bereits stetig und reversibel.
 if(bewegungReduziert){const schwelle=.45/.85;return q>=(vorher>=.5?schwelle-.035:schwelle+.035)?1:0;}
 return q*q*(3-2*q);
}
/** Winkelunabhängiger SVG-Einpassmaßstab um den räumlichen Mittelpunkt. Modellkoordinaten in Metern, Projektion in SVG-Einheiten. */
function ansichtOrbitBox(model,yaw,pitch,zusaetzlichePunkte=[]){
 const grenzen=modelBounds(model),hoehe=Math.max(0,...model.rooms.map(raum=>Number.isFinite(raum.h)?raum.h:0));
 const punkte=[[grenzen[0],grenzen[1],0],[grenzen[2],grenzen[3],hoehe],...zusaetzlichePunkte.filter(p=>Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(Number.isFinite))];
 const minimum=[0,1,2].map(achse=>Math.min(...punkte.map(p=>p[achse]))),maximum=[0,1,2].map(achse=>Math.max(...punkte.map(p=>p[achse])));
 const mitte=minimum.map((wert,achse)=>(wert+maximum[achse])/2),diagonale=Math.hypot(...maximum.map((wert,achse)=>wert-minimum[achse])),spanne=Math.max(100,90*diagonale+120);
 const [x,y]=projectIso(model,yaw,pitch,mitte);return [x-spanne/2,y-spanne/2,spanne,spanne];
}
// World-space surfaces and heat-flow callbacks for WebGL. SVG projection and occlusion
// are deliberately skipped; the GPU performs its own depth testing.
function renderKontext(model){
 return berechnungsKontext(model);
}
// The optional context is owned by a single, synchronous render pass over an
// unchanged model. Each independent render still creates a fresh context.
function isoFlaechen(model,result,selection={},options={},kontext=renderKontext(model)){
 return isoSVG(model,result,selection,{...options,nurFlaechen:true,labels:false,roomLabels:false},kontext);
}
function isoSVG(model,result,selection={},options={},kontext=renderKontext(model)){const nurFlaechen=options.nurFlaechen===true,yaw=options.yaw??-.65,pitch=isoPitch(options.pitch),ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),all=[];
 // Independent visual opacity, never a building material or thermal input.
 const deckkraftProzent=wert=>Number.isInteger(wert)&&wert>=10&&wert<=100&&wert%10===0?wert/100:null;
 const studioWaermestromAnsicht=options.studioWaermestromAnsicht===true&&options.outside!==true,innenwandBasis=deckkraftProzent(options.studioInnenwandDeckkraft)??(options.studioTransparenteInnenwaende===true?.42:null),innentuerBasis=deckkraftProzent(options.studioInnentuerDeckkraft),studioInnenwandDeckkraft=studioWaermestromAnsicht?Math.max(.55,innenwandBasis??.55):innenwandBasis,studioInnentuerDeckkraft=studioWaermestromAnsicht?Math.max(.55,innentuerBasis??.55):innentuerBasis;
 let schnittDeckkraft=1;const weichSchnitt=wert=>{const t=clamp((wert-.07)/.16,0,1);return t*t*(3-2*t);};
 const project=nurFlaechen?null:isoProjektor(model,yaw,pitch,kontext);const add=(points,fill,stroke,attr='',bias=0,opacity=1,motion=null)=>{opacity*=schnittDeckkraft;if(opacity<=.001)return;if(options.onSurface)options.onSurface({points:points.map(p=>p.slice()),fill,stroke,opacity,attrs:attr,motion});if(nurFlaechen)return;const pp=points.map(project),depth=pp.reduce((s,p)=>s+p[2],0)/pp.length+bias;let outline=options.dashboard?.72:1;if(options.editorStyle){const comp=attr.match(/data-comp="([^"]+)"/)?.[1],wall=attr.match(/data-wall="([^"]+)"/)?.[1],room=attr.match(/data-room="([^"]+)"/)?.[1],c=comp?model.components.find(x=>x.id===comp):null,state=attr.includes('data-component-status='),isSymbol=attr.includes('data-opening-symbol='),isGlass=attr.includes('data-part="glass"')&&!isSymbol,isFrame=attr.includes('data-part="frame"'),isWall=attr.includes('data-cut-wall=');let chosen=false;if(c){chosen=selection.component===comp&&(!options.highlight||attr.includes('data-highlight=')||!['window','balcony'].includes(c.type));if(!state&&fill!=='none'){if(isGlass){fill='#52a5d6';stroke='#225373';}else if(attr.includes('data-part="panel"')){fill='#b3b0a7';stroke='#4e5961';}else if(isFrame){fill='#414d58';stroke='#172e3e';}else if(c.type==='radiator'&&!attr.includes('data-part="thermostat"')){fill='#fffdfa';stroke='#555d65';}else if(c.type==='door'){fill=attr.includes('data-part="door-frame"')?'#c5b29f':'#ae845f';stroke='#634a33';}else if(c.type==='shutter'){stroke='#575164';}else if(c.type==='ventilation'){stroke='#225963';}}outline=1.2;}else if(isWall){const thicknessFace=attr.includes('data-wall-thickness="true"');if(options.heat===false&&fill!=='none'&&!isSpecial(model.rooms.find(r=>r.id===room))){fill=thicknessFace?'#b8c2ca':'#ebeef0';}stroke=thicknessFace?'#657684':'#61717d';chosen=!selection.component&&selection.room===room&&selection.wall===wall;outline=1.1;}if(chosen&&!state){stroke='#94450c';outline=2.2;attr+=' data-layout-selected="true"';}if(attr.includes('data-frame-fill="true"')){stroke='none';outline=0;attr=attr.replace(' data-layout-selected="true"','');}if(c||isWall)attr+=' vector-effect="non-scaling-stroke"';}all.push({d:depth,pp,component:attr.match(/data-comp="([^"]+)"/)?.[1],solid:fill!=='none'&&opacity>=.8,wall:attr.includes('data-cut-wall='),radiator:attr.includes('data-radiator="true"'),opening:attr.includes('data-comp=')&&!attr.includes('data-radiator="true"'),html:`<polygon points="${pts(pp.map(q=>q.slice(0,2)))}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${outline}" ${attr}${motion?'>'+isoMotionHTML(motion,project,options)+'</polygon>':'/>'}`});};
 // Floors may be tessellated for calculations, but their visible edges are the actual room boundary only.
 const exterior=options.outside===true,labels=[],spatialLabels=[],focus=options.focus;
 if(options.editorStyle&&!focus?.wall&&(!focus?.room||exterior))for(const flaeche of model.outdoorAreas??[]){
   const hoehe=flaeche.elevation??0,oben=flaeche.points.map(([x,y])=>[x,y,hoehe]),attr='data-outdoor="'+flaeche.id+'"',farbe=aussenbereichFarben[flaeche.type],rand=selection.outdoor===flaeche.id?'#13a7c7':'#4b6471';
   if(flaeche.elevation!==undefined&&flaeche.thickness!==undefined){const unten=oben.map(([x,y,z])=>[x,y,z-flaeche.thickness]);add(unten,farbe,rand,attr,-.02);for(let index=0;index<oben.length;index++){const folge=(index+1)%oben.length;add([oben[index],oben[folge],unten[folge],unten[index]],farbe,rand,attr,-.01);}}
   add(oben,farbe,rand,attr,-.005,flaeche.elevation===undefined?.74:1);
 }
 function emitFloor(r,g,i){
  const special=isSpecial(r),z=special?r.h:0,boundary=g.walls.map(w=>[w.a.slice(),w.b.slice()]);
  if(!boundary.length)return;
  // A validated simple polygon can be rendered as one concave contour. Keep convex facets for special-zone tops (occlusion) and compound rect cells (holes/disjoint parts).
  const tiles=g.polygon&&!special?[r.points]:faces(g);if(!tiles.length)return;
  const fill=zoneTypes[zoneKind(r)]?.color??(options.editorStyle?['#c4d5e0','#e3c9ae','#c9c1db','#b8d2c4','#e6ce9f','#bccdd3'][i%6]:options.dashboard?(options.dashboardStyle==='neon'?['#173b4a','#1a263e','#252640','#142f45','#1c3244'][i%5]:['#ddd9d2','#d4e0df','#e3ded3','#d3deea','#d8ddd5'][i%5]):colors[i%colors.length]);
  const stroke=special?zoneTypes[zoneKind(r)].ink:options.dashboard?(options.dashboardStyle==='neon'?'#38cfdb':'#b8c2c2'):options.editorStyle?'#647683':'#aabfc9';
  const attr='data-room="'+r.id+'" data-zone-type="'+zoneKind(r)+'" '+(special?'data-zone-top="true" data-cut-wall="false"':'')+' '+(focus?.room===r.id&&!focus.wall&&!focus.orbit?'class="part-pulse" data-highlight="room"':'');
  const weltFlaechen=tiles.map((face,k)=>{const points=face.map(p=>[p[0],p[1],z]);if(options.onSurface)options.onSurface({points,fill,stroke,opacity:1,attrs:attr,motion:null,floorBoundary:k===0?boundary:[]});return points;});
  if(nurFlaechen)return;const projected=weltFlaechen.map(points=>points.map(project));
  const border=boundary.map(e=>e.map(p=>project([p[0],p[1],z]))),edgePath=border.map(([a,b])=>'M '+pts([a.slice(0,2)])+' L '+pts([b.slice(0,2)])).join(' ');
  const pathMarkup='<path d="'+edgePath+'" fill="none" stroke="'+stroke+'" stroke-width="'+(options.editorStyle?1.2:options.dashboard?.72:1)+'" '+(options.editorStyle?'vector-effect="non-scaling-stroke" ':'')+'data-floor-boundary="true" data-room="'+r.id+'" '+(special?'data-zone-top="true"':'')+(options.editorStyle&&selection.room===r.id&&!selection.wall&&!selection.component?' data-layout-selected="true"':'')+' pointer-events="none"/>';
  const svgFill=pp=>'<polygon points="'+pts(pp.map(q=>q.slice(0,2)))+'" fill="'+fill+'" fill-opacity="1" stroke="none" '+attr+'/>';
  if(special){for(const pp of projected)all.push({d:pp.reduce((s,p)=>s+p[2],0)/pp.length-.04,pp,wall:true,html:svgFill(pp)});const pp=border.flat();all.push({d:pp.reduce((s,p)=>s+p[2],0)/pp.length-.03,pp,html:pathMarkup});return;}
  const pp=projected.flat();
  // One SVG fill operation prevents aliasing lines at cell edges. The nonzero union of disjoint grid cells preserves holes exactly.
  const shape=projected.length===1?svgFill(projected[0]):'<path d="'+projected.map(poly=>'M '+pts(poly.map(p=>p.slice(0,2))).replaceAll(' ',' L ')+' Z').join(' ')+'" fill="'+fill+'" fill-opacity="1" fill-rule="nonzero" stroke="none" '+attr+' data-floor-union="true"/>';
  all.push({d:pp.reduce((s,p)=>s+p[2],0)/pp.length-.04,pp,baseFloor:true,html:shape+pathMarkup});
 }
 for(let i=0;i<result.rooms.length;i++){let {r,g,T,load,details}=result.rooms[i];if(focus?.room&&focus.room!==r.id&&(!exterior||focus.wall))continue;if(!focus?.wall)emitFloor(r,g,i);
 for(const w of g.walls){schnittDeckkraft=1;if(focus?.wall&&focus.wall!==w.id)continue;const a=w.a,b=w.b,center=[(a[0]+b[0])/2,(a[1]+b[1])/2],outward=normal(w),facing=([-1,0,1].includes(options.cutFacingOverride)?options.cutFacingOverride:(outward[0]*sa+outward[1]*ca)*Math.sign(cp)),front=facing>0.15,cut=!isSpecial(r)&&options.outside!==true&&options.cut!==false&&front&&!focus?.wall,schnittAnteil=options.smoothCutaway&&!isSpecial(r)&&options.outside!==true&&options.cut!==false&&!focus?.wall?weichSchnitt(facing):cut?1:0,wh=studioWaermestromAnsicht?r.h:r.h+(Math.min(r.h,.34)-r.h)*schnittAnteil,q=details.filter(d=>d.w?.id===w.id&&!d.c).reduce((sum,d)=>Number.isFinite(sum)&&Number.isFinite(d.q)?sum+d.q:null,0),sel=selection.room===r.id&&selection.wall===w.id,wallColor=isSpecial(r)?zoneTypes[zoneKind(r)].color:options.heat===false?(options.dashboard?(options.dashboardStyle==='neon'?'#1a2e47':'#f0efea'):'#e7edf0'):colorByQ(q),attr=`data-room="${r.id}" data-wall="${w.id}" data-cut-wall="${cut}"`;
 const waermeText=!isSpecial(r)&&options.heat!==false&&options.labels!==false&&!cut&&selection.room===r.id&&(w.len>.8||details.some(d=>d.w?.id===w.id&&d.c&&d.area>1e-8))?wandWaermestromBeschriftung(details,w):'';if(waermeText){const lp=project([...center,r.h+.09]);labels.push(`<text data-thermal-wall-label="${esc(w.id)}" x="${lp[0]}" y="${lp[1]}" text-anchor="middle" font-size="12" font-weight="700" stroke="#d9e7ea" stroke-width="3" paint-order="stroke" fill="#284654" pointer-events="none">${esc(waermeText)}</text>`);}
 // Split the face into rectangles around actual openings; avoid drawing solid wall behind glass.
 let cs=kontext.bauteile(r,w).filter(c=>heatOpening(c)&&c.offset>=0&&c.offset+c.width<=w.len+.001&&c.sill>=0&&c.sill+c.height<=r.h+.001);
 const sections=kontext.abschnitte(r,w);
 const mirror=sections.flatMap(s=>s.contact?sectionOpenings(model,r,w,s,false,kontext).openings.filter(c=>c.room!==r.id).map(c=>({offset:c.lo-w.lo,width:c.hi-c.lo,sill:c.z0,height:c.z1-c.z0})):[]);
 const holes=[...cs,...mirror];
 let tx=unique([0,w.len,...sections.flatMap(s=>[s.lo-w.lo,s.hi-w.lo]),...holes.flatMap(c=>[c.offset,c.offset+c.width])]),tz=unique([0,wh,...sections.flatMap(s=>[clamp(s.z0,0,wh),clamp(s.z1,0,wh)]),...holes.flatMap(c=>[clamp(c.sill,0,wh),clamp(c.sill+c.height,0,wh)])]);
 for(let j=0;j<tx.length-1;j++)for(let k=0;k<tz.length-1;k++){let x=(tx[j]+tx[j+1])/2,z=(tz[k]+tz[k+1])/2;const section=sections.find(s=>x+w.lo>s.lo&&x+w.lo<s.hi&&z>s.z0&&z<s.z1);if(section?.contact&&!isSpecial(r)){const draw=focus?.wall?true:isSpecial(section.contact.r)?false:options.outside!==true&&options.cut!==false&&Math.abs(facing)>.15?facing<0:section.owner;if(!draw)continue;}if(holes.some(c=>x>c.offset&&x<c.offset+c.width&&z>c.sill&&z<c.sill+c.height))continue;let p=position(w,tx[j]),q2=position(w,tx[j+1]);const color=sel&&!options.editorStyle?'#7cc7d3':wallColor,edge=sel?'#1799b5':options.dashboard?(options.dashboardStyle==='neon'?'#63bcda':'#aab5b6'):'#8297a4',interneWand=studioInnenwandDeckkraft!==null&&options.outside!==true&&!!section?.contact&&!section.geometryConflict&&!isSpecial(r)&&!isSpecial(section.contact.r),wandDeckkraft=interneWand?studioInnenwandDeckkraft:studioWaermestromAnsicht?1-.45*schnittAnteil:1,studioWandAttr=options.studioTransparenteInnenwaende===true||interneWand?' data-studio-wall-opacity="explicit"'+(interneWand?' data-studio-innenwand="true"':''):'',faceAttr=attr+studioWandAttr+(section?.contact?' data-shared-wall="true"':'')+(focus?.wall===w.id&&!focus?.component?' class="part-pulse" data-highlight="wall"':'');add([[...p,tz[k]],[...q2,tz[k]],[...q2,tz[k+1]],[...p,tz[k+1]]],color,edge,faceAttr,.01,wandDeckkraft);
 // Studio uses the same physical wall depth on both sides of the cutaway.
 const depth=section?.contact?section.contact.gap:isSpecial(r)?thickness(r,w):exterior||options.dashboard&&!focus?.wall?kontext.eigenschaften(r,w).thickness:thickness(r,w);if((!focus?.wall||exterior)&&depth>.001){const pp=p.map((v,i)=>v+outward[i]*depth),qq=q2.map((v,i)=>v+outward[i]*depth),lo=tz[k],hi=tz[k+1],solidAttr=attr+studioWandAttr+' data-wall-thickness="true"';add([[...pp,lo],[...qq,lo],[...qq,hi],[...pp,hi]],color,edge,solidAttr,.01,wandDeckkraft);add([[...p,hi],[...q2,hi],[...qq,hi],[...pp,hi]],color,edge,solidAttr,.015,wandDeckkraft);if(holes.some(c=>x>c.offset&&x<c.offset+c.width&&Math.abs(lo-c.sill-c.height)<1e-8))add([[...p,lo],[...pp,lo],[...qq,lo],[...q2,lo]],color,edge,solidAttr+' data-opening-reveal="lintel"',.01,wandDeckkraft);add([[...p,lo],[...pp,lo],[...pp,hi],[...p,hi]],color,edge,solidAttr,.01,wandDeckkraft);add([[...q2,lo],[...qq,lo],[...qq,hi],[...q2,hi]],color,edge,solidAttr,.01,wandDeckkraft);}
}
 // The focused physical wall includes openings owned by either room. Keep the actual owner geometry and sensor identity.
 const focusedComponents=kontext.bauteile(r,w).map(c=>({component:c,room:r,wall:w}));
 if(focus?.wall){const included=new Set(focusedComponents.map(entry=>entry.component.id));for(const contact of kontext.kontakte(r,w)){if(contact.thicknessConflict)continue;for(const component of kontext.bauteile(contact.r,contact.w).filter(c=>c.type==='door')){const lo=contact.w.lo+component.offset,hi=lo+component.width;if(included.has(component.id)||lo<w.lo-.001||hi>w.hi+.001||component.sill+component.height>Math.min(contact.r.h,r.h)+.001)continue;const spans=kontext.kontakte(r,w).filter(q=>q.r.id===contact.r.id&&q.w.id===contact.w.id&&!q.thicknessConflict);if(!spans.some(q=>q.lo<=lo+.001&&q.hi>=hi-.001))continue;included.add(component.id);focusedComponents.push({component,room:contact.r,wall:contact.w});}}}
 for(const entry of focusedComponents){schnittDeckkraft=1;const {component:c,room:r,wall:w}=entry,outward=normal(w),sections=kontext.abschnitte(r,w);const sharedDoorVisible=c.type==='door'&&sharedDoorContact(model,r,w,c,kontext);const transparenteInnentuer=sharedDoorVisible&&options.outside!==true&&studioInnentuerDeckkraft!==null,tuerDeckkraft=transparenteInnentuer?studioInnentuerDeckkraft:1,tuerAttr=transparenteInnentuer?' data-studio-innentuer="true"':'';if(!sharedDoorVisible&&!(c.type==='radiator'&&(selection.component===c.id||focus?.component===c.id))){schnittDeckkraft=1-(studioWaermestromAnsicht?.45:1)*schnittAnteil;if(schnittDeckkraft<=.001)continue;}let a2=position(w,c.offset),b2=position(w,c.offset+c.width),z0=c.sill,z1=c.sill+c.height;if(c.type==='radiator'){if(options.outside===true)continue;const visualDistance=radiatorFootprint(c).far;let dx=-outward[0]*visualDistance,dy=-outward[1]*visualDistance;a2=[a2[0]+dx,a2[1]+dy];b2=[b2[0]+dx,b2[1]+dy];}else if(c.type==='door'&&c.doorMount){const mount=doorMountInfo(model,r,w,c,kontext).plane;a2=a2.map((v,i)=>v+outward[i]*mount);b2=b2.map((v,i)=>v+outward[i]*mount);}else if(options.dashboard&&!focus?.wall&&['window','balcony'].includes(c.type)||exterior){const mid=w.lo+c.offset+c.width/2,z=c.sill+c.height/2,section=sections.find(s=>mid>s.lo&&mid<s.hi&&z>=s.z0&&z<=s.z1);const depth=section?.contact?section.contact.gap:kontext.eigenschaften(r,w).thickness;/* One schematic mounting plane for the entire window, independent of the current view. */const shift=options.dashboard&&!focus?.wall&&['window','balcony'].includes(c.type)?Math.max(0,depth??0)/2:Math.max(0,depth??0)+.001;a2=a2.map((v,i)=>v+outward[i]*shift);b2=b2.map((v,i)=>v+outward[i]*shift);}let col=types[c.type].color,active=selection.component===c.id&&focus?.component===c.id,part=active?options.highlight:null,attrC=`data-comp="${c.id}" data-room="${r.id}" ${c.type==='radiator'?'data-radiator="true"':''}`,pulse=k=>active&&(!part||part===k)?' class="part-pulse" data-highlight="'+k+'"':'';

 if(c.type==='shutter'&&c.shutterVariant){
  // Explicit variants have distinct mounting planes. Sturz spans the wall; Aufsatz projects inside; Vorbau projects outside.
  const mid=w.lo+c.offset+c.width/2,z=c.sill+c.height/2,section=sections.find(s=>mid>s.lo&&mid<s.hi&&z>=s.z0&&z<=s.z1),depth=Math.max(.01,section?.contact?.gap||kontext.eigenschaften(r,w).thickness),p=position(w,c.offset),q=position(w,c.offset+c.width),d=shutterVisualDepth(c),range=c.shutterVariant==='aufsatz'?[-d,depth]:c.shutterVariant==='vorbau'?[depth+.001,depth+d+.001]:[0,depth],at=(x,t,h)=>[...x.map((v,i)=>v+outward[i]*t),h],a=at(p,range[0],z0),b=at(q,range[0],z0),e=at(p,range[1],z0),f=at(q,range[1],z0),hi=x=>[x[0],x[1],z1],attrs=attrC+' data-shutter-variant="'+c.shutterVariant+'"'+pulse('object'),edge=active?'#ffffff':'#696375',desc=shutterVariants[c.shutterVariant]+(exteriorShutter(c)?' · außerhalb der thermischen Hülle':' · eigener thermischer Wandabzug');
  for(const [points,color] of [[[a,b,hi(b),hi(a)],col],[[e,f,hi(f),hi(e)],col],[[a,e,hi(e),hi(a)],'#8b829d'],[[b,f,hi(f),hi(b)],'#8b829d'],[[hi(a),hi(b),hi(f),hi(e)],'#c6c0d0'],[[a,b,f,e],'#8b829d']])add(points,color,edge,attrs,.08,1,{label:desc});
  continue;
 }
 const st=componentLiveState(c,options);
 if(visualVent(c)){
  const mid=a2.map((v,i)=>(v+b2[i])/2),z=(z0+z1)/2,t=tangent(w),radius=Math.max(.005,Math.min(c.width,c.height)*.48),run=st?.status==='valid'&&st.running,side=exterior?1:-1,desc=st?st.label+' · '+st.reason:'Lüftungsgerät · nur schematisch',attr=attrC+' data-ventilation="true" '+stateAttrs(st),point=(x,y,d=.012)=>[...mid.map((v,i)=>v+t[i]*x+outward[i]*d*side),z+y];
  const disk=(rad,angle=0)=>Array.from({length:24},(_,i)=>point(Math.cos(i*Math.PI/12+angle)*rad,Math.sin(i*Math.PI/12+angle)*rad));add(disk(radius),'#e1edf0',st?.color??'#326777',attr,.2,1,{label:desc});
  for(let k=0;k<3;k++){
   const blade=a=>{const ang=a+k*2*Math.PI/3,rot=(x,y)=>point(x*Math.cos(ang)-y*Math.sin(ang),x*Math.sin(ang)+y*Math.cos(ang),.015);return [rot(0,0),rot(radius*.74,-radius*.12),rot(radius*.8,radius*.25),rot(radius*.35,radius*.30)];};
   const frames=run&&!options.reducedMotion?Array.from({length:13},(_,i)=>blade(i*Math.PI/6)):null;add(blade(0),'#326777','#326777',attr+' data-vent-running="'+!!run+'"',.23,1,{label:desc,frames,loop:true});
  }
  add(disk(radius*.14),'#174552','#174552',attr,.24,1,{label:desc});
  if(run&&st.direction){const out=st.direction==='exhaust',near=.025,far=Math.max(radius*2,.4),to=exterior?(out?far:near):(out?near:far),from=to===far?near:far,back=to+(from-to)*.25,color=airColor(st.temperature),arrow=[point(0,0,to),point(radius*.60,0,back),point(radius*.18,0,back),point(radius*.18,0,from),point(-radius*.18,0,from),point(-radius*.18,0,back),point(-radius*.60,0,back)];add(arrow,color,color,attr+' data-airflow="'+st.direction+'" pointer-events="none"',.25,.84,{label:desc,pulse:!options.reducedMotion});}
  if(!nurFlaechen&&st&&!options.compactLabels&&(!exterior||focus?.wall)){const p=project(point(0,radius+.12));spatialLabels.push({p,html:'<text x="'+p[0]+'" y="'+p[1]+'" text-anchor="middle" font-size="9" font-weight="bold" fill="'+st.color+'" paint-order="stroke" stroke="white" stroke-width="2" pointer-events="none" '+stateAttrs(st)+'><title>'+esc(desc)+'</title>'+esc(st.label)+'</text>'});}
  continue;
 }
 const [baseA,baseB]=[a2,b2];let drawAdd=add;
 // Legacy single-sash windows/balcony doors previously transformed the entire window
 // frame with the leaf. Draw an independent stationary jamb, even during live motion.
 // This trim is visualization only: no extra thermal area or altered opening dimensions.
 if(st&&['window','balcony'].includes(c.type)&&!hasPaneLeaves(c)&&!indivisibleContact(c)){
  const width=Math.min(.035,c.width*.08,c.height*.06),axis=tangent(w),
   point=distance=>baseA.map((value,index)=>value+axis[index]*distance+outward[index]*(options.dashboard&&!focus?.wall?0:exterior?.012:-.012)),
   attrs=attrC+' data-part="frame" data-stationary-jamb="true"';
  for(const [left,right,bottom,top] of [[0,width,z0,z1],[c.width-width,c.width,z0,z1],[width,c.width-width,z0,z0+width],[width,c.width-width,z1-width,z1]])
   add([[...point(left),bottom],[...point(right),bottom],[...point(right),top],[...point(left),top]],'#d9e3e7','#40657a',attrs,.075,1);
 }

 if(c.type==='door'){
  const frameWidth=Math.min(.04,c.width*.08,c.height*.06),t=tangent(w),point=x=>baseA.map((v,i)=>v+t[i]*x),rect=(lo,hi,low,high)=>[[...point(lo),low],[...point(hi),low],[...point(hi),high],[...point(lo),high]],attrs=attrC+' data-part="door-frame" data-door-mount="'+(c.doorMount??'legacy')+'"'+tuerAttr;
  for(const [lo,hi,low,high] of [[0,frameWidth,z0,z1],[c.width-frameWidth,c.width,z0,z1],[frameWidth,c.width-frameWidth,z1-frameWidth,z1]])add(rect(lo,hi,low,high),'#9d876f','#635646',attrs,.30,tuerDeckkraft);
 }

 // Studio roller shades are visual only: independent of shutter-box U-value and contact position.
 const shade=options.studioCovers?.[c.id];
 if(shade&&['window','balcony'].includes(c.type)){
  const sa=baseA.map((v,i)=>v+outward[i]*.026),sb=baseB.map((v,i)=>v+outward[i]*.026),shape=(lo,hi)=>[[...sa,lo],[...sb,lo],[...sb,hi],[...sa,hi]],attr=attrC+' data-studio-cover="true" data-component-status="'+shade.status+'"',desc=shade.label+(shade.status==='valid'?' · '+fmt(shade.position,0)+' % offen':shade.status==='unbound'?' · nicht zugeordnet':' · Position unbekannt');
  if(shade.status!=='valid')add(shape(z0,z1),'none',shade.status==='unbound'?'#ffd16a':'#ff647c',attr,.2,1,{label:desc});
  else if(Number.isFinite(shade.position)&&shade.position<100){
   const edge=p=>clamp(shade.top-(shade.top-shade.bottom)*(1-p/100),z0,z1),lo=edge(shade.position),old=Number.isFinite(shade.previousPosition)?edge(shade.previousPosition):lo;
   if(z1-lo>.0001){const strips=12;for(let i=0;i<strips;i++){const band=(start)=>shape(start+(z1-start)*i/strips,start+(z1-start)*(i+1)/strips),frames=Math.abs(old-lo)>.0001?[band(old),band(lo)]:null;add(band(lo),i%2?'#aab0b5':'#c5c9cc','#697d89',attr+' data-cover-position="'+shade.position+'"',.20,1,{label:desc,frames});}}
  }
 }
 if(st&&!hasPaneLeaves(c)){
  attrC+=' '+stateAttrs(st);const desc=st.label+' · '+st.reason,outer=[[...baseA,z0],[...baseB,z0],[...baseB,z1],[...baseA,z1]];
  // A contact cannot prove a closed leaf when data are absent. Outline an uncertain opening only.
  if(st.status!=='valid'){const unknownAttrs=attrC+' data-contact-geometry="reference"';add(outer,'none',st.color,unknownAttrs+' stroke-dasharray="6 3"',.25,1,{label:desc});drawAdd=(points,fill,stroke,attr,bias,opacity)=>add(points,fill,c.type==='door'?stroke:st.color,(c.type==='door'?attr.replace(/\sdata-component-status="[^"]*"/g,''):attr)+' data-contact-geometry="reference"',bias,opacity,{label:desc});}
  else{
  add(outer,'none','#668e99',attrC,.015,1,{label:desc});
  const beweglich=!indivisibleContact(c),prev=beweglich?liveMotion(options,c,st):null,t=tangent(w),operation=einzelFluegelOperation(c);
  const transform=(punkte,offen,fortschritt=1)=>{
   if(beweglich&&offen&&operation==='tilt'){
    const n=normal(w),winkel=Math.PI/12*clamp(fortschritt,0,1),sign=c.openDirection==='outward'?1:-1;
    return punkte.map(p=>{const hoehe=p[2]-z0;return [p[0]+n[0]*hoehe*Math.sin(winkel)*sign,p[1]+n[1]*hoehe*Math.sin(winkel)*sign,z0+hoehe*Math.cos(winkel)];});
   }
   const ends=leafPose(c,w,baseA,baseB,beweglich&&offen,fortschritt);
   return punkte.map(p=>{const q=(p[0]-baseA[0])*t[0]+(p[1]-baseA[1])*t[1],x=q/c.width;return [ends[0][0]+(ends[1][0]-ends[0][0])*x,ends[0][1]+(ends[1][1]-ends[0][1])*x,p[2]];});
  };
  drawAdd=(points,fill,stroke,attr,bias,opacity)=>{
   const sicherOffen=st.open===true&&!indivisibleContact(c)&&/data-part="(?:glass|frame|door-leaf)"/.test(attr)&&!attr.includes('data-opening-symbol'),attrs=attr+' data-contact-leaf="'+kontaktFluegelAnzeige(c,st.open)+'"'+(sicherOffen&&fill!=='none'?' data-studio-open-highlight="true"':''),window=['window','balcony'].includes(c.type)&&!indivisibleContact(c),glas=attr.includes('data-part="glass"'),rahmen=attr.includes('data-part="frame"');
   if(!window||!glas&&!rahmen||fill==='none'||attr.includes('data-opening-symbol'))return add(transform(points,st.open),fill,stroke,attrs,bias,opacity,{label:desc,frames:prev?[transform(points,prev.open),transform(points,st.open)]:null});
   const tiefe=Math.min(glas?.018:.06,c.width*.2,c.height*.2),teile=rechteckVolumen(transform(points,st.open),tiefe);
   const bilder=prev?Array.from({length:9},(_,i)=>rechteckVolumen(transform(points,true,st.open?i/8:1-i/8),tiefe)):null;
   teile.forEach((f,i)=>add(f,fill,stroke,attrs+' data-legacy-sash-face="'+i+'"',bias,glas?i<2?.26:.48:opacity,{label:desc,frames:bilder?bilder.map(bild=>bild[i]):null}));
  };
  }
 }
 if(['window','balcony'].includes(c.type)){
 const visualPanes=windowVisualPanes(c);
 if(visualPanes){
  const reverse=cross(tangent(w),normal(w))>0,t=tangent(w),point=x=>a2.map((v,i)=>v+t[i]*(reverse?c.width-x:x));
  const xs=unique([0,c.width,...visualPanes.flatMap(p=>[p.left,p.left+p.width])]),zs=unique([0,c.height,...visualPanes.flatMap(p=>[p.bottom,p.bottom+p.height])]);
  const poly=(lo,hi,low,high)=>[[...point(lo),z0+low],[...point(hi),z0+low],[...point(hi),z0+high],[...point(lo),z0+high]];
  const movable=options.editorStyle&&!options.live&&options.focus?.component===c.id&&selection.component===c.id?windowMullions(c):[];
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++){
   const x=(xs[i]+xs[i+1])/2,z=(zs[j]+zs[j+1])/2;
   if(visualPanes.some(p=>x>p.left&&x<p.left+p.width&&z>p.bottom&&z<p.bottom+p.height))continue;
   const move=movable.find(m=>m.axis==='x'?x>m.lo&&x<m.hi&&z>m.start&&z<m.end:z>m.lo&&z<m.hi&&x>m.start&&x<m.end);
   const attrs=move?' data-mullion="'+move.id+'" style="cursor:'+(move.axis==='x'?'ew-resize':'ns-resize')+'"':'';
   drawAdd(poly(xs[i],xs[i+1],zs[j],zs[j+1]),move?'#aedee8':"#d9e3e7",move?'#247f99':active?"#ffffff":"#40657a",attrC+' data-part="frame" data-frame-fill="true"'+(hasPaneLeaves(c)||indivisibleContact(c)?' data-fixed-facade-profile="true"':'')+attrs+pulse("frame"),.08,1);
  }
  for(const [i,p] of visualPanes.entries()){const shape=poly(p.left,p.left+p.width,p.bottom,p.bottom+p.height);if(opaquePane(p)){drawAdd(shape,'#b3b0a7','#4e5961',attrC+' data-part="panel" data-pane="'+i+'"'+(selection.pane===undefined||selection.pane===i?pulse('panel'):''),.10,1);continue;}const wing=hasPaneLeaves(c)?null:wingOperation(c,visualPanes,p),op=p.leaf?.operation??wing?.operation,attrs=attrC+' data-part="glass" data-pane="'+i+'"'+(op?' data-window-wing="'+(wing?.index??i)+'" data-window-operation="'+op+'"':'')+(p.leaf?' data-field-role="'+(p.leaf.role??'window')+'"':'');if(p.leaf&&options.live!=null){
    const state=sichtbarerFluegelzustand(c,p,options),meldung=fluegelMeldungsart(state),notIntended=!p.leaf.contactSensor&&state.status==='unknown',prev=leafState(p,options.previousLive?.components?.[c.id]?.leaves),
      ctx={point,normal:outward,z0},pose=paneLeafPose(p,ctx,state),old=paneLeafPose(p,ctx,prev),
      tone=meldung==='warning'?'#ffd16a':state.alert?'#ff5368':'#365a73',
      description=notIntended?'Flügelkontakt nicht vorgesehen – keine Live-Daten':state.status==='unbound'?'Flügelkontakt nicht zugeordnet':state.status==='invalid'?(meldung==='warning'?state.reason??'Flügelmessdaten prüfen':'Flügelzustand offline / ungültig'):state.status==='unknown'?'Flügelzustand unbekannt':state.open?(pose.ambiguous?'Offen · Dreh-/Kippstellung unbekannt (schematisch)':'Offen · schematisch'):'Geschlossen',
      leafAttrs=attrs+' data-facade-leaf="'+esc(p.leaf.id)+'" data-leaf-status="'+state.status+'" data-contact-leaf="'+(pose.reference?'unknown':state.open?'open':'closed')+'"'+(state.status==='valid'&&state.open===true&&!pose.reference?' data-studio-open-highlight="true"':'')+(meldung?' data-component-status="'+state.status+'" data-device-alert="'+meldung+'"':'');
    const animate=!options.reducedMotion&&state.status==='valid'&&prev.status==='valid'&&state.open!==prev.open&&!pose.reference&&!old.reference;
    const teile=fluegelVolumen(p,pose.points),bilder=animate?Array.from({length:9},(_,bild)=>fluegelVolumen(p,paneLeafPose(p,ctx,{status:'valid',open:true},state.open?bild/8:1-bild/8).points)):null;
    for(const [index,teil] of teile.entries()){
     const rahmen=teil.teil==='frame',partAttrs=rahmen?leafAttrs.replace('data-part="glass"','data-part="frame"')+' data-sash-part="'+teil.seite+'" data-sash-face="'+teil.art+'"':leafAttrs+' data-glass-face="'+teil.art+'"';
     add(teil.points,rahmen?'#d9e3e7':col,tone,partAttrs+(selection.pane===undefined||selection.pane===i?pulse(teil.teil):''),rahmen?.11:.10,rahmen?1:teil.art.startsWith('edge')?.48:.26,{label:description,frames:bilder?bilder.map(bild=>bild[index].points):null});
    }

   }else drawAdd(shape,col,"#365a73",attrs+(selection.pane===undefined||selection.pane===i?pulse("glass"):''),.10,.96);if(part==="spacer"&&(selection.pane===undefined||selection.pane===i))drawAdd(shape,"none","#ffe18e",attrC+' data-part="spacer"'+pulse("spacer"),.12,1);if(op&&op!=='unknown'&&!options.dashboard&&(!p.leaf||options.live==null)){const x=p.left,z=p.bottom,ww=p.width,hh=p.height,mark=(u,v)=>[...point(x+ww*u),z0+z+hh*v],a=mark(.12,.12),b=mark(.88,.88),d=mark(.12,.88),e=mark(.88,.12),ml=mark(.12,.5),mr=mark(.88,.5),mt=mark(.5,.88);const seg=(A,B)=>{const axis=tangent(w),dx=(B[0]-A[0])*axis[0]+(B[1]-A[1])*axis[1],dz=B[2]-A[2],len=Math.hypot(dx,dz),thick=Math.min(.012,ww*.025,hh*.025);if(len<.001)return;const ox=-dz/len*thick/2,oz=dx/len*thick/2,off=(q,s)=>[q[0]+axis[0]*ox*s,q[1]+axis[1]*ox*s,q[2]+oz*s];drawAdd([off(A,1),off(B,1),off(B,-1),off(A,-1)],'#eaf8ff','#304b60',attrs+' data-opening-symbol="true" pointer-events="none"'+(selection.pane===undefined||selection.pane===i?pulse('glass'):''),.18,1);};if(op==='fixed'){seg(a,b);seg(d,e);}/* Opening symbol points toward the handle, opposite the real hinge. */if(op==='turnLeft'||op==='tiltTurnLeft'){seg(a,mr);seg(d,mr);}if(op==='turnRight'||op==='tiltTurnRight'){seg(e,ml);seg(b,ml);}if(op==='tilt'||op.startsWith('tiltTurn')){seg(a,mt);seg(e,mt);}}}
 }else{
 const f=windowGeometry(c),reverse=cross(tangent(w),normal(w))>0,ga=a2.map((v,i)=>v+tangent(w)[i]*(reverse?f.right:f.left)),gb=b2.map((v,i)=>v-tangent(w)[i]*(reverse?f.left:f.right)),gz0=z0+f.bottom,gz1=z1-f.top;
 const frame=(p,q,lo,hi)=>{if(hi-lo>1e-9&&Math.hypot(q[0]-p[0],q[1]-p[1])>1e-9)drawAdd([[...p,lo],[...q,lo],[...q,hi],[...p,hi]],'#d9e3e7',active?'#ffffff':'#40657a',attrC+' data-part="frame"'+pulse('frame'),.08,1);};
 frame(a2,b2,z0,gz0);frame(a2,b2,gz1,z1);frame(a2,ga,gz0,gz1);frame(gb,b2,gz0,gz1);
 drawAdd([[...ga,gz0],[...gb,gz0],[...gb,gz1],[...ga,gz1]],col,'#365a73',attrC+' data-part="glass"'+pulse('glass'),.10,.96);
 if(part==='spacer')drawAdd([[...ga,gz0],[...gb,gz0],[...gb,gz1],[...ga,gz1]],'none','#ffe18e',attrC+' data-part="spacer"'+pulse('spacer'),.12,1);
 }
 }else if(c.type==='radiator'){
 const d=radiatorFootprint(c).depth,a0=a2.map((v,i)=>v+outward[i]*d),b0=b2.map((v,i)=>v+outward[i]*d),edge=active?'#ffffff':'#40657a',attrs=attrC+pulse('object');
 for(const [points,fill] of [[[a2,b2].map(p=>[...p,z0]).concat([[...b2,z1],[...a2,z1]]),col],[[[...a0,z0],[...b0,z0],[...b0,z1],[...a0,z1]],col],[[[...a2,z1],[...b2,z1],[...b0,z1],[...a0,z1]],'#e5ecef'],[[[...a2,z0],[...a0,z0],[...a0,z1],[...a2,z1]],'#b8c8d0'],[[[...b2,z0],[...b0,z0],[...b0,z1],[...b2,z1]],'#b8c8d0']])drawAdd(points,fill,edge,attrs,.08,1);
 // Schematic thermostat head: shared geometry for the selected editor radiator and Studio.
 // This visual is not a thermal component, measured footprint or valve model.
 if(options.studioThermostats||options.editorStyle&&(selection.component===c.id||c.thermostatMount)){
  const studio=!!options.studioThermostats,bound=typeof options.studioThermostats?.[c.id]?.climate==='string'&&options.studioThermostats[c.id].climate.startsWith('climate.'),offline=bound&&(options.studioThermostats?.[c.id]?.status==='invalid'||options.studioThermostats?.[c.id]?.diagnosen?.some(meldung=>meldung.art==='offline')),warnung=bound&&!offline&&options.studioThermostats?.[c.id]?.diagnosen?.find(meldung=>meldung.art==='warning'),notIntended=!bound&&options.studioThermostats?.[c.id]?.notIntended===true,alert=studio&&options.studioProfileReady!==false&&(!bound&&!notIntended||offline||warnung),state=!studio?'planning':options.studioProfileReady===false?'unknown':notIntended?'not-intended':!bound?'unbound':offline?'offline':warnung?'warning':options.studioThermostats?.[c.id]?.status==='valid'?'available':'unknown',mount=thermostatGeometry(c,w),{base,tip,axis,u,v,radius}=mount,face=(center,rad)=>Array.from({length:10},(_,i)=>{const a=i*Math.PI/5;return center.map((x,j)=>x+rad*(u[j]*Math.cos(a)+v[j]*Math.sin(a)));}),
    lower=face(base,radius*.82),upper=face(tip,radius),headAttrs=attrs+' data-part="thermostat" data-thermostat-axis="'+(c.thermostatMount?.axis??'vertical')+'" data-thermostat-level="'+(c.thermostatMount?.level??'top')+'" data-thermostat-bound="'+bound+'" data-thermostat-state="'+state+'"'+(studio?' data-studio-overlay="true"':'')+((offline||warnung)&&!options.reducedMotion?' class="thermostat-unbound"':''),
    fill=alert?(warnung?'#ffd16a':'#ff5368'):'#dcebf0',rim=alert?(warnung?'#ffd16a':'#ff5368'):'#5c849a',motion={label:state==='planning'?'Thermostat – schematische Montage':state==='not-intended'?'Thermostat – Sensor nicht vorgesehen':state==='unbound'?'Thermostat · Sensor zuordnen':state==='offline'?'Thermostat · Gerät offline / nicht verfügbar':state==='warning'?'Thermostat · '+warnung.text:state==='available'?'Thermostat · verfügbar':'Thermostat · zugeordnet, keine aktuellen Daten',pulse:!!(offline||warnung)&&!options.reducedMotion};
  for(let i=0;i<lower.length;i++){const j=(i+1)%lower.length;drawAdd([lower[i],lower[j],upper[j],upper[i]],fill,rim,headAttrs,.12,1,motion);}
  drawAdd(upper,fill,rim,headAttrs,.13,1,motion);
  drawAdd(face(tip.map((x,i)=>x+axis[i]*.002),radius*.54),alert?'#ff9aa6':'#314552',rim,headAttrs,.14,1,motion);
 }
 }else if(c.type==='door'){
 const t=tangent(w),trim=Math.min(.04,c.width*.08,c.height*.06),p=a2.map((v,i)=>v+t[i]*trim),q=b2.map((v,i)=>v-t[i]*trim),attrs=attrC+' data-part="door-leaf"'+tuerAttr+pulse('object');
 drawAdd([[...p,z0],[...q,z0],[...q,z1-trim],[...p,z1-trim]],col,active?'#ffffff':'#634a33',attrs,.08,tuerDeckkraft);
 }else drawAdd([[...a2,z0],[...b2,z0],[...b2,z1],[...a2,z1]],col,active?'#ffffff':'#40657a',attrC+pulse('object'),.08,1);
 }
 }
 schnittDeckkraft=1;
 if(focus?.wall||exterior||isSpecial(r)||options.roomLabels===false)continue;const heizlabel=heizlastLabel(r.id,load,options),[x,y]=roomLabelAnchor(r,g),p=project([x,y,.15]);if(options.compactLabels){const width=Math.max(52,Math.min(160,r.name.length*7+18));labels.push(`<g pointer-events="none" text-anchor="middle" transform="translate(${p[0]},${p[1]})"><rect x="${-width/2}" y="-12" width="${width}" height="24" rx="8" fill="#263e48" fill-opacity=".87"/><text y="4" font-size="11" font-weight="600" fill="#fff">${esc(r.name)}</text></g>`);continue;}labels.push(`<g pointer-events="none" text-anchor="middle" transform="translate(${p[0]},${p[1]})"><rect x="-89" y="-24" width="178" height="48" rx="8" fill="#0e2432" fill-opacity=".88"/><text y="-8" font-size="12" font-weight="700" fill="#e9f2f6">${esc(r.name)}</text><text y="9" font-size="12" fill="#b9dfed">${fmt(T)} °C · <tspan${heizlabel.attrs}${heizlabel.ersatz?' fill="#ffd36a"':''}>${esc(heizlabel.text)}${heizlabel.title}</tspan></text></g>`);
 }
 if(nurFlaechen){if(options.arrows===true&&typeof options.onHeatArrow==='function')for(const pfeil of heatFlowArrows(model,result,selection,options,kontext))options.onHeatArrow(pfeil);return {viewBox:null,body:''};}
 all.sort((a,b)=>a.d-b.d);
  // Render indoor radiators above the painter-sorted scene with exact projected
  // masks for every opaque wall face actually in front of them. A near wall
  // cannot reveal a radiator because of an incorrect average-depth ordering.
  const walls=all.filter(a=>a.wall),seq=++isoRenderSerial,defs=[],masked=all.filter(a=>a.opening||a.radiator);
 const bounds=a=>{const x=a.pp.map(p=>p[0]),y=a.pp.map(p=>p[1]);return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];};
 const foreground=[...walls,...masked.filter(a=>a.solid)].map(a=>({a,b:bounds(a)}));
 // The painter's average depth can paint tall glazing over a nearer radiator.
 // Clip component faces at their actual projected depth rather than changing model dimensions or forcing heaters in front of every wall.
 for(let i=0;i<masked.length;i++){const rad=masked[i],b=bounds(rad),occluded=foreground.filter(o=>o.a!==rad&&(!rad.component||o.a.component!==rad.component)&&o.b[0]<b[2]&&o.b[2]>b[0]&&o.b[1]<b[3]&&o.b[3]>b[1]).map(o=>occlusionIso(rad.pp,o.a.pp)).filter(p=>p.length>2);if(!occluded.length)continue;
    const id=(exterior?'iso-facade-':rad.radiator?'iso-rad-':'iso-component-')+seq+'-'+i,x=Math.min(...rad.pp.map(p=>p[0]))-2,y=Math.min(...rad.pp.map(p=>p[1]))-2,width=Math.max(...rad.pp.map(p=>p[0]))-x+2,height=Math.max(...rad.pp.map(p=>p[1]))-y+2;
    defs.push('<mask id="'+id+'" maskUnits="userSpaceOnUse" x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'"><rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="white"/>'+occluded.map(p=>'<polygon points="'+pts(p)+'" fill="black"/>').join('')+'</mask>');rad.html=rad.html.replace('<polygon ','<polygon mask="url(#'+id+')" ');}
   // The live ventilation label is a spatial annotation, not an always-visible HUD. Hide it when its anchor lies behind an opaque face.
 for(const a of spatialLabels){const [x,y,z]=a.p,probe=[[x-1,y-1,z],[x+1,y-1,z],[x+1,y+1,z],[x-1,y+1,z]];if(!walls.some(w=>occlusionIso(probe,w.pp).length>2))labels.push(a.html);}
 const allpts=all.flatMap(a=>a.pp),minx=allpts.length?Math.min(...allpts.map(x=>x[0]))-45:-300,maxx=allpts.length?Math.max(...allpts.map(x=>x[0]))+45:300,miny=allpts.length?Math.min(...allpts.map(x=>x[1]))-45:-200,maxy=allpts.length?Math.max(...allpts.map(x=>x[1]))+65:200;return {viewBox:[minx,miny,maxx-minx,maxy-miny].join(' '),body:(defs.length?'<defs>'+defs.join('')+'</defs>':'')+[...all.filter(a=>a.baseFloor),...all.filter(a=>!a.baseFloor&&!a.opening&&!a.radiator),...masked].map(a=>a.html).join('')+labels.join('')+heatFlowOverlay(model,result,selection,options,project,kontext)};}
 return {automatischerSchnittAnteil,wandDickenVorlageStatus,wandnennmassKorrektur,wandUebergangswiderstaende,wanddickenMaterialU,berechnungsKontext,startPerspektiveStandard,startPerspektiveSpeicher,validiereStartPerspektive,startPerspektiveAusQuelle,startPerspektiveKamera,startPerspektiveAusKamera,aussenbereichTypen,pruefeAussenbereich,validiereAussenbereiche,erstelleAussenbereich,aussenbereichBearbeiten,badheizkoerperKatalog,badheizkoerperKatalogQuelle,pruefeNordausrichtung,oppositeDoorTargets,transferDoorOwnership,sharedWallOpeningEntries,distributeSharedOpenings,standardWallGroupIds,standardWallGroup,wanddickenOffenId,wanddickenAktiv,wallGroupFaces,wandGrenzVorschlag,festeWandGrenze,classifyWallDefault,wallDefaultPlan,configureWallDefaults,applyWallDefault,thermalExportReady,roomReleaseIssues,roomHeatReleaseIssues,raumFreigabeStatus,usesObjectReview,roomGeometryIssues,roomObjectIssues,raumObjektSammelpruefung,bestaetigeRaumObjekte,assertRoomReviewLocks,roomReviewShape,assertNewRoomReviews,validateRoomReview,roomThermalIssues,UNDERLAY_MAX,UNDERLAY_SIDE,jpegDimensions,validateUnderlay,underlayWorld,underlayPixel,underlayBounds,calibrateUnderlay,validateComponentLive,componentLiveState,heatOpening,shutterVariants,exteriorShutter,setShutterVariant,shutterVisualDepth,airColor,radiatorCatalog,radiatorCatalogSource,radiatorTyp10Quelle,radiatorTyp10BautiefeQuelle,radiatorBautiefenMm,radiatorBauarten,setRadiatorKind,radiatorReference,applyRadiatorReference,heizkoerperBauartPasst,heizkoerperReferenzPasst,heizkoerperNennwerteFreigegeben,uebernehmeBadheizkoerperBautiefe,heizkoerperLuefterFreigegeben,radiatorPower,validateHeating,parseValveCurve,valveMatch,valveCatalog,catalogValve,valveCatalogMatch,valveCatalogPressure,eclipseValve,eclipseValveSource,oventropAqVentil,oventropAqQuelle,hydraulicDesign,heatCurve,heiztemperaturAusRaumlast,requiredProjectVersion,upgradeProjectVersion,fensterWertMethode,validiereFensterWertMethode,bauteilUwert,thermalZoneTypes,thermalZone,thermalZoneUses,assertThermalAreas,assertThermalAreaEdits,patchCoverage,wallAngle,wallMeasurements,setWallConstraint,setComponentConstraint,assertGeometryLock,geometrySignature,assertConstraints,checkWallMove,constrainedWallMove,resizeWall,round,gridRound,normal,tangent,axisNormal,wallOffset,roomsOverlap,translateRoom,roomPlacementValid,roomConnections,snapRoom,attachRoomAtWall,applyRoomConnection,validPoints,editPolygon,polygonWinkelMagnet,wandsegmentEntfernenVorschau,polygonize,applyGeometry,uebernehmeImportWandbezuege,appendRoomPart,carveZone,zoneFillTargets,removeZone,snapZonePlacement,createPhysicalGap,setWallProperty,wallGroup,wallGroupMembers,assertWallGroups,addWallGroup,assignWallGroup,updateWallGroup,removeWallGroup,clamp,fmt,esc,uid,types,sides,colors,zoneTypes,zoneKind,isSpecial,zoneLabel,freshRoom,freshZone,specialOverlap,initial,geometry,roomLabelAnchor,roomLabelLayout,position,wallProps,wallContacts,alignedWalls,wandFluchtBestaetigt,wallSections,sameRoomAlignment,fluchtendeWandabschnitte,vereineFluchtendeTeilwaende,normalisiereNeueWandfluchten,wandKontaktSchnittpunkte,wandkontaktTeilungVorschau,wandkontaktAbgleichKonflikte,wandkontaktAbgleichVorschau,normalisiereNeueWandkontakte,rastenderWandTrennpunkt,snapWall,openingGroup,centerComponents,wallDistributionGroups,distributeWallComponents,windowGroupSpan,resizeWindowGroup,setGroupWidthConstraint,movementGroup,assertGroupMetadata,linkComponents,setGroupLocked,unlinkComponent,cleanGroup,enableAutoGroup,assertComponentEdits,assertJunctionEdits,wallJunctions,radiatorFootprint,thermostatMountDefault,setThermostatMount,validateThermostatMount,thermostatGeometry,radiatorCollision,radiatorOffsetIntervals,assertRadiatorEdits,offsetMembers,windowGeometry,windowOperations,setWindowWings,windowVisualPanes,adoptWingPanes,mirrorDoor,doorMountInfo,setDoorMount,setWindowFrame,setWindowGlass,setWindowGlassEqual,windowBreakdown,fensterThermoStatus,opaquePane,validatePaneLeaves,usesIndependentLeaves,leafState,paneLeafPose,setPaneLeaf,hasPaneLeaves,setWindowPaneMaterial,validateOpeningThermal,setWindowPanes,enableWindowPanes,disableWindowPanes,splitWindowPane,windowAutoBar,windowMullions,moveWindowMullion,editPaneDimension,resizeWindowPanes,shutterBreakdown,setShutterThermal,enableShutterThermal,disableShutterThermal,fitShutterAbove,uw,calc,modelBounds,waermeDetailSchluessel,waermeDetailKennungen,raumWaermebilanz,modellbedarfAnzeige,raumHeizlastAnzeige,waermebilanzText,waermestromDetailText,automatischeSchnittFlaechen,closestWall,addComponent,componentGaps,adjacentDimensions,snapOffset,moveWall:constrainedWallMove,planSVG,isoSVG,isoFlaechen,isoWaermepfeileSVG,waermestromSchaetzungen,heatFlowArrows,projectIso,isoPunktProjektor,ansichtOrbitBox,isoPitch,roomPitch,occlusionIso,validateVentilation,ventilationDetails};
})();

/** Ein gemeinsamer fachlicher Vertrag für die ausdrücklich zugeordnete
 * Temperatur- und Feuchte-Messrollen. Keine Ersatzquelle, HA-Aufrufe oder GUI. */
const ThermischeMessquelle=(()=>{
 const entitaetGueltig=(entitaet,art='outsideTemperature')=>typeof entitaet==='string'&&entitaet.length<=255&&/^(sensor|climate|weather)\.[a-z0-9_]+$/.test(entitaet)&&!entitaet.startsWith('sensor.thermobuilder_')&&(art==='outsideTemperature'||art==='temperature'&&!entitaet.startsWith('weather.')||art==='humidity'&&entitaet.startsWith('sensor.'));
 // Live views share the same 5-second tolerance for HA/client clock skew.
 const zukunftstoleranzMs=5000,zeitfehlerText='Messzeitpunkt liegt zu weit in der Zukunft';
 const zeitstempel=wert=>typeof wert==='number'&&Number.isFinite(wert)?(Math.abs(wert)<1e12?wert*1000:wert):typeof wert==='string'?Date.parse(wert):NaN;
 const liveZeitfehler=(datensatz,jetzt)=>{const zeit=zeitstempel(datensatz?.lu??datensatz?.last_updated??datensatz?.lc??datensatz?.last_changed);return Number.isFinite(zeit)&&Number.isFinite(jetzt)&&zeit>jetzt+zukunftstoleranzMs;};
 function projektQuellenValidieren(modell){
  const pruefe=(wert,art)=>{if(wert!==undefined&&wert!==''&&!entitaetGueltig(wert,art))throw Error('Ungültige HA-Entität ('+art+').');};
  pruefe(modell.outsideSensor,'outsideTemperature');
  for(const raum of modell.rooms)for(const [feld,art] of [['sensor','temperature'],['thermostat','temperature'],['targetSensor','temperature'],['humiditySensor','humidity']])pruefe(raum[feld],art);
 }
 const ergebnis=(status,reason,value=null,pruefgrund)=>({status,reason,value,...(pruefgrund?{pruefgrund}:{})});
 function lesen(entitaet,datensatz,temperaturEinheit,{verbunden=true,art='outsideTemperature',attribut='current_temperature',quelle=null}={}){
  if(!entitaet)return ergebnis('unbound','Nicht verknüpft');
  if(!entitaetGueltig(entitaet,art))return ergebnis('invalid','Unpassender Entitätstyp',null,'daten');
  if(!verbunden)return ergebnis('invalid','HA-Verbindung unterbrochen',null,'verbindung');
  if(!datensatz)return ergebnis('invalid','Entität nicht vorhanden',null,'verbindung');
  if(datensatz.zeitfehler===true)return ergebnis('invalid',zeitfehlerText,null,'daten');
  if(['unavailable','offline','unknown',''].includes(datensatz.state))return ergebnis('invalid',['unavailable','offline'].includes(datensatz.state)?'Offline / unavailable':'Zustand unbekannt',null,'verbindung');
  const attribute=datensatz.attributes??{},wetter=entitaet.startsWith('weather.'),klima=entitaet.startsWith('climate.');
  const einheiten=art==='humidity'?['%']:['°C','C','celsius','°F','F','fahrenheit'];
  // An attribute source is valid only for this exact stored entity and role.
  const explizit=art!=='outsideTemperature'&&quelle&&typeof quelle==='object'&&!Array.isArray(quelle)&&Object.keys(quelle).sort().join(',')==='attribut,einheit,entitaet'&&quelle.entitaet===entitaet&&typeof quelle.attribut==='string'&&/^[a-zA-Z0-9_]{1,64}$/.test(quelle.attribut)&&!['__proto__','constructor','prototype'].includes(quelle.attribut)&&einheiten.includes(quelle.einheit);
  const rohwert=explizit?(Object.hasOwn(attribute,quelle.attribut)?attribute[quelle.attribut]:null):wetter?attribute.temperature:klima?attribute[attribut]:datensatz.state;
  const einheit=explizit?quelle.einheit:wetter?attribute.temperature_unit:klima?(attribute.temperature_unit??attribute.unit_of_measurement??temperaturEinheit):attribute.unit_of_measurement;
  const zahl=typeof rohwert==='number'?rohwert:typeof rohwert==='string'&&/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(rohwert.trim())?Number(rohwert):NaN;
  if(!Number.isFinite(zahl))return ergebnis('invalid','Messwert fehlt oder ist keine Zahl',null,'daten');
  if(art==='humidity')return einheit==='%'&&zahl>=0&&zahl<=100?ergebnis('valid','Verfügbar',zahl):ergebnis('invalid','Luftfeuchte außerhalb 0…100 % oder falsche Einheit',null,'daten');
  let celsius;
  if(['°F','F','fahrenheit'].includes(einheit))celsius=(zahl-32)*5/9;
  else if(['°C','C','celsius'].includes(einheit))celsius=zahl;
  else return ergebnis('invalid','Temperatureinheit fehlt oder ist unplausibel',null,'daten');
  if(celsius< -80||celsius>80)return ergebnis('invalid','Temperatur außerhalb −80…80 °C',null,'daten');
  return ergebnis('valid','Verfügbar',celsius);
 }
 return Object.freeze({lesen,entitaetGueltig,projektQuellenValidieren,zeitstempel,liveZeitfehler,zukunftstoleranzMs,zeitfehlerText});
})();

/* One contact state and polarity contract for classic, Studio and recorder readings. */
const KontaktMessquelle=(()=>{
 function polaritaetGueltig(eintrag,entitaet){
  return typeof entitaet==='string'&&/^binary_sensor\.[a-z0-9_]+$/.test(entitaet)&&!!eintrag&&typeof eintrag==='object'&&!Array.isArray(eintrag)&&Object.keys(eintrag).sort().join(',')==='entitaet,invertiert'&&eintrag.entitaet===entitaet&&eintrag.invertiert===true;
 }
 function polaritaetAnwenden(offen,invertiert=false){return typeof offen==='boolean'?offen!==(invertiert===true):null;}
 function offen(zustand,invertiert=false){return polaritaetAnwenden(zustand==='on'?true:zustand==='off'?false:null,invertiert);}
 return Object.freeze({polaritaetGueltig,polaritaetAnwenden,offen});
})();

/* Kanonische Richtungsquelle einer Lüftung. Keine HA-, DOM- oder Speicherabhängigkeit. */
const LueftungsMessquelle=(()=>{
 function richtung(gebunden,messwert,manuelleRichtung=null){
  const wert=gebunden?messwert:manuelleRichtung;
  return {direction:['supply','exhaust'].includes(wert)?wert:null,directionStatus:['supply','exhaust'].includes(wert)?'valid':gebunden?'invalid':'unbound'};
 }
 return Object.freeze({richtung});
})();

/* C20: shared read-only, whitelisted HA readings. No HA services or storage. */
const LiveData=(()=>{
 const domains={temperature:['sensor','climate'],outsideTemperature:['sensor','climate','weather'],humidity:['sensor'],contact:['binary_sensor'],running:['fan','switch','binary_sensor'],direction:['sensor']};
 const validEntity=(id,k)=>['temperature','outsideTemperature','humidity'].includes(k)?ThermischeMessquelle.entitaetGueltig(id,k):typeof id==='string'&&id.length<=255&&/^[a-z_]+\.[a-z0-9_]+$/.test(id)&&domains[k]?.includes(id.split('.')[0])&&!id.startsWith('sensor.thermobuilder_');
 const invalid=(reason,pruefgrund='daten')=>({status:'invalid',reason,value:null,pruefgrund}),unbound=()=>({status:'unbound',reason:'Nicht verknüpft',value:null}),valid=(value,at)=>({status:'valid',reason:'Verfügbar',value,at});
 function read(hass,id,kind,attribute,quelle=null,jetzt=Date.now()){
   const verbunden=hass?.connected!==false&&hass?.connection?.connected!==false,roh=hass?.states?.[id],zeitfehler=ThermischeMessquelle.liveZeitfehler(roh,jetzt);
   if(['temperature','outsideTemperature','humidity'].includes(kind)){const datensatz=zeitfehler?{state:'unavailable',zeitfehler:true}:roh,lesung=ThermischeMessquelle.lesen(id,datensatz,hass?.config?.unit_system?.temperature,{art:kind,attribut:attribute||'current_temperature',quelle,verbunden});const zeit=ThermischeMessquelle.zeitstempel(roh?.last_updated??roh?.last_changed);return lesung.status==='valid'?valid(lesung.value,Number.isFinite(zeit)?zeit:undefined):lesung;}
   if(!id)return unbound();
   if(!validEntity(id,kind))return invalid('Unpassender Entitätstyp');
   if(hass?.connected===false||hass?.connection?.connected===false)return invalid('HA-Verbindung unterbrochen','verbindung');
   const s=roh;if(!s)return invalid('Entität nicht vorhanden','verbindung');if(zeitfehler)return invalid(ThermischeMessquelle.zeitfehlerText);
   if(['unavailable','unknown'].includes(s.state))return invalid(s.state==='unavailable'?'Offline / unavailable':'Zustand unbekannt','verbindung');
   const raw=s.state;
   const stamp=Date.parse(s.last_updated||s.last_changed||'');const at=Number.isFinite(stamp)?stamp:undefined;
   if(kind==='contact'||kind==='running'){const offen=KontaktMessquelle.offen(raw);return offen!==null?valid(offen,at):invalid('Erwartet on/off');}
   if(kind==='direction')return ['supply','exhaust'].includes(raw)?valid(raw,at):invalid('Erwartet supply/exhaust');
   return invalid('Unpassender Messtyp');
 }
 function mapping(m){
   return {outsideSensor:m?.outsideSensor||'',rooms:[...(m?.rooms||[]).map(r=>({id:r.id,sensor:r.sensor,thermostat:r.thermostat,targetSensor:r.targetSensor,humiditySensor:r.humiditySensor})),...(m?.thermalZones||[]).filter(z=>z.mode==='sensor').map(z=>({id:z.id,sensor:z.sensor,profilUnabhaengig:true}))],components:(m?.components||[]).filter(c=>['window','balcony','door','ventilation'].includes(c.type)).map(c=>({id:c.id,type:c.type,contactSensor:c.contactSensor,...(c.panes?.some(p=>p.leaf)?{panes:c.panes.filter(p=>p.leaf).map(p=>({leaf:{id:p.leaf.id,contactSensor:p.leaf.contactSensor}}))}:{}),ventStatus:c.ventStatus,ventDirectionSensor:c.ventDirectionSensor,ventDirection:c.ventDirection,ventTempSensor:c.ventTempSensor}))};
 }
 const keyOk=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(id)&&!['__proto__','constructor','prototype'].includes(id);
 function mappedIds(m){
   // This compact mapping has the same explicit fields as collect(). Metadata
   // such as room IDs, labels and fixed ventilation directions is not a role.
   const ids=new Set(),add=(id,k)=>{if(validEntity(id,k))ids.add(id);};
   add(m?.outsideSensor,'outsideTemperature');
   for(const r of m?.rooms??[]){if(!keyOk(r?.id))continue;add(r.sensor,'temperature');add(r.thermostat,'temperature');add(r.targetSensor,'temperature');add(r.humiditySensor,'humidity');}
   for(const c of m?.components??[]){if(!keyOk(c?.id))continue;
     if(['window','balcony','door'].includes(c.type)){add(c.contactSensor,'contact');for(const p of c.panes??[])if(p.leaf&&keyOk(p.leaf.id))add(p.leaf.contactSensor,'contact');}
     else if(c.type==='ventilation'){add(c.ventStatus,'running');add(c.ventDirectionSensor,'direction');add(c.ventTempSensor,'temperature');}
   }
   return ids;
 }
 function collect(hass,m,kontaktProfil={},diagnosen={},zugeordneteEntitaeten=null){
   const jetzt=Date.now(),lesen=(id,kind,attribut,quelle)=>read(hass,id,kind,attribut,quelle,jetzt);
   // A null binding profile means the explicit attribute source is not known
   // yet. Only roles covered by the profile need to wait; outside temperature,
   // thermal-reference zones and the implicit climate target have no such override.
   const profilLesen=(id,kind,attribut,quelle,unabhaengig=false)=>id&&kontaktProfil===null&&!unabhaengig?{status:'pending',reason:'Sensorprofil wird geladen',value:null}:lesen(id,kind,attribut,quelle);
   const data={outside:null,temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null),components:Object.create(null),status:{outside:null,rooms:Object.create(null)},sampleTimes:{temps:Object.create(null),thermostats:Object.create(null),targets:Object.create(null),humidity:Object.create(null)}};
   const erwartung=kontaktProfil?.expectationMode==='optional'?{expectationMode:'optional',expectedSensors:kontaktProfil.expectedSensors??[]}:{notIntended:kontaktProfil?.notIntended??[]};data.sensorErwartungen=erwartung;
   const optional=schluessel=>erwartung.expectationMode==='optional'?!erwartung.expectedSensors.includes(schluessel):erwartung.notIntended.includes(schluessel);
   const out=lesen(m?.outsideSensor,'outsideTemperature');data.outside=out.value;data.status.outside=out;
   for(const r of (Array.isArray(m?.rooms)?m.rooms.slice(0,200):[])){
     if(!keyOk(r?.id))continue;
     const quelle=feld=>kontaktProfil?.measurementSources?.['room|'+r.id+'|'+feld];
     const readings={temps:profilLesen(r.sensor,'temperature',undefined,quelle('sensor'),r.profilUnabhaengig===true),thermostats:profilLesen(r.thermostat,'temperature',undefined,quelle('thermostat')),targets:r.targetSensor?profilLesen(r.targetSensor,'temperature','temperature',quelle('targetSensor')):r.thermostat?.startsWith?.('climate.')?lesen(r.thermostat,'temperature','temperature'):unbound(),humidity:profilLesen(r.humiditySensor,'humidity',undefined,quelle('humiditySensor'))};
     for(const [k,field] of [['temps','sensor'],['thermostats','thermostat'],['targets','targetSensor'],['humidity','humiditySensor']])if(readings[k].status==='unbound'&&optional('room|'+r.id+'|'+field))readings[k]={...readings[k],reason:'Nicht vorgesehen',deviceAlert:'not-intended'};
     data.status.rooms[r.id]=readings;
     for(const [k,v] of Object.entries(readings)){data[k][r.id]=v.value;if(v.at!==undefined)data.sampleTimes[k][r.id]=v.at;}
   }
   for(const c of (Array.isArray(m?.components)?m.components.slice(0,800):[])){
     if(!keyOk(c?.id))continue;
     if(['window','balcony','door'].includes(c.type)){if(kontaktProfil===null){data.components[c.id]={status:'pending',reason:'Sensorprofil wird geladen'};continue;}const kontaktLesen=(entity,field)=>{const v=lesen(entity,'contact'),record=kontaktProfil?.contactPolarities?.['component|'+c.id+'|'+field];return v.status==='valid'&&KontaktMessquelle.polaritaetGueltig(record,entity)?{...v,value:KontaktMessquelle.polaritaetAnwenden(v.value,true)}:v;};const q=kontaktLesen(c.contactSensor,'contactSensor');const leaves=Object.fromEntries((c.panes??[]).filter(p=>p.leaf&&keyOk(p.leaf.id)).map(p=>{const v=kontaktLesen(p.leaf.contactSensor,'leaf:'+p.leaf.id);return [p.leaf.id,{status:v.status,open:v.status==='valid'?v.value:null,...(v.pruefgrund?{pruefgrund:v.pruefgrund,reason:v.reason}:{})}];}));data.components[c.id]={status:q.status,reason:q.reason,...(q.pruefgrund?{pruefgrund:q.pruefgrund}:{}),open:q.status==='valid'?q.value:undefined,...(Object.keys(leaves).length?{leaves}:{})};}
     else if(c.type==='ventilation'){
       const run=lesen(c.ventStatus,'running'),richtung=LueftungsMessquelle.richtung(!!c.ventDirectionSensor,c.ventDirectionSensor?lesen(c.ventDirectionSensor,'direction').value:null,c.ventDirection),temp=profilLesen(c.ventTempSensor,'temperature',undefined,kontaktProfil?.measurementSources?.['component|'+c.id+'|ventTempSensor']);
       const lufttemperatur=temp.status==='valid'&&temp.value< -50?invalid('Lufttemperatur außerhalb −50…80 °C'):temp;
       data.components[c.id]={status:run.status,reason:run.status==='valid'?'Betrieb verfügbar':run.reason,...(run.pruefgrund?{pruefgrund:run.pruefgrund}:{}),running:run.status==='valid'?run.value:undefined,...richtung,temperature:lufttemperatur.value,tempStatus:lufttemperatur.status};
     }
   }
   const zugeordnet=Object.fromEntries((Object.keys(diagnosen).length?[...(zugeordneteEntitaeten??mappedIds(m))]:[]).filter(id=>Array.isArray(diagnosen?.[id])&&diagnosen[id].length).map(id=>[id,diagnosen[id]]));if(Object.keys(zugeordnet).length)data.geraeteDiagnosen=zugeordnet;
   return data;
 }
 function candidates(hass){
   if(hass?.user?.is_admin!==true)return [];
   return Object.entries(hass.states||{}).filter(([id])=>Object.keys(domains).some(k=>validEntity(id,k))).sort(([a],[b])=>Number(b.startsWith('weather.'))-Number(a.startsWith('weather.'))).slice(0,4000).map(([id,s])=>({id,name:String(s?.attributes?.friendly_name||id).slice(0,120),unit:String((id.startsWith('weather.')?s?.attributes?.temperature_unit:s?.attributes?.unit_of_measurement)||'').slice(0,10),deviceClass:String(s?.attributes?.device_class||'').slice(0,40)}));
 }
 const assertMapping=ThermischeMessquelle.projektQuellenValidieren;
 function statusMarkup(s,label,esc){
   const status=s?.status??'unbound',color=status==='pending'||s?.deviceAlert==='not-intended'?'#8799a6':s?.deviceAlert==='warning'||s?.pruefgrund==='daten'?'#ffd16a':['invalid','unbound'].includes(status)?'#ff5368':'#7cdbad';
   return '<span style="color:'+color+'" title="'+esc(s?.reason||'Nicht verknüpft')+'">'+esc(label)+': '+esc(s?.reason||'Nicht verknüpft')+'</span>';
 }
 function roomStatus(live,r,esc){
   const s=live?.status?.rooms?.[r.id]||{};
   return [statusMarkup(live?.status?.outside,'Außen',esc),statusMarkup(s.temps,'Raum-Ist',esc),statusMarkup(s.thermostats,'Thermostat-Ist',esc),statusMarkup(s.targets,'Soll',esc),statusMarkup(s.humidity,'Feuchte',esc)].join(' · ');
 }
 return {validEntity,read,mapping,mappedIds,collect,candidates,assertMapping,statusMarkup,roomStatus};
})();
/* C24: read-only, session-local temperature history. No network, persistence, or commands. */
const LiveTrends=(()=>{
 const MIN=60000,HOUR=60*MIN;
 const number=(n,lo,hi)=>typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi;
 const stamp=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:typeof v==='string'&&v.trim()&&Number.isFinite(Date.parse(v))?Date.parse(v):null;
 const own=(obj,key)=>obj&&typeof obj==='object'&&Object.hasOwn(obj,key)?obj[key]:undefined;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
 const signed=(n,d=1)=>(n>0?'+':'')+fmt(n,d);
 const fields=['temps','thermostats','targets','humidity'], limits={temps:[-30,65],thermostats:[-30,65],targets:[-50,65],humidity:[0,100]};
 const names={temps:'Raumfühler',thermostats:'Thermostat',targets:'Sollwert',humidity:'Luftfeuchte'};
 const bound=(x,lo,hi,def)=>Number.isFinite(x)?Math.max(lo,Math.min(hi,Math.floor(x))):def;
 function create(options={}){
  const maxRooms=bound(options.maxRooms,1,100,100),maxPoints=bound(options.maxPoints,5,480,240),interval=bound(options.intervalMs,1000,5*MIN,MIN),maxAge=bound(options.maxAgeMs,MIN,24*HOUR,4*HOUR),stale=bound(options.staleMs,MIN,2*HOUR,30*MIN),gap=bound(options.gapMs,MIN,30*MIN,10*MIN),forecastWindow=HOUR,forecastMinutes=20,pairSkew=10*MIN;
  const rooms=new Map();let lastNow=null;
  const state=()=>({current:null,points:[],segment:0,active:false});
  const newRoom=()=>Object.fromEntries(fields.map(k=>[k,state()]));
  function reset(){rooms.clear();lastNow=null;}
  function makePoint(live,key,id,now){
   const value=own(live[key],id);if(!number(value,...limits[key]))return null;
   const supplied=own(own(live.sampleTimes,key),id);
   if(supplied!==undefined&&supplied!==null){
    const time=stamp(supplied);if(time===null||time>now+2*MIN||now-time>stale)return null;
    return {value,time,timed:true};
   }
   const observed=stamp(live.observedAt)??now;if(observed>now+2*MIN||now-observed>stale)return null;
   return {value,time:observed,timed:false};
  }
  function fresh(point,now){return !!point&&point.time<=now+2*MIN&&now-point.time<=stale;}
  function trim(s,now){while(s.points.length&&(s.points[0].time<now-maxAge||s.points.length>maxPoints))s.points.shift();}
  function update(s,next,key,now){
   const previous=s.current;
   if(s.active&&!fresh(previous,now)){s.segment++;s.active=false;}
   if(!next){if(s.active)s.segment++;s.active=false;s.current=null;trim(s,now);return !!previous;}
   // Delayed/reordered state events must not overwrite more recent known states.
   if(previous?.timed&&next.timed&&next.time<previous.time){trim(s,now);return false;}
   // A changing sensor binding is cleared by the embedding via reset().
   // Unknown timestamp updates are observation-only; don't mix histories into a forecast.
   if(s.active&&previous?.timed!==next.timed)s.segment++;
   s.current=next;s.active=true;
   let changed=!previous||previous.value!==next.value||previous.time!==next.time||previous.timed!==next.timed;
   if(key==='temps'||key==='thermostats'){
    const last=s.points.at(-1),delta=last?next.time-last.time:Infinity;
    if(last&&delta<0){trim(s,now);return changed;}
    const newSegment=!last||last.segment!==s.segment||delta>gap;
    // Explicit independent HA states can confirm a stable value. Observation-only
    // identical readings never manufacture a point from unrelated HA state updates.
    const distinct=!last||(next.timed?next.time>last.time:Math.abs(next.value-last.value)>=.05);
    if((newSegment||delta>=interval)&&distinct){
     if(last&&delta>gap&&last.segment===s.segment)s.segment++;
     s.points.push({...next,segment:s.segment});changed=true;
    }
   }
   trim(s,now);return changed;
  }
  function sample(live={},now=Date.now()){
   if(!live||typeof live!=='object'||!number(now,0,Number.MAX_SAFE_INTEGER))return false;
   if(lastNow!==null&&now<lastNow){reset();}
   lastNow=now;
   // All four maps are full snapshots. Existing rooms absent from a snapshot become unavailable.
   const ids=new Set();
   for(const k of fields){const map=live[k];if(map&&typeof map==='object')for(const id of Object.keys(map)){if(/^[A-Za-z0-9_-]{1,100}$/.test(id))ids.add(id);if(ids.size>=maxRooms)break;}}
   const nextIds=[...ids].slice(0,maxRooms),selected=new Set(nextIds);
   let changed=false;
   for(const [id,r] of rooms)if(!selected.has(id)){
    for(const k of fields)changed=update(r[k],null,k,now)||changed;
    if(!r.temps.points.length&&!r.thermostats.points.length)rooms.delete(id);
   }
   for(const id of nextIds){
    if(!rooms.has(id)){
     while(rooms.size>=maxRooms){const removable=[...rooms.keys()].find(k=>!selected.has(k))??rooms.keys().next().value;rooms.delete(removable);}
     rooms.set(id,newRoom());changed=true;
    }
    const r=rooms.get(id);for(const k of fields)changed=update(r[k],makePoint(live,k,id,now),k,now)||changed;
   }
   return changed;
  }
  function regression(room,now){
   const s=room.temps,p=s.points.filter(x=>x.time>=now-forecastWindow&&x.segment===s.segment);
   const fail=reason=>({available:false,reason});
   if(!fresh(s.current,now))return fail('Kein aktueller Raumtemperaturwert.');
   if(!s.current.timed)return fail('Sensorzeit unbekannt; keine zeitlich belastbare Extrapolation.');
   if(p.length<5||p.at(-1).time-p[0].time<20*MIN)return fail('Mindestens fünf Messpunkte über mindestens 20 Minuten nötig.');
   const end=p.at(-1);if(now-end.time>gap||p.some(x=>!x.timed))return fail('Messreihe nicht aktuell oder unvollständig.');
   if(Math.abs(s.current.value-end.value)>.35)return fail('Neuer Messwert weicht vom bisherigen Verlauf ab; weitere Messpunkte abwarten.');
   for(let i=1;i<p.length;i++){
    const dt=p[i].time-p[i-1].time;
    if(dt<=0||dt>gap)return fail('Messlücke in der Reihe.');
    if(Math.abs(p[i].value-p[i-1].value)>1.5)return fail('Auffälliger Temperatursprung; keine Extrapolation.');
   }
   const x=p.map(a=>(a.time-end.time)/HOUR),y=p.map(a=>a.value);
   const xm=x.reduce((s,n)=>s+n,0)/x.length,ym=y.reduce((s,n)=>s+n,0)/y.length,den=x.reduce((s,n)=>s+(n-xm)**2,0);
   if(!(den>1e-8))return fail('Messzeitpunkte zu dicht.');
   const slope=x.reduce((s,n,i)=>s+(n-xm)*(y[i]-ym),0)/den,intercept=ym-slope*xm;
   const maxResidual=Math.max(...x.map((n,i)=>Math.abs(y[i]-intercept-slope*n)));
   if(!Number.isFinite(slope)||Math.abs(slope)>3||maxResidual>.35)return fail('Uneinheitlicher Verlauf; keine Extrapolation.');
   const forecast=intercept+slope*forecastMinutes/60;
   if(!number(forecast,...limits.temps))return fail('Extrapolation außerhalb plausibler Grenzen.');
   return {available:true,slope,forecast,horizonMin:forecastMinutes,lastTime:end.time,samples:p.length,spanMin:(end.time-p[0].time)/MIN,maxResidual};
  }
  function summary(roomId,now=Date.now()){
   const r=rooms.get(roomId);if(!r)return {values:{},roomPoints:[],thermostatPoints:[],discrepancy:{reason:'Noch keine gültigen Live-Daten.'},trend:{available:false,reason:'Noch keine Messreihe.'}};
   const values={};
   for(const k of fields){const p=r[k].current;if(fresh(p,now))values[k]={...p};}
   const a=values.temps,b=values.thermostats;
   let discrepancy={reason:'Beide Temperaturfühler müssen gültige Werte liefern.'};
   if(a&&b){
    if(a.timed&&b.timed&&Math.abs(a.time-b.time)>pairSkew)discrepancy={reason:'Temperaturwerte sind zeitlich zu weit auseinander (mehr als 10 Min.).'};
    else discrepancy={delta:b.value-a.value,observedOnly:!a.timed||!b.timed};
   }
   const points=k=>r[k].points.filter(p=>p.time>=now-maxAge).map(p=>({...p}));
   return {values,roomPoints:points('temps'),thermostatPoints:points('thermostats'),discrepancy,trend:regression(r,now)};
  }
  function chart(a,b){
   const p=[...a,...b];if(!p.length)return '<p style="font-size:.86em">Noch keine aufgezeichneten Temperaturwerte.</p>';
   const w=340,h=140,left=42,right=12,top=9,bottom=22,first=Math.min(...p.map(v=>v.time)),last=Math.max(...p.map(v=>v.time)),duration=Math.max(MIN,last-first);
   const rawMin=Math.min(...p.map(v=>v.value)),rawMax=Math.max(...p.map(v=>v.value)),lo=Math.floor((rawMin-.15)*2)/2,hi=Math.max(lo+.5,Math.ceil((rawMax+.15)*2)/2);
   const px=t=>left+(t-first)/duration*(w-left-right),py=v=>top+(hi-v)/(hi-lo)*(h-top-bottom),n=x=>Number(x.toFixed(2));
   const ticks=[lo,(lo+hi)/2,hi].map(v=>'<line x1="'+left+'" y1="'+n(py(v))+'" x2="'+(w-right)+'" y2="'+n(py(v))+'" stroke="#8fa3ad" stroke-opacity=".35" stroke-width=".7"/><text x="'+(left-6)+'" y="'+n(py(v)+3)+'" fill="currentColor" text-anchor="end" font-size="9">'+esc(fmt(v))+'°</text>').join('');
   function series(data,color){
    let out='',prev=null;
    for(const q of data){
     if(prev&&q.segment===prev.segment&&q.time-prev.time<=gap&&q.time>prev.time)out+='<line x1="'+n(px(prev.time))+'" y1="'+n(py(prev.value))+'" x2="'+n(px(q.time))+'" y2="'+n(py(q.value))+'" stroke="'+color+'" stroke-width="1.7"/>';
     out+='<circle cx="'+n(px(q.time))+'" cy="'+n(py(q.value))+'" r="1.7" fill="'+color+'"><title>'+esc(fmt(q.value,2)+' °C · '+new Date(q.time).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}))+'</title></circle>';prev=q;
    }
    return out;
   }
   const time=t=>esc(new Date(t).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}));
   return '<svg role="img" aria-label="Temperaturverlauf dieser Sitzung" class="live-trend-chart" viewBox="0 0 '+w+' '+h+'" style="display:block;width:100%;height:auto;max-height:180px;background:transparent;color:inherit"><title>Temperaturverlauf – Messpunkte, keine interpolierten Daten über Messlücken</title>'+ticks+series(a,'#1698ae')+series(b,'#df8b29')+'<text x="'+left+'" y="'+(h-5)+'" fill="currentColor" font-size="9">'+time(first)+'</text>'+(last>first?'<text x="'+(w-right)+'" y="'+(h-5)+'" fill="currentColor" text-anchor="end" font-size="9">'+time(last)+'</text>':'')+'</svg><div style="font-size:.8em"><span style="color:#1698ae">●</span> Raumfühler &nbsp; <span style="color:#df8b29">●</span> Thermostat</div>';
  }
  function markup(roomId,now=Date.now()){
   const s=summary(roomId,now),values=s.values;
   const age=v=>!v?'nicht verfügbar':!v.timed?'beobachtet; Sensorzeit unbekannt':new Date(v.time).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})+' · vor '+Math.max(0,Math.floor((now-v.time)/MIN))+' Min. (HA-Zustand)';
   const reading=(k,unit)=>'<div>'+names[k]+': <b>'+esc(values[k]?fmt(values[k].value,1)+' '+unit:'–')+'</b><br><span style="font-size:.78em;opacity:.8">'+esc(age(values[k]))+'</span></div>';
   const d=s.discrepancy,tr=s.trend,gapInfo=s.roomPoints.some((q,i,a)=>i>0&&(q.segment!==a[i-1].segment||q.time-a[i-1].time>gap));
   return '<section class="live-trends" aria-label="Live-Temperaturverlauf" style="border-top:1px solid currentColor;padding-top:.7em;margin-top:.7em"><strong>Temperaturverlauf (nur diese Sitzung)</strong><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:.5em;margin:.6em 0">'+reading('temps','°C')+reading('thermostats','°C')+reading('targets','°C')+reading('humidity','%')+'</div>'+
    '<div style="font-size:.9em"><b>Abweichung Thermostat − Raumfühler:</b> '+(Number.isFinite(d.delta)?esc(signed(d.delta,2)+' K')+(d.observedOnly?' (Sensorzeit unbekannt)':'')+(Math.abs(d.delta)>=1?'<br>Deutliche Abweichung: Sensorlage, Messzeiten und Messwert prüfen. Keine automatische Kalibrierung.':''):esc(d.reason))+'</div>'+
    chart(s.roomPoints,s.thermostatPoints)+(gapInfo?'<p style="font-size:.8em">Messlücken werden nicht verbunden.</p>':'')+
    '<div style="font-size:.9em;margin:.5em 0"><b>Raumtemperaturtrend:</b> '+(tr.available?esc(signed(tr.slope,2)+' K/h; '+(Math.abs(tr.slope)<.1?'annähernd konstant':tr.slope>0?'steigend':'fallend'))+'<br>Lineare Fortsetzung 20 Min. nach letzter Messung: <b>'+esc(fmt(tr.forecast,1)+' °C')+'</b><br><span style="font-size:.82em">Aus '+tr.samples+' Messpunkten über '+Math.round(tr.spanMin)+' Min. Nur bei unveränderten Bedingungen.</span>':esc(tr.reason))+'</div><p style="font-size:.8em;opacity:.85">Momentane Tendenz aus gültigen HA-Zuständen; Zustandszeit kann von der physischen Messzeit abweichen. Keine bauphysikalische Vorhersage. Heizung, Lüftung, Wetter und interne Gewinne können sich ändern. Keine Übertragung, Speicherung oder Steuerbefehle; Verlauf endet beim Neuladen.</p></section>';
  }
  return {sample,summary,markup,reset};
 }
 return {create};
})();
const THERMOPLAN_MODEL=null;
/* ThermoBuilder Home Assistant cards — read-only, native or portable export. */
class ThermoplanCard extends HTMLElement {
 constructor(){
  super();this.attachShadow({mode:'open'});this._native=THERMOPLAN_MODEL===null;this._thermal=false;
  this._yaw=-.65;this._pitch=.65;this._appearance='neon';this._heat=false;this._cut=false;this._interiorMode='auto';this._zoom=1;this._pan=[0,0];this._focus=null;
  this._startPerspektiveAngewendet=false;this._projectId=null;this._studioDeckkraft=null;this._signature='';this._revision=null;this._generation=0;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._warnungsRegistry=[];this._warnungsRegistryAt=0;this._liveData={};this._previousLive=null;
  this._feed=[];this._events=null;this._feedAnsichtZuletzt=null;this._pointers=new Map();this._raf=null;this._gestureFrame=null;this._scene=null;
 }
 connectedCallback(){this._connected=true;this._webglRetried=false;clearInterval(this._timer);if(this._native){this._loadModel();this._timer=setInterval(()=>this._loadModel(),60000);}this._refresh(true);}
 disconnectedCallback(){this._warnungsLeser=null;if(this._renderer){try{this._resume3DView=this._renderer.getView();}catch(e){}}this._dispose3D();this._shell=null;this._connected=false;this._generation++;clearInterval(this._timer);this._loading=false;this._stopAnimation();this._pointers.clear();}
 setConfig(config){this._startPerspektiveAngewendet=false;this._dispose3D();this._resume3DView=null;this._webglRetried=false;this._config=config||{};this._appearance=this._config.appearance==='architectural'?'architectural':'neon';if(!this._native){this._model=JSON.parse(JSON.stringify(THERMOPLAN_MODEL));this._startPerspektiveAnwenden();this._room=this._model.rooms[0]?.id;this._events=null;this._feed=[];}this._signature='';this._shell=null;this._refresh(true);if(this._native&&this._connected)this._loadModel();}
 set hass(hass){
  const previousUser=this._hass?.user?.id;this._hass=hass;
  if(this._native&&(!hass?.user?.is_admin||(previousUser&&previousUser!==hass.user.id))){this._generation++;this._loading=false;this._clearModel();this._error='Administrator-Anmeldung erforderlich.';}
  if(this._native&&!this._model&&this._connected&&hass?.user?.is_admin&&Date.now()-(this._lastLoad||0)>5000)this._loadModel();
  this._refresh();
 }
 _clearModel(){this._warnungsLeser=null;this._startPerspektiveAngewendet=false;this._projectId=null;this._studioDeckkraft=null;this._dispose3D();this._resume3DView=null;this._model=null;this._modellKontextCache=null;this._waermeCache=null;this._result=null;this._normWaermeCache=null;this._schaetzCache=null;this._waermestromSchaetzungen=null;this._szenenModell=null;this._szenenDaten=null;this._revision=null;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._warnungsRegistry=[];this._warnungsRegistryAt=0;this._events=null;this._feed=[];this._feedAnsichtZuletzt=null;this._liveData={};this._previousLive=null;this._signature='';this._room=null;this._focus=null;this._zoom=1;this._pan=[0,0];this._cut=false;this._interiorMode='auto';this._pointers.clear();this._stopAnimation();this._shell=null;this._scene=null;}
 _startPerspektiveAnwenden(profil){if(this._startPerspektiveAngewendet||!this._model)return;this._startPerspektiveAngewendet=true;let p=Core.startPerspektiveStandard;try{p=Core.startPerspektiveAusQuelle(this._native,profil,this._native?null:localStorage);}catch{}const k=Core.startPerspektiveKamera(p,this._model.northAzimuthDegrees);this._yaw=k.yaw;this._pitch=k.pitch;}

 _loadSensorExpectations(){return import("/thermobuilder-assets/studio/room-bindings.mjs?v=1.2.9");}
 async _loadModel(){
  if(!this._native||!this._connected||!this._hass?.user?.is_admin||this._loading)return;
  this._lastLoad=Date.now();this._loading=true;const generation=++this._generation,user=this._hass.user.id;
  try{
   const response=await this._hass.callWS({type:'thermobuilder/get_model'});
   if(generation!==this._generation||!this._connected||!this._hass?.user?.is_admin||user!==this._hass.user.id)return;
   if(!response?.model){this._clearModel();this._error='Noch kein Projekt gespeichert. Öffne ThermoBuilder und speichere dein Modell in HA.';this._render();return;}
   const projekt=typeof response.project_id==='string'&&response.project_id?response.project_id:null;
   // Known project identities must never share view state; legacy responses without
   // an identity may only retain state on compatible geometry.
   if(this._model&&projekt!==this._projectId)this._clearModel();
   this._projectId=projekt;
   const profil=Number.isSafeInteger(response.view_profile?.revision)&&response.view_profile.revision>=0?response.view_profile:null;
   const darstellung=profil?.studioDisplay,deckkraft=(wert,standard)=>Number.isInteger(wert)&&wert>=10&&wert<=100&&wert%10===0?wert:standard,neu={wallOpacity:deckkraft(darstellung?.wallOpacity,20),doorOpacity:deckkraft(darstellung?.doorOpacity,30)},ansichtGeaendert=JSON.stringify(neu)!==JSON.stringify(this._studioDeckkraft);this._studioDeckkraft=neu;
   if(this._revision!==response.revision||!this._model){
    // Compare canonical geometry only when a model revision arrives, never for
    // individual sensor snapshots. A rename or thermal edit is not a new camera.
    const geometrieKompatibel=this._model&&Core.geometrySignature(this._model)===Core.geometrySignature(response.model)&&JSON.stringify(Core.modelBounds(this._model))===JSON.stringify(Core.modelBounds(response.model));
    const fokusVorhanden=!this._focus||response.model.rooms.some(raum=>raum.id===this._focus);
    if(!geometrieKompatibel||!fokusVorhanden){this._stopAnimation();this._pointers.clear();this._resume3DView=null;this._focus=null;this._zoom=1;this._pan=[0,0];this._needs3DFit=true;}
    this._modellKontextCache=null;this._waermeCache=null;this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._model=response.model;this._startPerspektiveAnwenden(response.view_profile);this._revision=response.revision;this._room=this._model.rooms.some(r=>r.id===this._room)?this._room:this._model.rooms[0]?.id;this._signature='';this._events=null;this._feed=[];this._previousLive=null;this._liveData={};this._error=null;this._refresh(true);
   }else if(ansichtGeaendert)this._refresh(true);
   // Identical optional/required sensor semantics to the full Studio. Do not flag unbound objects while the profile is unknown.
   try{
    const [profil,regeln]=await Promise.all([this._hass.callWS({type:'thermobuilder/get_studio_bindings'}),this._loadSensorExpectations()]);
    if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;
    if(profil?.model_revision!==response.revision||!Number.isSafeInteger(profil.profile_revision))throw Error('Profile revision mismatch');
    const notIntended=regeln.effektiveNichtVorgesehen(this._model,profil.bindings??regeln.sensorVorgabenOptional());
    if(!this._profileReady||this._profileRevision!==profil.profile_revision||JSON.stringify(notIntended)!==JSON.stringify(this._notIntended)){
      const nextKontakt=profil.bindings??{};if(JSON.stringify(this._kontaktProfil?.contactPolarities??{})!==JSON.stringify(nextKontakt.contactPolarities??{}))this._events=null;this._kontaktProfil=nextKontakt;this._profileReady=true;this._profileRevision=profil.profile_revision;this._notIntended=notIntended;this._refresh(true);
    }
    if(Date.now()-(this._warnungsRegistryAt||0)>300000){this._warnungsRegistryAt=Date.now();try{const regeln=await import('/thermobuilder-assets/studio/statusmeldungen.mjs?v=1.2.9');if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;this._warnungsRegeln=regeln;this._refresh(true);const registry=await this._hass.callWS({type:'config/entity_registry/list'});if(generation!==this._generation||!this._connected||this._hass?.user?.is_admin!==true||user!==this._hass.user.id)return;this._warnungsRegistry=Array.isArray(registry)?registry:[];this._refresh(true);}catch{/* old or unavailable HA registry: no invented diagnostics */}}
   }catch(error){if(generation===this._generation&&this._profileReady){this._profileReady=false;this._kontaktProfil=null;this._profileRevision=null;this._notIntended=[];this._refresh(true);}}
  }catch(error){if(generation===this._generation){this._clearModel();this._error='HA-Modell nicht verfügbar. Bitte Integrationsstatus prüfen.';this._render();}}
  finally{if(generation===this._generation)this._loading=false;}
 }
 // The model is replaced on a new HA revision, never edited by the read-only card.
 // Keep only model-bound projections; every actual measurement still comes from the current snapshot.
 _modellKontext(){
  if(this._modellKontextCache?.modell!==this._model){
   const mapping=LiveData.mapping(this._model),raumNachId=new Map(),bauteileNachRaum=new Map();
   for(const raum of this._model.rooms){raumNachId.set(raum.id,raum);bauteileNachRaum.set(raum.id,[]);}
   for(const bauteil of this._model.components)bauteileNachRaum.get(bauteil.room)?.push(bauteil);
   this._modellKontextCache={modell:this._model,mapping,entitaeten:LiveData.mappedIds(mapping),raumNachId,bauteileNachRaum,positionen:new Map()};
  }
  return this._modellKontextCache;
 }
 _refresh(force=false){
  if(!this._model){this._render();return;}
  // Model and state snapshots arrive independently. A missing first state snapshot is loading,
  // not a device outage. Preserve actual prior events without displaying stale measurements.
  const zustandsdatenFehlen=!this._hass?.states&&this._hass?.connected!==false&&this._hass?.connection?.connected!==false;
  if(zustandsdatenFehlen){if(force||this._signature!=='ha-zustandsdaten-warten'){this._signature='ha-zustandsdaten-warten';this._previousLive=this._liveData;this._liveData={status:{outside:{status:'pending',reason:'HA-Messdaten werden geladen'}}};this._render(true);}return;}
  const {mapping,entitaeten}=this._modellKontext();if(!this._warnungsLeser&&this._warnungsRegeln)this._warnungsLeser=this._warnungsRegeln.erstelleGeraeteDiagnoseLeser();
  const diag=this._warnungsLeser?.(this._warnungsRegistry,this._hass?.states,entitaeten)??{},live=LiveData.collect(this._hass,mapping,this._native?(this._profileReady?this._kontaktProfil:null):{},diag,entitaeten),signature=JSON.stringify(live);
  if(force||signature!==this._signature){this._signature=signature;this._previousLive=this._liveData;this._liveData=live;if(!this._thermal)this._collectEvents();this._render(force);}
 }
 _live(){return this._liveData;}
 // Core.calc consumes only the model and these measured temperatures. Status,
 // humidity, targets, timestamps and camera updates cannot alter the heat balance.
 _waermeErgebnis(){
  const live=this._live(),schluessel=JSON.stringify({outside:live.outside,temps:live.temps,thermostats:live.thermostats});
  if(this._waermeCache?.modell!==this._model||this._waermeCache.schluessel!==schluessel){
   this._waermeCache={modell:this._model,schluessel,ergebnis:Core.calc(this._model,'live',live)};
  }
  return this._result=this._waermeCache.ergebnis;
 }
 _modellbedarf(res=this._waermeErgebnis()){
  const live=this._live(),bereit=(!this._native||this._profileReady)&&live.status?.outside?.status!=='pending';
  if(this._modellbedarfCache?.ergebnis!==res||this._modellbedarfCache.bereit!==bereit)this._modellbedarfCache={ergebnis:res,bereit,werte:Core.modellbedarfAnzeige(this._model,live,res,bereit)};
  return this._modellbedarfCache.werte;
 }
 _collectEvents(){
  const m=this._model,l=this._liveData,now=Date.now(),next=new Map(),initial=this._events===null,prev=this._events||new Map();
  const add=(id,room,label,kind,state,reason='',source='',pruefgrund=null)=>{if(state==='unbound')return;next.set(id,{room,label,kind,state,reason,source,pruefgrund});};
  add('outside',null,'Außentemperatur','sensor',l.status?.outside?.status||'unbound',l.status?.outside?.reason,m.outsideSensor??'',l.status?.outside?.pruefgrund);
  for(const r of m.rooms){const s=l.status?.rooms?.[r.id]||{};
   for(const [k,label] of [['temps','Raumtemperatur'],['thermostats','Thermostat'],['targets','Solltemperatur'],['humidity','Luftfeuchte']])if(s[k])add('room:'+r.id+':'+k,r.id,r.name+' · '+label,'sensor',s[k].status,s[k].reason,'',s[k].pruefgrund);
  }
  for(const c of m.components){const s=l.components?.[c.id],r=this._modellKontext().raumNachId.get(c.room),label=(r?.name?r.name+' · ':'')+(c.name||Core.types[c.type]?.label||c.type);if(Core.hasPaneLeaves(c)){for(const [i,p] of c.panes.entries()){if(!p.leaf?.contactSensor)continue;const q=Core.leafState(p,s?.leaves);if(q.status==='unknown')continue;const kind=p.leaf.role==='door'?'door':'window';add('leaf:'+c.id+':'+p.leaf.id,c.room,label+' · '+(kind==='door'?'Balkontür':'Flügel')+' '+(i+1),kind,q.status==='valid'?(q.open?'open':'closed'):'invalid',s?.leaves?.[p.leaf.id]?.reason,'',s?.leaves?.[p.leaf.id]?.pruefgrund);}continue;}if(!s||s.status==='unbound'||s.status==='pending')continue;
   if(s.status!=='valid')add('part:'+c.id,c.room,label,'device','invalid',s.reason,'',s.pruefgrund);
   else if(c.type==='ventilation')add('part:'+c.id,c.room,label,'vent',s.running?'running':'stopped');
   else add('part:'+c.id,c.room,label,c.type==='door'?'door':'window',s.open?'open':'closed');
  }
  for(const [id,x] of next){
   const old=prev.get(id);if(x.state==='pending')continue;if(old&&old.state===x.state&&old.kind===x.kind&&old.source===x.source&&old.reason===x.reason&&old.pruefgrund===x.pruefgrund)continue;
   let text='',severity='info',icon='mdi:information-outline';
   if(x.state==='invalid'&&x.pruefgrund==='daten'){text='Messdaten prüfen'+(x.reason?' · '+x.reason:'');severity='warning';icon='mdi:alert-outline';}
   else if(x.state==='invalid'){text=(id==='outside'?'HA-Entität nicht verfügbar':'Nicht verfügbar')+(x.reason?' · '+(id==='outside'&&x.reason==='Offline / unavailable'?'HA-Zustand: unavailable':x.reason):'');severity='error';icon='mdi:alert-circle-outline';}
   else if(old?.state==='invalid'&&x.state!=='invalid'){text=(old.pruefgrund==='daten'?'Messdaten wieder gültig':'Wieder verfügbar')+(x.state==='open'?' · geöffnet':x.state==='running'?' · läuft':x.state==='closed'?' · geschlossen':x.state==='stopped'?' · gestoppt':'');severity='success';icon='mdi:check-circle-outline';}
   else if(x.state==='open'){text=initial||!old?'Ist geöffnet':'Geöffnet';severity='warning';icon=x.kind==='door'?'mdi:door-open':'mdi:window-open-variant';}
   else if(x.state==='running'){text=initial||!old?'Läuft':'Gestartet';icon='mdi:fan';}
   else if(old&&x.state==='closed'){text='Geschlossen';severity='success';icon=x.kind==='door'?'mdi:door-closed':'mdi:window-closed-variant';}
   else if(old&&x.state==='stopped'){text='Gestoppt';icon='mdi:fan-off';}
   if(text)this._feed.unshift({id,room:x.room,label:x.label,text,severity,icon,at:now,initial:!old,state:x.state,source:x.source});
  }
  this._feed=this._feed.slice(0,20);this._events=next;
 }
 _szenenSignatur(live){
  // Room labels display availability and explicit warnings, not raw humidity,
  // target values or timestamps. Component states still fully determine motion.
  const status=Object.fromEntries(Object.entries(live.status?.rooms??{}).map(([id,rollen])=>[id,Object.fromEntries(Object.entries(rollen).map(([rolle,wert])=>[rolle,{status:wert?.status,reason:wert?.reason,pruefgrund:wert?.pruefgrund,deviceAlert:wert?.deviceAlert}]))]));
  return JSON.stringify({outside:live.outside,temps:live.temps,thermostats:live.thermostats,components:live.components,status,geraeteDiagnosen:live.geraeteDiagnosen,sensorErwartungen:live.sensorErwartungen});
 }
 _render(forceScene=false){
  const esc=Core.esc;
  if(!this._model){this._shell=null;this._scene=null;this.shadowRoot.innerHTML='<ha-card><div style="padding:18px"><b>ThermoBuilder</b><p>'+esc(this._error||'Warte auf Home Assistant …')+'</p>'+(this._native?'<button id="refresh-model">Modell neu laden</button>':'')+'</div></ha-card>';const b=this.shadowRoot.getElementById('refresh-model');if(b)b.onclick=()=>this._loadModel();return;}
  if(this._thermal){this._renderThermal();return;}
  if(this._shell!=='object'){this._createObjectShell();forceScene=true;}
  // The scene owns the current heat result; unchanged scene inputs cannot
  // change its calculation. Read-only time metadata still updates in _refresh.
  const szene=this._szenenSignatur(this._live());
  if(forceScene||this._szenenModell!==this._model||this._szenenDaten!==szene){this._szenenModell=this._model;this._szenenDaten=szene;this._renderScene(false);}
  else this._previousLive=null;
  this._renderFeedWennNoetig();this._try3D();
 }
 _createObjectShell(){
  this._shell='object';this.shadowRoot.innerHTML='<style>'+ThermoplanCard.styles+'</style><ha-card class="object"><header><span class="title">'+Core.esc(this._config?.title||'Zuhause')+'</span><div class="actions"><button id="theme" class="icon" title="Ansicht wechseln" aria-label="Ansicht wechseln"><ha-icon icon="mdi:theme-light-dark"></ha-icon></button><button id="heat" class="icon" title="Wärmeströme ein/aus" aria-label="Wärmeströme ein/aus"><ha-icon icon="mdi:heat-wave"></ha-icon></button><button id="side" class="icon" title="Innen-/Außenansicht" aria-label="Innen-/Außenansicht"><ha-icon icon="mdi:home-outline"></ha-icon></button><button id="fit" class="icon" title="Gesamtansicht" aria-label="Gesamtansicht"><ha-icon icon="mdi:fit-to-screen-outline"></ha-icon></button>'+(this._native?'<button id="refresh-model" class="icon" title="Modell neu laden" aria-label="Modell neu laden"><ha-icon icon="mdi:refresh"></ha-icon></button>':'')+'</div></header><div class="stage" id="scene-stage"><div id="focus-label" class="focus-label" hidden></div><svg id="draw" aria-label="Interaktive 3D-Wohnung, mit Maus oder Touch drehen und zoomen" role="application" tabindex="0" preserveAspectRatio="xMidYMid meet"></svg><div id="webgl" class="webgl-host" hidden></div><div class="hint"><ha-icon icon="mdi:gesture-swipe"></ha-icon> Ziehen · Zoomen · Raum antippen</div></div><p id="heat-note" class="small" style="margin:8px 16px" hidden></p><details id="heat-balance" style="margin:8px 16px" hidden><summary>Wärmebilanz je Raum</summary><pre id="heat-balance-text" style="white-space:pre-wrap;max-height:40vh;overflow:auto"></pre></details><section class="feed"><div class="feedhead"><b>Aktivität</b><span>Seit Öffnen der Karte</span></div><div id="events" aria-live="polite"></div><button id="more" class="plain" hidden></button></section><dialog id="heat-detail-dialog" aria-label="Berechneter Wärmestrom" style="color:inherit;background:var(--ha-card-background,#17242c);border:1px solid var(--divider-color,#406071);border-radius:12px;max-width:min(90vw,480px)"><b>Berechneter Wärmestrom</b><pre id="heat-detail-text" style="white-space:pre-wrap;max-height:55vh;overflow:auto"></pre><button id="heat-detail-close" type="button">Schließen</button></dialog></ha-card>';
  const get=id=>this.shadowRoot.getElementById(id);this._scene=get('draw');
  if(get('heat-detail-close'))get('heat-detail-close').onclick=()=>{const dialog=get('heat-detail-dialog');if(typeof dialog?.close==='function')dialog.close();else if(dialog)dialog.open=false;};
  get('theme').onclick=()=>this._toggleAppearance();this._applyStyle();
  get('heat').onclick=()=>{this._heat=!this._heat;this._renderScene(false);};
  get('side').onclick=()=>{this._interiorMode=this._interiorMode==='auto'?'innen':this._interiorMode==='innen'?'aussen':'auto';this._cut=this._interiorMode==='innen';this._renderScene(false);};
  get('fit').onclick=()=>this._resetCamera(true);
  if(get('refresh-model'))get('refresh-model').onclick=()=>this._loadModel();
  get('more').onclick=()=>{this._showMore=!this._showMore;this._renderFeedWennNoetig();};
  const s=this._scene;
  s.onpointerdown=e=>this._pointerDown(e);s.onpointermove=e=>this._pointerMove(e);s.onpointerup=e=>this._pointerUp(e,false);s.onpointercancel=e=>this._pointerUp(e,true);s.onlostpointercapture=e=>{if(this._pointers.has(e.pointerId))this._pointerUp(e,true);};
  s.oncontextmenu=e=>e.preventDefault();s.ondblclick=e=>{e.preventDefault();this._resetCamera(true);};
  if(s.addEventListener)s.addEventListener('wheel',e=>{e.preventDefault();this._stopAnimation();this._releaseFocus();this._zoom=Core.clamp(this._zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?s.clientHeight:1)*.0015),.8,5);this._renderScene(false);},{passive:false});
  s.onkeydown=e=>{const key=e.key,pfeil=e.target.closest?.('[data-heat-arrow]');if(pfeil&&['Enter',' '].includes(key)){e.preventDefault();this._waermestromAnzeigen({room:pfeil.getAttribute('data-heat-room'),detail:pfeil.getAttribute('data-heat-detail')});return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','Home','Escape'].includes(key))return;e.preventDefault();if(key==='Home'||key==='Escape'){this._resetCamera(true);return;}this._stopAnimation();if(key==='ArrowLeft')this._yaw+=.12;if(key==='ArrowRight')this._yaw-=.12;if(key==='ArrowUp')this._pitch=Core.roomPitch(this._pitch+.10);if(key==='ArrowDown')this._pitch=Core.roomPitch(this._pitch-.10);if(key==='+'){this._releaseFocus();this._zoom=Core.clamp(this._zoom*1.15,.8,5);}if(key==='-'){this._releaseFocus();this._zoom=Core.clamp(this._zoom/1.15,.8,5);}this._renderScene(false);};
 }
 _waermestromAnzeigen({room,detail}){const text=Core.waermestromDetailText(this._result,room,detail,'Live-Messwerte als Modell-Eingabe',this._waermestromSchaetzungen);if(!text)return;const dialog=this.shadowRoot.getElementById('heat-detail-dialog'),inhalt=this.shadowRoot.getElementById('heat-detail-text');if(!dialog||!inhalt)return;inhalt.textContent=text;if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.open=true;}}
 _applyStyle(){
  const q=id=>this.shadowRoot.getElementById(id),isNeon=this._appearance==='neon';q('scene-stage')?.setAttribute?.('data-appearance',this._appearance);
  const control=q('theme');if(control){const title=isNeon?'Plastische Ansicht zeigen':'Neon-Live-Ansicht zeigen';control.setAttribute?.('aria-label',title);control.setAttribute?.('title',title);control.setAttribute?.('aria-pressed',String(isNeon));}
  this._renderer?.setStyle?.(this._appearance);
 }
 _toggleAppearance(){this._appearance=this._appearance==='neon'?'architectural':'neon';this._applyStyle();if(!this._renderer)this._renderScene(false);}
 _dispose3D(){if(this._retry3DTimer&&typeof clearTimeout==='function')clearTimeout(this._retry3DTimer);this._retry3DTimer=null;this._rendererGeneration=(this._rendererGeneration||0)+1;this._rendererLoading=false;try{this._renderer?.dispose();}catch(e){}this._renderer=null;this._rendererAttempted=false;this._cutKey='';}
 _try3D(){
  if(!this._connected||!this._native||this._config?.renderer==='svg'||this._thermal||this._rendererAttempted||typeof document!=='object')return;
  const host=this.shadowRoot.getElementById('webgl'),svg=this._scene;if(!host||!svg)return;
  this._rendererAttempted=true;this._rendererLoading=true;const generation=(this._rendererGeneration||0)+1;this._rendererGeneration=generation;
  Promise.all([import('/thermobuilder-assets/scene-3d.mjs?v=1.2.9'),import('/thermobuilder-assets/studio/outdoor.mjs?v=1.2.9').catch(()=>null)]).then(([module,outdoor])=>{
   if(generation!==this._rendererGeneration||!this._connected||!this._model||host!==this.shadowRoot.getElementById('webgl'))return;
   try{
    const startBlick={yaw:this._yaw,pitch:this._pitch};this._outdoorSurfaces=outdoor?.outdoorSurfaces;host.hidden=false;this._renderer=module.createScene3D(host,{style:this._appearance,presentation:'dashboard',heatArrowOverlay:true,schnittAnteilBerechnen:Core.automatischerSchnittAnteil,onHeatArrowSelect:ziel=>this._waermestromAnzeigen(ziel),onRoomSelect:id=>{if(!this._model)return;this._focus=id||null;const warInnen=this._cut;if(id){this._room=id;this._cut=true;this._interiorMode='auto';this._renderer?.setCutawayMode?.('auto');}if(this._heat||id&&!warInnen)this._renderScene(false);this._setFocusLabel();},onFocusChange:id=>{this._focus=id||null;this._setFocusLabel();},onViewChange:v=>{if(!this._renderer||!this._model)return;this._yaw=v.yaw;this._pitch=Core.roomPitch(v.pitch);const key=this._cutSignature();if(key!==this._cutKey)this._renderScene(false);},onError:()=>this._fallback3D(true)});
    svg.setAttribute('hidden','');host.hidden=false;this._needs3DFit=true;this._renderScene(false);if(this._renderer){this._applyStyle();const v=this._resume3DView;this._resume3DView=null;if(v){if(v.focused){this._renderer.setView({yaw:v.yaw,pitch:v.pitch});this._renderer.focusRoom(v.focused,{animate:false});}else{this._renderer.setView(v);}}else this._renderer.setView(startBlick);host.dataset.renderer='webgl';}
   }catch(error){this._fallback3D();}
  }).catch(()=>{if(generation===this._rendererGeneration)this._fallback3D();}).finally(()=>{if(generation===this._rendererGeneration)this._rendererLoading=false;});
 }
 _fallback3D(retry=false){
  const renderer=this._renderer;if(renderer){try{this._resume3DView=renderer.getView();}catch(e){}}this._renderer=null;try{renderer?.dispose();}catch(e){}this._rendererAttempted=true;this._rendererLoading=false;
  const host=this.shadowRoot.getElementById('webgl');if(host){host.hidden=true;host.removeAttribute('data-renderer');}if(this._scene){this._scene.removeAttribute('hidden');if(this._model)this._renderScene(false);}
  if(retry&&this._connected&&this._model&&!this._webglRetried&&typeof setTimeout==='function'){
   this._webglRetried=true;const generation=this._rendererGeneration;
   this._retry3DTimer=setTimeout(()=>{this._retry3DTimer=null;if(this._connected&&this._model&&generation===this._rendererGeneration){this._rendererAttempted=false;this._try3D();}},1200);
  }
 }
 _cutSignature(){if(this._renderer?.setCutawayMode&&this._dynamicExterior)return 'automatic';if(!this._cut||!this._model)return 'outside';const a=Math.sin(this._yaw),b=Math.cos(this._yaw);return this._model.rooms.map(r=>Core.geometry(r).walls.map(w=>{const n=Core.normal(w),v=n[0]*a+n[1]*b;return v>.15?'1':v<-.15?'-':'0';}).join('')).join('|');}
 _renderHeatBalance(res=this._result){const bilanz=this.shadowRoot.getElementById('heat-balance');if(!bilanz)return;bilanz.hidden=!this._heat;const raeume=(res?.rooms??[]).filter(row=>!Core.isSpecial(row.r)&&(!this._focus||row.r.id===this._focus));this.shadowRoot.getElementById('heat-balance-text').textContent=this._heat?raeume.map(Core.waermebilanzText).join('\n\n'):'';}
 _setFocusLabel(){this._renderHeatBalance();const node=this.shadowRoot.getElementById('focus-label');if(!node)return;node.hidden=!this._focus;node.textContent=this._model?.rooms.find(r=>r.id===this._focus)?.name||'';}
 _roomLabels(){const kontext=this._modellKontext();return this._model.rooms.filter(r=>!Core.isSpecial(r)).map(r=>{if(!kontext.positionen.has(r.id))kontext.positionen.set(r.id,[...Core.roomLabelAnchor(r,Core.geometry(r)),.12]);const slots=[],add=(id,key,lesung)=>slots.push({id,key,lesung}),status=this._liveData.status?.rooms?.[r.id]??{};for(const [field,k] of [['sensor','temps'],['thermostat','thermostats'],['targetSensor','targets'],['humiditySensor','humidity']])add(r[field],'room|'+r.id+'|'+field,status[k]);for(const c of kontext.bauteileNachRaum.get(r.id)??[]){const live=this._liveData.components?.[c.id];if(Core.hasPaneLeaves(c)){for(const p of c.panes??[])if(p.leaf)add(p.leaf.contactSensor,'component|'+c.id+'|leaf:'+p.leaf.id,live?.leaves?.[p.leaf.id]);}else if(['window','balcony','door','ventilation'].includes(c.type)){const field=c.type==='ventilation'?'ventStatus':'contactSensor';add(c[field],'component|'+c.id+'|'+field,live);}}const regeln=this._warnungsRegeln,hinweise=slots.flatMap(slot=>{const meldung=regeln?.klassifiziereMeldung({gebunden:!!slot.id,erwartet:!this._notIntended.includes(slot.key),live:true,profilBereit:!this._native||this._profileReady,lesung:slot.lesung,diagnosen:this._liveData.geraeteDiagnosen?.[slot.id]});return meldung?meldung.gruende:[];});const art=['offline','unbound','warning'].find(a=>hinweise.some(h=>h.art===a)),stil=art&&regeln?.meldungsStile[art];return {id:r.id,name:r.name,position:kontext.positionen.get(r.id),...(stil?{deviceAlert:art,color:stil.farbe,title:hinweise.map(h=>h.text).join(' · ')}:{})};});}
 _pointerDown(e){
  if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;this._stopAnimation();const s=this._scene;
  if(!this._pointers.size)this._gestureMoved=false;
  this._pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,room:e.target.closest?.('[data-room]')?.getAttribute('data-room')??null,heatRoom:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-room'),heatDetail:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-detail'),pan:e.button===1||e.button===2||e.shiftKey});
  try{s.setPointerCapture?.(e.pointerId);}catch(err){}if(this._pointers.size>1)this._gestureMoved=true;
 }
 _pointerMove(e){
  const p=this._pointers.get(e.pointerId);if(!p)return;const old=[...this._pointers.values()].map(q=>({...q})),dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;if(Math.hypot(p.x-p.startX,p.y-p.startY)>5)this._gestureMoved=true;
  if(!this._gestureMoved)return;e.preventDefault();const pts=[...this._pointers.values()],s=this._scene,rect=s.getBoundingClientRect?.(),vb=this._currentBox;
  if(pts.length>1){const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d0=dist(old[0],old[1]),d1=dist(pts[0],pts[1]);this._releaseFocus();if(d0>2&&d1>2)this._zoom=Core.clamp(this._zoom*d1/d0,.8,5);if(rect&&vb){this._pan[0]-=((pts[0].x+pts[1].x)-(old[0].x+old[1].x))/2*vb[2]/Math.max(1,rect.width);this._pan[1]-=((pts[0].y+pts[1].y)-(old[0].y+old[1].y))/2*vb[3]/Math.max(1,rect.height);}}
  else if(p.pan&&rect&&vb){this._releaseFocus();this._pan[0]-=dx*vb[2]/Math.max(1,rect.width);this._pan[1]-=dy*vb[3]/Math.max(1,rect.height);}
  else{this._yaw-=dx*.009;this._pitch=Core.roomPitch(this._pitch+dy*.008);}
  if(typeof requestAnimationFrame!=='function')this._renderScene(false);else if(this._gestureFrame===null)this._gestureFrame=requestAnimationFrame(()=>{this._gestureFrame=null;if(this._scene&&this._model)this._renderScene(false);});
 }
 _pointerUp(e,cancel){
  const p=this._pointers.get(e.pointerId);if(!p)return;this._pointers.delete(e.pointerId);
  if(!cancel&&!this._gestureMoved&&!p.pan&&!this._pointers.size){if(p.heatRoom&&p.heatDetail){this._waermestromAnzeigen({room:p.heatRoom,detail:p.heatDetail});return;}if(p.room)this._focusRoom(p.room);else this._resetCamera(true);}
 }
 _focusRoom(id){
  if(!this._model.rooms.some(r=>r.id===id))return;this._focus=id;this._room=id;this._zoom=1;this._pan=[0,0];this._cut=true;this._interiorMode='auto';if(this._renderer){this._renderScene(false);this._renderer.focusRoom(id,{animate:true});this._setFocusLabel();}else this._renderScene(true);
 }
 _releaseFocus(){if(!this._focus)return;const b=this._baseBox,v=this._currentBox;if(b&&v){this._zoom=Core.clamp(Math.min(b[2]/v[2],b[3]/v[3]),.8,5);this._pan=[v[0]+v[2]/2-b[0]-b[2]/2,v[1]+v[3]/2-b[1]-b[3]/2];}this._focus=null;}
 _resetCamera(animate=false){this._stopAnimation();this._focus=null;this._zoom=1;this._pan=[0,0];this._interiorMode='auto';this._cut=false;if(this._renderer){this._renderer.setCutawayMode?.('auto');this._renderer.resetView({animate});this._setFocusLabel();}else this._renderScene(animate);}
 _stopAnimation(){if(this._gestureFrame!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(this._gestureFrame);this._gestureFrame=null;if(this._raf!==null&&typeof cancelAnimationFrame==='function')cancelAnimationFrame(this._raf);this._raf=null;}
 _viewBox(target,animate){
  const s=this._scene;if(!s)return;const from=this._currentBox||target;this._stopAnimation();
  const reduced=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  const set=b=>{this._currentBox=b;s.setAttribute?.('viewBox',b.join(' '));};
  if(!animate||reduced||typeof requestAnimationFrame!=='function'){set(target);return;}
  let start=null;const step=t=>{if(start===null)start=t;const u=Math.min(1,(t-start)/340),k=1-Math.pow(1-u,3);set(from.map((v,i)=>v+(target[i]-v)*k));if(u<1)this._raf=requestAnimationFrame(step);else this._raf=null;};this._raf=requestAnimationFrame(step);
 }
 _renderScene(animate){
  const s=this._scene;if(!s||!this._model)return;const m=this._model,live=this._live(),res=this._waermeErgebnis();
  this._renderHeatBalance(res);
  this._waermestromSchaetzungen=null;if(this._heat&&(!this._native||this._profileReady)&&live.status?.outside?.status!=='pending'&&res.rooms.some(row=>row.thermalReview?.released&&row.details.some(d=>!Number.isFinite(d.q)&&d.area>0))){
   if(this._normWaermeCache?.modell!==m)this._normWaermeCache={modell:m,ergebnis:Core.calc(m,'design')};
   if(this._schaetzCache?.ergebnis!==res)this._schaetzCache={ergebnis:res,werte:Core.waermestromSchaetzungen(res,this._normWaermeCache.ergebnis)};
   this._waermestromSchaetzungen=this._schaetzCache.werte;
  }
  const hinweis=this.shadowRoot.getElementById('heat-note');if(hinweis){hinweis.hidden=!this._heat;hinweis.textContent='Berechnete Wärmeströme: Orange = Verlust, Blau = Zufluss.'+(live.status?.outside?.status==='pending'?' HA-Messdaten werden geladen; Außenwand- und Fensterströme warten auf gültige Werte.':!Number.isFinite(live.outside)?' Außentemperatur fehlt.':'')+(this._native&&!this._profileReady?' Sensorprofil wird geladen; nur eindeutig belegte Wärmeflüsse werden angezeigt.':'')+(this._waermestromSchaetzungen?.size?' Gelb ~ = Norm-Ersatz für fehlende Temperatur; übrige Live-Werte vorrangig. Keine Messung.':!Number.isFinite(live.outside)&&live.status?.outside?.status!=='pending'?' Flächenströme ohne belegte Referenz werden nicht angezeigt.':'');}
  const surfaces=[],arrows=[];const optionen={waermestromSchaetzungen:this._waermestromSchaetzungen,onSurface:this._renderer?a=>surfaces.push(a):null,onHeatArrow:this._renderer?a=>arrows.push(a):null,dashboard:true,studioInnenwandDeckkraft:this._native?this._studioDeckkraft?.wallOpacity:undefined,studioInnentuerDeckkraft:this._native?this._studioDeckkraft?.doorOpacity:undefined,dashboardStyle:this._renderer?'architectural':this._appearance,compactLabels:true,heatDetails:true,labels:false,studioProfileReady:!this._native||this._profileReady,studioNotIntended:this._native?this._notIntended:[],heat:this._heat,arrows:this._heat,live,previousLive:this._previousLive,reducedMotion:typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches,cut:this._cut,outside:!this._cut,yaw:this._yaw,pitch:this._pitch};
  const selektion={room:this._focus??undefined};let basisBox=null,innen=0;
  if(!this._renderer){basisBox=Core.ansichtOrbitBox(m,this._yaw,this._pitch);const rect=s.getBoundingClientRect?.();innen=Core.automatischerSchnittAnteil({modus:this._interiorMode,fokus:!!this._focus,zoom:this._zoom,breitePx:rect?.width,hoehePx:rect?.height,svgBox:basisBox,bewegungReduziert:optionen.reducedMotion,vorher:Number(s.dataset?.interiorBlend)||0,maxZoom:5});}
  let scene=null;const automatisch=this._renderer?.setCutawayMode?Core.automatischeSchnittFlaechen(m,res,selektion,optionen):null;this._dynamicExterior=!!automatisch;
  if(automatisch){surfaces.push(...automatisch.surfaces);arrows.push(...automatisch.arrows);this._renderer.setCutawayMode(this._interiorMode);}
  else{this._renderer?.setCutawayMode?.(null);if(this._renderer)Core.isoFlaechen(m,res,selektion,{...optionen,cut:this._cut,outside:!this._cut});else scene=Core.isoSVG(m,res,selektion,{...optionen,cut:true,outside:false});}
  this._previousLive=null;
  if(this._renderer){
   try{this._cutKey=this._cutSignature();const fit=!!this._needs3DFit;this._needs3DFit=false;if(this._outdoorSurfaces)try{surfaces.push(...this._outdoorSurfaces(m,Core,{theme:'evening',railingHeight:this._config?.balcony_railings===false?0:(typeof this._config?.railing_height==='number'?this._config.railing_height:1)}));}catch(e){console.warn('ThermoBuilder outdoor geometry unavailable',e.message);}this._renderer.setSurfaces(surfaces,{fit});this._renderer.setRoomLabels?.(automatisch?this._roomLabels().map(l=>({...l,cutaway:[0,0,7,0]})):this._cut?this._roomLabels():[]);this._renderer.setHeatArrows?.(arrows);this._setFocusLabel();const q=id=>this.shadowRoot.getElementById(id);q('heat').setAttribute?.('aria-pressed',String(this._heat));q('side').setAttribute?.('aria-pressed',String(this._interiorMode==='aussen'));q('side').title=this._interiorMode==='auto'?'Automatische Innen-/Außenansicht':this._interiorMode==='innen'?'Innenansicht':'Außenansicht';return;}
   catch(error){this._fallback3D(true);return;}
  }
if(!scene)scene=Core.isoSVG(m,res,selektion,{...optionen,onSurface:null,onHeatArrow:null,cut:true,outside:false});
  const aussenBody=Core.isoSVG(m,res,selektion,{...optionen,onSurface:null,onHeatArrow:null,cut:false,outside:true,arrows:false}).body.replace(/\\bid="([^"]+)"/g,'id="aussen-$1"').replace(/url\\(#([^)]*)\\)/g,'url(#aussen-$1)');
  s.innerHTML='<g data-auto-inside="true" style="opacity:'+innen+';pointer-events:'+(innen>.5?'auto':'none')+'">'+scene.body+'</g><g data-auto-outside="true" style="opacity:'+(1-innen)+';pointer-events:'+(innen<=.5?'auto':'none')+'">'+aussenBody+'</g>';if(s.dataset)s.dataset.interiorBlend=String(innen);
  if(innen>.5)for(const label of this._roomLabels().filter(label=>label.deviceAlert)){const [x,y]=Core.projectIso(m,this._yaw,this._pitch,label.position),dot=document.createElementNS('http://www.w3.org/2000/svg','circle');dot.setAttribute('cx',String(x-10));dot.setAttribute('cy',String(y-14));dot.setAttribute('r','3.5');dot.setAttribute('fill',label.color);dot.setAttribute('data-device-alert',label.deviceAlert);dot.setAttribute('data-room',label.id);const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=label.title;dot.append(title);s.append(dot);}const base=basisBox??Core.ansichtOrbitBox(m,this._yaw,this._pitch);this._baseBox=base;let target=[base[0]+base[2]*(1-1/this._zoom)/2+this._pan[0],base[1]+base[3]*(1-1/this._zoom)/2+this._pan[1],base[2]/this._zoom,base[3]/this._zoom];
  if(this._focus&&s.querySelectorAll){const roomNodes=[...s.querySelectorAll('[data-room]')].filter(el=>el.getAttribute('data-room')===this._focus&&el.tagName.toLowerCase()==='polygon');const rects=roomNodes.map(n=>{try{return n.getBBox();}catch(e){return null;}}).filter(b=>b&&b.width>=0&&b.height>=0);
   if(rects.length){const l=Math.min(...rects.map(b=>b.x)),t=Math.min(...rects.map(b=>b.y)),r=Math.max(...rects.map(b=>b.x+b.width)),b=Math.max(...rects.map(b=>b.y+b.height));const w=Math.max((r-l)*1.24,base[2]/4),h=Math.max((b-t)*1.30,base[3]/4);target=[(l+r-w)/2,(t+b-h)/2,w,h];}}
  this._viewBox(target,animate);const q=id=>this.shadowRoot.getElementById(id);q('heat').setAttribute?.('aria-pressed',String(this._heat));q('side').setAttribute?.('aria-pressed',String(this._interiorMode==='aussen'));q('side').title=this._interiorMode==='auto'?'Automatische Innen-/Außenansicht':this._interiorMode==='innen'?'Innenansicht':'Außenansicht';this._setFocusLabel();
 }
 _renderFeedWennNoetig(){
  const ziel=this.shadowRoot.getElementById('events');if(!ziel)return;
  // The visual projection includes only displayed fields and the meaning of
  // the current label, never the timestamps of unchanged incoming samples.
  const sichtbar=this._showMore?this._feed:this._feed.slice(0,5),neuesteIds=new Set(),zeilen=sichtbar.map(ereignis=>{
   const zuletzt=!neuesteIds.has(ereignis.id);neuesteIds.add(ereignis.id);
   const zustand=this._events?.get(ereignis.id),aktuell=this._signature!=='ha-zustandsdaten-warten'&&ereignis.initial&&zuletzt&&zustand?.state===ereignis.state&&zustand?.source===ereignis.source;
   return {ereignis,aktuell};
  });
  const schluessel=JSON.stringify([this._showMore===true,this._feed.length,zeilen.map(({ereignis:e,aktuell})=>[e.id,e.room,e.label,e.text,e.severity,e.icon,e.source,aktuell?null:e.at,aktuell])]);
  if(this._feedAnsichtZuletzt?.ziel===ziel&&this._feedAnsichtZuletzt.schluessel===schluessel)return;
  this._renderFeed(ziel,zeilen);this._feedAnsichtZuletzt={ziel,schluessel};
 }
 _renderFeed(target,zeilen){
  const {esc}=Core;
  target.innerHTML=zeilen.length?zeilen.map(({ereignis:e,aktuell},i)=>'<button type="button" class="event '+e.severity+'" data-event-index="'+i+'" '+(!e.room?'disabled':'')+'><span class="badge"><ha-icon icon="'+e.icon+'"></ha-icon></span><span class="eventtext"><b>'+esc(e.label)+'</b><span>'+esc(e.text)+'</span>'+(e.source?'<span>Quelle: '+esc(e.source)+'</span>':'')+'</span><time>'+esc(aktuell?'Aktuell':new Date(e.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}))+'</time></button>').join(''):'<div class="empty"><ha-icon icon="mdi:check-circle-outline"></ha-icon><span>Keine aktuellen Ereignisse</span></div>';
  if(target.querySelectorAll)for(const btn of target.querySelectorAll('[data-event-index]'))btn.onclick=()=>{const e=zeilen[Number(btn.getAttribute('data-event-index'))]?.ereignis;if(e?.room)this._focusRoom(e.room);};
  const more=this.shadowRoot.getElementById('more');more.hidden=this._feed.length<=5;more.textContent=this._showMore?'Weniger anzeigen':'Alle '+this._feed.length+' Meldungen';
 }
 _renderThermal(){
  this._shell='thermal';const m=this._model,live=this._live(),res=this._waermeErgebnis(),bedarf=this._modellbedarf(res),{fmt,esc}=Core,rr=res.rooms.find(x=>x.r.id===this._room)||res.rooms[0],raumbedarf=bedarf.rooms.find(x=>x.r.id===rr?.r.id);
  const val=(x,d,u)=>Number.isFinite(x)?fmt(x,d)+' '+u:'–',metric=(name,x,d,u,icon,geschaetzt=false)=>'<div class="metric"><span><ha-icon icon="'+icon+'"></ha-icon>'+name+'</span><b'+(geschaetzt?' data-heat-value-source="norm-ersatz" style="color:#ffe16a;background:#55420c;border-radius:4px;padding:0 4px" title="Norm-Ersatz für fehlende Temperatur; keine Messung."':'')+'>'+(geschaetzt?'~':'')+val(x,d,u)+'</b></div>';
  this.shadowRoot.innerHTML='<style>'+ThermoplanCard.styles+'</style><ha-card class="metrics"><header><span class="title">'+esc(this._config?.title||'Wärmedaten')+'</span>'+(this._native?'<button id="refresh-model" class="icon" title="Modell neu laden" aria-label="Modell neu laden"><ha-icon icon="mdi:refresh"></ha-icon></button>':'')+'</header><div class="thermal-body"><label class="room-choice">Raum <select id="room">'+m.rooms.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===rr?.r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label><div class="kpis">'+(m.outsideSensor?metric('Außen',res.outside,1,'°C','mdi:thermometer'):'')+(rr?.r.sensor?metric('Raum-Ist',rr?.T,1,'°C','mdi:home-thermometer-outline'):'')+(rr?.r.thermostat?metric('Thermostat-Ist',rr?.thermostat,1,'°C','mdi:radiator'):'')+(rr?.r.targetSensor||String(rr?.r.thermostat??'').startsWith('climate.')?metric('Soll',live.targets?.[rr?.r.id],1,'°C','mdi:target'):'')+(rr?.r.humiditySensor?metric('Feuchte',live.humidity?.[rr?.r.id],1,'%','mdi:water-percent'):'')+metric('Wärmebedarf',raumbedarf?.load,0,'W','mdi:heat-wave',raumbedarf?.bedarfGeschaetzt)+metric('Wärmebedarf gesamt',bedarf.total,0,'W','mdi:heat-wave',bedarf.bedarfGeschaetzt)+'</div><p class="small">Wärmebedarf berechnet, nicht gemessen. Fehlende Sensorwerte bleiben leer; ~ gelb: Modell mit Norm-Ersatz für fehlende Temperatur.</p></div></ha-card>';
  const room=this.shadowRoot.getElementById('room');room.onchange=e=>{this._room=e.target.value;this._renderThermal();};const b=this.shadowRoot.getElementById('refresh-model');if(b)b.onclick=()=>this._loadModel();
 }
 getCardSize(){return this._thermal?4:8;}
 getGridOptions(){return {columns:12,rows:'auto',min_columns:6};}
 static getStubConfig(){return {};}
}
ThermoplanCard.styles=':host{display:block;color:var(--primary-text-color,#edf0f3);font-family:var(--paper-font-body1_-_font-family,Roboto,Arial,sans-serif)}ha-card{overflow:hidden;background:var(--ha-card-background,var(--card-background-color,#17242c))}header{display:flex;align-items:center;justify-content:space-between;padding:15px 16px 10px;gap:8px}.title{font-size:17px;font-weight:650;letter-spacing:-.3px}.actions{display:flex;gap:5px;flex-shrink:0}button,select{font:inherit;color:inherit;cursor:pointer}button:focus-visible,select:focus-visible,svg:focus-visible{outline:2px solid var(--primary-color,#58b9f1);outline-offset:2px}.icon{width:34px;height:34px;border:0;border-radius:11px;background:var(--secondary-background-color,rgba(125,155,175,.12));display:grid;place-items:center}.icon:hover,.icon[aria-pressed=true]{color:var(--primary-color,#52b7ef);background:rgba(70,167,223,.15)}ha-icon{--mdc-icon-size:20px;vertical-align:middle}.stage{position:relative;margin:0 10px;background:radial-gradient(ellipse at 50% 40%,#edf2f2 0%,#dfe8eb 65%,#c9d8de 100%);border-radius:16px;overflow:hidden;isolation:isolate}.stage[data-appearance=neon]{background:radial-gradient(ellipse at 50% 35%,#29486d 0%,#14263f 60%,#0a1427 100%);box-shadow:inset 0 0 0 1px #2c779544}.stage[data-appearance=neon] .hint{background:#0b1c2ce6;color:#a8e9f4}.stage[data-appearance=neon] .focus-label{background:#142c40ec;color:#d4fcff;border:1px solid #43c5de55}.stage svg{width:100%;height:clamp(280px,44vh,530px);display:block;touch-action:none;user-select:none;cursor:grab;filter:drop-shadow(0 6px 6px #213c462b)}.stage[data-appearance=neon] #draw{filter:drop-shadow(0 1px 5px #21c7ea22)}.stage svg:active{cursor:grabbing}.stage svg[hidden],.webgl-host[hidden]{display:none!important}.webgl-host{height:clamp(280px,44vh,530px);width:100%;position:relative;overflow:hidden}.webgl-host canvas{display:block;touch-action:none;width:100%;height:100%;outline:none}.stage svg polygon{stroke-linejoin:round}.hint{position:absolute;bottom:9px;left:50%;transform:translateX(-50%);white-space:nowrap;pointer-events:none;color:#46606a;font-size:10px;padding:5px 8px;border-radius:12px;background:#ffffffb8}.hint ha-icon{--mdc-icon-size:15px}.focus-label{position:absolute;left:10px;top:10px;z-index:1;pointer-events:none;background:#fffE;color:#40535d;font-weight:600;font-size:12px;border-radius:12px;padding:6px 10px}.focus-label[hidden]{display:none}.feed{padding:14px 16px 16px}.feedhead{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin-bottom:8px}.feedhead b{font-size:14px}.feedhead span,.small{font-size:11px;color:var(--secondary-text-color,#9baeb7)}.event{display:flex;width:100%;align-items:center;text-align:left;background:transparent;border:none;border-top:1px solid var(--divider-color,#52636b40);padding:10px 0;gap:10px}.event:disabled{cursor:default;opacity:1}.event:not(:disabled):hover{background:var(--secondary-background-color,#39495220)}.badge{width:34px;height:34px;flex:none;display:grid;place-items:center;border-radius:11px;background:#489dd228;color:#489dd2}.event.error .badge{background:#e66a6928;color:var(--error-color,#e66a69)}.event.warning .badge{background:#e9a43c28;color:var(--warning-color,#e9a43c)}.event.success .badge{background:#52b38d28;color:var(--success-color,#52b38d)}.eventtext{min-width:0;flex:1;display:grid;gap:3px}.eventtext b{font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.eventtext span,time{font-size:11px;color:var(--secondary-text-color,#8197a3)}.event time{white-space:nowrap}.empty{display:flex;align-items:center;gap:8px;color:var(--secondary-text-color,#829ba7);font-size:12px;padding:10px 0}.empty ha-icon{color:var(--success-color,#52b38d)}.plain{border:0;background:transparent;color:var(--primary-color,#52b7ef);font-size:12px;padding:8px 0}.plain[hidden]{display:none}.thermal-body{padding:2px 16px 14px}.room-choice{display:flex;align-items:center;gap:10px;font-size:13px;margin:6px 0 12px}.room-choice select{background:var(--secondary-background-color,#2b3c46);border:1px solid var(--divider-color,#647680);border-radius:8px;padding:8px;min-width:0;flex:1}.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.metric{border-radius:12px;padding:11px 9px;background:var(--secondary-background-color,#263843);min-width:0}.metric span{display:flex;align-items:center;gap:5px;color:var(--secondary-text-color,#a8bcc8);font-size:11px}.metric b{display:block;font-size:19px;font-weight:650;margin-top:8px;white-space:nowrap}.metric ha-icon{--mdc-icon-size:16px;color:var(--primary-color,#52b7ef)}@media(max-width:500px){.kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.stage svg,.webgl-host{height:320px}.title{font-size:15px}.icon{width:31px;height:31px}}';
class ThermoplanThermalCard extends ThermoplanCard{constructor(){super();this._thermal=true;}}
const nativeCard=THERMOPLAN_MODEL===null;
class ThermoBuilderDashboardCard extends HTMLElement {
 constructor(){super();this.attachShadow({mode:'open'});}
 setConfig(config){this._config=config||{};if(this.isConnected)this._mount();}
 connectedCallback(){this._mount();}
 disconnectedCallback(){this._mounted=false;this.shadowRoot.replaceChildren();}
 set hass(value){this._hass=value;if(this._panel)this._panel.hass=value;}
 async _mount(){if(this._mounted||!this.isConnected)return;this._mounted=true;this.shadowRoot.innerHTML='<style>:host{display:block;width:100%;min-height:320px}p{padding:16px}</style><p>ThermoBuilder Studio wird geladen.</p>';try{await import('/thermobuilder-assets/panel.js?v=1.2.9');if(!this.isConnected||!this._mounted)return;const panel=document.createElement('thermobuilder-panel');panel.setAttribute('studio-dashboard','');this._panel=panel;panel.hass=this._hass;this.shadowRoot.replaceChildren(panel);}catch(error){if(this.isConnected){this._mounted=false;this.shadowRoot.querySelector('p').textContent='Studio konnte nicht geladen werden. Integration und Browser-Ressourcen pruefen.';}}}
 getCardSize(){return 12;}
 static getStubConfig(){return {};}
}
if(nativeCard){const type='thermobuilder-dashboard-card';if(!customElements.get(type))customElements.define(type,ThermoBuilderDashboardCard);window.customCards??=[];if(!window.customCards.some(c=>c.type===type))window.customCards.push({type,name:'ThermoBuilder - Studio Dashboard',description:'Vollflaechen-Hausansicht mit Raumdaten, Overlays und Zeitachse (Panel-Ansicht).',preview:false});}
ThermoplanCard.styles+='svg [data-device-alert=offline],svg [data-device-alert=warning]{animation:tb-warning-pulse 1.4s ease-in-out infinite alternate}@keyframes tb-warning-pulse{from{opacity:1}to{opacity:.45}}@media(prefers-reduced-motion:reduce){svg [data-device-alert]{animation:none}}';

for(const [type,klass,name,description] of [
 [nativeCard?'thermobuilder-live-card':'thermoplan-card',ThermoplanCard,'ThermoBuilder – 3D-Zuhause','Interaktive 3D-Ansicht und Live-Ereignisse.'],
 [nativeCard?'thermobuilder-thermal-card':'thermoplan-thermal-card',ThermoplanThermalCard,'ThermoBuilder – Wärmedaten','Temperaturen, Feuchte und berechneter Wärmebedarf je Raum.']
]){
 if(!customElements.get(type))customElements.define(type,klass);
 if(typeof window!=='undefined'){window.customCards??=[];if(!window.customCards.some(c=>c.type===type))window.customCards.push({type,name,description,preview:false});}
}
