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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-import-pruefbericht-'));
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


 await send('Page.navigate',{url:origin+'/studio/index.html'});await bereit('!!document.querySelector("#model-file")?.onchange');
 const fixture={format:'neonplan3d',version:1,building:{version:1,floors:[{id:'floor',name:'Neutraler Import',height:2.5,rooms:[{id:'room',name:'Neutraler Raum',points:[[0,0],[4,0],[4,3],[0,3]],wall_thickness:[.135,.135,.135,.135],ceiling_height:2.5}],openings:Array.from({length:205},(_,i)=>({id:'invalid-'+i,room_id:'room',edge:999,offset:2,type:'window',width:1,height:1.1,sill:1})),walls:[],furniture:[],placements:[],outdoor:[]}]}};
 const source=path.join(profile,'neutral.json');await fs.writeFile(source,JSON.stringify(fixture));
 const load=async file=>{const doc=await send('DOM.getDocument'),q=await send('DOM.querySelector',{nodeId:doc.root.nodeId,selector:'#model-file'});await send('DOM.setFileInputFiles',{nodeId:q.nodeId,files:[file]});};
 await load(source);await bereit('document.querySelector("#import-dialog").open&&!document.querySelector("#confirm-import").disabled');
 assert.match(await run('document.querySelector("#import-summary").textContent'),/205 nicht übernommene Objekte/);
 assert.equal(await run('document.querySelector("#import-notes").children.length'),207);
 assert.equal(await run('document.querySelector("#export-import-report").hidden'),false);
 const downloads=path.join(profile,'downloads');await fs.mkdir(downloads);await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:downloads});
 await run('document.querySelector("#export-import-report").click();true');
 const datei=async predicate=>{for(let i=0;i<100;i++){const f=(await fs.readdir(downloads)).find(predicate);if(f)return path.join(downloads,f);await pause(100);}throw Error('Missing download');};
 const full=JSON.parse(await fs.readFile(await datei(n=>n.includes('Importbericht')&&n.endsWith('.json')),'utf8'));
 assert.equal(full.floorName,'Neutraler Import');assert.equal(full.issues.length,207);assert.equal(full.issues.filter(i=>i.severity==='error').length,205);assert.match(full.gespeicherteZusammenfassung.message,/6 Konflikte/);
 await run('document.querySelector("#confirm-import").click();true');await bereit('!document.querySelector("#import-dialog").open');
 await run('document.querySelector("#import-report").click();true');await bereit('document.querySelector("#import-dialog").open');
 assert.equal(await run('document.querySelector("#export-import-report").hidden'),true);
 assert.match(await run('document.querySelector("#import-notes [data-issue-id=import-issue-summary]").textContent'),/Konflikt.*6 Konflikte.*6 offene Prüfpunkte/);
 await run('document.querySelector("#close-import").click();document.querySelector("#export-model").click();true');
 const modelFile=await datei(n=>!n.includes('Importbericht')&&n.endsWith('.json'));const imported=JSON.parse(await fs.readFile(modelFile,'utf8'));
 assert.deepEqual(imported.geometryImportIssues.at(-1),full.gespeicherteZusammenfassung);
 await load(modelFile);await bereit('document.querySelector("#status").textContent.includes("Geometrieimport geladen")');await run('document.querySelector("#import-report").click();true');
 await bereit('document.querySelector("#import-dialog").open');assert.match(await run('document.querySelector("#import-summary").textContent'),/200 offene Prüfpunkte/);
 assert.match(await run('document.querySelector("#import-notes [data-issue-id=import-issue-summary]").textContent'),/6 offene Prüfpunkte/);
 assert.deepEqual(errors,[]);
 console.log('PASS #201 actual NeoPlan file input, full report download, persistent error summary, native file export and import with all open checks represented.');
}finally{ws?.close();child.kill();server.close();await pause(500);try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-import-pruefbericht-'))await fs.rm(real,{recursive:true,force:true});}catch{}}
