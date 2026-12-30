import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {clockMinutes,scheduleSegments,energyDirection,homeTrendSegments,electricityPriceReport} from '../studio/dashboards.mjs';
assert.equal(clockMinutes('09:30'),570);
assert.equal(clockMinutes('24:00'),null);
assert.deepEqual(scheduleSegments('22:00','06:00'),[[1320,1440],[0,360]]);
assert.deepEqual(scheduleSegments('00:00','00:00'),[]);
assert.equal(energyDirection('grid',-100).label,'Einspeisung');
assert.equal(energyDirection('grid',100).label,'Netzbezug');
assert.equal(energyDirection('battery',-100).label,'Ladung');
assert.equal(energyDirection('battery',100).label,'Entladung');
assert.equal(energyDirection('grid',null).label,'Keine Messung');
const t=Date.UTC(2026,0,1,12),points=[{at:t-3600000,v:1},{at:t-3500000,v:2},{at:t-3400000,v:null},{at:t-100000,v:3},{at:t,v:4},{at:t+1000,v:99}];
assert.deepEqual(homeTrendSegments(points,t,null,f=>f.v).map(a=>a.map(q=>q.value)),[[1,2],[3,4]]);
assert.deepEqual(homeTrendSegments(points,t-3500000,null,f=>f.v).flat().map(q=>q.value),[1,2]);
const tariff=(offset,v)=>({at:t+offset,energy:{priceEurKWh:v}});
const history=[tariff(-86400001,10),tariff(-3600000,.23),tariff(-3500000,-.05),tariff(-3400000,null),tariff(-3300000,0),tariff(-100000,.30),tariff(0,.40),tariff(1000,-100)];
const prices=electricityPriceReport(history,t,tariff(0,-.01));
assert.deepEqual(prices.segments.map(s=>s.map(p=>p.value)),[[23,-5],[0],[30,-1]]);
assert.equal(prices.current,-1);assert.equal(prices.points,5);assert.equal(prices.min.value,-5);assert.equal(prices.max.value,30);
assert.equal(electricityPriceReport(history,t,null).current,null);
assert.equal(electricityPriceReport(history,t,tariff(0,'0')).current,null);
assert.equal(electricityPriceReport(history,t,tariff(1,.88)).current,null);
assert.equal(electricityPriceReport([tariff(0,0)],t,tariff(0,0)).current,0);
assert.deepEqual(electricityPriceReport([tariff(0,0)],t,null).min,null);
assert.equal(electricityPriceReport([],t,null).points,0);
assert.equal(electricityPriceReport([],null,null).current,null);


