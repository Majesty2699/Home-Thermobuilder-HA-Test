/* D27: bounded per-origin project recovery. No network or cross-origin storage. */
const ProjectStorage=(()=>{
 const DEFAULT_KEY='thermoplan-project-v1',MAX_PROJECT=1600000;
 const clean=(v,n=100)=>String(v??'').trim().slice(0,n);
 const bound=(v,min,max,d)=>Number.isInteger(v)?Math.max(min,Math.min(max,v)):d;
 function create(storage,{key=DEFAULT_KEY,validate=m=>m,memoryOnly=false,historyLimit=12,checkpointLimit=8,budgetChars=700000,maxProjectChars=MAX_PROJECT}={}){
  historyLimit=bound(historyLimit,1,25,12);checkpointLimit=bound(checkpointLimit,1,15,8);budgetChars=bound(budgetChars,500,1300000,700000);maxProjectChars=bound(maxProjectChars,500,MAX_PROJECT,MAX_PROJECT);
  const journalKey=key+'-recovery-v1';let expectedActive,blocked=false,activeKnown=false,serial=0;
  let memoryIndex=null,lastIndexRaw=null;
  const empty=()=>({version:1,items:[]});
  function read(k){if(memoryOnly)return k===journalKey?memoryIndex:null;if(!storage)throw Error('Browserspeicher nicht verfügbar.');return storage.getItem(k);}
  function write(k,raw){if(memoryOnly){if(k===journalKey)memoryIndex=raw;return;}if(!storage)throw Error('Browserspeicher nicht verfügbar.');storage.setItem(k,raw);if(storage.getItem(k)!==raw)throw Error('Speicherung konnte nicht bestätigt werden.');}
  function parseProject(raw){
   if(typeof raw!=='string'||raw.length>maxProjectChars)throw Error('Projektdatei ungültig oder zu groß.');
   const model=JSON.parse(raw);return validate(model);
  }
  function projectText(model){
   const raw=typeof model==='string'?model:JSON.stringify(model);
   parseProject(raw);return raw;
  }
  // Keep the readable export where possible, but never expand an accepted
  // compact project past the very same file-import bound.
  function exportProject(model){
   const kompakt=JSON.stringify(model),formatiert=JSON.stringify(model,null,2);
   return formatiert.length<=maxProjectChars?formatiert:kompakt;
  }
  function loadActive(){
   if(memoryOnly)return {ok:true,exists:false};
   let raw;try{raw=read(key);expectedActive=raw;activeKnown=true;if(raw===null){blocked=false;return {ok:true,exists:false};}
    const model=parseProject(raw);blocked=false;return {ok:true,exists:true,model};
   }catch(e){blocked=true;return {ok:false,exists:typeof raw==='string',message:'Autosave nicht geladen; vorhandener Stand bleibt unverändert. '+e.message};}
  }
  function saveActive(model){
   if(memoryOnly)return {ok:true,session:true};
   try{
    if(blocked)throw Error('Alter Autosave wurde nicht geladen oder ein anderer Tab hat ihn geändert. Bestehenden Stand exportieren und ausdrücklich übernehmen oder neu laden.');
    if(!activeKnown){const initial=loadActive();if(!initial.ok)throw Error(initial.message);}
    const raw=projectText(model),previous=read(key);
    if(previous!==expectedActive){blocked=true;throw Error('Der Autosave wurde in einem anderen Tab verändert. Kein Überschreiben. Aktuellen Entwurf als JSON sichern.');}
    if(raw!==previous)write(key,raw);expectedActive=raw;return {ok:true};
   }catch(e){return {ok:false,message:'Autosave nicht bestätigt. '+e.message};}
  }
  function rawActive(){return read(key);}
  function replaceActive(model,expectedRaw){
   if(memoryOnly)return {ok:false,message:'Keine lokale HA-Speicherung.'};
   try{
    const raw=projectText(model);
    if(read(key)!==expectedRaw)throw Error('Autosave hat sich erneut geändert. Erneut exportieren.');
    write(key,raw);expectedActive=raw;activeKnown=true;blocked=false;return {ok:true};
   }catch(e){return {ok:false,message:'Autosave nicht ersetzt. '+e.message};}
  }
  function readIndex(){
   const raw=read(journalKey);lastIndexRaw=raw;if(raw===null)return empty();
   if(typeof raw!=='string'||raw.length>1300000)throw Error('Wiederherstellungsindex zu groß oder ungültig. Original nicht überschrieben.');
   const v=JSON.parse(raw);
   if(!v||v.version!==1||!Array.isArray(v.items)||v.items.length>40)throw Error('Ungültiger Wiederherstellungsindex. Original nicht überschrieben.');
   const seen=new Set();
   for(const a of v.items){
    if(!a||typeof a.id!=='string'||!/^[a-zA-Z0-9_-]{1,80}$/.test(a.id)||seen.has(a.id)||!['manual','switch','history'].includes(a.kind)||!Number.isFinite(a.time)||a.time<0||a.time>8640000000000000||typeof a.name!=='string'||a.name.length>100||typeof a.projectName!=='string'||a.projectName.length>100||!a.project||typeof a.project!=='object'||Array.isArray(a.project))throw Error('Ungültiger Sicherungseintrag. Original nicht überschrieben.');
    seen.add(a.id);
   }
   return v;
  }
  function persist(v,expected=lastIndexRaw){
   const raw=JSON.stringify(v);
   if(raw.length>budgetChars)throw Error('Sicherungsspeicher voll. Geschützte Sicherungspunkte exportieren und bei Bedarf bewusst löschen.');
   if(read(journalKey)!==expected)throw Error('Sicherungsindex wurde zwischenzeitlich verändert. Erneut öffnen und prüfen.');
   write(journalKey,raw);lastIndexRaw=raw;
  }
  function list(){
   const v=readIndex();
   return v.items.map(({project,...entry})=>({...entry,version:project.version})).sort((a,b)=>b.time-a.time);
  }
  function get(id){const a=readIndex().items.find(e=>e.id===id);if(!a)throw Error('Sicherungspunkt nicht gefunden.');return {id:a.id,name:a.name,kind:a.kind,time:a.time,projectName:a.projectName,raw:JSON.stringify(a.project)};}
  function restore(id){return parseProject(get(id).raw);}
  function add(model,name,kind,now=Date.now()){
   const raw=projectText(model),project=JSON.parse(raw),v=readIndex();
   if(!['manual','switch','history'].includes(kind))throw Error('Unbekannter Sicherungstyp.');
   if(!Number.isFinite(now)||now<0||now>8640000000000000)throw Error('Ungültiger Sicherungszeitpunkt.');
   name=clean(name);if(!name)throw Error('Bitte einen Namen für den Sicherungspunkt eingeben.');
   // Repeated identical automatic histories or protected pre-switch backups need not duplicate bytes.
   const duplicate=kind==='manual'?null:v.items.find(a=>kind==='history'?a.kind==='history'&&JSON.stringify(a.project)===raw:a.kind!=='history'&&JSON.stringify(a.project)===raw);
   if(duplicate)return {id:duplicate.id,created:false};
   if(kind!=='history'&&v.items.filter(a=>a.kind!=='history').length>=checkpointLimit)throw Error('Maximal '+checkpointLimit+' geschützte Sicherungen. Vor Wechsel einen vorhandenen Sicherungspunkt exportieren und bewusst löschen.');
   let id;
   do{id=now.toString(36)+'-'+(++serial).toString(36)+'-'+Math.random().toString(36).slice(2,8);}while(v.items.some(a=>a.id===id));
   v.items.push({id,kind,time:now,name,projectName:clean(project.name||'Projekt'),project});
   // Only oldest automatic history may expire. Named and pre-switch checkpoints stay until explicit removal.
   const oldHistory=()=>v.items.filter(a=>a.kind==='history'&&a.id!==id).sort((a,b)=>a.time-b.time)[0];
   while(v.items.filter(a=>a.kind==='history').length>historyLimit||JSON.stringify(v).length>budgetChars){
    const old=oldHistory();if(!old)throw Error('Sicherungsspeicher voll. Geschützte Sicherungspunkte bleiben unverändert.');
    v.items=v.items.filter(a=>a.id!==old.id);
   }
   persist(v);return {id,created:true};
  }
  function resetJournal(expectedRaw){if(read(journalKey)!==expectedRaw)throw Error('Sicherungsindex hat sich geändert. Erneut exportieren.');persist(empty(),expectedRaw);}
  function remove(id){const v=readIndex();if(!v.items.some(a=>a.id===id))throw Error('Sicherungspunkt nicht gefunden.');v.items=v.items.filter(a=>a.id!==id);persist(v);}
  return {memoryOnly,key,journalKey,loadActive,saveActive,rawActive,replaceActive,parseProject,exportProject,list,get,restore,
   checkpoint:(m,name,now)=>add(m,name,'manual',now),
   backup:(m,name,now)=>add(m,name,'switch',now),
   history:(m,name,now)=>add(m,name,'history',now),
   remove,resetJournal,rawJournal:()=>read(journalKey),limits:{historyLimit,checkpointLimit,budgetChars,maxProjectChars}};
 }
 return {create,DEFAULT_KEY};
})();