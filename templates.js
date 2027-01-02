/* Local reusable templates and explicit-unit measurement input. */
const TemplateTools=(()=>{
 const copy=v=>JSON.parse(JSON.stringify(v));
 const UNIT={m:1,cm:.01,mm:.001};
 function parseLength(value,unit='m'){
  if(!Object.hasOwn(UNIT,unit))return NaN;
  const m=String(value).trim().match(/^([+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+))\s*(mm|cm|m)?$/i);
  if(!m)return NaN;
  const n=Number(m[1].replace(',','.')),v=n*UNIT[(m[2]||unit).toLowerCase()]/UNIT[unit];
  return Number.isFinite(v)?Core.round(v,9):NaN;
 }
 function editedLength(value,unit,original,id=''){
  const n=parseLength(value,unit);
  if(!Number.isFinite(n))return NaN;
  // Do not round imported dimensions merely because a field was focused.
  if(Number.isFinite(original)&&Math.abs(n-original)<1e-8)return original;
  // Frame profiles and precise glass sizes are the existing detailed window measurements.
  if(unit==='m'&&id==='wthickness')return Core.round(n,3);
  return unit==='m'&&!['cgw','cgh','rad-depth'].includes(id)?Core.round(n,2):n;
 }
 const safeTypes=new Set(['room','component']);
 const id=()=>Core.uid();
 const numeric=(src,to,keys)=>{for(const k of keys)if(Number.isFinite(src[k]))to[k]=src[k];return to;};
 function constructionMeta(src,out,keys){if(typeof MaterialTools==="undefined")return;for(const k of keys){const c=MaterialTools.safeRecord(src[k]);if(c)out[k]=c;}}
 function cleanComponent(c){
  if(!c||!Object.hasOwn(Core.types,c.type))throw Error('Ungültige Bauteilvorlage.');
  const out={type:c.type,offset:c.offset,width:c.width,height:c.height,sill:c.sill,confirmed:false};
  constructionMeta(c,out,["uConstruction"]);
  for(const key of ['offset','width','height','sill'])if(!Number.isFinite(out[key]))throw Error('Ungültige Bauteilmaße.');
  numeric(c,out,['u','qn','n','glassW','glassH','glassLeft','glassBottom','ug','uf','psi']);if(c.panes!==undefined)out.panes=copy(c.panes).map(p=>p.leaf?{...p,leaf:{...p.leaf,contactSensor:''}}:p);if(c.windowWings!==undefined)out.windowWings=copy(c.windowWings);if(c.shutterThermal!==undefined)out.shutterThermal=copy(c.shutterThermal);for(const k of ['shutterVariant','shutterDepth'])if(Object.hasOwn(c,k))out[k]=c[k];Core.validateOpeningThermal(out);
  if(c.type==='radiator'){
   // Physical body and mounting belong to the reusable object, not its local sensor assignment.
   for(const key of ['radiatorKind','visualDepth','visualWallOffset'])if(Object.hasOwn(c,key))out[key]=c[key];
   if(Object.hasOwn(c,'thermostatMount'))Core.setThermostatMount(out,c.thermostatMount);
   if(c.radiatorReference){const {type,height,length}=c.radiatorReference;out.radiatorReference={type,height,length};}if(c.badheizkoerperReferenz){const {type,height,length}=c.badheizkoerperReferenz;out.badheizkoerperReferenz={type,height,length};}
   if(c.fanCurve){const {enabled,extraQN,n,source}=c.fanCurve;out.fanCurve={enabled,extraQN,n,source};}
   // A copied valve keeps its manufacturer curve, never the pressure of its original location.
   if(c.hydraulic){const {valve,curve,mode}=c.hydraulic;out.hydraulic={valve,dpKPa:null,curve:copy(curve)};if(mode!==undefined)out.hydraulic.mode=mode;}
   Core.validateHeating(out);
  }
  // Preserve geometric settings, but never copy HA entity bindings from the source room.
  for(const key of ['hinge','openDirection','ventDirection','doorMount'])if(c[key]!==undefined)out[key]=c[key];Core.validateComponentLive(out);
  return out;
 }
 function cleanWall(v,model){
  if(!v||typeof v!=='object')return null;
  const boundary=['outside','neighbor','adiabatic'].includes(v.boundary)?v.boundary:'outside';
  const out=numeric(v,{u:Number.isFinite(v.u)?v.u:.76,boundary,neighborT:Number.isFinite(v.neighborT)?v.neighborT:20},['thickness','width','d']);
  if(Array.isArray(v.patches))out.patches=copy(v.patches);
  constructionMeta(v,out,['uConstruction']);return out;
 }
 function cleanRoom(r,model){
  const wallProps={};for(const [k,v] of Object.entries(r.walls||{})){const w=cleanWall(v,model);if(w)wallProps[k]=w;}
  const out={id:r.id,name:r.name,rects:copy(r.rects||[]),walls:wallProps,confirmed:false,sensor:'',thermostat:''};
  numeric(r,out,['h','temp','actual','air','ceilU','ceilT','floorU','floorT','wallThickness','thickness']);
  constructionMeta(r,out,['ceilConstruction','floorConstruction']);
  if(r.ventilation!==undefined){Core.validateVentilation(r);out.ventilation=copy(r.ventilation);}
  if(r.kind!==undefined)out.kind=r.kind;
  if(Core.isSpecial(r))out.zoneTempConfirmed=false;for(const key of ['ceilPatches','floorPatches'])if(Array.isArray(r[key]))out[key]=copy(r[key]);
  // Format 11: outside is a project-independent physical reference, not a local zone or sensor ID.
  for(const key of ['ceilRef','floorRef'])if(r[key]==='outside')out[key]='outside';
  // Geometry versions may add an explicit point outline. Copy only structural data, never HA IDs.
  for(const key of ['vertices','polygon','points','outline'])if(Array.isArray(r[key]))out[key]=copy(r[key]);
  return out;
 }
 function captureRoom(model,r){
  const room=cleanRoom(r,model),components=model.components.filter(c=>c.room===r.id).map(c=>({...cleanComponent(c),wall:c.wall}));
  return {type:'room',room,components};
 }
 function captureComponent(c){return {type:'component',component:cleanComponent(c)};}
 function capture(model,selection){
  const r=model.rooms.find(r=>r.id===selection.room),c=model.components.find(c=>c.id===selection.component);
  if(c)return captureComponent(c);if(r)return captureRoom(model,r);throw Error('Bitte einen Raum oder ein Bauteil auswählen.');
 }
 function newTemplate(model,selection,name){
  name=String(name||'').trim();if(!name||name.length>80)throw Error('Vorlagenname: 1 bis 80 Zeichen.');
  return {id:id(),name,...capture(model,selection)};
 }
 function transformPoint(p,fx,fy){return [Core.round(fx(p[0]),6),Core.round(fy(p[1]),6),...p.slice(2)];}
 function transformOutline(value,fx,fy,mirror=false){
  if(Array.isArray(value)&&value.length>=2&&value.every(p=>Array.isArray(p)&&p.length>=2&&Number.isFinite(p[0])&&Number.isFinite(p[1]))){
   const transformed=value.map(p=>transformPoint(p,fx,fy));return mirror?transformed.reverse():transformed;
  }
  // Also accept nested rings; reversing each ring keeps winding stable after reflection.
  if(Array.isArray(value)&&value.every(Array.isArray))return value.map(v=>transformOutline(v,fx,fy,mirror));
  throw Error('Diese Raumkontur kann noch nicht kopiert werden.');
 }
 const near=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.001;
 function createRoom(model,template,mirror=false,name=null){
  if(!template||template.type!=='room'||!template.room||!Array.isArray(template.components))throw Error('Ungültige Raumvorlage.');
  if(model.rooms.length>=100||model.components.length+template.components.length>800)throw Error('Projektgrenze erreicht.');
  const old=cleanRoom(template.room,model),g=Core.geometry(old);
  if(!Number.isFinite(g.area)||g.area<=.001||!g.walls.length)throw Error('Die Raumvorlage hat keine gültige Kontur.');
  const bounds=model.rooms.map(r=>Core.geometry(r).bbox),left=bounds.length?Math.ceil((Math.max(...bounds.map(b=>b[2]))+.3)*100-1e-8)/100:0;
  const y=bounds.length?Core.round(g.bbox[1],2):0;
  const fx=x=>left+(mirror?g.bbox[2]-x:x-g.bbox[0]),fy=v=>y+v-g.bbox[1];
  const r={...old,id:id(),name:name||old.name+(mirror?' (gespiegelt)':' (Kopie)'),walls:{}};
  r.rects=old.rects.map(([x,y,w,d])=>[Core.round(fx(mirror?x+w:x),6),Core.round(fy(y),6),w,d]);
  for(const key of ['vertices','polygon','points','outline'])if(Array.isArray(old[key]))r[key]=transformOutline(old[key],fx,fy,mirror);
  if(mirror)for(const key of ['ceilPatches','floorPatches'])if(r[key])r[key]=r[key].map(p=>({...p,x:Core.round(g.bbox[2]-g.bbox[0]-p.x-p.width,9)}));const target=Core.geometry(r),links=new Map();
  if(Math.abs(target.area-g.area)>.001)throw Error('Raumfläche hat sich beim Kopieren verändert.');
  for(const wall of g.walls){
   const a=transformPoint(wall.a,fx,fy),b=transformPoint(wall.b,fx,fy);
   const paired=target.walls.find(w=>near(w.a,a)&&near(w.b,b)||near(w.a,b)&&near(w.b,a));
   if(!paired||Math.abs(paired.len-wall.len)>.001)throw Error('Raumwand konnte beim Kopieren nicht eindeutig zugeordnet werden.');
   const reversed=near(paired.a,b);links.set(wall.id,{wall:paired,reversed});
   if(old.walls[wall.id]){const v=r.walls[paired.id]=copy(old.walls[wall.id]);if(reversed&&v.patches)v.patches=v.patches.map(p=>({...p,x:Core.round(paired.len-p.x-p.width,9)}));}
  }
  const components=template.components.map(source=>{
   const c=cleanComponent(source),link=links.get(source.wall);
   if(!link)throw Error('Bauteil hat keine gültige Wandzuordnung.');
   const offset=link.reversed?Core.round(link.wall.len-c.offset-c.width,6):c.offset;
   if(offset<-.001||offset+c.width>link.wall.len+.001||c.sill<0||c.sill+c.height>r.h+.001)throw Error('Ein Bauteil passt nicht in die kopierte Wand.');
   if(mirror)mirrorFrame(c);
   return {...c,id:id(),room:r.id,wall:link.wall.id,offset};
  });
  // Copies are always outside the current plan; existing objects are not moved or changed.
  if(Array.isArray(r.points)&&r.points.length>=3)model.version=Math.max(model.version??1,3);
  model.rooms.push(r);model.components.push(...components);
  if(r.ceilRef==='outside'||r.floorRef==='outside')Core.upgradeProjectVersion(model);
  return r;
 }
 function mirrorFrame(c){if(c.type==='radiator'&&c.thermostatMount)Core.setThermostatMount(c,{...c.thermostatMount,side:c.thermostatMount.side==='left'?'right':'left'});if(['window','balcony'].includes(c.type)&&Number.isFinite(c.glassW)&&Number.isFinite(c.glassLeft))c.glassLeft=Core.round(c.width-c.glassW-c.glassLeft,9);if(c.panes)c.panes=c.panes.map(p=>({...p,left:Math.max(0,c.width-p.width-p.left),...(p.leaf?{leaf:{...p.leaf,operation:({turnLeft:'turnRight',turnRight:'turnLeft',tiltTurnLeft:'tiltTurnRight',tiltTurnRight:'tiltTurnLeft'}[p.leaf.operation]??p.leaf.operation),contactSensor:''}}:{})}));if(c.windowWings)c.windowWings=c.windowWings.slice().reverse().map(v=>({turnLeft:'turnRight',turnRight:'turnLeft',tiltTurnLeft:'tiltTurnRight',tiltTurnRight:'tiltTurnLeft'}[v]??v));if(['window','balcony','door'].includes(c.type)&&c.hinge!==undefined)c.hinge=c.hinge==='left'?'right':'left';return c;}
 function freeOffset(model,r,w,c,desired=0){
  if(c.width>w.len+.00001||c.height+c.sill>r.h+.00001||c.width<=0||c.height<=0||c.sill<0)throw Error('Vorlage passt nicht an diese Wand.');
  if(['radiator','ventilation'].includes(c.type)&&Core.isSpecial(r))throw Error('Keine Heizkörper oder Lüftung in Referenzzonen.');
  const limit=w.len-c.width,bauteile=model.components.filter(a=>a.room===r.id),obstacles=bauteile.filter(a=>a.wall===w.id);
  // Candidate boundaries merely propose positions. The room's existing object
  // review decides whether a candidate is physically valid (including depth,
  // other walls, and transverse wall junctions), not a second 2D collision rule.
  const grenzen=obstacles.flatMap(a=>[a.offset-c.width,a.offset+a.width]);
  for(const z of Core.wallJunctions(model,r,w))grenzen.push(z.lo-c.width,z.hi);
  if(c.type==='radiator'){
   grenzen.push(...Core.radiatorOffsetIntervals(model,r,w,c).flat());
   const waende=Core.geometry(r).walls;
   for(const a of bauteile.filter(a=>a.type==='radiator'&&a.wall!==w.id)){
    const wand=waende.find(v=>v.id===a.wall);if(!wand)continue;
    const {near,far}=Core.radiatorFootprint(a),normal=Core.normal(wand);
    const projektion=[a.offset,a.offset+a.width].flatMap(x=>[near,far].map(d=>{
     const p=Core.position(wand,x);return Core.wallOffset(w,p[0]-d*normal[0],p[1]-d*normal[1]);
    }));
    grenzen.push(Math.min(...projektion)-c.width,Math.max(...projektion));
   }
  }
  // Keep the precise desired offset and physical limits. Millimetre alternatives
  // are useful for angled boundaries, but neither a grid setting nor centimetre
  // rounding may destroy a measured gap when an exact position is already valid.
  const kandidaten=[desired,0,limit,...grenzen].flatMap(t=>[Core.round(t,9),Math.floor(t*1000+1e-8)/1000,Math.ceil(t*1000-1e-8)/1000]);
  const valid=t=>{
   if(t< -1e-9||t>limit+1e-9)return false;
   const candidate={...c,offset:t},modell={...model,components:[...model.components,candidate]};
   return !Core.roomObjectIssues(modell,r,[]).some(i=>i.id===candidate.id&&!i.code.endsWith('-unconfirmed'));
  };
  const result=[...new Set(kandidaten)].sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired)||b-a).find(valid);
  if(result===undefined)throw Error('Kein freier Platz an dieser Wand. Bitte andere Wand wählen.');
  return result;
 }
 function createComponent(model,template,roomId,wallId,mirror=false){
  if(!template||template.type!=='component')throw Error('Ungültige Bauteilvorlage.');
  if(model.components.length>=800)throw Error('Projektgrenze erreicht.');
  const r=model.rooms.find(r=>r.id===roomId),w=r&&Core.geometry(r).walls.find(w=>w.id===wallId);
  if(!w)throw Error('Bitte zuerst die Zielwand auswählen.');
  const c=cleanComponent(template.component),desired=mirror?w.len-c.width-c.offset:c.offset;
  if(mirror)mirrorFrame(c);
  const result={...c,id:id(),room:r.id,wall:w.id};
  result.offset=freeOffset(model,r,w,result,desired);model.components.push(result);return result;
 }
 const validTemplate=t=>t&&typeof t.id==='string'&&/^[a-z0-9_-]+$/i.test(t.id)&&typeof t.name==='string'&&t.name.length>0&&t.name.length<=80&&safeTypes.has(t.type)&&(t.type==='room'?!!t.room&&Array.isArray(t.components):!!t.component);
 const v11Template=t=>t.type==='room'&&(t.room?.ceilRef==='outside'||t.room?.floorRef==='outside');
 const v9Template=t=>(t.type==='room'?t.components:[t.component]).some(c=>c?.panes?.some(p=>p.leaf));
 const v8Template=t=>(t.type==='room'?t.components:[t.component]).some(c=>c&&Object.hasOwn(c,'doorMount'));
 const v7Template=t=>(t.type==='room'?t.components:[t.component]).some(c=>c?.panes?.some(Core.opaquePane));
 const v5Template=t=>(t.type==='room'?t.components:[t.component]).some(c=>c&&['shutterVariant','shutterDepth','windowWings'].some(k=>Object.hasOwn(c,k)));
 // Isolate outside-reference templates from older readers that would silently discard their reference.
 const speicherVersionen=[[11,v11Template],[9,v9Template],[8,v8Template],[7,v7Template],[5,v5Template],[1,()=>true]];
 const vorlagenSchluessel=version=>'thermobuilder-templates-v'+version;
 function readTemplates(storage){
  const read=k=>{try{const a=JSON.parse(storage.getItem(k)||'[]');return Array.isArray(a)?a.filter(validTemplate):[];}catch{return [];}};
  return [...speicherVersionen].reverse().flatMap(([version])=>read(vorlagenSchluessel(version))).slice(0,40);
 }
 function writeTemplates(storage,templates){
  if(!Array.isArray(templates)||templates.length>40||!templates.every(validTemplate))throw Error('Höchstens 40 gültige Vorlagen erlaubt.');
  const gruppen=new Map(speicherVersionen.map(([version])=>[version,[]]));
  for(const template of templates){const [version]=speicherVersionen.find(([,passt])=>passt(template));gruppen.get(version).push(template);}
  for(const [version] of speicherVersionen)storage.setItem(vorlagenSchluessel(version),JSON.stringify(gruppen.get(version)));
  return templates;
 }
 return {parseLength,editedLength,captureRoom,captureComponent,capture,newTemplate,createRoom,createComponent,readTemplates,writeTemplates};
})();
