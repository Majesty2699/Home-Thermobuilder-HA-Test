/* Real isolated Chromium panel and Studio iframe with a delayed neutral HA response. */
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
const a=Core.initial(),b=structuredClone(a);a.name='Neutral A';b.name='Neutral B';
window.projekte={a,b};window.projekt='a';window.revision=7;
window.profiles={a:{revision:1,camera:null},b:{revision:1,camera:null,skyIconSizes:{sonne:180,mond:100}}};
window.wsCalls=[];window.antworten=[];window.pending=[];
window.hass={user:{id:'neutral-admin',is_admin:true},config:{unit_system:{temperature:'°C'}},
 states:{'sensor.private_fixture':{entity_id:'sensor.private_fixture',state:'850',attributes:{device_class:'carbon_dioxide',unit_of_measurement:'ppm'}}},
 callWS:async q=>{wsCalls.push(q);
 if(q.type==='thermobuilder/frontend_version')return {loaded:'${version}',installed:'${version}'};
 if(q.type==='thermobuilder/release_status')return {state:'current',installed:'${version}',channel:'developer'};
 if(q.type.startsWith('config/'))return [];
 if(q.type==='thermobuilder/get_model')return {model:structuredClone(projekte[projekt]),revision,project_id:projekt.repeat(64),view_profile:structuredClone(profiles[projekt])};
 if(q.type==='thermobuilder/get_studio_bindings')return {model_revision:revision,profile_revision:0,bindings:null};
 if(q.type==='thermobuilder/save_view_profile'){
  if(q.model_revision!==revision||q.profile_revision!==profiles[projekt].revision)throw Error('conflict');
  if(!q.skyIconSizes)throw Error('Unexpected view field');
  if(window.failNextView){window.failNextView=false;return new Promise((_,reject)=>pending.push(()=>reject(Error('Neutraler Speicherfehler'))));}
  profiles[projekt]={...profiles[projekt],revision:profiles[projekt].revision+1,skyIconSizes:structuredClone(q.skyIconSizes)};
  const ack={model_revision:revision,...structuredClone(profiles[projekt])};
  return new Promise(resolve=>pending.push(()=>resolve(ack)));
 }
 throw Error('Unexpected '+q.type);
 }};
