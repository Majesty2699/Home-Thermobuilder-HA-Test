import {ThermischeMessquelle} from './model/shared/thermische-messquelle.mjs?v=1.2.9';
import {ImportPruefung} from './model/shared/import-pruefung.mjs?v=1.2.9';
const {importKontext,importPruefstatus,offeneImportPruefpunkte}=ImportPruefung;
export {importPruefstatus,offeneImportPruefpunkte};
import {validateOutdoorAreas} from './model/gebaeude/aussenbereiche.mjs?v=1.2.9';
/** Physical marker positions are stored as integer centimetres from the room's upper-left bounding origin. */
export const markerKinds=Object.freeze({light:'Leuchte',sensor:'Messsensor',switch:'Schalter / Steckdose',fan:'Lüfter',cover:'Rollladen / Cover',window:'Fensterkontakt',door:'Türkontakt',climate:'Thermostat',consumer:'Elektroverbraucher'});
const positiveCm=v=>Number.isSafeInteger(v)&&v>=0&&v<=100000;
export function markerPosition(room,cm){
 if(!room||!Array.isArray(cm)||cm.length!==3||!cm.every(positiveCm)||!Number.isFinite(room.h)||cm[2]>room.h*100+1e-7)return null;
 const points=Array.isArray(room.points)&&room.points.length>=3?room.points:null,rects=Array.isArray(room.rects)?room.rects:[];
 const xs=points?points.map(p=>p[0]):rects.map(p=>p[0]),ys=points?points.map(p=>p[1]):rects.map(p=>p[1]);if(!xs.length||!ys.length)return null;
 const x=Math.min(...xs)+cm[0]/100,y=Math.min(...ys)+cm[1]/100,eps=1e-7;
 let inside=false;
 if(points){for(let i=0,j=points.length-1;i<points.length;j=i++){const [ax,ay]=points[j],[bx,by]=points[i],cross=(x-ax)*(by-ay)-(y-ay)*(bx-ax);if(Math.abs(cross)<eps&&x>=Math.min(ax,bx)-eps&&x<=Math.max(ax,bx)+eps&&y>=Math.min(ay,by)-eps&&y<=Math.max(ay,by)+eps)return [x,y,cm[2]/100];if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)inside=!inside;}}
 else inside=rects.some(([rx,ry,w,h])=>x>=rx-eps&&x<=rx+w+eps&&y>=ry-eps&&y<=ry+h+eps);
 return inside?[x,y,cm[2]/100]:null;
}
/** An unchanged, structurally valid saved position may be kept for geometry undo.
 * Never grant that exception to a new marker, another room or new coordinates. */
