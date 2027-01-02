/* ThermoBuilder local WebGL architectural renderer. Three.js 0.180.0 (MIT).
 * The input is the planner's already-built surface geometry, in meters.
 * Rendering, selection and camera navigation are read-only and never contact HA.
 */
import * as THREE from './three/three.module.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
const pointOK=p=>Array.isArray(p)&&p.length>=3&&p.slice(0,3).every(v=>finite(v)&&Math.abs(v)<100000);
const threePoint=p=>new THREE.Vector3(p[0],p[2],p[1]);
const TAU=Math.PI*2;
const wrapAngle=a=>((a+Math.PI)%TAU+TAU)%TAU-Math.PI;
const attr=(s,key)=>String(s.attrs||'').match(new RegExp('\\bdata-'+key+'\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]','i'))?.[1]||null;
const colorOK=s=>typeof s==='string'&&/^#[a-f0-9]{3}(?:[a-f0-9]{3})?$/i.test(s);
const reduced=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
const css=(n,style)=>Object.assign(n.style,style);

function polygonGeometry(points){
  if(points.length<3||points.length>256||!points.every(pointOK))return null;
  let v=points.map(threePoint);
  // Remove coincident consecutive points; no fan triangulation for concave rooms.
  v=v.filter((p,i)=>p.distanceToSquared(v[(i+v.length-1)%v.length])>1e-14);
  if(v.length<3)return null;
  const n=new THREE.Vector3();
  for(let i=0;i<v.length;i++){
    const a=v[i],b=v[(i+1)%v.length];
    n.x+=(a.y-b.y)*(a.z+b.z);n.y+=(a.z-b.z)*(a.x+b.x);n.z+=(a.x-b.x)*(a.y+b.y);
  }
  if(n.lengthSq()<1e-12)return null;
  n.normalize();
  const axis=[Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)].indexOf(Math.max(Math.abs(n.x),Math.abs(n.y),Math.abs(n.z)));
  const projected=v.map(p=>axis===0?new THREE.Vector2(p.z,p.y):axis===1?new THREE.Vector2(p.x,p.z):new THREE.Vector2(p.x,p.y));
  const triangles=THREE.ShapeUtils.triangulateShape(projected,[]);
  if(!triangles.length)return null;
  const xyz=[],uv=[];
  for(const p of v){xyz.push(p.x,p.y,p.z);uv.push(p.x*.62,p.z*.62);}
  const index=[];
  for(const tri of triangles){
    const a=v[tri[0]],b=v[tri[1]],c=v[tri[2]],normal=b.clone().sub(a).cross(c.clone().sub(a));
    if(normal.dot(n)<0)index.push(tri[0],tri[2],tri[1]);else index.push(...tri);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
  return {geo,points:v};
}

// Coplanar wall tiles are a construction detail, not extra outlines. Cancel exact shared 3-D edges on each wall plane and keep actual perimeter/openings.
export function wallBoundarySegments(faces){
 const groups=new Map(),vertices=new Map(),key=p=>p.slice(0,3).map(v=>Math.round(v*100000)).join(','),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],sub=(a,b)=>a.map((v,i)=>v-b[i]);
 for(const face of faces){if(!Array.isArray(face)||face.length<3||!face.every(pointOK))continue;let n=null;for(let i=1;i<face.length-1;i++){const c=cross(sub(face[i],face[0]),sub(face[i+1],face[0])),len=Math.hypot(...c);if(len>1e-8){n=c.map(v=>v/len);break;}}if(!n)continue;const lead=n.find(v=>Math.abs(v)>1e-6);if(lead<0)n=n.map(v=>-v);const offset=n.reduce((sum,v,i)=>sum+v*face[0][i],0),plane=[...n,offset].map(v=>Math.round(v*100000)).join(',');let edges=groups.get(plane);if(!edges){edges=new Map();groups.set(plane,edges);}
  for(let i=0;i<face.length;i++){const p=face[i],q=face[(i+1)%face.length],a=key(p),b=key(q);if(a===b)continue;vertices.set(a,p);vertices.set(b,q);const id=[a,b].sort().join('|');edges.set(id,(edges.get(id)||0)+1);}
 }
 const visible=new Set();for(const edges of groups.values())for(const [id,count] of edges)if(count%2===1)visible.add(id);return [...visible].map(id=>id.split('|').map(k=>vertices.get(k)));
}

// A thin polygonal luminous edge with a diffuse translucent halo, generated locally.
function outlineGeometry(points,radius,segments=null){const xyz=[],index=[],sides=6;for(const [a,b] of segments??points.map((p,i)=>[p,points[(i+1)%points.length]])){const d=b.clone().sub(a);if(d.lengthSq()<1e-12)continue;d.normalize();const u=d.clone().cross(Math.abs(d.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0)).normalize().multiplyScalar(radius),v=d.clone().cross(u).normalize().multiplyScalar(radius),off=xyz.length/3;for(const p of [a,b])for(let n=0;n<sides;n++){const q=p.clone().addScaledVector(u,Math.cos(n*TAU/sides)).addScaledVector(v,Math.sin(n*TAU/sides));xyz.push(q.x,q.y,q.z);}for(let n=0;n<sides;n++){const m=(n+1)%sides;index.push(off+n,off+m,off+sides+n,off+m,off+sides+m,off+sides+n);}}const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute(xyz,3));geo.setIndex(index);return geo;}

