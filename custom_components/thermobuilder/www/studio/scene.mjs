import {gueltigeLichtfarbe} from './messwerte.mjs?v=1.2.9';
import {erstelleSzenenEingaben} from './view/shared/szenen-eingaben.mjs?v=1.2.9';
import {tageslichtModell} from './tageslicht.mjs?v=1.2.9';
import {erstelleHimmelsAnzeige} from './view/shared/himmelsverlauf-anzeige.mjs?v=1.2.9';
import {klassifiziereMeldung,meldungsStile} from './statusmeldungen.mjs?v=1.2.9';
import {outdoorSurfaces} from './outdoor.mjs?v=1.2.9';
import {nachbarGeschossFlaechen,gebaeudeUmgebungFlaechen} from './gebaeudekontext.mjs?v=1.2.9';
import {markerKinds,markerPosition,coverMembers,resolveImportIssue,importPruefUebersicht} from './model.mjs?v=1.2.9';
/* Studio scene adapter. Existing thermal geometry stays the single source of truth. */
const NS='http://www.w3.org/2000/svg';
const LIMIT=Math.PI/2-.006;
const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const fmt=(n,d=0)=>n.toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
const roomId=s=>s.room??String(s.attrs??'').match(/(?:^|\s)data-room="([^"]+)"/)?.[1];
// Lower floors never occlude the selected floor from the cutaway camera.
const kontextBleibtImSchnitt=flaeche=>flaeche.points.every(punkt=>punkt[2]<=0);
import {messwertFarben as colors,studioRoomMetric} from './view/shared/raum-messwertanzeige.mjs?v=1.2.9';
export {overlayLegends,overlayLegend,studioRoomMetric} from './view/shared/raum-messwertanzeige.mjs?v=1.2.9';
export {nachbarGeschossFlaechen} from './gebaeudekontext.mjs?v=1.2.9';

/** Resolve each explicitly bound blind to its physical opening, independently of heat calculation. */
export function coverOverlay(model,snapshot={},previous={}){
 const out=Object.create(null),used=new Set();
 for(const marker of snapshot.markers??[]){
  if(marker.kind!=='cover'||!marker.coverOpenings)continue;
  const members=coverMembers(model,marker.room,marker.coverOpenings);if(!members||members.some(c=>used.has(c.id)))continue;
  const top=Math.max(...members.map(c=>c.sill+c.height)),bottom=Math.min(...members.map(c=>c.sill));
  const position=marker.status==='valid'&&finite(marker.coverPosition)&&marker.coverPosition>=0&&marker.coverPosition<=100?marker.coverPosition:null,status=position===null?(marker.status==='unbound'?'unbound':'invalid'):'valid';
  const prev=(previous.markers??[]).find(d=>d.id===marker.id&&d.room===marker.room&&d.status==='valid'&&JSON.stringify(d.coverOpenings)===JSON.stringify(marker.coverOpenings)),previousPosition=finite(prev?.coverPosition)&&prev.coverPosition>=0&&prev.coverPosition<=100?prev.coverPosition:null;
  for(const c of members){used.add(c.id);out[c.id]={position,previousPosition,status,top,bottom,label:String(marker.label??'Rollladen').slice(0,120)};}
 }
 return out;
}
const importColors={warning:meldungsStile.import.farbe,error:meldungsStile.import.farbe};
/** Import problems are historical validation findings, distinct from sensor overlays. */
export function importIssueHighlights(model,core,selectedId=null,uebersicht=importPruefUebersicht(model,core)){
 const grouped=new Map();
 for(const {issue,target,befund} of uebersicht.ziele){
  if(!Object.hasOwn(importColors,issue.severity))continue;
  const key=[target.kind,target.room,target.component??target.wall??''].join('|'),prev=grouped.get(key),selected=issue.id===selectedId;
  if(!prev)grouped.set(key,{...target,id:issue.id,severity:issue.severity,message:befund.meldung,count:1,selected});
  else{
   prev.count++;
   if(issue.severity==='error')prev.severity='error';
   if(selected){prev.id=issue.id;prev.message=befund.meldung;prev.selected=true;}
  }
 }
 return [...grouped.values()].sort((a,b)=>Number(b.selected)-Number(a.selected)||Number(b.severity==='error')-Number(a.severity==='error')).map(x=>({...x,color:importColors[x.severity]}));
}
const surfaceAttr=(s,k)=>String(s.attrs??'').match(new RegExp('(?:^|\\s)data-'+k+'="([^"]+)"'))?.[1];
export function importIssueForSurface(surface,highlights){
 const room=roomId(surface),component=surface.component??surfaceAttr(surface,'comp'),wall=surfaceAttr(surface,'wall');
 if(component)return highlights.find(x=>x.kind==='component'&&x.room===room&&x.component===component)??null;
 if(wall)return highlights.find(x=>x.kind==='wall'&&x.room===room&&x.wall===wall)??null;
 // A skipped opening/radiator is explicitly a room-level marker, not a fictional component or wall.
 return null;
}

