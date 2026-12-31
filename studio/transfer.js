/* Per-tab handoff. No localStorage, server, HA, or automatic overwrite of a plan. */
const StudioTransfer=(()=>{
 const PREVIEW='thermobuilder-studio-preview-v1',INDEX='thermobuilder-studio-draft-index-v1',PREFIX='thermobuilder-studio-draft-v1:',MAX=1600000,MAX_DRAFTS=4;
 const validId=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id);
 const key=id=>{if(!validId(id))throw Error('Ungültiger Entwurfsschlüssel.');return PREFIX+id;};
 function safeValue(v,depth=0){if(depth>32)throw Error('Projekt ist zu tief verschachtelt.');if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(['__proto__','constructor','prototype'].includes(k))throw Error('Ungültiger Projektschlüssel.');safeValue(x,depth+1);}}
 function text(model,validate){safeValue(model);validate(model);const raw=JSON.stringify(model);if(new TextEncoder().encode(raw).length>MAX)throw Error('Projekt ist für den Sitzungsentwurf zu groß. Bitte JSON exportieren.');return raw;}
 function parse(raw,validate){if(typeof raw!=='string'||new TextEncoder().encode(raw).length>MAX)throw Error('Entwurfsdatei ungültig oder zu groß.');const m=JSON.parse(raw);safeValue(m);return validate(m);}
 function write(s,k,v){if(!s)throw Error('Tab-Speicher nicht verfügbar. Bitte JSON speichern und laden.');s.setItem(k,v);if(s.getItem(k)!==v)throw Error('Tab-Speicherung konnte nicht bestätigt werden.');}
 function list(s){if(!s)return [];const raw=s.getItem(INDEX);if(raw===null)return [];let rows;try{rows=JSON.parse(raw);}catch{throw Error('Entwurfsindex ist beschädigt. Keine vorhandenen Entwürfe werden überschrieben.');}if(!Array.isArray(rows)||rows.length>MAX_DRAFTS||rows.some(r=>!validId(r?.id)||typeof r.name!=='string'||!Number.isFinite(r.created))||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Ungültiger Entwurfsindex.');return rows;}
 function make(s,model,validate){
  const raw=text(model,validate),rows=list(s);const matching=rows.find(r=>s.getItem(key(r.id))===raw);if(matching)return matching.id;
  if(rows.length>=MAX_DRAFTS)throw Error('Maximal vier Sitzungsentwürfe. Bitte einen Entwurf erst als JSON sichern und dann entfernen.');
  const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');const k=key(id);if(s.getItem(k)!==null)throw Error('Entwurfsschlüssel bereits vorhanden.');
  write(s,k,raw);try{write(s,INDEX,JSON.stringify([...rows,{id,name:String(model.name??'Entwurf').slice(0,100),created:Date.now()}]));}catch(e){try{s.removeItem(k);}catch{}throw e;}return id;
 }
 function load(s,id,validate){if(!list(s).some(r=>r.id===id))throw Error('Dieser Sitzungsentwurf ist nicht vorhanden.');const raw=s.getItem(key(id));return parse(raw,validate);}
 function preview(s,model,validate,draftId=null){const raw=text(model,validate);if(draftId!==null&&!validId(draftId))throw Error('Ungültiger Entwurf.');write(s,PREVIEW,JSON.stringify({version:1,draftId,raw}));}
 function loadPreview(s,validate){const raw=s?.getItem(PREVIEW);if(!raw)return null;const p=JSON.parse(raw);if(p.version!==1||p.draftId!==null&&!validId(p.draftId))throw Error('Ungültige Studio-Übergabe.');return {model:parse(p.raw,validate),draftId:p.draftId};}
 function remove(s,id){const rows=list(s);if(!rows.some(r=>r.id===id))throw Error('Entwurf nicht gefunden.');const k=key(id);write(s,INDEX,JSON.stringify(rows.filter(r=>r.id!==id)));for(const suffix of ['','-recovery-v1','-vor-format4'])s.removeItem(k+suffix);}
 function issueTarget(m,id,core){
  const issue=(m?.geometryImportIssues??[]).find(x=>x?.id===id);
  if(!issue||!['warning','error'].includes(issue.severity))return null;
  const room=m.rooms?.find(r=>r.id===issue.room);if(!room)return null;
  const c=issue.component?m.components?.find(x=>x.id===issue.component&&x.room===room.id):null;
  // Even an out-of-bounds, actually imported opening remains editable. No fictional object is created for skipped imports.
  const walls=core.geometry(room).walls,w=walls.find(w=>w.id===(c?.wall??issue.wall));
  if(c&&w)return {kind:'component',room:room.id,component:c.id,wall:w.id};
  if(issue.wall&&w)return {kind:'wall',room:room.id,wall:w.id};
  return {kind:'room',room:room.id,stale:!!(issue.component||issue.wall)};
 }
 const FOCUS='thermobuilder-import-focus-v1';
 function focusScope(scope){return scope==='ha'||validId(scope);}
 function focusFingerprint(m,id,core){const t=issueTarget(m,id,core);if(!t)return null;const r=m.rooms.find(x=>x.id===t.room),c=t.component?m.components.find(x=>x.id===t.component):null,issue=m.geometryImportIssues.find(x=>x.id===id);return {target:t,token:JSON.stringify([m.name,m.version,r.id,r.points??r.rects,r.h,c&&[c.id,c.wall,c.type,c.width,c.height,c.offset,c.sill],issue.id,issue.severity,issue.room,issue.wall??null,issue.component??null])};}
 function setIssueFocus(s,m,id,scope,core){if(!focusScope(scope))throw Error('Ungültiger Editormodus.');const f=focusFingerprint(m,id,core);if(!f)throw Error('Importbezug nicht mehr vorhanden.');const payload=JSON.stringify({id,scope,token:f.token,created:Date.now()});if(payload.length>40000)throw Error('Importbezug zu groß.');write(s,FOCUS,payload);}
 function componentFocusFingerprint(m,id,core){
  const c=m?.components?.find(x=>x.id===id),r=c&&m.rooms?.find(x=>x.id===c.room),w=r&&core.geometry(r).walls.find(x=>x.id===c.wall);
  if(!c||!r||!w)return null;
  return {target:{kind:'component',room:r.id,component:c.id,wall:w.id,source:'component'},token:JSON.stringify([m.name,m.version,r.id,r.points??r.rects,r.h,c.id,c.wall,c.type,c.width,c.height,c.offset,c.sill])};
 }
 function setComponentFocus(s,m,id,scope,core){if(!focusScope(scope))throw Error('Ungültiger Editormodus.');const f=componentFocusFingerprint(m,id,core);if(!f)throw Error('Bauteil im Plan nicht mehr vorhanden.');const payload=JSON.stringify({id,scope,kind:'component',token:f.token,created:Date.now()});if(payload.length>40000)throw Error('Bauteilbezug zu groß.');write(s,FOCUS,payload);}
 function takeIssueFocus(s,m,scope,core){
  const raw=s?.getItem(FOCUS);if(!raw)return null;s.removeItem(FOCUS);
  try{if(raw.length>40000)return null;const p=JSON.parse(raw);if(!focusScope(scope)||p?.scope!==scope||typeof p.id!=='string'||typeof p.created!=='number'||Date.now()-p.created>120000||p.created>Date.now()+1000)return null;const f=p.kind==='component'?componentFocusFingerprint(m,p.id,core):focusFingerprint(m,p.id,core);return f&&f.token===p.token?f.target:null;}catch{return null;}
 }
 return {key,list,make,load,preview,loadPreview,remove,validId,issueTarget,setIssueFocus,setComponentFocus,takeIssueFocus};
})();
