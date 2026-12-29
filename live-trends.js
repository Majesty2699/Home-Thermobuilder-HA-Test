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