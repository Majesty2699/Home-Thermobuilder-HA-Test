/* Two independent Chrome profiles, synthetic shared HA backend, no real HA. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
const root=path.resolve('custom_components/thermobuilder/www');
const version=JSON.parse(await fs.readFile(path.join(root,'..','manifest.json'),'utf8')).version;
let profil={revision:0,camera:null},schreibvorgaenge=0;
const page=(native,messwerte=false)=>`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}</style><script src="/thermobuilder-assets/studio/core.js"></script><script type="module">
import '/thermobuilder-assets/panel.js?v=${version}';
import '/thermobuilder-assets/native-card.js?v=${version}';
const model=Core.initial();model.name='Neutrales Ansichtsprojekt';model.northAzimuthDegrees=0;model.outsideSensor='';for(const r of model.rooms){r.sensor='';r.thermostat='';r.humiditySensor='';}for(const c of model.components){delete c.contactSensor;}if(${messwerte})model.rooms[0].humiditySensor='sensor.humidity';
window.wsCalls=[];window.hass={user:{id:'neutral-admin',is_admin:true},config:{unit_system:{temperature:'°C'}},states:${messwerte?JSON.stringify({'sensor.humidity':{entity_id:'sensor.humidity',state:'55',attributes:{device_class:'humidity',unit_of_measurement:'%'}},'sensor.co2':{entity_id:'sensor.co2',state:'850',attributes:{device_class:'carbon_dioxide',unit_of_measurement:'ppm'}}}):'{}'},callWS:async q=>{wsCalls.push(q.type);if(q.type==='thermobuilder/get_model')return {model,revision:1,view_profile:await fetch('/fixture-view').then(r=>r.json())};if(q.type==='thermobuilder/frontend_version')return {loaded:'${version}',installed:'${version}'};if(q.type==='thermobuilder/get_studio_bindings')return {model_revision:1,profile_revision:0,bindings:${messwerte?JSON.stringify({co2:{demo:'sensor.co2'},expectationMode:'optional'}):'null'}};if(q.type==='thermobuilder/save_view_profile'){const r=await fetch('/fixture-view',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(q)});if(!r.ok)throw Error('Ansicht wurde in einem anderen Fenster gespeichert. Studio neu laden.');return r.json();}if(q.type.startsWith('config/'))return [];throw Error('Unexpected request '+q.type);}};
${native?"const card=document.createElement('thermobuilder-live-card');card.setConfig({renderer:'svg'});card.hass=hass;document.body.append(card);window.card=card;":"const panel=document.createElement('thermobuilder-panel');panel.setAttribute('studio-dashboard','');document.body.append(panel);panel.hass=hass;window.panel=panel;window.frameDoc=()=>panel.shadowRoot.querySelector('iframe').contentDocument;"}
</script>`;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/fixture-view'){res.setHeader('content-type','application/json');if(req.method==='GET')return res.end(JSON.stringify(profil));if(req.method!=='POST'){res.writeHead(405);return res.end();}let body='';for await(const chunk of req){body+=chunk;if(body.length>2048)throw Error('oversize');}const q=JSON.parse(body);if(q.model_revision!==1||q.profile_revision!==profil.revision){res.writeHead(409);return res.end('{}');}const felder=['camera','temperatureScale','humidityScale','co2Scale','thermostatLinks'].filter(feld=>Object.hasOwn(q,feld));if(felder.length!==1){res.writeHead(400);return res.end('{}');}profil={...profil,revision:profil.revision+1,[felder[0]]:q[felder[0]]};schreibvorgaenge++;return res.end(JSON.stringify({model_revision:1,...profil}));}
 if(u.pathname==='/'||u.pathname==='/native'||u.pathname==='/lovelace/room'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page(u.pathname==='/native',u.searchParams.get('messwerte')==='1'));}
 const rel=u.pathname.slice('/thermobuilder-assets/'.length);if(!u.pathname.startsWith('/thermobuilder-assets/')||!/^[-a-zA-Z0-9_/.]+\.(?:html|css|m?js)$/.test(rel)||rel.split('/').includes('..')){res.writeHead(404);return res.end();}
 const f=path.resolve(root,rel);if(!f.startsWith(root+path.sep)){res.writeHead(404);return res.end();}res.setHeader('content-type',rel.endsWith('.html')?'text/html; charset=utf-8':rel.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');res.end(await fs.readFile(f));
 }catch(e){res.writeHead(500);res.end(String(e));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',pause=ms=>new Promise(r=>setTimeout(r,ms)),browser=[];
async function open(width,height,mobile){
 const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-kamera-')),child=spawn(chrome,['--headless=new','--disable-webgl','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
 const b={child,profile};browser.push(b);let p='';for(let i=0;i<80;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json()),ws=b.ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let n=0;const waiting=new Map(),errors=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),wait=waiting.get(a.id);if(wait){waiting.delete(a.id);a.error?wait[1](Error(a.error.message)):wait[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout '+method));},15000);waiting.set(id,[v=>{clearTimeout(timer);ok(v)},e=>{clearTimeout(timer);no(e)}]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const until=async(expr)=>{const deadline=Date.now()+15000;do{try{if(await run(expr))return;}catch(e){if(!/frame|context|navigat/i.test(e.message))throw e;}await pause(100);}while(Date.now()<deadline);throw Error('readiness '+expr+' '+errors.join(';'));};
 await send('Runtime.enable');if(mobile)await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});await send('Page.navigate',{url:origin+'/'});
 const ready=()=>until('typeof frameDoc==="function"&&!!frameDoc()?.querySelector("#room-strip [data-room]")&&!!frameDoc()?.querySelector("#scene-fallback svg")&&!frameDoc().querySelector("#start-perspektive-speichern").disabled');
 await ready();
 return {send,run,until,ready,errors};
}
const blick=b=>b.run('(()=>{const e=frameDoc().querySelector("#scene-fallback svg");return {yaw:Number(e.dataset.viewYaw),pitch:Number(e.dataset.viewPitch),inside:Number(e.dataset.interiorBlend)};})()');
const kameraSetzen=(b,angle)=>b.run(`(()=>{const d=frameDoc();d.querySelector("#view-options").open=true;d.querySelector("#start-perspektive-modus").value="plan";d.querySelector("#start-perspektive-modus").dispatchEvent(new d.defaultView.Event("change"));d.querySelector("#start-perspektive-winkel").value="${angle}";d.querySelector("#start-perspektive-neigung").value="48";d.querySelector("#start-perspektive-speichern").click();return true;})()`);
try{
 const a=await open(1280,800,false),b=await open(390,844,true);
 assert.deepEqual(await blick(a),await blick(b));assert.equal((await blick(a)).inside,0);
 for(const d of [a,b]){assert.equal(await d.run('frameDoc().querySelector("#view-options").open'),false);assert.equal(await d.run('frameDoc().querySelector("#overlay").value'),'none');assert.equal(await d.run('frameDoc().querySelector("#praesentation").getAttribute("aria-pressed")'),'true');assert.equal(await d.run('!!frameDoc().querySelector("[data-device-alert=unbound],[data-device-alert=offline]")'),false);assert.equal(await d.run('frameDoc().querySelector("#overlay option[value=co2]").disabled&&frameDoc().querySelector("#overlay option[value=humidity]").disabled'),true);}
 console.log('PASS fresh desktop and mobile default angle, outside view, compact settings, optional sensors and presentation');
 await kameraSetzen(a,35);await a.until('frameDoc().querySelector("#status").textContent.includes("projektweit in HA gespeichert")');assert.equal(schreibvorgaenge,1);
 const ziel=await blick(a);assert.ok(Math.abs(ziel.yaw-(145*Math.PI/180))<1e-8);assert.ok(Math.abs(ziel.pitch-48*Math.PI/180)<1e-8);
 await kameraSetzen(b,75);await b.until('frameDoc().querySelector("#start-perspektive-hinweis").textContent.includes("anderen Fenster")');assert.equal(schreibvorgaenge,1);
 assert.equal(await b.run('localStorage.getItem("thermobuilder-start-perspektive-v1")'),null);
 await b.send('Page.reload');await b.ready();assert.deepEqual(await blick(b),ziel);
 assert.equal(await b.run('frameDoc().querySelector("#start-perspektive-modus").value'),'plan');
 const tap=async selector=>{const pos=await b.run('(async()=>{const el='+selector+';el.scrollIntoView({block:"center",inline:"center"});await new Promise(r=>requestAnimationFrame(r));const q=el.getBoundingClientRect(),f=panel.shadowRoot.querySelector("iframe").getBoundingClientRect();return {x:q.x+q.width/2+f.x,y:q.y+q.height/2+f.y};})()');assert.ok(pos.x>=0&&pos.x<=390&&pos.y>=0&&pos.y<=844,JSON.stringify(pos));const hit=await b.run('(()=>{const f=panel.shadowRoot.querySelector("iframe").getBoundingClientRect(),el=frameDoc().elementFromPoint('+pos.x+'-f.x,'+pos.y+'-f.y);window.touchLog=[];for(const typ of ["touchstart","touchend","pointerdown","click"])frameDoc().addEventListener(typ,e=>touchLog.push([typ,e.target?.outerHTML?.slice(0,200)]),{capture:true,once:true});return {element:el?.outerHTML?.slice(0,260),scale:visualViewport.scale,iframe:[f.x,f.y,f.width,f.height]};})()');console.log('Touch target:',JSON.stringify(hit),JSON.stringify(pos));await b.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos]});await pause(100);await b.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pause(150);console.log('Touch events:',JSON.stringify(await b.run('touchLog')));};await tap('frameDoc().querySelectorAll("#room-strip button")[1]');await b.until('!frameDoc().querySelector("#back-room").hidden');await tap('frameDoc().querySelector("#back-home")');await b.until('frameDoc().querySelector("#back-room").hidden');assert.equal(schreibvorgaenge,1);
 // The compact native card in a separate profile reads the same private angle;
 // mobile dimensions never change yaw/pitch.
 await b.send('Page.navigate',{url:origin+'/native'});await b.until('window.card?._startPerspektiveAngewendet===true&&!!card.shadowRoot.querySelector("svg")');
 const native=await b.run('({yaw:card._yaw,pitch:card._pitch})');assert.ok(Math.abs(native.yaw-ziel.yaw)<1e-8);assert.ok(Math.abs(native.pitch-ziel.pitch)<1e-8);
 assert.equal(schreibvorgaenge,1);assert.deepEqual(a.errors,[]);assert.deepEqual(b.errors,[]);
 // The same server profile preserves the camera while saving colors and room links.
 await a.run('(()=>{const d=frameDoc();d.querySelector("#view-options").open=true;d.querySelector("#temperatur-skala-oeffnen").click();const feld=d.querySelector("[data-skala=untereGrenze]");feld.value="16";feld.dispatchEvent(new d.defaultView.Event("input"));d.querySelector("#temperatur-skala-speichern").click();return true;})()');
 await a.until('frameDoc().querySelector("#status").textContent.includes("projektweit in HA gespeichert")');assert.equal(schreibvorgaenge,2);assert.equal(profil.temperatureScale.untereGrenze,16);assert.equal(profil.camera.winkel,35);
 await a.send('Page.reload');await a.ready();
 await a.run('(()=>{const d=frameDoc();d.querySelector("#view-options").open=true;d.querySelector("#temperatur-skala-oeffnen").click();return true;})()');
 assert.equal(await a.run('frameDoc().querySelector("[data-skala=untereGrenze]").value'),"16");
 await a.run('frameDoc().querySelector("#temperatur-skala-abbrechen").click();frameDoc().querySelectorAll("#room-strip button")[1].click();frameDoc().querySelector("#details-close").click();true');
 assert.equal(await a.run('frameDoc().querySelector("#raum-ereignisse").hidden'),false);assert.equal(await a.run('frameDoc().querySelector("#raum-thermostat-link").hidden'),true);
 await a.run('(()=>{const d=frameDoc();d.querySelector("#view-options").open=true;d.querySelector("#raum-thermostat-einstellung").open=true;d.querySelector("#raum-thermostat-pfad").value="/lovelace/room";d.querySelector("#raum-thermostat-speichern").click();return true;})()');
 await a.until('!frameDoc().querySelector("#raum-thermostat-link").hidden');assert.equal(schreibvorgaenge,3);assert.equal(profil.thermostatLinks.demo,"/lovelace/room");assert.equal(profil.temperatureScale.untereGrenze,16);assert.equal(profil.camera.winkel,35);
 await a.send('Page.reload');await a.ready();await a.run('frameDoc().querySelectorAll("#room-strip button")[1].click();frameDoc().querySelector("#details-close").click();true');assert.equal(await a.run('frameDoc().querySelector("#raum-thermostat-link").hidden'),false);
 await a.run('frameDoc().querySelector("#raum-thermostat-link").click();true');await a.until('location.pathname==="/lovelace/room"');
 // A new document with assigned sensors exposes the corresponding controls.
 await a.send('Page.navigate',{url:origin+'/?messwerte=1'});await a.ready();await a.until('!frameDoc().querySelector("#feuchte-skala-oeffnen").hidden&&!frameDoc().querySelector("#co2-skala-oeffnen").hidden');
 await a.run('(()=>{const d=frameDoc();d.querySelector("#view-options").open=true;d.querySelector("#feuchte-skala-oeffnen").click();const e=d.querySelectorAll("[data-messskala-wert]")[0];e.value="25";e.dispatchEvent(new d.defaultView.Event("input"));d.querySelector("#messskala-speichern").click();return true;})()');
 await a.until('!frameDoc().querySelector("#feuchte-skala-oeffnen").disabled&&frameDoc().querySelector("#status").textContent.includes("projektweit in HA gespeichert")');assert.equal(schreibvorgaenge,4);assert.equal(profil.humidityScale.anker[0][0],25);
 await a.run('(()=>{const d=frameDoc();d.querySelector("#co2-skala-oeffnen").click();const e=d.querySelectorAll("[data-messskala-wert]")[3];e.value="2200";e.dispatchEvent(new d.defaultView.Event("input"));d.querySelector("#messskala-speichern").click();return true;})()');
 await a.until('!frameDoc().querySelector("#co2-skala-oeffnen").disabled&&frameDoc().querySelector("#status").textContent.includes("projektweit in HA gespeichert")');assert.equal(schreibvorgaenge,5);assert.equal(profil.co2Scale.anker[3][0],2200);assert.equal(profil.humidityScale.anker[0][0],25);assert.equal(profil.temperatureScale.untereGrenze,16);assert.equal(profil.camera.winkel,35);assert.equal(profil.thermostatLinks.demo,"/lovelace/room");
 await a.send('Page.reload');await a.ready();await a.until('!frameDoc().querySelector("#co2-skala-oeffnen").hidden');
 await a.run('frameDoc().querySelector("#feuchte-skala-oeffnen").click();true');assert.equal(await a.run('frameDoc().querySelectorAll("[data-messskala-wert]")[0].value'),"25");
 await a.run('frameDoc().querySelector("#messskala-abbrechen").click();frameDoc().querySelector("#co2-skala-oeffnen").click();true');assert.equal(await a.run('frameDoc().querySelectorAll("[data-messskala-wert]")[3].value'),"2200");await a.run('frameDoc().querySelector("#messskala-abbrechen").click();true');assert.equal(schreibvorgaenge,5);
 console.log('PASS independently saved HA humidity/CO2 profiles, reload, unchanged camera/temperature/room link');
 console.log('PASS shared color profile survives reload; room link uses trusted parent navigation; no duplicate model writes');
 console.log('PASS explicit camera acknowledgement, stale-device conflict, real mobile reload, room navigation and separate native card common angle, no local migration or extra writes');
}finally{
 for(const b of browser){b.ws?.close();b.child.kill();}server.close();await pause(500);
 for(const b of browser)try{const real=await fs.realpath(b.profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-kamera-'))await fs.rm(real,{recursive:true,force:true});}catch{}
}
