/* Real isolated Chromium: HA panel bridge -> Studio live/replay renderer and event feed. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const root=path.resolve('custom_components/thermobuilder/www');
const version=JSON.parse(await fs.readFile(path.join(root,'..','manifest.json'),'utf8')).version;
const page=`<!doctype html><meta charset="utf-8"><style>body{margin:0}</style><script src="/thermobuilder-assets/studio/core.js"></script><script type="module">
import '/thermobuilder-assets/panel.js?v=${version}';
const model=Core.initial(),c=model.components[0];c.name='Neutrales Fenster';
Object.assign(c,{width:2.4,height:1.6,offset:.3,sill:.5});
Core.setWindowPanes(c,[{left:.05,bottom:.05,width:.65,height:1.5},{left:.75,bottom:.05,width:.65,height:1.5},{left:1.45,bottom:.05,width:.8,height:1.5}]);
for(const [i,id,operation,contactSensor] of [[0,'leaf-neutral','turnLeft','binary_sensor.demo_window'],[1,'leaf-other','turnRight','binary_sensor.demo_contact']])Core.setPaneLeaf(c,i,{id,operation,direction:'inward',contactSensor,role:'window'});
Core.upgradeProjectVersion(model);
const bindings={devices:[{entity:'binary_sensor.demo_window',room:c.room,kind:'contact',label:'Neutraler Zusatzkontakt'}],contactPolarities:{['component|'+c.id+'|leaf:leaf-neutral']:{entitaet:'binary_sensor.demo_window',invertiert:true}},expectationMode:'optional',expectedSensors:[]};
const state=v=>({state:v,attributes:{device_class:'window'},last_changed:new Date(Date.now()-1000).toISOString(),last_updated:new Date(Date.now()-1000).toISOString()});
window.calls=[];window.hass={user:{id:'neutral-admin',is_admin:true},config:{unit_system:{temperature:'°C'}},states:{'binary_sensor.demo_window':state('on'),'binary_sensor.demo_contact':state('off')},callWS:async q=>{calls.push(q.type);if(q.type==='thermobuilder/get_model')return {model:structuredClone(model),revision:1};if(q.type==='thermobuilder/get_studio_bindings')return {model_revision:1,profile_revision:1,bindings:structuredClone(bindings)};if(q.type==='thermobuilder/frontend_version')return {loaded:'${version}',installed:'${version}'};if(q.type==='thermobuilder/release_status')return {state:'current',installed:'${version}',channel:'developer'};if(q.type.startsWith('config/'))return [];if(q.type==='history/history_during_period'){const start=Date.parse(q.start_time);window.archivStart=start;return {'binary_sensor.demo_window':[{s:'on',lu:start},{s:'off',lu:start+15000}],'binary_sensor.demo_contact':[{s:'off',lu:start}]};}throw Error('Unexpected '+q.type);}};
const panel=document.createElement('thermobuilder-panel');panel.setAttribute('studio-dashboard','');document.body.append(panel);panel.hass=hass;
window.panel=panel;window.fd=()=>panel.shadowRoot.querySelector('iframe').contentDocument;
window.update=(a,b)=>{hass.states['binary_sensor.demo_window']=state(a);hass.states['binary_sensor.demo_contact']=state(b);panel.hass={...hass};};
</script>`;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page);}
 if(!u.pathname.startsWith('/thermobuilder-assets/')){res.writeHead(404);return res.end();}
 const f=path.resolve(root,u.pathname.slice('/thermobuilder-assets/'.length));
 if(!f.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');res.end(await fs.readFile(f));
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-fluegel-ereignisse-'));
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--disable-webgl','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let p='';for(let i=0;i<100;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let n=0;const waiting=new Map(),errors=[];
 ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);if(b){waiting.delete(a.id);a.error?b[1](Error(a.error.message)):b[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout '+method));},15000);waiting.set(id,[v=>{clearTimeout(timer);ok(v)},e=>{clearTimeout(timer);no(e)}]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const until=async(expr,msg)=>{for(let i=0;i<150;i++){if(await run(expr))return;await pause(100);}throw Error(msg+' '+JSON.stringify(await run('({status:fd()?.querySelector("#status")?.textContent,dash:fd()?.querySelector("#dashboard")?.textContent?.slice(0,350),calls})'))+'; '+errors.join('; '));};
 await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 await until('typeof fd==="function"&&!!fd()?.querySelector("#source-badge")?.textContent.includes("Live-Daten")&&fd().querySelector("#status")?.textContent.includes("Gespeichertes HA-Zuordnungsprofil")','Studio ready');
 const leaf=(id,contact)=>`!!fd().querySelector('#scene-fallback [data-facade-leaf="${id}"][data-contact-leaf="${contact}"]')`;
 await until(leaf('leaf-neutral','closed'),'inverted leaf is physically closed although direct device state is on');
 await until(leaf('leaf-other','closed'),'other leaf is closed');
 await run('update("off","off");true');await until(leaf('leaf-neutral','open'),'inverted leaf physically opens when entity off');
 await until(leaf('leaf-other','closed'),'other leaf remains closed');
 await run('update("on","off");true');await until(leaf('leaf-neutral','closed'),'inverted contact closes again');
 await run('fd().querySelector("[data-view=devices]").click();true');
 await until('fd().querySelector("[data-object=demo-window]")?.closest(".td-device-line")?.textContent.includes("0 / 2 Flügel offen")','independent device dashboard agrees with renderer');
 // Live feed observes canonical leaf targets, not a duplicate generic contact row.
 await run('fd().querySelector("[data-view=messages]").click();true');
 const liveFeed=()=>run('Array.from(fd().querySelectorAll("#dashboard .td-event-text")).map(e=>e.textContent)');
 assert.deepEqual((await liveFeed()).filter(t=>t.includes('Flügel 1')).sort(),['Neutrales Fenster · Flügel 1 geschlossen','Neutrales Fenster · Flügel 1 geöffnet'].sort());
 assert.equal((await liveFeed()).some(t=>t.includes('Neutraler Zusatzkontakt')),false,'no duplicate generic device event');
 await run('fd().querySelector("[data-view=overview]").click();update("on","on");true');
 await until(leaf('leaf-other','open'),'unlisted direct leaf opens');
 await run('update("on","off");true');await until(leaf('leaf-other','closed'),'unlisted direct leaf closes');
 await run('update("on","unavailable");true');await until(leaf('leaf-other','unknown'),'unlisted direct leaf unavailable');
 await run('update("on","on");true');await until(leaf('leaf-other','open'),'unlisted direct leaf recovers open');
 await run('fd().querySelector("[data-view=messages]").click();true');
 const leafEvents=(await liveFeed()).filter(t=>t.includes('Flügel 2'));
 assert.deepEqual(leafEvents.sort(),['Neutrales Fenster · Flügel 2 geöffnet','Neutrales Fenster · Flügel 2 geschlossen','Neutrales Fenster · Flügel 2: Nicht verfügbar','Neutrales Fenster · Flügel 2: Wieder verfügbar · geöffnet'].sort());
 console.log('PASS actual live feed: direct leaf opens/closes/unavailable/recovery, no duplicate generic contact, correct physical SVG.');
 // The opening occurs 15 s into a Recorder interval, before the next 5-minute sample.
 await run('fd().querySelector("[data-view=overview]").click();fd().querySelector("#timeline-toggle").click();true');
 await until('Number(fd().querySelector(".tb-timeline input")?.max)>300000&&!!Array.from(fd().querySelectorAll(".tb-timeline-events option")).find(o=>o.textContent.includes("Flügel 1")&&o.textContent.includes("Offen"))','actual Recorder contact event available');
 const seek=offset=>run(`(()=>{const el=fd().querySelector('.tb-timeline input');el.value='${offset}';el.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);
 await seek(14000);await until(leaf('leaf-neutral','closed'),'archive before event closed');
 await run('fd().querySelector("[data-view=messages]").click();true');
 const archiveFeed=()=>run('Array.from(fd().querySelectorAll("#dashboard .td-event-text")).map(e=>e.textContent).filter(t=>t.includes("Flügel 1"))');
 assert.deepEqual(await archiveFeed(),[]);
 await run('fd().querySelector("[data-view=overview]").click();true');await seek(20000);
 await until(leaf('leaf-neutral','open'),'archive before next frame already displays event state');
 await run('fd().querySelector("[data-view=messages]").click();true');
 await until('Array.from(fd().querySelectorAll("#dashboard .td-event-text")).some(e=>e.textContent.includes("Flügel 1")&&e.textContent.includes("Offen"))','event feed must show same opening before next sample');
 assert.equal((await archiveFeed()).length,1);
 await seek(300000);assert.equal((await archiveFeed()).length,1,'no duplicate at sample boundary');
 console.log('PASS actual Recorder archive: 14 s no event, 20 s physical opening and event feed agree before the 300 s sample; one event at sample boundary.');
 assert.equal(await run('calls.some(x=>x.startsWith("thermobuilder/save_"))'),false);assert.deepEqual(errors,[]);
 console.log('PASS actual HA panel, inverted direct leaf with extra contact device, closed/open/closed SVG and dashboard, no HA write.');
}finally{ws?.close();child.kill();server.close();await pause(500);try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-fluegel-ereignisse-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
