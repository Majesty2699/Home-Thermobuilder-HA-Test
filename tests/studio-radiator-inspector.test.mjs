import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import vm from 'node:vm';
import {radiatorDraft,validateRadiatorPatch,applyRadiatorPatch,validateRadiatorBinding,validateRadiatorBindings,normaliseRadiatorReadings,estimateRadiatorOutput,applyStudioRadiatorNominal} from '../studio/radiator-inspector.mjs';

const Core=vm.runInNewContext((await readFile(new URL('../core.js',import.meta.url),'utf8'))+'\nCore');
const imported={id:'rad',room:'room',wall:'wall',type:'radiator',width:1,height:.6,sill:.15,qn:0,n:1,confirmed:false};
assert.deepEqual(radiatorDraft(imported,{geometryOnly:true}),{kind:'custom',qn:'',n:'',referenceType:null});
const patch=validateRadiatorPatch(imported,{kind:'21',qn:'1524',n:'1,3'},Core);
assert.deepEqual(patch,{qn:1524,n:1.3,radiatorNominalConfirmed:true,radiatorReference:null});
const filled=applyRadiatorPatch(imported,patch);
assert.equal(filled.qn,1524);assert.equal(filled.radiatorKind,undefined);assert.equal(filled.confirmed,false);assert.equal(imported.qn,0);
const project={geometryOnly:true,components:[filled]};assert.equal(project.geometryOnly,true);
const bad={...imported,height:1.222,width:.5,visualDepth:.105,radiatorKind:'bath'},badRef=Core.radiatorReference(bad,'flores2025'),badPatch=validateRadiatorPatch(bad,{kind:'bath',qn:badRef.qn,n:badRef.n,referenceType:'flores2025'},Core);assert.equal(badPatch.qn,581);assert.equal(badPatch.radiatorReference.type,'flores2025');assert.equal(applyRadiatorPatch(bad,badPatch).visualDepth,.105);assert.equal(validateRadiatorPatch(bad,{kind:'bath',qn:700,n:badRef.n,referenceType:'flores2025'},Core).radiatorReference,null);
const reference=Core.radiatorReference(imported,'22');
const catalogPatch=validateRadiatorPatch(imported,{kind:'22',qn:reference.qn,n:reference.n,referenceType:'22'},Core);
assert.deepEqual(catalogPatch.radiatorReference,{type:'22',height:.6,length:1});
const modelForPatch={version:12,components:[{...imported,radiatorKind:'22',visualDepth:.105}]};const changedThermo=applyStudioRadiatorNominal(modelForPatch,'rad',catalogPatch);assert.equal(changedThermo.components[0].radiatorKind,'22');assert.equal(changedThermo.components[0].visualDepth,.105);assert.equal(changedThermo.components[0].confirmed,false);assert.throws(()=>applyStudioRadiatorNominal(modelForPatch,'rad',{...catalogPatch,radiatorKind:'22'}),/Nenndaten/);
// A bath series cannot be applied or smuggled through a precomputed Studio patch for a fixed Type 22.
const andereBauart={...bad,radiatorKind:'22'},badModel={version:12,components:[andereBauart]},vorherBad=JSON.stringify(andereBauart);
assert.throws(()=>Core.radiatorReference(andereBauart,'flores2025'),/Bauart/);assert.throws(()=>Core.applyRadiatorReference(andereBauart,'flores2025'),/Bauart/);
assert.throws(()=>validateRadiatorPatch(andereBauart,{kind:'bath',qn:581,n:1.3115,referenceType:'flores2025'},Core),/Bauart/);
assert.throws(()=>applyStudioRadiatorNominal(badModel,'rad',badPatch),/Bauart/);assert.equal(JSON.stringify(andereBauart),vorherBad);
assert.equal(applyStudioRadiatorNominal({version:12,components:[bad]},'rad',badPatch).components[0].badheizkoerperReferenz.type,'flores2025');
assert.equal(validateRadiatorPatch(andereBauart,{kind:'bath',qn:581,n:1.3115},Core).radiatorReference,null);
// Explicitly unknown types remain eligible for a compatible catalog reference without changing geometry.
for(const typ of ['custom',undefined])assert.equal(Core.radiatorReference({...bad,radiatorKind:typ},'flores2025').qn,581);
assert.equal(Core.radiatorReference({...imported,radiatorKind:'21'},'21S').qn,1340);
assert.throws(()=>applyStudioRadiatorNominal({version:12,components:[{...imported,radiatorKind:'21'}]},'rad',catalogPatch),/Bauart/);
for(const type of [...Object.keys(Core.radiatorBauarten),undefined])for(const series of [...Object.keys(Core.radiatorCatalog),...Object.keys(Core.badheizkoerperKatalog)]){
 const fixture={...imported,radiatorKind:type},current=Core.heizkoerperBauartPasst(fixture,series);
 const candidate={...catalogPatch,radiatorReference:{type:series,height:.6,length:1}};
 const run=()=>applyStudioRadiatorNominal({version:12,components:[fixture]},'rad',candidate);
 if(current)assert.doesNotThrow(run);else assert.throws(run,/Bauart/);
}
assert.ok(!('radiatorReference' in applyRadiatorPatch({...imported,radiatorReference:catalogPatch.radiatorReference},patch)));
assert.equal(validateRadiatorPatch(imported,{kind:'22',qn:reference.qn+1,n:reference.n,referenceType:'22'},Core).radiatorReference,null);
assert.equal(validateRadiatorPatch({...imported,width:4},{kind:'22',qn:reference.qn,n:reference.n,referenceType:'22'},Core).radiatorReference,null);
assert.throws(()=>validateRadiatorPatch(imported,{kind:'22',qn:0,n:1.3},Core),/Nennleistung/);
assert.throws(()=>validateRadiatorPatch(imported,{kind:'22',qn:500,n:'Infinity'},Core),/exponent/i);
assert.throws(()=>validateRadiatorPatch(imported,{kind:'no',qn:500,n:1.3},Core),/Heizkörpertyp/);
assert.throws(()=>validateRadiatorPatch(imported,{kind:'22',qn:500,n:1.3,referenceType:'11'},Core),/Katalogreihe/);
assert.throws(()=>validateRadiatorPatch({...imported,type:'window'},{kind:'22',qn:500,n:1.3},Core),/Heizkörper/);
assert.deepEqual(validateRadiatorBinding(null),{});assert.deepEqual(validateRadiatorBindings(undefined,project),{});
const bindings={climate:'climate.test',temperature:'sensor.temp',valvePosition:'sensor.humidity',supply:'sensor.grid',return:'sensor.house'};
assert.deepEqual(validateRadiatorBinding({...bindings,return:''}),{climate:'climate.test',temperature:'sensor.temp',valvePosition:'sensor.humidity',supply:'sensor.grid'});
assert.deepEqual(validateRadiatorBindings({rad:bindings},project),{rad:bindings});
assert.deepEqual(validateRadiatorBindings({rad:null},project),{});
assert.throws(()=>validateRadiatorBindings({different:bindings},project),/unbekannten Heizkörper/);
assert.throws(()=>validateRadiatorBindings(JSON.parse('{"__proto__":{}}'),project),/unbekannten Heizkörper/);
assert.throws(()=>validateRadiatorBinding({unknown:'sensor.temp'}),/Unbekanntes/);
assert.throws(()=>validateRadiatorBinding({climate:'sensor.temp'}),/unzulässige/);
assert.throws(()=>validateRadiatorBinding({valvePosition:'climate.test'}),/unzulässige/);
const states={
 'climate.test':{state:'heat',attributes:{current_temperature:68,temperature:71.6,hvac_action:'heating'}},
 'sensor.temp':{state:'20.5',attributes:{unit_of_measurement:'°C'}},
 'sensor.humidity':{state:'37.5',attributes:{unit_of_measurement:'%'}},
 'sensor.grid':{s:'104',a:{unit_of_measurement:'°F'}},
 'sensor.house':{state:'32',attributes:{unit_of_measurement:'°C'}},
 'sensor.secret':{state:'88',attributes:{unit_of_measurement:'°C'}}
};
const readings=normaliseRadiatorReadings(bindings,states,{temperatureUnit:'°F'});
assert.equal(readings.climate.mode,'heat');assert.equal(readings.climate.activity,'heating');assert.equal(readings.climate.currentTempC,20);assert.ok(Math.abs(readings.climate.targetTempC-22)<1e-8);
assert.deepEqual(readings.temperature,{status:'valid',value:20.5});assert.deepEqual(readings.valvePosition,{status:'valid',value:37.5});
assert.equal(readings.supply.value,40);assert.equal(readings.return.value,32);
assert.equal(normaliseRadiatorReadings(bindings,states).climate.currentTempC,null);
assert.equal(normaliseRadiatorReadings(bindings,states,{connected:false}).temperature.status,'invalid');
assert.deepEqual(normaliseRadiatorReadings({},states).temperature,{status:'unbound',value:null});
const invalid=normaliseRadiatorReadings(bindings,{...states,'sensor.humidity':{state:'101',attributes:{unit_of_measurement:'%'}},'sensor.grid':{state:'40',attributes:{unit_of_measurement:'W'}},'sensor.house':{state:'unavailable'}});
assert.deepEqual(invalid.valvePosition,{status:'invalid',value:null});assert.deepEqual(invalid.supply,{status:'invalid',value:null});assert.deepEqual(invalid.return,{status:'invalid',value:null});
assert.deepEqual(normaliseRadiatorReadings(bindings,{...states,'sensor.humidity':{state:'0',attributes:{unit_of_measurement:'%'}}}).valvePosition,{status:'valid',value:0});
assert.deepEqual(normaliseRadiatorReadings(bindings,{...states,'sensor.temp':{state:'unknown',attributes:{unit_of_measurement:'°C'}}}).temperature,{status:'invalid',value:null});
const rates=normaliseRadiatorReadings({flowRate:'sensor.grid'},{'sensor.grid':{state:'2',attributes:{unit_of_measurement:'l/min'}}});assert.deepEqual(rates.flowRate,{status:'valid',value:120});
assert.deepEqual(normaliseRadiatorReadings({flowRate:'sensor.grid'},{'sensor.grid':{state:'.12',attributes:{unit_of_measurement:'m³/h'}}}).flowRate,{status:'valid',value:120});
assert.equal(normaliseRadiatorReadings({flowRate:'sensor.grid'},{'sensor.grid':{state:'-1',attributes:{unit_of_measurement:'l/h'}}}).flowRate.status,'invalid');
assert.equal(normaliseRadiatorReadings({flowRate:'sensor.grid'},{'sensor.grid':{state:'100',attributes:{unit_of_measurement:'W'}}}).flowRate.status,'invalid');
const rated={...imported,qn:1000,n:1.3,radiatorNominalConfirmed:true},reading=value=>({status:'valid',value}),normal={supply:reading(55),return:reading(45)};
const schaetzen=(c,readings,temp)=>estimateRadiatorOutput(c,readings,temp,Core);
const est=schaetzen(rated,normal,20);assert.ok(Math.abs(est.estimatedW-510.734)<.01);assert.equal(est.waterW,null);assert.equal(est.flowLh,null);
const ratedNorm=schaetzen(rated,{supply:reading(75),return:reading(65)},20);assert.ok(Math.abs(ratedNorm.estimatedW-1000)<1e-8);
const same=schaetzen(rated,{supply:reading(50),return:reading(50),flowRate:reading(60)},20);assert.equal(same.deltaLogK,30);assert.equal(same.waterW,0);
assert.equal(schaetzen(rated,{supply:reading(20),return:reading(20)},20).estimatedW,0);
const water=schaetzen(rated,{...normal,flowRate:reading(60)},20);assert.ok(Math.abs(water.waterW-697.8)<1e-8);
assert.equal(schaetzen(rated,{...normal,flowRate:reading(0)},20).estimatedW,null);assert.equal(schaetzen(rated,{...normal,flowRate:reading(0)},20).waterW,0);
assert.equal(schaetzen(rated,{...normal,flowRate:reading(60)},null).estimatedW,null);assert.ok(Math.abs(schaetzen(rated,{...normal,flowRate:reading(60)},null).waterW-697.8)<1e-8);
for(const bad of [{supply:reading(40),return:reading(50)}, {supply:reading(40),return:reading(20)}, {...normal,steady:false},{supply:reading(55),return:{status:'invalid',value:45}}])assert.equal(schaetzen(rated,bad,20).estimatedW,null);
const messung={...normal,flowRate:reading(50)},katalog={...rated,qn:reference.qn,n:reference.n,radiatorReference:catalogPatch.radiatorReference};
for(const nichtFreigegeben of [{...rated,radiatorNominalConfirmed:false},{...rated,radiatorNominalConfirmed:undefined},{...katalog,radiatorReference:{...katalog.radiatorReference,length:.9}},{...katalog,qn:11}]){
 const o=schaetzen(nichtFreigegeben,messung,20);assert.equal(o.estimatedW,null);assert.ok(Math.abs(o.waterW-581.5)<1e-8);assert.match(o.estimateReason,/nicht freigegeben/);
 assert.equal(schaetzen(nichtFreigegeben,{supply:reading(20),return:reading(20),flowRate:reading(0)},20).estimatedW,null);
}
assert.ok(schaetzen(katalog,messung,20).estimatedW>0);assert.equal(estimateRadiatorOutput(rated,messung,20).estimatedW,null);assert.ok(Math.abs(estimateRadiatorOutput(rated,messung,20).waterW-581.5)<1e-8);