function floorMap(neon=false,tageslicht=false){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const g=c.getContext('2d');if(!g)return null;
  g.fillStyle='#f9f8f6';g.fillRect(0,0,128,128);
  if(neon){g.fillStyle='#edf4f5';g.fillRect(0,0,128,128);g.strokeStyle='#a5bec5';g.lineWidth=1;for(let i=0;i<128;i+=32){g.beginPath();g.moveTo(i+.5,0);g.lineTo(i+.5,128);g.moveTo(0,i+.5);g.lineTo(128,i+.5);g.stroke();}}
  else if(tageslicht){
    // Deterministic subtle oak grain; no externally loaded texture.
    const dielen=['#d9b88c','#e4c59a','#cda77a','#dfbc90'];
    for(let reihe=0;reihe<8;reihe++){const y=reihe*16;g.fillStyle=dielen[reihe%dielen.length];g.fillRect(0,y,128,15);g.strokeStyle='#b5956f';g.lineWidth=.65;g.beginPath();g.moveTo(0,y+15);g.lineTo(128,y+15);const fugenX=(reihe*43+17)%128;g.moveTo(fugenX,y);g.lineTo(fugenX,y+15);g.stroke();
      for(let maserung=0;maserung<5;maserung++){const linieY=y+2+maserung*2.7;g.strokeStyle=maserung%2?'#ffffff19':'#7853311a';g.lineWidth=.55;g.beginPath();g.moveTo(0,linieY);g.bezierCurveTo(32,linieY+Math.sin(reihe+maserung)*1.5,91,linieY-1,128,linieY);g.stroke();}}
  }
  // Procedural restrained plank pattern: generic visualization, not a claimed material.
  else for(let y=0;y<128;y+=16){
    g.fillStyle=(y/16)%2?'#e7e5df':'#f4f1eb';g.fillRect(0,y,128,15);
    g.strokeStyle='#c9c6be';g.beginPath();g.moveTo(0,y+15.5);g.lineTo(128,y+15.5);g.stroke();
    g.beginPath();const x=(y/16)*43%128;g.moveTo(x,y);g.lineTo(x,y+15);g.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function meta(s){
  const room=s.room??attr(s,'room'),component=s.component??attr(s,'comp'),part=s.part??attr(s,'part'),wall=attr(s,'wall');
  const st=String(s.attrs||'');
  let kind=s.kind??(['supply','exhaust'].includes(attr(s,'airflow'))?'airflow':null);
  if(!kind)kind=part==='glass'?'glass':part==='panel'?'panel':part==='frame'?'frame':component?(attr(s,'radiator')==='true'?'radiator':'component'):wall?'wall':room?'floor':'misc';
  return {room:room==null?null:String(room),component:component==null?null:String(component),part,wall,kind,st,thermostatState:attr(s,'thermostat-state'),importIssue:attr(s,'import-issue'),studioOverlay:attr(s,'studio-overlay')==='true',studioWandDeckkraft:attr(s,'studio-wall-opacity')==='explicit',studioTuerDeckkraft:attr(s,'studio-innentuer')==='true',status:attr(s,'device-alert')==='warning'?'warning':attr(s,'device-alert')==='offline'?'invalid':attr(s,'device-alert')==='unbound'?'unbound':attr(s,'component-status'),running:attr(s,'vent-running')==='true',opened:attr(s,'contact-leaf')==='open',offenerFluegel:attr(s,'studio-open-highlight')==='true'&&!attr(s,'import-issue')};
}

export function createScene3D(container,{style:initialStyle='architectural',presentation='editor',heatArrowOverlay=false,heatArrowAnimation=false,roomActivation='single',componentActivation='radiator',onRoomPreview=()=>{},onRoomSelect=()=>{},onImportIssueSelect=null,onComponentSelect=null,onHeatArrowSelect=null,onFocusChange=()=>{},onBenutzerZoom=()=>{},onViewChange=()=>{},onProjectionChange=()=>{},schnittAnteilBerechnen=null,onError=()=>{}}={}){
  if(!container||typeof container.appendChild!=='function')throw new Error('3D container missing');
  // Throw on unsupported WebGL: caller can retain its SVG scene.
  const dashboard=presentation==='dashboard';
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'default',preserveDrawingBuffer:false});
  renderer.setPixelRatio(Math.min(2,Math.max(1,window.devicePixelRatio||1)));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  const canvas=renderer.domElement;
  canvas.setAttribute('role','application');canvas.setAttribute('aria-label','3D Grundriss: Ziehen zum Drehen, Mausrad zum Zoomen, '+(roomActivation==='double'?'Raum doppelt anklicken':'Raum anklicken'));canvas.tabIndex=0;
  css(canvas,{display:'block',width:'100%',height:'100%',touchAction:'none',cursor:'grab',outlineOffset:'-3px'});
  const layer=document.createElement('div');css(layer,{position:'relative',width:'100%',height:'100%',minHeight:'220px',overflow:'hidden',isolation:'isolate',background:'radial-gradient(ellipse at 50% 35%,#f2f5f4 0%,#dce7e9 73%,#d5e0e3 100%)'});
  const labelsRoot=document.createElement('div');css(labelsRoot,{position:'absolute',inset:'0',pointerEvents:'none',overflow:'hidden'});
  layer.append(canvas,labelsRoot);container.appendChild(layer);
  const scene=new THREE.Scene(),modelGroup=new THREE.Group(),heatGroup=new THREE.Group();scene.add(modelGroup,heatGroup);
  const camera=new THREE.OrthographicCamera(-5,5,5,-5,.01,1000);
  const ambient=new THREE.HemisphereLight('#edf4fc','#c4bcb0',1.25);scene.add(ambient);
  const sun=new THREE.DirectionalLight('#fff6e8',2.05);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00015;sun.shadow.radius=3;
  scene.add(sun,sun.target);
  const fillLight=new THREE.DirectionalLight('#b6d6ef',.5);scene.add(fillLight);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.ShadowMaterial({opacity:.16}));
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  const stageFloor=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#101b30',transparent:true,opacity:.40,toneMapped:false}));stageFloor.rotation.x=-Math.PI/2;stageFloor.visible=false;scene.add(stageFloor);
  // True world-space grid, subtle in daylight dashboard and neon. No texture/image requests or new dependency.
  const grid=new THREE.GridHelper(1,28,0x366778,0x193e50);grid.material.transparent=true;grid.material.opacity=.62;grid.material.depthWrite=false;grid.material.toneMapped=false;grid.visible=false;scene.add(grid);
  const texture=floorMap(),neonTexture=floorMap(true),tageslichtTextur=floorMap(false,true),materials=new Map(),materialProfiles=new Map(),edges=new Map(),edgeProfiles=new Map(),styleEdges=[],roomBounds=new Map(),pickables=[],labelNodes=[],animated=[],pulses=[];
  const praesentationMaterialien=new Map(),praesentationZiele=new Map();let praesentationWechsel=[],geometrieAufbauten=0;
  const bounds=new THREE.Box3(),raumBodenFlaechen=[],schnittGruppen=new Map(),schnittMaterialien=new Map();let schnittVorbereiten=false,schnittSchattenSignatur="";
  const schnittKey=regel=>regel?.join("|")??"";
  let schnittModus=null,schnittInnen=1,schnittZeit=null;
  const weich=wert=>{const t=clamp(wert,0,1);return t*t*(3-2*t);};
  function schnittZiel(){if(schnittModus==='innen')return 1;if(schnittModus==='aussen')return 0;if(schnittModus!=='auto')return 1;
   if(typeof schnittAnteilBerechnen==='function')return schnittAnteilBerechnen({modus:schnittModus,fokus:!!focused,zoom,breitePx:width,hoehePx:height,fitPixelProMeter:height/baseSpan,bewegungReduziert:reduced(),vorher:schnittInnen});
   return focused?1:reduced()?(zoom>=1.55?1:0):weich((zoom-1.10)/.85); // Rückwärtskompatibel für direkte Renderer-Aufrufer ohne Core
  }
  function setCutawayMode(modus){if(!['auto','innen','aussen'].includes(modus))modus=null;if(schnittModus===modus)return;const vorher=schnittModus;schnittModus=modus;if(vorher===null||modus===null||reduced()){schnittInnen=schnittZiel();schnittZeit=null;}schedule();}
  function animiereSchnitt(t){const ziel=schnittZiel(),dt=schnittZeit===null?16:Math.min(50,Math.max(0,t-schnittZeit));schnittZeit=t;
   if(reduced()||schnittModus===null)schnittInnen=ziel;else if(Math.abs(ziel-schnittInnen)<.003)schnittInnen=ziel;else schnittInnen+=Math.sign(ziel-schnittInnen)*Math.min(Math.abs(ziel-schnittInnen),dt/260);
   layer.dataset.interiorBlend=String(schnittInnen);return Math.abs(ziel-schnittInnen)>.003;
  }
  function cutawayOpacity(regel){if(!regel)return 1;const [nx,ny,maske,geschlossen]=regel,richtung=nx*Math.sin(yaw)+ny*Math.cos(yaw);let winkel;if(reduced())winkel=maske&(richtung>.15?4:richtung<-.15?1:2)?1:0;else{const rueck=1-weich((richtung+.23)/.16),vor=weich((richtung-.07)/.16),mitte=1-rueck-vor;winkel=(maske&1?rueck:0)+(maske&2?mitte:0)+(maske&4?vor:0);}return geschlossen===undefined?winkel:geschlossen*(1-schnittInnen)+winkel*schnittInnen;}
  function registriereSchnitt(regel,start){if(!regel)return;const key=schnittKey(regel);let gruppe=schnittGruppen.get(key);if(!gruppe){gruppe={regel,objekte:[]};schnittGruppen.set(key,gruppe);}for(const objekt of modelGroup.children.slice(start)){if(!objekt.material)continue;const basis=objekt.material,materialKey=key+"|"+basis.id;let paar=schnittMaterialien.get(materialKey);if(!paar){const kopie=basis.clone();kopie.transparent=true;kopie.needsUpdate=true;paar={basis,kopie,regel};schnittMaterialien.set(materialKey,paar);}objekt.material=paar.kopie;objekt.userData.schnittRegel=regel;gruppe.objekte.push({objekt,neonOnly:styleEdges.some(e=>e.line===objekt&&e.neonOnly),schatten:objekt.castShadow});}}
  function schnittSichtbarkeit(vorbereiten=false){let sichtbare=0,teilweise=0,schattenSignatur="";const statischesTageslicht=sceneStyle==='daylight'&&!solarZiel;
   // Ausgeblendete Schnitt-Varianten sind keine reale Bewegung von Wänden.
   // Natürlicher statischer Stil nutzt konstantes diffuses Licht; nur
   // dauerhaft vorhandene Geometrie wirft Schatten. Im Tageslauf bleiben
   // die tatsächlichen Sonnen-/Schattenparameter erhalten.
   for(const gruppe of schnittGruppen.values()){const sichtbarkeit=cutawayOpacity(gruppe.regel),wirftSchatten=!statischesTageslicht&&sichtbarkeit>.5;if(sichtbarkeit>.001)sichtbare++;schattenSignatur+=wirftSchatten?"1":"0";if(sichtbarkeit>.001&&sichtbarkeit<.999)teilweise++;for(const eintrag of gruppe.objekte){const {objekt,neonOnly,schatten}=eintrag;objekt.visible=(vorbereiten||sichtbarkeit>.001)&&(!neonOnly||sceneStyle==="neon");objekt.castShadow=schatten&&wirftSchatten;objekt.frustumCulled=!vorbereiten;}}for(const {basis,kopie,regel} of schnittMaterialien.values()){const sichtbar=cutawayOpacity(regel);kopie.opacity=basis.opacity*sichtbar;kopie.depthWrite=basis.depthWrite&&sichtbar>.999;kopie.transparent=true;}if(schnittSchattenSignatur!==schattenSignatur){schnittSchattenSignatur=schattenSignatur;renderer.shadowMap.needsUpdate=true;}layer.dataset.cutawayGroups=String(schnittGruppen.size);layer.dataset.cutawayVisible=String(sichtbare);layer.dataset.cutawayPartial=String(teilweise);}

  const raumPulsMaterial=new THREE.MeshBasicMaterial({color:'#69d8e6',transparent:true,opacity:.27,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});
  let pulsRaum=null,oeffnungsAnsicht=false,vorschauSchluessel=null;const offeneFlaechen=[];
  let yaw=-.65,pitch=.65,zoom=1,baseSpan=10,aspect=1,width=0,height=0,baseCenter=new THREE.Vector3(),target=new THREE.Vector3(),focused=null,pan=[0,0],disposed=false,raf=0,tween=null,changed=false,lastKey='',heatKey='',surfaceCount=0,statusOutlineCount=0,floorBoundaryEdgeCount=0,floorSkirtCount=0,floorStatusEdgeCount=0,heatArrowCount=0,roomLabels=[],hasFit=false;
  let sceneStyle='architectural',labelsKey='',labelSizes=null,labelProjectionKey='',labelLayoutPasses=0,shadowPasses=0,framesRendered=0,inViewport=true,renderFailed=false,errorReported=false,glowCount=0;
  let solarZiel=null,solarWechsel=null;
  let contextLost=false;const pointers=new Map();let moved=false,downTarget=null,dragPan=false;
  const matte={floor:['#173b47','#0b5565',.44],wall:['#1c344d','#274c76',.37],glass:['#226b7d','#22a6b0',.46],panel:['#53606c','#8298a7',.38],frame:['#4b8793','#42c1c5',.68],radiator:['#543b78','#965dda',.49],component:['#344764','#4777bc',.48],misc:['#30304d','#55569d',.38],slab:['#172734','#204c70',.30]};
  const accents={floor:'#5bd1e7',wall:'#4edcf0',glass:'#6be5f4',panel:'#b4ced9',frame:'#a0e9ed',radiator:'#89b6c8',component:'#7daac8',misc:'#7b94b7',outdoor:'#74cfe1'};
  function applyMeshStyle(mat,profile){
    const neon=sceneStyle==='neon',evening=sceneStyle==='evening',status=profile.status;
    if(profile.type==='status'){
      mat.color.set(neon?(status==='warning'?'#ffd24a':'#ff5368'):profile.color);mat.toneMapped=!neon;mat.needsUpdate=true;return;
    }
    const a=matte[profile.kind]||matte.misc,warning=['invalid','unbound','warning'].includes(status);
    if(profile.kind==='airflow'){mat.color.set(profile.color);mat.emissive.set(profile.color);mat.emissiveIntensity=.65;mat.toneMapped=false;mat.map=null;mat.roughness=1;mat.metalness=0;mat.opacity=profile.opacity;mat.transparent=true;mat.depthWrite=false;mat.needsUpdate=true;return;}
    if(profile.kind==='context'){mat.color.set(profile.color);mat.emissive.set(0x000000);mat.map=null;mat.roughness=1;mat.metalness=0;mat.opacity=profile.opacity;mat.transparent=profile.opacity<.999;mat.depthWrite=!mat.transparent;mat.needsUpdate=true;return;}
    if(neon){
      const base=dashboard&&!profile.studioOverlay?({floor:'#14273b',wall:'#24415d',glass:'#102e45',panel:'#53606c',frame:'#204859',radiator:'#293d53',slab:'#182a3d',outdoor:'#152d40'}[profile.kind]||a[0]):a[0];
      const tint=new THREE.Color(base).lerp(new THREE.Color(profile.color),profile.studioOverlay?.82:profile.kind==='floor'?.075:.10);
      if(warning)tint.lerp(new THREE.Color(status==='warning'?'#655020':'#5c1e39'),.25);else if(profile.running||profile.opened)tint.set('#1e7680');
      mat.color.copy(tint);mat.emissive.set(warning?(status==='warning'?'#ffc542':'#ff375d'):profile.running||profile.opened?'#32dfca':profile.studioOverlay?profile.color:a[1]);
      mat.emissiveIntensity=warning?.26:profile.running||profile.opened?.44:profile.studioOverlay?.32:dashboard?a[2]*.34:a[2]*.48;mat.roughness=profile.glass?.17:Math.min(profile.roughness,.67);mat.metalness=profile.glass?.12:Math.max(profile.metalness,.09);
      mat.map=profile.kind==='floor'&&!dashboard?neonTexture:null;
    }else if(sceneStyle==='daylight'){
      const farben={floor:'#e7d4be',wall:'#f0ede6',frame:'#d8dad6',panel:'#cfcac1',radiator:'#eeeae5',slab:'#bcb9b2',outdoor:'#b3b8ad',glass:'#a9c5d0'};
      const farbton=new THREE.Color(profile.color);if(!profile.studioOverlay&&!warning){const materialfarbe=farben[profile.kind];if(materialfarbe)farbton.lerp(new THREE.Color(materialfarbe),profile.kind==='floor'?.86:profile.glass?.42:.72);}
      mat.color.copy(farbton);mat.emissive.set(warning?(status==='warning'?'#ffd24a':'#ff5368'):profile.running||profile.opened?'#50c3ab':0x000000);mat.emissiveIntensity=warning?.26:profile.running||profile.opened?.18:0;mat.roughness=profile.glass?.12:profile.kind==='floor'?.76:profile.roughness;mat.metalness=profile.glass?.10:profile.metalness;mat.map=profile.kind==='floor'&&!profile.studioOverlay?tageslichtTextur:null;
    }else if(evening){
      const tint=new THREE.Color(profile.color);if(!profile.studioOverlay&&!warning){if(profile.kind==='floor')tint.lerp(new THREE.Color('#a98055'),.52);else if(profile.kind==='wall')tint.lerp(new THREE.Color('#e9d1b3'),.18);else if(profile.glass)tint.lerp(new THREE.Color('#86aaca'),.34);}
      mat.color.copy(tint);mat.emissive.set(warning?(status==='warning'?'#ffd24a':'#ff5368'):profile.running||profile.opened?'#50c3ab':0x000000);mat.emissiveIntensity=warning?.26:profile.running||profile.opened?.18:0;mat.roughness=profile.glass?.16:profile.kind==='floor'?.7:profile.roughness;mat.metalness=profile.glass?.13:profile.metalness;mat.map=profile.kind==='floor'?texture:null;
    }else{
      mat.color.set(profile.color);mat.emissive.set(0x000000);mat.emissiveIntensity=1;mat.roughness=profile.roughness;mat.metalness=profile.metalness;mat.map=profile.kind==='floor'?texture:null;
    }
    mat.opacity=neon&&profile.glass?Math.min(profile.opacity,.43):neon&&dashboard&&profile.kind==='wall'&&!profile.studioOverlay&&!profile.studioWandDeckkraft?Math.min(profile.opacity,.48):profile.opacity;mat.transparent=mat.opacity<.999||!!profile.pulse;mat.depthWrite=!mat.transparent;mat.needsUpdate=true;
  }
  function applyEdgeStyle(mat,p){const neon=sceneStyle==='neon',warning=['invalid','unbound','warning'].includes(p.status);mat.color.set(p.kind==='airflow'?p.color:neon?(warning?(p.status==='warning'?'#ffd24a':'#ff5368'):accents[p.kind]||accents.misc):p.color);mat.opacity=neon?(warning?.98:p.kind==='wall'?.74:p.kind==='floor'?.88:.76):p.opacity;mat.toneMapped=!neon;mat.needsUpdate=true;}
  function applyLabelStyle(label){const neon=sceneStyle==='neon',evening=sceneStyle==='evening';if(label.dataset.markerColor){const issue=!!label.dataset.importIssue;css(label,{border:(issue?'1px':'2px')+' solid '+label.dataset.markerColor,background:issue?'#102334bf':'#102334eb',color:label.dataset.markerColor,boxShadow:issue?'0 0 5px '+label.dataset.markerColor+'33':'0 0 8px '+label.dataset.markerColor+'66',zIndex:'3',fontWeight:'700',...(issue?{padding:'3px 6px',minWidth:'22px'}:{})});return;}css(label,{border:neon?(dashboard?'1px solid #43608799':'1px solid #65dfde88'):'1px solid #ffffffcf',background:neon?(dashboard?'#111a30ed':'#102737ed'):evening?'#392d29e8':'#fffffff2',color:neon?'#e4fffc':evening?'#fff0dd':'#183746',boxShadow:neon?(dashboard?'0 4px 12px #0007':'0 0 12px #38dcd42e, 0 3px 9px #0007'):evening?'0 3px 12px #0008':'0 2px 6px #29404a20'});}
  function setStyle(style){
    if(disposed||!['architectural','neon','evening','daylight'].includes(style))return false;if(sceneStyle===style&&layer.dataset.sceneStyle===style)return true;
    solarZiel=null;solarWechsel=null;layer.style.transition='';sun.castShadow=true;sceneStyle=style;const neon=style==='neon',evening=style==='evening',tageslicht=style==='daylight';layer.dataset.sceneStyle=style;
    layer.style.background=neon?(dashboard?'radial-gradient(ellipse at 15% 28%,#637b9638,transparent 55%),linear-gradient(180deg,#27435f 0%,#192e48 42%,#0e192c 76%,#091223 100%)':'radial-gradient(ellipse at 50% 34%,#183849 0%,#0b1c2a 62%,#061019 100%)'):evening?'radial-gradient(ellipse at 42% 42%,#65515b 0%,#293045 48%,#151b2a 82%,#101521 100%)':tageslicht?'radial-gradient(ellipse at 38% 30%,#fbfaf6,#e2e8e5 65%,#c6d1d1)':'radial-gradient(ellipse at 50% 35%,#f2f5f4 0%,#dce7e9 73%,#d5e0e3 100%)';
    renderer.toneMappingExposure=neon?1.12:evening?1.04:tageslicht?1.02:1.05;
    ambient.color.set(neon?'#aacbfa':evening?'#aabfef':'#edf4fc');ambient.groundColor.set(neon?'#303a58':evening?'#8b654e':'#c4bcb0');ambient.intensity=neon?1.1:evening?.95:tageslicht?1.65:1.25;
    sun.color.set(neon?'#a1edff':evening?'#ffbd82':'#fff6e8');sun.intensity=neon?2.25:evening?2.45:tageslicht?1.65:2.05;sun.shadow.radius=tageslicht?5:3;fillLight.color.set(neon?'#91b7e9':evening?'#9bb7ff':'#b6d6ef');fillLight.intensity=neon?.46:evening?.56:tageslicht?.8:.5;
    ground.visible=!neon||dashboard;ground.material.opacity=neon&&dashboard?.32:evening?.29:tageslicht?.22:.16;stageFloor.visible=neon&&dashboard;grid.visible=neon||(dashboard&&tageslicht);grid.material.opacity=dashboard?(tageslicht?.13:.10):.27;for(const [mat,profile] of materialProfiles)applyMeshStyle(mat,profile);for(const [mat,profile] of edgeProfiles)applyEdgeStyle(mat,profile);for(const {basis,kopie} of schnittMaterialien.values()){kopie.copy(basis);kopie.transparent=true;kopie.needsUpdate=true;}
    for(const e of styleEdges)e.line.visible=neon||!e.neonOnly;for(const a of pulses)a.base=a.material.opacity;
    const heatMats=new Set();heatGroup.traverse(o=>{if(o.material)heatMats.add(o.material);});for(const m of heatMats){m.toneMapped=!neon;m.needsUpdate=true;}
    for(const label of labelNodes)applyLabelStyle(label);vorschauSchluessel=null;labelSizes=null;labelProjectionKey='';renderer.shadowMap.needsUpdate=true;schedule();return true;
  }
  function solarPosition(licht){const abstand=Math.max(3,bounds.isEmpty()?10:bounds.getSize(new THREE.Vector3()).length()*1.05)*1.5;return licht.richtung?baseCenter.clone().add(new THREE.Vector3(...licht.richtung).multiplyScalar(abstand)):sun.position.clone();}
  // Lighting-only updates: no geometry, camera or measurement mutation.
  function setSolarLighting(licht){
    if(!licht){if(!solarZiel)return;solarZiel=null;solarWechsel=null;layer.dataset.sceneStyle='';setStyle(sceneStyle);fitMetrics(false);return;}
    if(sceneStyle!=='daylight'||!finite(licht.direkt)||!finite(licht.ambient)||!colorOK(licht.farbe)||!colorOK(licht.hintergrund)||licht.richtung!==null&&(!Array.isArray(licht.richtung)||licht.richtung.length!==3||!licht.richtung.every(finite)))return;
    const schluessel=JSON.stringify([licht.richtung,licht.direkt,licht.ambient,licht.farbe,licht.hintergrund]);if(solarZiel?.schluessel===schluessel)return;
    solarZiel={...licht,schluessel};layer.style.transition=reduced()?'':'background-color 500ms ease';layer.style.backgroundImage=licht.hintergrundVerlauf||'none';layer.style.backgroundColor=licht.hintergrund;
    const ziel=solarPosition(licht);solarWechsel={start:null,altPosition:sun.position.clone(),zielPosition:ziel,altDirekt:sun.intensity,zielDirekt:licht.direkt,altAmbient:ambient.intensity,zielAmbient:licht.ambient,altFarbe:sun.color.clone(),zielFarbe:new THREE.Color(licht.farbe)};
    sun.castShadow=licht.direkt>0||sun.intensity>0;if(reduced())animiereSolarlicht(performance.now(),true);schedule();
  }
  function animiereSolarlicht(zeit,sofort=false){if(!solarWechsel)return false;const wechsel=solarWechsel;if(wechsel.start===null)wechsel.start=zeit;const a=sofort||reduced()?1:clamp((zeit-wechsel.start)/500,0,1),k=a*a*(3-2*a);sun.position.lerpVectors(wechsel.altPosition,wechsel.zielPosition,k);sun.intensity=THREE.MathUtils.lerp(wechsel.altDirekt,wechsel.zielDirekt,k);ambient.intensity=THREE.MathUtils.lerp(wechsel.altAmbient,wechsel.zielAmbient,k);sun.color.copy(wechsel.altFarbe).lerp(wechsel.zielFarbe,k);fillLight.intensity=ambient.intensity*.18;renderer.shadowMap.needsUpdate=true;if(a>=1){solarWechsel=null;sun.castShadow=sun.intensity>0;}return a<1;}
  function colorMaterial(s,m){
    const color=colorOK(s.fill)?s.fill:'#d7dede';const glass=m.kind==='glass'||m.part==='glass';
    const opacity=glass?Math.min(.48,finite(s.opacity)?s.opacity:1):clamp(finite(s.opacity)?s.opacity:1,0,1);
    const key=[color,opacity,m.kind,glass,m.status,m.running,m.opened,m.offenerFluegel,m.studioOverlay,m.studioWandDeckkraft,m.studioTuerDeckkraft].join('|');
    if(materials.has(key))return materials.get(key);
    const profile={color,opacity,kind:m.kind,glass,status:m.status,running:m.running,opened:m.opened,offenerFluegel:m.offenerFluegel,studioOverlay:m.studioOverlay,studioWandDeckkraft:m.studioWandDeckkraft,studioTuerDeckkraft:m.studioTuerDeckkraft,roughness:glass?.13:m.kind==='frame'?.48:.87,metalness:glass?.08:m.kind==='radiator'?.05:0};
    const mat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});materials.set(key,mat);materialProfiles.set(mat,profile);applyMeshStyle(mat,profile);return mat;
  }
  function edgeMaterial(color,opacity,kind,status){
    const c=colorOK(color)?color:'#8b9899',k=[c,opacity,kind,status].join('|');
    if(!edges.has(k)){const mat=new THREE.LineBasicMaterial({transparent:true,depthWrite:false}),profile={color:c,opacity,kind,status};edges.set(k,mat);edgeProfiles.set(mat,profile);applyEdgeStyle(mat,profile);}return edges.get(k);
  }
  function luminousOutline(points,kind,status,segments=null){if(glowCount>=1200)return;glowCount++;const hue=status==='warning'?'#ffd24a':['invalid','unbound'].includes(status)?'#ff5368':accents[kind]||accents.misc;for(const [radius,opacity,halo] of [[.0045,.90,false],[.015,.075,true]]){const key=['neon-glow',hue,opacity].join('|');let mat=edges.get(key);if(!mat){mat=new THREE.MeshBasicMaterial({color:hue,toneMapped:false,transparent:true,opacity,depthWrite:false,blending:halo?THREE.AdditiveBlending:THREE.NormalBlending});edges.set(key,mat);}const mesh=new THREE.Mesh(outlineGeometry(points,radius,segments),mat);mesh.renderOrder=halo?6:7;mesh.visible=sceneStyle==='neon';modelGroup.add(mesh);styleEdges.push({line:mesh,neonOnly:true});}}
  // Persistent room overlay: only colour and opacity change between views.
  // No geometry/buffer allocations occur after the initial model build.
  function setPresentationColors(werte){
    const neu=new Map((werte??[]).map(wert=>[String(wert.id),{farbe:colorOK(wert.color)?wert.color:null,opacity:colorOK(wert.color)?clamp(wert.opacity??.65,0,1):0}]));
    const bisher=JSON.stringify([...praesentationZiele]),ziel=JSON.stringify([...neu]);if(bisher===ziel)return;
    praesentationZiele.clear();for(const [id,wert] of neu)praesentationZiele.set(id,wert);praesentationWechsel=[];
    for(const [id,mat] of praesentationMaterialien){const wert=neu.get(id),farbe=wert?.farbe?new THREE.Color(wert.farbe):mat.color.clone(),opacity=wert?.opacity??0;if(reduced()){mat.color.copy(farbe);mat.opacity=opacity;continue;}praesentationWechsel.push({mat,farbe,opacity,altFarbe:mat.color.clone(),altOpacity:mat.opacity,start:null});}
    schedule();
  }
  function animierePraesentation(zeit){if(!praesentationWechsel.length)return false;let aktiv=false;for(const wechsel of praesentationWechsel){if(wechsel.start===null)wechsel.start=zeit;const t=reduced()?1:clamp((zeit-wechsel.start)/500,0,1),weich=t*t*(3-2*t);wechsel.mat.color.copy(wechsel.altFarbe).lerp(wechsel.farbe,weich);wechsel.mat.opacity=THREE.MathUtils.lerp(wechsel.altOpacity,wechsel.opacity,weich);aktiv||=t<1;}if(!aktiv)praesentationWechsel=[];return aktiv;}
  // The highlight is a presentation-only emissive layer on the existing moving leaf.
  // Switching overlays never allocates new geometry or alters its opening pose.
  function setOpeningHighlights(aktiv){
    aktiv=aktiv===true;if(oeffnungsAnsicht===aktiv){if(aktiv&&reduced()){animiereOffeneFluegel(performance.now());schedule();}return;}
    oeffnungsAnsicht=aktiv;
    if(aktiv&&reduced())animiereOffeneFluegel(performance.now());
    if(!aktiv){
      for(const [material,profil] of materialProfiles)if(profil.offenerFluegel)applyMeshStyle(material,profil);
      for(const {basis,kopie} of schnittMaterialien.values())if(materialProfiles.get(basis)?.offenerFluegel){kopie.emissive.copy(basis.emissive);kopie.emissiveIntensity=basis.emissiveIntensity;}
    }
    schedule();
  }
  function animiereOffeneFluegel(zeit){
    if(!oeffnungsAnsicht||!offeneFlaechen.length)return false;
    const reduziert=reduced(),intensitaet=reduziert?.85:.45+.85*(Math.sin(zeit*TAU/1600)+1)/2;
    const materialien=new Set(offeneFlaechen.map(flaeche=>flaeche.material));
    for(const material of materialien){material.emissive.set('#73bbff');material.emissiveIntensity=intensitaet;}
    for(const {basis,kopie} of schnittMaterialien.values())if(materialien.has(basis)){kopie.emissive.copy(basis.emissive);kopie.emissiveIntensity=intensitaet;}
    return !reduziert&&offeneFlaechen.some(flaeche=>!flaeche.regel||cutawayOpacity(flaeche.regel)>.001);
  }
  function clear(){
    modelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    modelGroup.clear();vorschauSchluessel=null;raumBodenFlaechen.length=0;praesentationMaterialien.clear();praesentationWechsel=[];for(const {kopie} of schnittMaterialien.values())kopie.dispose();schnittMaterialien.clear();schnittGruppen.clear();schnittSchattenSignatur="";for(const m of materials.values())m.dispose();materials.clear();materialProfiles.clear();for(const m of edges.values())m.dispose();edges.clear();edgeProfiles.clear();styleEdges.length=0;glowCount=0;pickables.length=0;roomBounds.clear();animated.length=0;pulses.length=0;offeneFlaechen.length=0;bounds.makeEmpty();
  }
  function reportRenderError(error){if(disposed||errorReported)return;errorReported=true;if(raf)cancelAnimationFrame(raf);raf=0;try{onError(error instanceof Error?error:new Error(String(error)));}catch(e){}}
  function renderable(){return !disposed&&!contextLost&&!renderFailed&&inViewport&&document.visibilityState!=='hidden'&&layer.isConnected;}
  function schedule(view=false){
    if(waermeTimer!==null){clearTimeout(waermeTimer);waermeTimer=null;}if(view)changed=true;if(!renderable())return;if(!raf)raf=requestAnimationFrame(frame);
  }
  function dimensions(){
    if(!layer.isConnected)return false;const r=layer.getBoundingClientRect(),w=Math.round(r.width),h=Math.round(r.height);
    // Never collapse a hidden HA view to a 1px backing buffer; wait for its real size.
    if(w<=0||h<=0)return false;
    const dpr=Math.min(2,Math.max(1,window.devicePixelRatio||1));if(w!==width||h!==height||dpr!==renderer.getPixelRatio()){width=w;height=h;aspect=w/h;renderer.setPixelRatio(dpr);renderer.setSize(w,h,false);}return true;
  }
  function cameraUpdate(){
    if(!dimensions())return false;
    // Orthographic span is independent of orbit. Refit only for explicit fit or viewport changes.
    const span=baseSpan/zoom;layer.dataset.cameraSpan=String(span);const sideOffset=span*aspect*rightHUD()/2;camera.left=-span*aspect/2+sideOffset;camera.right=span*aspect/2+sideOffset;const hudOffset=span*bottomHUD()/2;camera.top=span/2-hudOffset;camera.bottom=-span/2-hudOffset;
    const radius=Math.max(15,baseSpan*3);
    const cos=Math.cos(pitch);camera.position.copy(target).add(new THREE.Vector3(Math.sin(yaw)*cos,Math.sin(pitch),Math.cos(yaw)*cos).multiplyScalar(radius));
    camera.up.set(0,1,0);camera.lookAt(target);camera.near=.01;camera.far=radius+baseSpan*5+100;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);return true;
  }
  function frame(t){
    raf=0;if(!renderable()||!dimensions())return;
    try{if(renderer.getContext().isContextLost()){contextLost=true;reportRenderError(new Error('WebGL-Kontext verloren'));return;}
    if(tween){
      if(tween.began===null)tween.began=t;
      const a=clamp((t-tween.began)/360,0,1),k=1-Math.pow(1-a,3);
      target.copy(tween.fromTarget).lerp(tween.toTarget,k);zoom=THREE.MathUtils.lerp(tween.fromZoom,tween.toZoom,k);
      if(a>=1)tween=null;
    }
    if(!cameraUpdate())return;
    const schnittAnimiert=animiereSchnitt(t),keepAnim=animateSurfaces(t),praesentationAnimiert=animierePraesentation(t),solarAnimiert=animiereSolarlicht(t),waermeAnimiert=animiereWaermepfeile(t),oeffnungenAnimiert=animiereOffeneFluegel(t);schnittSichtbarkeit(schnittVorbereiten);
    if(renderer.shadowMap.needsUpdate)shadowPasses++;renderer.render(scene,camera);if(schnittVorbereiten){schnittVorbereiten=false;schnittSichtbarkeit();}framesRendered++;renderLabels();onProjectionChange([yaw,pitch,zoom,target.x,target.y,target.z,width,height,baseSpan].join("|"));
    if(changed){changed=false;onViewChange(getView());}
    if(tween||schnittAnimiert||keepAnim||praesentationAnimiert||solarAnimiert)schedule();else if((waermeAnimiert||oeffnungenAnimiert)&&width<=740){waermeTimer=setTimeout(()=>{waermeTimer=null;schedule();},24);}else if(waermeAnimiert||oeffnungenAnimiert)schedule();else schnittZeit=null;
    }catch(error){renderFailed=true;reportRenderError(error);}
  }
  function animateSurfaces(now){
    if(reduced())return false;
    let active=false;
    for(const a of animated){
      if(a.start===null)a.start=now;
      const elapsed=now-a.start,loop=!!a.loop,f=loop?(elapsed%1800)/1800:clamp(elapsed/350,0,1);
      if(loop||f<1)active=true;
      if(f===a.last)continue;a.last=f;
      const max=a.frames.length-1,pos=f*max,lo=Math.min(max,Math.floor(pos)),hi=Math.min(max,lo+1),q=pos-lo;
      const attr=a.mesh.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        const p=a.frames[lo][i],n=a.frames[hi][i];attr.setXYZ(i,THREE.MathUtils.lerp(p[0],n[0],q),THREE.MathUtils.lerp(p[2],n[2],q),THREE.MathUtils.lerp(p[1],n[1],q));
      }
      renderer.shadowMap.needsUpdate=true;attr.needsUpdate=true;a.mesh.geometry.computeVertexNormals();a.mesh.geometry.computeBoundingSphere();if(a.line){const pa=a.line.geometry.attributes.position;for(let i=0;i<attr.count;i++)pa.setXYZ(i,attr.getX(i),attr.getY(i),attr.getZ(i));pa.needsUpdate=true;a.line.geometry.computeBoundingSphere();}
    }
    if(!oeffnungsAnsicht&&pulsRaum&&raumBodenFlaechen.some(e=>e.raum===pulsRaum)){raumPulsMaterial.opacity=.16+.18*(Math.sin(now*Math.PI*2/3600)+1)/2;active=true;}
    for(const a of pulses){if(a.start===null)a.start=now;a.material.opacity=a.base*(.62+.38*(Math.sin((now-a.start)*Math.PI*2/800)+1)/2);active=true;}
    return active;
  }
  const bottomHUD=()=>{const t=container.closest?.('.scene-wrap')?.querySelector('#timeline-card');return t&&t.offsetHeight&&height?clamp((t.offsetHeight+12)/height,0,.40):0;};
  const rightHUD=()=>{const panel=container.closest?.('.main-grid')?.querySelector('#dashboard-stack');if(!panel||panel.hidden||!width)return 0;const canvasRect=canvas.getBoundingClientRect(),panelRect=panel.getBoundingClientRect();const overlap=Math.max(0,Math.min(canvasRect.right,panelRect.right)-Math.max(canvasRect.left,panelRect.left)),vertical=Math.max(0,Math.min(canvasRect.bottom,panelRect.bottom)-Math.max(canvasRect.top,panelRect.top));return overlap>0&&vertical>canvasRect.height*.35?clamp((overlap+12)/width,0,.62):0;};
  function fitSpanForView(box=bounds,margin=1.18){const v=box.getSize(new THREE.Vector3()),sx=Math.abs(Math.cos(yaw)),sy=Math.abs(Math.sin(yaw)),horizontal=v.x*sx+v.z*sy,vertical=(v.x*sy+v.z*sx)*Math.sin(pitch)+v.y*Math.cos(pitch);return Math.max(1.0,Math.max(vertical/(1-bottomHUD()),horizontal/Math.max(.15,aspect*(1-rightHUD())))*margin);}
  function fitSpanForOrbit(box=bounds,margin=1.18){const size=box.getSize(new THREE.Vector3()),horizontal=Math.hypot(size.x,size.z),vertical=Math.hypot(horizontal,size.y);return Math.max(1,vertical/(1-bottomHUD()),horizontal/Math.max(.15,aspect*(1-rightHUD())))*margin;}
  function fitMetrics(refit=false){
    renderer.shadowMap.needsUpdate=true;
    if(bounds.isEmpty()){baseCenter.set(0,0,0);baseSpan=10;return;}
    bounds.getCenter(baseCenter);const v=bounds.getSize(new THREE.Vector3());
    // Safe fit even while rotating; includes compact portrait cards.
    const diag=Math.hypot(v.x,v.z),all=Math.hypot(diag,v.y);
    if(!hasFit||refit)baseSpan=fitSpanForOrbit();
    const s=Math.max(3,all*1.05);
    ground.position.set(baseCenter.x,bounds.min.y-.055,baseCenter.z);ground.scale.set(s*1.5,s*1.5,1);grid.position.set(baseCenter.x,bounds.min.y-(dashboard?.065:.075),baseCenter.z);grid.scale.setScalar(s*(dashboard?2.5:1.8));stageFloor.position.set(baseCenter.x,bounds.min.y-.085,baseCenter.z);stageFloor.scale.set(s*1.20,s*1.20,1);
    sun.target.position.copy(baseCenter);if(solarZiel){sun.position.copy(solarPosition(solarZiel));if(solarWechsel)solarWechsel.zielPosition=solarPosition(solarZiel);}else sun.position.copy(baseCenter).add(new THREE.Vector3(s*.6,s*(dashboard?.65:1.1),s*.45));
    sun.shadow.camera.left=-s;sun.shadow.camera.right=s;sun.shadow.camera.top=s;sun.shadow.camera.bottom=-s;sun.shadow.camera.near=.1;sun.shadow.camera.far=s*4;sun.shadow.camera.updateProjectionMatrix();
    fillLight.position.copy(baseCenter).add(new THREE.Vector3(-s*.5,s*.4,-s*.55));
  }
  function transition(toTarget,toZoom,animate){
    if(animate&&!reduced()){tween={fromTarget:target.clone(),toTarget:toTarget.clone(),fromZoom:zoom,toZoom,began:null};}
    else{tween=null;target.copy(toTarget);zoom=toZoom;}
    schedule();
  }
  function focusState(id){if(focused!==id){focused=id;onFocusChange(id);}}
  function focusRoom(id,{animate=true}={}){
    id=String(id);const box=roomBounds.get(id);if(!box)return false;
    const c=box.getCenter(new THREE.Vector3());
    dimensions();const desired=fitSpanForView(box,1.18);
    pan=[0,0];focusState(id);transition(c,clamp(baseSpan/desired,.8,8),animate);return true;
  }
  function resetView({animate=true}={}){
    dimensions();if(!bounds.isEmpty()){bounds.getCenter(baseCenter);baseSpan=fitSpanForOrbit();}focusState(null);pan=[0,0];transition(baseCenter,1,animate);
  }