export function markerPositionUnveraendert(marker,bestand){
 const cm=marker?.positionCm;
 return !!bestand&&marker.id===bestand.id&&marker.room===bestand.room&&Array.isArray(cm)&&cm.length===3&&cm.every(positiveCm)&&Array.isArray(bestand.positionCm)&&bestand.positionCm.length===3&&cm.every((wert,i)=>wert===bestand.positionCm[i]);
}
export function defaultMarkerPosition(room,core,kind){
 const g=core.geometry(room),[x,y]=g.bbox,z=Math.max(0,Math.floor(Math.min(room.h,kind==='light'?Math.max(0,room.h-.1):1.2)*100));
 const cell=g.cells?.reduce((a,b)=>a[2]*a[3]>=b[2]*b[3]?a:b,[0,0,0,0]),p=g.polygon?g.anchor:[cell[0]+cell[2]/2,cell[1]+cell[3]/2],cm=[Math.round((p[0]-x)*100),Math.round((p[1]-y)*100),z];
 return markerPosition(room,cm)?cm:[0,0,z];
}
function rejectUnsafe(o,depth=0){if(depth>32)throw Error('Zu tief verschachtelte Projektdaten.');if(!o||typeof o!=='object')return;for(const [k,v] of Object.entries(o)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Ungültiger Projektschlüssel.');rejectUnsafe(v,depth+1);}}
export function parseProject(text,Core,LiveData){if(typeof text!=='string'||new TextEncoder().encode(text).length>1600000)throw Error('Projektdatei zu groß.');return validateModel(JSON.parse(text),Core,LiveData);}
export async function projectKey(m){const keys=m.rooms.map(r=>[r.id,r.points??r.rects,r.h]);const components=m.components.map(c=>[c.id,c.room,c.wall,c.type,c.width,c.height,c.offset,c.sill]);const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([keys,components])));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');}
/** Index nur für diese synchrone Archivprüfung: keine veralteten Modellbezüge
 * über Importe, Geometrie- oder Zuordnungsänderungen hinweg. Die Reihenfolge
 * je ID bewahrt die bisherigen Suchregeln (auch bei mehrdeutiger Roh-Eingabe). */
export function historyForModel(h,m){
 const rooms=new Set([...m.rooms,...(m.thermalZones??[])].map(r=>r.id));
 const bauteileNachId=new Map(),heizkoerperIds=new Set();
 for(const bauteil of m.components){
   const id=bauteil.id;
   if(!bauteileNachId.has(id))bauteileNachId.set(id,[]);
   bauteileNachId.get(id).push(bauteil);
   if(bauteil.type==='radiator')heizkoerperIds.add(id);
 }
 const gehoertZuRaum=(id,raum,typ)=>bauteileNachId.get(id)?.some(bauteil=>bauteil.room===raum&&(typ===undefined||bauteil.type===typ));
 for(const f of h.frames){
   const l=f.live;
   if([...Object.keys(f.radiators??{}),...Object.keys(f.radiatorSources??{})].some(k=>!heizkoerperIds.has(k)))throw Error('Verlauf enthält fremde Heizkörper.');
   for(const a of [l.temps,l.thermostats,l.targets,l.humidity,l.status?.rooms,f.co2,...Object.values(l.sampleTimes||{})])if(Object.keys(a||{}).some(k=>!rooms.has(k)))throw Error('Verlauf enthält fremde Raumdaten.');
   if((f.markers??[]).some(d=>d.coverOpenings&&!coverMembers(m,d.room,d.coverOpenings,bauteileNachId)))throw Error('Verlauf enthält fremde oder geänderte Rollladenöffnungen.');
   for(const ereignis of f.events??[]){
     const ziel=ereignis.ziel;
     if(ziel?.kind==='component'&&!gehoertZuRaum(ziel.id,ereignis.room))throw Error('Verlauf enthält fremdes Ereignisbauteil.');
     if(ziel?.kind==='marker'&&!f.markers?.some(marker=>marker.id===ziel.id&&marker.room===ereignis.room))throw Error('Verlauf enthält fremdes Ereignisobjekt.');
     const wechsel=ereignis.wechsel;
     if(wechsel?.geraet&&!f.devices.some(geraet=>geraet.id===wechsel.geraet.id&&geraet.kind===wechsel.geraet.kind&&geraet.room===ereignis.room))throw Error('Verlauf enthält fremdes Ereignisgerät.');
     if(wechsel?.marker&&(ziel?.kind!=='marker'||ziel.id!==wechsel.marker.id||!f.markers.some(marker=>marker.id===wechsel.marker.id&&marker.kind===wechsel.marker.kind&&marker.room===ereignis.room)))throw Error('Verlauf enthält fremdes Zustandsobjekt.');
     if(wechsel?.lueftung&&(ziel?.kind!=='component'||ziel.id!==wechsel.lueftung.id||!gehoertZuRaum(wechsel.lueftung.id,ereignis.room,'ventilation')))throw Error('Verlauf enthält fremdes Lüftungsereignis.');
     const kontakt=ereignis.kontakt;
     if(!kontakt)continue;
     const bauteil=bauteileNachId.get(kontakt.componentId)?.[0];
     if(!bauteil||!['window','balcony','door'].includes(bauteil.type)||bauteil.room!==ereignis.room||kontakt.leafId!==null&&!bauteil.panes?.some(feld=>feld.leaf?.id===kontakt.leafId))throw Error('Verlauf enthält fremden oder veränderten Öffnungskontakt.');
   }
   for(const rolle of f.customMeasurements??[]){
     if(rolle.scope==='room'&&!rooms.has(rolle.object)||rolle.scope==='component'&&!gehoertZuRaum(rolle.object,rolle.room))throw Error('Verlauf enthält fremde freie Messrollen.');
   }
   if(Object.keys(l.components||{}).some(k=>!bauteileNachId.has(k)))throw Error('Verlauf enthält fremde Bauteile.');
   if([...f.devices,...f.events,...f.schedules,...(f.energyConsumers??[]),...(f.markers??[])].some(d=>d.room&&!rooms.has(d.room)))throw Error('Verlauf enthält fremde Geräte-Räume.');
 }
 // The recorded measurement and position remain untouched; only the derived
 // placement flag is projected against the current physical model.
 const raeumeNachId=new Map(m.rooms.map(raum=>[raum.id,raum]));
 let geaendert=false;
 const frames=h.frames.map(frame=>{
   let frameGeaendert=false;
   const markers=(frame.markers??[]).map(marker=>{
     const placementValid=!!markerPosition(raeumeNachId.get(marker.room),marker.positionCm);
     if(placementValid===marker.placementValid)return marker;
     geaendert=frameGeaendert=true;
     return {...marker,placementValid};
   });
   return frameGeaendert?{...frame,markers}:frame;
 });
 return geaendert?{...h,frames}:h;
}
export function validateModel(m,Core,LiveData){const {types}=Core;Core.pruefeNordausrichtung(m);rejectUnsafe(m);if(m)validateImportIssues(m);if(m?.underlay!==undefined)Core.validateUnderlay(m.underlay);if(!m||![1,2,3,4,5,6,7,8,9,10,11,12,13].includes(m.version)||!Array.isArray(m.rooms)||!Array.isArray(m.components)||m.rooms.length>100||m.components.length>800)throw Error('Kein gültiges ThermoPlan-Projekt');if(m.geometryOnly!==undefined&&typeof m.geometryOnly!=='boolean')throw Error('Ungültiger Geometriemodus.');if(m.geometryImportNotes!==undefined&&(!Array.isArray(m.geometryImportNotes)||m.geometryImportNotes.length>200||m.geometryImportNotes.some(n=>typeof n!=='string'||n.length>400)))throw Error('Ungültige Importhinweise.');if(m.geometryLocked!==undefined&&typeof m.geometryLocked!=='boolean')throw Error('Ungültige Grundriss-Sperre.');const ids=new Set(),idok=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]+$/.test(s),isfin=(x,min=-1000,max=1000)=>Number.isFinite(x)&&x>=min&&x<=max;
 for(const r of m.rooms){Core.validateRoomReview(r,m.version);if(!Object.hasOwn(Core.zoneTypes,Core.zoneKind(r))||r.zoneTempConfirmed!==undefined&&typeof r.zoneTempConfirmed!=='boolean'||Core.specialOverlap(m,r))throw Error('Ungültiger Raumtyp oder Überlappung mit einer Sonderzone');if(!idok(r.id)||ids.has(r.id)||typeof r.name!=='string'||(r.points?!Core.validPoints(r.points):(!r.rects?.length||r.rects.length>30||!r.rects.every(a=>Array.isArray(a)&&a.length===4&&a.every(x=>isfin(x))&&a[2]>.01&&a[3]>.01)))||r.points&&m.version<3||!isfin(r.h,.1,20)||!isfin(r.temp,-50,60)||!isfin(r.actual,-50,60)||!isfin(r.air,0,50)||!isfin(r.ceilU,0,20)||!isfin(r.floorU,0,20)||!isfin(r.ceilT,-60,70)||!isfin(r.floorT,-60,70)||!r.walls||typeof r.walls!=='object')throw Error('Ungültige Raumdaten');Core.validateVentilation(r);ids.add(r.id);for(const v of Object.values(r.walls)){if(!v||!isfin(v.u,0,20)||!isfin(v.neighborT,-60,70)||typeof v.boundary!=='string'||v.thickness!==undefined&&(!isfin(v.thickness,.01,3)||m.version<3))throw Error('Ungültige Wandwerte');}}
 const raumIds=new Set(ids);
 for(const c of m.components){if(!idok(c.id)||ids.has(c.id)||!idok(c.wall)||!Object.hasOwn(types,c.type)||!isfin(c.width,.01,100)||!isfin(c.height,.01,100)||!isfin(c.offset,-100,100)||!isfin(c.sill,0,100)||!isfin(c.u??0,0,20)||!isfin(c.qn??0,0,100000)||!isfin(c.n??1,.1,5))throw Error('Ungültige Bauteildaten');if(!raumIds.has(c.room))throw Error('Bauteil '+c.id+': Raumzuordnung fehlt oder ist ungültig.');if(['radiator','ventilation'].includes(c.type)&&Core.isSpecial(m.rooms.find(r=>r.id===c.room)))throw Error('Heizkörper oder Lüftung in Sonderzonen nicht zulässig');Core.validateComponentLive(c);Core.validateOpeningThermal(c);Core.validateHeating(c);ids.add(c.id);}
 validateOutdoorAreas(m,Core);if(m.outdoorAreas?.length&&m.version<5)throw Error('Außenbereiche benötigen Projektformat 5.');Core.assertGroupMetadata(m);Core.assertWallGroups(m);Core.validiereFensterWertMethode(m);if(m.rooms.some(Core.isSpecial)&&m.version<2)throw Error('Sonderzonen erfordern Projektformat 2');ThermischeMessquelle.projektQuellenValidieren(m);if(!isfin(m.outside,-80,70)||!isfin(m.currentOutside,-80,70)||!isfin(m.flow,0,150)||!isfin(m.return,0,150))throw Error('Ungültige Temperatureinstellungen');Core.assertConstraints(m);Core.assertThermalAreas(m);if(Core.requiredProjectVersion(m)>m.version)throw Error('Neue Berechnungsdaten erfordern ein neueres Projektformat.');if(m.underlay&&new TextEncoder().encode(JSON.stringify(m)).length>800000)throw Error("Projekt mit Grundrissvorlage überschreitet 800.000 Bytes.");return m;}


