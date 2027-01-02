import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import http from 'node:http';import {spawn} from 'node:child_process';
import {serveStudio} from '../studio/serve.mjs';
const root=path.resolve('.');let importerAvailable=false,importerRequests=0;
const server=http.createServer(async(req,res)=>{const pathname=new URL(req.url,'http://127.0.0.1').pathname;
 // A test-only wrapper forwards the actual renderer, exposing only already-public read-only projection/pick methods. Actual renderer bytes, input events and application callbacks are unchanged.
 if(pathname==='/scene-3d.mjs'){res.setHeader('content-type','text/javascript; charset=utf-8');return res.end(`import {createScene3D as real} from './__test_scene_3d_actual.mjs';export * from './__test_scene_3d_actual.mjs';export function createScene3D(...args){const api=real(...args);globalThis.__studioTestProjection=Object.freeze({canvas:api.canvas,pick:api.pick,pickComponent:api.pickComponent,projectScreen:api.projectScreen,getView:api.getView});return api;}`);}
 if(pathname==='/__test_scene_3d_actual.mjs'){res.setHeader('content-type','text/javascript; charset=utf-8');return res.end(await fs.readFile(path.join(root,'custom_components/thermobuilder/www/scene-3d.mjs')));}
 if(req.url==='/studio/neon-import.mjs'){importerRequests++;if(!importerAvailable){res.writeHead(404);return res.end();}}if(req.url==='/index.html'){res.setHeader('content-type','text/html; charset=utf-8');return res.end(await fs.readFile(path.join(root,'index.html')));}if(await serveStudio(req,res,new URL(req.url,'http://127.0.0.1').pathname,root))return;res.writeHead(404);res.end();});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-studio-app-'));
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-background-networking','--no-first-run','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));let ws;
try{
 let p='';for(let i=0;i<80;i++){try{p=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}assert.ok(p);
 const tabs=await fetch('http://127.0.0.1:'+p.split(/\r?\n/)[0]+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let n=0;const waiting=new Map(),errors=[];ws.addEventListener('message',e=>{const a=JSON.parse(e.data),b=waiting.get(a.id);if(b){waiting.delete(a.id);a.error?b[1](Error(a.error.message)):b[0](a.result);}if(a.method==='Runtime.exceptionThrown')errors.push(a.params.exceptionDetails.exception?.description??a.params.exceptionDetails.text);});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++n;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 await send('Runtime.enable');await send('Page.navigate',{url:origin+'/studio/'});
 for(let i=0;i<80&&!await run('!!document.querySelector("#scene-host canvas")&&document.querySelectorAll("#room-strip button").length===5');i++)await pause(150);
 assert.match(await run('document.querySelector("#source-badge").textContent'),/DEMO/);
 // Use the actual Studio export action and a local, disposable test download.
 const exportDir=path.join(profile,'export-test');await fs.mkdir(exportDir);
 await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:exportDir});
 const expectedProjectName=await run('document.querySelector("#project-name").textContent');
 const erwarteterDateiname=(await import('../studio/model/shared/projekt-dateiname.mjs')).projektDateiname(expectedProjectName);
 await run('document.querySelector("#project-options").open=true;document.querySelector("#export-model").click();true');
 let exported='';for(let i=0;i<60&&!exported;i++){try{exported=await fs.readFile(path.join(exportDir,erwarteterDateiname),'utf8');}catch{await pause(100);}}
 assert.ok(exported,'Studio project download with project name');assert.equal(JSON.parse(exported).name,expectedProjectName);
 await run('document.querySelector("#project-options").open=false;true');

 assert.equal(await run('document.querySelectorAll("#room-strip button").length'),5,await run('document.querySelector("#status").textContent'));
 assert.ok(await run('!!document.querySelector("#scene-host canvas")||!!document.querySelector("#scene-fallback polygon")'));
 assert.match(await run('document.querySelector("#design-kpi").textContent'),/W/);
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});await pause(300);
 assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'home');
 const infoLabels=()=>run('Array.from(document.querySelectorAll("#scene-info-values dt"),e=>e.textContent)');
 assert.ok((await infoLabels()).includes('Hausverbrauch'));assert.ok((await infoLabels()).includes('Auslegung gesamt'));assert.match(await run('document.querySelector("#design-kpi-label").textContent'),/Haus/);
 const timelineOverlay=()=>run('(()=>{const a=document.querySelector("#scene-wrap").getBoundingClientRect(),t=document.querySelector("#timeline-card").getBoundingClientRect(),bg=getComputedStyle(document.querySelector("#timeline-card")).backgroundColor;return t.top>a.top&&t.bottom<=a.bottom&&t.left>=a.left&&t.right<=a.right&&bg.startsWith("rgba(");})()');
 assert.equal(await run('document.querySelector("#timeline-card").hidden'),true);assert.equal(await run('document.querySelector("#timeline-toggle").getAttribute("aria-expanded")'),'false');await run('document.querySelector("#timeline-toggle").click();true');assert.ok(await timelineOverlay(),'semi-transparent timeline inside 3D at desktop width');if(process.env.THERMO_STUDIO_PREVIEW==='1'){await pause(400);const screenshot=await send('Page.captureScreenshot',{format:'png'});const preview=path.join(os.tmpdir(),'thermobuilder-studio-hud-'+process.pid+'.png');await fs.writeFile(preview,Buffer.from(screenshot.data,'base64'));console.log('Neutral Studio preview: '+preview);}assert.ok(await run('document.querySelector("#studio-nav").hidden&&document.querySelector("#dashboard-stack").hidden&&!document.querySelector("#scene-info").hidden'));await run('document.querySelector("#nav-toggle").click();true');assert.equal(await run('document.querySelector("#studio-nav").hidden'),false);await run('document.querySelector("#nav-toggle").click();document.querySelector("#details-toggle").click();true');assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),false);

 assert.equal(await run('document.querySelectorAll(".td-home-quick .td-nav-tile").length'),4);
 assert.ok(await run('document.querySelector(".td-home-quick .td-nav-tile[data-goto=climate]").textContent.includes("Klima & Wärme")'));
 assert.ok(await run('document.querySelectorAll(".td-room-values").length===4&&!!document.querySelector(".td-room-dot[data-status=valid]")'));
 assert.ok(await run('!!document.querySelector(".td-all-events")'));
 await run('document.querySelector("button[data-home-mode=chart]").click();true');assert.equal(await run('document.querySelectorAll(".td-home-chart").length'),2);assert.ok(await run('document.querySelectorAll(".td-home-chart path[data-series]").length>=4'));assert.equal(await run('document.querySelector("button[data-home-mode=chart]").getAttribute("aria-pressed")'),'true');
 await run('document.querySelector("#overlay").value="temperature";document.querySelector("#overlay").dispatchEvent(new Event("change"));true');assert.equal(await run('document.querySelectorAll(".td-home-chart").length'),2);
 await run('document.querySelector("button[data-home-mode=now]").click();true');assert.equal(await run('document.querySelectorAll(".td-home-quick .td-nav-tile").length'),4);await run('document.querySelector("#details-close").click();true');
 await run('(()=>{window.detailMutationen=0;window.detailBeobachter=new MutationObserver(a=>detailMutationen+=a.length);detailBeobachter.observe(document.querySelector("#dashboard"),{subtree:true,childList:true,characterData:true});return true;})()');
 await run('document.querySelector("#overlay").value="temperature";document.querySelector("#overlay").dispatchEvent(new Event("change"));true');await pause(200);assert.equal(await run('window.detailMutationen'),0,'hidden detail DOM is not rebuilt on render');
 await run('document.querySelector("#details-toggle").click();true');assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),false);assert.ok(await run('document.querySelectorAll(".td-home-quick .td-nav-tile").length===4'));await run('document.querySelector("#details-close").click();window.detailBeobachter.disconnect();true');



 await run('document.querySelector("#overlay").value="activity";document.querySelector("#overlay").dispatchEvent(new Event("change"));true');
 assert.equal(await run('document.querySelectorAll("#scene-host [data-room-label=true]").length'),0,'unselected house has no room-name labels');
 await run('document.querySelector("#exterior").click();true');await pause(450);
 assert.equal(await run('document.querySelectorAll("#scene-host [data-room-label=true]").length'),0,'interior view alone does not display names');
 // Actual mouse pick on the model, not an existing label or hard-coded screen fraction. Use the actual camera's floor projections and real raycast, then dispatch the real click and await its UI effect.
  const findeWohnbereich=async()=>{for(let i=0;i<60;i++){const p=await run(`(()=>{const api=window.__studioTestProjection;if(!api||!api.canvas.isConnected)return null;const v=api.getView(),r=api.canvas.getBoundingClientRect();if(v.transitioning||!v.framesRendered||!v.renderedSurfaces||!v.width||!v.height)return null;const geeignet=(x,y)=>document.elementFromPoint(x,y)===api.canvas&&api.pick(x,y)==='demo-living'&&!api.pickComponent(x,y);const pruefe=(x,y)=>geeignet(x,y)&&geeignet(x+3,y)&&geeignet(x-3,y)&&geeignet(x,y+3)&&geeignet(x,y-3)?{x,y}:null;for(const x of [1.3,2.6,3.9,.65,4.55])for(const y of [1.05,2.1,3.15,.525,3.675]){const p=api.projectScreen([x,y,.03]);if(p){const treffer=pruefe(r.x+p[0]*r.width/v.width,r.y+p[1]*r.height/v.height);if(treffer)return treffer;}}for(let fy=.12;fy<.90;fy+=.065)for(let fx=.12;fx<.90;fx+=.065){const treffer=pruefe(r.x+r.width*fx,r.y+r.height*fy);if(treffer)return treffer;}return null;})()`);if(p)return p;await pause(50);}throw Error('No visible living-room surface in actual WebGL projection');};
  let pnt=await findeWohnbereich();const klicken=async (p,count=1)=>{await send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:count,...p});await send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:count,...p});};
  await klicken(pnt);for(let i=0;i<60&&!await run('document.querySelector("#room-strip .preview")?.dataset.room==="demo-living"&&document.querySelectorAll("#scene-host [data-room-label=true]").length===1');i++)await pause(50);
  assert.equal(await run('document.querySelector("#room-strip .preview")?.dataset.room'),'demo-living','actual WebGL raycast selected Wohnbereich');
  assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'home');assert.match(await run('document.querySelector("#scene-label").textContent'),/Doppelklick/);assert.match(await run('document.querySelector("#scene-info-title").textContent'),/Wohnbereich/);assert.equal(await run('document.querySelectorAll("#scene-host [data-room-label=true]").length'),1);assert.match(await run('document.querySelector("#scene-host [data-room-label=true]").textContent'),/aktive Zustände|Zustand unbekannt|Keine Zustandsdaten/);assert.ok(await run('!!document.querySelector("#scene-host button[aria-pressed=true]")'));assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),true);
 assert.equal(await run('document.querySelector("#scene-host [data-scene-style]").dataset.pulseRoom'),await run('document.querySelector("#room-strip .preview").dataset.room'),'selected floor pulses');
 assert.ok((await infoLabels()).includes('Raum Ist'));assert.ok(!(await infoLabels()).includes('Hausverbrauch'));assert.match(await run('document.querySelector("#design-kpi-label").textContent'),/Raum/);assert.equal(await run('document.querySelector("#outside-kpi-label").textContent'),'Raumtemperatur');
 // Input timestamps reflect physical clicks, not how long a busy renderer/CDP acknowledgement takes.
  const paarKlicken=async(p,abstand,blockiert=false)=>{
    await run(`(()=>{window.klickZeiten=[];const m=e=>klickZeiten.push({eingabe:e.timeStamp,verarbeitet:performance.now()});document.addEventListener('pointerup',m,true);window.klickZeitAbbau=()=>document.removeEventListener('pointerup',m,true);${blockiert?"document.addEventListener('pointerup',()=>{const ende=performance.now()+600;while(performance.now()<ende){}},{once:true});":""}return true;})()`);
    if(!blockiert){await klicken(p,1);await pause(abstand);await klicken(p,1);}
    else{const at=Date.now()/1000;await Promise.all([send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,timestamp:at,...p}),send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,timestamp:at+.02,...p}),send('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:2,timestamp:at+abstand/1000,...p}),send('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:2,timestamp:at+.02+abstand/1000,...p})]);}
    const zeiten=await run('(()=>{klickZeitAbbau();return klickZeiten;})()');assert.equal(zeiten.length,2,'two actual pointerup events');const delta=zeiten[1].eingabe-zeiten[0].eingabe;if(blockiert){assert.ok(Math.abs(delta-abstand)<5,'physical input interval');assert.ok(zeiten[1].verarbeitet-zeiten[0].verarbeitet>=500,'actual renderer queue delay');}else assert.ok(delta>=abstand-5,'two genuinely separated clicks');
  };
  // Wait beyond the prior preview. Two slow single-clicks cannot activate the room.
  await pause(1000);pnt=await findeWohnbereich();await paarKlicken(pnt,550);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'home');
  await pause(700);pnt=await findeWohnbereich();await paarKlicken(pnt,120,true);for(let i=0;i<60&&await run('document.querySelector("#main-grid").dataset.page')!=='room';i++)await pause(50);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room');assert.match(await run('document.querySelector("#page-title").textContent'),/Wohnbereich/);assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),false);assert.match(await run('document.querySelector("#dashboard").innerText'),/Wärmebilanz/);
  assert.equal(await run('document.querySelectorAll("#dashboard .td-device-groups [data-room]").length'),1);await run('document.querySelector("#fit").click();true');await pause(450);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room','fit preserves selected room');assert.match(await run('document.querySelector("#page-title").textContent'),/Wohnbereich/);
 await run('document.querySelector("#back-room").click();true');await pause(450);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'home');

 // Explicitly exercise the animated path regardless of the runner's OS accessibility preference.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 assert.equal(await run('matchMedia("(prefers-reduced-motion: reduce)").matches'),false);
 // A real user zoom-out is a navigation action, not merely a camera adjustment.
 const warteZoom=async(bedingung)=>{for(let i=0;i<60;i++){if(await run(bedingung))return;await pause(50);}throw Error('Zoom/Ansicht timeout: '+bedingung);};
 await run('document.querySelector("#gebaeudekontext").value="unten";document.querySelector("#gebaeudekontext").dispatchEvent(new Event("change"));true');
 await warteZoom('Number(document.querySelector("#scene-host [data-scene-style]").dataset.buildingContextCount)>0');
 await run('document.querySelectorAll("#room-strip button")[1].click();true');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="room"&&Number(document.querySelector("#scene-host [data-scene-style]").dataset.buildingContextCount)===0');
 await pause(450);
 const zoomPunkt=await run('(()=>{const r=document.querySelector("#scene-host canvas").getBoundingClientRect();return {x:r.x+r.width*.5,y:r.y+r.height*.5}})()');
 await send('Input.dispatchMouseEvent',{type:'mouseWheel',deltaX:0,deltaY:-300,...zoomPunkt});
 assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room','zooming in must retain focus');
 await send('Input.dispatchMouseEvent',{type:'mouseWheel',deltaX:0,deltaY:4000,...zoomPunkt});
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&Number(document.querySelector("#scene-host [data-scene-style]").dataset.buildingContextCount)>0');
 // In WebGL too, a wheel event at the clamped home minimum before the
 // focus animation's first frame expresses a real zoom-out, not no input.
 await run('(()=>{const wheel=()=>document.querySelector("#scene-host canvas").dispatchEvent(new WheelEvent("wheel",{deltaY:4000,bubbles:true,cancelable:true}));wheel();document.querySelectorAll("#room-strip button")[1].click();wheel();return true;})()');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&Number(document.querySelector("#scene-host [data-scene-style]").dataset.buildingContextCount)>0');
 // Verify same transition in real SVG fallback; lower level polygons must return.
 await run('window.zoomCanvas=document.querySelector("#scene-host canvas");zoomCanvas.dispatchEvent(new Event("webglcontextlost",{cancelable:true}));true');
 await warteZoom('document.querySelector("#scene-host").hidden&&!!document.querySelector("#scene-fallback [data-building-context]")');assert.equal(await run('document.querySelector("#scene-renderer-status").hidden'),false);assert.doesNotMatch(await run('document.querySelector("#status").textContent'),/WebGL momentan nicht verfügbar/);
 // The same delayed input contract applies to the actual SVG fallback, not just WebGL.
  const svgPunkt=await run(`(()=>{const svg=document.querySelector('#scene-fallback svg');for(const el of svg.querySelectorAll('[data-room]')){const r=el.getBoundingClientRect();for(const fx of [.25,.5,.75])for(const fy of [.25,.5,.75]){const x=r.x+r.width*fx,y=r.y+r.height*fy,t=document.elementFromPoint(x,y),raum=t?.closest('[data-room]');if(raum&&svg.contains(raum)&&raum.getAttribute('data-room')&& !t.closest('[data-comp],[data-heat-arrow],[data-import-issue],[data-import-issue-marker]'))return{x,y,room:raum.getAttribute('data-room')};}}return null;})()`);
  assert.ok(svgPunkt,'actual visible SVG room surface');await pause(700);await paarKlicken({x:svgPunkt.x,y:svgPunkt.y},120,true);
  await warteZoom('document.querySelector("#main-grid").dataset.page==="room"');assert.equal(await run('document.querySelector("#room-strip .active")?.dataset.room'),svgPunkt.room);await run('document.querySelector("#back-room").click();true');await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&!!document.querySelector("#scene-fallback [data-building-context]")');
  console.log('PASS actual WebGL/SVG double clicks use input timestamps despite a 600 ms handler delay; slow clicks remain separate.');
  // A rapid zoom-out just after selecting a room must work even when the previous
 // home camera was already at its minimum scale. This is not a timing wait.
 await run('(()=>{const wheel=()=>document.querySelector("#scene-fallback svg").dispatchEvent(new WheelEvent("wheel",{deltaY:4000,bubbles:true,cancelable:true}));wheel();document.querySelectorAll("#room-strip button")[1].click();wheel();return true;})()');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&!!document.querySelector("#scene-fallback [data-building-context]")');
 // The keyboard must respect explicit direction as well (not merely a
 // decreasing clamped numeric difference).
 await run('(()=>{const svg=document.querySelector("#scene-fallback svg");svg.dispatchEvent(new WheelEvent("wheel",{deltaY:4000,bubbles:true,cancelable:true}));document.querySelectorAll("#room-strip button")[1].click();svg.dispatchEvent(new KeyboardEvent("keydown",{key:"-",bubbles:true,cancelable:true}));return true;})()');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&!!document.querySelector("#scene-fallback [data-building-context]")');
 await run('document.querySelectorAll("#room-strip button")[1].click();true');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="room"&&!document.querySelector("#scene-fallback [data-building-context]")');await pause(450);
 await run('document.querySelector("#scene-fallback svg").dispatchEvent(new WheelEvent("wheel",{deltaY:4000,bubbles:true,cancelable:true}));true');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&!!document.querySelector("#scene-fallback [data-building-context]")');
 // With reduced motion the focus camera jumps to zoom 2 immediately, so a modest
 // keyboard step must keep the room. Four real keyboard steps cross the exit threshold.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 assert.equal(await run('matchMedia("(prefers-reduced-motion: reduce)").matches'),true);
 await run('document.querySelectorAll("#room-strip button")[1].click();document.querySelector("#scene-fallback svg").focus();true');
 await warteZoom('document.querySelector("#main-grid").dataset.page==="room"&&!document.querySelector("#scene-fallback [data-building-context]")');
 for(let i=0;i<4;i++){await send('Input.dispatchKeyEvent',{type:'keyDown',key:'-',code:'Minus'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'-',code:'Minus'});if(i<3)assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room','moderate reduced-motion zoom retains focus');}
 await warteZoom('document.querySelector("#main-grid").dataset.page==="home"&&!!document.querySelector("#scene-fallback [data-building-context]")');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 console.log('PASS reduced motion: modest actual keyboard steps retain focus; threshold exit returns house.');
 await run('zoomCanvas.dispatchEvent(new Event("webglcontextrestored"));true');await warteZoom('document.querySelector("#scene-renderer-status").hidden');
 await warteZoom('!document.querySelector("#scene-host").hidden&&Number(document.querySelector("#scene-host [data-scene-style]").dataset.buildingContextCount)>0');
 await run('document.querySelector("#gebaeudekontext").value="aus";document.querySelector("#gebaeudekontext").dispatchEvent(new Event("change"));true');
 console.log('PASS room zoom-out restores building overview and lower storey in actual WebGL and SVG; zoom-in retains room focus.');

 assert.ok((await infoLabels()).includes('Hausverbrauch'));assert.ok(!(await infoLabels()).includes('Raum Ist'));assert.match(await run('document.querySelector("#design-kpi-label").textContent'),/Haus/);assert.equal(await run('document.querySelector("#outside-kpi-label").textContent'),'Außen');
 await run('if(document.querySelector("#dashboard-stack").hidden)document.querySelector("#details-toggle").click();true');assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),false);assert.ok(await run('!!document.querySelector(".td-nav-tile[data-goto=energy]")'));
 await run('document.querySelector(".td-nav-tile[data-goto=energy]").click();true');assert.equal(await run('document.querySelector("#stage-card").hidden'),true);assert.match(await run('document.querySelector("#dashboard").innerText'),/Energiefluss/);assert.ok(await run('!!document.querySelector(".td-energy-chart")'));assert.match(await run('document.querySelector("#dashboard").innerText'),/kWh/);
 await run('document.querySelector("[data-view=devices]").click();true');assert.equal(await run('document.querySelector("#stage-card").hidden'),true);assert.equal(await run('document.querySelectorAll("#dashboard .td-device-groups [data-room]").length')>=2,true);
 await run('document.querySelector("#back-home").click();true');assert.equal(await run('document.querySelector("#stage-card").hidden'),false);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'home');

 for(const [overlay,phrase] of [['energy','Stärkster'],['lighting','Licht an'],['openings','Fenster/Türen offen'],['ventilation','Lüfter aktiv'],['sensors','verfügbar']]){
  await run('document.querySelector("#overlay").value='+JSON.stringify(overlay)+';document.querySelector("#overlay").dispatchEvent(new Event("change"));true');assert.equal(await run('document.querySelectorAll("#scene-host [data-room-label=true],#scene-fallback [data-room-label]").length'),0);
  let found=false;for(let i=1;i<5;i++){await run('document.querySelectorAll("#room-strip button")['+i+'].click();true');found=await run('[...document.querySelectorAll("#scene-host button")].some(b=>b.title.includes('+JSON.stringify(phrase)+'))||document.querySelector("#scene-fallback").textContent.includes('+JSON.stringify(phrase)+')');await run('document.querySelector("#back-room").click();true');if(found)break;}assert.ok(found,'selected room exposes overlay '+overlay);assert.ok(await run('!document.querySelector("#overlay-legend").hidden&&document.querySelector("#overlay-legend").textContent.includes("Unbekannt / offline")'));
 }
 await run('document.querySelector("#overlay").value="objects";document.querySelector("#overlay").dispatchEvent(new Event("change"));true');
 assert.ok(await run('document.querySelectorAll("#scene-host [data-studio-marker],#scene-fallback text[data-studio-marker]").length>=4'));assert.ok(await run('document.querySelector("[data-studio-marker=demo-marker-unbound]").textContent.includes("nicht verknüpft")'));
 await run('document.querySelector("#theme").value="evening";document.querySelector("#theme").dispatchEvent(new Event("change"));document.querySelector("#overlay").value="temperature";document.querySelector("#overlay").dispatchEvent(new Event("change"));document.querySelectorAll("#room-strip button")[1].click();true');
 assert.match(await run('document.querySelector("#scene-label").textContent'),/Wohnbereich/);
 for(const v of ['climate','energy','devices','schedule','messages','overview']){await run('document.querySelector("[data-view='+v+']").click();true');assert.equal(await run('document.querySelector("#stage-card").hidden'),v!=='overview');}
 const selectedEvent=await run('(()=>{const list=document.querySelector(".tb-timeline-events");const option=[...list.options].find(o=>o.value);if(!option)return null;list.value=option.value;list.dispatchEvent(new Event("change"));return {value:Number(option.dataset.at),label:option.textContent,mode:document.querySelector("#time-mode").textContent}})()');
 assert.ok(selectedEvent&&Number.isFinite(selectedEvent.value)&&selectedEvent.label.length>0,"Accessible event selector contains a recorded moment");assert.match(await run('document.querySelector("#time-mode").textContent'),/Wiedergabe/);
 assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room');assert.match(await run('document.querySelector("#status").textContent'),/Archivereignis.*Nur Ansicht/);
 await run('const range=document.querySelector(".tb-timeline input");range.value=3600000;range.dispatchEvent(new Event("input"));true');assert.match(await run('document.querySelector("#time-mode").textContent'),/Wiedergabe/);
 await run('document.querySelector(".tb-timeline-live").click();true');assert.match(await run('document.querySelector("#time-mode").textContent'),/Aktuell/);
 // Real fallback arrow selects the exact read-only heat-flow model row.
 await run('document.querySelector("#overlay").value="heat";document.querySelector("#overlay").dispatchEvent(new Event("change"));window.heatCanvas=document.querySelector("#scene-host canvas");heatCanvas.dispatchEvent(new Event("webglcontextlost",{cancelable:true}));true');
 for(let i=0;i<60&&!await run('!!document.querySelector("#scene-fallback [data-heat-arrow]")');i++)await pause(50);
 await run(`(()=>{const pfeil=document.querySelector('#scene-fallback [data-heat-arrow]'),target=pfeil.querySelector('line,circle,polygon'),box=target.getBoundingClientRect(),coords={clientX:box.left+box.width/2,clientY:box.top+box.height/2,pointerId:1,button:0,bubbles:true};target.dispatchEvent(new PointerEvent('pointerdown',coords));target.dispatchEvent(new PointerEvent('pointerup',coords));return true;})()`);
 assert.equal(await run('document.querySelector("#heat-detail-dialog").open'),true);assert.match(await run('document.querySelector("#heat-detail-text").textContent'),/Wärmestrom:.*W/);assert.match(await run('document.querySelector("#heat-detail-text").textContent'),/keine gemessene Wärmeleistung/);
 await run('document.querySelector("#heat-detail-close").click();heatCanvas.dispatchEvent(new Event("webglcontextrestored"));true');console.log('PASS Studio heat-arrow SVG fallback opens exact read-only thermal detail.');
 // A short HA light event between two actual five-minute samples must show the exact marker, not the preceding off state.
 await run(`(async()=>{const {createDemo}=await import('/studio/demo.mjs'),{projectKey}=await import('/studio/model.mjs'),{requestHAHistory}=await import('/studio/ha-source.mjs');const model=createDemo(Core).model,end=Date.now()-10000,start=end-300000;
 const marker={id:'timeline-light',room:'demo-living',kind:'light',label:'Neutraler Lichtwechsel',positionCm:[260,210,245],entity:'light.fixture'},rollo={id:'timeline-cover',room:'demo-living',kind:'cover',label:'Neutraler Rollladen',positionCm:[100,40,220],entity:'cover.test',coverOpenings:['demo-living-window']},record=(offset,s,a={})=>({s,a,lu:(start+offset)/1000});
 const history=await requestHAHistory({user:{is_admin:true},config:{unit_system:{temperature:'°C'}},callWS:async()=>({'light.fixture':[record(0,'off'),record(30000,'on',{brightness:128,rgb_color:[10,20,30]}),record(60000,'off')],'cover.test':[record(0,'closed',{current_position:65}),record(120000,'open',{current_position:100})]})},model,{markers:[marker,rollo]},{start,end,now:end,stepMs:300000});
 for(const frame of history.frames){
  frame.radiators={'demo-living-heater':{supply:{status:'valid',value:45}}};
  frame.radiatorSources={'demo-living-heater':{supply:{entity:'sensor.temp',attribute:'',unit:'°C'}}};
  frame.markers.push({id:'invalid-position',room:'demo-living',kind:'sensor',label:'Neutraler Positionsfehler',positionCm:[900,900,100],status:'valid',reading:'21 °C',placementValid:true});
 }
 const file=new File([JSON.stringify({format:'thermobuilder-studio-history',version:1,project:await projectKey(model),history})],'neutral-history.json',{type:'application/json'}),data=new DataTransfer();data.items.add(file);const input=document.querySelector('#history-file');input.files=data.files;input.dispatchEvent(new Event('change'));return true;})()`);
 for(let i=0;i<60&&!await run('document.querySelector("#status").textContent.includes("Passendes Archiv geladen")');i++)await pause(50);
 assert.match(await run('document.querySelector("#status").textContent'),/Passendes Archiv geladen/);
 await run(`(()=>{const list=document.querySelector('.tb-timeline-events'),option=[...list.options].find(o=>o.textContent.includes('Neutraler Lichtwechsel')&&o.textContent.includes('Ein'));if(!option)throw Error('Missing exact light event');list.value=option.value;list.dispatchEvent(new Event('change'));return true;})()`);
 for(let i=0;i<60&&!await run('!!document.querySelector("[data-studio-marker=timeline-light]")');i++)await pause(50);
 assert.match(await run('document.querySelector("[data-studio-marker=timeline-light]")?.textContent??""'),/An.*50 %/);
 assert.equal(await run('!!document.querySelector("[data-studio-marker=invalid-position]")'),false);assert.match(await run('document.querySelector("#dashboard").textContent'),/Neutraler Positionsfehler.*Position ungültig.*21 °C/);
 assert.match(await run('document.querySelector("#status").textContent'),/Archivereignis.*Nur Ansicht/);console.log('PASS actual event click selects a short between-sample light state and marks the exact object.');
 // The real archive import must still reject foreign types, leaf identities and
 // cover geometry despite the indexed model lookup. The last valid replay stays active.
 for(const [art,fehler] of [['radiator','fremde Heizkörper'],['leaf','veränderten Öffnungskontakt'],['cover','geänderte Rollladenöffnungen']]){
  await run(`(async()=>{const {createDemo}=await import('/studio/demo.mjs'),{projectKey}=await import('/studio/model.mjs'),model=createDemo(Core).model,at=Date.now()-10000,frame={at};
   if('${art}'==='radiator')frame.radiators={'demo-living-window':{supply:{status:'valid',value:45}}};
   if('${art}'==='leaf')frame.events=[{id:'foreign-leaf',room:'demo-living',label:'Neutral',at,severity:'info',ziel:{kind:'component',id:'demo-living-window'},kontakt:{componentId:'demo-living-window',leafId:'foreign',status:'valid',open:true}}];
   if('${art}'==='cover')frame.markers=[{id:'foreign-cover',room:'demo-living',kind:'cover',label:'Neutral',positionCm:[100,100,120],status:'valid',coverOpenings:['demo-living-window','demo-kitchen-window'],coverPosition:35}];
   const file=new File([JSON.stringify({format:'thermobuilder-studio-history',version:1,project:await projectKey(model),history:{version:1,source:'history',frames:[frame]}})],'neutral-invalid-history.json',{type:'application/json'}),data=new DataTransfer();data.items.add(file);const input=document.querySelector('#history-file');input.files=data.files;input.dispatchEvent(new Event('change'));return true;})()`);
  for(let i=0;i<60&&!await run(`document.querySelector("#status").textContent.includes(${JSON.stringify(fehler)})`);i++)await pause(50);
  assert.match(await run('document.querySelector("#status").textContent'),new RegExp(fehler));
  assert.match(await run('document.querySelector("[data-studio-marker=timeline-light]")?.textContent??""'),/An.*50 %/);
 }
 console.log('PASS actual archive import accepts measured radiator/source rows; rejects non-radiator, unknown leaf and mismatched cover room without losing replay.');
 // Actual import rejects same-frame sensor ownership conflicts; existing archive remains active.
 await run(`(async()=>{const {createDemo}=await import('/studio/demo.mjs'),{projectKey}=await import('/studio/model.mjs'),model=createDemo(Core).model,at=Date.now()-10000,consumer={room:'demo-living',label:'Neutral',counter:{entity:'sensor.house',value:1}},history={version:1,source:'history',frames:[{at,energyConsumers:[{...consumer,id:'a'},{...consumer,id:'b'}]}]},file=new File([JSON.stringify({format:'thermobuilder-studio-history',version:1,project:await projectKey(model),history})],'neutral-duplicate-consumer.json',{type:'application/json'}),data=new DataTransfer();data.items.add(file);const input=document.querySelector('#history-file');input.files=data.files;input.dispatchEvent(new Event('change'));return true;})()`);
 for(let i=0;i<60&&!await run('document.querySelector("#status").textContent.includes("Einzelverbraucher")');i++)await pause(50);
 assert.match(await run('document.querySelector("#status").textContent'),/Einzelverbraucher/);assert.match(await run('document.querySelector("[data-studio-marker=timeline-light]")?.textContent??""'),/An.*50 %/);
 // Actual contradictory archived cover: both scene marker and room metric must reject 65% open.
 await run('document.querySelector("#overlay").value="openings";document.querySelector("#overlay").dispatchEvent(new Event("change"));true');
 for(let i=0;i<60&&!await run('!!document.querySelector("[data-studio-marker=timeline-cover]")');i++)await pause(50);
 assert.match(await run('document.querySelector("[data-studio-marker=timeline-cover]")?.textContent??""'),/unbekannt|Offline|Störung/i);
 assert.ok(await run(`[...document.querySelectorAll('#scene-host [data-room-label],#scene-fallback [data-room-label]')].some(node=>(node.title??'')?.includes('Rolloposition fehlt / widersprüchlich')||(node.querySelector('title')?.textContent??'').includes('Rolloposition fehlt / widersprüchlich'))`));
 assert.equal(await run(`[...document.querySelectorAll('#scene-host [data-room-label],#scene-fallback [data-room-label]')].some(node=>(node.title??'')?.includes('65 % offen')||(node.querySelector('title')?.textContent??'').includes('65 % offen'))`),false);
 await run(`(()=>{const list=document.querySelector('.tb-timeline-events'),option=[...list.options].find(o=>o.textContent.includes('Neutraler Rollladen')&&o.textContent.includes('Offen'));if(!option)throw Error('Missing cover recovery event');list.value=option.value;list.dispatchEvent(new Event('change'));return true;})()`);
 for(let i=0;i<60&&!await run('(document.querySelector("[data-studio-marker=timeline-cover]")?.textContent??"").includes("100 %")');i++)await pause(50);
 assert.match(await run('document.querySelector("[data-studio-marker=timeline-cover]")?.textContent??""'),/100 %/);
 console.log('PASS actual archived cover state and physical marker agree; inconsistent closed/65 rejected, actual open/100 restored.');

 await run('document.querySelector(".tb-timeline-live").click();true');
 await run('localStorage.setItem("thermoplan-project-v1",JSON.stringify(Core.initial()));document.querySelector("#current-project").click();true');
 assert.match(await run('document.querySelector("#source-badge").textContent'),/MODELL/);assert.equal(await run('document.querySelector("#live-kpi").textContent'),'—');
 assert.equal(await run('document.querySelector(".tb-timeline input").disabled'),true);
 const originalName=await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name');
 for(let i=0;i<80&&await run('document.querySelector("#ha-config").disabled');i++)await pause(100);
 await run('document.querySelector("#ha-config").click();true');assert.ok(await run('!!document.querySelector("#bindings-dialog[open]")'));
 assert.equal(await run('document.querySelector("#bindings-heading").textContent'),'Geräteplanung');
 await run('[...document.querySelectorAll(".binding-consumers button")].find(b=>b.textContent.includes("Geräteobjekt platzieren")).click();true');
 assert.equal(await run('document.querySelector(".binding-marker-row select").options.length>1'),true);
 assert.equal(await run('document.querySelectorAll(".binding-marker-row select").length'),2);
 await run('document.querySelector("#save-binding-profile").click();true');
 for(let i=0;i<80&&await run('document.querySelector("#bindings-dialog").open');i++)await pause(100);
 assert.match(await run('document.querySelector("#status").textContent'),/privat im Browser gespeichert/);
 assert.equal(await run('document.querySelector("#live-kpi").textContent'),'—');
 assert.ok(await run('!!document.querySelector("[data-studio-marker]")'));
 const layout=await run('JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith("thermobuilder-device-layout-v1:"))))');
 assert.equal(layout.markers.length,1);assert.equal(Object.hasOwn(layout.markers[0],'entity'),false);
 await run('document.querySelector("#current-project").click();true');for(let i=0;i<80&&await run('document.querySelector("#ha-config").disabled');i++)await pause(100);
 await run('document.querySelector("#ha-config").click();true');assert.equal(await run('document.querySelectorAll(".binding-marker-row").length'),1);
 const modified={...layout,markers:[{...layout.markers[0],label:'Importiertes Objekt'}]};
 await run('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(JSON.stringify(modified))+'],"plan.json",{type:"application/json"}));const f=document.querySelector("#marker-layout-file");f.files=dt.files;f.dispatchEvent(new Event("change"));return true;})()');
 for(let i=0;i<80&&!await run('document.querySelector("#binding-profile-info").textContent.includes("Dialogentwurf")');i++)await pause(100);
 assert.equal(await run('document.querySelector(".binding-marker-row input").value'),'Importiertes Objekt');
 await run('document.querySelector("#bindings-dialog").close();document.querySelector("#ha-config").click();true');
 assert.equal(await run('document.querySelector(".binding-marker-row input").value'),layout.markers[0].label);
 await run('document.querySelector("#bindings-dialog").close();true');

 await run('document.querySelector("#editor").click();true');
 for(let i=0;i<80&&!await run('!!document.querySelector("#draft-banner")&&!document.querySelector("#draft-banner").classList.contains("hidden")');i++)await pause(100);
 assert.ok(await run('location.hash.startsWith("#studio-draft/")'));
 assert.ok(await run('document.querySelector("#update").hidden'));
 assert.equal(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name'),originalName);
 await run('document.querySelector("#geometry-lock").click();true');
 const draftId=await run('location.hash.slice(14)');
 assert.equal(await run('JSON.parse(sessionStorage.getItem("thermobuilder-studio-draft-v1:'+draftId+'")).geometryLocked'),true);
 assert.equal(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).geometryLocked??false'),false);
 await run('document.querySelector("#studio-open").click();true');
 for(let i=0;i<80&&!await run('!!document.querySelector("#project-name")&&document.querySelector("#project-name").textContent.includes("ThermoPlan")');i++)await pause(100);
 assert.equal(await run('location.hash'),'#editor-preview');
 assert.match(await run('document.querySelector("#source-badge").textContent'),/MODELL/);
 assert.equal(await run('document.querySelector(".tb-timeline input").disabled'),true);
 await run('document.querySelector("#drafts-open").click();true');assert.equal(await run('document.querySelectorAll("#drafts-list .draft-line").length'),1);await run('document.querySelector("#drafts-dialog").close();true');

 await send('Emulation.setDeviceMetricsOverride',{width:390,height:850,deviceScaleFactor:1,mobile:false});
 await pause(500);assert.ok(await run('document.documentElement.scrollWidth<=window.innerWidth+2'));assert.equal(await run('document.querySelector("#timeline-card").hidden'),true);await run('document.querySelector("#timeline-toggle").click();true');assert.ok(await timelineOverlay(),'timeline stays inside 3D on mobile');if(await run('document.querySelector("#dashboard-stack").hidden'))await run('document.querySelector("#details-toggle").click();true');assert.ok(await run('(()=>{const panel=document.querySelector("#dashboard-stack"),scene=document.querySelector("#scene-wrap").getBoundingClientRect(),r=panel.getBoundingClientRect(),close=document.querySelector("#details-close").getBoundingClientRect();return panel.parentElement.id==="scene-wrap"&&r.top>=scene.top&&r.bottom<=scene.bottom&&close.top>=r.top&&close.bottom<=r.bottom&&getComputedStyle(panel).overflowY==="auto"&&document.documentElement.scrollHeight<=innerHeight+1})()'),'mobile details have their own bounded overlay with visible close control, without whole-page scrolling');await run('document.querySelector("#details-close").click();true');assert.equal(await run('document.querySelector("#dashboard-stack").hidden'),true);assert.ok(await timelineOverlay(),'timeline remains usable after closing details');
 await run('document.querySelector("[data-view=energy]").click();true');assert.ok(await run('document.documentElement.scrollWidth<=window.innerWidth+2'));
 // Real file-input entry point: multi-floor JSON is previewed before the active project changes.
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 const neutralFloor=(id,w)=>({id,name:'Etage '+id,elevation:0,height:2.5,rooms:[{id:'room',name:'Neutraler Raum',points:[[0,0],[w,0],[w,3],[0,3]],wall_thickness:[.135,.135,.135,.135],wall_heights:[2.5,2.5,2.5,2.5],ceiling_height:2.5}],openings:[{id:'window',room_id:'room',edge:0,offset:2,width:1,type:'window',sill:1,height:1.1}],furniture:[],walls:[],outdoor:[],placements:[]});
 const floorB=neutralFloor('b',5);floorB.openings=[{...floorB.openings[0],offset:2.5,width:5.1,style:'glass_wall'},{...floorB.openings[0],id:'conflict',offset:5,width:1}];
 floorB.furniture=[{id:'rad',type:'radiator',x:2,z:2.9,rotation:0,w:1,d:.1,h:.6,mount_y:.15}];floorB.outdoor=[{id:'balcony',type:'balcony',points:[[5,0],[6.5,0],[6.5,1],[5.8,1],[5.8,3],[5,3]]}];
 const source={format:'neonplan3d',version:1,building:{version:1,floors:[neutralFloor('a',4),floorB],settings:{wall_exterior:.24,wall_interior:.135}}};
 const loadNeo=()=>run('(()=>{const dt=new DataTransfer();dt.items.add(new File(['+JSON.stringify(JSON.stringify(source))+'],"neutral.json",{type:"application/json"}));const f=document.querySelector("#model-file");f.files=dt.files;f.dispatchEvent(new Event("change"));return true;})()');
 assert.equal(importerRequests,0,'Studio must load even if optional importer is not served');importerAvailable=true;
 const beforeImport=await run('document.querySelector("#project-name").textContent');
 await loadNeo();for(let i=0;i<80&&!await run('document.querySelector("#import-dialog").open');i++)await pause(100);
 assert.equal(await run('document.querySelector("#import-floor").options.length'),2);assert.ok(importerRequests>=1);
 assert.equal(await run('document.querySelector("#project-name").textContent'),beforeImport);
 await run('document.querySelector("#close-import").click();true');
 assert.equal(await run('document.querySelector("#project-name").textContent'),beforeImport);
 await loadNeo();for(let i=0;i<80&&!await run('document.querySelector("#import-dialog").open');i++)await pause(100);
 await run('document.querySelector("#import-floor").value="b";document.querySelector("#import-floor").dispatchEvent(new Event("change"));true');
 assert.match(await run('document.querySelector("#import-summary").textContent'),/Etage b.*1 Räume.*1 Öffnungen/);
 assert.equal(await run('document.querySelector("#confirm-import").disabled'),false);
 await run('document.querySelector("#confirm-import").click();true');
 assert.equal(await run('document.querySelector("#import-dialog").open'),false);
 assert.match(await run('document.querySelector("#project-meta").textContent'),/Nur Geometrie/);
 assert.equal(await run('document.querySelector("#design-kpi").textContent'),'—');
 assert.ok(await run('document.querySelector("#overlay option[value=heat]").disabled'));
 assert.equal(await run('document.querySelector("#import-report").hidden'),false);
 assert.equal(await run('document.querySelector("#toggle-import-issues").hidden'),false);
 assert.equal(await run('document.querySelector("#toggle-import-issues").getAttribute("aria-pressed")'),'false','normal view starts without historical planning markers');assert.equal(await run('!!document.querySelector("#scene-host [data-studio-marker^=import-issue-],#scene-fallback [data-import-issue-marker]")'),false);
 assert.equal(await run('document.querySelector("#overlay-legend").textContent.includes("Import: Konflikt")'),false);
 await run('document.querySelector("#import-report").click();true');assert.ok(await run('document.querySelector("#import-notes").children.length>0'));
 assert.equal(await run('document.querySelector(".import-issue[data-severity=warning] .import-go").textContent'),'Bauteil zeigen');
 assert.equal(await run('document.querySelector(".import-issue[data-severity=error] .import-go").textContent'),'Raum zeigen');
 await run('document.querySelector(".import-issue[data-severity=warning] .import-go").click();true');await pause(450);
 assert.equal(await run('document.querySelector("#import-dialog").open'),false);assert.equal(await run('document.querySelector("#main-grid").dataset.page'),'room');
 assert.equal(await run('document.querySelector("#import-highlight").dataset.severity'),'warning');
 assert.ok(await run('document.querySelector("#overlay-legend").textContent.includes("Import: Konflikt")'),'explicit review still shows the legend');
 assert.match(await run('document.querySelector("#import-highlight-text").textContent'),/Breite.*Höhe.*Abstand.*Wandlänge/);
 assert.equal(await run('document.querySelector("#import-review").hidden'),false);
 await run('document.querySelector("#clear-import-focus").click();document.querySelector("#import-review").open=true;document.querySelector("#import-review-list button").click();true');
 assert.equal(await run('document.querySelector("#import-highlight").hidden'),false);

 assert.ok(await run('!!document.querySelector("#scene-host [data-studio-marker^=import-issue-],#scene-fallback [data-import-issue-marker]")'));
 const marker=await run('(()=>{const b=document.querySelector("#scene-host button[data-import-issue]");return b?b.dataset.importIssue:null})()');
 if(marker){await run('document.querySelector("#clear-import-focus").click();true');await run('document.querySelector("#scene-host button[data-import-issue="+ '+JSON.stringify(marker)+' +"]").click();true');assert.equal(await run('document.querySelector("#import-highlight").hidden'),false);}
 // Renderer switching must remove inactive markers, not simply hide stale DOM.
 if(await run('!!document.querySelector("#scene-host canvas")&&!document.querySelector("#scene-host").hidden')){
  await run('window.markerCanvas=document.querySelector("#scene-host canvas");markerCanvas.dispatchEvent(new Event("webglcontextlost",{cancelable:true}));true');
  assert.equal(await run('document.querySelector("#scene-host").hidden'),true,'fallback activated after context loss');
  assert.equal(await run('!!document.querySelector("#scene-host [data-studio-marker^=import-issue-]")'),false,'inactive WebGL markers cleared');
  assert.ok(await run('!!document.querySelector("#scene-fallback [data-import-issue-marker]")'),'fallback renders current import markers');
  const fallbackOrbit=await run(`(async()=>{const svg=document.querySelector('#scene-fallback svg'),bounds=()=>svg.getAttribute('viewBox').split(' ').map(Number),before=bounds(),frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const event=(type,x)=>svg.dispatchEvent(new PointerEvent(type,{pointerId:113,pointerType:'mouse',button:0,buttons:type==='pointerup'?0:1,clientX:x,clientY:100,bubbles:true,cancelable:true}));event('pointerdown',100);event('pointermove',250);await frame();const rotated=bounds();event('pointerup',250);const vorNavigation=document.querySelector('#main-grid').dataset.page;const zoomOut=()=>svg.dispatchEvent(new WheelEvent('wheel',{deltaY:5000,bubbles:true,cancelable:true}));zoomOut();await frame();const nachNavigation=document.querySelector('#main-grid').dataset.page;zoomOut();await frame();const out=bounds();zoomOut();await frame();return {before,rotated,out,clamped:bounds(),vorNavigation,nachNavigation};})()`);
  assert.equal(fallbackOrbit.rotated[2],fallbackOrbit.before[2],'SVG orbit keeps width unchanged');assert.equal(fallbackOrbit.rotated[3],fallbackOrbit.before[3],'SVG orbit keeps height unchanged');if(fallbackOrbit.vorNavigation==='room')assert.equal(fallbackOrbit.nachNavigation,'home','zoom from selected room first returns to overview');assert.ok(fallbackOrbit.out[2]>=fallbackOrbit.rotated[2]);assert.equal(fallbackOrbit.out[2],fallbackOrbit.clamped[2],'SVG zoom out limit in whole-house overview');
  await run('markerCanvas.dispatchEvent(new Event("webglcontextrestored"));true');
  assert.equal(await run('document.querySelector("#scene-fallback").hidden'),true,'WebGL restored');
  assert.equal(await run('!!document.querySelector("#scene-fallback [data-import-issue-marker]")'),false,'inactive SVG markers cleared');
  assert.ok(await run('!!document.querySelector("#scene-host [data-studio-marker^=import-issue-]")'),'restored WebGL renders current import markers');
  console.log('PASS Studio renderer transition clears inactive import markers and restores current ones');
 }
 await run('document.querySelector("#toggle-import-issues").click();true');assert.equal(await run('document.querySelector("#import-highlight").hidden'),true);
 assert.equal(await run('!!document.querySelector("#scene-host [data-studio-marker^=import-issue-],#scene-fallback [data-import-issue-marker]")'),false);
 await run('document.querySelector("#import-report").click();document.querySelector(".import-issue[data-severity=error] .import-go").click();true');
 assert.equal(await run('document.querySelector("#import-highlight").dataset.severity'),'error');assert.equal(await run('document.querySelector("#toggle-import-issues").getAttribute("aria-pressed")'),'true');
 assert.match(await run('document.querySelector("#project-meta").textContent'),/2 Bauteile.*1 Außenbereiche/);
 await run('document.querySelector("#clear-import-focus").click();true');assert.equal(await run('document.querySelector("#import-highlight").hidden'),true);
 assert.equal(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name'),originalName);
 await run('document.querySelector("#radiator-picker").value="neon-radiator-1";document.querySelector("#radiator-picker").dispatchEvent(new Event("change"));true');
 for(let i=0;i<80&&!await run('!!document.querySelector("#radiator-inspector [data-ri-action=open-editor]")');i++)await pause(100);
 assert.equal(await run('document.querySelector("#radiator-inspector").hidden'),false);
 assert.ok(await run('!document.querySelector("#radiator-inspector [data-ri-field]")&&!!document.querySelector("#radiator-inspector [data-ri-reading=supply]")&&!!document.querySelector("#radiator-inspector [data-ri-action=open-editor]")'),'Studio displays live data only and offers Builder');
 assert.equal(await run('document.querySelector("#design-kpi").textContent'),'—');
 await run('document.querySelector("[data-ri-binding=supply]").value="sensor.temp";document.querySelector("[data-ri-action=bind]").click();true');
 assert.equal(await run('document.querySelector("[data-ri-reading=supply]").dataset.status'),'invalid');
 assert.equal(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name'),originalName);
 const originalRaw=await run('localStorage.getItem("thermoplan-project-v1")');
 await run('localStorage.removeItem("thermoplan-project-v1");document.querySelector("#import-report").click();document.querySelector(".import-issue[data-severity=warning] .import-edit").click();true');

 for(let i=0;i<80&&!await run('!!document.querySelector("#geometry-only-warning")&&!document.querySelector("#geometry-only-warning").hidden');i++)await pause(100);
 assert.ok(await run('!!document.querySelector("#geometry-only-warning")&&!document.querySelector("#geometry-only-warning").hidden'));
 assert.ok(await run('!!document.querySelector("#cwidth")&&!document.querySelector("#cwidth").disabled&&document.querySelector("#inspector .inspector-title").textContent.includes("Fenster")'),'Import report opens exact editable window');
 assert.ok(await run('sessionStorage.getItem("thermobuilder-import-focus-v1")===null'),'Focus handoff consumed');
 assert.ok(await run('document.querySelector("#heat").disabled&&document.querySelector("#csv").disabled&&document.querySelector("#xlsx").disabled'));
 assert.equal(await run('localStorage.getItem("thermoplan-project-v1")'),null);
 await run('localStorage.setItem("thermoplan-project-v1",'+JSON.stringify(originalRaw)+');true');
 assert.equal(await run('JSON.parse(localStorage.getItem("thermoplan-project-v1")).name'),originalName);
 assert.deepEqual(errors,[]);assert.equal((await fetch(origin+'/studio/../.git/config')).status,404);
 console.log('Studio app: browser, demo, orbit, actual overlay, room focus, 24-hour timeline, private model with no simulated data, mobile layout and no private files served PASS');
}finally{ws?.close();child.kill();server.close();await pause(500);try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-studio-app-'))await fs.rm(real,{recursive:true,force:true});}catch{}}