const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/dashboards.css"><body style="margin:0;background:#09121c"><div id="host"></div><script type="module">' + 
"import {renderDashboard} from '/dashboards.mjs';"+
"const host=document.getElementById('host'), model={rooms:[{id:'a',name:'<img src=x onerror=alert(1)>',sensor:'sensor.a'},{id:'b',name:'Bad'}]};"+
"const snapshot={at:'2026-01-01T22:30:00',live:{outside:2,temps:{a:20},targets:{a:21},thermostats:{a:19},humidity:{a:53}},energy:{solarW:900,gridW:-100,batteryW:200,houseW:1000,priceEurKWh:.23},weather:{condition:'Bewölkt',temperature:3},schedules:[{room:'a',id:'s',label:'Nacht',start:'22:00',end:'06:00',target:18}],devices:[{id:'x',room:'b',state:'offline'}],events:[{room:'a',label:'Sensor fehlt',severity:'warning',at:'2026-01-01T22:00:00'},{room:'b',label:'Sensor offline',severity:'error'}]};"+
"const result={total:500,rooms:[{r:model.rooms[0],load:300,details:[{name:'Fenster',area:2,q:40}]}]};"+
"let selected;const args={model,result,snapshot,source:'demo',mode:'replay',selectedRoom:'a',onRoomSelect:id=>selected=id};const check=(x,msg)=>{if(!x)throw Error(msg);};"+
"try{renderDashboard(host,{...args,view:'overview'});check(host.innerText.includes('DEMO'),'demo');check(host.innerText.includes('Wärmebedarf'),'thermal distinction');check(!host.querySelector('img'),'untrusted name markup');host.querySelector('button').click();check(selected==='a','room focus');"+
"renderDashboard(host,{...args,view:'climate'});check(host.innerText.includes('Fenster'),'heat detail');check(host.innerText.includes('Nicht zugeordnet'),'missing status');"+
"renderDashboard(host,{...args,view:'energy'});check(host.innerText.includes('Einspeisung'),'grid');check(host.innerText.includes('Entladung'),'battery');check(host.querySelectorAll('.td-arrow').length===3,'flow nodes');"+
"const priceAt=Date.UTC(2026,0,1,12),priceFrame=(offset,value)=>({at:priceAt+offset,energy:{priceEurKWh:value}}),priceFrames=[priceFrame(-86400001,200),priceFrame(-3600000,.23),priceFrame(-3500000,-.05),priceFrame(-3400000,null),priceFrame(-3300000,0),priceFrame(-100000,.3),priceFrame(1000,-99)];renderDashboard(host,{...args,snapshot:priceFrame(0,-.01),at:priceAt,historyFrames:priceFrames,view:'energy'});const pricePanel=host.querySelector('.td-price-panel');check(pricePanel.innerText.includes('Strompreis (z. B. Tibber)'),'generic price source');check(pricePanel.querySelector('[data-price-current] .td-value').textContent==='-1 ct/kWh','current negative ct');check(pricePanel.querySelector('[data-price-min] .td-value').textContent==='-5 ct/kWh','recorded min');check(pricePanel.querySelector('[data-price-max] .td-value').textContent==='30 ct/kWh','recorded max');check(pricePanel.querySelectorAll('[data-price-segment]').length===2,'gap segments');check(pricePanel.querySelector('[data-price-point=\"0\"]'),'isolated zero sample');check(!pricePanel.querySelector('[data-price-point=\"-9900\"]'),'future excluded');check(pricePanel.querySelector('.td-price-zero'),'zero baseline');check(pricePanel.scrollWidth<=pricePanel.clientWidth+1,'responsive price panel');renderDashboard(host,{...args,snapshot:priceFrame(0,null),at:priceAt,historyFrames:priceFrames,view:'energy'});check(host.querySelector('[data-price-current] .td-value').textContent==='—','no price fill offline');check(host.querySelector('.td-price-chart'),'history remains available offline');renderDashboard(host,{...args,snapshot:priceFrame(0,0),at:priceAt,view:'energy'});check(host.querySelector('[data-price-current] .td-value').textContent==='0 ct/kWh','zero tariff valid');check(host.querySelector('[data-price-min] .td-value').textContent==='—','extrema need two measurements');"+
"const at=Date.UTC(2026,0,1,12),counter=(offset,value)=>({at:at+offset,energyCounters:{houseKWh:{entity:'sensor.house',value}}});renderDashboard(host,{...args,snapshot:counter(60000,101.5),at:at+60000,historyFrames:[counter(0,101),counter(60000,101.5)],view:'energy'});check(host.innerText.includes('0,5 kWh'),'measured delta even without W');check(host.innerText.includes('101,5 kWh'),'absolute counter');check(host.innerText.includes('Zählerdifferenz'),'counter source');const power=(offset,w)=>({at:at+offset,energyConsumers:[{id:'load',room:'a',label:'Testgerät',powerEntity:'sensor.solar',powerW:w,counter:null}]});const p0=power(0,600),p1=power(600000,600);renderDashboard(host,{...args,snapshot:p1,at:p1.at,historyFrames:[p0,p1],view:'energy'});check(host.innerText.includes('Testgerät'),'consumer label');check(host.innerText.includes('0,1 kWh'),'consumer energy');renderDashboard(host,{...args,snapshot:p1,at:p1.at,historyFrames:[p0,p1],view:'room'});check(host.innerText.includes('Testgerät'),'consumer room detail');renderDashboard(host,{...args,view:'schedule'});check(host.querySelectorAll('.td-schedule-block').length===2,'midnight wrap');check(host.querySelector('.td-needle'),'time indicator');check(host.querySelector('.td-active'),'active interval');check(host.innerText.includes('Nur Anzeige'),'read only');renderDashboard(host,{...args,view:'schedule',snapshot:{at,devices:[{id:'schedule.fixture',room:'a',kind:'schedule',label:'Zeitplan Neutral',state:'on',nextChangeAt:at+60000},{id:'automation.fixture',room:'b',kind:'automation',label:'Automation Neutral',state:'on',lastTriggeredAt:at-60000,runningCount:0}]}});check(host.querySelectorAll('[data-plan-entity]').length===2,'mapped actual schedule and automation rows');check(host.innerText.includes('Aktiviert')&&host.innerText.includes('laufend/wartend: 0'),'enabled is not running');check(host.innerText.includes('nächster gemeldeter Wechsel')&&!host.querySelector('.td-schedule-block'),'no invented weekly plan');"+
"renderDashboard(host,{...args,view:'messages'});check(host.querySelector('.td-event.td-bad'),'offline red');check(host.querySelector('.td-event.td-warn'),'missing yellow');"+
"const gap={...snapshot,live:{...snapshot.live,temps:{a:null},status:{rooms:{a:{temps:{status:'invalid'}}}}}},lastRoomTemps={a:{value:20,at:Date.now()-1000,entity:'sensor.a'}};renderDashboard(host,{...args,view:'room',source:'live',mode:'live',snapshot:gap,lastRoomTemps});check(host.innerText.includes('nicht live')&&host.querySelector('.stale-reading'),'last room value explicitly stale');renderDashboard(host,{...args,view:'room',source:'history',mode:'replay',snapshot:gap,lastRoomTemps});check(!host.querySelector('.stale-reading'),'no live fallback in replay');"+
"renderDashboard(host,{view:'energy',model,source:'none'});check(!host.innerText.includes('0 W'),'do not fabricate zero');check(host.innerText.includes('Keine Messung'),'unknown');document.body.dataset.test='passed';}catch(e){document.body.dataset.test='failed';document.body.append(e.message)}"+
'</script></body>';
const fixture = new URL('../studio/',import.meta.url);
const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('content-type','text/html; charset=utf-8');res.end(html);}else if(['/dashboards.mjs','/dashboards.css','/insights.mjs','/model/shared/energie-zaehlerrollen.mjs','/model/shared/energie-statistik.mjs'].includes(req.url)){res.setHeader('content-type',req.url.endsWith('.mjs')?'text/javascript; charset=utf-8':'text/css; charset=utf-8');res.end(await readFile(new URL(req.url.slice(1),fixture)));}else{res.statusCode=404;res.end();}}catch(e){res.statusCode=500;res.end(String(e));}});
const profile=await mkdtemp(join(tmpdir(),'studio-dashboard-test-'));
let child,ws,stderr='',processError=null;const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const browser=process.env.STUDIO_BROWSER??process.env.CHROME_BIN??'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
 child=spawn(browser,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+profile,'--window-size=420,900','--remote-debugging-port=0','about:blank'],{windowsHide:true,stdio:['ignore','ignore','pipe']});
 child.stderr.on('data',d=>stderr=(stderr+d).slice(-6000));child.on('error',e=>processError=e);
 // A process exiting with empty dump-dom stdout is not a successful DOM check. Use the actual CDP page and await its terminal test marker.
 let port='';for(let i=0;i<200;i++){if(processError)throw processError;if(child.exitCode!==null)throw Error('Browser exited before readiness: '+stderr);try{port=await readFile(join(profile,'DevToolsActivePort'),'utf8');if(port)break;}catch{}await pause(100);}
 assert.ok(port,'Browser CDP startup timeout: '+stderr);
 const tabs=await fetch('http://127.0.0.1:'+port.split(/\r?\n/)[0]+'/json',{signal:AbortSignal.timeout(10000)}).then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('CDP connection timeout')),10000);ws.addEventListener('open',()=>{clearTimeout(timeout);ok();},{once:true});ws.addEventListener('error',()=>{clearTimeout(timeout);no(Error('CDP connection failed'));},{once:true});});
 let n=0;const waiting=new Map(),errors=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);if(b){waiting.delete(a.id);a.error?b[1](Error(a.error.message)):b[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout: '+method));},15000);waiting.set(id,[v=>{clearTimeout(timer);ok(v)},e=>{clearTimeout(timer);no(e)}]);ws.send(JSON.stringify({id,method,params}));});
 await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:420,height:900,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 let result;for(let i=0;i<200;i++){const reply=await send('Runtime.evaluate',{expression:'({status:document.body?.dataset.test,text:document.body?.innerText})',returnByValue:true});result=reply.result?.value;if(result?.status)break;await pause(100);}
 assert.equal(result?.status,'passed',JSON.stringify({result,errors,stderr}));assert.deepEqual(errors,[]);
 console.log('Studio dashboards: model, live/unknown values, energy directions, timeline, room focus, safe DOM and real headless Chromium passed.');
}finally{ws?.close();child?.kill();server.close();await pause(500);await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:300}).catch(()=>{});}