function cutSignature(core,model,view,exterior){
  if(exterior)return 'outside';
  const a=Math.sin(view.yaw),b=Math.cos(view.yaw);
  return model.rooms.map(r=>core.geometry(r).walls.map(w=>{const n=core.normal(w),v=n[0]*a+n[1]*b;return v>.15?'1':v<-.15?'-':'0';}).join('')).join('|');
}
function anchor(row,core){return [...core.roomLabelAnchor(row.r,row.g),.12];}
// Live warnings are derived from actual assignments and explicit current HA readings only.
export function deviceAlert(bound,reading,live,notIntended=false,diagnosen=[]){return klassifiziereMeldung({gebunden:!!bound,erwartet:!notIntended,live,lesung:reading,diagnosen})?.art??null;}
const alertText=a=>meldungsStile[a]?.text??'Prüfen';
const alertColor=a=>meldungsStile[a]?.farbe??'#ff5368';
const details=(snapshot,entitaet)=>snapshot?.live?.geraeteDiagnosen?.[entitaet]??[];
export function contactAlerts(model,snapshot,core,live,selectedRoom=null,visibleDoors=null,notIntended=[],berechnungsRaeume=[]){
 // Prefer the actual result geometry for the exact original room reference.
 // If no matching result exists, only rooms with a warning need a projection.
 // This read-only index is local to the current label update, not persisted.
 const raeume=new Map(),geometrien=new Map(berechnungsRaeume.map(({r,g})=>[r,g])),waendeJeRaum=new Map();
 for(const raum of model.rooms)if(!raeume.has(raum.id))raeume.set(raum.id,raum);
 const wandLesen=(raum,id)=>{
  if(!waendeJeRaum.has(raum))waendeJeRaum.set(raum,new Map((geometrien.get(raum)??core.geometry(raum)).walls.map(wand=>[wand.id,wand])));
  return waendeJeRaum.get(raum).get(id);
 };
 return (model.components??[]).filter(c=>['window','balcony','door','ventilation'].includes(c.type)&&(!selectedRoom||c.room===selectedRoom)&&(c.type!=='door'||!visibleDoors||visibleDoors.has(c.id))).flatMap(c=>{
  const r=raeume.get(c.room);if(!r)return [];
  const leaves=(c.panes??[]).filter(p=>p.leaf);
  const items=leaves.length?leaves.map(p=>{
   const reading=snapshot?.live?.components?.[c.id]?.leaves?.[p.leaf.id];
   const state=deviceAlert(p.leaf.contactSensor,reading,live,notIntended.includes("component|"+c.id+"|leaf:"+p.leaf.id),details(snapshot,p.leaf.contactSensor));
   return {id:'sensor-'+c.id+'-'+p.leaf.id,state,fluegelMitte:p.left+p.width/2,z:c.sill+p.bottom+p.height/2,label:p.leaf.role==='door'?'Balkontür':'Fensterflügel',diagnosen:details(snapshot,p.leaf.contactSensor)};
  }):[{id:'sensor-'+c.id,state:deviceAlert(c.type==='ventilation'?c.ventStatus:c.contactSensor,snapshot?.live?.components?.[c.id],live,notIntended.includes('component|'+c.id+'|'+(c.type==='ventilation'?'ventStatus':'contactSensor')),details(snapshot,c.type==='ventilation'?c.ventStatus:c.contactSensor)),diagnosen:details(snapshot,c.type==='ventilation'?c.ventStatus:c.contactSensor),offset:c.offset+c.width/2,z:c.sill+c.height/2,label:core.types[c.type]?.label||c.type}];
  const hinweise=items.filter(q=>q.state);if(!hinweise.length)return [];
  const w=wandLesen(r,c.wall);if(!w)return [];
  let reverse=false;if(leaves.length){const t=core.tangent(w),n=core.normal(w);reverse=t[0]*n[1]-t[1]*n[0]>0;}
  return hinweise.map(q=>({id:q.id,room:r.id,component:c.type==="door"?c.id:undefined,marker:true,deviceAlert:q.state,color:alertColor(q.state),name:alertText(q.state),title:q.label+' · '+alertText(q.state)+(q.diagnosen?.length?' · '+q.diagnosen.map(meldung=>meldung.text).join(' · '):''),position:[...core.position(w,leaves.length?c.offset+(reverse?c.width-q.fluegelMitte:q.fluegelMitte):q.offset),Math.min(r.h,q.z)]}));
 });
}
/** Create a responsive 3D viewport with a functional local SVG fallback. No HA write APIs. */
export function createStudioScene({host,fallback,core,roomActivation='single',componentActivation='radiator',onRoomPreview=()=>{},onRoomSelect=()=>{},onImportIssueSelect=null,onComponentSelect=null,onHeatArrowSelect=null,onError=()=>{},onRendererMode=()=>{},rendererFactory=null}={}){
  if(!host||!fallback||!core)throw Error('Studio-Szene: Ziel, Ersatzansicht und Thermomodell erforderlich.');
  const doc=host.ownerDocument,svg=fallback.namespaceURI===NS?fallback:doc.createElementNS(NS,'svg');
  const ownsSvg=svg!==fallback;if(ownsSvg)fallback.append(svg);
  svg.setAttribute('role','img');svg.setAttribute('aria-label','Interaktive Ersatzansicht des Gebäudes');
  svg.setAttribute('tabindex','0');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
  Object.assign(svg.style,{width:'100%',height:'100%',display:'block',touchAction:'none',userSelect:'none',cursor:'grab'});
  let current=null,renderer=null,disposed=false,useWebGL=false,failed=false,signature='',fitPending=true,focused=null,cutTimer=0,sceneViewBox=null,letzteSzenenDaten=null;
  let view={yaw:-.65,pitch:.63,zoom:1,pan:[0,0]};
  let fallbackCenter=null,drag=null,lastClick=null,fallbackTween=0,fallbackDraw=0;
  const listeners=[];
  const hostDisplay=host.style.display,fallbackDisplay=fallback.style.display; const setVisible=gl=>{useWebGL=gl;host.hidden=!gl;fallback.hidden=gl;host.style.display=gl?hostDisplay:'none';fallback.style.display=gl?'none':fallbackDisplay||'block';svg.style.display=gl?'none':'block';/* Inactive render paths must not retain old interactive markers. Recovery redraws from current model. */if(gl){svg.replaceChildren();}else if(renderer){try{renderer.setRoomLabels([]);}catch{}}};
  setVisible(false);
  const notify=e=>{try{onError(e instanceof Error?e:new Error(String(e)));}catch{}};
  const rendererModus=modus=>{try{onRendererMode(modus);}catch{}};
  const err=e=>{if(disposed)return;failed=true;setVisible(false);renderFallback();rendererModus('fallback');notify(e);};
  function rows(){return current?.result?.rooms||[];}
  function metricMap(){const bedarf=new Map((current.modellbedarf?.rooms??[]).map(row=>[row.r.id,row]));return new Map(rows().map(row=>[String(row.r.id),current.messansichtenProRaum?.[row.r.id]&&!current.messansichtenProRaum[row.r.id].includes(current.overlay)?{status:'none',value:null,text:'',color:null}:studioRoomMetric(current.overlay==='heat'?(bedarf.get(row.r.id)??row):row,current.snapshot,current.overlay,current.model,current.temperaturSkala,current.messwertSkalen)]));}
  function compactMetric(m,overlay){if(!m?.text)return '';if(overlay==='heat')return m.text;if(overlay==='energy'&&finite(m.value))return fmt(m.value)+' W';if(overlay==='sensors')return m.status==='invalid'?'Störung':m.status==='unbound'?'Sensor fehlt':'OK';if(m.status==='invalid')return 'Offline';if(m.status==='unbound')return 'Nicht verknüpft';if(overlay==='lighting')return m.text.split(' · ')[0];if(overlay==='openings')return m.text.split(' · ')[0];if(overlay==='ventilation')return m.text.split(' · ')[0];return m.text.split(' · ')[0];}
  function markerLabels(){
    const filter={lighting:['light'],energy:['consumer'],openings:['cover','window','door'],ventilation:['fan'],temperature:['sensor','climate'],humidity:['sensor'],co2:['sensor'],activity:['light','fan','switch','cover','climate'],sensors:Object.keys(markerKinds),objects:Object.keys(markerKinds)}[current.overlay]??[];
    return (current.snapshot?.markers??[]).filter(m=>(filter.includes(m.kind)||m.id===current.selectedMarker||current.alertsEnabled&&(m.status==='unbound'&&!current.notIntended?.includes('marker|'+m.id+'|entity')||current.radiatorLive&&(m.status==='invalid'||m.diagnosen?.length)))&&(!current.selectedRoom||m.room===current.selectedRoom)).flatMap(m=>{const room=current.model.rooms.find(r=>r.id===m.room),pos=markerPosition(room,m.positionCm);if(!pos)return [];const alert=current.alertsEnabled?deviceAlert(m.status!=='unbound',m,current.radiatorLive,current.notIntended?.includes('marker|'+m.id+'|entity'),m.diagnosen):null,tone=alert?alertColor(alert):m.status==='unbound'?colors.unbound:m.status==='valid'?(m.kind==='light'&&m.lightOn===false?'#718da6':'#69e7cb'):colors.invalid,short=alert?alertText(alert):m.status==='valid'?(m.reading??'OK'):m.status==='unbound'?(current.notIntended?.includes('marker|'+m.id+'|entity')?'Nicht vorgesehen':'nicht verknüpft'):'unbekannt';return [{id:m.id,room:m.room,marker:true,selected:m.id===current.selectedMarker,deviceAlert:alert,color:tone,name:short.slice(0,28),title:(m.label??markerKinds[m.kind])+' · '+short+(m.kind==='light'&&m.lightOn===true?(m.lightColor?' · RGB '+gueltigeLichtfarbe(m.lightColor):' · Farbe unbekannt'):''),...(m.kind==='light'&&m.status==='valid'&&m.lightOn===true&&gueltigeLichtfarbe(m.lightColor)?{lightColor:gueltigeLichtfarbe(m.lightColor)}:{}),position:pos}];});
  }
  function issueHighlights(){return current.importHighlights??=[];}
  function issueLabels(issues=issueHighlights()){
   return issues.filter(x=>!current.selectedRoom||x.room===current.selectedRoom).slice(0,170).map(x=>{
    const prefix=x.severity==='error'?'KONFLIKT':'PRÜFEN',part=x.kind==='room'?'Raum':x.kind==='wall'?'Wand':core.types[current.model.components.find(c=>c.id===x.component)?.type]?.label||'Bauteil';
    return {id:x.id,room:x.room,marker:true,importIssue:true,selected:x.selected,color:x.color,name:(x.selected?'› ':'')+prefix+' · '+part+(x.count>1?' ('+x.count+')':''),title:prefix+' – '+x.message,position:x.position};
   });
  }
  function labels(metrics){
    const auswahl=current.previewRoom??current.selectedRoom;
    return rows().filter(row=>!core.isSpecial(row.r)).map(row=>{
    const m=metrics.get(String(row.r.id)),alert=current.alertsEnabled?deviceAlert(row.r.sensor,current.snapshot?.live?.status?.rooms?.[row.r.id]?.temps,current.radiatorLive,current.notIntended?.includes('room|'+row.r.id+'|sensor'),details(current.snapshot,row.r.sensor)):null;
    // Keep actual sensor warnings independent of a room's optional name label.
    // A compact alert marker contains no visible room name; selecting the room
    // moves the same warning into its single name label instead.
    if(current.raumlabelModus==='auswahl'&&row.r.id!==auswahl){
      if(!alert||current.exterior&&!current.autoExterior)return null;
      const diagnosen=details(current.snapshot,row.r.sensor);
      return {id:'raumtemperatur-'+row.r.id,room:String(row.r.id),name:'!',marker:true,deviceAlert:alert,color:alertColor(alert),title:row.r.name+' · Raumtemperatur: '+alertText(alert)+(diagnosen.length?' · '+diagnosen.map(meldung=>meldung.text).join(' · '):''),position:anchor(row,core)};
    }const raumtemperatur=studioRoomMetric(row,current.snapshot,'temperature',current.model,current.temperaturSkala),optional=!row.r.sensor&&current.notIntended?.includes('room|'+row.r.id+'|sensor');const zuhause=current.overlay==='none'||current.overlay==='temperature'||!current.overlay,untertitel=zuhause?(raumtemperatur.status==='valid'?raumtemperatur.text:alert||optional||current.messansichtenProRaum?.[row.r.id]&&!current.messansichtenProRaum[row.r.id].includes('temperature')?null:compactMetric(raumtemperatur,'temperature')):current.overlay==='heat'?compactMetric(m,'heat'):alert||optional&&m?.status==='unbound'?null:compactMetric(m,current.overlay);return {id:String(row.r.id),room:String(row.r.id),name:row.r.name,selected:auswahl===row.r.id,kompakt:current.raumlabelModus==='auswahl',subtitle:untertitel,bedarfGeschaetzt:current.overlay==='heat'&&m?.bedarfGeschaetzt===true,title:[row.r.name,alert?'Raumtemperatur: '+alertText(alert)+(details(current.snapshot,row.r.sensor).length?' · '+details(current.snapshot,row.r.sensor).map(meldung=>meldung.text).join(' · '):''):m?.text].filter(Boolean).join(' \u00b7 '),position:anchor(row,core),...(alert?{deviceAlert:alert,color:alertColor(alert)}:{})};
  }).filter(Boolean);}
  const szenenEingaben=erstelleSzenenEingaben({rollladenZustaende:coverOverlay,diagnosen:details});
  function options(){return szenenEingaben(current,view,{waermestromAuswahl:typeof onHeatArrowSelect==='function',bewegungReduziert:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches});}
  // Geometry depends on physical motion/status, not on unrelated analogue
  // room readings, snapshot timestamps, or the selected colour scale.
  function geometrieMesszustand(){
    const optionen=options(),live=optionen.live??{},kontaktFelder=(aktuell)=>aktuell?[aktuell.status,aktuell.open,aktuell.pruefgrund,aktuell.reason]:null;
    const bauteile=current.model.components.map(bauteil=>[bauteil.id,core.componentLiveState(bauteil,optionen),(bauteil.panes??[]).filter(feld=>feld.leaf).map(feld=>[feld.leaf.id,kontaktFelder(live.components?.[bauteil.id]?.leaves?.[feld.leaf.id])])]);
    const rolllaeden=Object.entries(optionen.studioCovers).map(([id,{previousPosition,...zustand}])=>[id,zustand]);
    const thermostate=Object.entries(optionen.studioThermostats).map(([id,zustand])=>[id,zustand.climate,zustand.status,zustand.notIntended,zustand.diagnosen.map(meldung=>[meldung.art,meldung.text])]);
    return JSON.stringify([bauteile,rolllaeden,thermostate,live.sensorErwartungen,optionen.studioNotIntended]);
  }
  function surfaces(){
    const items=[],arrows=[],metrics=metricMap(),issues=issueHighlights(),sichtVarianten=new Map();
    const renderKontext=core.berechnungsKontext(current.model);
    const wandNormalen=new Map(),bauteilNormalen=new Map();for(const raum of current.model.rooms){for(const wand of renderKontext.geometrie(raum).walls){const norm=core.normal(wand);wandNormalen.set(raum.id+"|"+wand.id,norm);}}for(const bauteil of current.model.components)bauteilNormalen.set(bauteil.id,wandNormalen.get(bauteil.room+"|"+bauteil.wall));
    let teilflaechen=[],dynamisch=!!current.autoExterior||!current.exterior;
    function sammleFlaechen(richtung,mask,aussen=current.exterior){teilflaechen=[];core.isoFlaechen(current.model,current.result,{component:current.selectedComponent}, {...options(),cut:!aussen,outside:aussen,cutFacingOverride:richtung,onSurface:s=>{
      const issue=s.attrs?.includes('data-part="thermostat"')?null:importIssueForSurface(s,issues);
      if(issue&&s.fill!=='none'){
       const attrs=String(s.attrs??'').replace(/\sdata-component-status="[^"]*"/g,'')+' data-import-issue="'+issue.id+'" data-component-status="import"'+(issue.selected?' data-import-issue-selected="true"':'');
       teilflaechen.push({...s,attrs,fill:issue.color,stroke:issue.color,motion:issue.selected?{...s.motion,pulse:true}:s.motion});
       return;
      }
      if(current.selectedComponent&&s.attrs?.includes('data-comp="'+current.selectedComponent+'"')&&(!current.selectedLeaf||s.attrs?.includes('data-facade-leaf="'+current.selectedLeaf+'"'))){teilflaechen.push({...s,stroke:'#6af2ff',attrs:s.attrs+' data-studio-selected="true"',motion:{...s.motion,pulse:true}});return;}
      teilflaechen.push(s);
    },onHeatArrow:a=>{if(mask===1)arrows.push(a);}},renderKontext);
    for(const flaeche of teilflaechen){const bauteil=surfaceAttr(flaeche,"comp"),wand=surfaceAttr(flaeche,"wall"),norm=bauteil?bauteilNormalen.get(bauteil):wand?wandNormalen.get(roomId(flaeche)+"|"+wand):null;const attrs=String(flaeche.attrs??"").replace(/\sdata-cut-wall="[^"]*"/g,"");const key=JSON.stringify({...flaeche,attrs});const bisher=sichtVarianten.get(key);if(bisher)bisher.mask|=mask;else sichtVarianten.set(key,{flaeche,norm,mask});}}
    if(current.autoExterior){sammleFlaechen(undefined,8,true);for(const [richtung,mask] of [[-1,1],[0,2],[1,4]])sammleFlaechen(richtung,mask,false);
      for(const {flaeche,norm,mask} of sichtVarianten.values())items.push(mask===15?flaeche:{...flaeche,cutaway:[norm?.[0]??0,norm?.[1]??0,mask&7,mask&8?1:0]});}
    else if(current.exterior){sammleFlaechen(undefined,1);for(const {flaeche} of sichtVarianten.values())items.push(flaeche);}else{for(const [richtung,mask] of [[-1,1],[0,2],[1,4]])sammleFlaechen(richtung,mask);for(const {flaeche,norm,mask} of sichtVarianten.values())items.push(norm&&mask!==7?{...flaeche,cutaway:[norm[0],norm[1],mask]}:flaeche);}
    if(items.length>22000&&dynamisch){items.length=0;sichtVarianten.clear();arrows.length=0;sammleFlaechen(undefined,1,current.autoExterior?fallbackInnen()<.5:current.exterior);for(const {flaeche} of sichtVarianten.values())items.push(flaeche);dynamisch=false;}
    const kontext=current.gebaeudeUmgebung?gebaeudeUmgebungFlaechen(current.model,core,current.theme,current.gebaeudeUmgebung,{gelaenderHoehe:current.railingHeight}):current.gebaeudekontext?nachbarGeschossFlaechen(current.model,core,current.theme,{gelaenderHoehe:current.railingHeight}):[];items.push(...(current.autoExterior?kontext.map(s=>kontextBleibtImSchnitt(s)?s:({...s,cutaway:[0,0,0,1]})):kontext));items.push(...outdoorSurfaces(current.model,core,{theme:current.theme,railingHeight:current.railingHeight}));return {items,arrows,metrics,issues,dynamisch};
  }
  let himmelsAnzeige=null,letzteHimmelsbahn=null,letzteHimmelsProjektion=null,letztesHimmelsModell=null,letzteHimmelsgroessen=null;
  function zeichneHimmel(projektionsKey){
    if(!current?.himmel||current.theme!=='tageslauf'){himmelsAnzeige?.ausblenden();letzteHimmelsbahn=null;return;}
    if(!himmelsAnzeige)himmelsAnzeige=erstelleHimmelsAnzeige(host.parentElement,core);
    const basis=host.parentElement.getBoundingClientRect();if(basis.width<20||basis.height<20){himmelsAnzeige.ausblenden();letzteHimmelsbahn=null;return;}
    const groessenKey=JSON.stringify(current.himmelsgroessen??null);if(letzteHimmelsbahn===current.himmel&&letzteHimmelsProjektion===projektionsKey&&letztesHimmelsModell===current.model&&letzteHimmelsgroessen===groessenKey)return;
    letzteHimmelsgroessen=groessenKey;letzteHimmelsbahn=current.himmel;letzteHimmelsProjektion=projektionsKey;letztesHimmelsModell=current.model;
    const grenzen=core.modelBounds(current.model);let projekt;
    if(renderer&&useWebGL&&renderer.projectScreen){
      const rect=host.getBoundingClientRect();projekt=p=>{const punkt=renderer.projectScreen(p);return punkt?[punkt[0]+rect.left-basis.left,punkt[1]+rect.top-basis.top]:null;};
    }else{
      const vb=svg.getAttribute('viewBox')?.split(' ').map(Number),rect=svg.getBoundingClientRect();
      if(vb?.length!==4||!vb.every(finite))projekt=()=>null;
      else{const k=Math.min(rect.width/vb[2],rect.height/vb[3]),projiziere=core.isoPunktProjektor(grenzen,view.yaw,view.pitch);projekt=p=>{const punkt=projiziere(p);return [(punkt[0]-vb[0])*k+rect.left-basis.left+(rect.width-vb[2]*k)/2,(punkt[1]-vb[1])*k+rect.top-basis.top+(rect.height-vb[3]*k)/2];};}
    }
    himmelsAnzeige.zeichnen(current.himmel,current.model,projekt,current.himmelsgroessen,grenzen);
  }
  function fallbackInnen(){if(!current?.autoExterior)return current?.exterior?0:1;return core.automatischerSchnittAnteil({modus:current.interiorMode??'auto',fokus:!!focused,zoom:view.zoom,breitePx:svg.clientWidth,hoehePx:svg.clientHeight,svgBox:sceneViewBox,bewegungReduziert:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,vorher:Number(svg.dataset.interiorBlend)||0});}
  function fallbackWaermeBewegung(){if(!current||useWebGL)return;const pausiert=doc.hidden||current.overlay==='heat'&&current.autoExterior&&fallbackInnen()<=.001;svg.classList.toggle('studio-animation-pause',doc.hidden);if(pausiert)svg.pauseAnimations?.();else svg.unpauseAnimations?.();}
  function fallbackSchnitt(){fallbackWaermeBewegung();if(!current?.autoExterior)return;const innen=fallbackInnen(),reduziert=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches,innenGruppe=svg.querySelector('[data-auto-inside]'),aussenGruppe=svg.querySelector('[data-auto-outside]');svg.dataset.interiorBlend=String(innen);
   for(const [gruppe,opacity] of [[innenGruppe,innen],[aussenGruppe,1-innen]])if(gruppe){gruppe.style.transition=reduziert?'':'opacity 200ms ease';gruppe.style.opacity=String(opacity);gruppe.style.pointerEvents=opacity>.5?'auto':'none';gruppe.classList.toggle('studio-animation-pause',opacity<=.001);}
   for(const node of svg.querySelectorAll('[data-building-context-cutaway]'))node.style.opacity=String(1-innen);
   for(const node of svg.querySelectorAll('[data-room-label],[data-studio-marker]:not([data-import-issue-marker])')){const sichtbar=node.hasAttribute('data-auswahl-label')?1:innen;node.style.opacity=String(sichtbar);node.style.pointerEvents=sichtbar>.5?'auto':'none';}
  }
  function applyFallbackBox(){
    if(!sceneViewBox)return;
    const [x,y,w,h]=sceneViewBox,cx=(fallbackCenter?.[0]??x+w/2)+view.pan[0],cy=(fallbackCenter?.[1]??y+h/2)+view.pan[1],z=clamp(view.zoom,.8,8);
    svg.setAttribute('viewBox',[cx-w/z/2,cy-h/z/2,w/z,h/z].join(' '));
    // Selected SVG room label is screen-sized, not enlarged with the model's zoom.
    const skalierung=Math.min(svg.clientWidth/(w/z),svg.clientHeight/(h/z));if(skalierung>0)for(const label of svg.querySelectorAll('[data-auswahl-label]')){label.setAttribute('font-size',String(11/skalierung));label.setAttribute('stroke-width',String(2/skalierung));for(const zeile of label.querySelectorAll('tspan[data-raumwert]')){zeile.setAttribute('font-size',String(10/skalierung));zeile.setAttribute('dy',String(12/skalierung));}}
    fallbackSchnitt();zeichneHimmel([view.yaw,view.pitch,cx,cy,z,svg.clientWidth,svg.clientHeight].join('|'));
  }
  function aktualisiereFallbackFarben(m){
    const weich=!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for(const node of svg.querySelectorAll('[data-zone-type]:not([data-zone-top])')){const metric=m.get(node.getAttribute('data-room'));if(!node.hasAttribute('data-presentation-base-fill')){node.setAttribute('data-presentation-base-fill',node.getAttribute('fill')??'#d7dede');node.setAttribute('data-presentation-base-opacity',node.getAttribute('fill-opacity')??'1');}node.style.transition=weich?'fill 500ms ease, fill-opacity 500ms ease':'';node.style.fill=metric?.color??node.getAttribute('data-presentation-base-fill');node.style.fillOpacity=metric?.color?(current.theme!=='neon'?'.72':'.44'):node.getAttribute('data-presentation-base-opacity');}
    for(const node of svg.querySelectorAll('[data-floor-boundary]:not([data-zone-top])')){const metric=m.get(node.getAttribute('data-room'));if(!node.hasAttribute('data-presentation-base-stroke'))node.setAttribute('data-presentation-base-stroke',node.getAttribute('stroke')??'#aabfc9');node.style.transition=weich?'stroke 500ms ease':'';node.style.stroke=metric?.color??node.getAttribute('data-presentation-base-stroke');node.style.strokeWidth=metric?.color&&['invalid','unbound'].includes(metric.status)?'2.3':'';}
  }
  function aktualisiereFallbackOeffnungen(){
    for(const node of svg.querySelectorAll('[data-studio-open-highlight],.studio-offener-fluegel')){
      const aktiv=current.overlay==='openings'&&node.getAttribute('data-studio-open-highlight')==='true'&&!node.hasAttribute('data-import-issue');
      node.classList.toggle('studio-offener-fluegel',aktiv);
    }
  }
  function fallbackPraesentationPfeile(){
    for(const node of svg.querySelectorAll('[data-heat-streams],[data-heat-arrow]'))node.remove();
    if(current.overlay!=='heat'||current.exterior&&!current.autoExterior)return;
    const pfeilSvg=core.isoWaermepfeileSVG(current.model,current.result,{}, {...options(),...(current.autoExterior?{cut:true,outside:false}:{}),arrows:true,heat:false});const temp=doc.createElementNS(NS,'svg');temp.innerHTML=pfeilSvg;const ziel=current.autoExterior?svg.querySelector('[data-auto-inside]')??svg:svg;for(const node of temp.querySelectorAll('[data-heat-arrow]')){if(!current.bewegungReduziert){const von=node.getAttribute('data-screen-from')?.split(',').map(Number),bis=node.getAttribute('data-screen-to')?.split(',').map(Number);if(von?.length===2&&bis?.length===2&&[...von,...bis].every(finite)&&Math.hypot(bis[0]-von[0],bis[1]-von[1])>6){const punkt=doc.createElementNS(NS,'circle'),bewegung=doc.createElementNS(NS,'animateMotion');punkt.setAttribute('r','2.3');punkt.setAttribute('fill','#fff6d8');punkt.setAttribute('data-heat-pulse','true');punkt.setAttribute('pointer-events','none');punkt.setAttribute('aria-hidden','true');bewegung.setAttribute('path','M '+von.join(' ')+' L '+bis.join(' '));bewegung.setAttribute('dur','1.6s');bewegung.setAttribute('repeatCount','indefinite');punkt.append(bewegung);node.append(punkt);}}ziel.insertBefore(node,ziel===svg&&fallbackLabelEbene?.parentNode===svg?fallbackLabelEbene:null);}
  }
  let fallbackLabelEbene=null,fallbackLabelEintraege=new Map();
  function zeichneFallbackLabel(label,[x,y],vorschau){
    const knoten=[];
      const text=doc.createElementNS(NS,'text');text.setAttribute('x',x);text.setAttribute('y',y);text.setAttribute('text-anchor','middle');text.setAttribute('font-size','12');text.setAttribute('font-weight','600');text.setAttribute('fill',['architectural','daylight'].includes(current.theme)?'#204354':'#eeffff');text.setAttribute('paint-order','stroke');text.setAttribute('stroke',['architectural','daylight'].includes(current.theme)?'#ffffff':'#091724');text.setAttribute('stroke-width','3');text.setAttribute('data-room',label.room??label.id);if(vorschau){text.setAttribute('data-room-preview','true');text.setAttribute('stroke','#75e6fa');}if(label.marker){text.setAttribute('data-studio-marker',label.id);text.setAttribute('fill',label.color);text.setAttribute('font-size','12');const dot=doc.createElementNS(NS,'circle');dot.setAttribute('cx',x);dot.setAttribute('cy',y-11);dot.setAttribute('r','5');dot.setAttribute('fill',label.lightColor??label.color);dot.setAttribute('stroke',label.lightColor?'#dcebf0':'#142331');if(label.lightColor)dot.setAttribute('data-light-color',label.lightColor);dot.setAttribute('data-room',label.room);dot.setAttribute('data-studio-marker',label.id);if(label.selected&&!label.importIssue){dot.setAttribute('data-event-selected','true');dot.setAttribute('stroke','#ffffff');dot.setAttribute('stroke-width','2');text.setAttribute('data-event-selected','true');}if(label.deviceAlert){if(meldungsStile[label.deviceAlert]?.blinken){dot.classList.add('thermostat-unbound');text.classList.add('thermostat-unbound');}dot.setAttribute('data-device-alert',label.deviceAlert);text.setAttribute('data-device-alert',label.deviceAlert);}if(label.importIssue){dot.setAttribute('data-import-issue-marker',label.id);text.setAttribute('data-import-issue-marker',label.id);if(label.selected){dot.setAttribute('stroke','#ffffff');dot.setAttribute('stroke-width','2');text.setAttribute('font-size','15');}}knoten.push(dot);}text.textContent=label.name;if(!label.marker){text.setAttribute("data-room-label",label.id);if(label.kompakt)text.setAttribute("data-auswahl-label","true");if(label.deviceAlert){text.setAttribute("data-device-alert",label.deviceAlert);const punkt=doc.createElementNS(NS,"tspan");punkt.textContent="\u25cf ";punkt.setAttribute("fill",alertColor(label.deviceAlert));if(meldungsStile[label.deviceAlert]?.blinken)punkt.setAttribute("class","thermostat-unbound");text.prepend(punkt);}if(label.subtitle){const zeile=doc.createElementNS(NS,"tspan");zeile.setAttribute("x",x);zeile.setAttribute("dy","13");zeile.setAttribute("font-size","10");zeile.setAttribute("data-raumwert","true");zeile.textContent=label.subtitle;if(label.bedarfGeschaetzt){zeile.setAttribute("fill","#f1bb3f");zeile.setAttribute("stroke","#493700");zeile.setAttribute("data-heat-value-source","norm-ersatz");}text.append(zeile);}}const title=doc.createElementNS(NS,'title');title.textContent=label.title??label.name;text.append(title);knoten.push(text);
    return knoten;
  }
  function renderFallbackLabels(m,issues){
    // Full SVG redraws (including WebGL recovery) detach the layer. Measurements alone
    // must not discard its text/marker nodes or reproject unchanged world positions.
    if(fallbackLabelEbene?.parentNode!==svg){
      for(const node of svg.querySelectorAll('[data-studio-marker],[data-room-label]'))node.remove();
      fallbackLabelEbene=doc.createElementNS(NS,'g');svg.append(fallbackLabelEbene);fallbackLabelEintraege=new Map();
    }
    const beschriftungen=typeof core.projectIso==='function'?[...(current.exterior&&!current.autoExterior?[]:[...markerLabels(),...(current.alertsEnabled?contactAlerts(current.model,current.snapshot,core,current.radiatorLive,current.selectedRoom,new Set([...svg.querySelectorAll('[data-part="door-leaf"]')].map(e=>e.getAttribute('data-comp'))),current.notIntended??[],rows()):[])]),...issueLabels(issues),...(current.exterior&&!current.autoExterior&&current.raumlabelModus!=='auswahl'?[]:labels(m))]:[];
    const naechste=new Map(),haeufigkeiten=new Map();let knotenIndex=0;
    for(const label of beschriftungen){
      const basis=JSON.stringify([!!label.marker,label.id,label.room]),nummer=haeufigkeiten.get(basis)??0;
      haeufigkeiten.set(basis,nummer+1);
      const id=basis+'|'+nummer,bisher=fallbackLabelEintraege.get(id),vorschau=!label.marker&&label.room===current.previewRoom;
      const projektion=JSON.stringify([view.yaw,view.pitch,label.position]);
      const darstellung=JSON.stringify([current.theme,vorschau,label]);
      const punkt=bisher?.projektion===projektion?bisher.punkt:core.projectIso(current.model,view.yaw,view.pitch,label.position);
      const unveraendert=bisher?.projektion===projektion&&bisher.darstellung===darstellung;
      const knoten=unveraendert?bisher.knoten:zeichneFallbackLabel(label,punkt,vorschau);
      if(!unveraendert)for(const alt of bisher?.knoten??[])alt.remove();
      for(const node of knoten){const ziel=fallbackLabelEbene.childNodes[knotenIndex++]??null;if(node!==ziel)fallbackLabelEbene.insertBefore(node,ziel);}
      naechste.set(id,{projektion,darstellung,punkt,knoten});
    }
    for(const [id,eintrag] of fallbackLabelEintraege)if(!naechste.has(id))for(const node of eintrag.knoten)node.remove();
    fallbackLabelEintraege=naechste;
  }
  function aktualisiereFallbackHintergrund(){
const tageslicht=current.theme==='tageslauf'?(current.tageslicht??tageslichtModell(current.model.northAzimuthDegrees,current.snapshot)):null;svg.style.transition=tageslicht&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?'background-color 500ms ease':'';svg.style.background=tageslicht?tageslicht.hintergrundVerlauf+' '+tageslicht.hintergrund:current.theme==='daylight'?'radial-gradient(ellipse at 38% 30%,#fbfaf6,#e2e8e5 65%,#c6d1d1)':current.theme==='architectural'?'#dce8e9':current.theme==='evening'?'radial-gradient(ellipse at 42% 42%,#65515b,#293045 55%,#151b2a 90%)':'#071723';
  }
  function renderFallback(){
    if(disposed||useWebGL||!current?.model||!current?.result)return;
    const m=metricMap(),issues=issueHighlights(),scene=core.isoSVG(current.model,current.result,{room:current.selectedRoom,component:current.selectedComponent},{...options(),...(current.autoExterior?{cut:true,outside:false}:{}),reducedMotion:true,smoothCutaway:true});
    svg.dataset.viewYaw=String(view.yaw);svg.dataset.viewPitch=String(view.pitch);    svg.innerHTML=scene.body;if(current.autoExterior){const innen=doc.createElementNS(NS,'g');innen.setAttribute('data-auto-inside','true');innen.append(...Array.from(svg.childNodes));const aussen=doc.createElementNS(NS,'g');aussen.setAttribute('data-auto-outside','true');aussen.innerHTML=core.isoSVG(current.model,current.result,{room:current.selectedRoom},{...options(),cut:false,outside:true,arrows:false,reducedMotion:true}).body;const idVorlage=new Map();for(const element of aussen.querySelectorAll('[id]')){const alt=element.id,neu='aussen-'+alt;idVorlage.set(alt,neu);element.id=neu;}for(const element of aussen.querySelectorAll('*'))for(const attr of Array.from(element.attributes)){let wert=attr.value;for(const [alt,neu] of idVorlage){wert=wert.replaceAll('url(#'+alt+')','url(#'+neu+')');if(wert==='#'+alt&&['href','xlink:href'].includes(attr.name))wert='#'+neu;}if(wert!==attr.value)element.setAttribute(attr.name,wert);}svg.append(innen,aussen);}for(const node of svg.querySelectorAll('[data-thermostat-state=offline],[data-thermostat-state=warning]'))node.classList.add('thermostat-unbound');
    sceneViewBox=core.ansichtOrbitBox(current.model,view.yaw,view.pitch);
    if(sceneViewBox.length!==4||!sceneViewBox.every(finite))sceneViewBox=[-400,-300,800,600];
    pulsBodenFallback(current.previewRoom??current.selectedRoom);
    if(current.selectedComponent)for(const node of svg.querySelectorAll('polygon[data-comp]'))if(node.getAttribute('data-comp')===current.selectedComponent&&(!current.selectedLeaf||node.getAttribute('data-facade-leaf')===current.selectedLeaf)){node.setAttribute('stroke','#6af2ff');node.setAttribute('stroke-width','2.3');node.setAttribute('data-studio-selected','true');}
    const tiefe=flaeche=>flaeche.points.reduce((summe,[x,y,z])=>summe+(x*Math.sin(view.yaw)+y*Math.cos(view.yaw))*Math.cos(view.pitch)+z*Math.sin(view.pitch),0)/flaeche.points.length;
    const kontext=(current.gebaeudeUmgebung?gebaeudeUmgebungFlaechen(current.model,core,current.theme,current.gebaeudeUmgebung,{gelaenderHoehe:current.railingHeight}):current.gebaeudekontext?nachbarGeschossFlaechen(current.model,core,current.theme,{gelaenderHoehe:current.railingHeight}):[]).slice().sort((a,b)=>tiefe(a)-tiefe(b)),outside=[...kontext,...outdoorSurfaces(current.model,core,{theme:current.theme,railingHeight:current.railingHeight})],projected=[],outdoorGroup=doc.createElementNS(NS,'g');svg.insertBefore(outdoorGroup,svg.firstChild);
    const aussenProjektor=outside.length?core.isoPunktProjektor(core.modelBounds(current.model),view.yaw,view.pitch):null;
    for(const s of outside){
      const ps=s.points.map(aussenProjektor);projected.push(...ps);
      const poly=doc.createElementNS(NS,'polygon');poly.setAttribute('points',ps.map(p=>p.slice(0,2).join(',')).join(' '));poly.setAttribute('fill',s.fill);poly.setAttribute('fill-opacity',String(s.opacity));poly.setAttribute('stroke',s.stroke);poly.setAttribute('stroke-width','1.2');if(s.kind==='context'){poly.setAttribute('data-building-context',s.attrs.match(/data-building-context="([^"]+)"/)?.[1]??'schematic');if(!kontextBleibtImSchnitt(s))poly.setAttribute('data-building-context-cutaway','true');poly.setAttribute('pointer-events','none');outdoorGroup.append(poly);continue;}poly.setAttribute('data-outdoor',String(s.attrs.match(/data-outdoor="([^"]+)"/)?.[1]??''));const part=s.attrs.match(/data-outdoor-part="([^"]+)"/)?.[1]??'';poly.setAttribute('data-outdoor-part',part);if(!part.startsWith('railing-')&&s.attrs.includes('data-outdoor-elevation="unknown"'))poly.setAttribute('stroke-dasharray','5 3');outdoorGroup.append(poly);
    }
    if(outside.length)sceneViewBox=core.ansichtOrbitBox(current.model,view.yaw,view.pitch,outside.flatMap(flaeche=>flaeche.points));
    aktualisiereFallbackFarben(m);
    for(const node of svg.querySelectorAll('polygon[data-comp],polygon[data-wall]')){
     if(node.getAttribute('data-part')==='thermostat')continue;
     const issue=importIssueForSurface({room:node.getAttribute('data-room'),component:node.getAttribute('data-comp')||undefined,attrs:'data-wall="'+(node.getAttribute('data-wall')??'')+'"'},issues);
     if(!issue)continue;
     node.setAttribute('data-import-issue',issue.id);node.setAttribute('fill',issue.color);node.setAttribute('fill-opacity',issue.selected?'.88':'.64');node.setAttribute('stroke',issue.color);node.setAttribute('stroke-width',issue.selected?'3.5':'2');
     if(issue.selected)node.setAttribute('data-import-issue-selected','true');
    }
    aktualisiereFallbackOeffnungen();fallbackPraesentationPfeile();renderFallbackLabels(m,issues);
    if(focused&&typeof core.projectIso==='function'){
      const row=rows().find(row=>String(row.r.id)===focused);fallbackCenter=row?core.projectIso(current.model,view.yaw,view.pitch,anchor(row,core)):null;
    }
    aktualisiereFallbackHintergrund();applyFallbackBox();
  }
  function aktualisiereWebGLLabels(data){
      const tuerSichtregeln=new Map();for(const flaeche of data.items.filter(s=>surfaceAttr(s,"part")==="door-leaf")){const id=surfaceAttr(flaeche,"comp"),regel=flaeche.cutaway;if(!tuerSichtregeln.has(id))tuerSichtregeln.set(id,regel??null);else{const bisher=tuerSichtregeln.get(id);tuerSichtregeln.set(id,bisher&&regel?[bisher[0],bisher[1],bisher[2]|regel[2]]:null);}}
      const kontaktHinweise=current.alertsEnabled?contactAlerts(current.model,current.snapshot,core,current.radiatorLive,current.selectedRoom,new Set(tuerSichtregeln.keys()),current.notIntended??[],rows()).map(hinweis=>({...hinweis,cutaway:hinweis.component?tuerSichtregeln.get(hinweis.component):undefined})):[];
      const innenLabel=label=>current.autoExterior?{...label,cutaway:label.cutaway?[...label.cutaway.slice(0,3),0]:[0,0,7,0]}:label;
      renderer.setRoomLabels([...(current.exterior&&!current.autoExterior&&current.raumlabelModus!=='auswahl'?[]:labels(data.metrics).map(label=>label.kompakt?label:innenLabel(label))),...issueLabels(data.issues),...(current.exterior&&!current.autoExterior?[]:[...markerLabels(),...kontaktHinweise].map(innenLabel))]);
  }
  function aktualisiereWebGLAnzeige(data){
    renderer.setSolarLighting?.(current.theme==='tageslauf'?(current.tageslicht??tageslichtModell(current.model.northAzimuthDegrees,current.snapshot)):null);
    renderer.setPresentationColors?.([...data.metrics].map(([id,m])=>({id,color:m.color,opacity:['invalid','unbound'].includes(m.status)?.32:.65})));renderer.setHeatArrows(current.overlay==='heat'&&(!current.exterior||current.autoExterior)?core.heatFlowArrows(current.model,current.result,{room:current.selectedRoom,component:current.selectedComponent},{...options(),...(current.autoExterior?{cut:true,outside:false}:{}),arrows:true}):[]);
    aktualisiereWebGLLabels(data);
      renderer.setOpeningHighlights?.(current.overlay==='openings');renderer.setPreviewRoom?.(current.previewRoom??current.selectedRoom,{boden:current.overlay!=='openings'});
  }
  function draw(fit=false){
    if(disposed||!current?.model||!current?.result)return;
    if(!renderer||!useWebGL){renderFallback();return;}
    try{
      const data=surfaces();current.dynamischerSchnitt=data.dynamisch;renderer.setCutawayMode?.(current.autoExterior?current.interiorMode??'auto':null);renderer.setStyle(current.theme==='tageslauf'?'daylight':['neon','evening','architectural','daylight'].includes(current.theme)?current.theme:'neon');
      signature=cutSignature(core,current.model,view,current.exterior);
      renderer.setSurfaces(data.items,{fit,praesentation:true});letzteSzenenDaten=data;aktualisiereWebGLAnzeige(data);renderer.resize();
    }catch(e){err(e);}
  }
  function queueFallbackDraw(){if(fallbackDraw||disposed)return;fallbackDraw=requestAnimationFrame(()=>{fallbackDraw=0;if(!disposed&&!useWebGL)renderFallback();});}
  // Retain the last valid cutaway while the camera is moving. Rebuilding surfaces,
  // labels and GPU buffers on every crossed wall angle blocks the render thread.
  // Reconcile exactly once after the final camera update; model/live edits still draw immediately.
  function queueViewDraw(){
    if(disposed||!useWebGL||!current)return;
    if(cutTimer)clearTimeout(cutTimer);cutTimer=0;
    // Camera-dependent visibility is updated by the native renderer; no CPU/GL rebuild.
    if(renderer?.cutawayOpacity&&current.dynamischerSchnitt)return;
    if(view.interacting)return;
    cutTimer=setTimeout(()=>{cutTimer=0;if(disposed||!useWebGL||!current)return;const next=cutSignature(core,current.model,view,current.exterior);if(next!==signature)draw(false);},100);
  }
  function tweenFallback(zoom,center){if(fallbackTween)cancelAnimationFrame(fallbackTween);const vb=sceneViewBox;if(!vb||globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){view.zoom=zoom;fallbackCenter=center;view.pan=[0,0];applyFallbackBox();return;}const base=[vb[0]+vb[2]/2,vb[1]+vb[3]/2],fromCenter=[(fallbackCenter?.[0]??base[0])+view.pan[0],(fallbackCenter?.[1]??base[1])+view.pan[1]],to=center??base,fromZoom=view.zoom,start=performance.now();view.pan=[0,0];const tick=now=>{const t=clamp((now-start)/340,0,1),k=1-Math.pow(1-t,3);view.zoom=fromZoom+(zoom-fromZoom)*k;fallbackCenter=[fromCenter[0]+(to[0]-fromCenter[0])*k,fromCenter[1]+(to[1]-fromCenter[1])*k];applyFallbackBox();if(t<1)fallbackTween=requestAnimationFrame(tick);else{fallbackTween=0;fallbackCenter=center;applyFallbackBox();}};fallbackTween=requestAnimationFrame(tick);}
  function pulsBodenFallback(id){for(const node of svg.querySelectorAll('polygon[data-room]')){const aktiv=current.overlay!=='openings'&&id!=null&&node.getAttribute('data-room')===id&&!node.hasAttribute('data-comp')&&!node.hasAttribute('data-wall')&&!node.hasAttribute('data-zone-top');node.classList.toggle('raum-boden-puls',aktiv);}}
  function previewRoom(id){if(!current)return;current.previewRoom=id??null;if(renderer&&useWebGL){if(current.raumlabelModus==='auswahl'&&letzteSzenenDaten)aktualisiereWebGLLabels({...letzteSzenenDaten,metrics:metricMap()});renderer.setPreviewRoom?.(id??current.selectedRoom,{boden:current.overlay!=='openings'});}else {pulsBodenFallback(id??current.selectedRoom);renderFallbackLabels(metricMap(),issueHighlights());applyFallbackBox();}}
  function focusRoom(id){
    if(disposed)return false;
    const row=rows().find(r=>String(r.r.id)===String(id));if(!row)return false;
    focused=String(id);if(renderer&&useWebGL)return renderer.focusRoom(focused,{animate:true});
    const from=fallbackCenter;renderFallback();const to=fallbackCenter;fallbackCenter=from;tweenFallback(2,to);return true;
  }
  function focusIssue(id){
    if(disposed||!current)return false;
    const issue=(current.model.geometryImportIssues??[]).find(x=>x.id===id),target=resolveImportIssue(current.model,issue,core);
    if(!target)return false;
    if(target.wall){
     const room=current.model.rooms.find(r=>r.id===target.room),wall=room&&core.geometry(room).walls.find(w=>w.id===target.wall);
     if(wall){const n=core.normal(wall);const yaw=Math.atan2(-n[0],-n[1])+.35;view={...view,yaw,pitch:.63};if(renderer&&useWebGL){renderer.setView({yaw,pitch:.63});draw(false);}else renderFallback();}
    }
    return focusRoom(target.room);
  }
  function focusComponent(raumId,bauteilId){
    if(disposed||!current)return false;const room=current.model.rooms.find(r=>r.id===raumId),component=current.model.components.find(c=>c.id===bauteilId&&c.room===raumId),wall=room&&component&&core.geometry(room).walls.find(w=>w.id===component.wall);
    if(!wall)return false;const normale=core.normal(wall),yaw=Math.atan2(-normale[0],-normale[1])+.35;view={...view,yaw,pitch:.63};if(renderer&&useWebGL){renderer.setView({yaw,pitch:.63});draw(false);}else renderFallback();return focusRoom(raumId);
  }
  function setPerspective(kamera){if(disposed||!finite(kamera?.yaw)||!finite(kamera?.pitch))return false;view.yaw=kamera.yaw;view.pitch=clamp(kamera.pitch,.04,LIMIT);if(renderer&&useWebGL)renderer.setView({yaw:view.yaw,pitch:view.pitch});if(current)draw(false);return true;}
  function getPerspective(){const aktiv=renderer&&useWebGL?renderer.getView():view;return {yaw:aktiv.yaw,pitch:aktiv.pitch};}
  // Only an intentional zoom-out near the fit scale leaves the room. Camera
  // rotations, modest zoom changes and programmatic focus transitions do not.
  // Preserve user direction even at a clamped minimum, e.g. before the room-focus tween starts.
  function benutzerZoom(vorher,jetzt,heraus=jetzt<vorher){if(current?.selectedRoom&&heraus&&jetzt<=1.15){onRoomSelect(null);reset();return true;}return false;}
  function reset(){
    focused=null;if(renderer&&useWebGL){renderer.resetView({animate:true});return;}
    tweenFallback(1,null);
  }
  function update(data){
    if(disposed||!data?.model||!data?.result)return;
    const prior=current;current={...data,theme:data.theme||'neon',overlay:data.overlay??'heat',snapshot:data.snapshot||{},coverPrior:prior?.model===data.model?prior.snapshot:{},bewegungReduziert:!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
    current.importHighlights=current.showImportIssues===false?[]:importIssueHighlights(current.model,core,current.selectedImportIssue,current.importUebersicht);
    const fit=data.fit===true||!prior;fitPending=fitPending||fit;if(fit&&(!prior||prior.model!==data.model)){if(fallbackTween)cancelAnimationFrame(fallbackTween);fallbackTween=0;view.zoom=1;view.pan=[0,0];fallbackCenter=null;focused=null;}
    // The automatic presentation and manual switches share the same persistent
    // colour layer. Do not retain stale geometry for changed selections or inputs.
    current.geometrieMesszustand=geometrieMesszustand();
    const direktVergleichen=['model','theme','gebaeudekontext','gebaeudeUmgebung','railingHeight','wallOpacity','doorOpacity','profileReady','raumlabelModus','selectedRoom','selectedComponent','selectedLeaf','exterior','autoExterior','interiorMode','showImportIssues','selectedImportIssue','bewegungReduziert','geometrieMesszustand'];
    const nurAnzeige=!fit&&prior&&(prior.overlay==='heat')===(current.overlay==='heat')&&direktVergleichen.every(key=>prior[key]===current[key]);
    if(nurAnzeige&&useWebGL&&letzteSzenenDaten){current.dynamischerSchnitt=prior.dynamischerSchnitt;aktualisiereWebGLAnzeige({...letzteSzenenDaten,metrics:metricMap()});if(letzteHimmelsProjektion!=null)zeichneHimmel(letzteHimmelsProjektion);}
    else if(nurAnzeige&&!useWebGL){const m=metricMap();aktualisiereFallbackFarben(m);aktualisiereFallbackOeffnungen();fallbackPraesentationPfeile();renderFallbackLabels(m,issueHighlights());pulsBodenFallback(current.previewRoom??current.selectedRoom);aktualisiereFallbackHintergrund();applyFallbackBox();}
    else draw(fit);if(useWebGL)fitPending=false;
    if(data.selectedRoom!=null&&String(data.selectedRoom)!==focused&&(!prior||prior.selectedRoom!==data.selectedRoom))focusRoom(data.selectedRoom);
    else if(prior?.selectedRoom!=null&&data.selectedRoom==null&&focused)reset();
  }
  const listen=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);listeners.push(()=>target.removeEventListener(type,fn,opts));};
  listen(doc,'visibilitychange',fallbackWaermeBewegung);
  listen(svg,'contextmenu',e=>e.preventDefault());
  listen(svg,'pointerdown',e=>{if(![0,1,2].includes(e.button))return;if(fallbackTween){cancelAnimationFrame(fallbackTween);fallbackTween=0;}drag={id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,pan:e.button===1||e.button===2||e.shiftKey,idRoom:e.target.closest?.('[data-room]')?.getAttribute('data-room'),idComponent:e.target.closest?.(componentActivation==='all'?'[data-comp]':'[data-radiator][data-comp]')?.getAttribute('data-comp'),componentPart:e.target.closest?.(componentActivation==='all'?'[data-comp]':'[data-radiator][data-comp]')?.getAttribute('data-part'),heatRoom:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-room'),heatDetail:e.target.closest?.('[data-heat-arrow]')?.getAttribute('data-heat-detail'),idIssue:e.target.closest?.('[data-import-issue],[data-import-issue-marker]')?.getAttribute('data-import-issue')||e.target.closest?.('[data-import-issue-marker]')?.getAttribute('data-import-issue-marker')};try{svg.setPointerCapture(e.pointerId);}catch{}});
  listen(svg,'pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;if(Math.hypot(drag.x-drag.startX,drag.y-drag.startY)<4&&!drag.moved)return;drag.moved=true;lastClick=null;
    if(drag.pan){const rect=svg.getBoundingClientRect();const units=Math.max((sceneViewBox?.[2]||800)/Math.max(1,rect.width),(sceneViewBox?.[3]||600)/Math.max(1,rect.height))/view.zoom;view.pan=[view.pan[0]-dx*units,view.pan[1]-dy*units];applyFallbackBox();}
    else{view.yaw-=dx*.009;view.pitch=clamp(view.pitch+dy*.009,.04,LIMIT);queueFallbackDraw();}
  });
  const end=(e,canceled=false)=>{if(!drag||drag.id!==e.pointerId)return;const d=drag;drag=null;if(!canceled&&!d.moved&&!d.pan){if(d.heatDetail&&d.heatRoom&&onHeatArrowSelect){lastClick=null;onHeatArrowSelect({room:d.heatRoom,detail:d.heatDetail});return;}if(d.idIssue&&onImportIssueSelect){lastClick=null;onImportIssueSelect(d.idIssue);return;}if(d.idComponent&&onComponentSelect){lastClick=null;onComponentSelect(d.idComponent,{part:d.componentPart});return;}if(roomActivation==='double'){const now=Number.isFinite(e.timeStamp)&&e.timeStamp>=0?e.timeStamp:performance.now(),prior=lastClick;lastClick={id:d.idRoom,at:now,x:e.clientX,y:e.clientY};if(prior&&prior.id===d.idRoom&&now>=prior.at&&now-prior.at<=420&&Math.hypot(e.clientX-prior.x,e.clientY-prior.y)<=24){lastClick=null;if(d.idRoom)focusRoom(d.idRoom);else reset();onRoomSelect(d.idRoom??null);}else onRoomPreview(d.idRoom);}else if(d.idRoom){focusRoom(d.idRoom);onRoomSelect(d.idRoom);}}};
  listen(svg,'pointerup',e=>end(e));listen(svg,'pointercancel',e=>end(e,true));listen(svg,'lostpointercapture',e=>end(e,true));
  listen(svg,'wheel',e=>{e.preventDefault();if(fallbackTween){cancelAnimationFrame(fallbackTween);fallbackTween=0;}const vorher=view.zoom;view.zoom=clamp(view.zoom*Math.exp(-e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?svg.clientHeight:1)*.0015),.8,8);if(!benutzerZoom(vorher,view.zoom,e.deltaY>0))applyFallbackBox();},{passive:false});
  listen(svg,'keydown',e=>{const pfeil=e.target.closest?.('[data-heat-arrow]');if(pfeil&&onHeatArrowSelect&&['Enter',' '].includes(e.key)){e.preventDefault();onHeatArrowSelect({room:pfeil.getAttribute('data-heat-room'),detail:pfeil.getAttribute('data-heat-detail')});}});
  listen(svg,'dblclick',e=>{e.preventDefault();if(roomActivation!=='double')reset();});
  listen(svg,'keydown',e=>{const moves={ArrowLeft:[.12,0],ArrowRight:[-.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};if(moves[e.key]){e.preventDefault();view.yaw+=moves[e.key][0];view.pitch=clamp(view.pitch+moves[e.key][1],.04,LIMIT);renderFallback();}else if(['+','=','-'].includes(e.key)){e.preventDefault();if(fallbackTween){cancelAnimationFrame(fallbackTween);fallbackTween=0;}const vorher=view.zoom;view.zoom=clamp(view.zoom*(e.key==='-'?1/1.17:1.17),.8,8);if(!benutzerZoom(vorher,view.zoom,e.key==='-'))applyFallbackBox();}else if(e.key==='Home'||e.key==='Escape'){e.preventDefault();reset();if(roomActivation==='double')onRoomSelect(null);}});

  async function init(){
    try{
      const factory=rendererFactory||(await import('../scene-3d.mjs?v=1.2.9')).createScene3D;if(disposed)return;
      // The WebGL canvas must have a laid-out parent to calculate initial dimensions.
      setVisible(true);
      renderer=factory(host,{presentation:'dashboard',heatArrowAnimation:true,schnittAnteilBerechnen:core.automatischerSchnittAnteil,roomActivation,componentActivation,onRoomPreview,onImportIssueSelect,onComponentSelect,onHeatArrowSelect,style:current?.theme||'neon',onRoomSelect:id=>{focused=id==null?null:String(id);onRoomSelect(id);},onFocusChange:id=>{focused=id==null?null:String(id);},onBenutzerZoom:benutzerZoom,onViewChange:v=>{view={...view,...v};queueViewDraw();},onProjectionChange:zeichneHimmel,onError:err});
      if(!renderer?.setSurfaces)throw Error('WebGL-Szene nicht verfügbar.');
      renderer.setView({yaw:view.yaw,pitch:view.pitch});draw(fitPending);fitPending=false;if(useWebGL)rendererModus('webgl');
      if(focused)focusRoom(focused);
      if(renderer.canvas)listen(renderer.canvas,'webglcontextrestored',()=>{
        if(disposed||!failed)return;failed=false;setVisible(true);renderer.resize();draw(true);if(useWebGL)rendererModus('webgl');
      });
    }catch(e){err(e);}
  }
  void init();
  // SVG has no renderer resize event. Reproject only when its visible viewport changes.
  const himmelsResize=typeof ResizeObserver==="function"?new ResizeObserver(()=>{if(!disposed&&!useWebGL&&current&&(current.autoExterior||current.himmel||current.raumlabelModus==='auswahl'&&(current.previewRoom??current.selectedRoom)))applyFallbackBox();}):null;himmelsResize?.observe(host.parentElement);himmelsResize?.observe(svg);
  function dispose(){
    if(disposed)return;disposed=true;himmelsResize?.disconnect();if(cutTimer)clearTimeout(cutTimer);if(fallbackTween)cancelAnimationFrame(fallbackTween);if(fallbackDraw)cancelAnimationFrame(fallbackDraw);for(const off of listeners.splice(0))off();himmelsAnzeige?.dispose();renderer?.dispose();renderer=null;current=null;drag=null;
    if(ownsSvg)svg.remove();else svg.textContent='';
  }
  return {update,previewRoom,focusRoom,focusIssue,focusComponent,setPerspective,getPerspective,reset,dispose};
}


