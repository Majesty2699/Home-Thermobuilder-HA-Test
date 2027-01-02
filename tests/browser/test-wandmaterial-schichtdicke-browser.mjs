import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-layer-thickness-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}else if(a.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:true});});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 await send('Page.enable');await send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp]")'))break;await pause(100);}
 const selectRaw=async(id,value)=>run('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
 const clickRaw=async selector=>run('(()=>{const e=document.querySelector('+JSON.stringify(selector)+');if(!e)throw Error("missing "+'+JSON.stringify(selector)+');e.dispatchEvent(new MouseEvent("click",{bubbles:true,button:0}));return true})()');
 const approveMigration=async()=>{if(await run('!!document.querySelector("#format-migration-dialog[open]")')){await clickRaw('#format-migration-accept');assert.equal(await run('!!document.querySelector("#format-migration-dialog[open]")'),false);}};
 const click=async selector=>{await clickRaw(selector);await approveMigration();};
 const select=async(id,value)=>{await selectRaw(id,value);await approveMigration();};
 const read=()=>run('JSON.parse(localStorage.getItem("thermoplan-project-v1"))');


 const faelle=JSON.parse(execFileSync(process.execPath,['tests/javascript/test-wandmaterial-schichtdicke.cjs','--fixture'],{encoding:'utf8'}).trim().split('\n').at(-1));
 const reload=async()=>{await send('Page.reload',{ignoreCache:true});for(let i=0;i<80;i++){if(await run('!!document.querySelector("#plan [data-room=demo]")'))return;await pause(100);}throw Error('Layout unavailable');};
 const modell=faelle[0].m,stale=faelle[1].m,unlocked=structuredClone(stale);unlocked.rooms[0].review.thermal=false;
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await reload();
 await click('[data-layout-workspace=pruefung]');assert.equal(await run('document.querySelector("[data-layout-workspace=thermo]").dataset.status'),'gruen');
 // Import into an explicitly unlocked neutral starting project.
 const offen=structuredClone(modell);Object.assign(offen.rooms[0].review,{geometry:false,objects:false,thermal:false});
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(offen))+');true');await reload();
 const quelle=path.join(profile,'neutral-stale-thickness.json');await fs.writeFile(quelle,JSON.stringify(unlocked));await send('DOM.enable');const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[quelle]});
 for(let i=0;i<80;i++){if((await read()).rooms[0].walls.n0.thickness===.5)break;await pause(100);}
 assert.deepEqual(await read(),unlocked);
 await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Schichtdicke passt nicht zur Wandstärke/);
 assert.equal(await run('document.querySelector("[data-layout-workspace=thermo]").dataset.status'),'rot');assert.equal(await run('document.querySelector("[data-layout-workspace=grundriss]").dataset.status'),'gruen');
 assert.equal(await run('document.querySelector("#review-thermal").disabled'),true);
 await reload();assert.deepEqual(await read(),unlocked);await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Schichtdicke passt nicht zur Wandstärke/);
 // Explicit locked import stays stored but does not restore an invalid thermal release.
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(stale))+');true');await reload();
 await click('[data-layout-workspace=pruefung]');assert.equal(await run('document.querySelector("[data-layout-workspace=thermo]").dataset.status'),'rot');assert.deepEqual(await read(),stale);
 console.log('PASS #149 actual Layout file import/report: stale layer dimensions retained for explicit repair; thermal red, geometry green, blocked approval, F5 and stale locked review.');

}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-layer-thickness-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
