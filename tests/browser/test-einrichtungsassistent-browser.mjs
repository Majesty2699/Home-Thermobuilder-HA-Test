import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-einrichtung-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0,dialogAntwort=true;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}else if(a.method==='Page.javascriptDialogOpening')send('Page.handleJavaScriptDialog',{accept:dialogAntwort});});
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

 const stufen=()=>run('Array.from(document.querySelectorAll("#layout-workspaces [data-layout-workspace]")).map(b=>({id:b.dataset.layoutWorkspace,status:b.dataset.status,pressed:b.getAttribute("aria-pressed"),current:b.getAttribute("aria-current"),text:b.textContent}))');
 assert.deepEqual((await stufen()).map(x=>x.id),['gebaeude','grundriss','objekte','thermo','ha','pruefung']);
 assert.equal(await run('document.querySelectorAll("#einrichtungsassistent [data-einrichtung-schritt]").length'),0);
 assert.equal((await stufen()).filter(x=>x.pressed==='true').length,1);
 assert.ok((await stufen()).every(x=>['gruen','gelb','rot'].includes(x.status)&&/Abgeschlossen|Offen|Widerspruch/.test(x.text)));
 await send('Page.bringToFront');await run('document.querySelector("[data-layout-workspace=gebaeude]").focus();true');assert.equal(await run('document.activeElement?.dataset?.layoutWorkspace'),'gebaeude');
 await send('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});await send('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32,nativeVirtualKeyCode:32});await pause(100);
 assert.equal((await stufen()).find(x=>x.id==='gebaeude').pressed,'true');
 assert.equal(await run('document.querySelector("#nord-ausrichtung").getClientRects().length>0'),true);
 await clickRaw('[data-layout-workspace=grundriss]');assert.equal(await run('document.querySelector("#nord-ausrichtung").getClientRects().length'),0);
 console.log('PASS six primary buttons only, accessible active/status text, keyboard navigation and building scope.');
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
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await run('document.getElementById("einrichtung-start").click();true');assert.ok(await run('(()=>{const e=document.getElementById("einrichtungsassistent"),n=document.getElementById("layout-workspaces");return e.scrollWidth<=e.clientWidth+2&&n.scrollWidth<=n.clientWidth+2;})()'));
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 const touch=await run('(()=>{const e=document.querySelector("[data-layout-workspace=ha]");e.scrollIntoView({block:"center"});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2};})()');
 await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touch]});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await pause(100);
 assert.equal((await stufen()).find(x=>x.id==='ha').pressed,'true');assert.deepEqual(await read(),modell);
 await send('Emulation.setTouchEmulationEnabled',{enabled:false});
 await send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});
 await run('document.querySelectorAll("[data-einrichtung-schritt]")[0].click();true');assert.equal(await run('document.getElementById("einrichtung-neu").hidden'),false);
 await clickRaw('#einrichtung-neu');assert.equal(await run('document.getElementById("project-manager-dialog").open'),true);await run('document.getElementById("project-neu-name").value="Neutral leer";true');
 dialogAntwort=false;await clickRaw('#project-neu');assert.deepEqual(await read(),modell);assert.equal(await run('document.getElementById("project-manager-dialog").open'),true);
 dialogAntwort=true;await clickRaw('#project-neu');const leer=await read();assert.equal(leer.name,'Neutral leer');assert.equal(leer.version,12);assert.equal(leer.rooms.length,0);assert.equal(leer.components.length,0);assert.equal(await run('Core.calc(JSON.parse(localStorage.getItem("thermoplan-project-v1"))).total'),null);
 assert.equal(await run('!document.getElementById("project-manager-dialog").open'),true);await clickRaw('#undo');assert.deepEqual(await read(),modell);
 console.log('PASS real UI blank-project confirmation, cancellation, protected switch, empty model and exact Undo.');
 const dom=await send('DOM.getDocument'),dateiKnoten=await send('DOM.querySelector',{nodeId:dom.root.nodeId,selector:'#file'});
 assert.ok(dateiKnoten.nodeId);await send('DOM.setFileInputFiles',{nodeId:dateiKnoten.nodeId,files:[path.resolve('docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json')]});
 for(let i=0;i<60;i++){try{if((await read()).rooms.length===6)break;}catch{}await pause(100);}
 const uebung=await read();assert.equal(uebung.version,12);assert.equal(uebung.rooms.length,6);assert.ok(uebung.rooms.every(r=>!r.confirmed&&!r.review.geometry&&!r.review.objects&&!r.review.thermal));
 assert.equal(await run('Core.calc(JSON.parse(localStorage.getItem("thermoplan-project-v1"))).total'),null);
 if(await run('document.getElementById("einrichtungsassistent").hidden'))await clickRaw('#einrichtung-start');
 await run('document.querySelectorAll("[data-einrichtung-schritt]")[1].click();true');assert.match(await run('document.getElementById("einrichtung-status").textContent'),/0 von 6/);
 await clickRaw('#einrichtung-pruefpunkt-oeffnen');assert.equal(await run('document.querySelector("[data-layout-workspace=grundriss]").getAttribute("aria-pressed")'),'true');assert.deepEqual(await read(),uebung);
 console.log('PASS actual example-house file import, open six-room setup, guided exact field and no synthetic heat release.');
 // Test fixture with real complete values, but one deliberately open object lock.
 const freigabeFixture=await run(`(()=>{const m=JSON.parse(localStorage.getItem('thermoplan-project-v1'));for(const r of m.rooms){r.confirmed=true;r.review={geometry:true,objects:true,thermal:true};}for(const c of m.components){c.confirmed=true;if(c.type==='radiator')c.radiatorNominalConfirmed=true;}m.rooms[0].review.objects=false;localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){try{if(await run('!!document.querySelector("#plan [data-room]")'))break;}catch{}await pause(100);}
 await clickRaw('#einrichtung-start');assert.match(await run('document.getElementById("einrichtung-schritt").textContent'),/Prüfung/);assert.equal(await run('document.getElementById("einrichtung-pruefpunkt-oeffnen").textContent'),'Zur Freigabe');
 await clickRaw('#einrichtung-pruefpunkt-oeffnen');assert.equal(await run('document.querySelector("[data-layout-workspace=pruefung]").getAttribute("aria-pressed")'),'true');assert.equal(await run('document.getElementById("review-objects").disabled'),false);assert.deepEqual(await read(),freigabeFixture);
 assert.equal((await stufen()).find(x=>x.id==='grundriss').status,'gruen');assert.equal((await stufen()).find(x=>x.id==='objekte').status,'gelb');assert.equal((await stufen()).find(x=>x.id==='thermo').status,'gelb');
 await clickRaw('#review-objects');assert.equal((await read()).rooms[0].review.objects,true);assert.match(await run('document.getElementById("einrichtung-status").textContent'),/6 von 6/);assert.equal(await run('document.getElementById("einrichtung-pruefpunkt-oeffnen").hidden'),true);
 assert.ok((await stufen()).every(x=>x.status==='gruen'),'all fully reviewed example stages green including optional standalone HA');
 const fertig=await read();await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){try{const q=await stufen();if(q.length===6&&q.every(x=>x.status==='gruen'))break;}catch{}await pause(100);}
 assert.ok((await stufen()).every(x=>x.status==='gruen'),JSON.stringify(await stufen()));assert.deepEqual(await read(),fertig);
 const conflict=await run(`(()=>{const m=JSON.parse(localStorage.getItem('thermoplan-project-v1'));const c=m.components.find(c=>c.type==='radiator');m.components.push({...c,id:'neutral-collision-test'});localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){try{if((await stufen()).find(x=>x.id==='objekte')?.status==='rot')break;}catch{}await pause(100);}
 assert.equal((await stufen()).find(x=>x.id==='objekte').status,'rot');assert.equal((await stufen()).find(x=>x.id==='pruefung').status,'rot');assert.equal((await stufen()).find(x=>x.id==='grundriss').status,'gruen');assert.deepEqual(await read(),conflict);
 console.log('PASS confirmed physical conflict is red, upstream remains green, colors re-derived after reload.');
 console.log('PASS actual UI guides pending review lock, navigation alone changes no data, explicit confirmation completes exercise.');
 console.log('PASS real UI setup workflow: progress, optional HA, navigation, no model writes, mobile wrapping.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-einrichtung-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
