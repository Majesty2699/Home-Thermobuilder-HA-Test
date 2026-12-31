import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-versatz-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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


 const modell=await run(`(()=>{const m=Core.initial(),r=m.rooms[0];m.version=12;r.review={geometry:false,objects:false,thermal:false};r.confirmed=true;r.walls.n0={u:1.6,boundary:'outside',neighborT:20,thickness:.20};m.components=[{id:'door',room:r.id,wall:'n0',type:'door',offset:1.4,width:1,height:2,sill:0,u:2,confirmed:true},{id:'rest',room:r.id,wall:'n0',type:'window',offset:.2,width:.4,height:.5,sill:1,u:1.2,confirmed:true}];return m})()`);
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){try{if(await run('!!document.querySelector("#plan [data-wall=n0]")'))break;}catch{}await pause(100);}
 const vor=await read();
 const vorbereiten=()=>run(`(()=>{document.querySelector('[data-layout-workspace=grundriss]').click();document.querySelector('#plan [data-wall=n0]').dispatchEvent(new MouseEvent('click',{bubbles:true}));const e=document.getElementById('versatz-vorschau');if(!e)throw Error('Missing recess controls');e.closest('details').open=true;for(const [id,value] of [['versatz-anfang','1'],['versatz-ende','2,8'],['versatz-tiefe','80 cm'],['versatz-staerke','15 cm']])document.getElementById(id).value=value;e.click();return document.getElementById('mass-preview-dialog').open;})()`);
 assert.equal(await vorbereiten(),true);assert.deepEqual(await read(),vor);assert.match(await run('document.getElementById("mass-preview-text").textContent'),/zwei Anschlusswände mit offenen Thermodaten/);await clickRaw('#mass-preview-cancel');assert.deepEqual(await read(),vor);
 assert.equal(await vorbereiten(),true);await clickRaw('#mass-preview-confirm');
 const nach=await read();assert.equal(nach.version,12);assert.equal(nach.rooms[0].points.length,8);assert.equal(await run('Core.geometry(JSON.parse(localStorage.getItem("thermoplan-project-v1")).rooms[0]).area'),13.44);assert.equal(nach.components[0].confirmed,false);assert.equal(nach.components[0].width,1);assert.equal(nach.components[1].confirmed,true);
 const seiten=Object.entries(nach.rooms[0].walls).filter(([,p])=>p.boundary==='unbekannt');assert.equal(seiten.length,2);
 await run('document.querySelector("[data-layout-workspace=thermo]").click();true');await clickRaw('#plan [data-wall='+seiten[0][0]+']');assert.equal(await run('document.getElementById("wbound").value'),'unbekannt');
 assert.match(await run('document.getElementById("wbound").selectedOptions[0].textContent'),/Nicht festgelegt/);
 await clickRaw('#undo');assert.deepEqual(await read(),vor);
 console.log('PASS real browser recess preview, cancel, apply, unknown side walls, separately retained openings, exact Undo.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-versatz-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
