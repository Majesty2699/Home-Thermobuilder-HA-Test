/* Real browser regression for physical radiator placement through the editor. */
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';import vm from 'node:vm';
const ctx=vm.createContext({console,Math});vm.runInContext(await fs.readFile('core.js','utf8')+';this.C=Core;',ctx);const C=ctx.C,r=C.freshRoom('Neutraler Prüfraum',0,0,4,3);r.id='neutral-room';r.points=[[0,0],[4,0],[3,3],[1,3]];delete r.rects;
const w=C.geometry(r).walls.find(w=>w.a[1]===0&&w.b[1]===0),c={id:'neutral-radiator',room:r.id,wall:w.id,type:'radiator',offset:1.5,width:1,height:.6,sill:.15,visualDepth:.2,visualWallOffset:.30000000000000004,u:0,qn:1000,n:1.3,confirmed:false},model={...C.initial(),version:4,rooms:[r],components:[c]};
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-corner-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 await send('Emulation.setDeviceMetricsOverride',{width:1450,height:950,deviceScaleFactor:1,mobile:false});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});
 for(let i=0;i<40;i++){if(await run('!!document.querySelector("#plan [data-room]")'))break;await pause(100);}
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(model))+');true');await send('Page.reload',{ignoreCache:true});
 let loaded=false;for(let i=0;i<50;i++){if(await run('!!document.querySelector("#plan [data-comp=neutral-radiator]")')){loaded=true;break;}await pause(100);}assert.ok(loaded,'fixture loaded');
 await run('document.querySelector("[data-view=plan]").click();document.getElementById("plan").scrollIntoView({block:"center"});const g=document.getElementById("grid-mode");g.value="grid";g.dispatchEvent(new Event("change"));const cm=document.getElementById("grid-cm");cm.value="5";cm.dispatchEvent(new Event("change"));true');await pause(200);
 const coords=await run('(()=>{const s=document.querySelector("#plan");const p=(x,y)=>{const a=s.createSVGPoint();a.x=x;a.y=y;const b=a.matrixTransform(s.getScreenCTM());return{x:b.x,y:b.y}};return [p(2,.3),p(.1,.3)]})()');
 const get=()=>run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0]'),input=(type,p,extra={})=>send('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,...extra});
 assert.equal(await run('document.elementFromPoint('+coords[0].x+','+coords[0].y+')?.getAttribute("data-comp")'),'neutral-radiator');
 await input('mousePressed',coords[0],{button:'left',buttons:1,clickCount:1});await input('mouseMoved',coords[1],{button:'left',buttons:1});await input('mouseReleased',coords[1],{button:'left',buttons:0,clickCount:1});await pause(180);
 let current=await get();assert.equal(current.offset,.15);assert.equal(current.visualDepth,.2);assert.equal(await run('document.querySelector("#rad-wall-distance").value'),"0.20");
 await run('(()=>{const e=document.getElementById("coffset");e.value="0";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.equal((await get()).offset,.15,'typed overlapping position rejected');
 assert.equal(await run('document.querySelector("#plan [data-comp=neutral-radiator]").getAttribute("stroke-linecap")'),'butt');
 await run('(()=>{const e=document.getElementById("rad-depth");e.value="0.60";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.equal((await get()).visualDepth,.2,'depth edit crossing neighbor rejected');
 await run('(()=>{const e=document.getElementById("rad-wall-distance");e.value="5 cm";e.dispatchEvent(new Event("change",{bubbles:true}));return true})()');assert.ok(Math.abs((await get()).visualWallOffset-.15)<1e-8);assert.equal(await run('document.querySelector("#rad-wall-distance").value'),"0.05");await run('(()=>{const e=document.getElementById("rad-kind");e.value="22";e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');assert.equal((await get()).visualDepth,.102);assert.equal((await get()).radiatorKind,'22');assert.equal(await run('document.querySelector("#rad-depth").value'),'0.102');assert.equal(await run('document.querySelector("#rad-wall-distance").value'),"0.05");
 const sicht=(id)=>run('(()=>{const e=document.getElementById('+JSON.stringify(id)+');return !!e&&e.checkVisibility({checkVisibilityCSS:true});})()');
 const feld=(id,v)=>run('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
 const ansicht=v=>run('document.querySelector("[data-layout-workspace='+v+']").click();true');
 await ansicht('objekte');await feld('rad-kind','10');assert.equal((await get()).radiatorKind,'10');assert.equal((await get()).visualDepth,.047);assert.equal(await run('document.querySelector("#rad-depth").value'),'0.047');assert.equal(await run('document.querySelector(":is(a[data-manufacturer-source][href*=p_tec_khk_1-2024])").getAttribute("href")'),C.radiatorTyp10BautiefeQuelle);
 await ansicht('thermo');assert.ok(await sicht('rad-catalog'));assert.equal(await run('document.getElementById("rad-catalog").value'),'10');assert.equal(await run('document.querySelector("a[data-manufacturer-source][href*=P_Minitechnik]").getAttribute("href")'),C.radiatorTyp10Quelle);await run('document.getElementById("rad-apply-catalog").click();true');assert.equal((await get()).qn,639);assert.equal((await get()).n,1.2916);assert.equal((await get()).radiatorReference.type,'10');
 await ansicht('objekte');await feld('rad-kind','22');
 const beforeWorkspace=await get();
 await ansicht('objekte');assert.ok(await sicht('rad-kind'));assert.ok(await sicht('rad-depth'));assert.equal(await sicht('cqn'),false);
 await ansicht('thermo');assert.ok(await sicht('cqn'));assert.equal(await sicht('rad-depth'),false);assert.equal(await run('!!document.querySelector("#rad-bath-catalog")'),false);assert.ok(await sicht("rad-catalog"));assert.equal(await sicht("rad-kind"),false);assert.equal(await run('document.querySelectorAll("#rad-kind").length'),1);assert.deepEqual(await get(),beforeWorkspace);
 await run('document.querySelector("[data-radiator-section=Heizkörperlüfter]").open=true;true');assert.equal(await run('!!document.getElementById("rad-fan-q")'),false);
 await run('document.getElementById("rad-fan-enabled").click();true');assert.ok(await sicht('rad-fan-q'));await feld('rad-fan-q','150');await run('document.getElementById("rad-fan-enabled").click();true');assert.equal(await run('!!document.getElementById("rad-fan-q")'),false);assert.equal((await get()).fanCurve.extraQN,150);
 await run('document.getElementById("rad-fan-enabled").click();true');assert.equal((await get()).fanCurve.extraQN,150);
 const fanText=()=>run('document.querySelector("[data-radiator-section=Heizkörperlüfter]").textContent');assert.match(await fanText(),/Nicht in Vorlauf-\/Abgleichauslegung eingerechnet/);assert.match(await fanText(),/Nur Vorschau/);await feld('rad-fan-source','Neutrale Messung');assert.equal((await get()).fanCurve.source,'Neutrale Messung');assert.match(await fanText(),/Quellenangabe vorhanden/);assert.doesNotMatch(await fanText(),/Nur Vorschau/);
 await run('document.querySelector("[data-radiator-section=\'Hydraulischer Abgleich\']").open=true;true');assert.ok(await sicht('rad-valve-catalog'));assert.equal(await run('!!document.querySelector("#rad-eclipse,#rad-oventrop-aq")'),false);
 await feld('rad-valve-mode','flow');assert.ok(await sicht('rad-eclipse'));assert.ok(await sicht('rad-oventrop-aq'));assert.equal(await run('!!document.getElementById("rad-valve-catalog")'),false);
 // Regression: normal panel catalogue must explain incompatible dimensions before an attempted write.
 await ansicht('objekte');await feld('cheight','0.57');await ansicht('thermo');
 const unpassend=await get();
 assert.equal(await run('document.getElementById("rad-apply-catalog").disabled'),true);
 assert.match(await run('document.getElementById("rad-catalog-feedback").textContent'),/570 mm.*300, 400, 500, 550, 600, 900, 950 mm/);
 await run('document.getElementById("rad-apply-catalog").click();true');assert.deepEqual(await get(),unpassend);
 await ansicht('objekte');await feld('cheight','0.6');await feld('cwidth','0.35');await ansicht('thermo');
 assert.equal(await run('document.getElementById("rad-apply-catalog").disabled'),true);
 assert.match(await run('document.getElementById("rad-catalog-feedback").textContent'),/350 mm.*400–3000 mm/);
 await ansicht('objekte');await feld('cwidth','1');await ansicht('thermo');
 assert.equal(await run('document.getElementById("rad-apply-catalog").disabled'),false);
 assert.match(await run('document.getElementById("rad-catalog-feedback").textContent'),/Passende Referenz.*QN/);
 const plattenVorher=await get();await run('document.getElementById("rad-apply-catalog").click();true');
 const plattenNachher=await get();assert.equal(plattenNachher.qn,1709);assert.equal(plattenNachher.n,1.336);
 assert.match(await run('document.getElementById("rad-catalog-feedback").textContent'),/Nennwerte übernommen/);
 for(const key of ['height','width','sill','visualDepth','visualWallOffset','offset','radiatorKind'])assert.equal(plattenNachher[key],plattenVorher[key]);
 console.log('PASS real panel catalog: unsupported height and length, no invalid write, exact valid reference with visible confirmation.');
 await ansicht('objekte');await feld('rad-kind','bath');await ansicht('thermo');assert.ok(await sicht('rad-bath-catalog'));assert.equal(await run('!!document.getElementById("rad-apply-catalog")'),false);assert.equal(await run('document.querySelectorAll("#rad-kind").length'),1);
 await ansicht('objekte');await feld('rad-kind','22');await ansicht('thermo');assert.ok(await sicht('rad-apply-catalog'));assert.equal(await run('!!document.getElementById("rad-bath-catalog")'),false);
 // Existing bathroom radiator: draft survives a redraw, wrong size does not silently overwrite.
 await ansicht('objekte');await feld('rad-kind','bath');await feld('cwidth','0.5');await feld('cheight','0.74');
 await ansicht('thermo');const beforeBath=await get();await feld('rad-bath-catalog','flores2025');
 assert.equal(await run('document.getElementById("rad-apply-bath-catalog").disabled'),true);
 assert.match(await run('document.getElementById("rad-bath-catalog-feedback").textContent'),/740.*500.*kein exakter Katalogwert/);
 await run('document.getElementById("rad-apply-bath-catalog").click();true');assert.deepEqual(await get(),beforeBath);
 await ansicht('objekte');await ansicht('thermo');assert.equal(await run('document.getElementById("rad-bath-catalog").value'),'flores2025');
 // Setting an exact size is deliberate and changes only the geometry.
 await ansicht('objekte');await feld('cheight','0.862');
 await ansicht('thermo');assert.equal(await run('document.getElementById("rad-bath-catalog").value'),'flores2025');
 assert.equal(await run('document.getElementById("rad-apply-bath-catalog").disabled'),false);
 const beforeApply=await get();await run('document.getElementById("rad-apply-bath-catalog").click();true');
 const bath=await get();assert.equal(bath.qn,411);assert.equal(bath.n,1.2868);assert.equal(bath.badheizkoerperReferenz.type,'flores2025');
 for(const key of ['height','width','sill','visualDepth','visualWallOffset','offset','radiatorKind'])assert.equal(bath[key],beforeApply[key]);
 // Build a fully confirmed fixture from these saved data and load it with separate review locks.
 const locked=async thermal=>{
  await run('(()=>{const m=JSON.parse(localStorage.getItem("thermoplan-project-v1"));m.version=12;m.rooms[0].confirmed=true;m.rooms[0].review={geometry:true,objects:true,thermal:'+thermal+'};m.components[0].confirmed=true;localStorage.setItem("thermoplan-project-v1",JSON.stringify(m));return true;})()');
  await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){try{if(await run('!!document.querySelector("#plan [data-comp=neutral-radiator]")'))break;}catch{}await pause(100);}
  await run('document.querySelector("[data-view=plan]").click();document.getElementById("plan").scrollIntoView({block:"center"});true');
  await run('(()=>{const e=document.querySelector("#plan [data-comp=neutral-radiator]");e.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,button:0,pointerId:1}));document.querySelector("#plan").dispatchEvent(new PointerEvent("pointerup",{bubbles:true,button:0,pointerId:1}));return true;})()');
 };
 await locked(false);await ansicht('objekte');assert.equal(await run('document.getElementById("rad-kind").disabled'),true);
 await ansicht('thermo');assert.equal(await run('document.getElementById("rad-bath-catalog").disabled'),false);assert.equal(await run('document.getElementById("rad-apply-bath-catalog").disabled'),false);
 await feld('rad-bath-catalog','santoriniM2025');assert.equal(await run('document.getElementById("rad-apply-bath-catalog").disabled'),true);
 await feld('rad-bath-catalog','flores2025');await run('document.getElementById("rad-apply-bath-catalog").click();true');assert.equal((await get()).qn,411);
 await locked(true);await ansicht('thermo');assert.equal(await run('document.getElementById("rad-bath-catalog").disabled'),true);assert.equal(await run('document.getElementById("rad-apply-bath-catalog").disabled'),true);
 console.log('PASS bath catalogue draft, exact and unsupported sizes, no geometry change, independent module locks.');
 console.log('PASS conditional inspector: one kind selector, bath only for bath, disabled fan hidden without data loss, valve mode specific, objects vs thermal.');
 console.log('PASS actual Chromium layout editor: body drag clamps at 15 cm with 5 cm grid, typed offset and oversized depth rejected, accurate butt cap retained.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const target=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(target)===base&&path.basename(target).startsWith("thermobuilder-corner-"))await fs.rm(target,{recursive:true,force:true});}catch{}}