console.log('Radiator inspector: nominal values, exact catalog provenance, manual inputs, row bounds, explicit read-only sensor states and missing values PASS');

// Optional isolated, actual browser check. The integrated Studio browser tests remain separate.
if(process.env.STUDIO_RADIATOR_BROWSER){
 const html='<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/radiator-inspector.css"><body style="margin:0;background:#09121c"><div id="host"></div><script src="/core.js"></script><script type="module">'+
 "import {renderRadiatorInspector} from '/radiator-inspector.mjs';"+
 "const host=document.getElementById('host'),component={id:'rad',type:'radiator',name:'<img src=x onerror=alert(1)>',width:1,height:.6,sill:.15,qn:0,n:1},room={id:'room',name:'Raum'};let save,bind,editor=0;"+
 "const check=(x,msg)=>{if(!x)throw Error(msg);};const props={component,room,Core,editable:true,geometryOnly:true,onSave:p=>save=p,onBind:(p,o)=>bind=[p,o],manualBindings:true};"+
 "try{renderRadiatorInspector(host,props);check(!host.querySelector('img'),'untrusted name markup');const qn=host.querySelector('[data-ri-field=qn]');check(qn.value==='','missing QN');check(!save&&!bind,'no implicit writes');const type=host.querySelector('[data-ri-field=kind]');type.value='22';type.dispatchEvent(new Event('change'));host.querySelector('[data-ri-action=reference]').click();check(Number(qn.value)>1000,'explicit catalog');check(!save,'not yet saved');qn.value='1499';qn.dispatchEvent(new Event('input'));renderRadiatorInspector(host,{...props,values:{}});check(host.querySelector('[data-ri-field=qn]').value==='1499','live rerender retains unsaved edit');host.querySelector('[data-ri-action=save]').click();await Promise.resolve();check(save.qn===1499&&!save.radiatorReference,'manual data save');const supply=host.querySelector('[data-ri-binding=supply]');check(supply.tagName==='INPUT','local manual input');supply.value='sensor.temp';host.querySelector('[data-ri-action=bind]').click();await Promise.resolve();check(bind[0].supply==='sensor.temp'&&!bind[1].save,'session binding');check(host.querySelector('[data-ri-action=persist]').hidden,'local cannot persist');"+
 "renderRadiatorInspector(host,{component,room,Core,editable:false,onOpenEditor:()=>editor++,entityCatalog:[{id:'climate.test',name:'Thermostat',domain:'climate'},{id:'sensor.temp',name:'Testwert',unit:'°C'},{id:'sensor.humidity',name:'Ventil',unit:'%'}],bindings:{climate:'climate.test',supply:'sensor.temp'},values:{climate:{status:'valid',mode:'heat',activity:'heating',currentTempC:20,targetTempC:21},supply:{status:'invalid',value:null}},onBind:(p,o)=>bind=[p,o],canPersistBindings:true});check(host.querySelector('[data-ri-field=qn]').readOnly,'HA read-only model');check(host.querySelector('[data-ri-reading=climate]').textContent.includes('20 °C'),'climate measured value');check(host.querySelector('[data-ri-reading=supply]').dataset.status==='invalid','offline red');check(host.querySelector('[data-ri-reading=return]').dataset.status==='unbound','unbound yellow');const select=host.querySelector('[data-ri-binding=supply]');check(select.tagName==='SELECT'&&select.value==='sensor.temp'&&select.options.length===2,'typed catalog only');host.querySelector('[data-ri-action=persist]').click();await Promise.resolve();check(bind[1].save===true,'explicit HA profile save');[...host.querySelectorAll('button')].find(x=>x.textContent==='Planeditor öffnen').click();check(editor===1,'editor navigation');renderRadiatorInspector(host,{component,room,Core,adaptive:true,liveOnly:true,bindings:{supply:'sensor.temp'},values:{supply:{status:'invalid',value:null}}});check(host.querySelector('[data-ri-reading=supply]').hidden===false,'mapped offline stays');check(host.querySelector('[data-ri-reading=return]').hidden===true,'unassigned return hidden');check(host.querySelector('.ri-power-panel').hidden===true,'heat power without inputs hidden');renderRadiatorInspector(host,{component:{...component,qn:1000,n:1.3},room:{...room,sensor:'sensor.room'},Core,adaptive:true,liveOnly:true,bindings:{supply:'sensor.temp',return:'sensor.other'},values:{}});check(host.querySelector('.ri-power-panel').hidden===false,'configured passive power retained on offline');check(host.querySelector('[data-ri-power=water]').parentElement.hidden===true,'water power without flow hidden');const messwerte={supply:{status:'valid',value:55},return:{status:'valid',value:45},flowRate:{status:'valid',value:50}},daten={component:{...component,qn:1000,n:1.3,radiatorNominalConfirmed:false},room:{...room,sensor:'sensor.room'},Core,adaptive:true,liveOnly:true,bindings:{supply:'sensor.temp',return:'sensor.other',flowRate:'sensor.grid'},values:messwerte,roomTempC:20};renderRadiatorInspector(host,daten);check(host.querySelector('[data-ri-power=estimated]').textContent==='—'&&host.querySelector('[data-ri-power=water]').textContent==='581,5 W','unreleased passive hidden value but measured water valid');check(host.innerText.includes('nicht freigegeben'),'reason displayed');renderRadiatorInspector(host,{...daten,component:{...daten.component,radiatorNominalConfirmed:true}});check(host.querySelector('[data-ri-power=estimated]').textContent==='510,7 W','released passive estimate');check(host.scrollWidth<=document.documentElement.clientWidth+1,'responsive width');document.body.dataset.test='passed';}catch(e){document.body.dataset.test='failed';document.body.append(e.message)}"+
 '</script></body>';
 const paths={'/core.js':new URL('../core.js',import.meta.url),'/radiator-inspector.mjs':new URL('../studio/radiator-inspector.mjs',import.meta.url),'/messwerte.mjs':new URL('../studio/messwerte.mjs',import.meta.url),'/model/heizung/heizkoerper-daten.mjs':new URL('../studio/model/heizung/heizkoerper-daten.mjs',import.meta.url),'/model/shared/messwerte.mjs':new URL('../studio/model/shared/messwerte.mjs',import.meta.url),'/model/shared/heizkoerper-leistung.mjs':new URL('../studio/model/shared/heizkoerper-leistung.mjs',import.meta.url),'/radiator-inspector.css':new URL('../studio/radiator-inspector.css',import.meta.url)};
 const server=createServer(async(req,res)=>{try{if(req.url==='/'){res.setHeader('content-type','text/html; charset=utf-8');res.end(html);}else if(Object.hasOwn(paths,req.url)){res.setHeader('content-type',req.url.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8');res.end(await readFile(paths[req.url]));}else{res.statusCode=404;res.end();}}catch(e){res.statusCode=500;res.end(String(e));}});
 const profile=await mkdtemp(join(tmpdir(),'studio-radiator-test-'));
 try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const child=spawn(process.env.STUDIO_RADIATOR_BROWSER,['--headless=new','--disable-gpu','--no-first-run','--disable-background-networking','--user-data-dir='+profile,'--window-size=420,900','--virtual-time-budget=3000','--dump-dom','http://127.0.0.1:'+server.address().port+'/'],{windowsHide:true});
  let stdout='',stderr='';child.stdout.on('data',d=>stdout+=d);child.stderr.on('data',d=>stderr+=d);
  const timeout=setTimeout(()=>child.kill(),25000);const code=await new Promise((ok,no)=>{child.on('close',ok);child.on('error',no);});clearTimeout(timeout);
  assert.equal(code,0,stderr);assert.match(stdout,/data-test="passed"/,stdout);
  console.log('Radiator inspector: isolated actual browser, local draft, catalog selection, HA read-only model, live statuses, deliberate profile action and mobile layout PASS.');
 }finally{server.close();if(dirname(profile)===tmpdir()&&basename(profile).startsWith('studio-radiator-test-'))await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:300}).catch(()=>{});}
}

{
 const {heizkoerperAufnahme}=await import('../studio/model/heizung/heizkoerper-daten.mjs');
 const objekt={id:'rad',room:'raum',type:'radiator',qn:1000,n:1.3,radiatorNominalConfirmed:true};
 const zuordnung={supply:'sensor.temp',return:'sensor.other'};
 const lesung={supply:{status:'valid',value:55},return:{status:'valid',value:45},flowRate:{status:'valid',value:20}};
 const messquellen={supply:{entity:'sensor.temp',attribute:'',unit:null}};
 const aufnahme={at:120000,live:{temps:{raum:20},targets:{raum:25}},radiators:{rad:lesung},radiatorSources:{rad:messquellen}};
 const vorher=JSON.stringify([objekt,zuordnung,aufnahme]),daten=heizkoerperAufnahme(objekt,aufnahme,zuordnung,Core);
 assert.equal(daten.id,'rad');assert.equal(daten.component,objekt);assert.equal(daten.values,lesung);assert.equal(daten.messquellen,messquellen);assert.equal(daten.zeitpunkt,120000);assert.equal(daten.roomTempC,20);assert.ok(Math.abs(daten.leistung.waterW-232.6)<1e-9);assert.ok(daten.leistung.estimatedW>0);
 const ungeprueft=heizkoerperAufnahme({...objekt,radiatorNominalConfirmed:false},aufnahme,zuordnung,Core);assert.equal(ungeprueft.leistung.estimatedW,null);assert.equal(ungeprueft.leistung.waterW,daten.leistung.waterW);
 assert.ok(Object.isFrozen(daten));assert.ok(Object.isFrozen(daten.bindings));assert.ok(Object.isFrozen(daten.leistung));
 const next=heizkoerperAufnahme(objekt,{...aufnahme,radiators:{},live:{targets:{raum:25}}},zuordnung,Core);assert.equal(next.roomTempC,null);assert.equal(next.leistung.estimatedW,null);assert.equal(next.leistung.waterW,null);assert.equal(JSON.stringify([objekt,zuordnung,aufnahme]),vorher);
 console.log('PASS one canonical radiator object view with assignment, actual snapshot and shared heat output; no persistent copies.');
}
