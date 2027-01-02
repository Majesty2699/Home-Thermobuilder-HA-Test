import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-wallmaterial-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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


 const modell=JSON.parse(execFileSync(process.execPath,['tests/javascript/test-wandmaterial-grenze.cjs','--fixture'],{encoding:'utf8'}).trim().split('\n').at(-1))[0].m;
 const reload=async()=>{await send('Page.reload',{ignoreCache:true});for(let i=0;i<80;i++){if(await run('!!document.querySelector("#plan [data-room=demo]")'))return;await pause(100);}throw Error('Layout unavailable');};
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await reload();
 await click('[data-layout-workspace=thermo]');await click('#inspector [data-wid=n0]');assert.equal(await run('document.querySelector("#wbound").value'),'outside');
 await select('wbound','neighbor');const nachbar=await read();assert.equal(nachbar.rooms[0].walls.n0.u,.914634);assert.equal(nachbar.rooms[0].walls.n0.uConstruction.re,.13);assert.equal(nachbar.rooms[0].walls.n0.uMaterialGroup,'neighbor');
 await select('wbound','outside');assert.deepEqual(await read(),modell);await click('#undo');assert.deepEqual(await read(),nachbar);await click('#redo');assert.deepEqual(await read(),modell);
 await reload();assert.deepEqual(await read(),modell);
 const stale=structuredClone(modell);stale.rooms[0].walls.n0.boundary='neighbor';
 const quelle=path.join(profile,'neutral-stale-material.json');await fs.writeFile(quelle,JSON.stringify(stale));await send('DOM.enable');const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[quelle]});
 for(let i=0;i<80;i++){if((await read()).rooms[0].walls.n0.boundary==='neighbor')break;await pause(100);}
 assert.deepEqual(await read(),stale);
 await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Automatische Materialvorgabe \/ Wärmeübergang passt nicht/);
 assert.equal((await read()).rooms[0].review.thermal,false);assert.equal(await run('document.querySelector("#review-thermal").disabled'),true);
 await reload();assert.equal((await read()).rooms[0].walls.n0.u,1.897019);await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Automatische Materialvorgabe/);
 console.log('PASS actual Layout boundary selection and persisted correct category/film/U, undo/redo, file import stale material and blocked thermal release, preserved after F5.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-wallmaterial-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
