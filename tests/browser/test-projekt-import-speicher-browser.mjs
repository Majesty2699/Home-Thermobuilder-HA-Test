import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {serveStudio} from '../../studio/serve.mjs';
const root=path.resolve('.');
const server=http.createServer(async(req,res)=>{
 if(req.url==='/index.html'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(await fs.readFile(path.join(root,'index.html')));}
 if(await serveStudio(req,res,new URL(req.url,'http://127.0.0.1').pathname,root))return;
 res.writeHead(404);res.end();
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-projekt-import-speicher-'));
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--disable-webgl','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let p='';for(let i=0;i<100;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let n=0;const waiting=new Map(),errors=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);if(b){waiting.delete(a.id);clearTimeout(b.timer);a.error?b.no(Error(a.error.message)):b.ok(a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);if(a.method==='Page.javascriptDialogOpening')void send('Page.handleJavaScriptDialog',{accept:true});});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout: '+method));},20000);waiting.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const bereit=async bedingung=>{for(let i=0;i<100;i++){try{if(await run(bedingung))return;}catch(e){if(!/context|frame|navigat/i.test(e.message))throw e;}await pause(100);}throw Error('Readiness timeout: '+bedingung);};
 await send('Page.enable');await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});

 await send('Page.navigate',{url:origin+'/index.html'});await bereit('!!document.querySelector("#file")?.onchange');
 const key='thermoplan-project-v1',read=()=>run('JSON.parse(localStorage.getItem('+JSON.stringify(key)+'))'),waitName=name=>bereit('JSON.parse(localStorage.getItem('+JSON.stringify(key)+'))?.name==='+JSON.stringify(name));
 const load=async file=>{const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[file]});};
 const base=JSON.parse(await fs.readFile(path.join(root,'tests/referenzfaelle/import-raumbezug.fixture'),'utf8'))[0].model;
 base.components.push({id:'neutral-radiator',room:'demo',wall:'s0',type:'radiator',offset:1,width:1,height:.6,sill:.1,qn:1000,n:1.3,u:0,confirmed:false});
 const A={...base,name:'Neutraler Plan A'},B={...base,name:'Neutraler Plan B'},fA=path.join(profile,'plan-a.json'),fB=path.join(profile,'plan-b.json');
 await fs.writeFile(fA,JSON.stringify(A));await fs.writeFile(fB,JSON.stringify(B));await load(fA);await waitName(A.name);
 // Invalid explicitly supplied heater depth/center offset must not replace the active saved project.
 for(const [field,value,message] of [['visualDepth',2.5,'Bautiefe'],['visualWallOffset',.7,'Mittelpunktabstand']]){
  const invalid=structuredClone(B);invalid.components.at(-1)[field]=value;
  const file=path.join(profile,'plan-invalid-'+field+'.json');await fs.writeFile(file,JSON.stringify(invalid));await load(file);
  await bereit('document.querySelector("#status").innerText.includes('+JSON.stringify(message)+')');assert.deepEqual(await read(),A);
 }
 const valid=structuredClone(B);valid.components.at(-1).visualDepth=.105;valid.components.at(-1).visualWallOffset=.3;
 const validFile=path.join(profile,'plan-body-valid.json');await fs.writeFile(validFile,JSON.stringify(valid));await load(validFile);await waitName(B.name);
 assert.deepEqual(await read(),valid);await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),valid);
 await load(fA);await waitName(A.name);
 console.log('PASS #200 actual file input rejects invalid explicit heater geometry, preserves prior project and persists exact valid body.');

 const failActive=()=>run(`(()=>{const original=Storage.prototype.setItem;window.activeAttempts=0;window.restoreActiveWrite=()=>Storage.prototype.setItem=original;Storage.prototype.setItem=function(k,v){if(k===${JSON.stringify(key)}){window.activeAttempts++;throw new DOMException('Neutral test quota','QuotaExceededError');}return original.call(this,k,v)};return true})()`);
 const waitDraft=()=>bereit('document.querySelector("#status").innerText.includes("Autosave nicht bestätigt")');
 await failActive();await load(fB);await waitDraft();
 assert.deepEqual(await read(),A);assert.equal(await run('window.activeAttempts'),1);
 assert.equal(await run('document.querySelector("#storage-retry").hidden'),false);
 assert.match(await run('document.querySelector("#storage-warning").innerText'),/Entwurf nicht dauerhaft bestätigt/);
 const journal=()=>run('JSON.parse(localStorage.getItem('+JSON.stringify(key+'-recovery-v1')+')).items');
 assert.ok((await journal()).some(row=>row.kind==='switch'&&row.project.name===A.name));
 // The physical file export contains the working draft B, not the last stored A.
 const saveFolder=path.join(profile,'downloads');await fs.mkdir(saveFolder);await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:saveFolder});await run('document.querySelector("#save").click();true');
 let saved;for(let i=0;i<100;i++){saved=(await fs.readdir(saveFolder)).find(p=>p.endsWith('.json'));if(saved)break;await pause(100);}assert.ok(saved);assert.deepEqual(JSON.parse(await fs.readFile(path.join(saveFolder,saved),'utf8')),B);
 // Reload before a successful retry must restore the prior confirmed plan A.
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),A);
 await failActive();await load(fB);await waitDraft();await run('document.querySelector("#storage-retry").click();true');assert.equal(await run('window.activeAttempts'),2);assert.deepEqual(await read(),A);assert.equal(await run('document.querySelector("#storage-retry").hidden'),false);
 await run('window.restoreActiveWrite();document.querySelector("#storage-retry").click();true');await waitName(B.name);assert.equal(await run('document.querySelector("#storage-retry").hidden'),true);assert.match(await run('document.querySelector("#status").innerText'),/gespeichert und bestätigt/);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),B);
 // A restoration from a protected pre-switch checkpoint has the same save/ACK contract.
 const checkpoint=(await journal()).find(row=>row.kind==='switch'&&row.project.name===A.name);assert.ok(checkpoint);
 await failActive();await run('document.querySelector("#project-manager-open").click();document.querySelector('+JSON.stringify('[data-project-restore="'+checkpoint.id+'"]')+').click();true');
 await bereit('document.querySelector("#project-manager-info").innerText.includes("Autosave nicht bestätigt")');assert.deepEqual(await read(),B);assert.equal(await run('document.querySelector("#project-storage-retry").hidden'),false);
 await run('window.restoreActiveWrite();document.querySelector("#project-storage-retry").click();true');await waitName(A.name);assert.match(await run('document.querySelector("#project-manager-info").innerText'),/gespeichert und bestätigt/);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),A);
 console.log('PASS #222 actual file import and checkpoint restoration: protected prior project, explicit unconfirmed draft, physical JSON export, persistent-failure retry, confirmed retry and reload.');
 // #224: explicit camera presets use the same persistent side as the direct selector.
 const viewKey='thermobuilder-planer-ansicht-v1',viewRead=()=>run('JSON.parse(localStorage.getItem('+JSON.stringify(viewKey)+'))');
 const select=async(id,value)=>run('(()=>{const e=document.querySelector('+JSON.stringify('#'+id)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
 const vorAnsicht=JSON.stringify(await read());await select('side-view','outside');await select('side-view','inside');assert.equal((await viewRead()).side,'inside');
 await select('camera-preset','outside');await bereit('document.querySelector("#iso-title").textContent.includes("Außenansicht")');assert.equal((await viewRead()).side,'outside');
 await run('document.querySelector("#fit").click();true');assert.equal((await viewRead()).side,'outside');
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.equal(await run('document.querySelector("#side-view").value'),'outside');
 // Focus on radiator changes only effective side (inside), not the user preference.
 await run('document.querySelector("#plan [data-comp=neutral-radiator]").dispatchEvent(new MouseEvent("click",{bubbles:true}));true');
 await bereit('document.querySelector("#side-view").value==="inside"');assert.equal((await viewRead()).side,'outside');
 // Real keyboard shortcut selects preferred side explicitly, even if the temporary side already matches.
 await run('document.activeElement?.blur();true');await send('Input.dispatchKeyEvent',{type:'keyDown',key:'1',code:'Digit1',text:'1'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'1',code:'Digit1'});assert.equal((await viewRead()).side,'inside');
 await select('camera-preset','outside');assert.equal((await viewRead()).side,'outside');const beforeNorth=await viewRead();await select('camera-preset','north');assert.deepEqual(await viewRead(),beforeNorth);
 await select('camera-preset','top');assert.equal((await viewRead()).side,'inside');await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.equal(await run('document.querySelector("#side-view").value'),'inside');
 // Existing wanted/confirmed status is preserved on a preset-induced write failure.
 await run(`(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===${JSON.stringify(viewKey)})throw new DOMException('Neutral test quota','QuotaExceededError');return original.call(this,k,v)};window.restoreViewWrite=()=>Storage.prototype.setItem=original;return true})()`);
 await select('camera-preset','outside');assert.equal(await run('document.querySelector("#side-view").value'),'outside');assert.equal((await viewRead()).side,'inside');assert.match(await run('document.querySelector("#planer-ansicht-status").textContent'),/nicht gespeichert/);
 await run('window.restoreViewWrite();document.querySelector("#planer-ansicht-wiederholen").click();true');assert.equal((await viewRead()).side,'outside');await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.equal(await run('document.querySelector("#side-view").value'),'outside');assert.equal(JSON.stringify(await read()),vorAnsicht);
 console.log('PASS #224 local camera preset, fit, keyboard, top view, failed write/retry/reload; temporary radiator focus and cardinal camera preserve preference, model untouched.');

 // #202: save an outside-reference room template, reload it, and insert into a legacy project.
 const aussenQuelle={...structuredClone(A),name:'Neutraler Vorlagenraum',version:11,components:[]};
 Object.assign(aussenQuelle.rooms[0],{ceilRef:'outside',floorRef:'outside',ceilU:1,floorU:1,ceilT:20,floorT:20});
 const aussenDatei=path.join(profile,'plan-aussenreferenz.json');await fs.writeFile(aussenDatei,JSON.stringify(aussenQuelle));await load(aussenDatei);await waitName(aussenQuelle.name);
 await run('document.querySelector("[data-layout-workspace=grundriss]").click();document.querySelector("#roomlist [data-id=demo]").click();true');
 await bereit('!!document.querySelector("#template-name")&&!document.querySelector("#layout-templates-area").hidden');
 await run('document.querySelector("#template-name").value="Neutrale Außenreferenz";document.querySelector("#template-save").click();true');
 const storedTemplates=await run('JSON.parse(localStorage.getItem("thermobuilder-templates-v11"))');assert.equal(storedTemplates.length,1);assert.equal(storedTemplates[0].room.ceilRef,'outside');assert.equal(storedTemplates[0].room.floorRef,'outside');
 const legacy={...structuredClone(A),name:'Neutraler leerer Altplan',rooms:[],components:[]};
 const altDatei=path.join(profile,'plan-legacy.json');await fs.writeFile(altDatei,JSON.stringify(legacy));await load(altDatei);await waitName(legacy.name);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');await run('document.querySelector("[data-layout-workspace=grundriss]").click();true');
 const einfuegen='[data-template-insert="'+storedTemplates[0].id+'"]';await bereit('!!document.querySelector('+JSON.stringify(einfuegen)+')');await run('document.querySelector('+JSON.stringify(einfuegen)+').click();true');
 await bereit('document.querySelector("#format-migration-dialog")?.open');assert.match(await run('document.querySelector("#format-migration-text").textContent'),/Projektformat 1 → 11/);assert.deepEqual(await read(),legacy);
 await run('document.querySelector("#format-migration-cancel").click();true');assert.deepEqual(await read(),legacy);
 await run('document.querySelector('+JSON.stringify(einfuegen)+').click();true');await bereit('document.querySelector("#format-migration-dialog")?.open');await run('document.querySelector("#format-migration-accept").click();true');
 await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1"))?.version===11');const neuerPlan=await read();assert.equal(neuerPlan.rooms.length,1);assert.equal(neuerPlan.rooms[0].ceilRef,'outside');assert.equal(neuerPlan.rooms[0].floorRef,'outside');assert.equal(neuerPlan.rooms[0].confirmed,false);assert.equal(neuerPlan.rooms[0].review,undefined);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),neuerPlan);
 console.log('PASS #202 actual Layout template save, reload, legacy insert with explicit migration cancellation/confirmation, persistent outside references and unconfirmed room.');
 assert.deepEqual(errors,[]);
}finally{ws?.close();child.kill();server.close();await pause(500);try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-projekt-import-speicher-'))await fs.rm(real,{recursive:true,force:true});}catch{}}
