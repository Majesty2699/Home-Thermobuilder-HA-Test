// Real headless Chromium; default example only, isolated profile.
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-room-review-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 await send('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});
 for(let i=0;i<40;i++){if(await run('!!document.querySelector("#plan [data-room]")'))break;await pause(100);}


 const model=JSON.parse(await fs.readFile(path.resolve('tests/referenzfaelle/objekt-kollision.fixture'),'utf8'));
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(model))+')');
 await send('Page.reload');for(let i=0;i<60;i++){try{if(await run('!!document.querySelector("#plan [data-room]")'))break;}catch{}await pause(100);}
 const read=()=>run('JSON.parse(localStorage.getItem("thermoplan-project-v1"))');
 const disabled=id=>run(`document.getElementById(${JSON.stringify(id)}).disabled`);
 const click=async selector=>{const p=await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});e.scrollIntoView({block:'center',inline:'nearest'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return{x,y,hit:h===e||e.contains(h),cover:h?.id||h?.tagName};})()`);assert.ok(p.hit,JSON.stringify({selector,p}));await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});};


 assert.deepEqual(await read(),model);
 await click('[data-layout-workspace=pruefung]');
 const before=await run('document.querySelector("#room-review").innerText');
 assert.match(before,/Heizkörper kollidiert/);
 assert.equal(await disabled('review-objects'),true);
 assert.equal(await disabled('review-thermal'),true);
 assert.equal(await run('document.querySelector("[data-layout-workspace=objekte]").dataset.status'),'rot');
 assert.deepEqual(await read(),model);
 await click('[data-review-code=object-radiator-conflict]');
 assert.equal(await run('document.querySelector("[data-layout-workspace=objekte]").getAttribute("aria-pressed")'),'true');
 assert.equal(await disabled('coffset'),false);
 await run('(()=>{const e=document.getElementById("coffset");e.value="0.2";e.dispatchEvent(new Event("change",{bubbles:true}));})()');
 let corrected=await read();assert.equal(corrected.components[0].offset,.2);assert.equal(corrected.components[0].confirmed,false);assert.equal(corrected.rooms[0].review.geometry,true);
 await click('#cconfirmed');
 await click('[data-layout-workspace=pruefung]');
 const after=await read();assert.equal(after.components[0].confirmed,true);if(!after.rooms[0].review.objects)await click('#review-objects');
 assert.equal((await read()).rooms[0].review.objects,true);
 assert.equal(await disabled('review-thermal'),false);
 await click('#review-thermal');const therm=await read();assert.equal(therm.rooms[0].review.thermal,true);assert.equal(await run('document.querySelector("[data-layout-workspace=objekte]").dataset.status'),'gruen');
 await send('Page.reload');for(let i=0;i<50;i++){if(await run('!!document.querySelector("#plan [data-room]")'))break;await pause(100);}
 assert.deepEqual(await read(),therm);
 console.log('PASS real Chromium: existing collision red and no lock; explicit issue navigation, correction, confirmation, independent locks, reload.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const target=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(target)===base&&path.basename(target).startsWith("thermobuilder-room-review-"))await fs.rm(target,{recursive:true,force:true});}catch{}}
