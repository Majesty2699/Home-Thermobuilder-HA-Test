/* View: Zeitregler und Wiedergabe. Fachliche Archivvalidierung liegt im Model. */
import {DAY_MS,MAX_GAP_MS,TIMELINE_SPANS,normalisiereZeitaufnahme,normalisiereArchiv,messungZumZeitpunkt,liveDiagnosen,sichtbarerZeitraum} from '../../model/archiv/zeitaufnahme.mjs?v=1.1.67';
export function createTimeline({host,onChange,onEvent=()=>{}}){
 if(!host?.ownerDocument||typeof onChange!=='function')throw Error('Timeline host and callback required');
 const dokument=host.ownerDocument,root=dokument.createElement('section');root.className='tb-timeline';root.setAttribute('aria-label','24-Stunden-Zeitleiste');
 root.innerHTML='<header><strong>Zeitleiste</strong><span class="tb-timeline-source"></span><button type="button" class="tb-timeline-live">Live</button></header><div class="tb-timeline-time" aria-live="polite"></div><div class="tb-timeline-navigation"><label>Zeitraum <select class="tb-timeline-span" aria-label="Sichtbaren Zeitraum auswählen"><option value="86400000">24 h · Gesamt</option><option value="43200000">12 h</option><option value="21600000">6 h</option><option value="10800000">3 h</option><option value="3600000">1 h</option><option value="1800000">30 min</option></select></label><div class="tb-timeline-pan" role="group" aria-label="Zeitausschnitt verschieben"><button type="button" class="tb-timeline-older" aria-label="Älteren Zeitausschnitt anzeigen">‹ Älter</button><button type="button" class="tb-timeline-newer" aria-label="Neueren Zeitausschnitt anzeigen">Neuer ›</button></div></div><div class="tb-timeline-track"><div class="tb-timeline-markers" aria-label="Aufgezeichnete Zeitmarken"></div><input type="range" min="0" max="0" value="0" step="1" aria-label="Historischen Zeitpunkt auswählen"></div><div class="tb-timeline-ticks"></div><label class="tb-timeline-events-label">Ereignis wählen <select class="tb-timeline-events" aria-label="Aufgezeichnetes Ereignis auswählen"><option value="">Zeitmarke auswählen …</option></select></label><footer><button type="button" class="tb-timeline-play" aria-label="Wiedergabe starten">▶ Start</button><label>Tempo <select class="tb-timeline-speed" aria-label="Wiedergabetempo"><option value="1">1×</option><option value="30">30×</option><option value="60">60×</option><option value="120">120×</option><option value="300" selected>300×</option><option value="900">900×</option><option value="1800">1800×</option></select></label><span class="tb-timeline-note"></span></footer>';
 host.append(root);
 const suche=selector=>root.querySelector(selector),sourceEl=suche('.tb-timeline-source'),liveBtn=suche('.tb-timeline-live'),playBtn=suche('.tb-timeline-play'),speedEl=suche('.tb-timeline-speed'),spanEl=suche('.tb-timeline-span'),olderBtn=suche('.tb-timeline-older'),newerBtn=suche('.tb-timeline-newer'),slider=suche('input'),timeEl=suche('.tb-timeline-time'),track=suche('.tb-timeline-markers'),ticks=suche('.tb-timeline-ticks'),note=suche('.tb-timeline-note'),ereignisAuswahl=suche('.tb-timeline-events');
 let history={version:1,source:'history',frames:[]},live=null,liveSource='live',mode='live',requestedAt=null,timer=null,disposed=false,snapshot=null,meta=null,lastTick=null,playbackSpeed=300,zoomMs=DAY_MS,visible={first:undefined,last:undefined},ereignisIndex=new Map(),aktivesEreignis=null;
 const fmt=at=>Number.isFinite(at)?new Intl.DateTimeFormat('de-DE',{dateStyle:'short',timeStyle:'short'}).format(new Date(at)):'-';
 const span=()=>({first:history.frames[0]?.at,last:history.frames.at(-1)?.at});
 const clamp=(at,range)=>Math.max(range.first,Math.min(range.last,Math.round(at)));
 function stop(){if(timer!==null){clearInterval(timer);timer=null;}lastTick=null;}
 function mark(){
   const {first,last}=visible;track.replaceChildren();ereignisAuswahl.replaceChildren();const platzhalter=dokument.createElement('option');platzhalter.value='';platzhalter.textContent='Zeitmarke auswählen …';ereignisAuswahl.append(platzhalter);ereignisAuswahl.disabled=true;if(first===undefined)return;
   const width=Math.max(1,last-first),seen=new Set();
   history.frames.forEach((f,i)=>{
     if(i&&f.at-history.frames[i-1].at>MAX_GAP_MS){
       const left=Math.max(first,history.frames[i-1].at+MAX_GAP_MS),right=Math.min(last,f.at);
       if(right>left){const gap=dokument.createElement('span');gap.className='tb-timeline-gap';gap.style.left=((left-first)/width*100)+'%';gap.style.width=((right-left)/width*100)+'%';track.append(gap);}
     }
     for(const event of f.events??[]){const key=event.id+'@'+event.at;if(event.at<first||event.at>last||seen.has(key))continue;seen.add(key);const marker=dokument.createElement('button');marker.type='button';marker.tabIndex=-1;marker.className='tb-timeline-marker';marker.dataset.eventKey=key;marker.style.left=((event.at-first)/width*100)+'%';marker.title=fmt(event.at)+' · '+(event.label??'Ereignis');marker.setAttribute('aria-label',marker.title);marker.onclick=()=>selectEvent(key);track.append(marker);const option=dokument.createElement('option');option.value=key;option.dataset.at=String(event.at);option.textContent=marker.title;ereignisAuswahl.append(option);ereignisAuswahl.disabled=false;}
   });
   ereignisAuswahl.value=aktivesEreignis??'';
 }
 function setWindow(options={},force=false){
   const next=sichtbarerZeitraum(history,zoomMs,options);
   const changed=next.first!==visible.first||next.last!==visible.last;
   visible=next;if(changed||force)mark();
 }
 function ensureVisible(at){
   if(Number.isFinite(at)&&(visible.first===undefined||at<visible.first||at>visible.last))setWindow({focusAt:at});
 }
 function render(){
   const bounds=span(),{first,last}=visible,count=history.frames.length,available=count>0;
   slider.disabled=count<2;playBtn.disabled=count<2;speedEl.disabled=count<2;spanEl.disabled=count<2;liveBtn.disabled=!live||mode==='live';
   olderBtn.disabled=count<2||first<=bounds.first;newerBtn.disabled=count<2||last>=bounds.last;
   // Disable only zooms which would show exactly the same interval as the full archive.
   for(const option of spanEl.options)option.disabled=Number(option.value)!==DAY_MS&&Number(option.value)>=bounds.last-bounds.first&&Number(option.value)!==zoomMs;
   slider.max=available?String(last-first):'0';const cursor=available?clamp(requestedAt??bounds.last,visible):null;
   slider.value=available?String(cursor-first):'0';
   slider.setAttribute('aria-valuetext',available?fmt(cursor)+(mode==='replay'&&meta?.gap?' · Aufzeichnungslücke':''):'Keine Aufzeichnungen');
   sourceEl.textContent=(mode==='replay'?history.source:liveSource)==='demo'?'DEMO · Beispieldaten':mode==='replay'?'ARCHIV · importiert':live?'LIVE · aktuelle Daten':'Keine Live-Daten';
   sourceEl.dataset.source=mode==='replay'?history.source:liveSource;
   playBtn.textContent=timer!==null?'⏸ Pause':'▶ Start';playBtn.setAttribute('aria-label',timer!==null?'Wiedergabe pausieren':'Wiedergabe starten');playBtn.setAttribute('aria-pressed',String(timer!==null));timeEl.setAttribute('aria-live',timer!==null?'off':'polite');
   timeEl.textContent=mode==='replay'?fmt(requestedAt)+(meta?.gap?' · Aufzeichnungslücke':meta?.sampledAt!==requestedAt?' · Messung '+fmt(meta?.sampledAt):''):live?'Aktuell · '+fmt(live.at):'Kein aktueller Messwert';
   ticks.textContent=available?fmt(first)+' – '+fmt(last):'Keine Aufzeichnungen';
   const zoomed=available&&last-first<bounds.last-bounds.first;
   note.textContent=mode==='replay'?'Nur Ansicht · '+count+' Messpunkte gesamt'+(zoomed?' · Ausschnitt':''):available?count+' Messpunkte · Archiv im Regler':'Historie importieren';
 }
 function publish(){
   if(disposed)return;
   if(mode==='replay'){
     const observed=messungZumZeitpunkt(history,requestedAt);
     snapshot=observed??(Number.isFinite(requestedAt)?normalisiereZeitaufnahme({at:requestedAt},Date.now()):null);
     meta={mode,source:history.source,at:observed?.at??requestedAt,requestedAt,sampledAt:observed?.at??null,gap:!observed};
   } else {snapshot=live;meta={mode,source:liveSource,at:live?.at??null,requestedAt:live?.at??null,sampledAt:live?.at??null,gap:!live};}
   render();onChange(snapshot,{...meta});
 }
 function seek(at,eventKey=null){
   const bounds=span();if(bounds.first===undefined||!Number.isFinite(at))return;
   aktivesEreignis=eventKey;stop();mode='replay';requestedAt=clamp(at,bounds);ensureVisible(requestedAt);ereignisAuswahl.value=eventKey??'';publish();
 }
 function selectEvent(ereignis){const key=typeof ereignis==='string'?ereignis:ereignis&&ereignis.id+'@'+ereignis.at,eintrag=ereignisIndex.get(key);if(!eintrag)return false;seek(eintrag.at,key);onEvent(structuredClone(eintrag));return true;}
 function hasEvent(ereignis){return !!ereignis&&ereignisIndex.has(ereignis.id+'@'+ereignis.at);}
 function tick(){
   if(disposed||timer===null)return;
   aktivesEreignis=null;ereignisAuswahl.value='';const now=performance.now(),elapsed=Math.max(0,now-lastTick);lastTick=now;const {last}=span();
   requestedAt=Math.min(last,Math.round(requestedAt+elapsed*playbackSpeed));
   ensureVisible(requestedAt);
   if(requestedAt>=last)stop();publish();
 }
 function pan(direction){
   if(!history.frames.length)return;
   stop();aktivesEreignis=null;ereignisAuswahl.value='';const width=visible.last-visible.first;
   if(width<=0)return;
   const oldFirst=visible.first;setWindow({startAt:visible.first+direction*width});
   if(visible.first===oldFirst){render();return;}
   // Panning a historical window never adds samples. Keep the cursor if visible;
   // otherwise select the nearest edge of the newly displayed period.
   const last=span().last;
   requestedAt=clamp(requestedAt??last,visible);mode='replay';publish();
 }
 spanEl.addEventListener('change',()=>{
   const value=Number(spanEl.value);if(!TIMELINE_SPANS.includes(value)){spanEl.value=String(zoomMs);return;}
   zoomMs=value;setWindow({focusAt:mode==='replay'?requestedAt:span().last});render();
 });
 speedEl.addEventListener('change',()=>{
   const value=Number(speedEl.value);if(![1,30,60,120,300,900,1800].includes(value)){speedEl.value=String(playbackSpeed);return;}
   if(timer!==null)tick();playbackSpeed=value;
 });
 olderBtn.addEventListener('click',()=>pan(-1));newerBtn.addEventListener('click',()=>pan(1));
 ereignisAuswahl.addEventListener('change',()=>{if(ereignisAuswahl.value!=='')selectEvent(ereignisAuswahl.value);});
 slider.addEventListener('input',()=>seek((visible.first??0)+Number(slider.value)));
 slider.addEventListener('keydown',e=>{
   const deltas={ArrowLeft:-60000,ArrowDown:-60000,ArrowRight:60000,ArrowUp:60000,PageDown:-900000,PageUp:900000};
   if(Object.hasOwn(deltas,e.key)){e.preventDefault();seek(clamp((requestedAt??visible.last)+deltas[e.key],visible));}
   else if(e.key==='Home'||e.key==='End'){e.preventDefault();seek(e.key==='Home'?visible.first:visible.last);}
 });
 playBtn.addEventListener('click',()=>{
   if(timer!==null){stop();render();return;}const {first,last}=span();if(first===undefined||last===first)return;
   if(mode!=='replay'||requestedAt===null||requestedAt>=last)requestedAt=visible.first;mode='replay';ensureVisible(requestedAt);lastTick=performance.now();timer=setInterval(tick,200);publish();
 });
 liveBtn.addEventListener('click',goLive);
 function setHistory(raw,{liveBleibt=false}={}){
   const next=normalisiereArchiv(raw??{version:1,source:'history',frames:[]});stop();history=next;ereignisIndex=new Map(history.frames.flatMap(frame=>frame.events??[]).map(event=>[event.id+'@'+event.at,event]));aktivesEreignis=null;if(!liveBleibt){live=null;liveSource='live';}mode=liveBleibt?'live':history.frames.length?'replay':'live';requestedAt=liveBleibt?null:history.frames.at(-1)?.at??null;
   zoomMs=DAY_MS;spanEl.value=String(zoomMs);setWindow({},true);publish();
 }
 function setLive(frame,{source=frame?.source??'history'}={}){
   if(!['demo','live','history'].includes(source))throw Error('Invalid live source');
   live=frame==null?null:normalisiereZeitaufnahme(frame,Date.now());if(live&&source==='live')liveDiagnosen(frame,live);liveSource=source;
   if(mode==='live')publish();else render();
 }
 function goLive(){if(!live)return;stop();aktivesEreignis=null;ereignisAuswahl.value='';mode='live';requestedAt=null;setWindow();publish();}
 function getState(){return {...meta,snapshot,playing:timer!==null,historyCount:history.frames.length,hasLive:!!live,zoomMs,windowStart:visible.first??null,windowEnd:visible.last??null,playbackSpeed};}
 function dispose(){stop();disposed=true;root.remove();}
 mark();publish();
 return {setHistory,setLive,getState,goLive,dispose,seek,selectEvent,hasEvent,pause:()=>{stop();render();}};
}
