import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-windowdefaults-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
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

 const modell=await run('(()=>{const m=Core.initial(),c=m.components.find(x=>x.type==="window");Object.assign(c,{glassW:1,glassH:1.2,uf:1.5,ug:1.1,psi:.02});return m})()');
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(modell))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#fenster-vorgaben")'))break;await pause(100);}
 await run('document.querySelector("[data-layout-workspace=thermo]").click();document.getElementById("layout-thermo-global").open=true;document.getElementById("fenster-vorgaben").open=true;true');
 assert.ok(await run('document.getElementById("fenster-vorgaben").checkVisibility({checkVisibilityCSS:true})'));
 const eingabe=(id,v)=>run('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(v)+';e.dispatchEvent(new Event("input",{bubbles:true}));return true;})()');
 const aktuellesFenster=async()=>(await read()).components.find(c=>c.id==='demo-window');
 await eingabe('fenster-vorgabe-uf','5.7');await eingabe('fenster-vorgabe-ug','2.7');
 assert.equal(await run('document.getElementById("fenster-vorgabe-speichern").disabled'),true);
 // A pure selection keeps typed global inputs and their DOM instance, not only saved values.
 await run('window.__neutralGlobalField=document.getElementById("fenster-vorgabe-uf");document.querySelector("#plan [data-comp=demo-window]").dispatchEvent(new MouseEvent("click",{bubbles:true,button:0}));true');
 assert.equal(await run('window.__neutralGlobalField===document.getElementById("fenster-vorgabe-uf")'),true);assert.equal(await run('document.getElementById("fenster-vorgabe-uf").valueAsNumber'),5.7);
 await run('delete window.__neutralGlobalField;true');
 await run('document.getElementById("fenster-vorgabe-bestand").click();document.getElementById("fenster-vorgabe-vorschau").click();true');
 assert.match(await run('document.getElementById("fenster-vorgabe-ergebnis").textContent'),/1 vorhandene Fenster/);assert.equal((await aktuellesFenster()).uf,1.5);
 await run('document.getElementById("fenster-vorgabe-speichern").click();true');assert.equal((await aktuellesFenster()).uf,5.7);assert.equal((await aktuellesFenster()).ug,2.7);
 assert.deepEqual((await read()).windowThermalDefaults,{uf:5.7,ug:2.7});
 await run('document.getElementById("undo").click();true');assert.equal((await aktuellesFenster()).uf,1.5);assert.equal((await read()).windowThermalDefaults,undefined);
 await run('document.getElementById("redo").click();true');assert.equal((await aktuellesFenster()).uf,5.7);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#fenster-vorgabe-uf")'))break;await pause(100);}
 assert.equal(await run('document.getElementById("fenster-vorgabe-uf").valueAsNumber'),5.7);assert.equal(await run('document.getElementById("fenster-vorgabe-ug").valueAsNumber'),2.7);
 console.log('PASS actual thermal UI global Uf/Ug preview, application, undo/redo and reload.');
 // Frame coefficient is not a whole-window coefficient. No invented measurements.
 const partial=await run(`(()=>{const m=Core.initial(),c=m.components[0];Object.assign(c,{u:0,uf:6.9,psi:.03});Core.upgradeProjectVersion(m);localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=thermo]');await click('#plan [data-comp=demo-window]');
 const reason=await run('document.querySelector("#window-thermal-status").textContent');assert.match(reason,/Glasbreite/);assert.match(reason,/Glashöhe/);assert.match(reason,/Ug/);assert.doesNotMatch(reason,/prüfen:[^.]*Uf/);assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/nicht berechenbar/);assert.equal(await run('document.querySelector("#cuf").value'),'6.9');assert.deepEqual(await read(),partial);
 assert.ok(await run('(()=>{const psi=document.querySelector("#cpsi"),uf=document.querySelector("#cuf");return !!psi&&!!uf&&!psi.closest(".window-subpart")&&uf.closest(".window-subpart")?.textContent.includes("Rahmen")&&psi.closest(".field").textContent.includes("Ψg Glasrand")&&psi.closest("[data-property-group]")?.dataset.propertyGroup==="thermal";})()'));
 assert.equal(await run('document.querySelector("#cpsi").valueAsNumber'),.03);assert.deepEqual(await read(),partial);
 console.log('PASS Ψg is a separate thermal edge field, not a frame property, original value preserved.');
 // Enter the actual measured glass dimensions in Objekte. Geometry must not invent Ug.
 await click('[data-layout-workspace=objekte]');await click('#edit-glass');
 assert.equal(await run('document.querySelector("#cgw").value'), '');assert.equal(await run('document.querySelector("#cgh").value'), '');assert.match(await run('document.querySelector("#cgw").placeholder'),/Vorgabe/);assert.match(await run('document.querySelector("#cga").placeholder'),/Vorgabe/);
 const vorMass=await read();await select('cgw','0.9');assert.deepEqual(await read(),vorMass);assert.match(await run('document.querySelector("#fenster-mass-entwurf").textContent'),/Noch nichts gespeichert/);
 await clickRaw('#window-glasmasse-bestaetigen');assert.deepEqual(await read(),vorMass);assert.match(await run('document.querySelector("#fenster-mass-entwurf").textContent'),/Eingabe vervollständigen/);
 await select('cgh','1.1');assert.ok(Math.abs((await aktuellesFenster()).glassW-.9)<1e-8);assert.ok(Math.abs((await aktuellesFenster()).glassH-1.1)<1e-8);assert.equal((await aktuellesFenster()).ug,undefined);assert.equal((await aktuellesFenster()).uf,6.9);assert.equal((await aktuellesFenster()).psi,.03);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=thermo]');await click('#plan [data-comp=demo-window]');await click('#edit-glass');assert.equal(await run('document.querySelector("#cug").value'),'');assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/nicht berechenbar/);await select('cug','2.1');assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/Berechneter U-Wert/);assert.equal((await aktuellesFenster()).ug,2.1);assert.equal((await aktuellesFenster()).uf,6.9);const expected=(.9*1.1*2.1+(1.2*1.4-.9*1.1)*6.9+2*(.9+1.1)*.03)/(1.2*1.4);assert.ok(Math.abs(await run('Core.fensterThermoStatus(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0]).uw')-expected)<1e-8);
 console.log('PASS frame-only value is incomplete, measured glass and entered Ug activate exact whole-window calculation.');

 // Enter exactly the same numbers as the provisional drawing. Since the values were
 // blank, this is a real explicit input, and only the complete pair is saved.
 const schematisch=await run(`(()=>{const m=Core.initial(),c=m.components[0];Object.assign(c,{u:0,uf:7,ug:2.9,psi:.02});localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return m;})()`);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=objekte]');await click('#plan [data-comp=demo-window]');await click('#edit-glass');
 const zeichnung=await run('Core.windowGeometry(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0])');
 await select('cgw',String(zeichnung.gw));assert.deepEqual(await read(),schematisch);await select('cgh',String(zeichnung.gh));const exact=await aktuellesFenster();assert.ok(Math.abs(exact.glassW-zeichnung.gw)<1e-8&&Math.abs(exact.glassH-zeichnung.gh)<1e-8);
 assert.ok(await run('Core.fensterThermoStatus(JSON.parse(localStorage.getItem("thermoplan-project-v1")).components[0]).freigabefaehig'));
 await clickRaw('#undo');assert.deepEqual(await read(),schematisch);await clickRaw('#redo');assert.deepEqual(await aktuellesFenster(),exact);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=objekte]');await click('#plan [data-comp=demo-window]');await click('#edit-glass');assert.ok(Math.abs(Number(await run('document.querySelector("#cgw").value'))-zeichnung.gw)<1e-8);assert.equal(await run('document.querySelector("#cgw").placeholder'),'');
 console.log('PASS schematic placeholders are not entered values; exact matching typed pair is stored once, undo/redo and reload preserve the real values.');

 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(schematisch))+');true');await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=objekte]');await click('#plan [data-comp=demo-window]');await click('#edit-frame');
 for(const id of ['cfl','cfr','cft','cfb']){assert.equal(await run('document.getElementById('+JSON.stringify(id)+').value'),'');assert.match(await run('document.getElementById('+JSON.stringify(id)+').placeholder'),/Vorgabe/);}
 for(const [id,v] of [['cfl',70],['cfr',80],['cft',90]]){await select(id,String(v));assert.deepEqual(await read(),schematisch);}
 await select('cfb','100');const gespeichertRahmen=await aktuellesFenster();assert.ok(Math.abs(gespeichertRahmen.glassW-1.05)<1e-8&&Math.abs(gespeichertRahmen.glassH-1.21)<1e-8);
 assert.ok(Math.abs(gespeichertRahmen.glassLeft-.07)<1e-8&&Math.abs(gespeichertRahmen.glassBottom-.1)<1e-8);
 console.log('PASS four explicit frame measurements saved together; incomplete drafts do not supply invented frame dimensions.');


 await run(`(()=>{const m=Core.initial();m.components[0].u=0;localStorage.setItem('thermoplan-project-v1',JSON.stringify(m));return true;})()`);await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#plan [data-comp=demo-window]")'))break;await pause(100);}
 await click('[data-layout-workspace=objekte]');await click('#plan [data-comp=demo-window]');await click('#pane-enable');const multi=await aktuellesFenster();assert.equal(multi.panes.length,1);for(const feld of ['ug','uf','psi'])assert.equal(Object.hasOwn(multi,feld),false);await click('[data-layout-workspace=thermo]');assert.equal(await run('document.querySelector("#cuf").value'),'');assert.match(await run('document.querySelector("#window-thermal-status").textContent'),/Ψ Glasfeld/);assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/nicht berechenbar/);console.log('PASS real multipane geometry creation never supplies fictitious thermal coefficients.');


 // Global method selection is a distinct, explicit format change; preview and cancelled migration write nothing.
 const modeBefore=await read();
 await run('document.getElementById("layout-thermo-global").open=true;true');
 await selectRaw('fenster-methode','pauschal');await clickRaw('#fenster-methode-vorschau');
 assert.match(await run('document.getElementById("fenster-methode-ergebnis").textContent'),/Fenster ohne vollständigen aktiven U-Wert/);
 assert.deepEqual(await read(),modeBefore);
 await clickRaw('#fenster-methode-anwenden');assert.equal(await run('document.querySelector("#format-migration-dialog").open'),true);assert.deepEqual(await read(),modeBefore);
 await clickRaw('#format-migration-cancel');assert.deepEqual(await read(),modeBefore);
 await selectRaw('fenster-methode','pauschal');await clickRaw('#fenster-methode-vorschau');await clickRaw('#fenster-methode-anwenden');await approveMigration();
 const scalarMode=await read();assert.equal(scalarMode.version,13);assert.equal(scalarMode.windowThermalMode,'pauschal');assert.deepEqual(scalarMode.components,modeBefore.components);
 assert.equal(await run('!!document.querySelector("#fenster-vorgabe-uf")'),false);
 await send('Page.reload',{ignoreCache:true});for(let i=0;i<60;i++){if(await run('!!document.querySelector("#fenster-methode")'))break;await pause(100);}
 assert.equal(await run('document.querySelector("#fenster-methode").value'),'pauschal');
 await click('[data-layout-workspace=thermo]');await run('document.getElementById("layout-thermo-global").open=true;true');
 await selectRaw('fenster-methode','detail');await clickRaw('#fenster-methode-vorschau');await clickRaw('#fenster-methode-anwenden');
 assert.equal((await read()).windowThermalMode,'detail');assert.deepEqual((await read()).components,modeBefore.components);
 assert.equal(await run('!!document.querySelector("#fenster-vorgabe-uf")'),true);
 await clickRaw('#undo');assert.equal((await read()).windowThermalMode,'pauschal');assert.deepEqual((await read()).components,modeBefore.components);
 console.log('PASS real global method choice: read-only preview, cancel, explicit migration, persistence, switch and undo.');

 // The global mode controls inspector editing, not only the calculation or the global form.
 await click('[data-layout-workspace=thermo]');await click('#plan [data-comp=demo-window]');
 assert.equal(await run('!!document.querySelector("#cu")&&!document.querySelector("#cu").disabled'),true);
 assert.equal(await run('Array.from(document.querySelectorAll("#material-window [data-mat-method] option")).some(e=>e.value==="glazing")'),false);
 assert.equal(await run('document.querySelectorAll("#cuf,#cug,#cpsi,[id^=pane-][id$=-psi],[id^=pane-][id$=-up],[id^=pane-][id$=-panelPsi],[id^=pane-][id$=-ug]").length'),0);
 await select('cu','2.3');assert.equal((await aktuellesFenster()).u,2.3);
 await click('[data-layout-workspace=objekte]');
 assert.equal(await run('!!document.querySelector("#pane-to-panel-0")'),true);
 await click('#pane-to-panel-0');const panel=await aktuellesFenster();assert.equal(panel.panes[0].kind,'panel');assert.equal(panel.panes[0].up,undefined);assert.equal(panel.panes[0].panelPsi,undefined);assert.equal(panel.u,2.3);
 await click('[data-layout-workspace=thermo]');await run('document.getElementById("layout-thermo-global").open=true;true');
 await selectRaw('fenster-methode','detail');await clickRaw('#fenster-methode-vorschau');await clickRaw('#fenster-methode-anwenden');
 assert.equal((await read()).windowThermalMode,'detail');await click('#plan [data-comp=demo-window]');
 assert.equal(await run('!!document.querySelector("#cu")'),false);
 assert.deepEqual(await run('Array.from(document.querySelectorAll("#material-window [data-mat-method] option")).map(e=>e.value)'),['glazing']);
 assert.match(await run('document.querySelector("#window-thermal-status").textContent'),/Up Platte 1.*Ψ Platte 1/);
 assert.equal(await run('document.querySelector("#pane-0-up").value'),'');assert.equal(await run('document.querySelector("#pane-0-panelPsi").value'),'');
 await select('cuf','4');await select('pane-0-up','2');assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/nicht berechenbar/);
 await select('pane-0-panelPsi','0');assert.match(await run('document.querySelector("[data-effective-u]").textContent'),/Berechneter U-Wert/);
 assert.equal((await aktuellesFenster()).u,2.3);
 console.log('PASS scalar-only inspector, unknown opaque detail data, detailed inspector blocks until explicit coefficients, scalar stored independently.');

 // Lock-check happens during preview, not by silently unlocking a thermal room or changing an unrelated room.
 const locked=JSON.parse(await fs.readFile('tests/referenzfaelle/fensterwert-gemeinsame-wand.fixture','utf8'));locked.version=13;locked.windowThermalMode='pauschal';locked.rooms.forEach(r=>r.review.thermal=true);
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(JSON.stringify(locked))+');true');await send('Page.reload',{ignoreCache:true});
 for(let i=0;i<60;i++){if(await run('!!document.querySelector("#fenster-methode")'))break;await pause(100);}
 await click('[data-layout-workspace=thermo]');await run('document.getElementById("layout-thermo-global").open=true;true');
 await selectRaw('fenster-methode','detail');await clickRaw('#fenster-methode-vorschau');
 assert.match(await run('document.querySelector("#fenster-methode-ergebnis").textContent'),/Thermofreigabe zuerst lösen/);
 assert.equal(await run('document.querySelector("#fenster-methode-anwenden").disabled'),true);
 assert.deepEqual(await read(),locked);
 console.log('PASS actual global mode preview blocks affected thermal room locks, without mutation.');




}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const dest=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(dest)===base&&path.basename(dest).startsWith('thermobuilder-windowdefaults-'))await fs.rm(dest,{recursive:true,force:true});}catch{}}
