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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-local-view-import-'));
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
 await send('Page.navigate',{url:origin+'/studio/'});await bereit('!!document.querySelector("#theme")?.onchange&&document.querySelectorAll("#room-strip button").length>0');
 const studioRetry=await run(`(()=>{const key='thermobuilder-studio-display-v1',theme=document.querySelector('#theme');theme.value='daylight';theme.dispatchEvent(new Event('change'));
 const original=Storage.prototype.setItem;let attempts=0;Storage.prototype.setItem=function(k,v){if(k===key){attempts++;if(attempts<=2)throw new DOMException('Neutral test quota','QuotaExceededError');}return original.call(this,k,v)};
 theme.value='neon';theme.dispatchEvent(new Event('change'));const failed={selected:theme.value,saved:JSON.parse(localStorage.getItem(key)).theme,visible:document.querySelector('#studio-anzeige-status').getClientRects().length,status:document.querySelector('#studio-anzeige-status').textContent};
 document.querySelector('#studio-anzeige-wiederholen').click();const persistent={saved:JSON.parse(localStorage.getItem(key)).theme,retry:!document.querySelector('#studio-anzeige-wiederholen').hidden};
 theme.dispatchEvent(new Event('change'));const retried={saved:JSON.parse(localStorage.getItem(key)).theme,retry:!document.querySelector('#studio-anzeige-wiederholen').hidden};
 theme.dispatchEvent(new Event('change'));Storage.prototype.setItem=original;return {failed,persistent,retried,attempts}})()`);
 assert.equal(studioRetry.failed.selected,'neon');assert.equal(studioRetry.failed.saved,'daylight');assert(studioRetry.failed.visible>0);assert.match(studioRetry.failed.status,/nicht gespeichert/);assert.deepEqual(studioRetry.persistent,{saved:'daylight',retry:true});assert.deepEqual(studioRetry.retried,{saved:'neon',retry:false});assert.equal(studioRetry.attempts,3);
 await send('Page.reload');await bereit('!!document.querySelector("#theme")?.onchange');assert.equal(await run('document.querySelector("#theme").value'),'neon');
 await run(`(()=>{const f=document.createElement('iframe');f.id='fresh-studio';f.src='/studio/';document.body.append(f);return true})()`);
 await bereit('!!document.querySelector("#fresh-studio").contentDocument?.querySelector("#theme")?.onchange');
 const parallel=await run(`(()=>{const key='thermobuilder-studio-display-v1',sceneA=document.querySelector('#theme'),child=document.querySelector('#fresh-studio').contentDocument,sceneB=child.querySelector('#theme'),wall=child.querySelector('#innenwand-deckkraft');sceneA.value='evening';sceneA.dispatchEvent(new Event('change'));const staleB=sceneB.value;wall.value='40';wall.dispatchEvent(new Event('change'));return {staleB,saved:JSON.parse(localStorage.getItem(key))}})()`);
 assert.equal(parallel.saved.theme,'evening');assert.equal(parallel.saved.wallOpacity,40);
 await bereit('document.querySelector("#innenwand-deckkraft").value==="40"&&document.querySelector("#fresh-studio").contentDocument.querySelector("#theme").value==="evening"');
 // Last explicit edit wins for one field; bad serialized data may not be replaced by defaults.
 const bad=await run(`(()=>{const key='thermobuilder-studio-display-v1',before=localStorage.getItem(key),theme=document.querySelector('#theme');localStorage.setItem(key,'{"invalid":true}');theme.value='daylight';theme.dispatchEvent(new Event('change'));const preserved=localStorage.getItem(key);localStorage.setItem(key,before);document.querySelector('#studio-anzeige-wiederholen').click();return {preserved,saved:JSON.parse(localStorage.getItem(key))}})()`);
 assert.equal(bad.preserved,'{"invalid":true}');assert.equal(bad.saved.theme,'daylight');assert.equal(bad.saved.wallOpacity,40);
 await send('Page.reload');await bereit('!!document.querySelector("#theme")?.onchange');assert.equal(await run('document.querySelector("#theme").value'),'daylight');assert.equal(await run('document.querySelector("#innenwand-deckkraft").value'),'40');
 console.log('PASS Studio #220 actual failed save, persistent failure, identical retry, readback and reload; #221 independent instances, storage-event synchronization, same-field last explicit edit, invalid profile preserved.');
 await send('Page.navigate',{url:origin+'/index.html'});await bereit('!!document.querySelector("#file")?.onchange');
 const load=async file=>{const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[file]});};
 await load(path.resolve(root,'docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json'));await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1"))?.rooms.length===6');
 const layoutRetry=await run(`(()=>{const key='thermobuilder-planer-ansicht-v1',snap=document.querySelector('#snap');snap.checked=false;snap.dispatchEvent(new Event('input'));snap.checked=true;snap.dispatchEvent(new Event('input'));const model=localStorage.getItem('thermoplan-project-v1'),original=Storage.prototype.setItem;let attempts=0;Storage.prototype.setItem=function(k,v){if(k===key){attempts++;if(attempts===1)throw new DOMException('Neutral test quota','QuotaExceededError')}return original.call(this,k,v)};snap.click();const failed={selected:snap.checked,saved:JSON.parse(localStorage.getItem(key)).snap,visible:document.querySelector('#planer-ansicht-status').getClientRects().length,status:document.querySelector('#planer-ansicht-status').textContent};document.querySelector('#planer-ansicht-wiederholen').click();const retried={saved:JSON.parse(localStorage.getItem(key)).snap,retry:!document.querySelector('#planer-ansicht-wiederholen').hidden,unchanged:model===localStorage.getItem('thermoplan-project-v1')};snap.dispatchEvent(new Event('input'));Storage.prototype.setItem=original;return {failed,retried,attempts}})()`);
 assert.equal(layoutRetry.failed.selected,false);assert.equal(layoutRetry.failed.saved,true);assert(layoutRetry.failed.visible>0);assert.match(layoutRetry.failed.status,/nicht gespeichert/);assert.deepEqual(layoutRetry.retried,{saved:false,retry:false,unchanged:true});assert.equal(layoutRetry.attempts,2);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.equal(await run('document.querySelector("#snap").checked'),false);
 console.log('PASS Layout #220 retry visible in Grundriss, same value after F5, model untouched.');
 const read=()=>run('JSON.parse(localStorage.getItem("thermoplan-project-v1"))'),current=()=>run('({name:JSON.parse(localStorage.getItem("thermoplan-project-v1")).name,status:document.querySelector("#status").innerText})');
 const slow=await read(),fast=await read();slow.name='Neutrales älteres Projekt';fast.name='Neutrales aktuelles Projekt';
 const fA=path.join(profile,'old-test.json'),fB=path.join(profile,'new-test.json');await fs.writeFile(fA,JSON.stringify(slow));await fs.writeFile(fB,JSON.stringify(fast));
 await run(`(()=>{const original=File.prototype.text;window.releaseOld=null;window.aRequested=false;File.prototype.text=function(){const result=original.call(this);if(this.name==='old-test.json'){window.aRequested=true;return new Promise(ok=>window.releaseOld=()=>ok(result))}return result};return true})()`);
 await load(fA);await bereit('window.aRequested&&!!window.releaseOld');await load(fB);await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name==='+JSON.stringify(fast.name));const before=await current();
 await run('window.releaseOld();true');await pause(300);assert.deepEqual(await current(),before);await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.equal((await current()).name,fast.name);
 // Invalid older read must not overwrite the successful latest status either.
 const corrupt=path.join(profile,'corrupt-test.json');await fs.writeFile(corrupt,'{invalid');
 await run(`(()=>{const original=File.prototype.text;window.releaseOld=null;window.aRequested=false;File.prototype.text=function(){const result=original.call(this);if(this.name==='corrupt-test.json'){window.aRequested=true;return new Promise(ok=>window.releaseOld=()=>ok(result))}return result};return true})()`);
 await load(corrupt);await bereit('window.aRequested');await load(fA);await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name==='+JSON.stringify(slow.name));const latest=await current();await run('window.releaseOld();true');await pause(300);assert.deepEqual(await current(),latest);
 console.log('PASS #225 actual CDP latest file choice wins across delayed read, invalid older response and reload.');
 // #197: a preceding bauteil ID must never become a valid room reference.
 const roomRefCases=JSON.parse(await fs.readFile(path.join(root,'tests/referenzfaelle/import-raumbezug.fixture'),'utf8'));
 for(const [i,{accepted,model}] of roomRefCases.entries()){
  const file=path.join(profile,'room-ref-'+i+'.json'),old=await read();model.name='Neutraler Raumbezug '+i;await fs.writeFile(file,JSON.stringify(model));await load(file);
  if(accepted){await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name==='+JSON.stringify(model.name));assert.deepEqual(await read(),model);}
  else{await bereit('document.querySelector("#status").innerText.includes("Bauteil second: Raumzuordnung")');assert.deepEqual(await read(),old);}
 }
 console.log('PASS #197 actual Layout import rejects foreign component IDs as room references in both orders; prior autosave retained.');
 // #198: the real JSON input must reject negative single-field thermal values before persistence.
 const fensterBasis=await read(),fensterVor=JSON.stringify(fensterBasis);Object.assign(fensterBasis.components[0],{glassW:.6,glassH:1,ug:2.7,uf:1.5,psi:.03});
 for(const [feld,wert] of [['ug',-1],['uf',-1],['psi',-.01]]){
  const model=JSON.parse(JSON.stringify(fensterBasis));model.components[0][feld]=wert;const file=path.join(profile,'window-'+feld+'.json');await fs.writeFile(file,JSON.stringify(model));await load(file);
  await bereit('document.querySelector("#status").innerText.includes('+JSON.stringify('Ungültiger Fensterwert '+feld)+')');assert.equal(JSON.stringify(await read()),fensterVor);
 }
 const validFensterFile=path.join(profile,'window-valid.json');await fs.writeFile(validFensterFile,JSON.stringify(fensterBasis));await load(validFensterFile);
 await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0].ug===2.7');assert.deepEqual(await read(),fensterBasis);
 console.log('PASS #198 actual Layout import refuses all three negative coefficients, valid detail window persists.');
 const big=await read();big.name='Neutraler großer Export';big.notes='';big.notes='ä'.repeat(1599990-JSON.stringify(big).length);assert.equal(JSON.stringify(big).length,1599990);assert(JSON.stringify(big,null,2).length>1600000);
 const bigfile=path.join(profile,'large-test.json');await fs.writeFile(bigfile,JSON.stringify(big));await load(bigfile);await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name==='+JSON.stringify(big.name));
 const saveFolder=path.join(profile,'downloads');await fs.mkdir(saveFolder);await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:saveFolder});
 await run('document.querySelector("#save").click();true');
 let saved;for(let i=0;i<100;i++){saved=(await fs.readdir(saveFolder)).find(p=>p.endsWith('.json'));if(saved)break;await pause(100);}assert(saved,'physical download');
 const exported=path.join(saveFolder,saved),raw=await fs.readFile(exported,'utf8');assert(raw.length<=1600000);assert.equal(JSON.stringify(JSON.parse(raw)),JSON.stringify(await read()));
 await load(exported);await bereit('document.querySelector("#status").innerText.includes("Projekt geladen")');assert.equal(JSON.stringify(await read()),JSON.stringify(big));
 const managerFolder=path.join(profile,'manager-downloads');await fs.mkdir(managerFolder);await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:managerFolder});
 await run('document.querySelector("#project-manager-open").click();document.querySelector("#project-current-export").click();true');
 let savedPaths=[];for(let i=0;i<100;i++){savedPaths=(await fs.readdir(managerFolder)).filter(p=>p.endsWith('.json'));if(savedPaths.length===1)break;await pause(100);}
 assert.equal(savedPaths.length,1);assert.equal(await fs.readFile(path.join(managerFolder,savedPaths[0]),'utf8'),raw);
 await run('document.querySelector("#project-manager-close").click();true');
 const tooBig={...big,notes:big.notes+'x'.repeat(20)};const tooBigFile=path.join(profile,'too-large.json');await fs.writeFile(tooBigFile,JSON.stringify(tooBig));await load(tooBigFile);await bereit('document.querySelector("#status").innerText.includes("Import fehlgeschlagen")');assert.equal(JSON.stringify(await read()),JSON.stringify(big));
 console.log('PASS #226 actual physical Unicode file export/import at compact limit, both export controls exact, over-limit rejected:',raw.length);
 assert.deepEqual(errors,[]);
}finally{ws?.close();child.kill();server.close();await pause(500);try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-local-view-import-'))await fs.rm(real,{recursive:true,force:true});}catch{}}
