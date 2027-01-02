// Isolated Chromium DOM test: only neutral local fixtures, never HA.
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import assert from 'node:assert/strict';import http from 'node:http';
const page='<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/timeline.css"><div id="test"></div><script type="module">import {createTimeline} from "/timeline.mjs";try{window.events=[];window.jumps=[];window.api=createTimeline({host:document.querySelector("#test"),onChange:(snapshot,meta)=>events.push({snapshot,meta}),onEvent:e=>jumps.push(e)});window.t=Date.now()-2000;window.f=(at)=>({at,live:{temps:{room:20}},events:[{id:"notice",severity:"info",label:"Neutral event",at}]});window.ready=true;}catch(e){window.failure=e.message;}</script>';
const server=http.createServer(async(req,res)=>{if(req.url==='/'){res.setHeader('content-type','text/html');return res.end(page);}if(['/timeline.mjs','/insights.mjs','/messwerte.mjs','/model/shared/messwerte.mjs','/model/shared/energie-zaehlerrollen.mjs','/model/shared/energie-statistik.mjs','/model/shared/heizkoerper-leistung.mjs','/model/shared/heizenergie-verlauf.mjs','/model/shared/geraete-messwerte.mjs','/model/shared/kontakt-messquelle.mjs','/model/archiv/zeitaufnahme.mjs','/view/zeitleiste/zeitleiste-anzeige.mjs','/timeline.css'].includes(req.url)){res.setHeader('content-type',req.url.endsWith('.mjs')?'application/javascript':'text/css');return res.end(await fs.readFile(path.join('studio',req.url.slice(1))));}res.writeHead(404);res.end();});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-timeline-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--disable-webgl','--no-first-run','--disable-background-networking','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 const pause=ms=>new Promise(r=>setTimeout(r,ms));let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(file,'Browser ready');
 const [port]=file.split(/\r?\n/);const tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let seq=0;const waiting=new Map(),network=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result);}else if(a.method==='Network.requestWillBeSent')network.push(a.params.request.url);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++seq;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 await send('Network.enable');await send('Emulation.setDeviceMetricsOverride',{width:390,height:700,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 let ready=false;for(let i=0;i<80;i++){assert.equal(await run('window.failure||null'),null);if(await run('!!window.ready')){ready=true;break;}await pause(100);}assert.ok(ready);
 assert.equal(await run('document.querySelector("input").disabled'),true);
 await run('api.setHistory({version:1,source:"demo",frames:[f(t-3600000),f(t-600000),f(t)]});api.setLive({...f(t),source:"demo"});api.goLive();true');
 assert.equal(await run('api.getState().mode'),'live');assert.match(await run('document.querySelector(".tb-timeline-source").textContent'),/DEMO/);
 assert.equal(await run('document.querySelectorAll(".tb-timeline-marker").length'),3);assert.equal(await run('document.querySelectorAll(".tb-timeline-gap").length'),1);
 await run('document.querySelector("input").value=1800000;document.querySelector("input").dispatchEvent(new Event("input"));true');
 assert.equal(await run('api.getState().gap'),true);assert.equal(await run('events.at(-1).snapshot.live.outside'),null);assert.match(await run('document.querySelector(".tb-timeline-time").textContent'),/Aufzeichnungslücke/);
 // Two events at the same actual time remain distinct keyboard choices and pointer targets.
 await run(`(()=>{const first=t-600000,when=first+120000,history={version:'1',source:'history',frames:[{at:first,live:{components:{door:{status:'valid',open:false}},temps:{room:20}},events:[]},{at:t,live:{components:{door:{status:'valid',open:true}},temps:{room:25}},events:[{id:'door',room:'room',label:'Door open',severity:'warning',at:when,kontakt:{componentId:'door',leafId:null,status:'valid',open:true}},{id:'lamp',room:'room',label:'Lamp switched',severity:'info',at:when,ziel:{kind:'marker',id:'lamp'}}]}]};history.version=1;api.setHistory(history);return true;})()`);
 const distinct=await run(`Array.from(document.querySelectorAll('.tb-timeline-events option')).filter(o=>o.value).map(o=>[o.value,o.dataset.at])`);assert.equal(distinct.length,2);assert.notEqual(distinct[0][0],distinct[1][0]);assert.equal(distinct[0][1],distinct[1][1]);
 await run(`(()=>{const l=document.querySelector('.tb-timeline-events');l.value=l.options[1].value;l.dispatchEvent(new Event('change'));return true;})()`);assert.equal(await run(`jumps.at(-1).id`),'door');assert.equal(await run(`api.getState().snapshot.live.components.door.open`),true);assert.equal(await run(`api.getState().snapshot.live.temps.room`),20);assert.equal(await run(`api.getState().requestedAt===t-480000`),true);
 await run(`document.querySelector('[data-event-key^="lamp@"]').click();true`);assert.equal(await run(`jumps.at(-1).id`),'lamp');assert.equal(await run(`api.getState().requestedAt===t-480000`),true);assert.equal(await run(`api.selectEvent({id:'missing',at:t})`),false);
 // Context remains in the archive, but cannot advertise an impossible jump.
 await run(`(()=>{const first=t-60000;api.setHistory({version:1,source:'history',frames:[{at:t-86400001,events:[]},{at:first,events:[{id:'early',at:first-1000,label:'Context',severity:'info'},{id:'first',at:first,label:'First',severity:'info'}]},{at:t,events:[{id:'middle',at:first+30000,label:'Middle',severity:'info'}]}]});return true;})()`);
 assert.deepEqual(await run(`[api.getState().historyCount,api.hasEvent({id:'early',at:t-61000}),api.selectEvent('early@'+(t-61000)),api.getState().requestedAt===t,document.querySelectorAll('.tb-timeline-marker').length]`),[2,false,false,true,2]);
 assert.equal(await run(`api.hasEvent({id:'first',at:t-60000})&&api.selectEvent('first@'+(t-60000))&&api.getState().requestedAt===t-60000&&jumps.at(-1).id==='first'`),true);
 assert.equal(await run(`api.hasEvent({id:'middle',at:t-30000})&&api.selectEvent('middle@'+(t-30000))&&api.getState().requestedAt===t-30000&&jumps.at(-1).id==='middle'`),true);
 assert.equal(await run(`(()=>{const a=document.querySelector('.tb-timeline-markers').getBoundingClientRect(),b=document.querySelector('.tb-timeline input').getBoundingClientRect();return a.bottom<=b.top})()`),true);
 await run('api.setHistory({version:1,source:"demo",frames:[f(t-3600000),f(t-600000),f(t)]});api.setLive({...f(t),source:"demo"});api.seek(t-1800000);true');

 await run('api.setLive({...f(t+500),source:"demo"});true');assert.equal(await run('api.getState().mode'),'replay');
 await run('document.querySelector(".tb-timeline-live").click();true');assert.equal(await run('api.getState().mode'),'live');
 await run('api.setHistory({version:1,source:"history",frames:[f(t-600000),f(t)]});true');assert.equal(await run('api.getState().hasLive'),false);assert.match(await run('document.querySelector(".tb-timeline-source").textContent'),/ARCHIV/);
 await run('document.querySelector(".tb-timeline-play").click();true');await pause(500);assert.equal(await run('api.getState().playing'),true);assert.ok(await run('api.getState().requestedAt>t-600000'));
 await run('document.querySelector(".tb-timeline-play").click();true');assert.equal(await run('api.getState().playing'),false);
 await run('api.setLive(f(t),{source:"history"});api.goLive();true');assert.match(await run('document.querySelector(".tb-timeline-source").textContent'),/LIVE/);
 assert.ok(await run('document.querySelector(".tb-timeline").scrollWidth<=document.querySelector(".tb-timeline").clientWidth+2'));

 // Real viewport navigation uses retained time, clips markers and the gaps at its boundaries.
 await run('api.setHistory({version:1,source:"history",frames:[f(t-10800000),f(t-7200000),f(t-600000),f(t)]});api.setLive(f(t),{source:"history"});api.goLive();true');
 await run('document.querySelector(".tb-timeline-span").value="1800000";document.querySelector(".tb-timeline-span").dispatchEvent(new Event("change"));true');
 assert.deepEqual(await run('[api.getState().windowStart===t-1800000,api.getState().windowEnd===t,api.getState().mode]'),[true,true,'live']);
 assert.equal(await run('document.querySelectorAll(".tb-timeline-marker").length'),2);
 assert.equal(await run('document.querySelector(".tb-timeline-newer").disabled'),true);
 await run('document.querySelector(".tb-timeline-older").click();true');
 assert.deepEqual(await run('[api.getState().windowStart===t-3600000,api.getState().windowEnd===t-1800000,api.getState().requestedAt===t-1800000,api.getState().gap]'),[true,true,true,true]);
 assert.equal(await run('document.querySelectorAll(".tb-timeline-marker").length'),0);
 assert.deepEqual(await run('[document.querySelector(".tb-timeline-gap").style.left,document.querySelector(".tb-timeline-gap").style.width]'),['0%','100%']);
 assert.equal(await run('events.at(-1).snapshot.live.outside'),null);
 await run('api.seek(t-7200000);true');assert.equal(await run('api.getState().sampledAt===t-7200000'),true);
 assert.equal(await run('api.getState().windowStart<=t-7200000&&api.getState().windowEnd>=t-7200000'),true);
 await run('document.querySelector("input").dispatchEvent(new KeyboardEvent("keydown",{key:"Home",bubbles:true}));true');
 assert.equal(await run('api.getState().requestedAt===api.getState().windowStart'),true);
 await run('document.querySelector("input").dispatchEvent(new KeyboardEvent("keydown",{key:"End",bubbles:true}));true');
 assert.equal(await run('api.getState().requestedAt===api.getState().windowEnd'),true);
 await run('document.querySelector(".tb-timeline-speed").value="1800";document.querySelector(".tb-timeline-speed").dispatchEvent(new Event("change"));true');
 assert.equal(await run('api.getState().playbackSpeed'),1800);
 await run('api.seek(t-7200000);window.previous=api.getState();api.seek(previous.windowEnd-30000);document.querySelector(".tb-timeline-play").click();true');
 for(let i=0;i<30&&await run('api.getState().requestedAt<=previous.windowEnd');i++)await pause(100);
 assert.ok(await run('api.getState().requestedAt>previous.windowEnd&&api.getState().windowStart>previous.windowStart&&api.getState().windowStart<=api.getState().requestedAt&&api.getState().windowEnd>=api.getState().requestedAt'));
 if(await run('api.getState().playing'))await run('document.querySelector(".tb-timeline-play").click();true');
 await run('api.seek(t-500000);document.querySelector(".tb-timeline-play").click();true');
 for(let i=0;i<30&&await run('api.getState().playing');i++)await pause(100);
 assert.deepEqual(await run('[api.getState().requestedAt===t,api.getState().sampledAt===t,api.getState().windowEnd===t,api.getState().playing]'),[true,true,true,false]);
 await run('api.goLive();true');assert.equal(await run('api.getState().mode'),'live');
 assert.ok(await run('document.querySelector(".tb-timeline").scrollWidth<=document.querySelector(".tb-timeline").clientWidth+2'));
 await run('api.setHistory(null);true');assert.equal(await run('document.querySelector("input").disabled'),true);assert.equal(await run('api.getState().snapshot'),null);
 await run('api.dispose();true');assert.equal(await run('document.querySelector(".tb-timeline")===null'),true);
 assert.ok(network.filter(u=>/^https?:/.test(u)).every(u=>u.startsWith('http://127.0.0.1:'+server.address().port+'/')));
 console.log('PASS isolated Chromium 390 px: demo/live/archive separation, gap and marker rendering, zoom/viewport panning, gap clipping, keyboard, playback speed and auto-follow, new live snapshot during replay, live return, no history, disposal, no external request.');
}finally{
 ws?.close();child.kill();server.close();await new Promise(r=>setTimeout(r,500));
 try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-timeline-'))await fs.rm(dest,{recursive:true,force:true});}catch{}
}
