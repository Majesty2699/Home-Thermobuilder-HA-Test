/* Real local Chromium through native HA card and panel (Layout + Studio), no writes to HA. */
import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';
const root=path.resolve('custom_components/thermobuilder/www'),version=JSON.parse(await fs.readFile(path.join(root,'..','manifest.json'),'utf8')).version;
const page=`<!doctype html><meta charset="utf-8"><style>body{margin:0}thermobuilder-thermal-card{display:block;width:500px}</style><script src="/thermobuilder-assets/native-card.js"></script><script type="module">
import '/thermobuilder-assets/panel.js';
const model=Core.initial(),r=model.rooms[0];model.version=12;r.sensor='sensor.demo_temperature';r.confirmed=true;r.review={geometry:true,objects:true,thermal:true};model.outsideSensor='sensor.demo_outside';
const b=Core.freshRoom('Neutral B',4.3,0,3,3);b.id='neutral-b';b.sensor='sensor.demo_neighbour';b.temp=19;b.confirmed=true;b.review={geometry:true,objects:true,thermal:true,noRadiator:true};model.rooms.push(b);
for(const raum of model.rooms)for(const w of Core.geometry(raum).walls){Core.setWallProperty(model,raum,w,'u',1);Core.setWallProperty(model,raum,w,'thickness',.3);}
for(const c of model.components){c.confirmed=true;if(c.type==='radiator')c.radiatorNominalConfirmed=true;}
let profile={revision:0,planerDisplay:{heat:true,arrows:false,measure:true,snap:true,gridMode:'free',gridCm:5,joinThickness:15,view:'both',side:'inside',temperatureMode:'live'},studioDisplay:{theme:'neon',overlay:'heat',presentation:false,skyPaths:false,importMarkers:false,railing:'1.0',wallOpacity:20,doorOpacity:30}};
const state=v=>({state:v,attributes:{unit_of_measurement:'°C'},last_changed:new Date(Date.now()-1000).toISOString(),last_updated:new Date(Date.now()-1000).toISOString()});
window.calls=[];window.hass={user:{id:'neutral-admin',is_admin:true},config:{unit_system:{temperature:'°C'}},states:{'sensor.demo_temperature':state('23'),'sensor.demo_outside':state('5'),'sensor.demo_neighbour':state('unavailable')},callWS:async q=>{calls.push(q.type);if(q.type==='thermobuilder/get_model')return {model:structuredClone(model),revision:1,view_profile:structuredClone(profile)};if(q.type==='thermobuilder/get_studio_bindings')return {model_revision:1,profile_revision:0,bindings:null};if(q.type==='thermobuilder/frontend_version')return {loaded:'${version}',installed:'${version}'};if(q.type==='history/history_during_period')return {};if(q.type.startsWith('config/'))return [];if(q.type==='thermobuilder/save_view_profile'){profile={revision:profile.revision+1,planerDisplay:q.planerDisplay??profile.planerDisplay};return {model_revision:1,...structuredClone(profile)};};throw Error('Unexpected '+q.type);}};
const panel=document.createElement('thermobuilder-panel');panel.hass=hass;document.body.append(panel);window.panel=panel;window.frameDoc=()=>panel.shadowRoot.querySelector('iframe').contentDocument;
const thermal=document.createElement('thermobuilder-thermal-card');thermal.setConfig({title:'Neutral Wärme'});thermal.hass=hass;document.body.append(thermal);window.thermal=thermal;
window.recover=()=>{hass.states['sensor.demo_neighbour']=state('19');panel.hass={...hass};thermal.hass={...hass};};
</script>`;
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page);}if(!u.pathname.startsWith('/thermobuilder-assets/')){res.writeHead(404);return res.end();}const file=path.resolve(root,u.pathname.slice('/thermobuilder-assets/'.length));if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}res.setHeader('content-type',file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');res.end(await fs.readFile(file));}catch(e){res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-modellbedarf-'));
const webgl=process.env.THERMOBUILDER_MOD_BEDARF_WEBGL==='1';
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new',...(webgl?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--disable-webgl']),'--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});let ws;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let p='';for(let i=0;i<80;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});let n=0;const waiting=new Map(),errors=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);if(b){waiting.delete(a.id);a.error?b[1](Error(a.error.message)):b[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const until=async(expr,msg)=>{for(let i=0;i<150;i++){if(await run(expr))return;await pause(100);}throw Error(msg+' '+JSON.stringify(await run('({url:frameDoc()?.URL,body:frameDoc()?.body?.textContent?.slice(0,200),calls,thermal:thermal.shadowRoot?.textContent?.slice(-500)})'))+'; '+errors.join('; '));};
 await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 await until('typeof frameDoc==="function"&&!!frameDoc()?.querySelector("#studio-open")?.onclick&&!frameDoc().querySelector("#studio-open").disabled&&thermal._profileReady','HA fixture not ready');
 await until('thermal.shadowRoot.querySelectorAll("[data-heat-value-source=norm-ersatz]").length===2','native estimate');
 const nativeWerte=()=>run('Array.from(thermal.shadowRoot.querySelectorAll("[data-heat-value-source=norm-ersatz]")).map(e=>e.textContent)');
 assert.deepEqual(await nativeWerte(),['~836 W','~1.197 W']);assert.equal(await run('thermal._result.total'),null);assert.equal(await run('thermal._liveData.temps["neutral-b"]'),null);
 await run('frameDoc().querySelector("[data-layout-workspace=thermo]").click();true');
 await until('!!frameDoc().querySelector("#kpis [data-heat-value-source=norm-ersatz]")','Layout estimate');
 assert.ok(await run('frameDoc().querySelector("#kpis").textContent.includes("~1.197 W")'));
 assert.equal(await run('frameDoc().defaultView.getComputedStyle(frameDoc().querySelector("#kpis [data-heat-value-source=norm-ersatz]")).color'),'rgb(241, 187, 63)');
 await run('frameDoc().querySelector("#studio-open").click();true');
 await until('frameDoc()?.URL.includes("studio/index.html")&&frameDoc()?.querySelector("#live-kpi")?.classList.contains("bedarf-geschaetzt")','Studio aggregate estimate');
 assert.equal(await run('frameDoc().querySelector("#live-kpi").textContent'),'~1.197 W');
 assert.ok(await run('frameDoc().querySelector("#scene-info-values .bedarf-geschaetzt").textContent.includes("1.197 W")'));
 await run('frameDoc().querySelector("#room-strip [data-room=demo]").click();true');await until('frameDoc().querySelector("#live-kpi").textContent==="~836 W"','Studio room estimate');
 const labelSelector=webgl?'#scene-host [data-heat-value-source=norm-ersatz]':'#scene-fallback [data-heat-value-source=norm-ersatz]';
 await until('!!frameDoc().querySelector('+JSON.stringify(labelSelector)+')','Studio heat label '+(webgl?'WebGL':'SVG'));
 assert.match(await run('frameDoc().querySelector('+JSON.stringify(labelSelector)+').textContent'),/~836 W/);
 await run('frameDoc().querySelector("[data-view=climate]").click();true');await until('frameDoc().querySelector("#dashboard .bedarf-geschaetzt")?.textContent.includes("1.197 W")','Studio climate dashboard estimate');
 assert.ok(await run('Array.from(frameDoc().querySelectorAll("#dashboard .bedarf-geschaetzt")).some(e=>e.textContent.includes("836 W"))'));
 await run('recover();true');await until('!thermal.shadowRoot.querySelector("[data-heat-value-source=norm-ersatz]")&&thermal._result.total!==null&&!frameDoc().querySelector("#dashboard .bedarf-geschaetzt")','Recovery clears yellow markers');
 assert.equal(await run('thermal._liveData.temps["neutral-b"]'),19);assert.deepEqual(errors,[]);
 console.log('PASS actual HA native thermal card, Layout KPI, Studio room/aggregate mini-info and climate dashboard; missing neighbour stays unavailable; 836/1197 W yellow, recovery normal.');
}finally{ws?.close();child.kill();server.close();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-modellbedarf-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