/** These are historical import findings, not geometry; stale refs after edits degrade to report/room. */
export function validateImportIssues(model){
 const issues=model.geometryImportIssues;if(issues===undefined)return;
 if(!Array.isArray(issues)||issues.length>200)throw Error('Ungültige Importproblem-Liste.');
 const validId=v=>typeof v==='string'&&v.length>=1&&v.length<=120&&/^[-_a-zA-Z0-9]+$/.test(v)&&!['constructor','prototype','__proto__'].includes(v),ids=new Set();
 for(const x of issues){
  if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).some(k=>!['id','severity','message','room','wall','component'].includes(k))||!validId(x.id)||ids.has(x.id)||!['warning','error','info'].includes(x.severity)||typeof x.message!=='string'||!x.message.trim()||x.message.length>400||
    (x.room!==undefined&&!validId(x.room))||(x.wall!==undefined&&!validId(x.wall))||(x.component!==undefined&&!validId(x.component))||
    ((x.wall!==undefined||x.component!==undefined)&&x.room===undefined)||(x.wall!==undefined&&x.component!==undefined))throw Error('Ungültiger Importproblem-Verweis.');
  ids.add(x.id);
 }
}
/** Always resolve against current geometry; no copied/guessed coordinates for rejected objects. */
// A projection is scoped to one synchronous read of the current model. No stale global cache.
export function resolveImportIssue(model,issue,core,kontext=importKontext(model,core)){
 if(!issue?.room||issue.severity==='info')return null;
 const room=kontext.raum(issue.room);if(!room)return null;
 const g=kontext.geometrie(room),component=issue.component?kontext.bauteil(issue.component,room.id):null;
 const w=g.walls.find(w=>w.id===(component?.wall??issue.wall));
 if(component&&w&&Number.isFinite(component.offset)&&Number.isFinite(component.width)&&Number.isFinite(component.sill)&&Number.isFinite(component.height)&&component.offset>=-1e-8&&component.offset+component.width<=w.len+1e-8){
   let p=core.position(w,component.offset+component.width/2);
   if(component.type==='radiator'){const d=Number.isFinite(component.visualWallOffset)?Math.max(0,Math.min(.6,component.visualWallOffset)):.1;p=p.map((v,i)=>v-core.normal(w)[i]*d);}
   return {kind:'component',room:room.id,component:component.id,wall:w.id,position:[...p,Math.max(0,Math.min(room.h,component.sill+component.height/2))]};
 }
 if(issue.wall&&w)return {kind:'wall',room:room.id,wall:w.id,position:[...core.position(w,w.len/2),room.h/2]};
 const cell=g.cells?.reduce((a,b)=>a[2]*a[3]>=b[2]*b[3]?a:b,[0,0,0,0]);
 const p=g.polygon?g.anchor:[cell[0]+cell[2]/2,cell[1]+cell[3]/2];
 return {kind:'room',room:room.id,position:[...p,Math.min(room.h,.25)],stale:!!(issue.wall||issue.component)};
}