let focusInput=null;
  function activateRoom(id){if(id&&focusRoom(id))onRoomSelect(id);else if(!id){resetView();onRoomSelect(null);}}
  function clickRoom(id,e){if(roomActivation!=='double'){activateRoom(id);return;}const now=Number.isFinite(e.timeStamp)&&e.timeStamp>=0?e.timeStamp:performance.now(),prior=focusInput;const x=e.clientX??0,y=e.clientY??0;focusInput={id,at:now,x,y};if(prior&&prior.id===id&&now>=prior.at&&now-prior.at<=420&&Math.hypot(x-prior.x,y-prior.y)<=24){focusInput=null;activateRoom(id);}else onRoomPreview(id);}
  function getView(){const panels=Array.from(materialProfiles).filter(([,p])=>p.kind==='panel'),kontextMaterialien=Array.from(materialProfiles).filter(([,p])=>p.kind==='context');return {studioWallOpacities:[...new Set(Array.from(materialProfiles).filter(([,p])=>p.kind==='wall'&&p.studioWandDeckkraft).map(([m])=>m.opacity))].sort(),studioDoorOpacities:[...new Set(Array.from(materialProfiles).filter(([,p])=>p.studioTuerDeckkraft).map(([m])=>m.opacity))].sort(),airflowMaterialColors:[...new Set(Array.from(materialProfiles).filter(([,p])=>p.kind==='airflow').map(([mat])=>'#'+mat.color.getHexString()))],geometryBuildCount:geometrieAufbauten,openingHighlightCount:oeffnungsAnsicht?offeneFlaechen.length:0,openingPulseIntensity:oeffnungsAnsicht&&offeneFlaechen.length?offeneFlaechen[0].material.emissiveIntensity:0,solarLight:solarZiel?{richtung:solarZiel.richtung,direkt:solarZiel.direkt,ambient:solarZiel.ambient,animiert:!!solarWechsel,aktuelleIntensitaet:sun.intensity,schatten:sun.castShadow}:null,presentationMaterialCount:praesentationMaterialien.size,presentationTransitionActive:praesentationWechsel.length>0,contextMaterialCount:kontextMaterialien.length,opaqueContextMaterialCount:kontextMaterialien.filter(([m])=>m.opacity===1&&!m.transparent&&m.depthWrite).length,panelMaterialCount:panels.length,opaquePanelMaterialCount:panels.filter(([m])=>m.opacity===1&&!m.transparent&&m.depthWrite).length,yaw,pitch,zoom,interiorBlend:schnittInnen,cutawayMode:schnittModus,interacting:pointers.size>0,transitioning:!!tween,pan:[...pan],target:[target.x,target.z,target.y],focused,width,height,style:sceneStyle,framesRendered,labelLayoutPasses,shadowPasses,contextLost,renderFailed,renderedSurfaces:surfaceCount,statusOutlineCount,floorBoundaryEdgeCount,floorSkirtCount,floorStatusEdgeCount,animatedSurfaces:animated.length,heatArrowCount,heatArrowColors:[...new Set(heatGroup.children.filter(mesh=>finite(mesh.userData.q)).map(mesh=>'#'+mesh.material.color.getHexString()))].sort(),heatEstimateMarkerCount:heatGroup.children.find(mesh=>mesh.userData.heatEstimateMarker)?.count??0,heatEstimateCount:heatGroup.children.filter(mesh=>mesh.userData.heatSource==='norm-ersatz').length/2,heatPulseCount:waermePulse?.visible&&heatGroup.visible?waermePulsPfade.length:0,heatPulsePhase:waermePulsPhase,heatPulseSigns:[...new Set(waermePulsPfade.map(p=>Math.sign(p.q)))].sort(),heatArrowsOverlaid:heatArrowOverlay&&heatArrowCount>0,pixelRatio:renderer.getPixelRatio()};}
  function projectScreen(p){if(!Array.isArray(p)||p.length!==3||!p.every(finite)||!width||!height)return null;const v=threePoint(p).project(camera);return [(v.x+1)*width/2,(1-v.y)*height/2];}
  function setView(view={}){
    if(disposed)return;const oldYaw=yaw,oldPitch=pitch;
    tween=null;
    if(finite(view.yaw))yaw=wrapAngle(view.yaw);
    if(finite(view.pitch))pitch=clamp(view.pitch,.04,Math.PI/2-.006);
    if(finite(view.zoom))zoom=clamp(view.zoom,.8,8);
    // getView() gives the authoritative spatial target in planner coordinates [x,y,height].
    // Restore it directly, not the legacy two-dimensional offset which cannot encode height.
    if(Array.isArray(view.target)&&view.target.length===3&&finite(view.target[0])&&finite(view.target[1])&&finite(view.target[2])){
      target.set(view.target[0],view.target[2],view.target[1]);pan=[target.x-baseCenter.x,target.z-baseCenter.z];
    }else if(Array.isArray(view.pan)&&view.pan.length>=2&&finite(view.pan[0])&&finite(view.pan[1])){
      // Legacy partial views only specify ground-plane offsets; retain current target height.
      pan=view.pan.slice(0,2);target.x=baseCenter.x+pan[0];target.z=baseCenter.z+pan[1];
    }
    schedule(oldYaw!==yaw||oldPitch!==pitch);
  }
  function setSurfaces(surfaces,{fit=false,praesentation=false}={}){
    if(disposed||!Array.isArray(surfaces))return false;
    // The fingerprint is transient in memory; no geometry or names are persisted.
    const entries=surfaces.slice(0,24000).filter(s=>s&&Array.isArray(s.points)),key=JSON.stringify([praesentation,entries.map(s=>[s.points,s.fill,s.stroke,s.opacity,s.attrs,s.room,s.component,s.kind,s.part,s.floorBoundary,s.motion?.frames,s.motion?.loop,s.motion?.pulse,s.cutaway])]);
    if(key===lastKey&&!fit)return true;lastKey=key;labelProjectionKey='';
    clear();geometrieAufbauten++;if(!praesentation)praesentationZiele.clear();surfaceCount=0;statusOutlineCount=0;floorBoundaryEdgeCount=0;floorSkirtCount=0;floorStatusEdgeCount=0;const wallFaces=new Map();
    for(const s of entries){
      if(!s||!Array.isArray(s.points)||(finite(s.opacity)&&s.opacity<=0))continue;
      const built=polygonGeometry(s.points);if(!built)continue;
      const m=meta(s),geometry=built.geo,schnittStart=modelGroup.children.length;
      // Explicit floor contours are the room's real wall segments, not triangulation or partition edges. Old standalone input remains compatible.
      const floor=m.kind==='floor'&&built.points.every(p=>Math.abs(p.y-built.points[0].y)<.001),legacyEdges=()=>built.points.map((p,i)=>[p,built.points[(i+1)%built.points.length]]),boundary=floor&&Array.isArray(s.floorBoundary)?(s.floorBoundary.length<=8192?s.floorBoundary.filter(e=>Array.isArray(e)&&e.length===2&&e.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>finite(v)&&Math.abs(v)<100000))).map(e=>e.map(p=>new THREE.Vector3(p[0],built.points[0].y,p[1]))).filter(([a,b])=>a.distanceToSquared(b)>1e-12):[]):legacyEdges();
      if(s.fill==='none'){const status=m.status;if(['invalid','unbound','warning'].includes(status)&&colorOK(s.stroke)&&boundary.length){const material=new THREE.MeshBasicMaterial(),profile={type:'status',status,color:s.stroke};materials.set(Symbol('status'),material);materialProfiles.set(material,profile);applyMeshStyle(material,profile);statusOutlineCount++;if(floor)floorStatusEdgeCount+=boundary.length;const up=new THREE.Vector3(0,1,0);for(const [a,b] of boundary){const v=b.clone().sub(a),length=v.length();if(length<1e-6)continue;const line=new THREE.Mesh(new THREE.CylinderGeometry(.019,.019,length,8),material);line.position.copy(a).lerp(b,.5);line.quaternion.setFromUnitVectors(up,v.normalize());line.userData={...m};line.renderOrder=2;modelGroup.add(line);if(m.room)pickables.push(line);}}
        geometry.dispose();registriereSchnitt(s.cutaway,schnittStart);continue;}
      const mesh=new THREE.Mesh(geometry,colorMaterial(s,m));mesh.userData={...m};
      const glass=m.part==='glass'||m.kind==='glass';mesh.receiveShadow=!glass&&m.kind!=='airflow';mesh.castShadow=!glass&&!['floor','airflow'].includes(m.kind)&&(s.opacity??1)>.75;
      if(glass)mesh.renderOrder=5;
      modelGroup.add(mesh);if(m.room&&m.kind!=='airflow')pickables.push(mesh);surfaceCount++;
      if(floor&&m.room){const hervorhebung=new THREE.Mesh(geometry.clone(),raumPulsMaterial);hervorhebung.position.y=.006;hervorhebung.renderOrder=3;hervorhebung.visible=m.room===pulsRaum;hervorhebung.userData={visualOnly:true};modelGroup.add(hervorhebung);raumBodenFlaechen.push({raum:m.room,mesh:hervorhebung});}
      if(praesentation&&floor&&m.room){let mat=praesentationMaterialien.get(m.room);if(!mat){const wert=praesentationZiele.get(m.room);mat=new THREE.MeshBasicMaterial({color:wert?.farbe??'#ffffff',transparent:true,opacity:wert?.opacity??0,depthWrite:false,toneMapped:false,side:THREE.DoubleSide});praesentationMaterialien.set(m.room,mat);materials.set(Symbol('praesentation'),mat);}const farbflaeche=new THREE.Mesh(geometry.clone(),mat);farbflaeche.position.y=.008;farbflaeche.renderOrder=4;farbflaeche.userData={visualOnly:true};modelGroup.add(farbflaeche);}
      if(floor&&boundary.length){floorSkirtCount+=boundary.length;const slabColor=new THREE.Color(colorOK(s.fill)?s.fill:'#d7dede').multiplyScalar(.77);const slabMat=new THREE.MeshStandardMaterial({side:THREE.DoubleSide}),slabProfile={color:'#'+slabColor.getHexString(),opacity:1,kind:'slab',glass:false,roughness:.92,metalness:0};materials.set(Symbol('slab'),slabMat);materialProfiles.set(slabMat,slabProfile);applyMeshStyle(slabMat,slabProfile);for(const [a,b] of boundary){const depth=.055,positions=[a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-depth,b.z,a.x,a.y-depth,a.z],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const skirt=new THREE.Mesh(g,slabMat);skirt.receiveShadow=true;skirt.castShadow=true;modelGroup.add(skirt);}}
      if(m.kind!=='airflow')bounds.union(geometry.boundingBox);if(m.room&&m.kind!=='airflow'){let b=roomBounds.get(m.room);if(!b)roomBounds.set(m.room,b=new THREE.Box3());b.union(geometry.boundingBox);}
      // Outlines reserved for true openings and slab silhouettes, avoiding wall segmentation lines.
      let line=null;
      // Wall/component wire contours are neon-only; architectural mode retains restrained silhouettes.
      const neonOnly=!['frame','glass','panel','floor','radiator','context'].includes(m.kind);
      if(floor){if(boundary.length){floorBoundaryEdgeCount+=boundary.length;const geo=new THREE.BufferGeometry().setFromPoints(boundary.flat());const outline=new THREE.LineSegments(geo,edgeMaterial(s.stroke,.23,m.kind,m.status));outline.renderOrder=1;modelGroup.add(outline);styleEdges.push({line:outline,neonOnly:false});if(!s.motion?.frames&&!s.motion?.pulse)luminousOutline(built.points,m.kind,m.status,boundary);}}
      else if(m.kind==='wall'&&!m.status&&!s.motion?.frames&&!s.motion?.pulse){const id=[m.room,m.wall,schnittKey(s.cutaway)].join("|");if(!wallFaces.has(id))wallFaces.set(id,{faces:[],regel:s.cutaway});wallFaces.get(id).faces.push(s.points);}
      else{const edgesGeo=new THREE.BufferGeometry().setFromPoints(built.points);line=new THREE.LineLoop(edgesGeo,edgeMaterial(s.stroke,m.kind==='frame'?.46:.23,m.kind,m.status));line.renderOrder=glass?6:1;line.visible=sceneStyle==='neon'||!neonOnly;modelGroup.add(line);styleEdges.push({line,neonOnly});if(!s.motion?.frames&&!s.motion?.pulse&&(dashboard?['wall','frame','glass','radiator','outdoor']:['frame','glass','radiator']).includes(m.kind))luminousOutline(built.points,m.kind,m.status);}
      if(s.motion?.pulse){const profile={...materialProfiles.get(mesh.material),pulse:true},mat=mesh.material.clone();mesh.material=mat;materials.set(Symbol('pulse'),mat);materialProfiles.set(mat,profile);applyMeshStyle(mat,profile);pulses.push({material:mat,base:mat.opacity,start:null});}
      if(m.offenerFluegel)offeneFlaechen.push({material:mesh.material,regel:s.cutaway});
      const frames=s.motion?.frames;
      if(Array.isArray(frames)&&frames.length>1&&frames.length<=32&&frames.every(f=>Array.isArray(f)&&f.length===geometry.attributes.position.count&&f.every(pointOK))){
        animated.push({mesh,line,frames,loop:!!s.motion.loop,start:null,last:null});
      }
      registriereSchnitt(s.cutaway,schnittStart);
    }
    for(const {faces,regel} of wallFaces.values()){const schnittStart=modelGroup.children.length;const segmentData=wallBoundarySegments(faces).map(e=>e.map(threePoint));if(!segmentData.length)continue;const geo=new THREE.BufferGeometry().setFromPoints(segmentData.flat()),outline=new THREE.LineSegments(geo,edgeMaterial('#4edcf0',.4,'wall',null));outline.visible=sceneStyle==='neon';modelGroup.add(outline);styleEdges.push({line:outline,neonOnly:true});if(dashboard&&segmentData.length<2000)luminousOutline([], 'wall',null,segmentData);registriereSchnitt(regel,schnittStart);}
    layer.dataset.buildingContextCount=String(entries.filter(flaeche=>flaeche.kind==='context').length);schnittVorbereiten=schnittGruppen.size>0;dimensions();fitMetrics(fit);
    if(!hasFit||fit){hasFit=true;focusState(null);pan=[0,0];zoom=1;target.copy(baseCenter);tween=null;}
    else if(focused&&!roomBounds.has(focused)){focusState(null);target.copy(baseCenter);zoom=1;tween=null;}
    if(focused&&!tween){const b=roomBounds.get(focused);if(b)b.getCenter(target);}
    schedule();return true;
  }
  let waermePulse=null,waermePulsPfade=[],waermePulsPhase=0,waermeTimer=null;
  const waermePulsMatrix=new THREE.Matrix4(),waermePulsPosition=new THREE.Vector3(),waermePulsDrehung=new THREE.Quaternion(),waermePulsSkala=new THREE.Vector3();
  function animiereWaermepfeile(zeit){
    if(!heatArrowAnimation)return false;const sichtbar=schnittModus===null||schnittInnen>.04;heatGroup.visible=sichtbar;
    if(!waermePulse)return false;waermePulse.visible=sichtbar&&!reduced();if(!waermePulse.visible)return false;
    waermePulsPhase=(zeit%1600)/1600;for(let index=0;index<waermePulsPfade.length;index++){const pfad=waermePulsPfade[index],phase=(waermePulsPhase+index*.17)%1;waermePulsPosition.copy(pfad.start).addScaledVector(pfad.richtung,pfad.laenge*(.08+.76*phase));waermePulsSkala.setScalar(pfad.radius);waermePulsMatrix.compose(waermePulsPosition,waermePulsDrehung,waermePulsSkala);waermePulse.setMatrixAt(index,waermePulsMatrix);}waermePulse.instanceMatrix.needsUpdate=true;return true;
  }
  function clearHeat(){const oldMaterials=new Set();heatGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)oldMaterials.add(o.material);});heatGroup.clear();for(const m of oldMaterials)m.dispose();heatArrowCount=0;waermePulse=null;waermePulsPfade=[];waermePulsPhase=0;}
  function setHeatArrows(items){
    if(disposed)return false;const list=Array.isArray(items)?items.slice(0,2200).filter(a=>a&&finite(a.q)&&a.q!==0&&pointOK(a.from)&&pointOK(a.to)):[];
    const key=JSON.stringify(list.map(a=>[a.from,a.to,a.q,a.width,a.room,a.detail,a.quelle,a.farbe]));if(key===heatKey)return true;heatKey=key;clearHeat();const schaetzPunkte=[],colors=new Map(),up=new THREE.Vector3(0,1,0);
    for(const a of list){const start=threePoint(a.from),end=threePoint(a.to),direction=end.clone().sub(start),length=direction.length();if(length<.0001)continue;direction.normalize();const color=colorOK(a.farbe)?a.farbe:a.q>0?'#d87529':'#2583c4';let material=colors.get(color);if(!material){material=new THREE.MeshBasicMaterial({color,opacity:.98,transparent:true,depthWrite:false,depthTest:!heatArrowOverlay,toneMapped:sceneStyle!=='neon'});colors.set(color,material);}
      const width=clamp(finite(a.width)?a.width:.045,.018,.13),headLength=Math.min(length*.43,Math.max(.09,width*3.25)),shaftLength=length-headLength,headRadius=Math.min(length*.25,width*1.35);
      const shaft=new THREE.Mesh(new THREE.CylinderGeometry(width*.37,width*.37,shaftLength,12),material),head=new THREE.Mesh(new THREE.ConeGeometry(headRadius,headLength,16),material);for(const [mesh,dist] of [[shaft,shaftLength/2],[head,shaftLength+headLength/2]]){mesh.position.copy(start).addScaledVector(direction,dist);mesh.quaternion.setFromUnitVectors(up,direction);mesh.renderOrder=10;mesh.userData={room:a.room??null,q:a.q,heatSource:a.quelle??null,heatDetail:typeof a.detail==='string'?a.detail:null};heatGroup.add(mesh);}heatArrowCount++;if(a.quelle==='norm-ersatz')schaetzPunkte.push({start,radius:width*.67});if(heatArrowAnimation&&waermePulsPfade.length<200)waermePulsPfade.push({start,richtung:direction,laenge:shaftLength,radius:width*.56,q:a.q});
    }
    if(schaetzPunkte.length){const marker=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:'#f1bb3f',depthWrite:false,depthTest:!heatArrowOverlay,toneMapped:false}),schaetzPunkte.length),matrix=new THREE.Matrix4();for(const [i,p] of schaetzPunkte.entries()){matrix.makeScale(p.radius,p.radius,p.radius).setPosition(p.start);marker.setMatrixAt(i,matrix);}marker.instanceMatrix.needsUpdate=true;marker.frustumCulled=false;marker.renderOrder=12;marker.userData.heatEstimateMarker=true;marker.raycast=()=>{};heatGroup.add(marker);}
    // One instanced draw call, shared low-poly marker, no geometry rebuild per frame.
    if(waermePulsPfade.length){waermePulse=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:'#fff6d8',depthWrite:false,depthTest:!heatArrowOverlay,toneMapped:false}),waermePulsPfade.length);waermePulse.frustumCulled=false;waermePulse.renderOrder=11;waermePulse.raycast=()=>{};heatGroup.add(waermePulse);animiereWaermepfeile(performance.now());}
    // Raycasting must see the final arrow transforms even before the first rendered frame.
    heatGroup.updateMatrixWorld(true);schedule();return true;
  }
  function setRoomLabels(items){
    const list=Array.isArray(items)?items.slice(0,280).filter(item=>item&&item.id!=null&&typeof item.name==='string').map(item=>({id:String(item.id),name:item.name.slice(0,100),subtitle:typeof item.subtitle==='string'?item.subtitle.slice(0,100):null,bedarfGeschaetzt:item.bedarfGeschaetzt===true,title:typeof item.title==='string'?item.title.slice(0,200):item.name.slice(0,100),room:item.room==null?String(item.id):String(item.room),marker:item.marker===true,selected:item.selected===true,kompakt:item.kompakt===true,importIssue:item.importIssue===true,deviceAlert:['unbound','offline','warning'].includes(item.deviceAlert)?item.deviceAlert:null,color:colorOK(item.color)?item.color:null,lightColor:colorOK(item.lightColor)?item.lightColor:null,position:pointOK(item.position)?item.position.slice(0,3):null,cutaway:Array.isArray(item.cutaway)?item.cutaway:null})):[];
    list.sort((a,b)=>Number(a.marker)-Number(b.marker));const key=JSON.stringify(list);if(key===labelsKey)return;labelsKey=key;vorschauSchluessel=null;labelSizes=null;labelProjectionKey='';labelsRoot.textContent='';labelNodes.length=0;roomLabels=[];
    for(const item of list){
      const id=item.room,name=item.name.slice(0,100),label=document.createElement('button');
      label.type='button';label.textContent=name;label.title=item.title;label.setAttribute('aria-label',item.importIssue?'Importhinweis öffnen: '+item.title:(item.marker?'Gerät ':'Raum ')+item.title+(roomActivation==='double'?' öffnen (Doppelklick oder Eingabetaste)':' fokussieren'));label.dataset.room=id;if(item.marker){if(item.importIssue)label.dataset.importIssue=item.id;label.dataset.studioMarker=item.id;label.dataset.markerColor=item.color??'#ffd16a';}
      css(label,{position:'absolute',transform:'translate(-50%,-50%)',border:'1px solid #ffffffcf',background:'#fffffff2',borderRadius:'9px',padding:item.kompakt?'3px 5px':'4px 7px',color:'#183746',font:'600 11px/1.1 system-ui,sans-serif',whiteSpace:'nowrap',maxWidth:item.marker?'120px':item.kompakt?'140px':'180px',overflow:'hidden',textOverflow:item.marker?'ellipsis':'clip',...(item.marker?{}:{whiteSpace:'normal',overflowWrap:'anywhere'}),boxShadow:'0 2px 6px #29404a20',cursor:'pointer',pointerEvents:'auto',zIndex:'1'});
      applyLabelStyle(label);if(item.marker&&item.selected&&!item.importIssue){label.dataset.eventSelected='true';label.style.outline='2px solid #ffffff';label.style.outlineOffset='2px';}if(item.marker&&item.lightColor){const farbpunkt=document.createElement('span');farbpunkt.dataset.lightColor=item.lightColor;farbpunkt.setAttribute('aria-hidden','true');css(farbpunkt,{display:'inline-block',width:'9px',height:'9px',border:'1px solid #dcebf0',borderRadius:'50%',background:item.lightColor,marginRight:'4px',verticalAlign:'middle',pointerEvents:'none'});label.prepend(farbpunkt);}if(!item.marker){label.dataset.roomLabel='true';label.style.zIndex='4';label.setAttribute('aria-pressed',String(item.selected));if(item.selected){label.style.borderColor='#75e6fa';label.style.boxShadow='0 0 0 2px #75e6fa90';}if(item.subtitle){const zeile=document.createElement('span');zeile.textContent=item.subtitle;css(zeile,{display:'block',fontSize:item.kompakt?'9px':'10px',fontWeight:'400',opacity:'.9',pointerEvents:'none'});if(item.bedarfGeschaetzt){zeile.dataset.heatValueSource='norm-ersatz';zeile.style.color='#f1bb3f';zeile.style.background='#55420c';zeile.style.opacity='1';}label.append(zeile);}}if(item.deviceAlert){label.dataset.deviceAlert=item.deviceAlert;if(item.marker){if(['offline','warning'].includes(item.deviceAlert)&&!reduced()&&typeof label.animate==='function')label.animate([{opacity:1},{opacity:.56}],{duration:1400,direction:'alternate',iterations:Infinity,easing:'ease-in-out'});}else{const punkt=document.createElement('span');punkt.textContent='\u25cf ';punkt.style.color=item.color??'#ff5368';punkt.style.pointerEvents='none';punkt.setAttribute('aria-hidden','true');label.prepend(punkt);if(['offline','warning'].includes(item.deviceAlert)&&!reduced()&&typeof punkt.animate==='function')punkt.animate([{opacity:1},{opacity:.25}],{duration:1400,direction:'alternate',iterations:Infinity,easing:'ease-in-out'});}}label.addEventListener('pointerdown',e=>e.stopPropagation());
      label.addEventListener('click',e=>{e.stopPropagation();if(item.importIssue&&onImportIssueSelect){focusInput=null;onImportIssueSelect(item.id);return;}if(roomActivation==='double'){if(e.detail===0||e.detail>=2){focusInput=null;activateRoom(id);}else clickRoom(id,e);}else activateRoom(id);});
      labelsRoot.appendChild(label);roomLabels.push({id,name,marker:item.marker,position:pointOK(item.position)?item.position.slice(0,3):null,cutaway:item.cutaway});labelNodes.push(label);
    }
    schedule();
  }
  function setPreviewRoom(id,{boden=true}={}){const auswahl=id==null?null:String(id),neuerPuls=boden?auswahl:null,schluessel=JSON.stringify([auswahl,neuerPuls]);if(schluessel===vorschauSchluessel)return;vorschauSchluessel=schluessel;pulsRaum=neuerPuls;for(const boden of raumBodenFlaechen)boden.mesh.visible=boden.raum===pulsRaum;raumPulsMaterial.opacity=pulsRaum?.27:0;layer.dataset.pulseRoom=pulsRaum??'';schedule();for(const node of labelNodes){if(node.dataset.roomLabel!=='true')continue;const active=node.dataset.room===auswahl;node.setAttribute('aria-pressed',String(active));applyLabelStyle(node);if(active){node.style.borderColor='#75e6fa';node.style.boxShadow='0 0 0 2px #75e6fa90';}}}
  function renderLabels(){
    if(!labelSizes){for(const node of labelNodes)node.hidden=false;labelSizes=labelNodes.map(node=>({w:node.offsetWidth+6,h:node.offsetHeight+5}));}
    const projectionKey=[yaw,pitch,zoom,target.x,target.y,target.z,width,height,camera.top,camera.bottom,focused,schnittInnen].join('|');if(projectionKey===labelProjectionKey)return;labelProjectionKey=projectionKey;labelLayoutPasses++;
    const occupied=[];
    for(let i=0;i<roomLabels.length;i++){
      const l=roomLabels[i],el=labelNodes[i],b=roomBounds.get(l.id);
      if(!b){el.hidden=true;continue;}
      let p=l.position?threePoint(l.position):b.getCenter(new THREE.Vector3()).setY(b.min.y+.12);
      p.project(camera);const visible=cutawayOpacity(l.cutaway)>.5&&p.z>=-1&&p.z<=1&&Math.abs(p.x)<.94&&Math.abs(p.y)<.9&&(!focused||focused===l.id||zoom<1.6);
      el.hidden=!visible;if(visible){let x=(p.x+1)*width/2,y=(1-p.y)*height/2;
        if(dashboard){const {w,h}=labelSizes[i];const fits=(cx,cy)=>cx-w/2>=3&&cx+w/2<=width-3&&cy-h/2>=3&&cy+h/2<=height-3&&!occupied.some(b=>Math.abs(cx-b.x)<(w+b.w)/2&&Math.abs(cy-b.y)<(h+b.h)/2);const candidates=[[0,0],[0,-h],[0,h],[-w*.55,-h],[w*.55,-h],[-w*.55,h],[w*.55,h],[0,-2*h],[0,2*h]];const next=candidates.map(([dx,dy])=>[x+dx,y+dy]).find(([cx,cy])=>fits(cx,cy));if(!next){if(l.marker){el.hidden=true;continue;}x=clamp(x,w/2+3,width-w/2-3);y=clamp(y,h/2+3,height-h/2-3);}else [x,y]=next;occupied.push({x,y,w,h});}
        el.style.left=x+'px';el.style.top=y+'px';}
    }
  }
  const raycaster=new THREE.Raycaster();
  function pickHit(clientX,clientY,waerme=false){
    if(!cameraUpdate())return null;const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
    raycaster.setFromCamera(new THREE.Vector2((clientX-r.left)/r.width*2-1,-((clientY-r.top)/r.height)*2+1),camera);
    const hit=raycaster.intersectObjects(pickables,false).find(a=>a.object.userData.room&&cutawayOpacity(a.object.userData.schnittRegel)>.5);
    if(waerme&&typeof onHeatArrowSelect==='function'&&heatGroup.visible&&heatGroup.children.length){const pfeil=raycaster.intersectObjects(heatGroup.children,false).find(treffer=>treffer.object.userData.heatDetail&&treffer.object.userData.room);if(pfeil&&(heatArrowOverlay||!hit||pfeil.distance<=hit.distance+.025))return pfeil.object.userData;}
    return hit?.object.userData??null;
  }
  function pick(clientX,clientY){return pickHit(clientX,clientY)?.room??null;}
  const radiatorHit=hit=>hit?.kind==='radiator'&&hit.component?hit.component:null;
  const selectableHit=hit=>componentActivation==='all'?hit?.component??null:radiatorHit(hit);
  function pickComponent(clientX,clientY){return selectableHit(pickHit(clientX,clientY));}
  function pickHeatArrow(clientX,clientY){const treffer=pickHit(clientX,clientY,true);return treffer?.heatDetail?{room:treffer.room,detail:treffer.heatDetail}:null;}
  function manual({unfocus=false}={}){
    tween=null;if(unfocus)focusState(null);
  }
  function movePan(dx,dy){
    if(!cameraUpdate())return;const scale=baseSpan/zoom/Math.max(1,height);
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    // Pan in camera plane, preserving exact coordinates of the model.
    target.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);pan=[target.x-baseCenter.x,target.z-baseCenter.z];
  }
  function pointerDown(e){
    if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;
    if(!pointers.size){moved=false;downTarget=pickHit(e.clientX,e.clientY,true);dragPan=e.button===1||e.button===2||e.shiftKey;manual();}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});
    if(pointers.size>1)moved=true;
    try{canvas.setPointerCapture(e.pointerId);}catch(err){}
    canvas.style.cursor='grabbing';schedule(true);e.preventDefault();
  }
  function pointerMove(e){
    const p=pointers.get(e.pointerId);if(!p){if(typeof onComponentSelect==='function'&&e.pointerType==='mouse'){const h=pickHit(e.clientX,e.clientY),state=h?.thermostatState;canvas.title=state==='unbound'?'Thermostat: Sensor zuordnen':state==='offline'?'Thermostat: Gerät offline / nicht verfügbar':state==='available'?'Thermostat: verfügbar':state==='unknown'?'Thermostat: zugeordnet, keine aktuellen Daten':'';canvas.style.cursor=selectableHit(h)?'pointer':'grab';}return;}
    const old=[...pointers.values()].map(q=>({...q})),dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(Math.hypot(p.x-p.sx,p.y-p.sy)>5)moved=true;if(!moved)return;focusInput=null;e.preventDefault();
    const ps=[...pointers.values()];
    if(ps.length>1){manual({unfocus:true});const vorher=zoom,d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d0=d(old[0],old[1]),d1=d(ps[0],ps[1]);if(d0>3&&d1>3)zoom=clamp(zoom*d1/d0,.8,8);movePan(((ps[0].x+ps[1].x)-(old[0].x+old[1].x))/2,((ps[0].y+ps[1].y)-(old[0].y+old[1].y))/2);onBenutzerZoom(vorher,zoom,d0>3&&d1>3&&d1<d0);schedule(true);}
    else if(dragPan){manual({unfocus:true});movePan(dx,dy);schedule(true);}
    else{yaw=wrapAngle(yaw-dx*.008);pitch=clamp(pitch+dy*.007,.04,Math.PI/2-.006);schedule(true);}
  }
  function pointerUp(e,cancel=false){
    if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
    if(!pointers.size){canvas.style.cursor='grab';schedule(true);if(!cancel&&!moved&&!dragPan){if(downTarget?.heatDetail&&onHeatArrowSelect){focusInput=null;onHeatArrowSelect({room:downTarget.room,detail:downTarget.heatDetail});downTarget=null;return;}if(downTarget?.importIssue&&onImportIssueSelect){focusInput=null;onImportIssueSelect(downTarget.importIssue);downTarget=null;return;}const component=selectableHit(downTarget);if(component&&typeof onComponentSelect==='function'){focusInput=null;onComponentSelect(component,{part:downTarget?.part});}else clickRoom(downTarget?.room??null,e);}downTarget=null;}
  }
  function wheel(e){e.preventDefault();manual({unfocus:true});const vorher=zoom;zoom=clamp(zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?height:1)*.0015),.8,8);onBenutzerZoom(vorher,zoom,e.deltaY>0);schedule(true);}
  function key(e){
    const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home','Escape'].includes(k))return;e.preventDefault();
    if(k==='Home'||k==='Escape'){resetView();if(roomActivation==='double')onRoomSelect(null);return;}manual();
    if(k==='ArrowLeft')yaw=wrapAngle(yaw+.12);if(k==='ArrowRight')yaw=wrapAngle(yaw-.12);
    if(k==='ArrowUp')pitch=clamp(pitch+.1,.04,Math.PI/2-.006);if(k==='ArrowDown')pitch=clamp(pitch-.1,.04,Math.PI/2-.006);
    if(['+','=','-'].includes(k)){focusState(null);const vorher=zoom;zoom=clamp(zoom*(k==='-'?1/1.17:1.17),.8,8);onBenutzerZoom(vorher,zoom,k==='-');}
    schedule(true);
  }
  function resize(){if(disposed)return;const a=aspect;if(!dimensions())return;if(a!==aspect){fitMetrics(true);if(focused)focusRoom(focused,{animate:false});}schedule();}
  function wake(){if(disposed)return;if(document.visibilityState==='hidden'){if(raf)cancelAnimationFrame(raf);raf=0;if(waermeTimer!==null){clearTimeout(waermeTimer);waermeTimer=null;}return;}resize();schedule();}
  function lostContext(e){e.preventDefault();contextLost=true;reportRenderError(new Error('WebGL-Kontext verloren'));}
  function restoredContext(){if(disposed)return;contextLost=false;renderFailed=false;errorReported=false;renderer.shadowMap.needsUpdate=true;wake();}
  const listeners=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',e=>pointerUp(e)],['pointercancel',e=>pointerUp(e,true)],['lostpointercapture',e=>pointerUp(e,true)],['wheel',wheel,{passive:false}],['keydown',key],['contextmenu',e=>e.preventDefault()],['dblclick',e=>{e.preventDefault();if(roomActivation!=='double')resetView();}],['webglcontextlost',lostContext],['webglcontextrestored',restoredContext]];
  // Wheel events belong to the whole interaction layer, including clickable room labels.
  for(const [type,fn,opt] of listeners)(type==="wheel"?layer:canvas).addEventListener(type,fn,opt);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;if(observer)observer.observe(layer);else window.addEventListener('resize',resize);
  const intersection=typeof IntersectionObserver==='function'?new IntersectionObserver(es=>{for(const e of es)if(e.target===layer){inViewport=e.isIntersecting;if(inViewport)wake();else if(raf){cancelAnimationFrame(raf);raf=0;}}}):null;intersection?.observe(layer);
  const waermeBewegung=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');waermeBewegung?.addEventListener?.('change',wake);document.addEventListener('visibilitychange',wake);window.addEventListener('pageshow',wake);
  function dispose(){
    if(disposed)return;disposed=true;if(waermeTimer!==null){clearTimeout(waermeTimer);waermeTimer=null;}if(raf)cancelAnimationFrame(raf);raf=0;tween=null;observer?.disconnect();intersection?.disconnect();waermeBewegung?.removeEventListener?.('change',wake);document.removeEventListener('visibilitychange',wake);window.removeEventListener('pageshow',wake);if(!observer)window.removeEventListener('resize',resize);
    for(const [type,fn,opt] of listeners)(type==="wheel"?layer:canvas).removeEventListener(type,fn,opt);
    clear();clearHeat();ground.geometry.dispose();ground.material.dispose();stageFloor.geometry.dispose();stageFloor.material.dispose();grid.geometry.dispose();grid.material.dispose();texture?.dispose();neonTexture?.dispose();tageslichtTextur?.dispose();raumPulsMaterial.dispose();renderer.dispose();renderer.forceContextLoss();layer.remove();pointers.clear();
  }
  dimensions();setStyle(['neon','evening','architectural','daylight'].includes(initialStyle)?initialStyle:'architectural');
  return {canvas,layer,cutawayOpacity,setCutawayMode,setStyle,setSolarLighting,setSurfaces,setPresentationColors,setOpeningHighlights,setRoomLabels,setPreviewRoom,setHeatArrows,focusRoom,resetView,setView,getView,projectScreen,resize,dispose,pick,pickComponent,pickHeatArrow};
}
