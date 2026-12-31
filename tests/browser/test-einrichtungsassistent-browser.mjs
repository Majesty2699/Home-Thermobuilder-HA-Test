import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-einrichtung-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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

 const modell=await run('Core.initial()');await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp]")'))break;await pause(100);}
 await run('document.getElementById("einrichtung-start").click();true');assert.equal(await run('document.getElementById("einrichtungsassistent").hidden'),false);assert.match(await run('document.getElementById("einrichtung-schritt").textContent'),/Grundriss/);assert.match(await run('document.getElementById("einrichtung-status").textContent'),/0 von 1/);
 assert.match(await run('document.getElementById("einrichtung-pruefpunkt").textContent'),/Raumkontur/);
 await clickRaw('#einrichtung-pruefpunkt-oeffnen');
 assert.equal(await run('document.querySelector("[data-layout-workspace=grundriss]").getAttribute("aria-pressed")'),'true');
 assert.ok(await run('document.getElementById("rconfirmed").getClientRects().length>0'));
 await run('document.querySelectorAll("[data-einrichtung-schritt]")[2].click();true');
 assert.match(await run('document.getElementById("einrichtung-pruefpunkt").textContent'),/Fenster/);
 await clickRaw('#einrichtung-pruefpunkt-oeffnen');
 assert.equal(await run('document.querySelector("[data-layout-workspace=objekte]").getAttribute("aria-pressed")'),'true');
 assert.ok(await run('document.getElementById("cconfirmed").getClientRects().length>0'));
 assert.deepEqual(await read(),modell);
 for(let i=0;i<6;i++)await run('document.querySelectorAll("[data-einrichtung-schritt]")['+i+'].click();true');
 await run('document.getElementById("einrichtung-aktion").click();true');assert.equal(await run('document.querySelector("[data-layout-workspace=pruefung]").getAttribute("aria-pressed")'),'true');assert.deepEqual(await read(),modell);
 await run('document.querySelectorAll("[data-einrichtung-schritt]")[4].click();true');assert.equal(await run('document.getElementById("einrichtung-studio").hidden'),false);assert.equal(await run('document.getElementById("einrichtung-pruefpunkt-oeffnen").hidden'),true);assert.match(await run('document.getElementById("einrichtung-vor").textContent'),/Überspringen/);await run('document.getElementById("einrichtung-vor").click();document.getElementById("einrichtung-vor").click();true');assert.equal(await run('document.getElementById("einrichtungsassistent").hidden'),true);assert.deepEqual(await read(),modell);
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await run('document.getElementById("einrichtung-start").click();true');assert.ok(await run('(()=>{const e=document.getElementById("einrichtungsassistent");return e.scrollWidth<=e.clientWidth+2;})()'));
 console.log('PASS real UI setup workflow: progress, optional HA, navigation, no model writes, mobile wrapping.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-einrichtung-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
