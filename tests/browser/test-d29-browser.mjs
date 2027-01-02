import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import assert from 'node:assert/strict';
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-d29-')),chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',child=spawn(chrome,['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let ws;
try{
 let file='';for(let i=0;i<100;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0],tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true})});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result)}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result.value;};
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:900,deviceScaleFactor:1,mobile:false});await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});await send('Page.navigate',{url:pathToFileURL(path.resolve('index.html')).href});
 for(let i=0;i<40;i++){if(await run('!!document.querySelector("#iso svg, #iso [data-room]")'))break;await pause(100);}


 assert.equal(await run('!!(document.getElementById("rfu").compareDocumentPosition(document.getElementById("material-floor"))&Node.DOCUMENT_POSITION_FOLLOWING)'),true,'material library follows primary room data');
 assert.equal(await run('document.querySelectorAll("#plan [data-heat-arrow],#iso [data-heat-arrow]").length'),0);
 await run('document.getElementById("arrows").click()');
 assert.ok(await run('document.querySelectorAll("#plan [data-heat-arrow]").length')>0,'actual 2D arrow checkbox produces arrows');
 assert.ok(await run('document.querySelectorAll("#iso [data-heat-arrow]").length')>0,'actual 3D arrow checkbox produces arrows');
 assert.equal(await run('document.getElementById("heat-arrow-status").hidden'),true,'fully calculated arrows have no blocker');
 await run('document.getElementById("arrows").click()');
 assert.equal(await run('document.querySelectorAll("#plan [data-heat-arrow],#iso [data-heat-arrow]").length'),0);
 const modelBeforeAppearance=await run('localStorage.getItem("thermoplan-project-v1")');
 const heat=await run('document.getElementById("heat").checked');
 if(!heat)await run('document.getElementById("heat").click()');
 const thermalFills=await run('Array.from(document.querySelectorAll("#iso polygon[data-wall][data-cut-wall]")).map(e=>e.getAttribute("fill"))');
 assert.ok(thermalFills.some(c=>["#f68e53","#f6be69","#4fb7f0","#b9cfda","#8596a7"].includes(c)),JSON.stringify(thermalFills));
 await run('document.getElementById("heat").click();document.querySelector("[data-view=iso]").click()');
 await pause(450);
 const colors=await run('(()=>{const get=q=>Array.from(document.querySelectorAll(q)).map(e=>getComputedStyle(e).fill);return{wall:get("#iso polygon[data-wall][data-cut-wall]"),glass:get("#iso polygon[data-part=glass]"),frame:get("#iso polygon[data-part=frame]"),radiator:get("#iso polygon[data-radiator=true]"),canvas:getComputedStyle(document.getElementById("iso")).backgroundImage};})()');
 assert.ok(colors.wall.includes("rgb(235, 238, 240)"),JSON.stringify(colors));
 assert.ok(colors.glass.includes("rgb(82, 165, 214)"),JSON.stringify(colors));
 assert.ok(colors.frame.includes("rgb(65, 77, 88)"),JSON.stringify(colors));
 assert.ok(colors.radiator.includes("rgb(255, 253, 250)"),JSON.stringify(colors));
 assert.ok(colors.canvas.includes("radial-gradient"));
 if(process.env.THERMO_LAYOUT_PREVIEW==='1'){const preview=await send('Page.captureScreenshot',{format:'png'});const output=path.join(os.tmpdir(),'thermobuilder-layout-contrast-'+process.pid+'.png');await fs.writeFile(output,Buffer.from(preview.data,'base64'));console.log('Neutral layout preview: '+output);}
 const hit=await run('(()=>{const el=document.querySelector("#iso polygon[data-part=glass][data-comp=demo-window]");el.scrollIntoView({block:"center",inline:"center"});const rect=el.getBoundingClientRect(),x=rect.left+rect.width/2,y=rect.top+rect.height/2;return{x,y,actual:document.elementFromPoint(x,y)?.getAttribute("data-comp"),visible:x>=0&&y>=0&&x<innerWidth&&y<innerHeight};})()');
 assert.ok(hit.visible&&hit.actual==="demo-window",JSON.stringify(hit));
 await send('Input.dispatchMouseEvent',{type:"mousePressed",x:hit.x,y:hit.y,button:"left",buttons:1,clickCount:1});
 await send('Input.dispatchMouseEvent',{type:"mouseReleased",x:hit.x,y:hit.y,button:"left",buttons:0,clickCount:1});
 await pause(450);
 const selected=await run('Array.from(document.querySelectorAll("#iso [data-layout-selected=true]")).map(e=>e.getAttribute("data-comp"))');
 assert.ok(selected.includes("demo-window"),JSON.stringify(selected));
 await run('document.getElementById("edit-glass").click()');await pause(200);
 assert.equal(await run('document.getElementById("cga").closest(".window-subpart").hidden'),false);
 assert.equal(await run('document.getElementById("cft").closest(".window-subpart").hidden'),true);
 await run('document.getElementById("edit-frame").click()');await pause(200);
 assert.equal(await run('document.getElementById("cga").closest(".window-subpart").hidden'),true);
 assert.equal(await run('document.getElementById("cft").closest(".window-subpart").hidden'),false);

 assert.equal(await run('localStorage.getItem("thermoplan-project-v1")'),modelBeforeAppearance);
 console.log('PASS CAD contrast: actual rendered neutral wall/glass/frame/radiator colors, preserved thermal overlay, visible selected pane, no model mutation.');
 const old=await run('localStorage.getItem("thermoplan-project-v1")');
 const preset=async n=>{await run(`(()=>{const e=document.getElementById("camera-preset");e.value=${JSON.stringify(n)};e.dispatchEvent(new Event("change"))})()`);await pause(450);};
 await preset('top');assert.equal(await run('+document.getElementById("pitch").value'),Math.PI/2);
 await preset('outside');assert.equal(await run('document.getElementById("side-view").value'),'outside');
 await run('document.getElementById("toggle-left").click();document.getElementById("toggle-right").click();document.querySelector("[data-view=iso]").click()');
 assert.equal(await run('document.getElementById("left-sidebar").hidden&&document.getElementById("right-sidebar").hidden'),true);
 await preset('inside');const rect=await run('(()=>{const e=document.getElementById("iso");e.scrollIntoView({block:"center"});const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2}})()');
 const get=()=>run('({yaw:+document.getElementById("yaw").value,box:document.getElementById("iso").getAttribute("viewBox").split(" ").map(Number)})');
 const before=await get(),pt=(x,y,id)=>({x,y,id}),touch=(type,points)=>send('Input.dispatchTouchEvent',{type,touchPoints:points});
 await touch('touchStart',[pt(rect.x,rect.y,1)]);await touch('touchMove',[pt(rect.x+55,rect.y-25,1)]);await touch('touchEnd',[]);assert.notEqual((await get()).yaw,before.yaw);
 const pre=await get();await touch('touchStart',[pt(rect.x-50,rect.y,1),pt(rect.x+50,rect.y,2)]);await touch('touchMove',[pt(rect.x-90,rect.y,1),pt(rect.x+90,rect.y,2)]);await touch('touchEnd',[]);assert.ok((await get()).box[2]<pre.box[2]);
 assert.equal(await run('localStorage.getItem("thermoplan-project-v1")'),old);console.log('PASS actual headless Chromium: animated presets, responsive hidden panels, native multitouch orbit/pinch, model unchanged');

 await run('(()=>{const key="thermoplan-project-v1",m=JSON.parse(localStorage.getItem(key))||Core.initial();m.geometryOnly=true;localStorage.setItem(key,JSON.stringify(m))})()');
 await send('Page.reload',{ignoreCache:true});let blocked=false;
 for(let i=0;i<50;i++){if(await run('!!document.getElementById("arrows")?.disabled')){blocked=true;break;}await pause(100);}
 assert.ok(blocked,'geometry-only mode deliberately refuses load arrows');
 assert.equal(await run('document.getElementById("heat-arrow-status").hidden'),false);
 assert.ok(await run('document.getElementById("heat-arrow-status").textContent.includes("nur Geometrie")'));
 assert.equal(await run('document.querySelectorAll("#plan [data-heat-arrow],#iso [data-heat-arrow]").length'),0);
 console.log('PASS geometry-only arrow explanation, no fabricated flows; actual complete-model 2D/3D arrows independently toggle; frame/glass controls contextual.');
}finally{ws?.close();child.kill();await new Promise(r=>setTimeout(r,500));try{const target=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(target)===base&&path.basename(target).startsWith("thermobuilder-d29-"))await fs.rm(target,{recursive:true,force:true});}catch{}}
