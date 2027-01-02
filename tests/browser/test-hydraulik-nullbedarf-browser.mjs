/* #228: visible hydraulic inspector and heating curve in the generated Layout Builder. */
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-nullbedarf-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(file,'Chrome DevTools port ready');
 const tabs=await fetch('http://127.0.0.1:'+file.split(/\r?\n/)[0]+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);clearTimeout(p.timer);a.error?p.no(Error(a.error.message)):p.ok(a.result);}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num,timer=setTimeout(()=>{waiting.delete(id);no(Error('CDP timeout: '+method));},20000);waiting.set(id,{ok,no,timer});ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 const bereit=async bedingung=>{for(let i=0;i<80;i++){try{if(await run(bedingung))return;}catch(e){if(!/context|frame|navigat/i.test(e.message))throw e;}await pause(100);}throw Error('Readiness timeout: '+bedingung);};
 await send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});await bereit('!!document.querySelector("#plan [data-comp=demo-radiator]")');
 const click=async selector=>{const p=await run(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing '+${JSON.stringify(selector)});e.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,h=document.elementFromPoint(x,y);return{x,y,hit:h===e||e.contains(h),cover:h?.id||h?.tagName};})()`);assert.ok(p.hit,JSON.stringify({selector,p}));await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',clickCount:1});};
 const thermosicht=async()=>{if(await run('document.querySelector("[data-layout-workspace=thermo]").getAttribute("aria-pressed")')!=='true')await click('[data-layout-workspace=thermo]');};
 for(const [art,aussen,geometrie,anzeige,kurvenText] of [['aus',20,false,/Keine Norm-Heizlast.*0 l\/h/,/Heizung aus/],['positiv',0,false,/Spreizung >0 und Rücklauf oberhalb/,/Ungültige Eingaben/],['unbekannt',20,true,/Heizlast unbekannt/,null]]){
  const modell=await run(`(()=>{const m=Core.initial(),r=m.rooms[0];Object.assign(m,{name:'Neutraler Heizbetrieb',outside:${aussen},currentOutside:${aussen},flow:20,return:20,geometryOnly:${geometrie}});Object.assign(r,{ceilT:20,floorT:20,temp:20,actual:20,confirmed:true});localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
  await send('Page.reload',{ignoreCache:true});await bereit('!!document.querySelector("#inspector [data-compid=demo-radiator]")');
  await click('[data-layout-workspace=objekte]');await click('#inspector [data-compid=demo-radiator]');await thermosicht();
  const detail='[data-radiator-section="Hydraulischer Abgleich"]';await bereit(`!!document.querySelector(${JSON.stringify(detail)})`);
  if(!await run(`document.querySelector(${JSON.stringify(detail)}).open`))await click(detail+' summary');
  assert.match(await run(`document.querySelector(${JSON.stringify(detail)}).innerText`),anzeige,art);
  if(kurvenText){
   if(!await run('document.querySelector("#layout-thermo-global").open'))await click('#layout-thermo-global summary');
   await click('#heater-curve-toggle');
   assert.match(await run('document.querySelector("#heater-curve-toggle").closest("section").innerText'),kurvenText,art);
   const aktuell=await run('document.querySelector("#heater-curve-toggle").closest("section").querySelector("p.small b").innerText');assert.match(aktuell,kurvenText,art);
  }else assert.equal(await run('!!document.querySelector("#heater-curve-toggle")'),false);
  assert.deepEqual(JSON.parse(await run('localStorage.getItem("thermoplan-project-v1")')),modell);
 }
 console.log('PASS #228 real Chromium inspector: 0 l/h for off, invalid positive demand, missing unknown load; heating curve status consistent, model unchanged.');
}finally{ws?.close();child.kill();await pause(500);try{const target=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(target)===base&&path.basename(target).startsWith('thermobuilder-nullbedarf-'))await fs.rm(target,{recursive:true,force:true});}catch{}}
