import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-wallthickness-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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

 const modell=await run('(()=>{const m=Core.initial(),r=m.rooms[0];m.version=12;m.components=[];for(const w of Core.geometry(r).walls)Core.setWallProperty(m,r,w,"thickness",w.id==="n0"?.099:.12);r.walls.s0.u=2.2;r.walls.s0.uProvenance="measured";return m})()');
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#wanddicken-vorgaben")'))break;await pause(100);}
 await run('document.querySelector("[data-layout-workspace=thermo]").click();document.getElementById("layout-thermo-global").open=true;document.getElementById("wanddicken-vorgaben").open=true;true');
 await click('#wd-add');await run('(()=>{const row=document.querySelector("[data-wd-zeile]");row.querySelector("[data-wd=kind]").value="outside";row.querySelector("[data-wd=cm]").value="10";row.querySelector("[data-wd=u]").value="2.8";row.querySelector("[data-wd=u]").dispatchEvent(new Event("input",{bubbles:true}));document.querySelector("#wd-bestand").click();return true;})()');
 const prior=await read();await click('#wd-vorschau');assert.match(await run('document.querySelector("#wd-ergebnis").textContent'),/1 passende Vorlagen; 2 offen.*1 geschützt/);assert.match(await run('document.querySelector("#wd-ergebnis").textContent'),/Nennmaß 100 mm/);assert.deepEqual(await read(),prior);await click('#wd-anwenden');let m=await read();assert.equal(m.rooms[0].walls.n0.u,2.8);assert.equal(m.rooms[0].walls.n0.thickness,.099);assert.equal(m.rooms[0].walls.e0.u,0);assert.equal(m.rooms[0].walls.s0.u,2.2);assert.equal(m.rooms[0].walls.n0.wallGroup,'wg-standard-dicke-outside-100');
 await run('document.querySelector("[data-layout-workspace=grundriss]").click();true');await click('#inspector [data-wid=n0]');await select('wthickness','0.12');if(await run('!!document.querySelector("#mass-preview-dialog[open]")'))await click('#mass-preview-confirm');m=await read();assert.equal(m.rooms[0].walls.n0.thickness,.12);assert.equal(m.rooms[0].walls.n0.u,0);assert.equal(m.rooms[0].walls.n0.wallGroup,'wg-standard-dicke-offen');
 await click('#undo');assert.equal((await read()).rooms[0].walls.n0.u,2.8);await click('#redo');assert.equal((await read()).rooms[0].walls.n0.u,0);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#wanddicken-vorgaben")'))break;await pause(100);}
 assert.equal(await run('document.querySelector("[data-wd=cm]").valueAsNumber'),10);assert.equal(await run('document.querySelector("[data-wd=u]").valueAsNumber'),2.8);
 await run('document.querySelector("[data-layout-workspace=pruefung]").click();true');assert.match(await run('document.querySelector(".layout-review-planning").textContent'),/U-Wert fehlt \(0\): keine passende Wanddicken-Vorlage/);assert.ok(!(await run('document.querySelector(".layout-review-planning").textContent')).includes('Herkunft / Vorgabe prüfen'));
 console.log('PASS actual global thickness table, explicit preview, protected measured value, geometry change to zero, undo/redo/reload and precise review.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-wallthickness-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
