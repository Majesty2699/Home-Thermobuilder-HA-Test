import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {spawn} from 'node:child_process';
import {studioRoomMetric,overlayLegend,coverOverlay} from '../studio/scene.mjs';

const r={r:{id:'demo',sensor:'sensor.temp'},load:218.4};
assert.equal(studioRoomMetric(r,{},'heat').text,'218 W (Modell)');
assert.equal(studioRoomMetric(r,{},'heat').color,null);assert.equal(studioRoomMetric({...r,load:null},{},'heat').color,null);assert.equal(studioRoomMetric({...r,load:null},{},'heat').text,'Modellwert fehlt');
assert.equal(studioRoomMetric(r,{live:{temps:{demo:null}}},'temperature').status,'invalid');
assert.equal(studioRoomMetric({r:{id:'demo'}},{},'humidity').status,'unbound');
assert.equal(studioRoomMetric(r,{live:{temps:{demo:21.3}}},'temperature').text,'21,3 °C');
assert.equal(studioRoomMetric(r,{live:{temps:{demo:21.3},status:{rooms:{demo:{temps:{status:'invalid'}}}}}},'temperature').value,null);
assert.equal(studioRoomMetric(r,{co2:{demo:{value:950,status:'valid'}}},'co2').text,'950 ppm');
assert.equal(studioRoomMetric(r,{co2:{demo:{value:0,status:'invalid'}}},'co2').status,'invalid');
const overlayModel={components:[{id:'win',room:'demo',type:'window',contactSensor:'sensor.temp'},{id:'vent',room:'demo',type:'ventilation',ventStatus:'fan.test'}]};
const overlayData={live:{temps:{demo:20},humidity:{demo:48},components:{win:{status:'valid',open:true},vent:{status:'valid',running:true,direction:'supply'}}},devices:[{id:'lamp',room:'demo',kind:'light',state:'on',brightness:80},{id:'shade',room:'demo',kind:'cover',state:'open',position:35},{id:'fan.test',room:'demo',kind:'fan',state:'on'}],energyConsumers:[{id:'one',room:'demo',label:'Neutral',powerEntity:'sensor.solar',powerW:120,counter:null},{id:'two',room:'demo',label:'Second',powerEntity:'sensor.grid',powerW:80,counter:null}]};
assert.match(studioRoomMetric(r,overlayData,'lighting',overlayModel).text,/1\/1 Licht an.*80 %/);
assert.match(studioRoomMetric(r,overlayData,'openings',overlayModel).text,/1 Fenster\/Türen offen.*35 % offen/);
assert.equal(studioRoomMetric(r,overlayData,'openings',overlayModel).value,1,'roller position does not count as an open window');
assert.equal(studioRoomMetric(r,overlayData,'openings',overlayModel).color,null);
assert.equal(studioRoomMetric(r,{},'openings',overlayModel).color,null);
assert.equal(studioRoomMetric(r,{devices:[{room:'demo',kind:'cover',state:'open',position:70}]},'openings',{}).value,0);

