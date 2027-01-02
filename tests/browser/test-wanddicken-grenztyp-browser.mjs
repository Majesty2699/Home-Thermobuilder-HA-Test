import {spawn,execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-wallgroup-boundary-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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



 const cases=JSON.parse(execFileSync(process.execPath,['tests/javascript/test-wanddicken-grenztyp.cjs','--fixture'],{encoding:'utf8'}).trim().split('\n').at(-1));
 const basis=cases[0].m,stale=cases[1].m,locked=cases[2].m,erwartet=cases[3].m;
 const bereit=async bedingung=>{for(let i=0;i<100;i++){if(await run(bedingung))return;await pause(100);}throw Error('Layout unavailable: '+bedingung);};
 const reload=async()=>{await send('Page.reload',{ignoreCache:true});await bereit('!!document.querySelector("#file")?.onchange');};
 const load=async m=>{const quelle=path.join(profile,'neutral-'+m.rooms[0].walls.n0.boundary+'-'+m.rooms[0].review.thermal+'.json');await fs.writeFile(quelle,JSON.stringify(m));await send('DOM.enable');const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[quelle]});};
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(basis))+');true');await reload();
 await load(stale);await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).rooms[0].walls.n0.boundary==="neighbor"');assert.deepEqual(await read(),stale);
 await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Automatische Wanddicken-Vorlage.*bisher: Außenwand · 250 mm.*passend: Nachbar \/ Referenz · 250 mm/);assert.equal(await run('document.querySelector("#review-thermal").disabled'),true);
 await reload();assert.deepEqual(await read(),stale);await click('[data-layout-workspace=pruefung]');assert.equal(await run('document.querySelector("#review-thermal").disabled'),true);
 assert.match(await run('document.querySelector("[data-pruefvorschlag]").parentElement.textContent'),/1,550 W/);await click('[data-pruefvorschlag]');assert.deepEqual(await read(),erwartet);
 assert.equal(await run('document.querySelector("#review-thermal").disabled'),false);
 const downloads=path.join(profile,'downloads');await fs.mkdir(downloads);await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});await click('#save');
 let saved;for(let i=0;i<100;i++){saved=(await fs.readdir(downloads)).find(p=>p.endsWith('.json'));if(saved)break;await pause(100);}assert.ok(saved);assert.deepEqual(JSON.parse(await fs.readFile(path.join(downloads,saved),'utf8')),erwartet);
 await reload();assert.deepEqual(await read(),erwartet);await click('[data-layout-workspace=pruefung]');await click('#review-thermal');assert.equal((await read()).rooms[0].review.thermal,true);await reload();assert.equal((await read()).rooms[0].walls.n0.u,1.55);
 // A pre-existing protected stale project is not rewritten just by opening it.
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(locked))+');true');await reload();assert.deepEqual(await read(),locked);
 await click('[data-layout-workspace=pruefung]');assert.match(await run('document.querySelector("#room-review").textContent'),/Automatische Wanddicken-Vorlage/);assert.equal(await run('document.querySelector("#review-thermal").textContent'),'Wärmedaten entsperren');assert.equal(await run('!!document.querySelector("[data-pruefvorschlag]")'),false);
 await click('#review-thermal');assert.equal((await read()).rooms[0].review.thermal,false);assert.equal(await run('document.querySelector("#review-thermal").disabled'),true);
 console.log('PASS actual stale template JSON import and F5, named current/expected template, explicit repair, JSON export, valid release and protected stale project unlock with no implicit model rewrite.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-wallgroup-boundary-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
