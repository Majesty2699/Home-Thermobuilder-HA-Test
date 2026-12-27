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

function floorMap(){
  const c=document.createElement('canvas');c.width=128;c.height=128;
  const g=c.getContext('2d');if(!g)return null;
  g.fillStyle='#f9f8f6';g.fillRect(0,0,128,128);
  // Procedural restrained plank pattern: generic visualization, not a claimed material.
  for(let y=0;y<128;y+=16){
    g.fillStyle=(y/16)%2?'#e7e5df':'#f4f1eb';g.fillRect(0,y,128,15);
    g.strokeStyle='#c9c6be';g.beginPath();g.moveTo(0,y+15.5);g.lineTo(128,y+15.5);g.stroke();
    g.beginPath();const x=(y/16)*43%128;g.moveTo(x,y);g.lineTo(x,y+15);g.stroke();
  }
  const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
function meta(s){
  const room=s.room??attr(s,'room'),component=s.component??attr(s,'comp'),part=s.part??attr(s,'part'),wall=attr(s,'wall');
  const st=String(s.attrs||'');
  let kind=s.kind;
  if(!kind)kind=part==='glass'?'glass':part==='frame'?'frame':component?(attr(s,'radiator')==='true'?'radiator':'component'):wall?'wall':room?'floor':'misc';
  return {room:room==null?null:String(room),component:component==null?null:String(component),part,wall,kind,st};
}

export function createScene3D(container,{onRoomSelect=()=>{},onFocusChange=()=>{},onViewChange=()=>{},onError=()=>{}}={}){
  if(!container||typeof container.appendChild!=='function')throw new Error('3D container missing');
  // Throw on unsupported WebGL: caller can retain its SVG scene.
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,powerPreference:'default',preserveDrawingBuffer:false});
  renderer.setPixelRatio(Math.min(2,Math.max(1,window.devicePixelRatio||1)));
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const canvas=renderer.domElement;
  canvas.setAttribute('role','application');canvas.setAttribute('aria-label','3D Grundriss: Ziehen zum Drehen, Mausrad zum Zoomen, Raum anklicken');canvas.tabIndex=0;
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
  const texture=floorMap(),materials=new Map(),edges=new Map(),roomBounds=new Map(),pickables=[],labelNodes=[],animated=[],pulses=[];
  const bounds=new THREE.Box3();
  let yaw=-.65,pitch=.65,zoom=1,baseSpan=10,aspect=1,width=0,height=0,baseCenter=new THREE.Vector3(),target=new THREE.Vector3(),focused=null,pan=[0,0],disposed=false,raf=0,tween=null,changed=false,lastKey='',heatKey='',surfaceCount=0,statusOutlineCount=0,heatArrowCount=0,roomLabels=[],hasFit=false;
  let contextLost=false;const pointers=new Map();let moved=false,downRoom=null,dragPan=false;
  function colorMaterial(s,m){
    const color=colorOK(s.fill)?s.fill:'#d7dede';const glass=m.kind==='glass'||m.part==='glass';
    const opacity=glass?Math.min(.48,finite(s.opacity)?s.opacity:1):clamp(finite(s.opacity)?s.opacity:1,0,1);
    const key=[color,opacity,m.kind,glass].join('|');
    if(materials.has(key))return materials.get(key);
    const params={color,opacity,transparent:opacity<.999,depthWrite:opacity>=.999,side:THREE.DoubleSide,roughness:glass?.13:m.kind==='frame'?.48:.87,metalness:glass?.08:m.kind==='radiator'?.05:0};
    if(m.kind==='floor'&&texture)params.map=texture;
    const mat=new THREE.MeshStandardMaterial(params);materials.set(key,mat);return mat;
  }
  function edgeMaterial(color,opacity){
    const c=colorOK(color)?color:'#8b9899',k=c+'|'+opacity;
    if(!edges.has(k))edges.set(k,new THREE.LineBasicMaterial({color:c,transparent:true,opacity,depthWrite:false}));
    return edges.get(k);
  }
  function clear(){
    modelGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();});
    modelGroup.clear();for(const m of materials.values())m.dispose();materials.clear();for(const m of edges.values())m.dispose();edges.clear();pickables.length=0;roomBounds.clear();animated.length=0;pulses.length=0;bounds.makeEmpty();
  }
  function schedule(view=false){
    if(disposed||contextLost)return;
    if(view)changed=true;if(!raf)raf=requestAnimationFrame(frame);
  }
  function dimensions(){
    const r=layer.getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height));
    if(w!==width||h!==height){width=w;height=h;aspect=w/h;renderer.setPixelRatio(Math.min(2,Math.max(1,window.devicePixelRatio||1)));renderer.setSize(w,h,false);}
  }
  function cameraUpdate(){
    dimensions();
    if(!focused&&!tween&&Math.abs(zoom-1)<1e-8&&pan.every(v=>Math.abs(v)<1e-8)&&!bounds.isEmpty()){baseSpan=fitSpanForView();target.copy(baseCenter);}
    const span=baseSpan/zoom;camera.left=-span*aspect/2;camera.right=span*aspect/2;camera.top=span/2;camera.bottom=-span/2;
    const radius=Math.max(15,baseSpan*3);
    const cos=Math.cos(pitch);camera.position.copy(target).add(new THREE.Vector3(Math.sin(yaw)*cos,Math.sin(pitch),Math.cos(yaw)*cos).multiplyScalar(radius));
    camera.up.set(0,1,0);camera.lookAt(target);camera.near=.01;camera.far=radius+baseSpan*5+100;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function frame(t){
    raf=0;if(disposed||contextLost)return;
    if(tween){
      if(tween.began===null)tween.began=t;
      const a=clamp((t-tween.began)/360,0,1),k=1-Math.pow(1-a,3);
      target.copy(tween.fromTarget).lerp(tween.toTarget,k);zoom=THREE.MathUtils.lerp(tween.fromZoom,tween.toZoom,k);
      if(a>=1)tween=null;
    }
    cameraUpdate();
    const keepAnim=animateSurfaces(t);
    renderer.render(scene,camera);renderLabels();
    if(changed){changed=false;onViewChange(getView());}
    if(tween||keepAnim)schedule();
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
      attr.needsUpdate=true;a.mesh.geometry.computeVertexNormals();a.mesh.geometry.computeBoundingSphere();if(a.line){const pa=a.line.geometry.attributes.position;for(let i=0;i<attr.count;i++)pa.setXYZ(i,attr.getX(i),attr.getY(i),attr.getZ(i));pa.needsUpdate=true;a.line.geometry.computeBoundingSphere();}
    }
    for(const a of pulses){if(a.start===null)a.start=now;a.material.opacity=a.base*(.62+.38*(Math.sin((now-a.start)*Math.PI*2/800)+1)/2);active=true;}
    return active;
  }
  function fitSpanForView(box=bounds,margin=1.18){const v=box.getSize(new THREE.Vector3()),sx=Math.abs(Math.cos(yaw)),sy=Math.abs(Math.sin(yaw)),horizontal=v.x*sx+v.z*sy,vertical=(v.x*sy+v.z*sx)*Math.sin(pitch)+v.y*Math.cos(pitch);return Math.max(1.0,Math.max(vertical,horizontal/Math.max(.26,aspect))*margin);}
  function fitMetrics(){
    if(bounds.isEmpty()){baseCenter.set(0,0,0);baseSpan=10;return;}
    bounds.getCenter(baseCenter);const v=bounds.getSize(new THREE.Vector3());
    // Safe fit even while rotating; includes compact portrait cards.
    const diag=Math.hypot(v.x,v.z),all=Math.hypot(diag,v.y);
    if(!hasFit)baseSpan=fitSpanForView();
    const s=Math.max(3,all*1.05);
    ground.position.set(baseCenter.x,bounds.min.y-.055,baseCenter.z);ground.scale.set(s*1.5,s*1.5,1);
    sun.target.position.copy(baseCenter);sun.position.copy(baseCenter).add(new THREE.Vector3(s*.6,s*1.1,s*.45));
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
    const desired=fitSpanForView(box,1.08);
    pan=[0,0];focusState(id);transition(c,clamp(baseSpan/desired,1,8),animate);return true;
  }
  function resetView({animate=true}={}){
    focusState(null);pan=[0,0];transition(baseCenter,1,animate);
  }
  function getView(){return {yaw,pitch,zoom,pan:[...pan],target:[target.x,target.z,target.y],focused,width,height,renderedSurfaces:surfaceCount,statusOutlineCount,animatedSurfaces:animated.length,heatArrowCount,pixelRatio:renderer.getPixelRatio()};}
  function setView(view={}){
    if(disposed)return;const oldYaw=yaw,oldPitch=pitch;
    tween=null;
    if(finite(view.yaw))yaw=wrapAngle(view.yaw);
    if(finite(view.pitch))pitch=clamp(view.pitch,.04,Math.PI/2-.006);
    if(finite(view.zoom))zoom=clamp(view.zoom,.35,8);
    if(Array.isArray(view.pan)&&view.pan.length>=2&&view.pan.slice(0,2).every(finite)){pan=view.pan.slice(0,2);target.copy(baseCenter);target.x+=pan[0];target.z+=pan[1];}
    schedule(oldYaw!==yaw||oldPitch!==pitch);
  }
  function setSurfaces(surfaces,{fit=false}={}){
    if(disposed||!Array.isArray(surfaces))return false;
    // The fingerprint is transient in memory; no geometry or names are persisted.
    const entries=surfaces.slice(0,24000).filter(s=>s&&Array.isArray(s.points)),key=JSON.stringify(entries.map(s=>[s.points,s.fill,s.stroke,s.opacity,s.attrs,s.room,s.component,s.kind,s.part,s.motion?.frames,s.motion?.loop,s.motion?.pulse]));
    if(key===lastKey&&!fit)return true;lastKey=key;
    clear();surfaceCount=0;statusOutlineCount=0;
    for(const s of entries){
      if(!s||!Array.isArray(s.points)||(finite(s.opacity)&&s.opacity<=0))continue;
      const built=polygonGeometry(s.points);if(!built)continue;
      const m=meta(s),geometry=built.geo;
      if(s.fill==='none'){const status=attr(s,'component-status');if(['invalid','unbound'].includes(status)&&colorOK(s.stroke)){const material=new THREE.MeshBasicMaterial({color:s.stroke});materials.set(Symbol('status'),material);statusOutlineCount++;const up=new THREE.Vector3(0,1,0);for(let i=0;i<built.points.length;i++){const a=built.points[i],b=built.points[(i+1)%built.points.length],v=b.clone().sub(a),length=v.length();if(length<1e-6)continue;const line=new THREE.Mesh(new THREE.CylinderGeometry(.019,.019,length,8),material);line.position.copy(a).lerp(b,.5);line.quaternion.setFromUnitVectors(up,v.normalize());line.userData={...m};line.renderOrder=2;modelGroup.add(line);if(m.room)pickables.push(line);}}
        geometry.dispose();continue;}
      const mesh=new THREE.Mesh(geometry,colorMaterial(s,m));mesh.userData={...m};
      const glass=m.part==='glass'||m.kind==='glass';mesh.receiveShadow=!glass;mesh.castShadow=!glass&&m.kind!=='floor'&&(s.opacity??1)>.75;
      if(glass)mesh.renderOrder=5;
      modelGroup.add(mesh);if(m.room)pickables.push(mesh);surfaceCount++;
      if(m.kind==='floor'&&built.points.every(p=>Math.abs(p.y-built.points[0].y)<.001)){const slabColor=new THREE.Color(colorOK(s.fill)?s.fill:'#d7dede').multiplyScalar(.77);const slabMat=new THREE.MeshStandardMaterial({color:slabColor,roughness:.92,side:THREE.DoubleSide});materials.set(Symbol('slab'),slabMat);for(let i=0;i<built.points.length;i++){const a=built.points[i],b=built.points[(i+1)%built.points.length],depth=.055,positions=[a.x,a.y,a.z,b.x,b.y,b.z,b.x,b.y-depth,b.z,a.x,a.y-depth,a.z],g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();const skirt=new THREE.Mesh(g,slabMat);skirt.receiveShadow=true;skirt.castShadow=true;modelGroup.add(skirt);}}
      bounds.union(geometry.boundingBox);if(m.room){let b=roomBounds.get(m.room);if(!b)roomBounds.set(m.room,b=new THREE.Box3());b.union(geometry.boundingBox);}
      // Outlines reserved for true openings and slab silhouettes, avoiding wall segmentation lines.
      let line=null;
      if(m.kind==='frame'||m.kind==='glass'||m.kind==='floor'||m.kind==='radiator'){
        const edgesGeo=new THREE.BufferGeometry().setFromPoints(built.points);
        line=new THREE.LineLoop(edgesGeo,edgeMaterial(s.stroke,m.kind==='frame'?.46:.23));
        line.renderOrder=glass?6:1;modelGroup.add(line);
      }
      if(s.motion?.pulse){const mat=mesh.material.clone();mat.transparent=true;mat.depthWrite=false;mesh.material=mat;materials.set(Symbol('pulse'),mat);pulses.push({material:mat,base:mat.opacity,start:null});}
      const frames=s.motion?.frames;
      if(Array.isArray(frames)&&frames.length>1&&frames.length<=32&&frames.every(f=>Array.isArray(f)&&f.length===geometry.attributes.position.count&&f.every(pointOK))){
        animated.push({mesh,line,frames,loop:!!s.motion.loop,start:null,last:null});
      }
    }
    dimensions();fitMetrics();
    if(!hasFit||fit){hasFit=true;focusState(null);pan=[0,0];zoom=1;target.copy(baseCenter);tween=null;}
    else if(focused&&!roomBounds.has(focused)){focusState(null);target.copy(baseCenter);zoom=1;tween=null;}
    if(focused&&!tween){const b=roomBounds.get(focused);if(b)b.getCenter(target);}
    schedule();return true;
  }
  function clearHeat(){const oldMaterials=new Set();heatGroup.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)oldMaterials.add(o.material);});heatGroup.clear();for(const m of oldMaterials)m.dispose();heatArrowCount=0;}
  function setHeatArrows(items){
    if(disposed)return false;const list=Array.isArray(items)?items.slice(0,2200).filter(a=>a&&finite(a.q)&&a.q!==0&&pointOK(a.from)&&pointOK(a.to)):[];
    const key=JSON.stringify(list.map(a=>[a.from,a.to,a.q,a.width,a.room]));if(key===heatKey)return true;heatKey=key;clearHeat();const colors=new Map(),up=new THREE.Vector3(0,1,0);
    for(const a of list){const start=threePoint(a.from),end=threePoint(a.to),direction=end.clone().sub(start),length=direction.length();if(length<.0001)continue;direction.normalize();const color=a.q>0?0xd87529:0x2583c4;let material=colors.get(color);if(!material){material=new THREE.MeshBasicMaterial({color,opacity:.94,transparent:true,depthWrite:false});colors.set(color,material);}
      const width=clamp(finite(a.width)?a.width:.045,.018,.13),headLength=Math.min(length*.43,Math.max(.09,width*3.25)),shaftLength=length-headLength,headRadius=Math.min(length*.25,width*1.35);
      const shaft=new THREE.Mesh(new THREE.CylinderGeometry(width*.37,width*.37,shaftLength,12),material),head=new THREE.Mesh(new THREE.ConeGeometry(headRadius,headLength,16),material);for(const [mesh,dist] of [[shaft,shaftLength/2],[head,shaftLength+headLength/2]]){mesh.position.copy(start).addScaledVector(direction,dist);mesh.quaternion.setFromUnitVectors(up,direction);mesh.renderOrder=10;mesh.userData={room:a.room??null,q:a.q};heatGroup.add(mesh);}heatArrowCount++;
    }schedule();return true;
  }
  function setRoomLabels(items){
    labelsRoot.textContent='';labelNodes.length=0;roomLabels=[];
    if(!Array.isArray(items))return;
    for(const item of items.slice(0,250)){
      if(!item||item.id==null||typeof item.name!=='string')continue;
      const id=String(item.id),name=item.name.slice(0,100),label=document.createElement('button');
      label.type='button';label.textContent=name;label.title=name;label.setAttribute('aria-label','Raum '+name+' fokussieren');
      css(label,{position:'absolute',transform:'translate(-50%,-50%)',border:'1px solid #ffffffcf',background:'#ffffffd9',borderRadius:'9px',padding:'4px 7px',color:'#36525f',font:'600 11px/1.1 system-ui,sans-serif',whiteSpace:'nowrap',maxWidth:'120px',overflow:'hidden',textOverflow:'ellipsis',boxShadow:'0 2px 6px #29404a20',cursor:'pointer',pointerEvents:'auto',zIndex:'1'});
      label.addEventListener('pointerdown',e=>e.stopPropagation());
      label.addEventListener('click',e=>{e.stopPropagation();if(focusRoom(id))onRoomSelect(id);});
      labelsRoot.appendChild(label);roomLabels.push({id,name,position:pointOK(item.position)?item.position.slice(0,3):null});labelNodes.push(label);
    }
    schedule();
  }
  function renderLabels(){
    for(let i=0;i<roomLabels.length;i++){
      const l=roomLabels[i],el=labelNodes[i],b=roomBounds.get(l.id);
      if(!b){el.hidden=true;continue;}
      let p=l.position?threePoint(l.position):b.getCenter(new THREE.Vector3()).setY(b.min.y+.12);
      p.project(camera);const visible=p.z>=-1&&p.z<=1&&Math.abs(p.x)<.94&&Math.abs(p.y)<.9&&(!focused||focused===l.id||zoom<1.6);
      el.hidden=!visible;if(visible){el.style.left=((p.x+1)*width/2)+'px';el.style.top=((1-p.y)*height/2)+'px';}
    }
  }
  const raycaster=new THREE.Raycaster();
  function pick(clientX,clientY){
    cameraUpdate();const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return null;
    raycaster.setFromCamera(new THREE.Vector2((clientX-r.left)/r.width*2-1,-((clientY-r.top)/r.height)*2+1),camera);
    const hit=raycaster.intersectObjects(pickables,false).find(a=>a.object.userData.room);return hit?.object.userData.room??null;
  }
  function manual({unfocus=false}={}){
    tween=null;if(unfocus)focusState(null);
  }
  function movePan(dx,dy){
    cameraUpdate();const scale=baseSpan/zoom/Math.max(1,height);
    const right=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0),up=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,1);
    // Pan in camera plane, preserving exact coordinates of the model.
    target.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);pan=[target.x-baseCenter.x,target.z-baseCenter.z];
  }
  function pointerDown(e){
    if(e.pointerType==='mouse'&&![0,1,2].includes(e.button))return;
    if(!pointers.size){moved=false;downRoom=pick(e.clientX,e.clientY);dragPan=e.button===1||e.button===2||e.shiftKey;manual();}
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY});
    if(pointers.size>1)moved=true;
    try{canvas.setPointerCapture(e.pointerId);}catch(err){}
    canvas.style.cursor='grabbing';e.preventDefault();
  }
  function pointerMove(e){
    const p=pointers.get(e.pointerId);if(!p)return;
    const old=[...pointers.values()].map(q=>({...q})),dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.x=e.clientX;p.y=e.clientY;
    if(Math.hypot(p.x-p.sx,p.y-p.sy)>5)moved=true;if(!moved)return;e.preventDefault();
    const ps=[...pointers.values()];
    if(ps.length>1){manual({unfocus:true});const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),d0=d(old[0],old[1]),d1=d(ps[0],ps[1]);if(d0>3&&d1>3)zoom=clamp(zoom*d1/d0,.35,8);movePan(((ps[0].x+ps[1].x)-(old[0].x+old[1].x))/2,((ps[0].y+ps[1].y)-(old[0].y+old[1].y))/2);schedule(true);}
    else if(dragPan){manual({unfocus:true});movePan(dx,dy);schedule(true);}
    else{yaw=wrapAngle(yaw+dx*.008);pitch=clamp(pitch+dy*.007,.04,Math.PI/2-.006);schedule(true);}
  }
  function pointerUp(e,cancel=false){
    if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);
    if(!pointers.size){canvas.style.cursor='grab';if(!cancel&&!moved&&!dragPan){const room=downRoom;if(room&&focusRoom(room))onRoomSelect(room);else{resetView();onRoomSelect(null);}}downRoom=null;}
  }
  function wheel(e){e.preventDefault();manual({unfocus:true});zoom=clamp(zoom*Math.exp(-e.deltaY*.0015),.35,8);schedule(true);}
  function key(e){
    const k=e.key;if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home','Escape'].includes(k))return;e.preventDefault();
    if(k==='Home'||k==='Escape'){resetView();return;}manual();
    if(k==='ArrowLeft')yaw=wrapAngle(yaw-.12);if(k==='ArrowRight')yaw=wrapAngle(yaw+.12);
    if(k==='ArrowUp')pitch=clamp(pitch+.1,.04,Math.PI/2-.006);if(k==='ArrowDown')pitch=clamp(pitch-.1,.04,Math.PI/2-.006);
    if(['+','=','-'].includes(k)){focusState(null);zoom=clamp(zoom*(k==='-'?1/1.17:1.17),.35,8);}
    schedule(true);
  }
  function resize(){if(disposed)return;const a=aspect;dimensions();if(a!==aspect){fitMetrics();if(focused)focusRoom(focused,{animate:false});}schedule();}
  const listeners=[['pointerdown',pointerDown],['pointermove',pointerMove],['pointerup',e=>pointerUp(e)],['pointercancel',e=>pointerUp(e,true)],['lostpointercapture',e=>pointerUp(e,true)],['wheel',wheel,{passive:false}],['keydown',key],['contextmenu',e=>e.preventDefault()],['dblclick',e=>{e.preventDefault();resetView();}],['webglcontextlost',e=>{e.preventDefault();contextLost=true;onError(new Error('WebGL-Kontext verloren'));}]];
  for(const [type,fn,opt] of listeners)canvas.addEventListener(type,fn,opt);
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;if(observer)observer.observe(layer);else window.addEventListener('resize',resize);
  function dispose(){
    if(disposed)return;disposed=true;if(raf)cancelAnimationFrame(raf);raf=0;tween=null;observer?.disconnect();if(!observer)window.removeEventListener('resize',resize);
    for(const [type,fn,opt] of listeners)canvas.removeEventListener(type,fn,opt);
    clear();clearHeat();ground.geometry.dispose();ground.material.dispose();texture?.dispose();renderer.dispose();renderer.forceContextLoss();layer.remove();pointers.clear();
  }
  dimensions();schedule();
  return {canvas,layer,setSurfaces,setRoomLabels,setHeatArrows,focusRoom,resetView,setView,getView,resize,dispose,pick};
}
