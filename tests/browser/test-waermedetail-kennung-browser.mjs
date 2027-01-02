import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-waermedetail-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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
 const modell=JSON.parse(await fs.readFile('tests/referenzfaelle/vollfenster-rundung.fixture','utf8'));modell.version=13;modell.windowThermalMode='pauschal';modell.rooms[0].review.thermal=true;modell.components[0].id='ceil';
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=ceil]")'))break;await pause(100);}
 await run('document.querySelector("[data-layout-workspace=thermo]").click();true');
 const rows=await run('Array.from(document.querySelectorAll("#heatrows [data-heatid]")).map(e=>[e.dataset.heatid,e.textContent])');
 const ceiling=rows.find(([key])=>key===JSON.stringify(['surface','ceil'])),windowRow=rows.find(([key])=>key===JSON.stringify(['opening','ceil']));
 assert.ok(ceiling&&windowRow,JSON.stringify(rows));assert.match(ceiling[1],/Decke/);assert.match(ceiling[1],/48,8/);assert.match(windowRow[1],/Fenster/);assert.match(windowRow[1],/253,5/);
 await run('(()=>{const e=Array.from(document.querySelectorAll("#heatrows [data-heatid]")).find(e=>e.dataset.heatid===JSON.stringify(["opening","ceil"]));e.click();return true;})()');
 assert.ok(await run('!!document.querySelector("#cwidth")'),'window correctly selected from heat row');
 await run('(()=>{const e=document.getElementById("arrows");if(!e.checked)e.click();return true;})()');
 const arrow=await run('(()=>{const a=Array.from(document.querySelectorAll("#iso [data-heat-arrow],#plan [data-heat-arrow]")).find(e=>e.dataset.heatDetail===JSON.stringify(["opening","ceil"]));if(!a)return null;a.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));return {open:document.getElementById("heat-detail-dialog").open,text:document.getElementById("heat-detail-text").textContent};})()');
 assert.ok(arrow?.open&&arrow.text.includes('Fenster')&&arrow.text.includes('253,5'),JSON.stringify(arrow));
 assert.deepEqual(JSON.parse(await run('localStorage.getItem("thermoplan-project-v1")')),modell);
 console.log('PASS real Chromium: colliding window/ceiling heat table keys, distinct 253.5/48.75 W, correct selection/arrow dialog, model unchanged.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-waermedetail-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