assert.match(studioRoomMetric(r,overlayData,'ventilation',overlayModel).text,/1\/1 Lüfter aktiv.*1 Zuluft/);
assert.equal(studioRoomMetric(r,overlayData,'energy').value,120);
assert.equal(studioRoomMetric(r,{energyConsumers:[{room:'demo',counter:{entity:'sensor.house',value:null}}]},'energy').status,'invalid');
assert.equal(studioRoomMetric(r,{devices:[{room:'demo',kind:'light',state:'unavailable'}]},'lighting').status,'invalid');
assert.equal(studioRoomMetric(r,{},'ventilation').status,'unbound');
assert.equal(studioRoomMetric(r,{live:{temps:{demo:null}}},'sensors').status,'invalid');
assert.equal(studioRoomMetric(r,{devices:[{room:'demo',kind:'cover',state:'stopped',position:null}]},'openings').status,'invalid');
assert.ok(overlayLegend('energy').some(q=>q[1]==='Unbekannt / offline'));assert.deepEqual(overlayLegend('none'),[]);
const {overlayFarbskala}=await import('../studio/view/shared/raum-messwertanzeige.mjs');for(const art of ['humidity','co2']){const skala=overlayFarbskala(art),daten=wert=>({live:{humidity:{demo:wert}},co2:{demo:wert}});for(const [wert,farbe] of skala.anker)assert.equal(studioRoomMetric(r,daten(wert),art).color,farbe);assert.equal(skala.modus,'verlauf');}
import {temperaturPaletten,standardTemperaturSkala,validiereTemperaturSkala,sichereTemperaturSkala,temperaturFarbe,temperaturLegende} from '../studio/temperatur-farbskala.mjs';
const palette=validiereTemperaturSkala({untereGrenze:19.5,obereGrenze:23,kalt:'#112233',normal:'#445566',warm:'#778899'});assert.deepEqual([temperaturFarbe(19.49,palette),temperaturFarbe(19.5,palette),temperaturFarbe(23,palette),temperaturFarbe(23.01,palette),temperaturFarbe(null,palette)],[palette.kalt,palette.normal,palette.normal,palette.warm,null]);assert.deepEqual(temperaturLegende(palette).map(([farbe])=>farbe),[palette.kalt,palette.normal,palette.warm]);assert.throws(()=>validiereTemperaturSkala({...palette,obereGrenze:18}));assert.deepEqual(sichereTemperaturSkala({}),standardTemperaturSkala);assert.equal(studioRoomMetric(r,{live:{temps:{demo:19}}},'temperature',{},palette).color,palette.kalt);assert.notEqual(studioRoomMetric(r,{live:{temps:{demo:null}}},'temperature',{},palette).color,palette.kalt);assert.equal(overlayLegend('temperature',palette)[0][0],palette.kalt);
assert.equal(temperaturPaletten.length,4);const verlauf=validiereTemperaturSkala({...standardTemperaturSkala,kalt:'#0000ff',normal:'#ffffff',warm:'#ff0000',modus:'verlauf'});assert.deepEqual([17,18,19.5,21,22.5,24,25,null].map(wert=>temperaturFarbe(wert,verlauf)),['#0000ff','#0000ff','#8080ff','#ffffff','#ff8080','#ff0000','#ff0000',null]);assert.equal(temperaturLegende(verlauf)[1][1],'21 \u00b0C');assert.throws(()=>validiereTemperaturSkala({...verlauf,modus:'falsch'}));
import {markerPosition} from '../studio/model.mjs';
const lshape={h:2.5,rects:[[1,2,4,2],[1,4,2,2]]};
assert.deepEqual(markerPosition(lshape,[100,300,120]),[2,5,1.2]);assert.equal(markerPosition(lshape,[300,300,120]),null);assert.equal(markerPosition(lshape,[100,100,251]),null);assert.equal(markerPosition(lshape,[100.2,100,120]),null);
const polygon={h:3,points:[[0,0],[4,0],[4,2],[2,2],[2,4],[0,4]]};assert.ok(markerPosition(polygon,[100,300,100]));assert.equal(markerPosition(polygon,[300,300,100]),null);
const shadeModel={components:[{id:'win',room:'demo',wall:'north',type:'window',offset:.2,width:1,sill:1,height:1.1,groupId:'g'},{id:'door',room:'demo',wall:'north',type:'balcony',offset:1.2,width:1,sill:0,height:2.1,groupId:'g'}]};
const shade={id:'shade',room:'demo',kind:'cover',label:'Neutral',status:'valid',coverOpenings:['win','door'],coverPosition:35};
const physical=coverOverlay(shadeModel,{markers:[shade]},{markers:[{...shade,coverPosition:100}]});
assert.equal(physical.win.top,2.1);assert.equal(physical.door.bottom,0);assert.equal(physical.win.previousPosition,100);assert.equal(physical.door.position,35);
assert.equal(coverOverlay(shadeModel,{markers:[{...shade,status:'invalid'}]}).win.position,null);
assert.equal(coverOverlay(shadeModel,{markers:[{...shade,coverOpenings:['missing']}]}).win,undefined);
const root=path.resolve('.');
const keys={
 '/core.js':'core.js',
 '/materials.js':'materials.js',
 '/studio/scene.mjs':'studio/scene.mjs',
 '/studio/messwerte.mjs':'studio/messwerte.mjs',
 '/studio/model/shared/messwerte.mjs':'studio/model/shared/messwerte.mjs','/studio/model/shared/thermische-messquelle.mjs':'studio/model/shared/thermische-messquelle.mjs','/studio/model/shared/import-pruefung.mjs':'studio/model/shared/import-pruefung.mjs',
 '/studio/model/shared/energie-zaehlerrollen.mjs':'studio/model/shared/energie-zaehlerrollen.mjs',
 '/studio/model/shared/energie-statistik.mjs':'studio/model/shared/energie-statistik.mjs','/studio/model/shared/heizkoerper-leistung.mjs':'studio/model/shared/heizkoerper-leistung.mjs','/studio/model/shared/heizenergie-verlauf.mjs':'studio/model/shared/heizenergie-verlauf.mjs','/studio/model/shared/geraete-messwerte.mjs':'studio/model/shared/geraete-messwerte.mjs','/studio/model/shared/kontakt-messquelle.mjs':'studio/model/shared/kontakt-messquelle.mjs','/studio/model/shared/lueftungs-messquelle.mjs':'studio/model/shared/lueftungs-messquelle.mjs',
 '/studio/model.mjs':'studio/model.mjs',
 '/studio/pane-leaf.mjs':'studio/pane-leaf.mjs',
 '/studio/outdoor.mjs':'studio/outdoor.mjs','/studio/model/gebaeude/aussenbereiche.mjs':'studio/model/gebaeude/aussenbereiche.mjs','/studio/services/aussenbereich-import.mjs':'studio/services/aussenbereich-import.mjs',
 '/studio/gebaeudekontext.mjs':'studio/gebaeudekontext.mjs',
 '/studio/model/gebaeude/umgebung.mjs':'studio/model/gebaeude/umgebung.mjs',
 '/studio/statusmeldungen.mjs':'studio/statusmeldungen.mjs',
 '/studio/freie-messrollen.mjs':'studio/freie-messrollen.mjs',
 '/studio/freie-messrollen-editor.mjs':'studio/freie-messrollen-editor.mjs',
 '/studio/zuordnungsprofil-transfer.mjs':'studio/zuordnungsprofil-transfer.mjs',
 '/studio/zuordnungsprofil-editor.mjs':'studio/zuordnungsprofil-editor.mjs',
 '/studio/temperatur-farbskala.mjs':'studio/temperatur-farbskala.mjs',
 '/studio/temperatur-skala-editor.mjs':'studio/temperatur-skala-editor.mjs',
 '/studio/tageslicht.mjs':'studio/tageslicht.mjs',
 '/studio/view/shared/himmelsverlauf-anzeige.mjs':'studio/view/shared/himmelsverlauf-anzeige.mjs','/studio/model/shared/himmelsverlauf.mjs':'studio/model/shared/himmelsverlauf.mjs','/studio/vendor/suncalc-2.1.4/index.mjs':'studio/vendor/suncalc-2.1.4/index.mjs',
 '/studio/view/shared/raum-messwertanzeige.mjs':'studio/view/shared/raum-messwertanzeige.mjs',
 '/studio/view/shared/szenen-eingaben.mjs':'studio/view/shared/szenen-eingaben.mjs',
 '/studio/model/shared/projekt-dateiname.mjs':'studio/model/shared/projekt-dateiname.mjs','/studio/model/shared/ansichtsprofil.mjs':'studio/model/shared/ansichtsprofil.mjs',
 '/studio/model/shared/planer-ansichtsvertrag.mjs':'studio/model/shared/planer-ansichtsvertrag.mjs',
 '/studio/services/lokales-ansichtsprofil.mjs':'studio/services/lokales-ansichtsprofil.mjs',
 '/studio/model/shared/ansicht-zustand.mjs':'studio/model/shared/ansicht-zustand.mjs',
 '/studio/model/shared/messwert-farbskala.mjs':'studio/model/shared/messwert-farbskala.mjs',
 '/studio/view/shared/messwert-skala-editor.mjs':'studio/view/shared/messwert-skala-editor.mjs',
 '/studio/view/shared/raum-info.mjs':'studio/view/shared/raum-info.mjs',
 '/studio/view/shared/detail-render-ablauf.mjs':'studio/view/shared/detail-render-ablauf.mjs',
 '/studio/insights.mjs':'studio/insights.mjs',
 '/scene-3d.mjs':'custom_components/thermobuilder/www/scene-3d.mjs',
 '/three/three.module.min.js':'custom_components/thermobuilder/www/three/three.module.min.js',
 '/three/three.core.min.js':'custom_components/thermobuilder/www/three/three.core.min.js',
};
const page=`<!doctype html><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>#host,#fallback,#fallback2,#host2{width:680px;height:420px}</style>
<div id="host"></div><div id="fallback"></div><div id="host2"></div><svg id="fallback2"></svg>
<script src="/materials.js"></script><script src="/core.js"></script>
<script type="module">
import {createStudioScene} from '/studio/scene.mjs';
import {createScene3D} from '/scene-3d.mjs';
try {
 const model=Core.initial(); model.rooms[0].sensor='sensor.demo_temperature';
 const snapshot={live:{outside:2,temps:{demo:21},humidity:{demo:50},thermostats:{demo:20},targets:{demo:21},components:{}}};
 const result=Core.calc(model,'design');const data={model,result,snapshot,theme:'neon',overlay:'temperature',fit:true};
 const errors=[],selections=[],fallbackSelections=[],previews=[],componentSelections=[];
 let actualRenderer,actualSurfaces=[];const rendererFactory=(host,options)=>{actualRenderer=createScene3D(host,options);const original=actualRenderer.setSurfaces;actualRenderer.setSurfaces=(surfaces,...args)=>{actualSurfaces=surfaces;return original(surfaces,...args);};return actualRenderer;};
 const api=createStudioScene({host:document.querySelector('#host'),fallback:document.querySelector('#fallback'),core:Core,rendererFactory,onRoomSelect:id=>selections.push(id),onError:e=>errors.push(String(e))});
 const fallback=createStudioScene({host:document.querySelector('#host2'),fallback:document.querySelector('#fallback2'),core:Core,roomActivation:'double',onRoomSelect:id=>fallbackSelections.push(id),onRoomPreview:id=>previews.push(id),onComponentSelect:(id,hit)=>componentSelections.push([id,hit?.part]),onError:e=>errors.push(String(e)),rendererFactory:()=>{throw Error('test fallback');}});
 api.update(data);fallback.update(data);
 window.fixture={api,fallback,data,errors,selections,fallbackSelections,previews,componentSelections,actualRenderer,get actualSurfaces(){return actualSurfaces;}};
}catch(e){window.failure=String(e.stack||e);}
</script>`;
const server=http.createServer(async(req,res)=>{try{
 const route=new URL(req.url,'http://127.0.0.1').pathname;if(route==='/'){res.setHeader('content-type','text/html');return res.end(page);}
 if(!keys[route]){res.writeHead(404);return res.end();}
 res.setHeader('content-type','application/javascript');res.end(await fs.readFile(path.join(root,keys[route])));
}catch(err){res.writeHead(500);res.end(String(err));}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const profile=await fs.mkdtemp(path.join(os.tmpdir(),'thermobuilder-studio-scene-'));
const chrome=process.env.CHROME_BIN||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const child=spawn(chrome,['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:'ignore',windowsHide:true});
let ws;
const pause=ms=>new Promise(r=>setTimeout(r,ms));
try{
 let file='';for(let i=0;i<80;i++){try{file=await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8');break;}catch{await pause(100);}}
 assert.ok(file,'Chrome DevTools port ready');
 const port=file.split(/\r?\n/)[0];const tabs=await fetch('http://127.0.0.1:'+port+'/json').then(r=>r.json());ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 await new Promise((ok,no)=>{ws.addEventListener('open',ok,{once:true});ws.addEventListener('error',no,{once:true});});
 let num=0;const waiting=new Map();ws.addEventListener('message',e=>{const a=JSON.parse(e.data),p=waiting.get(a.id);if(p){waiting.delete(a.id);a.error?p[1](Error(a.error.message)):p[0](a.result);}});
 const send=(method,params={})=>new Promise((ok,no)=>{const id=++num;waiting.set(id,[ok,no]);ws.send(JSON.stringify({id,method,params}));});
 const run=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result.value;};
 await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/'});
 for(let i=0;i<70&&!await run('!!window.fixture||!!window.failure');i++)await pause(100);
 assert.equal(await run('window.failure||null'),null);
 for(let i=0;i<70&&!await run('!!document.querySelector("#host canvas")');i++)await pause(100);
 assert.equal(await run('!!document.querySelector("#host canvas")'),true,JSON.stringify(await run('({fixture:!!window.fixture,failure:window.failure,errors:window.fixture?.errors,resources:performance.getEntriesByType("resource").filter(r=>r.responseStatus>=400).map(r=>({name:r.name,status:r.responseStatus}))})')));
 assert.equal(await run('document.querySelector("#host").hidden'),false);
 assert.equal(await run('document.querySelector("#fallback").hidden'),true);
 assert.equal(await run('document.querySelector("#host [data-scene-style]").dataset.sceneStyle'),'neon');
 assert.match(await run('document.querySelector("#host button").textContent'),/21,0 °C/);
 assert.equal(await run('document.querySelector("#fallback2").hidden'),false);
 assert.ok(await run('document.querySelectorAll("#fallback2 polygon").length')>0);
 assert.match(await run('document.querySelector("#fallback2 text[data-room]").textContent'),/21,0 °C/);
 // #178: timestamp-only snapshots must not schedule an idle GPU frame.
 const frameMessung=await run(`(async()=>{const {api,actualRenderer}=fixture,data={...fixture.data,fit:false,previewRoom:null},view=()=>actualRenderer.getView(),rahmen=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),settled=async()=>{let alt=view().framesRendered,gleich=0;const limit=performance.now()+8000;while(performance.now()<limit){await rahmen();const neu=view().framesRendered;gleich=neu===alt?gleich+1:0;alt=neu;if(gleich>=3&&!view().presentationTransitionActive)return alt;}throw Error('GPU nicht im Ruhezustand');};api.update(data);const vor=await settled(),label=()=>document.querySelector('#host button[data-room-label]'),markup=label().outerHTML;for(let i=0;i<5;i++){api.update({...data,snapshot:{...data.snapshot,at:1700000000000+i*1000}});await rahmen();}const nach=await settled();const gleich=label().outerHTML===markup;api.previewRoom('demo');await rahmen();const selected=label().getAttribute('aria-pressed'),pulse=actualRenderer.layer.dataset.pulseRoom;api.update({...data,overlay:'openings',previewRoom:'demo'});await rahmen();const noPulse=actualRenderer.layer.dataset.pulseRoom,stillSelected=label().getAttribute('aria-pressed');api.update(data);await settled();return {vor,nach,frames:nach-vor,gleich,selected,pulse,noPulse,stillSelected};})()`);
 console.log('GPU idle timestamp-only frame measurement:',JSON.stringify(frameMessung));assert.equal(frameMessung.frames,0);assert.equal(frameMessung.gleich,true);assert.equal(frameMessung.selected,'true');assert.equal(frameMessung.pulse,'demo');assert.equal(frameMessung.noPulse,'');assert.equal(frameMessung.stillSelected,'true');
 // #175: the real scene adapter, not a synthetic renderer, receives 20 new
 // measurement timestamps without a visual change. Track the actual SVG node
 // and wrap exactly the production projection entrypoint during those updates.
 const labelMessung=await run(`(()=>{const data={...fixture.data,fit:false},svg=document.querySelector('#fallback2');fixture.fallback.update(data);const label=()=>svg.querySelector('text[data-room-label]'),alt=label(),markup=alt.outerHTML,original=Core.projectIso;let projektionen=0,ersetzt=0;Core.projectIso=(...args)=>{projektionen++;return original(...args)};try{for(let i=0;i<20;i++){fixture.fallback.update({...data,snapshot:{...data.snapshot,at:1700000000000+i*1000}});if(label()!==alt)ersetzt++;}return {ersetzt,projektionen,markupGleich:label().outerHTML===markup};}finally{Core.projectIso=original;}})()`);
 console.log('SVG labels, 20 timestamp-only updates:',JSON.stringify(labelMessung));assert.deepEqual(labelMessung,{ersetzt:0,projektionen:0,markupGleich:true});
 const labelAenderung=await run(`(()=>{const data={...fixture.data,fit:false,snapshot:{...fixture.data.snapshot,markers:[{id:'neutral-marker',room:'demo',kind:'sensor',label:'Neutral',positionCm:[100,100,120],status:'valid',reading:'21 °C'}]}},svg=document.querySelector('#fallback2'),label=()=>svg.querySelector('text[data-room-label]'),marker=()=>svg.querySelector('text[data-studio-marker=neutral-marker]');fixture.fallback.update(data);const alt=label(),altMarker=marker(),altPosition=[alt.getAttribute('x'),alt.getAttribute('y')].join('|');fixture.fallback.update({...data,snapshot:{...data.snapshot,live:{...data.snapshot.live,temps:{demo:23.5}}}});const temperatur={text:label().textContent,changed:label()!==alt,markerGleich:marker()===altMarker};fixture.fallback.update({...data,snapshot:{...data.snapshot,markers:[{...data.snapshot.markers[0],positionCm:[200,100,120]}]}});const markerPosition={changed:marker()!==altMarker,x:marker().getAttribute('x'),altX:altMarker.getAttribute('x')};fixture.fallback.update({...data,raumlabelModus:'auswahl'});const verborgen=!label();fixture.fallback.previewRoom('demo');const vorschau=label()?.getAttribute('stroke');fixture.fallback.setPerspective({yaw:.25,pitch:.7});const kamera=[label()?.getAttribute('x'),label()?.getAttribute('y')].join('|')!==altPosition;fixture.fallback.previewRoom(null);const erneutVerborgen=!label();fixture.fallback.setPerspective({yaw:-.65,pitch:.63});fixture.fallback.update(fixture.data);return {temperatur,markerPosition,verborgen,vorschau,kamera,erneutVerborgen};})()`);
 assert.match(labelAenderung.temperatur.text,/23,5 °C/);assert.equal(labelAenderung.temperatur.changed,true);assert.equal(labelAenderung.temperatur.markerGleich,true);assert.equal(labelAenderung.markerPosition.changed,true);assert.notEqual(labelAenderung.markerPosition.x,labelAenderung.markerPosition.altX);assert.equal(labelAenderung.verborgen,true);assert.equal(labelAenderung.vorschau,'#75e6fa');assert.equal(labelAenderung.kamera,true);assert.equal(labelAenderung.erneutVerborgen,true);
 console.log('PASS changed temperature, moved marker, selection, hidden labels and camera projection stay current; other label nodes survive.');
 const fallbackInvalidierung=await run(`(()=>{const data={...fixture.data,fit:false},svg=document.querySelector('#fallback2'),label=()=>svg.querySelector('text[data-room-label=demo]');fixture.fallback.update(data);const original=label(),originalX=Number(original.getAttribute('x'));const modell=structuredClone(data.model),raum=Core.freshRoom('Neutraler Nebenraum',8,0,3,3);raum.id='neutral-room';modell.rooms.push(raum);const result=Core.calc(modell,'design');const neu={...data,model:modell,result};fixture.fallback.update(neu);const target=result.rooms.find(r=>r.r.id==='demo'),view=fixture.fallback.getPerspective(),erwartet=Core.projectIso(modell,view.yaw,view.pitch,[...Core.roomLabelAnchor(target.r,target.g),.12]),wechselLabel=label(),wechsel=[Number(wechselLabel.getAttribute('x')),Number(wechselLabel.getAttribute('y'))];fixture.fallback.update({...neu,fit:true});const fitLabel=label(),fit=[Number(fitLabel.getAttribute('x')),Number(fitLabel.getAttribute('y'))],invalidiert={modell:wechselLabel!==original,fitNeu:fitLabel!==wechselLabel,anzahl:svg.querySelectorAll('text[data-room-label]').length,ursprungVerschoben:originalX!==wechsel[0],wechsel,fit,erwartet};fixture.fallback.update(data);const diagnose={...data,alertsEnabled:true,radiatorLive:true,snapshot:{...data.snapshot,live:{...data.snapshot.live,status:{rooms:{demo:{temps:{status:'invalid'}}}}}}};fixture.fallback.update(diagnose);const offline=label().getAttribute('data-device-alert');fixture.fallback.update({...diagnose,snapshot:data.snapshot});const gesund=label().getAttribute('data-device-alert');fixture.fallback.update(fixture.data);return {...invalidiert,offline,gesund};})()`);
 assert.equal(fallbackInvalidierung.modell,true);assert.equal(fallbackInvalidierung.fitNeu,true);assert.equal(fallbackInvalidierung.anzahl,2);assert.equal(fallbackInvalidierung.ursprungVerschoben,true);assert.deepEqual(fallbackInvalidierung.wechsel,fallbackInvalidierung.erwartet);assert.deepEqual(fallbackInvalidierung.fit,fallbackInvalidierung.erwartet);assert.equal(fallbackInvalidierung.offline,'offline');assert.equal(fallbackInvalidierung.gesund,null);
 console.log('PASS label projection cache invalidated on model switch and explicit Fit; real offline/recovery diagnosis stays current.');
 const altBlick=await run('({webgl:fixture.api.getPerspective(),fallback:fixture.fallback.getPerspective()})');
 await run('fixture.api.setPerspective({yaw:0.25,pitch:0.7});fixture.fallback.setPerspective({yaw:0.25,pitch:0.7});true');const perspektiven=await run('({webgl:fixture.api.getPerspective(),fallback:fixture.fallback.getPerspective()})');for(const blick of Object.values(perspektiven)){assert.ok(Math.abs(blick.yaw-.25)<1e-8);assert.ok(Math.abs(blick.pitch-.7)<1e-8);}
 await run('fixture.api.setPerspective('+JSON.stringify(altBlick.webgl)+');fixture.fallback.setPerspective('+JSON.stringify(altBlick.fallback)+');true');console.log('PASS actual WebGL and fallback camera setter follow identical explicit start perspective');
 // Home labels expose real temperatures; optional unconfigured rooms show only their name.
 await run('fixture.api.update({...fixture.data,overlay:"none"});fixture.fallback.update({...fixture.data,overlay:"none"});true');assert.match(await run('document.querySelector("#host button[data-room-label]").textContent'),/21,0 \u00b0C/);assert.match(await run('document.querySelector("#fallback2 text[data-room-label]").textContent'),/21,0 \u00b0C/);
 await run('window.optionalFixture={...fixture.data,overlay:"none",model:{...fixture.data.model,rooms:fixture.data.model.rooms.map(r=>({...r,sensor:""}))},result:{...fixture.data.result,rooms:fixture.data.result.rooms.map(row=>({...row,r:{...row.r,sensor:""}}))},snapshot:{live:{temps:{},status:{rooms:{}}}},notIntended:["room|demo|sensor"]};fixture.api.update(optionalFixture);fixture.fallback.update(optionalFixture);true');assert.doesNotMatch(await run('document.querySelector("#host button[data-room-label]").textContent'),/Nicht vorgesehen|\u00b0C/);assert.doesNotMatch(await run('document.querySelector("#fallback2 text[data-room-label]").textContent'),/Nicht vorgesehen|\u00b0C/);await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');
 const fallbackClick=await run('(()=>{window.fixture.clickFallback=()=>{const t=document.querySelector("#fallback2 text[data-room]");t.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,pointerId:1,button:0,clientX:100,clientY:100}));t.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,pointerId:1,button:0,clientX:100,clientY:100}));};window.fixture.clickFallback();const first={selections:[...fixture.fallbackSelections],previews:[...fixture.previews],wide:Number(document.querySelector("#fallback2").getAttribute("viewBox").split(" ")[2])};window.fixture.clickFallback();return first;})()');
 assert.deepEqual(fallbackClick.selections,[]);assert.deepEqual(fallbackClick.previews,['demo']);
 const wide=fallbackClick.wide;
 await pause(450);assert.deepEqual(await run('window.fixture.fallbackSelections'),['demo']);
 for(let i=0;i<30&&!(await run('Number(document.querySelector("#fallback2").getAttribute("viewBox").split(" ")[2])')<wide*.7);i++)await pause(100);assert.ok(await run('Number(document.querySelector("#fallback2").getAttribute("viewBox").split(" ")[2])')<wide*.7);
 await run('window.fixture.fallback.reset();true');await pause(450);for(let i=0;i<30&&Math.abs((await run('Number(document.querySelector("#fallback2").getAttribute("viewBox").split(" ")[2])'))-wide)>=1;i++)await pause(100);assert.ok(Math.abs((await run('Number(document.querySelector("#fallback2").getAttribute("viewBox").split(" ")[2])'))-wide)<1);

 await run('fixture.api.update({...fixture.data,theme:"daylight",fit:false});fixture.fallback.update({...fixture.data,theme:"daylight",fit:false});true');
 assert.equal(await run('document.querySelector("#host [data-scene-style]").dataset.sceneStyle'),'daylight');assert.equal(await run('getComputedStyle(document.querySelector("#host button[data-room-label]")).color'),'rgb(24, 55, 70)');assert.match(await run('document.querySelector("#fallback2").style.background'),/#|rgb|gradient/);
 await run('fixture.api.update({...fixture.data,gebaeudekontext:true,fit:false});fixture.fallback.update({...fixture.data,gebaeudekontext:true,fit:false});true');
 const kontext=await run('fixture.actualSurfaces.filter(s=>s.kind==="context").map(s=>({pts:s.points,attrs:s.attrs,opacity:s.opacity}))');assert.ok(kontext.length>6);assert.ok(kontext.every(s=>s.opacity===1&&s.pts.every(p=>p[2]<0)&&!s.attrs.includes("data-room")&&!s.attrs.includes("data-comp")));assert.ok(kontext.some(s=>s.attrs.includes('window-glass')));assert.equal(await run('document.querySelectorAll("#fallback2 [data-building-context]").length'),kontext.length);assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-building-context]")).every(p=>p.getAttribute("fill-opacity")==="1"&&p.getAttribute("pointer-events")==="none")'),true);const contextView=await run('fixture.actualRenderer.getView()');assert.ok(contextView.contextMaterialCount>0);assert.equal(contextView.contextMaterialCount,contextView.opaqueContextMaterialCount);for(const yaw of [0,Math.PI/2,Math.PI,Math.PI*1.5]){await run('fixture.actualRenderer.setView({yaw:'+yaw+',pitch:.6});document.querySelector("#fallback2").dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true}));true');await pause(100);assert.equal(await run('fixture.actualRenderer.getView().opaqueContextMaterialCount'),contextView.contextMaterialCount);assert.equal(await run('document.querySelectorAll("#fallback2 [data-building-context]").length'),kontext.length);}console.log('PASS opaque lower facade with closed windows, no room identity, WebGL/SVG rotation and no context picking.');
 await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');assert.equal(await run('fixture.actualSurfaces.filter(s=>s.kind==="context").length'),0);
 await run('window.umgebung={version:1,typ:"hochhaus",geschosse:16,eigenesGeschoss:11,geschossHoehe:3.3,umgebung:[{id:"neutral-tree",art:"baum",x:7,y:4,breite:2,tiefe:2,hoehe:3,winkel:0}]};fixture.api.update({...fixture.data,gebaeudeUmgebung:umgebung});fixture.fallback.update({...fixture.data,gebaeudeUmgebung:umgebung});true');
 const umgebungSurfaces=await run('fixture.actualSurfaces.filter(s=>s.kind==="context").map(s=>({attrs:s.attrs,opacity:s.opacity}))');assert(umgebungSurfaces.some(s=>s.attrs.includes("umgebung-baum")));assert(umgebungSurfaces.some(s=>s.attrs.includes("geschoss-oben")));for(let floor=1;floor<=11;floor++){assert(umgebungSurfaces.some(s=>s.attrs.includes("geschoss-unten-window-glass")&&s.attrs.includes('data-context-floor="'+(-floor)+'"')));}assert(umgebungSurfaces.every(s=>!s.attrs.includes("data-room")&&!s.attrs.includes("data-comp")));assert.equal(await run('document.querySelectorAll("#fallback2 [data-building-context=geschoss-unten-window-glass]").length'),11);assert(umgebungSurfaces.every(s=>s.opacity===1));assert.equal(await run('document.querySelectorAll("#fallback2 [data-building-context]").length'),umgebungSurfaces.length);const umgebungView=await run('fixture.actualRenderer.getView()');assert(umgebungView.opaqueContextMaterialCount>0);await run('fixture.actualRenderer.setView({yaw:1,pitch:.6});true');assert.equal((await run('fixture.actualRenderer.getView()')).opaqueContextMaterialCount,umgebungView.opaqueContextMaterialCount);
 await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');assert.equal(await run('fixture.actualSurfaces.filter(s=>s.kind==="context").length'),0);console.log('PASS actual WebGL and fallback custom building context and tree, opaque materials, rotation, removal.');
 // Only obstructing upper context follows the cutaway, not the closed apartment below.
 for(const overlay of ['temperature','humidity','heat']){
  await run('window.contextFixture={...fixture.data,autoExterior:true,interiorMode:"innen",gebaeudeUmgebung:umgebung,overlay:'+JSON.stringify(overlay)+'};fixture.api.update(contextFixture);fixture.fallback.update(contextFixture);true');
  const kontextRegeln=await run('fixture.actualSurfaces.filter(s=>s.kind==="context").map(s=>({below:s.points.every(p=>p[2]<=0),cutaway:s.cutaway??null,opacity:s.opacity}))');
  assert.ok(kontextRegeln.some(s=>s.below)&&kontextRegeln.some(s=>!s.below));
  assert.ok(kontextRegeln.filter(s=>s.below).every(s=>s.cutaway===null&&s.opacity===1));
  assert.ok(kontextRegeln.filter(s=>!s.below).every(s=>JSON.stringify(s.cutaway)==="[0,0,0,1]"));
  assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-building-context^=geschoss-unten]")).every(p=>!p.hasAttribute("data-building-context-cutaway")&&getComputedStyle(p).opacity==="1")'),true);
  assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-building-context^=geschoss-oben]")).every(p=>p.hasAttribute("data-building-context-cutaway")&&p.style.opacity==="0")'),true);
 }
 await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');
 console.log('PASS lower context stays opaque in interior overview through temperature, humidity and heat; upper context fades only when obstructing.');

 // Hosted Windows may default to reduced motion. Explicitly exercise normal motion first, then reduced motion below.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});assert.equal(await run('matchMedia("(prefers-reduced-motion: reduce)").matches'),false);
 await run('window.praesentationFixture={...fixture.data,fit:false,presentationMode:true,overlay:"temperature",snapshot:{...fixture.data.snapshot,devices:[{id:"neutral-light",room:"demo",kind:"light",state:"on",brightness:75}]}};fixture.api.update(praesentationFixture);fixture.fallback.update(praesentationFixture);window.praesentationBoden=document.querySelector("#fallback2 [data-zone-type]");true');await pause(650);
 const aufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');assert.ok(await run('fixture.actualRenderer.getView().presentationMaterialCount')>0);
 const wechsel=await run('(()=>{fixture.api.update({...praesentationFixture,overlay:"lighting"});fixture.fallback.update({...praesentationFixture,overlay:"lighting"});const status=fixture.actualRenderer.getView();return {geometry:status.geometryBuildCount,aktiv:status.presentationTransitionActive,knoten:document.querySelector("#fallback2 [data-zone-type]")===praesentationBoden,transition:praesentationBoden.style.transition};})()');assert.equal(wechsel.geometry,aufbau);assert.equal(wechsel.aktiv,true,JSON.stringify(wechsel));assert.equal(wechsel.knoten,true);assert.match(wechsel.transition,/500ms|0.5s/);await pause(650);for(let i=0;i<20&&await run('fixture.actualRenderer.getView().presentationTransitionActive');i++)await pause(100);assert.equal(await run('fixture.actualRenderer.getView().presentationTransitionActive'),false);
 const pfeilAufrufe=await run('(()=>{const original=Core.isoSVG,originalPfeile=Core.isoWaermepfeileSVG;let voll=0,pfeile=0;try{Core.isoSVG=(...args)=>{voll++;return original(...args);};Core.isoWaermepfeileSVG=(...args)=>{pfeile++;return originalPfeile(...args);};fixture.api.update({...praesentationFixture,overlay:"heat"});fixture.fallback.update({...praesentationFixture,overlay:"heat"});return {voll,pfeile};}finally{Core.isoSVG=original;Core.isoWaermepfeileSVG=originalPfeile;}})()');assert.ok(pfeilAufrufe.voll>0&&pfeilAufrufe.pfeile===1,'heat requires full-height translucent wall variant');assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),aufbau+1);assert.equal(await run('document.querySelector("#fallback2 [data-zone-type]")===praesentationBoden'),false);assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-zone-type]:not([data-zone-top])")).every(n=>(()=>{const probe=document.createElementNS("http://www.w3.org/2000/svg","path");probe.style.fill=n.getAttribute("data-presentation-base-fill");return n.style.fill===probe.style.fill;})())'),true);assert.ok(await run('fixture.actualSurfaces.some(s=>s.attrs.includes("data-cut-wall")&&s.points.some(p=>p[2]>2)&&s.opacity>=.54&&s.opacity<1)'));assert.ok(await run('fixture.actualRenderer.getView().heatArrowCount')>=0);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await run('fixture.api.update({...praesentationFixture,overlay:"heat"});fixture.fallback.update({...praesentationFixture,overlay:"heat"});true');const ruhigerAufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');await run('fixture.api.update({...praesentationFixture,overlay:"none"});fixture.fallback.update({...praesentationFixture,overlay:"none"});true');assert.equal(await run('fixture.actualRenderer.getView().presentationTransitionActive'),false);assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),ruhigerAufbau+1);await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');console.log('PASS 500ms presentation colour transition, temperature/lighting retain geometry; heat uses full translucent walls, neutral floor; reduced-motion immediate.');
 // Manual switching after explicitly turning the presentation off uses the same
 // layer, without replacing SVG floor polygons or building WebGL geometry.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await run('window.manuelleAnsicht={...praesentationFixture,presentationMode:false,overlay:"temperature"};fixture.api.update(manuelleAnsicht);fixture.fallback.update(manuelleAnsicht);window.manuellerBoden=document.querySelector("#fallback2 [data-zone-type]");true');
 let manuellAufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');
 for(const overlay of ['humidity','heat','temperature']){
  await run('window.manuelleAnsicht={...manuelleAnsicht,overlay:'+JSON.stringify(overlay)+'};fixture.api.update(manuelleAnsicht);fixture.fallback.update(manuelleAnsicht);true');
  if(overlay==='humidity'){assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),manuellAufbau);assert.equal(await run('document.querySelector("#fallback2 [data-zone-type]")===manuellerBoden'),true);assert.equal(await run('fixture.actualRenderer.getView().presentationTransitionActive'),true);}else {manuellAufbau++;assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),manuellAufbau);}
 }
 console.log('PASS manual non-presentation measurement switching shares persistent overlay and transitions.');
 // Signed model arrows must remain legible even with no HA temperature values.
 await run('(()=>{const model=Core.initial(),r=model.rooms[0];model.version=12;r.sensor="sensor.demo_temperature";r.confirmed=true;r.review={geometry:true,objects:true,thermal:true};r.floorT=30;for(const w of Core.geometry(r).walls)Core.setWallProperty(model,r,w,"u",1);for(const c of model.components){c.confirmed=true;if(c.type==="radiator")c.radiatorNominalConfirmed=true;}const design=Core.calc(model),result=Core.calc(model,"live",{temps:{},outside:null});window.waermestromNeutral={...fixture.data,model,result,snapshot:{live:{temps:{},status:{rooms:{demo:{temps:{status:"invalid"}}}}}},waermestromSchaetzungen:Core.waermestromSchaetzungen(result,design),overlay:"heat",alertsEnabled:true,fit:false,wallOpacity:20,doorOpacity:30};fixture.api.update(waermestromNeutral);fixture.fallback.update(waermestromNeutral);return true;})()');
 const waermeStatus=await run('fixture.actualRenderer.getView()');assert.deepEqual(waermeStatus.heatArrowColors,['#2583c4','#d87529']);assert.ok(waermeStatus.heatEstimateMarkerCount>0);assert.equal(waermeStatus.heatEstimateMarkerCount,waermeStatus.heatEstimateCount);
 assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-heat-source=norm-ersatz]")).every(n=>{const color=Number(n.dataset.heatQ)>0?"#d87529":"#2583c4";return n.querySelector("[data-heat-estimate-marker]")&&Array.from(n.querySelectorAll("[stroke]")).some(p=>p.getAttribute("stroke")===color);})'),true);
 assert.match(await run('document.querySelector("#host button[data-room-label]").textContent'),/Modellwert fehlt/);assert.match(await run('document.querySelector("#fallback2 [data-room-label]").textContent'),/Modellwert fehlt/);
 assert.equal(await run('waermestromNeutral.result.total'),null);assert.ok(await run('fixture.actualSurfaces.filter(s=>s.attrs.includes("data-cut-wall")&&s.points.some(p=>p[2]>2)).some(s=>s.opacity>=.54&&s.opacity<1)'));
 await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');console.log('PASS offline thermal presentation: neutral floor, visible full-height wall geometry, orange/blue gain-loss even for norm estimates, independent amber marker, truthful labels and unchanged missing live total.');

 // Real analogue samples have different snapshot identities and timestamps.
 // Geometry may only rebuild for a real opening or actuator geometry change.
 await run('(()=>{const model=structuredClone(fixture.data.model);model.components.find(c=>c.id==="demo-window").contactSensor="binary_sensor.demo_window";window.messfolge={...fixture.data,model,result:Core.calc(model,"design"),overlay:"temperature",fit:false,snapshot:{at:1,live:{temps:{demo:20},components:{"demo-window":{status:"valid",open:false}}}}};fixture.api.update(messfolge);fixture.fallback.update(messfolge);window.messBoden=document.querySelector("#fallback2 [data-zone-type]");return true;})()');
 const messAufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');
 for(const [index,wert] of [20.1,20.2,20.4,21.5,19.5].entries()){
  await run('window.messfolge={...messfolge,snapshot:{...messfolge.snapshot,at:'+String(index+2)+',live:{...messfolge.snapshot.live,temps:{demo:'+wert+'}}},result:{...messfolge.result}};fixture.api.update(messfolge);fixture.fallback.update(messfolge);true');
  assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),messAufbau);
  assert.equal(await run('document.querySelector("#fallback2 [data-zone-type]")===messBoden'),true);
  assert.ok((await run('document.querySelector("#host button[data-room-label]").textContent')).includes(wert.toLocaleString('de-DE',{minimumFractionDigits:1,maximumFractionDigits:1})));
 }
 await run('window.messfolge={...messfolge,snapshot:{...messfolge.snapshot,live:{...messfolge.snapshot.live,components:{"demo-window":{status:"valid",open:true}}}}};fixture.api.update(messfolge);fixture.fallback.update(messfolge);true');
 assert.ok(await run('fixture.actualRenderer.getView().geometryBuildCount')>messAufbau,'real contact state rebuilds opening only as required');
 console.log('PASS five analogue live samples, updated labels, zero scene buffer rebuilds; genuine open contact still reconciled.');
 // Opening overlay changes only materials and the proven open leaf in both paths.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await run('fixture.api.update(messfolge);fixture.fallback.update(messfolge);true');const oeffnungsAufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');
 await run('window.oeffnungsFixture={...messfolge,overlay:"openings",previewRoom:"demo"};fixture.api.update(oeffnungsFixture);fixture.fallback.update(oeffnungsFixture);true');
 assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),oeffnungsAufbau);
 assert.ok(await run('fixture.actualRenderer.getView().openingHighlightCount')>0);
 assert.equal(await run('fixture.actualRenderer.layer.dataset.pulseRoom'),'');
 assert.ok(await run('(()=>{const el=document.querySelector("#fallback2 [data-zone-type]");const vergleich=document.createElementNS("http://www.w3.org/2000/svg","polygon");vergleich.style.fill=el.getAttribute("data-presentation-base-fill");return el.style.fill===vergleich.style.fill&&!el.classList.contains("raum-boden-puls");})()'));
 assert.ok(await run('(()=>{const markiert=Array.from(document.querySelectorAll("#fallback2 .studio-offener-fluegel"));return markiert.length>0&&markiert.every(el=>el.dataset.comp==="demo-window"&&el.getAttribute("data-contact-leaf")==="open"&&!el.hasAttribute("data-stationary-jamb"));})()'));
 // A slow GPU can render several frames between two polls, or none.
 // Observe real renderer-frame increments instead of assuming five 160 ms sleeps
 // sample five distinct phases of the animation. The amplitude constraint stays.
 const pulsMessen=()=>run('(async()=>{const deadline=performance.now()+8000,werte=[];let letzterFrame=fixture.actualRenderer.getView().framesRendered;while(performance.now()<deadline){await new Promise(r=>requestAnimationFrame(r));const v=fixture.actualRenderer.getView();if(v.framesRendered===letzterFrame)continue;letzterFrame=v.framesRendered;werte.push({wert:v.openingPulseIntensity,frame:letzterFrame});if(werte.length>=2&&Math.max(...werte.map(q=>q.wert))-Math.min(...werte.map(q=>q.wert))>.1)break;}return werte;})()');
 const pulsPruefen=werte=>assert.ok(werte.length>=2&&werte.every((q,i)=>Number.isFinite(q.wert)&&(!i||q.frame>werte[i-1].frame))&&Math.max(...werte.map(q=>q.wert))-Math.min(...werte.map(q=>q.wert))>.1,'emissive pulse actually animates across rendered frames: '+JSON.stringify(werte));
 pulsPruefen(await pulsMessen());
 await send('Emulation.setCPUThrottlingRate',{rate:6});try{pulsPruefen(await pulsMessen());}finally{await send('Emulation.setCPUThrottlingRate',{rate:1});}
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await run('fixture.api.update(oeffnungsFixture);fixture.fallback.update(oeffnungsFixture);true');await pause(150);
 const ruhe=await run('fixture.actualRenderer.getView().openingPulseIntensity');assert.equal(ruhe,.85);await pause(200);assert.equal(await run('fixture.actualRenderer.getView().openingPulseIntensity'),ruhe);
 const neuerAufbau=await run('fixture.actualRenderer.getView().geometryBuildCount');
 await run('fixture.api.update({...oeffnungsFixture,overlay:"temperature"});fixture.fallback.update({...oeffnungsFixture,overlay:"temperature"});true');
 assert.equal(await run('fixture.actualRenderer.getView().geometryBuildCount'),neuerAufbau);assert.equal(await run('fixture.actualRenderer.getView().openingHighlightCount'),0);
 assert.equal(await run('document.querySelectorAll("#fallback2 .studio-offener-fluegel").length'),0);
 await run('window.geschlossen={...oeffnungsFixture,snapshot:{...oeffnungsFixture.snapshot,live:{...oeffnungsFixture.snapshot.live,components:{"demo-window":{status:"valid",open:false}}}}};fixture.api.update(geschlossen);fixture.fallback.update(geschlossen);true');
 assert.equal(await run('fixture.actualRenderer.getView().openingHighlightCount'),0);assert.equal(await run('document.querySelectorAll("#fallback2 .studio-offener-fluegel").length'),0);
 console.log('PASS opening pulse only on proven leaf, neutral floor, reduced motion, no geometry rebuild on overlay switch, cleared on closed frame.');



 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await run('window.solarFixture={...fixture.data,fit:false,theme:"tageslauf",model:{...fixture.data.model,northAzimuthDegrees:0},snapshot:{weather:{sunElevation:45,sunAzimuth:90,cloudCoverage:0}}};fixture.api.update(solarFixture);fixture.fallback.update(solarFixture);true');const sonnig=await run('fixture.actualRenderer.getView()');assert.ok(sonnig.solarLight.richtung[0]>.7);assert.ok(sonnig.solarLight.schatten);assert.equal(sonnig.solarLight.animiert,false);
 await run('window.wolkig={...solarFixture,snapshot:{weather:{sunElevation:45,sunAzimuth:90,cloudCoverage:100}}};fixture.api.update(wolkig);fixture.fallback.update(wolkig);true');const wolkig=await run('fixture.actualRenderer.getView()');assert.equal(wolkig.geometryBuildCount,sonnig.geometryBuildCount);assert.ok(wolkig.solarLight.aktuelleIntensitaet<sonnig.solarLight.aktuelleIntensitaet);
 await run('fixture.api.update({...solarFixture,snapshot:{weather:{sunElevation:-10,sunAzimuth:270}}});fixture.fallback.update({...solarFixture,snapshot:{weather:{sunElevation:-10,sunAzimuth:270}}});true');const nacht=await run('fixture.actualRenderer.getView()');assert.equal(nacht.geometryBuildCount,sonnig.geometryBuildCount);assert.equal(nacht.solarLight.aktuelleIntensitaet,0);assert.equal(nacht.solarLight.schatten,false);assert.equal(await run('document.querySelector("#fallback2").style.backgroundColor'),'rgb(24, 38, 61)');assert.match(await run('document.querySelector("#fallback2").style.backgroundImage'),/radial-gradient/);assert.match(await run('fixture.actualRenderer.layer.style.backgroundImage'),/radial-gradient/);
 await run('fixture.api.update({...solarFixture,model:{...solarFixture.model,northAzimuthDegrees:undefined},snapshot:{weather:{sunElevation:45,sunAzimuth:90}}});true');assert.equal(await run('fixture.actualRenderer.getView().solarLight.richtung'),null);await run('fixture.api.update(fixture.data);fixture.fallback.update(fixture.data);true');assert.equal(await run('fixture.actualRenderer.getView().solarLight'),null);await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});console.log('PASS actual WebGL solar direction, weather attenuation with unchanged geometry, night shadows off, fallback sky, unknown north and static-style restoration.');


 assert.equal(await run('window.fixture.api.focusRoom("demo")'),true);
 await pause(500);
 await run('window.fixture.api.reset();window.fixture.api.update({...window.fixture.data,theme:"architectural",overlay:"heat",fit:false});true');
 assert.equal(await run('document.querySelector("#host [data-scene-style]").dataset.sceneStyle'),'architectural');
 await run('window.fixture.api.update({...window.fixture.data,theme:"evening",overlay:"heat",fit:false});true');
 assert.equal(await run('document.querySelector("#host [data-scene-style]").dataset.sceneStyle'),'evening');
 assert.ok(await run('document.querySelector("#host [data-scene-style]").style.background.includes("radial-gradient")'));

 assert.match(await run('document.querySelector("#host button").textContent'),/W \(Modell\)/);
 await run('window.fixture.api.update({...window.fixture.data,snapshot:{},overlay:"temperature",fit:false});true');
 assert.match(await run('document.querySelector("#host button").textContent'),/ungültig|offline/i);
 await run('window.fixture.api.update({...window.fixture.data,overlay:"lighting",snapshot:{devices:[{room:"demo",kind:"light",state:"on",brightness:75}]}});window.fixture.fallback.update({...window.fixture.data,overlay:"lighting",snapshot:{devices:[{room:"demo",kind:"light",state:"on",brightness:75}]}});true');

 assert.match(await run('document.querySelector("#host button").textContent'),/1\/1 Licht an/);assert.match(await run('document.querySelector("#fallback2 text[data-room]").textContent'),/75 %/);
 assert.equal(await run('(async()=>{const p=document.querySelector("#fallback2 [data-zone-type]:not([data-zone-top])"),deadline=performance.now()+4000;while(getComputedStyle(p).fill!=="rgb(255, 219, 117)"&&performance.now()<deadline)await new Promise(r=>requestAnimationFrame(r));return getComputedStyle(p).fill;})()'),'rgb(255, 219, 117)');
 await run(`(()=>{const data={...fixture.data,overlay:'lighting',snapshot:{devices:[{room:'demo',kind:'light',state:'on',brightness:75,lightColor:'#4090e0'}],markers:[{id:'neutral-light',room:'demo',kind:'light',label:'Leuchte',positionCm:[100,100,180],status:'valid',reading:'An · 75 %',lightOn:true,lightColor:'#4090e0'}]}};fixture.api.update(data);fixture.fallback.update(data);return true;})()`);
 assert.equal(await run(`document.querySelector('#host [data-studio-marker="neutral-light"] span[data-light-color]').dataset.lightColor`),'#4090e0');assert.equal(await run(`document.querySelector('#fallback2 circle[data-studio-marker="neutral-light"]').getAttribute('fill')`),'#4090e0');
 await run(`(()=>{const data={...fixture.data,overlay:'lighting',snapshot:{markers:[{id:'neutral-light',room:'demo',kind:'light',label:'Leuchte',positionCm:[100,100,180],status:'valid',reading:'Aus',lightOn:false}]}};fixture.api.update(data);fixture.fallback.update(data);return true;})()`);assert.equal(await run(`document.querySelector('#host [data-studio-marker="neutral-light"] span[data-light-color]')`),null);assert.equal(await run(`document.querySelector('#fallback2 circle[data-studio-marker="neutral-light"]').getAttribute('data-light-color')`),null);console.log('PASS actual WebGL and fallback lamp colour only when the live/archive observation actually reports a colour.');

 await run('const markers=[{id:"marker",room:"demo",kind:"sensor",label:"Neutral",positionCm:[100,100,120],status:"valid",reading:"21 °C"},{id:"outside",room:"demo",kind:"sensor",label:"Outside",positionCm:[9999,100,120],status:"valid",reading:"20 °C"}];fixture.api.update({...fixture.data,overlay:"objects",snapshot:{markers}});fixture.fallback.update({...fixture.data,overlay:"objects",snapshot:{markers}});true');
 assert.equal(await run('document.querySelector("#host [data-studio-marker=marker]").textContent'),'21 °C');assert.ok(await run('!!document.querySelector("#fallback2 [data-studio-marker=marker]")'));assert.equal(await run('!!document.querySelector("[data-studio-marker=outside]")'),false);
 await run('(()=>{const model={...fixture.data.model,geometryImportIssues:[{id:"import-issue-1",severity:"warning",message:"Glasbreite prüfen",room:"demo",component:"demo-window"},{id:"import-issue-2",severity:"error",message:"Nicht übernommene Tür",room:"demo"}]};const data={...fixture.data,model,overlay:"none",selectedImportIssue:"import-issue-1",showImportIssues:true};fixture.api.update(data);fixture.fallback.update(data);fixture.issueData=data;return true;})()');
 assert.equal(await run('fixture.api.focusIssue("import-issue-1")'),true);
 assert.equal(await run('fixture.fallback.focusIssue("import-issue-1")'),true);await pause(450);
 assert.ok(await run('document.querySelector("#host [data-studio-marker=import-issue-1]").textContent.includes("PRÜFEN")'));
 assert.ok(await run('document.querySelector("#host [data-studio-marker=import-issue-2]").textContent.includes("KONFLIKT")'));
 assert.ok(await run('!!document.querySelector("#fallback2 polygon[data-comp=demo-window][data-import-issue-selected=true]")'));
 assert.equal(await run('document.querySelector("#fallback2 polygon[data-comp=demo-window][data-import-issue-selected=true]").getAttribute("fill")'),'#ffd16a');
 assert.equal(await run('!!document.querySelector("#fallback2 polygon[data-import-issue=import-issue-2]")'),false);
 assert.ok(await run('!!document.querySelector("#fallback2 [data-import-issue-marker=import-issue-2]")'));
 await run('fixture.api.update({...fixture.issueData,showImportIssues:false});fixture.fallback.update({...fixture.issueData,showImportIssues:false});true');
 assert.equal(await run('!!document.querySelector("#host [data-studio-marker^=import-issue-],#fallback2 [data-import-issue-marker],#fallback2 [data-import-issue]")'),false);
 // North face is visible initially; a south-wall radiator faces the camera and must vanish unless selected. Use both actual renderers.
 await run('(()=>{const model=Core.initial(),r=model.rooms[0],w=Core.geometry(r).walls.find(w=>w.side==="s");model.components.find(c=>c.type==="radiator").wall=w.id;const data={...fixture.data,model,result:Core.calc(model,"design"),fit:false};fixture.cutData=data;fixture.api.update(data);fixture.fallback.update(data);return true;})()');
 await run('fixture.actualRenderer.setView({yaw:0,pitch:.6});true');await pause(100);
 const actualRadiators=()=>run('fixture.actualSurfaces.filter(s=>fixture.actualRenderer.cutawayOpacity(s.cutaway)>.5&&s.attrs?.includes("data-radiator=\\"true\\"")).length');
 assert.equal(await actualRadiators(),0);
 // Orient via repeated keyboard steps to a camera whose south face is cut. Current camera may have been changed by focusIssue.
 await run('(()=>{const svg=document.querySelector("#fallback2");for(let i=0;i<52&&svg.querySelector("polygon[data-comp=demo-radiator]");i++)svg.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));return true;})()');
 assert.equal(await run('!!document.querySelector("#fallback2 polygon[data-comp=demo-radiator]")'),false);
 await run('fixture.api.update({...fixture.cutData,selectedComponent:"demo-radiator"});fixture.fallback.update({...fixture.cutData,selectedComponent:"demo-radiator"});true');
 assert.ok(await run('!!document.querySelector("#fallback2 polygon[data-comp=demo-radiator][data-studio-selected=true]")'));
 assert.ok(await actualRadiators()>0);
 await run('fixture.api.update(fixture.cutData);fixture.fallback.update(fixture.cutData);true');
 assert.equal(await actualRadiators(),0);await run('fixture.actualRenderer.setView({yaw:Math.PI,pitch:.6});true');for(let i=0;i<30&&!await actualRadiators();i++)await pause(100);assert.ok(await actualRadiators()>0);
 assert.equal(await run('!!document.querySelector("#fallback2 polygon[data-comp=demo-radiator]")'),false);
 await run('(()=>{const svg=document.querySelector("#fallback2");for(let i=0;i<52&&!svg.querySelector("polygon[data-comp=demo-radiator]");i++)svg.dispatchEvent(new KeyboardEvent("keydown",{key:"ArrowRight",bubbles:true}));return true;})()');
 assert.ok(await run('!!document.querySelector("#fallback2 polygon[data-comp=demo-radiator]")'));
 // The extra geometry is purely visual; the same exact radiator owns the head.
 const thermostatStates=await run("(()=>{const model=fixture.cutData.model,c=model.components.find(x=>x.type===\"radiator\"),result=Core.calc(model,\"design\"),before=JSON.stringify(model),states=[];for(const [binding,reducedMotion] of [[{},false],[{climate:\"climate.neutral\",status:\"valid\"},false],[{climate:\"climate.neutral\",status:\"invalid\"},false],[{climate:\"climate.neutral\"},false],[{},true]]){const surfaces=[];Core.isoSVG(model,result,{}, {studioThermostats:{[c.id]:binding},yaw:Math.PI,pitch:.6,cut:false,reducedMotion,onSurface:s=>surfaces.push(s)});const head=surfaces.filter(s=>s.attrs.includes('data-part=\"thermostat\"'));states.push([head.length,head[0]?.attrs,head[0]?.motion?.pulse,head[0]?.fill]);}return {states,unchanged:JSON.stringify(model)===before};})()");
 assert.ok(thermostatStates.unchanged);
 assert.ok(thermostatStates.states.every(s=>s[0]===12));
 // Missing mapping is steady red; only an offline mapped device pulses red.
 assert.match(thermostatStates.states[0][1],/data-thermostat-state="unbound"/);assert.equal(thermostatStates.states[0][2],false);assert.equal(thermostatStates.states[0][3],"#ff5368");
 assert.match(thermostatStates.states[1][1],/data-thermostat-state="available"/);assert.equal(thermostatStates.states[1][2],false);
 assert.match(thermostatStates.states[2][1],/data-thermostat-state="offline"/);assert.equal(thermostatStates.states[2][2],true);
 assert.match(thermostatStates.states[3][1],/data-thermostat-state="unknown"/);assert.equal(thermostatStates.states[3][2],false);
 assert.equal(thermostatStates.states[4][2],false);assert.equal(thermostatStates.states[4][3],"#ff5368");
 assert.equal(await run("(()=>{const t=document.querySelector('#fallback2 polygon[data-part=\"thermostat\"]');if(!t)return false;for(const kind of [\"pointerdown\",\"pointerup\"])t.dispatchEvent(new PointerEvent(kind,{bubbles:true,pointerId:8,button:0,clientX:100,clientY:100}));return true;})()"),true);
 assert.deepEqual(await run("fixture.componentSelections"),[["demo-radiator","thermostat"]]);
 // Real WebGL and fallback share exactly the same two visible internal doors, even in cutaway.
 await run("(()=>{const model=Core.initial(),a=Object.assign(Core.freshRoom('A',0,0,4,3),{id:'doorroom-a'}),b=Object.assign(Core.freshRoom('B',0,3.2,4,3),{id:'doorroom-b'});model.rooms=[a,b];model.components=[];for(const r of model.rooms)for(const w of Core.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.2};const wa=Core.geometry(a).walls.find(w=>w.side==='s'),wb=Core.geometry(b).walls.find(w=>w.side==='n'),door=(id,r,w,offset)=>({id,room:r.id,wall:w.id,type:'door',width:.8,height:2,sill:0,offset,u:2,qn:0,n:1,confirmed:true});model.components=[door('door-a',a,wa,.4),door('door-b',b,wb,2.4)];fixture.doorData={...fixture.data,model,result:Core.calc(model,'design'),snapshot:{live:{components:{}}},overlay:'none',alertsEnabled:true};fixture.api.update(fixture.doorData);fixture.fallback.update(fixture.doorData);return true;})()");
 const currentDoorLeaves=()=>run("fixture.actualSurfaces.filter(s=>fixture.actualRenderer.cutawayOpacity(s.cutaway)>.5&&s.attrs.includes('data-part=\"door-leaf\"')).map(s=>s.attrs.match(/data-comp=\"([^\"]+)\"/)[1]).sort()");
 for(const yaw of [0,Math.PI]){await run('fixture.actualRenderer.setView({yaw:'+yaw+',pitch:.6});true');await pause(150);assert.deepEqual(await currentDoorLeaves(),['door-a','door-b']);assert.equal(await run('document.querySelectorAll("#fallback2 polygon[data-part=door-leaf]").length'),2);}
 await run('fixture.api.update({...fixture.doorData,theme:"evening"});fixture.fallback.update({...fixture.doorData,theme:"evening"});true');assert.deepEqual(await currentDoorLeaves(),['door-a','door-b']);assert.equal(await run('document.querySelectorAll("#fallback2 polygon[data-part=door-frame]").length'),6);
 console.log('PASS real WebGL and SVG cutaway: both room-owned internal doors, stationary jambs, both camera directions and two themes.');
 for(const thema of ['neon','daylight']){
  await run('window.transparenzFixture={...fixture.doorData,theme:'+JSON.stringify(thema)+',autoExterior:true,interiorMode:"innen",overlay:"humidity"};fixture.api.update(transparenzFixture);fixture.fallback.update(transparenzFixture);true');
  const deckkraft=await run('fixture.actualRenderer.getView().studioWallOpacities');
  assert.ok(deckkraft.includes(.42)&&deckkraft.includes(1),'both translucent inner wall and opaque exterior materials');
  assert.ok(await run('Array.from(document.querySelectorAll("#fallback2 [data-auto-inside] [data-studio-innenwand]")).length>0'));
  assert.ok(await run('Array.from(document.querySelectorAll("#fallback2 [data-auto-inside] [data-studio-innenwand]")).every(p=>Number(p.getAttribute("fill-opacity"))<=.42)'));
  assert.equal(await run('document.querySelectorAll("#fallback2 [data-auto-outside] [data-studio-innenwand]").length'),0);
  assert.ok(await run('Array.from(document.querySelectorAll("#fallback2 [data-auto-outside] [data-studio-wall-opacity]")).every(p=>p.getAttribute("fill-opacity")==="1")'));
 }
 console.log('PASS genuine WebGL/SVG inner wall material translucency in neon/daylight and opaque facade in exterior.');
 // Changing either opacity must invalidate scene geometry without changing the model or the other setting.
 for(const thema of ['neon','daylight']){
  await run('window.transparenzEinstellung={...fixture.doorData,theme:'+JSON.stringify(thema)+',autoExterior:true,interiorMode:"innen",wallOpacity:20,doorOpacity:30};fixture.api.update(transparenzEinstellung);fixture.fallback.update(transparenzEinstellung);true');
  assert.ok((await run('fixture.actualRenderer.getView().studioWallOpacities')).includes(.2));assert.ok((await run('fixture.actualRenderer.getView().studioDoorOpacities')).includes(.3));
  assert.ok(await run('Array.from(document.querySelectorAll("#fallback2 [data-auto-inside] [data-studio-innentuer]")).length>0&&Array.from(document.querySelectorAll("#fallback2 [data-auto-inside] [data-studio-innentuer]")).every(p=>Number(p.getAttribute("fill-opacity"))===.3)'));
  assert.equal(await run('document.querySelectorAll("#fallback2 [data-auto-outside] [data-studio-innentuer]").length'),0);
  await run('transparenzEinstellung={...transparenzEinstellung,doorOpacity:80};fixture.api.update(transparenzEinstellung);fixture.fallback.update(transparenzEinstellung);true');
  assert.ok((await run('fixture.actualRenderer.getView().studioDoorOpacities')).includes(.8));assert.ok((await run('fixture.actualRenderer.getView().studioWallOpacities')).includes(.2));
 }
 console.log('PASS real SVG/WebGL independent door opacity and wall opacity, scene invalidation, opaque exterior.');
 await run('(()=>{const model=Core.initial(),r=model.rooms[0];model.version=12;r.confirmed=true;r.review={geometry:true,objects:true,thermal:true};for(const w of Core.geometry(r).walls)Core.setWallProperty(model,r,w,"u",1);for(const c of model.components){c.confirmed=true;if(c.type==="radiator")c.radiatorNominalConfirmed=true;}const design=Core.calc(model),result=Core.calc(model,"live",{temps:{demo:23},outside:null});window.ersatzScene={...fixture.doorData,model,result,waermestromSchaetzungen:Core.waermestromSchaetzungen(result,design),autoExterior:true,interiorMode:"innen",overlay:"heat"};fixture.api.update(ersatzScene);fixture.fallback.update(ersatzScene);return true;})()');
 assert.ok(await run('fixture.actualRenderer.getView().heatEstimateCount>0'));assert.ok(await run('document.querySelectorAll("#fallback2 [data-heat-source=norm-ersatz]").length>0'));assert.equal(await run('ersatzScene.result.total'),null);assert.equal(await run('fixture.actualRenderer.getView().heatEstimateMarkerCount'),await run('fixture.actualRenderer.getView().heatEstimateCount'));assert.ok(await run('Array.from(document.querySelectorAll("#fallback2 [data-heat-source=norm-ersatz]")).every(n=>{const color=Number(n.dataset.heatQ)>0?"#d87529":"#2583c4";return n.querySelector("[data-heat-estimate-marker]")&&Array.from(n.querySelectorAll("[stroke]")).some(p=>p.getAttribute("stroke")===color);})'));assert.ok(await run('document.querySelector("#host button[data-room-label]").textContent.includes("Modellwert fehlt")'));
 await run('(()=>{const r=Core.calc(ersatzScene.model,"live",{temps:{demo:23},outside:5});const neu={...ersatzScene,result:r,waermestromSchaetzungen:Core.waermestromSchaetzungen(r,Core.calc(ersatzScene.model))};fixture.api.update(neu);fixture.fallback.update(neu);return true;})()');assert.equal(await run('fixture.actualRenderer.getView().heatEstimateCount'),0);assert.equal(await run('fixture.actualRenderer.getView().heatEstimateMarkerCount'),0);assert.equal(await run('document.querySelectorAll("#fallback2 [data-heat-source=norm-ersatz]").length'),0);
 console.log('PASS actual WebGL/SVG hybrid estimate arrows appear only while a reviewed temperature is missing.');
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await run('(()=>{const model=structuredClone(fixture.doorData.model);model.rooms[0].temp=19;model.rooms[1].temp=24;model.rooms[0].ceilT=24;model.rooms[0].floorT=12;window.warmeAnsicht={...fixture.doorData,model,result:Core.calc(model,"design"),autoExterior:true,interiorMode:"innen",overlay:"heat"};fixture.api.update(warmeAnsicht);fixture.fallback.update(warmeAnsicht);return true;})()');
 const wartePuls=async()=>run('(async()=>{const deadline=performance.now()+4000;while(!fixture.actualRenderer.getView().heatPulseCount&&performance.now()<deadline)await new Promise(r=>requestAnimationFrame(r));return fixture.actualRenderer.getView();})()');
 const puls=await wartePuls();assert.ok(puls.heatPulseCount>0);assert.deepEqual(puls.heatPulseSigns,[-1,1]);assert.deepEqual(puls.heatArrowColors,['#2583c4','#d87529']);
 assert.ok(await run('!!document.querySelector("#fallback2 [data-heat-q^=\'-\'] [data-heat-pulse]")'));
 const animiert=await run('(async()=>{const vorher=fixture.actualRenderer.getView(),deadline=performance.now()+4000;do {await new Promise(r=>requestAnimationFrame(r));const nachher=fixture.actualRenderer.getView();if(nachher.heatPulsePhase!==vorher.heatPulsePhase)return {vorher,nachher};}while(performance.now()<deadline);return null;})()');
 assert.ok(animiert&&animiert.nachher.geometryBuildCount===animiert.vorher.geometryBuildCount);
 assert.equal(await run('Array.from(document.querySelectorAll("#fallback2 [data-heat-pulse] animateMotion")).every(e=>{const p=e.closest("[data-heat-arrow]");return e.getAttribute("path")==="M "+p.dataset.screenFrom.replaceAll(","," ")+" L "+p.dataset.screenTo.replaceAll(","," ");})'),true);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await run('fixture.api.update(warmeAnsicht);fixture.fallback.update(warmeAnsicht);true');assert.equal(await run('(async()=>{const deadline=performance.now()+4000;while(fixture.actualRenderer.getView().heatPulseCount&&performance.now()<deadline)await new Promise(r=>requestAnimationFrame(r));return fixture.actualRenderer.getView().heatPulseCount;})()'),0);assert.equal(await run('document.querySelectorAll("#fallback2 [data-heat-pulse]").length'),0);assert.ok(await run('fixture.actualRenderer.getView().heatArrowCount')>0);
 await run('fixture.api.update({...warmeAnsicht,overlay:"temperature"});fixture.fallback.update({...warmeAnsicht,overlay:"temperature"});true');assert.equal(await run('fixture.actualRenderer.getView().heatArrowCount'),0);assert.equal(await run('document.querySelectorAll("#fallback2 [data-heat-arrow]").length'),0);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 const fallbackEbenen=await run(`(()=>{const svg=document.querySelector('#fallback2'),data={...warmeAnsicht,autoExterior:false,exterior:false,fit:false},label=()=>svg.querySelector('text[data-room-label]'),pfeileDarunter=()=>[...svg.querySelectorAll('[data-heat-arrow]')].every(pfeil=>pfeil.compareDocumentPosition(label())&Node.DOCUMENT_POSITION_FOLLOWING);fixture.fallback.update(data);const alt=label(),voll=pfeileDarunter(),anzahl=svg.querySelectorAll('[data-heat-arrow]').length;fixture.fallback.update({...data,snapshot:{...data.snapshot,at:1700000000000}});const update=pfeileDarunter(),gleich=label()===alt;fixture.fallback.update({...warmeAnsicht,overlay:'temperature'});return {voll,anzahl,update,gleich};})()`);assert.ok(fallbackEbenen.anzahl>0);assert.equal(fallbackEbenen.voll,true);assert.equal(fallbackEbenen.update,true);assert.equal(fallbackEbenen.gleich,true);
 console.log('PASS SVG heat streams stay below unchanged readable room labels during initial render and live refresh.');
 console.log('PASS signed heat loss/gain animation, directional SVG paths, persistent WebGL geometry and accessible static reduced-motion arrows.');


 // #98 actual SVG fallback uses one projector for outdoor surfaces and one
 // for a full day sky; reproduce the former per-point path inside the same
 // real DOM and compare every path, symbol position and outdoor polygon.
 const himmelBatch=await run(`(async()=>{const skyStyle=document.createElement('style');skyStyle.textContent='.himmelsverlauf{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;overflow:hidden}';document.head.append(skyStyle);const {erstelleHimmelsBerechner}=await import('/studio/model/shared/himmelsverlauf.mjs'),model=Core.initial();model.rooms=Array.from({length:12},(_,i)=>({...Core.freshRoom('Neutral '+i,i%4*7,Math.floor(i/4)*6,4,3),id:'neutral-'+i}));model.components=[];model.outdoorAreas=[{id:'outdoor-neutral',name:'Neutral Balcony',type:'balcony',points:[[0,-1.7],[4,-1.7],[4,-.25],[0,-.25]],elevation:0,thickness:.15}];Core.upgradeProjectVersion(model);const sky=erstelleHimmelsBerechner()({latitude:0,longitude:0,timeZone:'UTC'},23,Date.UTC(2026,11,29,12)),data={...fixture.data,model,result:Core.calc(model,'design'),himmel:sky,theme:'tageslauf',fit:false,exterior:true,overlay:'none'};
 const capture=()=>({himmel:document.querySelector('.himmelsverlauf')?.outerHTML,aussen:[...document.querySelectorAll('#fallback2 polygon[data-outdoor]')].map(p=>p.outerHTML)}),original=Core.isoPunktProjektor,counts=[];let alt,neu;try{Core.isoPunktProjektor=(...args)=>{const projekt=original(...args),i=counts.length;counts.push(0);return p=>{counts[i]++;return projekt(p);};};fixture.fallback.update(data);neu=capture();Core.isoPunktProjektor=(bounds,yaw,pitch)=>p=>Core.projectIso(model,yaw,pitch,p);const kopie=structuredClone(model);fixture.fallback.update({...data,model:kopie,result:Core.calc(kopie,'design'),himmel:{...sky}});alt=capture();}finally{Core.isoPunktProjektor=original;fixture.fallback.update(fixture.data);skyStyle.remove();}return {counts,gleich:JSON.stringify(neu)===JSON.stringify(alt),himmelGleich:neu.himmel===alt.himmel,aussenGleich:JSON.stringify(neu.aussen)===JSON.stringify(alt.aussen),bahn:neu.himmel?.length,aussen:neu.aussen.length,unterschied:neu.himmel===alt.himmel?null:[neu.himmel?.slice(0,200),alt.himmel?.slice(0,200)]};})()`);
 assert.equal(himmelBatch.gleich,true,JSON.stringify(himmelBatch));assert.ok(himmelBatch.bahn>1000&&himmelBatch.aussen>0);assert.equal(himmelBatch.counts.length,2);assert.equal(himmelBatch.counts[1],586);assert.ok(himmelBatch.counts[0]>4);console.log('PASS #98 actual SVG fallback identical sky and outdoor markup: two batches of '+himmelBatch.counts+' points.');

 // Both real Studio WebGL and fallback preserve the fixed facade while the single assigned balcony leaf swings.
 await run(`(()=>{const model=Core.initial(),c=model.components[0];Object.assign(c,{type:'balcony',width:2.4,height:1.6,offset:.3,sill:.5});Core.setWindowPanes(c,[{left:.05,bottom:.05,width:.65,height:1.5},{left:.75,bottom:.05,width:.65,height:1.5},{left:1.45,bottom:.05,width:.45,height:1.5},{left:1.95,bottom:.05,width:.4,height:1.5,kind:'panel',up:1,panelPsi:.04}]);Core.setPaneLeaf(c,0,{id:'neutral-leaf',role:'door',operation:'turnLeft',direction:'inward',contactSensor:'binary_sensor.demo_window'});Core.upgradeProjectVersion(model);const snapshot=open=>({live:{components:{[c.id]:{status:'unbound',leaves:{'neutral-leaf':{status:'valid',open}}}}}});fixture.windowData={...fixture.data,model,result:Core.calc(model,'design'),exterior:true,fit:false,overlay:'none',snapshot:snapshot(false)};fixture.openWindowData={...fixture.windowData,snapshot:snapshot(true),coverPrior:snapshot(false)};fixture.api.update(fixture.windowData);fixture.fallback.update(fixture.windowData);return true;})()`);
 const fensterFlaechen=()=>run(`fixture.actualSurfaces.filter(s=>s.attrs.includes('data-comp="demo-window"')).map(s=>({attrs:s.attrs,points:s.points}))`);
 const festeFlaechen=rows=>rows.filter(s=>!s.attrs.includes('data-facade-leaf'));
 const beweglicheFlaechen=rows=>rows.filter(s=>s.attrs.includes('data-facade-leaf'));
 const fensterGeschlossen=await fensterFlaechen();assert.equal(beweglicheFlaechen(fensterGeschlossen).length,22);assert.ok(festeFlaechen(fensterGeschlossen).some(s=>s.attrs.includes('data-fixed-facade-profile')));assert.ok(festeFlaechen(fensterGeschlossen).some(s=>s.attrs.includes('data-part="panel"')));
 const festeSvg=()=>run(`Array.from(document.querySelectorAll('#fallback2 polygon[data-comp="demo-window"]:not([data-facade-leaf])')).map(s=>s.getAttribute('points')).sort()`);
 const svgGeschlossen=await festeSvg();assert.ok(svgGeschlossen.length>3);
 await run('fixture.api.update(fixture.openWindowData);fixture.fallback.update(fixture.openWindowData);true');const fensterOffen=await fensterFlaechen();assert.deepEqual(festeFlaechen(fensterOffen),festeFlaechen(fensterGeschlossen));assert.equal(beweglicheFlaechen(fensterOffen).length,22);assert.ok(beweglicheFlaechen(fensterOffen).every(s=>s.attrs.includes('data-contact-leaf="open"')));assert.notDeepEqual(beweglicheFlaechen(fensterOffen).map(s=>s.points),beweglicheFlaechen(fensterGeschlossen).map(s=>s.points));assert.deepEqual(await festeSvg(),svgGeschlossen);assert.equal(await run(`document.querySelectorAll('#fallback2 polygon[data-facade-leaf="neutral-leaf"][data-contact-leaf="open"]').length`),22);
 console.log('PASS Studio real WebGL geometry and SVG fallback: fixed profiles, opaque panel and fixed glazing unchanged; only the assigned balcony sash and glass open.');
 await run(`(()=>{const data={...fixture.openWindowData,exterior:false,selectedRoom:'demo',selectedComponent:'demo-window',selectedLeaf:'neutral-leaf'};fixture.api.update(data);fixture.fallback.update(data);return fixture.api.focusComponent('demo','demo-window')&&fixture.fallback.focusComponent('demo','demo-window');})()`);await pause(400);
 const selectedLeaf=await run(`fixture.actualSurfaces.filter(s=>s.attrs.includes('data-studio-selected')).map(s=>s.attrs)`);assert.equal(selectedLeaf.length,22);assert.ok(selectedLeaf.every(a=>a.includes('data-facade-leaf="neutral-leaf"')));const selectedSvg=await run(`Array.from(document.querySelectorAll('#fallback2 polygon[data-studio-selected]')).map(s=>s.getAttribute('data-facade-leaf'))`);assert.equal(selectedSvg.length,22);assert.ok(selectedSvg.every(a=>a==='neutral-leaf'));console.log('PASS archive focus camera aligns to exact window and highlights only its selected sash.');

 // Regression #246: a single explicitly configured turn sash with an aggregate contact
 // follows the actual Studio snapshot in WebGL and the fallback. No false movement
 // for a valid aggregate contact on an ambiguous multi-sash facade.
 await run(`(()=>{const model=Core.initial(),window=model.components[0];window.contactSensor='binary_sensor.demo_window';Core.setWindowWings(window,['turnLeft']);const result=Core.calc(model,'design');const data={...fixture.data,model,result,exterior:true,fit:false,overlay:'openings'};fixture.einzelKontakt=(status,open)=>{const next={...data,snapshot:{live:{components:{[window.id]:{status,open}}}}};fixture.api.update(next);fixture.fallback.update(next);return fixture.actualRenderer.getView().animatedSurfaces;};fixture.einzelKontakt('valid',false);return true;})()`);
 const einzelFluegel=()=>run(`fixture.actualSurfaces.filter(s=>s.attrs.includes('data-comp="demo-window"')&&s.attrs.includes('data-legacy-sash-face')).map(s=>({attrs:s.attrs,points:s.points}))`);
 const einzelJambs=()=>run(`Array.from(document.querySelectorAll('#fallback2 polygon[data-comp="demo-window"][data-stationary-jamb]')).map(s=>s.getAttribute('points'))`);
 const einzelZu=await einzelFluegel(),einzelFeste=await einzelJambs();assert.ok(einzelZu.length>0&&einzelFeste.length>0);
 const einzelMotion=await run(`fixture.einzelKontakt('valid',true)`);assert.ok(einzelMotion>0);const einzelOffen=await einzelFluegel();assert.ok(einzelOffen.every(s=>s.attrs.includes('data-contact-leaf="open"')));assert.notDeepEqual(einzelOffen.map(s=>s.points),einzelZu.map(s=>s.points));assert.deepEqual(await einzelJambs(),einzelFeste);assert.ok(await run(`document.querySelectorAll('#fallback2 polygon[data-contact-leaf="open"][data-comp="demo-window"]').length`)>0);
 await run(`fixture.einzelKontakt('valid',false)`);assert.deepEqual((await einzelFluegel()).map(s=>s.points),einzelZu.map(s=>s.points));assert.equal(await run(`document.querySelectorAll('#fallback2 polygon[data-comp="demo-window"][data-contact-leaf="open"]').length`),0);
 await run(`fixture.einzelKontakt('invalid',null)`);assert.equal(await run(`document.querySelectorAll('#fallback2 polygon[data-comp="demo-window"][data-contact-leaf="open"]').length`),0);assert.equal((await einzelFluegel()).length,0);
 console.log('PASS #246: real WebGL single-sash motion and visible SVG open/close state, stable jamb and unknown sensor not shown open.');

 // Real ventilation arrow materials preserve measured temperature in all themes. No arrow without measured/configured direction.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await run(`(()=>{const model=Core.initial(),room=model.rooms[0],wall=Core.geometry(room).walls.find(w=>w.id==='n0'),vent=Core.addComponent(model,'ventilation',room,wall,.4);Object.assign(vent,{id:'vent-neutral',ventStatus:'fan.demo',ventDirection:'unknown',ventTempSensor:'sensor.demo_air'});const data={...fixture.data,model,result:Core.calc(model,'design'),exterior:true,fit:false,overlay:'ventilation'};fixture.ventState=(running,direction,temperature,theme='neon')=>{const reading={status:'valid',running,direction,temperature,directionStatus:direction?'valid':'invalid',tempStatus:temperature===null?'invalid':'valid'};const next={...data,theme,snapshot:{live:{components:{'vent-neutral':reading}}}};fixture.api.update(next);fixture.fallback.update(next);return Core.airColor(temperature);};return true;})()`);
 const fanArrow=()=>run(`fixture.actualSurfaces.filter(s=>s.attrs.includes('data-airflow')).map(s=>({attrs:s.attrs,points:s.points,fill:s.fill}))`);
 for(const theme of ['neon','architectural','evening','daylight']){const expected=await run(`fixture.ventState(true,'supply',12,'${theme}')`);const arrow=await fanArrow();assert.equal(arrow.length,1);assert.equal(arrow[0].fill,expected);assert.deepEqual(await run('fixture.actualRenderer.getView().airflowMaterialColors'),[expected]);assert.equal(await run(`document.querySelector('#fallback2 polygon[data-airflow=supply]').getAttribute('fill')`),expected);}
 const supply=await fanArrow();const warm=await run(`fixture.ventState(true,'exhaust',35)`);const exhaust=await fanArrow();assert.notDeepEqual(exhaust[0].points,supply[0].points);assert.notEqual(warm,supply[0].fill);assert.deepEqual(await run('fixture.actualRenderer.getView().airflowMaterialColors'),[warm]);
 await run(`fixture.ventState(true,null,12)`);assert.equal((await fanArrow()).length,0);assert.ok(await run(`fixture.actualSurfaces.filter(s=>s.attrs.includes('data-vent-running="true"')).length===3`));assert.equal(await run('fixture.actualRenderer.getView().animatedSurfaces'),3);
 await run(`fixture.ventState(true,'supply',null)`);assert.deepEqual(await run('fixture.actualRenderer.getView().airflowMaterialColors'),['#8496a3']);
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await run(`fixture.ventState(true,'exhaust',35)`);assert.equal(await run('fixture.actualRenderer.getView().animatedSurfaces'),0);assert.equal(await run(`document.querySelectorAll('#fallback2 [data-vent-running="true"] animate').length`),0);assert.equal((await fanArrow()).length,1);
 await run(`fixture.ventState(false,'supply',12)`);assert.equal((await fanArrow()).length,0);assert.equal(await run('fixture.actualRenderer.getView().animatedSurfaces'),0);await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});console.log('PASS actual WebGL/SVG ventilation: known supply/exhaust colours, neutral unknown temperature, unknown direction no airflow, running fan animation and reduced-motion.');
 // #247: measure actual viewport-dependent transition with real touch
 // and CSS projected scale in a neutral eight-floor model.
 await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await send('Emulation.setDeviceMetricsOverride',{width:1200,height:800,deviceScaleFactor:1,mobile:false});
 const setupSchnitt=`(()=>{const model=structuredClone(fixture.data.model);window.schnittDaten={...fixture.data,model,result:Core.calc(model,'design'),fit:true,previewRoom:null,selectedRoom:null,autoExterior:true,interiorMode:'auto',overlay:'none',gebaeudeUmgebung:{version:1,typ:'mehrfamilienhaus',geschosse:8,eigenesGeschoss:4,geschossHoehe:3.3,umgebung:[]}};fixture.api.update(schnittDaten);fixture.fallback.update(schnittDaten);return true;})()`;
 await run("for(const id of ['host','fallback','host2','fallback2']){const el=document.querySelector('#'+id);el.style.width='1100px';el.style.height='600px';}true");await run(setupSchnitt);
 const warten=async()=>run(`(async()=>{const r=fixture.actualRenderer,deadline=performance.now()+8000,lesen=()=>{const v=r.getView();return {zoom:v.zoom,mix:v.interiorBlend,target:v.target,span:Number(r.layer.dataset.cameraSpan),width:v.width,height:v.height,fensterPixel:Math.hypot(...r.projectScreen([1.2,0,1.0]).map((q,i)=>q-r.projectScreen([0,0,1.0])[i]))};};let alt='',stabil=0;while(performance.now()<deadline){await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));const neu=JSON.stringify(lesen());stabil=neu===alt?stabil+1:0;alt=neu;if(stabil>=3&&!r.getView().transitioning)return JSON.parse(neu);}throw Error('Schnitt nicht stabil');})()`);
 await warten();await run('fixture.actualRenderer.setView({zoom:1.6});true');const desktopSchnitt=await warten();assert.ok(desktopSchnitt.mix>.5&&desktopSchnitt.mix<1,'Desktop behält bisherigen Schnittverlauf');
 await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await run("for(const id of ['host','fallback','host2','fallback2']){const el=document.querySelector('#'+id);el.style.width='360px';el.style.height='360px';}fixture.api.update({...schnittDaten,fit:true});fixture.fallback.update({...schnittDaten,fit:true});document.querySelector('#host').scrollIntoView({block:'center'});true");
 const startSchnitt=await warten(),punktSchnitt=await run(`(()=>{const b=fixture.actualRenderer.canvas.getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.y+b.height/2)};})()`);assert.equal(startSchnitt.zoom,1);assert.equal(startSchnitt.mix,0);
 const pinchen=async(von,bis)=>{const punkte=r=>[{x:punktSchnitt.x-r,y:punktSchnitt.y,id:1},{x:punktSchnitt.x+r,y:punktSchnitt.y,id:2}];await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:punkte(von)});await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:punkte(bis)});await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});const amEnde=await run('fixture.actualRenderer.getView().target'),stabil=await warten();assert.deepEqual(stabil.target,amEnde,'Schnittwechsel selbst verschiebt Kamera nicht');return stabil;};
 const frueh=await pinchen(50,80);assert.ok(frueh.zoom>1.45&&frueh.zoom<1.75);assert.equal(frueh.mix,0,'Kompakte Ansicht bleibt bei noch kleinen Fenstern außen');const nah=await pinchen(27,128);assert.ok(nah.zoom>frueh.zoom&&nah.mix>.99,'Innen spätestens bei erreichbarer Zoomgrenze');assert.ok(nah.fensterPixel>frueh.fensterPixel);
 const zurueck=await pinchen(128,18);assert.equal(zurueck.mix,0);assert.ok(zurueck.zoom<1.2);
 const svgSchnitt=await run(`(()=>{const svg=document.querySelector('#fallback2'),lesen=()=>({mix:Number(svg.dataset.interiorBlend),viewBox:svg.getAttribute('viewBox')}),wheel=d=>svg.dispatchEvent(new WheelEvent('wheel',{deltaY:d,bubbles:true,cancelable:true}));const vorher=lesen();wheel(-Math.log(1.6)/.0015);const frueh=lesen();wheel(-1800);const nah=lesen();wheel(2600);const zurueck=lesen();return {vorher,frueh,nah,zurueck};})()`);assert.equal(svgSchnitt.frueh.mix,0);assert.equal(svgSchnitt.nah.mix,1);assert.equal(svgSchnitt.zurueck.mix,0);
 console.log('Mobile cutaway viewport / real CDP pinch:',JSON.stringify({desktopSchnitt,startSchnitt,frueh,nah,zurueck,svgSchnitt}));
 // Tablet landscape shares physical-scale rule and manual override remains immediate.
 await send('Emulation.setDeviceMetricsOverride',{width:844,height:600,deviceScaleFactor:1,mobile:true});
 await run("for(const id of ['host','fallback','host2','fallback2']){const el=document.querySelector('#'+id);el.style.width='800px';el.style.height='350px';}fixture.api.update({...schnittDaten,fit:true});fixture.fallback.update({...schnittDaten,fit:true});true");await warten();await run('fixture.actualRenderer.setView({zoom:1.6});true');const tablet=await warten();assert.ok(tablet.mix<desktopSchnitt.mix);
 await run('fixture.api.update({...schnittDaten,fit:false,interiorMode:"innen"});fixture.fallback.update({...schnittDaten,fit:false,interiorMode:"innen"});true');assert.equal((await warten()).mix,1);assert.equal(await run('Number(document.querySelector("#fallback2").dataset.interiorBlend)'),1);
 await run('fixture.api.update({...schnittDaten,fit:false,interiorMode:"aussen"});fixture.fallback.update({...schnittDaten,fit:false,interiorMode:"aussen"});true');assert.equal((await warten()).mix,0);assert.equal(await run('Number(document.querySelector("#fallback2").dataset.interiorBlend)'),0);
 console.log('PASS tablet projected scale and manual inside/outside preserve override.',JSON.stringify(tablet));
 assert.deepEqual(await run('window.fixture.errors'),['Error: test fallback']);
 await run('window.fixture.api.dispose();window.fixture.fallback.dispose();true');
 assert.equal(await run('document.querySelector("#host canvas")'),null);
 assert.equal(await run('document.querySelector("#fallback2 polygon")'),null);
 console.log('Studio scene: browser WebGL, room focus/reset, themes, truthful overlay, SVG fallback, disposal passed.');
}finally{
 ws?.close();child.kill();server.close();await pause(500);
 // Browser profile is a dedicated mkdtemp in the OS temp folder, never user data.
 try{const real=await fs.realpath(profile),base=await fs.realpath(os.tmpdir());if(path.dirname(real)===base&&path.basename(real).startsWith('thermobuilder-studio-scene-'))await fs.rm(real,{recursive:true,force:true});}catch{}
}