/** Derive known import findings from the current object's validated measurements.
 * Original report and explicit reviewer history are never changed here. Unknown findings stay open.
 */
export function importPruefUebersicht(modell,core,issues=modell?.geometryImportIssues??[]){
 const alle=[],offene=[],ziele=[];if(!issues.length)return {alle,offene,ziele};const kontext=importKontext(modell,core);
 for(const issue of issues){const befund=importPruefstatus(modell,issue,core,kontext),target=befund.offen?resolveImportIssue(modell,issue,core,kontext):null,zeile={issue,befund,target,details:null};if(befund.offen){zeile.details=describeImportIssue(modell,issue,core,kontext,{befund,target});offene.push(zeile);if(target)ziele.push(zeile);}alle.push(zeile);}
 return {alle,offene,ziele};
}

/** Readable, current context for historical import findings. Never invent missing objects or dimensions. */
export function describeImportIssue(model,issue,core,kontext=importKontext(model,core),vorberechnet=null){
 const target=vorberechnet?vorberechnet.target:resolveImportIssue(model,issue,core,kontext),r=target&&kontext.raum(target.room),c=target?.component&&kontext.bauteil(target.component,target.room),w=r&&target?.wall&&kontext.geometrie(r).walls.find(x=>x.id===target.wall),m=v=>Number.isFinite(v)?core.fmt(v,2)+' m':'nicht angegeben';
 const kind=c?core.types[c.type]?.label||c.type:target?.kind==='wall'?'Wand '+(core.sides[w?.side]||w?.id||''):'Raum';
 const label=r?r.name+' / '+kind:'Allgemeiner Importhinweis';
 let dimensions='',action='Prüfe die Angaben in der Originalplanung.';
 if(c){dimensions='Aktuell: Breite '+m(c.width)+', Höhe '+m(c.height)+', Unterkante '+m(c.sill)+', Abstand ab Wandanfang '+m(c.offset)+(w?', Wandlänge '+m(w.len):'')+'.';if(Number.isFinite(c.sourceWidth))dimensions+=' Importbreite: '+m(c.sourceWidth)+'.';}
 else if(w)dimensions='Lichte Wandlänge '+m(w.len)+', Raumhöhe '+m(r.h)+'.';
 else if(r)dimensions='Raumhöhe '+m(r.h)+'.';
 const befund=vorberechnet?.befund??importPruefstatus(model,issue,core,kontext),msg=befund.meldung;
 if(/nicht übernommen/i.test(msg))action=target?'Objekt fehlt im Modell. Öffne den Raum bzw. die Wand, vergleiche die Originalplanung und füge es nur bei bestätigten Maßen hinzu.':'Objekt fehlt. Vergleiche den Importbericht mit der Originalplanung; kein Bauteil kann markiert werden.';
 else if(target?.stale)action='Der ursprüngliche Bauteilbezug fehlt. Vergleiche die Originalplanung und den angezeigten Raum.';
 else if(/Glaswand|Wandkante|Öffnung reicht/i.test(msg))action='Prüfe die lichte Wandlänge, die Öffnungsbreite und beide seitlichen Abstände. Korrigiere im Editor nur mit bestätigten Maßen.';
 else if(/Montagehöhe/i.test(msg))action='Miss die Höhe der Unterkante über dem Boden und trage sie beim Heizkörper ein.';
 else if(/Wandstärke/i.test(msg))action='Miss die Wandstärke und bestätige den Wert in den Wandeigenschaften.';
 else if(/Raumhöhe|Wandhöhe/i.test(msg))action='Vergleiche die Höhe der Wand bzw. des Raums mit dem Original.';
 else if(issue?.severity==='info')action='Hinweis zur Importabdeckung; es ist keine Bauteilkorrektur erforderlich, sofern diese Angaben bewusst fehlen.';
 return {target,label,kind,dimensions,action:befund.aktion??action,message:msg,offen:befund.offen};
}