const panel=document.createElement('thermobuilder-panel');panel.setAttribute('studio-dashboard','');
const send=panel._send.bind(panel);panel._send=(type,data)=>{antworten.push({type,...structuredClone(data)});send(type,data);};
document.body.append(panel);panel.hass=hass;window.panel=panel;window.fd=()=>panel.shadowRoot.querySelector('iframe').contentDocument;
</script>`;
const server=http.createServer(async(req,res)=>{try{
 const u=new URL(req.url,'http://127.0.0.1');
 if(u.pathname==='/'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(page);}
 if(!u.pathname.startsWith('/thermobuilder-assets/')){res.writeHead(404);return res.end();}
 const f=path.resolve(root,u.pathname.slice('/thermobuilder-assets/'.length));
 if(!f.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 res.setHeader('content-type',f.endsWith('.html')?'text/html; charset=utf-8':f.endsWith('.css')?'text/css; charset=utf-8':'application/javascript; charset=utf-8');
 res.end(await fs.readFile(f));
}catch{res.writeHead(404);res.end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-studio-save-view-'));
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--disable-webgl','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let p='';for(let i=0;i<100;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json());
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let n=0;const waiting=new Map(),errors=[];
 ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);
  if(b){waiting.delete(a.id);a.error?b[1](Error(a.error.message)):b[0](a.result);}
  if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);
 });
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout '+method));},15000);
  waiting.set(id,[v=>{clearTimeout(timer);ok(v)},e=>{clearTimeout(timer);no(e)}]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const until=async(expr)=>{for(let i=0;i<150;i++){if(await run(expr))return;await pause(100);}
  throw Error('Timeout: '+expr+' '+JSON.stringify(await run('({hinweis:fd()?.querySelector("#start-perspektive-hinweis")?.textContent,pending:!!panel._studioAnsichtPending,antworten:antworten.filter(x=>x.type.startsWith("studio-view-"))})')));};
 const ready=()=>until('typeof fd==="function"&&!!fd()?.querySelector("#room-strip [data-room]")&&!fd().querySelector("#himmelsgroessen-speichern").disabled&&!fd().querySelector("#ha-config").disabled');
 await send('Runtime.enable');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 await ready();
 const setzen=wert=>run(`(()=>{const d=fd();d.querySelector("#view-options").open=true;d.querySelector("#sonnen-symbolgroesse").value="${wert}";d.querySelector("#himmelsgroessen-speichern").click();return true;})()`);
 const success=()=>until('!fd().querySelector("#himmelsgroessen-speichern").disabled&&fd().querySelector("#start-perspektive-hinweis").textContent.includes("projektweit in HA gespeichert")&&!panel._studioAnsichtPending');
 await setzen(150);await until('pending.length===1&&!!panel._studioAnsichtPending');
 const co2Vorschau=async()=>{
 const generation=await run('panel._studioGeneration');
  // The save is already committed server-side. A real separate Studio dialog
  // previews a CO2 assignment for this session while that response is delayed.
  await run('fd().querySelector("#ha-config").click();true');
  await until('fd().querySelector("#bindings-dialog").open&&[...fd().querySelectorAll(".binding-room label")].some(x=>x.textContent.includes("CO₂")&&x.querySelector("select")?.querySelector("option[value=\\"sensor.private_fixture\\"]"))');
  await run('(()=>{const l=[...fd().querySelectorAll(".binding-room label")].find(x=>x.textContent.includes("CO₂"));const s=l.querySelector("select");s.value="sensor.private_fixture";s.dispatchEvent(new Event("change",{bubbles:true}));fd().querySelector("#apply-bindings").click();return true;})()');
  await until('!fd().querySelector("#bindings-dialog").open&&panel._studioGeneration>'+generation+'&&panel._studioBindings.co2.demo==="sensor.private_fixture"');
 };
 await co2Vorschau();
 assert.equal(await run('profiles.a.revision'),2);
 await run('pending[0]();true');await success();
 assert.equal(await run('panel._studioViewProfile.revision'),2);
 assert.equal(await run('fd().querySelector("#sonnen-symbolgroesse").value'),"150");
 assert.equal(await run('wsCalls.filter(q=>q.type==="thermobuilder/save_studio_bindings").length'),0);
 await setzen(200);await until('pending.length===2');await run('pending[1]();true');await success();
 assert.deepEqual(await run('wsCalls.filter(q=>q.type==="thermobuilder/save_view_profile").map(q=>q.profile_revision)'),[1,2]);
 assert.equal(await run('profiles.a.skyIconSizes.sonne'),200);
 assert.equal(await run('profiles.a.revision'),3);
 // Model A response kept pending across a real iframe reload to model B.
 await setzen(225);await until('pending.length===3');
 await run('window.alt=fd();projekt="b";revision=8;panel.shadowRoot.querySelector("iframe").contentWindow.location.reload();true');
 await until('fd()!==alt&&fd().querySelector("#project-name")?.textContent==="Neutral B"');await ready();
 assert.equal(await run('fd().querySelector("#sonnen-symbolgroesse").value'),"180");
 await setzen(220);await until('pending.length===4&&!!panel._studioAnsichtPending');
 await run('pending[2]();true');
 await pause(150);
 assert.equal(await run('antworten.filter(x=>x.type==="studio-view-saved").length'),2);
 assert.equal(await run('panel._studioViewProfile.revision'),1);
 assert.equal(await run('!!panel._studioAnsichtPending'),true);
 await run('pending[3]();true');await success();
 assert.deepEqual(await run('antworten.filter(x=>x.type==="studio-view-saved").map(x=>[x.model_revision,x.revision,x.skyIconSizes.sonne])'),[[7,2,150],[7,3,200],[8,2,220]]);
 assert.equal(await run('profiles.a.skyIconSizes.sonne'),225);
 assert.equal(await run('profiles.b.skyIconSizes.sonne'),220);
 // Reload B again from the exact stored authority, not from local preview.
 await run('window.alt=fd();panel.shadowRoot.querySelector("iframe").contentWindow.location.reload();true');
 await until('fd()!==alt&&fd()?.querySelector("#project-name")?.textContent==="Neutral B"');await ready();
 assert.equal(await run('fd().querySelector("#sonnen-symbolgroesse").value'),"220");
 // A failed delayed write also returns an explicit error after an unrelated
 // preview, and releases only its own token. Reload then permits a retry.
 await run('window.failNextView=true;true');await setzen(230);await until('pending.length===5&&!!panel._studioAnsichtPending');
 await co2Vorschau();await run('pending[4]();true');
 await until('!panel._studioAnsichtPending&&fd().querySelector("#start-perspektive-hinweis").textContent.includes("Neutraler Speicherfehler")');
 assert.equal(await run('antworten.filter(x=>x.type==="studio-view-error").length'),1);
 assert.equal(await run('profiles.b.revision'),2);
 await run('window.alt=fd();panel.shadowRoot.querySelector("iframe").contentWindow.location.reload();true');
 await until('fd()!==alt&&fd()?.querySelector("#project-name")?.textContent==="Neutral B"');await ready();
 assert.equal(await run('fd().querySelector("#sonnen-symbolgroesse").value'),"220");
 await setzen(230);await until('pending.length===6');await run('pending[5]();true');await success();
 assert.equal(await run('profiles.b.revision'),3);
 assert.equal(await run('profiles.b.skyIconSizes.sonne'),230);
 assert.equal(await run('wsCalls.filter(q=>q.type==="thermobuilder/save_model").length'),0);
 assert.equal(await run('localStorage.getItem("thermobuilder-himmelsgroessen-v1")'),null);
 assert.deepEqual(errors,[]);
 console.log('PASS #210 actual Studio/HA panel: delayed view ACK despite real session CO2 preview; next save succeeds, no binding/model write; old project ACK does not clear new token; reload retains stored view; failed delayed ACK remains visible and permits reload/retry.');
}finally{
 ws?.close();child.kill();server.close();await pause(500);
 try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-studio-save-view-'))await fs.rm(real,{recursive:true,force:true});}catch{}
}
