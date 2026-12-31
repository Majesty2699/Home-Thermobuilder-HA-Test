import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-windowtypes-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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
 await click('#plan [data-comp="demo-window"]');assert.ok(await run('!!document.getElementById("window-wings")'));
 const originalStorage=await run('localStorage.getItem("thermoplan-project-v1")');
 await selectRaw('window-wings','3');
 const review=await run('(()=>{const d=document.querySelector("#format-migration-dialog"),r=d.getBoundingClientRect();return {open:d.open,top:r.top,text:document.querySelector("#format-migration-text").textContent,old:localStorage.getItem("thermoplan-project-v1")}})()');
 assert.ok(review.open&&review.top>=0&&review.top<60,'top-of-page migration prompt');assert.match(review.text,/1 → 5/);assert.equal(review.old,originalStorage);
 async function pressMigration(id){const p=await run('(()=>{const e=document.getElementById('+JSON.stringify(id)+'),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,id:document.elementFromPoint(x,y)?.id}})()');assert.equal(p.id,id);await send('Input.dispatchMouseEvent',{type:'mousePressed',x:p.x,y:p.y,button:'left',buttons:1,clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:p.x,y:p.y,button:'left',buttons:0,clickCount:1});}
 await pressMigration('format-migration-cancel');assert.equal(await run('localStorage.getItem("thermoplan-project-v1")'),originalStorage);assert.equal(await run('!!document.querySelector("#format-migration-dialog[open]")'),false);
 await selectRaw('window-wings','3');await pressMigration('format-migration-accept');assert.equal((await read()).version,5);assert.equal(await run('!!document.querySelector("#format-migration-dialog[open]")'),false);
 console.log('PASS actual migration dialog at top of viewport: cancel leaves exact prior storage, confirm commits target format.');
 await select('window-operation-0','fixed');await select('window-operation-1','turnLeft');await select('window-operation-2','tiltTurnRight');
 const m=await read(),c=m.components.find(x=>x.id==='demo-window');assert.deepEqual(c.windowWings,['fixed','turnLeft','tiltTurnRight']);assert.equal(m.version,5);assert.equal(c.u,1.3);assert.equal(c.panes,undefined);
 assert.ok(await run('document.querySelectorAll("#iso [data-window-operation=tiltTurnRight]").length>0'));
 assert.equal(await run('document.querySelectorAll("#plan [data-window-divider]").length'),2);
 await click('#window-wings-thermal');assert.equal((await read()).components.find(x=>x.id==='demo-window').panes.length,3);

 // Actual mouse pointer on a shared vertical profile in the focused 3D elevation.
 await pause(900);
 const point=await run(`(()=>{const bar=document.querySelector('#iso [data-comp="demo-window"][data-mullion="x-0-1"]'),a=document.querySelector('#iso [data-comp="demo-window"][data-part="glass"][data-pane="0"]'),b=document.querySelector('#iso [data-comp="demo-window"][data-part="glass"][data-pane="1"]');if(!bar||!a||!b)throw Error('Missing draggable shared profile');const r=bar.getBoundingClientRect(),ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,px:ar.width,sign:br.x>ar.x?1:-1,target:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.getAttribute('data-mullion')}})()`);
 assert.equal(point.target,'x-0-1');
 const before=(await read()).components.find(x=>x.id==='demo-window');
 const dx=point.sign*.1*point.px/before.panes[0].width;
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x,y:point.y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:point.x,y:point.y,button:'left',buttons:1,clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:point.x+dx,y:point.y,button:'left',buttons:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:point.x+dx,y:point.y,button:'left',buttons:0,clickCount:1});
 let after=(await read()).components.find(x=>x.id==='demo-window');assert.ok(Math.abs(after.panes[0].width-before.panes[0].width-.1)<1e-8,JSON.stringify({before:before.panes,after:after.panes}));
 assert.equal(after.width,before.width);assert.equal(after.height,before.height);
 assert.ok(Math.abs(after.panes[1].left-after.panes[0].left-after.panes[0].width-(before.panes[1].left-before.panes[0].left-before.panes[0].width))<1e-8);
 await click('#undo');assert.deepEqual((await read()).components.find(x=>x.id==='demo-window').panes,before.panes);
 await click('#redo');assert.deepEqual((await read()).components.find(x=>x.id==='demo-window').panes,after.panes);
 console.log('PASS actual mouse profile drag, constant width, external dimensions, undo/redo.');
 await pause(150);
 await click('#plan [data-comp="demo-window"]');await pause(900);
 await click('#pane-z-0');await pause(900);
 const hbefore=(await read()).components.find(x=>x.id==='demo-window');
 const hpoint=await run(`(()=>{const bar=document.querySelector('#iso [data-comp="demo-window"][data-mullion="z-0-1"]'),a=document.querySelector('#iso [data-comp="demo-window"][data-part="glass"][data-pane="0"]');if(!bar||!a)throw Error('Missing draggable horizontal profile');const r=bar.getBoundingClientRect(),ar=a.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,px:ar.height,target:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.getAttribute('data-mullion')}})()`);
 assert.equal(hpoint.target,'z-0-1');
 const dy=-.1*hpoint.px/hbefore.panes[0].height;
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:hpoint.x,y:hpoint.y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:hpoint.x,y:hpoint.y,button:'left',buttons:1,clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:hpoint.x,y:hpoint.y+dy,button:'left',buttons:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:hpoint.x,y:hpoint.y+dy,button:'left',buttons:0,clickCount:1});
 let hafter=(await read()).components.find(x=>x.id==='demo-window');
 assert.ok(Math.abs(hafter.panes[0].height-hbefore.panes[0].height-.1)<1e-8,JSON.stringify({before:hbefore.panes,after:hafter.panes}));
 assert.equal(hafter.height,hbefore.height);
 assert.ok(Math.abs(hafter.panes[1].bottom-hafter.panes[0].bottom-hafter.panes[0].height-(hbefore.panes[1].bottom-hbefore.panes[0].bottom-hbefore.panes[0].height))<1e-8);
 console.log('PASS actual vertical mouse gesture adjusts horizontal sprosse and preserves profile width.');
 await pause(150);await click('#plan [data-comp="demo-window"]');await pause(900);
 const panelBefore=await read(),pBefore=panelBefore.components.find(x=>x.id==='demo-window');
 await click('[data-layout-workspace=thermo]');assert.match(await run('Array.from(document.querySelectorAll("[data-pane-feld]")).find(e=>e.dataset.paneFeld==="1").textContent'),/Feld 2.*Glas/);assert.equal(await run('getComputedStyle(document.getElementById("pane-1-up").closest("[data-pane-conversion]")).display'),'none');assert.ok(await run('document.getElementById("pane-1-ug")&&!document.getElementById("pane-1-ug").closest(".layout-ausgeblendet")'));await click('[data-layout-workspace=objekte]');assert.notEqual(await run('getComputedStyle(document.getElementById("pane-1-up").closest("[data-pane-conversion]")).display'),'none');assert.deepEqual(await read(),panelBefore);
 assert.equal(await run('document.getElementById("pane-to-panel-1").closest("details").open'),false);await click('[data-field-index="1"] [data-pane-conversion] details summary');
 await click('#pane-to-panel-1');assert.deepEqual(await read(),panelBefore);
 if(!await run('document.getElementById("pane-to-panel-1").closest("details").open'))await click('[data-field-index="1"] [data-pane-conversion] details summary');
 await run(`(()=>{document.getElementById('pane-1-up').value='0.5';document.getElementById('pane-1-panelPsi').value='0.03';return true;})()`);
 await click('#pane-to-panel-1');const panelModel=await read(),pAfter=panelModel.components.find(x=>x.id==='demo-window');
 assert.equal(panelModel.version,7);assert.equal(pAfter.panes[1].kind,'panel');assert.equal(pAfter.panes[1].up,.5);assert.equal(pAfter.panes[1].panelPsi,.03);assert.equal(pAfter.panes[1].ug,undefined);
 assert.deepEqual(pAfter.panes[0],pBefore.panes[0]);assert.deepEqual(pAfter.panes[2],pBefore.panes[2]);
 await click('[data-layout-workspace=thermo]');assert.match(await run('Array.from(document.querySelectorAll("[data-pane-feld]")).find(e=>e.dataset.paneFeld==="1").textContent'),/Feld 2.*Platte/);assert.equal(await run('!!document.getElementById("pane-1-ug")'),false);assert.equal(await run('!!document.getElementById("pane-1-up")'),true);await click('[data-layout-workspace=objekte]');assert.deepEqual(await read(),panelModel);
 assert.deepEqual(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1-vor-format7"))'),panelBefore);
 assert.equal(await run('document.getElementById("migration-backup7").hidden'),false);
 assert.equal(await run('document.querySelectorAll(\'#iso [data-comp="demo-window"][data-part="panel"][data-pane="1"]\').length'),1);
 assert.ok(await run('!!document.querySelector(\'#iso [data-comp="demo-window"][data-part="glass"][data-pane="0"]\')'));
 await click('#undo');assert.deepEqual(await read(),panelBefore);await click('#redo');assert.deepEqual(await read(),panelModel);
 await click('#plan [data-comp="demo-window"]');await pause(900);
 const panelPoint=await run(`(()=>{const n=document.querySelector('#iso [data-comp="demo-window"][data-part="panel"][data-pane="1"]');const r=n.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,opacity:n.getAttribute('fill-opacity')}})()`);
 assert.equal(panelPoint.opacity,'1');
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:panelPoint.x,y:panelPoint.y});
 await send('Input.dispatchMouseEvent',{type:'mousePressed',x:panelPoint.x,y:panelPoint.y,button:'left',buttons:1,clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:panelPoint.x,y:panelPoint.y,button:'left',buttons:0,clickCount:1});
 assert.ok(await run('!!document.querySelector("#inspector [data-field-index=\\\"1\\\"]")'));
 assert.ok(!(await run('!!document.querySelector("#inspector [data-field-index=\\\"0\\\"]")')));
 await run('(()=>{const e=document.getElementById("pane-1-up");e.value="0.7";e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()');
 assert.equal((await read()).components.find(x=>x.id==='demo-window').panes[1].up,.7);
 console.log('PASS explicit pane conversion, invalid values rejected, format-7 backup, opaque face, independent field pick/edit, undo/redo.');


 await run('(()=>{const m=JSON.parse(localStorage.getItem("thermoplan-project-v1"));m.components.push({id:"neutral-door",room:"demo",wall:"s0",type:"door",offset:.2,width:.9,height:2,sill:0,u:2,confirmed:true});localStorage.setItem("thermoplan-project-v1",JSON.stringify(m));return true})()');
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=neutral-door]")'))break;await pause(100);}
 assert.ok(await run('!!document.querySelector("#plan [data-door-construction]")'), 'new door construction visible before editing hinge');
 await click('#plan [data-comp="neutral-door"]');const mountBefore=await read();await select('door-mount','opposite');const mountAfter=await read();assert.equal(mountAfter.version,8);assert.equal(mountAfter.components.find(x=>x.id==='neutral-door').doorMount,'opposite');assert.deepEqual(mountAfter.rooms,mountBefore.rooms);assert.deepEqual(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1-vor-format8"))'),mountBefore);assert.equal(await run('document.getElementById("migration-backup8").hidden'),false);await click('#undo');assert.deepEqual(await read(),mountBefore);await click('#redo');assert.deepEqual(await read(),mountAfter);await click('#plan [data-comp="neutral-door"]');
 assert.equal(await run('document.getElementById("contact-hinge").value'),'');assert.equal(await run('document.getElementById("contact-direction").value'),'');
 assert.ok(await run('document.getElementById("contact-hinge").selectedOptions[0].textContent.includes("noch nicht bestätigt")'));
 assert.equal(await run('document.getElementById("contact-hinge").closest("[hidden]")===null'),true,'door geometry visible in Objects');
 await select('contact-hinge','left');await select('contact-direction','inward');const standardTuere=await read(),tuerVorher=mountAfter.components.find(c=>c.id==='neutral-door');assert.deepEqual(standardTuere.components.find(c=>c.id==='neutral-door'),{...tuerVorher,hinge:'left',openDirection:'inward'});assert.deepEqual(standardTuere.rooms,mountAfter.rooms);
 await click('#undo');await click('#undo');assert.deepEqual(await read(),mountAfter);await click('#plan [data-comp="neutral-door"]');
 await click('#mirror-door-hinge');await click('#mirror-door-direction');let d=(await read()).components.find(x=>x.id==='neutral-door');assert.equal(d.hinge,'right');assert.equal(d.openDirection,'outward');assert.ok(await run('!!document.querySelector("#plan [data-door-construction]")'));
 await click('#mirror-door-both');d=(await read()).components.find(x=>x.id==='neutral-door');assert.equal(d.hinge,'left');assert.equal(d.openDirection,'inward');assert.equal(d.wall,'s0');assert.equal(d.offset,.2);assert.equal(d.width,.9);
 console.log('PASS actual Chromium layout builder: wing dropdowns, schematic profiles, explicit glass conversion, door mirror buttons, persisted values.');
 await pause(150);await click('#plan [data-comp="demo-window"]');await select('select-pane','0');
 assert.equal(await run('document.getElementById("pane-profile-link").checked'),false);assert.ok(await run('document.getElementById("pane-profile-summary").textContent.includes("cm")'));await click('#pane-profile-link');
 const beforeNumeric=(await read()).components.find(x=>x.id==='demo-window');const val=Math.round((beforeNumeric.panes[0].height+.02)*100)/100;await select('pane-0-height',String(val));const afterNumeric=(await read()).components.find(x=>x.id==='demo-window');assert.ok(Math.abs(afterNumeric.panes[0].height-val)<1e-8,JSON.stringify({before:beforeNumeric.panes,after:afterNumeric.panes,val}));assert.equal(afterNumeric.height,beforeNumeric.height);assert.ok(Math.abs(afterNumeric.panes[1].bottom-afterNumeric.panes[0].bottom-afterNumeric.panes[0].height-(beforeNumeric.panes[1].bottom-beforeNumeric.panes[0].bottom-beforeNumeric.panes[0].height))<1e-8);
 await select('contact-sensor','binary_sensor.demo_window');const preLeaf=await read();await select('pane-leaf-0-role','door');await select('pane-leaf-0-operation','tiltTurnRight');await select('pane-leaf-0-direction','inward');await click('#pane-leaf-0-transfer');const leafModel=await read(),leafComp=leafModel.components.find(x=>x.id==='demo-window');assert.equal(leafModel.version,9);assert.equal(leafComp.contactSensor,undefined);assert.equal(leafComp.panes[0].leaf.role,'door');assert.equal(leafComp.panes[0].leaf.operation,'tiltTurnRight');assert.equal(leafComp.panes[0].leaf.contactSensor,'binary_sensor.demo_window');assert.ok(leafComp.panes.slice(1).every(p=>!p.leaf));assert.deepEqual(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1-vor-format9"))'),preLeaf);assert.equal(await run('document.getElementById("migration-backup9").hidden'),false);
 await click('#pane-x-0');assert.deepEqual(await read(),leafModel,'active contact cannot be duplicated by splitting');await click('#pane-remove-0');assert.deepEqual(await read(),leafModel,'active field cannot be silently removed');
 await click('#undo');assert.deepEqual(await read(),preLeaf);await click('#redo');assert.deepEqual(await read(),leafModel);await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}assert.deepEqual(await read(),leafModel);await click('#plan [data-comp="demo-window"]');await select('select-pane','0');assert.equal(await run('document.getElementById("pane-leaf-0-role").value'),'door');
 console.log('PASS actual Chromium typed pane dimensions/shared profile, independent balcony leaf, explicit whole-contact transfer, format-9 backup, prevented split/remove, undo/redo and reload.');
 await run('(()=>{const m=JSON.parse(localStorage.getItem("thermoplan-project-v1")),w=m.components.find(c=>c.id==="demo-window");w.panes=[{left:.1,bottom:.1,width:.4,height:.5},{left:.65,bottom:.1,width:.45,height:.5}];localStorage.setItem("thermoplan-project-v1",JSON.stringify(m));return true;})()');
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('#plan [data-comp="demo-window"]');assert.equal(await run('document.getElementById("pane-bar").value'),'');await select('pane-0-width','0.35');const autoAfter=(await read()).components.find(c=>c.id==='demo-window');assert.equal(autoAfter.panes[1].left,.65);assert.ok(Math.abs(autoAfter.panes[1].left-autoAfter.panes[0].left-autoAfter.panes[0].width-.2)<1e-8);await click('#pane-x-0');const split=(await read()).components.find(c=>c.id==='demo-window');assert.equal(split.panes.length,3);assert.ok(Math.abs(split.panes[1].left-split.panes[0].left-split.panes[0].width-.2)<1e-8);
 for(const [k,v] of Object.entries({left:'0.1',bottom:'0.8',width:'0.35',height:'0.4'}))await select('pane-add-'+k,v);await click('#pane-add');const added=(await read()).components.find(c=>c.id==='demo-window');assert.equal(added.panes.length,4);assert.deepEqual(added.panes.slice(0,3),split.panes);assert.ok(await run('document.querySelectorAll("#inspector [data-field-index]").length===1 && document.querySelector("#inspector [data-field-index]").getAttribute("data-field-index")==="3"'));
 console.log('PASS actual Chromium automatic profile width, independent typed field size, new field in unused frame area.');
 // A one-pane window may have thermal coefficients but only schematic dimensions.
 // Explicit adoption saves the exact currently shown dimensions without editing any value.
 await run('(()=>{const m=Core.initial(),w=m.components[0];m.version=5;Object.assign(w,{u:0,uf:7,ug:2.9,psi:.02,confirmed:true,windowWings:["fixed"]});for(const k of ["panes","glassW","glassH","glassLeft","glassBottom"])delete w[k];localStorage.setItem("thermoplan-project-v1",JSON.stringify(m));return true;})()');
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('#plan [data-comp="demo-window"]');const vorGlas=await read();assert.equal(await run('Core.fensterThermoStatus(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0]).quelle'),'offen');const zeichnungsMasse=await run('Core.windowGeometry(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0])');assert.equal(zeichnungsMasse.measured,false);
 assert.ok(await run('document.getElementById("window-glasmasse-bestaetigen").closest("[hidden]")===null'));await click('#window-glasmasse-bestaetigen');const nachGlas=await read(),glas=nachGlas.components[0];assert.equal(glas.u,0);assert.equal(glas.uf,7);assert.equal(glas.ug,2.9);assert.equal(glas.psi,.02);assert.ok(Math.abs(glas.glassW-zeichnungsMasse.gw)<1e-10&&Math.abs(glas.glassH-zeichnungsMasse.gh)<1e-10);assert.equal(glas.width,vorGlas.components[0].width);assert.equal(glas.height,vorGlas.components[0].height);assert.deepEqual(nachGlas.rooms,vorGlas.rooms);assert.equal(await run('Core.fensterThermoStatus(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0]).quelle'),'detail');
 await click('#undo');assert.deepEqual(await read(),vorGlas);await click('#redo');assert.deepEqual(await read(),nachGlas);await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}assert.deepEqual(await read(),nachGlas);
 console.log('PASS single-glass dimensions explicitly adopted, detail Uw computed at scalar zero, exterior size and U inputs unchanged, undo and reload.');

}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-windowtypes-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
