import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-wall-distribution-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false});await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});
 for(let i=0;i<40;i++){if(await run('!!document.querySelector("#iso svg, #iso [data-room]")'))break;await pause(100);}
 const model=JSON.parse(await run('JSON.stringify(Core.initial())'));model.rooms[0].rects=[[0,0,10,4]];model.rooms[0].h=2.8;
 const part=(id,type,offset,width,sill,height)=>({id,room:'demo',wall:'n0',type,offset,width,sill,height,u:1.3,qn:type==='radiator'?1000:0,n:1.3,confirmed:true});
 model.components=[part('win-a','window',.5,2,.8,1.3),part('rad-a','radiator',.9,1.2,.1,.6),part('win-b','window',5,2,.8,1.3),part('rad-b','radiator',5.4,1.2,.1,.6)];
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(model))+')');await send('Page.reload');
 for(let i=0;i<80;i++){if(await run('!!document.querySelector("#plan [data-comp=win-a]")'))break;await pause(100);}
 await run('document.querySelector("#plan [data-comp=win-a]").dispatchEvent(new MouseEvent("click",{bubbles:true}))');
 assert.ok(await run('!!document.getElementById("distribution-equal")&&!!document.getElementById("centercomp")'));
 const read=()=>run('JSON.parse(localStorage.getItem("thermoplan-project-v1"))'),offsets=async()=> (await read()).components.map(c=>c.offset);
 const old=await offsets();assert.deepEqual(old,[.5,.9,5,5.4]);
 await run('document.getElementById("distribution-equal").click()');assert.deepEqual(await offsets(),[2,2.4,6,6.4]);
 await run('document.getElementById("undo").click()');assert.deepEqual(await offsets(),old);
 await run('document.getElementById("distribution-margin").value="100";document.getElementById("distribution-symmetric").click()');assert.deepEqual(await offsets(),[1,1.4,7,7.4]);
 await run('document.getElementById("undo").click()');assert.deepEqual(await offsets(),old);
 await run('document.getElementById("opening-spacing-gap").value="79";document.getElementById("opening-spacing-apply").click()');assert.deepEqual(await offsets(),[2.605,.9,5.395,5.4]);await run('document.getElementById("undo").click()');assert.deepEqual(await offsets(),old);
 // Existing center control still wired after our appended section.
 await run('document.getElementById("centercomp").click()');
 assert.match(await run('document.getElementById("status").textContent'),/Bauteilgruppe|zentriert|überlappen/);
 console.log('PASS actual Chromium selected window inspector: distribution controls, fixed margin, atomic undo and existing handlers.');
 // Read-only contact inspection and exact opposing opening route in the real Layout UI.
 const contactModel=await run(`(()=>{const m=Core.initial(),r=m.rooms[0];r.rects=[[0,0,10,4]];r.h=2.8;const n=Core.freshRoom('Neutraler Gegenraum',0,-3,4,3);n.id='neutral-neighbor';n.h=2.4;m.rooms.push(n);m.components.push({id:'neutral-door',room:n.id,wall:'s0',type:'door',offset:.2,width:.8,height:2,sill:0,u:2});localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
 await send('Page.reload');for(let i=0;i<80;i++){try{if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;}catch{}await pause(100);}
 await run('document.querySelector("#plan [data-comp=demo-window]").dispatchEvent(new MouseEvent("click",{bubbles:true}))');await run('document.getElementById("backwall").click()');
 await run('document.querySelector("[data-layout-workspace=grundriss]").click()');const area=await run('document.getElementById("wand-kontakt-uebersicht").innerText');assert.match(area,/Brutto-Wandfläche: 28,00 m²/);assert.match(area,/Geometrisch zugeordnet: 9,60 m²/);assert.match(area,/Nicht zugeordnet: 18,40 m²/);assert.ok(await run('document.getElementById("wand-kontakt-uebersicht").getClientRects().length>0'));
 await run('document.querySelector("[data-layout-workspace=objekte]").click()');assert.ok(await run('document.querySelector("[data-gegenwand-objekt]").getClientRects().length>0'));assert.match(await run('document.querySelector("[data-gegenwand-objekt]").textContent'),/Neutraler Gegenraum · Tür/);await run('document.querySelector("[data-gegenwand-objekt]").click()');assert.match(await run('document.querySelector("#inspector .inspector-title").textContent'),/Tür/);assert.equal(await run('document.getElementById("cwall").value'),'s0');assert.deepEqual(await read(),contactModel);console.log('PASS read-only wall contact area, opposing door selected in original room, no model persistence change.');

 // Existing mixed contact: direct editor preview and explicit residual reference,
 // no modification until apply, no physical dimension or object loss, one undo.
 const mixed=await run('(()=>{const m=Core.initial(),r=m.rooms[0];m.version=12;delete r.rects;r.points=[[0,0],[4,0],[4,3],[0,3]];const n=Core.freshRoom("Neutraler Nachbar",0,-2.2,1.3,2);n.id="neutral-contact";n.confirmed=true;n.review={geometry:true,objects:false,thermal:false};m.rooms.push(n);for(const q of m.rooms)for(const w of Core.geometry(q).walls)q.walls[w.id]={u:1.2,boundary:"outside",neighborT:20,thickness:.2};m.components=[{id:"mixed-window",room:r.id,wall:"p0",type:"window",offset:2,width:1,height:1,sill:1,u:1.1,confirmed:true}];localStorage.setItem("thermoplan-project-v1",JSON.stringify(m));return m;})()');
 await send('Page.reload');for(let i=0;i<80;i++){try{if(await run('!!document.querySelector("#plan [data-comp=mixed-window]")'))break;}catch{}await pause(100);}
 await run('document.querySelector("#plan [data-comp=mixed-window]").dispatchEvent(new MouseEvent("click",{bubbles:true}));document.getElementById("backwall").click();document.querySelector("[data-layout-workspace=thermo]").click();true');
 assert.equal(await run('document.getElementById("kontakt-teilung").checkVisibility()'),false,"Kontaktteilung ist eine Geometrieaktion, nicht Thermo");
 await run('document.querySelector("[data-layout-workspace=grundriss]").click()');
 assert.ok(await run('document.getElementById("kontakt-teilung").checkVisibility()'));assert.match(await run('document.getElementById("kontakt-teilung").parentElement.innerText'),/1,30 m.*Neutraler Nachbar/s);assert.match(await run('document.getElementById("kontakt-teilung").parentElement.innerText'),/2,70 m.*Restwand/s);
 assert.deepEqual(await read(),mixed);
 await run('document.getElementById("kontakt-rest-grenze").value="neighbor";document.getElementById("kontakt-teilung").click();true');
 const nachher=await read();assert.equal(nachher.rooms[0].points.length,5,await run('document.getElementById("status").textContent'));assert.equal(nachher.rooms[0].walls.p1.boundary,'neighbor');assert.equal(nachher.components[0].offset,.7);assert.equal(nachher.components[0].confirmed,true);assert.deepEqual(nachher.rooms[1],mixed.rooms[1]);
 await run('document.getElementById("undo").click();true');assert.deepEqual(await read(),mixed);
 console.log('PASS real Chromium contact split preview, 1.30m / 2.70m, explicit reference, protected neighbor and undo.');

}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const target=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(target)===base&&path.basename(target).startsWith("thermobuilder-wall-distribution-"))await fs.rm(target,{recursive:true,force:true});}catch{}}
