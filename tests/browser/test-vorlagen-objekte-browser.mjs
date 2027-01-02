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
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-vorlagen-'));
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

 const click=selector=>run('document.querySelector('+JSON.stringify(selector)+').click();true');
 const workspace=mode=>click('[data-layout-workspace='+mode+']');
 const selectComponent=async(id,label='Heizkörper')=>{await workspace('objekte');await click('#roomlist [data-id=demo]');await click('[data-compid="'+id+'"]');await workspace('grundriss');await bereit('!document.querySelector("#layout-templates-area").classList.contains("layout-ausgeblendet")&&document.querySelector("#templates").innerText.includes('+JSON.stringify("Auswahl: "+label)+')');};
 const modelFromCore=()=>run('Core.initial()');
 const importModel=async model=>{const file=path.join(profile,'plan.json');await fs.writeFile(file,JSON.stringify(model));await load(file);await waitName(model.name);await bereit('!!document.querySelector("#roomlist [data-id=demo]")');};
 const quelle=await modelFromCore();quelle.name='Neutrale Heizkörpervorlage';quelle.version=4;quelle.components=quelle.components.filter(c=>c.type==='radiator');
 const radiator=quelle.components[0];Object.assign(radiator,{radiatorKind:'22',visualDepth:.105,visualWallOffset:.22,thermostatMount:{side:'right',level:'bottom',axis:'room'},confirmed:true,radiatorNominalConfirmed:true});
 await importModel(quelle);await selectComponent(radiator.id);
 await run('document.querySelector("#template-name").value="Neutrale Vorlage";document.querySelector("#template-save").click();true');
 const gespeicherte=await run('JSON.parse(localStorage.getItem("thermobuilder-templates-v1"))');assert.equal(gespeicherte.length,1);const vorlage=gespeicherte[0];
 for(const feld of ['radiatorKind','visualDepth','visualWallOffset','thermostatMount'])assert.deepEqual(vorlage.component[feld],radiator[feld],feld);
 await click('#template-duplicate');await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components.length===2');
 let kopie=(await read()).components.at(-1);for(const feld of ['radiatorKind','visualDepth','visualWallOffset','thermostatMount'])assert.deepEqual(kopie[feld],radiator[feld],feld);
 assert.equal(kopie.confirmed,false);assert.equal(kopie.radiatorNominalConfirmed,undefined);assert.notEqual(kopie.id,radiator.id);
 await click('#undo');await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components.length===1');
 await selectComponent(radiator.id);await click('#template-mirror');await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components.length===2');
 kopie=(await read()).components.at(-1);assert.deepEqual(kopie.thermostatMount,{side:'left',level:'bottom',axis:'room'});assert.equal(kopie.visualDepth,.105);assert.equal(kopie.visualWallOffset,.22);assert.deepEqual((await read()).components[0],radiator);
 const final=await read();await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),final);
 console.log('PASS #134 actual browser saves template, duplicates and mirrors radiator physical geometry, leaves source unchanged, reload persists.');

 // #135 Window template is allowed across a full-length radiator's wall projection.
 const fensterQuelle=await modelFromCore();fensterQuelle.name='Neutrale Fenstervorlage';fensterQuelle.components=fensterQuelle.components.filter(c=>c.type==='window');
 Object.assign(fensterQuelle.components[0],{offset:1,width:1,height:1.2,sill:.2});
 await importModel(fensterQuelle);await selectComponent('demo-window','Fenster');
 await run('document.querySelector("#template-name").value="Neutrales Fenster";document.querySelector("#template-save").click();true');
 const fensterVorlage=(await run('JSON.parse(localStorage.getItem("thermobuilder-templates-v1"))')).find(t=>t.name==='Neutrales Fenster');assert.ok(fensterVorlage);
 const ziel=await modelFromCore();ziel.name='Neutraler Zielraum';ziel.components=ziel.components.filter(c=>c.type==='radiator');Object.assign(ziel.components[0],{offset:0,width:4,sill:.1,height:.6});
 await importModel(ziel);await workspace('grundriss');await click('#roomlist [data-id=demo]');await click('[data-wid="n0"]');await click('[data-template-insert="'+fensterVorlage.id+'"]');
 await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components.length===2');
 let eingefuegt=await read();assert.equal(eingefuegt.components[1].offset,1);assert.equal(eingefuegt.components[1].type,'window');assert.deepEqual(eingefuegt.components[0],ziel.components[0]);
 assert.equal(await run('(()=>{const m=JSON.parse(localStorage.getItem("thermoplan-project-v1"));return Core.roomObjectIssues(m,m.rooms[0]).filter(i=>i.code.endsWith("-conflict")).length;})()'),0);
 // A genuinely occupied opening plane must still reject with no changes.
 const belegt=structuredClone(ziel);belegt.name='Neutraler belegter Zielraum';belegt.components=[{...fensterQuelle.components[0],offset:0,width:4}];
 await importModel(belegt);await workspace('grundriss');await click('#roomlist [data-id=demo]');await click('[data-wid="n0"]');await click('[data-template-insert="'+fensterVorlage.id+'"]');
 await bereit('document.querySelector("#status").innerText.includes("Kein freier Platz")');assert.deepEqual(await read(),belegt);
 console.log('PASS #135 actual saved template insertion within radiator depth plane, true window collision rejected without mutation.');

 // #136: a measured millimetre gap is not rounded even with a 5 cm drag grid.
 const mass=structuredClone(belegt);mass.name='Neutraler Millimeterraum';mass.rooms[0].rects=[[0,0,3,3]];
 mass.components=[{...fensterQuelle.components[0],id:'neutral-left',offset:0,width:.103},{...fensterQuelle.components[0],id:'neutral-right',offset:1.103,width:1.897}];
 await importModel(mass);await workspace('grundriss');await run('const g=document.querySelector("#grid-mode");g.value="grid";g.dispatchEvent(new Event("change"));const cm=document.querySelector("#grid-cm");cm.value="5";cm.dispatchEvent(new Event("change"));true');
 await click('#roomlist [data-id=demo]');await click('[data-wid="n0"]');await click('[data-template-insert="'+fensterVorlage.id+'"]');
 await bereit('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components.length===3');
 const gemessen=await read();assert.equal(gemessen.components[2].offset,.103);assert.equal(gemessen.components[2].width,1);assert.deepEqual(gemessen.components.slice(0,2),mass.components);
 await send('Page.reload');await bereit('!!document.querySelector("#file")?.onchange');assert.deepEqual(await read(),gemessen);
 const zuEng=structuredClone(mass);zuEng.name='Neutraler zu enger Millimeterraum';zuEng.components[1].offset=1.102;zuEng.components[1].width=1.898;
 await importModel(zuEng);await workspace('grundriss');await click('#roomlist [data-id=demo]');await click('[data-wid="n0"]');await click('[data-template-insert="'+fensterVorlage.id+'"]');
 await bereit('document.querySelector("#status").innerText.includes("Kein freier Platz")');assert.deepEqual(await read(),zuEng);
 console.log('PASS #136 actual measured 103 mm opening gap with 5 cm drag grid, persistent placement, 1 mm undersize rejected and model untouched.');
 assert.deepEqual(errors,[]);
}finally{ws?.close();child.kill();server.close();await pause(500);try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-vorlagen-'))await fs.rm(real,{recursive:true,force:true});}catch{}}
