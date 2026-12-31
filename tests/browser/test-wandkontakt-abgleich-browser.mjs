import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-kontakt-abgleich-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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


 const modell=await run(`(()=>{const a=Core.freshRoom('Neutral A',0,0,4,3),b=Core.freshRoom('Neutral B',1,-2.7,2,2),c=Core.freshRoom('Neutral C',8,8,2,2);a.id='a';b.id='b';c.id='c';const p=(u,wallGroup)=>({u,wallGroup,boundary:'outside',neighborT:20,thickness:.15});a.walls.n0=p(1.2,'wg-a');b.walls.s0=p(2.1,'wg-b');c.walls.n0=p(1.2,'wg-a');for(const r of [a,b,c]){r.review={geometry:false,objects:false,thermal:false};r.confirmed=true;}return {...Core.initial(),version:12,rooms:[a,b,c],wallGroups:[{id:'wg-a',name:'Material A',u:1.2},{id:'wg-b',name:'Material B',u:2.1}],components:[{id:'neutral-window',room:'a',wall:'n0',type:'window',offset:.2,width:.5,height:1,sill:1,u:1.4,confirmed:true}]};})()`);
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){try{if(await run('!!document.querySelector("#plan [data-room=b][data-wall=s0]")'))break;}catch{}await pause(100);}
 const vor=await read();
 const verbinden=()=>run(`(()=>{document.querySelector('[data-layout-workspace=grundriss]').click();document.querySelector('#plan [data-room=b][data-wall=s0]').dispatchEvent(new MouseEvent('click',{bubbles:true}));const e=document.getElementById('room-connect-target');if(!e)throw Error('No contact selector');e.value='a|n0';document.getElementById('connect-room').click();return document.getElementById('wandkontakt-abgleich-dialog').open;})()`);
 assert.equal(await verbinden(),true);assert.deepEqual(await read(),vor);assert.equal(await run('document.getElementById("wandkontakt-abgleich-bestaetigen").disabled'),true);
 assert.match(await run('document.getElementById("wandkontakt-abgleich-beschreibung").textContent'),/2,00 m/);
 await selectRaw('wandkontakt-abgleich-quelle','gegenraum');assert.equal(await run('document.getElementById("wandkontakt-abgleich-bestaetigen").disabled'),false);
 assert.match(await run('document.getElementById("wandkontakt-abgleich-vorschau").textContent'),/2,100/);assert.deepEqual(await read(),vor);
 await clickRaw('#wandkontakt-abgleich-abbrechen');assert.deepEqual(await read(),vor);
 assert.equal(await verbinden(),true);await selectRaw('wandkontakt-abgleich-quelle','gegenraum');await clickRaw('#wandkontakt-abgleich-bestaetigen');
 const nach=await read();assert.equal(nach.version,12);assert.deepEqual(nach.rooms[2],vor.rooms[2]);assert.equal(nach.rooms[1].rects[0][1],-2.15);assert.equal(nach.rooms[0].points.length,6);assert.deepEqual(Object.values(nach.rooms[0].walls).map(p=>p.u).sort(),[1.2,1.2,2.1]);assert.equal(nach.components[0].confirmed,true);assert.equal(nach.components[0].offset,.2);assert.deepEqual(nach.wallGroups,vor.wallGroups);
 await clickRaw('#undo');assert.deepEqual(await read(),vor);console.log('PASS real GUI contact choice before storage, cancellation, exact section split, untouched group members, single Undo.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-kontakt-abgleich-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