/** Only window/balcony members on the same wall and with aligned heads may share one blind. */
export function coverMembers(m,room,ids,bauteileNachId=null){
 if(!Array.isArray(ids)||ids.length<1||ids.length>16||new Set(ids).size!==ids.length||ids.some(id=>typeof id!=='string'||!/^[-_a-zA-Z0-9]{1,120}$/.test(id)))return null;
 const passt=c=>c.room===room&&['window','balcony'].includes(c.type);
 const members=ids.map(id=>bauteileNachId?bauteileNachId.get(id)?.find(passt):m.components?.find(c=>c.id===id&&passt(c)));
 if(members.some(c=>!c||![c.sill,c.height,c.width,c.offset].every(Number.isFinite)||c.height<=0||c.width<=0))return null;
 const first=members[0],top=first.sill+first.height;
 if(members.length>1&&(!first.groupId||members.some(c=>c.wall!==first.wall||c.groupId!==first.groupId||Math.abs(c.sill+c.height-top)>.025)))return null;
 return members;
}
export function coverChoices(m,room){
 const comps=(m.components??[]).filter(c=>c.room===room&&['window','balcony'].includes(c.type)),choices=[];
 for(const c of comps)if(coverMembers(m,room,[c.id]))choices.push({id:JSON.stringify([c.id]),name:c.name||((c.type==='balcony'?'Balkontür':'Fenster')+' '+c.id)});
 const groups=new Map();for(const c of comps)if(c.groupId){if(!groups.has(c.groupId))groups.set(c.groupId,[]);groups.get(c.groupId).push(c);}
 for(const rows of groups.values()){const ids=rows.map(c=>c.id).sort();if(ids.length>1&&coverMembers(m,room,ids))choices.push({id:JSON.stringify(ids),name:'Fenstergruppe · '+rows.map(c=>c.name||c.id).join(' + ').slice(0,110)});}
 return choices;
}
export function validateCoverMarkers(m,markers){
 const seen=new Set();for(const d of markers){if(d.coverOpenings==null)continue;const members=d.kind==='cover'?coverMembers(m,d.room,d.coverOpenings):null;if(!members||members.some(c=>seen.has(c.id)))throw Error('Rollladenöffnung fehlt, passt nicht zusammen oder ist bereits zugeordnet.');for(const c of members)seen.add(c.id);}
}
/** Transfer only device placement, never live state, HA entity IDs or consumer links. */
function cleanLayoutMarkers(m,markers,Core,{dateiLesen=false}={}){
 if(!Array.isArray(markers)||markers.length>80)throw Error('Geräteplan: maximal 80 Geräte.');
 const ids=new Set();validateCoverMarkers(m,markers);
 return markers.map(d=>{
  if(!d||typeof d.id!=='string'||!/^marker-[a-zA-Z0-9_-]{1,100}$/.test(d.id)||ids.has(d.id)||!Object.hasOwn(markerKinds,d.kind)||typeof d.label!=='string'||!d.label.trim()||d.label.length>120)throw Error('Ungültiger Gerätename, Typ oder ID.');
  const room=m.rooms.find(r=>r.id===d.room&&!Core.isSpecial(r));
  if(!markerPosition(room,d.positionCm))throw Error('Geräteplan enthält eine ungültige Raumposition.');
  ids.add(d.id);return {id:d.id,room:d.room,kind:d.kind,label:d.label.trim(),positionCm:[...d.positionCm],...(d.coverOpenings?{coverOpenings:[...d.coverOpenings]}:dateiLesen&&d.kind==='cover'&&d.coverOpenings===null?{coverOpenings:null}:{})};
 });
}
// An explicit null in the position file means the cover has no assigned opening.
// Older version-1 files without this field did not express a deletion. Null
// was already accepted by the file reader; no format or stored-profile migration.
export async function encodeMarkerLayout(m,markers,Core){return {format:'thermobuilder-device-layout',version:1,project:await projectKey(m),markers:cleanLayoutMarkers(m,markers,Core).map(d=>d.kind==='cover'&&!Object.hasOwn(d,'coverOpenings')?{...d,coverOpenings:null}:d)};}
export async function decodeMarkerLayout(m,data,Core){
 rejectUnsafe(data);if(data?.format!=='thermobuilder-device-layout'||data.version!==1||data.project!==await projectKey(m))throw Error('Geräteplan passt nicht exakt zu diesem Grundriss.');
 if(!Array.isArray(data.markers)||data.markers.some(d=>!d||Object.keys(d).some(k=>!['id','room','kind','label','positionCm','coverOpenings'].includes(k))))throw Error('Geräteplan darf nur Positionsdaten enthalten.');
 return cleanLayoutMarkers(m,data.markers,Core,{dateiLesen:true}).map(d=>({...d,entity:'',consumer:''}));
}
export function mergeMarkerLayout(existing,incoming){
 const merged=structuredClone(existing??[]);
 for(const d of incoming){
  const i=merged.findIndex(v=>v.id===d.id),neu={...d};
  const ausdruecklichEntfernt=Object.hasOwn(d,'coverOpenings')&&d.coverOpenings===null;
  if(ausdruecklichEntfernt)delete neu.coverOpenings;
  if(i>=0){const prev=merged[i];if(prev.room!==d.room||prev.kind!==d.kind)throw Error('Geräte-ID bereits mit anderem Raum oder Typ verbunden.');merged[i]={...neu,...(!Object.hasOwn(d,'coverOpenings')&&prev.coverOpenings?{coverOpenings:[...prev.coverOpenings]}:{}),entity:prev.entity??'',consumer:prev.consumer??''};}
  else merged.push(neu);
 }
 if(merged.length>80)throw Error('Zusammengeführter Geräteplan überschreitet 80 Geräte.');
 return merged;
}
