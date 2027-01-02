/* D30: isolated, fail-closed release gate; never reads ignored project data. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync,execFileSync,execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {SHA,developerOnly,privatePath,privateContent,privacyId,readTreeEntries,validateFrozenRuntime,threePrefix,threeVendor,isVendor,publicBrandHashes,publicDemoHashes,suncalcHashes,thirdPartySourceHashes,coreLicenseHashes} from './release-profile.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2), opts={};
const usage=()=>{console.error('Usage: node tools/verify-release.mjs [--js-only | --python-only | --security-only] [--candidate <commit> --test-source <developer-commit>]');process.exit(2);};
for(let i=0;i<args.length;i++){
 const a=args[i];if(Object.hasOwn(opts,a))usage();
 if(['--js-only','--python-only','--security-only'].includes(a))opts[a]=true;
 else if(['--candidate','--test-source'].includes(a)){const value=args[++i];if(!SHA.test(value||''))usage();opts[a]=value;}
 else usage();
}
const jsOnly=!!opts['--js-only'],pyOnly=!!opts['--python-only'],securityOnly=!!opts['--security-only'],candidate=opts['--candidate'],testSource=opts['--test-source'];
if([jsOnly,pyOnly,securityOnly].filter(Boolean).length>1||!!candidate!==!!testSource)usage();
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024,stdio:['ignore','pipe','pipe']});
// Read exact Git blobs in a single bounded batch. Tree validation and the later
// checksum, privacy and reproduction gates are unchanged. Object IDs are used
// rather than paths, so spaces/non-ASCII filenames cannot affect framing.
function readBlobs(ids){
 const unique=[...new Set(ids)];if(!unique.length)return new Map();
 const bytes=execFileSync('git',['cat-file','--batch'],{cwd:root,input:unique.join('\n')+'\n',maxBuffer:160*1024*1024,windowsHide:true,stdio:['pipe','pipe','pipe']});
 let offset=0;const blobs=new Map();for(const id of unique){
  const end=bytes.indexOf(10,offset);if(end<offset)throw Error('Git-Blob-Protokoll unvollständig');
  const [actual,type,size,...extra]=bytes.subarray(offset,end).toString('ascii').split(' '),length=Number(size),finish=end+1+length;
  if(actual!==id||type!=='blob'||extra.length||!/^\d+$/.test(size)||!Number.isSafeInteger(length)||length<0||finish>=bytes.length||bytes[finish]!==10)throw Error('Git-Blob-Protokoll ungültig');
  blobs.set(id,bytes.subarray(end+1,finish));offset=finish+1;
 }if(offset!==bytes.length)throw Error('Unerwartete Git-Blob-Daten');return blobs;
}
const qstart=performance.now(),timings=[];
const run=(exe,a,cwd,extra={},group='setup',name=a.at(-1))=>{
 const start=performance.now(),r=spawnSync(exe,a,{cwd,stdio:'inherit',windowsHide:true,env:{...process.env,THERMOPLAN_NO_OPEN:'1',PYTHONDONTWRITEBYTECODE:'1',GITHUB_STEP_SUMMARY:'',...extra},timeout:180000});
 const durationMs=Math.round(performance.now()-start),ok=!r.error&&r.status===0;
 timings.push({group,name,durationMs,status:ok?'PASS':'FAIL'});
 console.log('[DURATION] '+group+' '+name+': '+(durationMs/1000).toFixed(3)+'s ('+(ok?'PASS':'FAIL')+')');
 if(!ok)throw Error('Prüfung fehlgeschlagen: '+exe+' '+a.join(' ')+' ('+(r.error?.message??r.status)+')');
};
// Process-isolated JS/Python and a narrowly audited set of non-WebGL Chromium tests may overlap.
// WebGL/performance and server update/restart tests remain sequential, avoiding GPU contention.
// A nested gate invoked by a gate regression receives one worker.
const workerCount=Math.max(1,Math.min(4,Math.floor(Number(process.env.THERMOBUILDER_GATE_WORKERS)||os.availableParallelism())));
const wallTimes={};
async function isolatedTests(files,exe,prefix,cwd,group,{workers=workerCount,extra={}}={}){
 const started=performance.now(),results=new Array(files.length);let next=0;
 async function worker(){for(;;){const index=next++;if(index>=files.length)return;const file=files[index],begin=performance.now();
  results[index]=await new Promise(resolve=>execFile(exe,[...prefix,file],{cwd,encoding:'utf8',windowsHide:true,env:{...process.env,THERMOPLAN_NO_OPEN:'1',PYTHONDONTWRITEBYTECODE:'1',GITHUB_STEP_SUMMARY:'',THERMOBUILDER_GATE_WORKERS:'1',...extra},timeout:180000,maxBuffer:16*1024*1024},(error,stdout,stderr)=>resolve({file,error,stdout,stderr,durationMs:Math.round(performance.now()-begin)})));
 }}
 await Promise.all(Array.from({length:Math.min(workers,files.length)},worker));
 wallTimes[group]=Math.round(performance.now()-started);let fehlgeschlagen=[];
 for(const row of results){const {file,error,stdout,stderr,durationMs}=row;console.log('\n['+group+'] '+file);if(stdout)process.stdout.write(stdout);if(stderr)process.stderr.write(stderr);timings.push({group,name:file,durationMs,status:error?'FAIL':'PASS'});console.log('[DURATION] '+group+' '+file+': '+(durationMs/1000).toFixed(3)+'s ('+(error?'FAIL':'PASS')+')');if(error)fehlgeschlagen.push(file+' ('+(error.code??error.message)+')');}
 console.log('['+group+'] '+files.length+' Tests; '+workers+' Worker; '+(wallTimes[group]/1000).toFixed(3)+' s reale Gruppenlaufzeit.');if(fehlgeschlagen.length)throw Error('Prüfung fehlgeschlagen: '+fehlgeschlagen.join(', '));
}
function timingSummary(status){
 const elapsedMs=Math.round(performance.now()-qstart),testTimings=timings.filter(t=>['JS','BROWSER','UPDATE','PY'].includes(t.group)),totals=Object.fromEntries(['JS','BROWSER','UPDATE','PY','setup'].map(group=>[group,timings.filter(t=>t.group===group).reduce((s,t)=>s+t.durationMs,0)])),slowest=[...testTimings].sort((a,b)=>b.durationMs-a.durationMs).slice(0,5),seconds=ms=>(ms/1000).toFixed(3)+' s';
 console.log(JSON.stringify({timing:{status,elapsedMs,testTotalMs:testTimings.reduce((s,t)=>s+t.durationMs,0),groupTotalsMs:totals,groupWallTimesMs:wallTimes,workers:workerCount,tests:testTimings,slowest}}));
 console.log('Gesamt: '+seconds(elapsedMs)+'; Summe Einzeltestzeiten: '+seconds(testTimings.reduce((s,t)=>s+t.durationMs,0))+'; langsamste Einzeltests: '+slowest.map(t=>t.name+' '+seconds(t.durationMs)).join(', '));
 if(elapsedMs>180000||testTimings.some(t=>t.durationMs>30000))console.warn('Laufzeitziel überschritten: Gate 180 s / Einzeltest 30 s; Qualitätsprüfungen bleiben verpflichtend.');
 if(process.env.GITHUB_STEP_SUMMARY){const lines=['## ThermoBuilder Quality Gate – '+status,'','- Gesamtzeit: '+seconds(elapsedMs),'- Testzeit: '+seconds(testTimings.reduce((s,t)=>s+t.durationMs,0)),'','| Gruppe | Laufzeit |','| --- | ---: |',...Object.entries(totals).map(([g,n])=>'| '+g+' | '+seconds(n)+' |'),'','### Langsamste fünf Tests','','| Test | Laufzeit | Status |','| --- | ---: | --- |',...slowest.map(t=>'| '+t.name+' | '+seconds(t.durationMs)+' | '+t.status+' |'),'','### Einzeltests','','| Test | Laufzeit | Status |','| --- | ---: | --- |',...testTimings.map(t=>'| '+t.name+' | '+seconds(t.durationMs)+' | '+t.status+' |'),''];try{fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,lines.join('\n'));}catch{console.warn('GitHub-Schrittübersicht konnte nicht geschrieben werden; Laufzeiten stehen im Log.');}}
}
function interpreter(){
 if(process.env.THERMOBUILDER_PYTHON_SERIE&&!process.env.THERMOBUILDER_PYTHON)throw Error('Vorgegebene Python-Serie benötigt den expliziten Interpreterpfad.');
 const candidates=process.env.THERMOBUILDER_PYTHON?[[process.env.THERMOBUILDER_PYTHON,[]]]:process.platform==='win32'?[['py',['-3']],['python',[]]]:[['python3',[]],['python',[]]];
 for(const [exe,prefix] of candidates){
   if(!process.env.THERMOBUILDER_PYTHON&&process.platform==='win32'&&exe==='python'){try{const paths=execFileSync('where.exe',['python'],{encoding:'utf8'}).trim().split(/\r?\n/);if(!paths.length||paths.every(x=>/\\WindowsApps\\python/i.test(x)))continue;}catch{continue;}}
   const result=spawnSync(exe,[...prefix,'-c','import sys; assert sys.version_info >= (3, 10); print(sys.version.split()[0])'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:10000});
   if(result.status===0){
     const version=result.stdout.trim(),serie=process.env.THERMOBUILDER_PYTHON_SERIE;
     if(serie&&(!/^\d+\.\d+$/.test(serie)||!version.startsWith(serie+'.')))throw Error('Python-Interpreter entspricht nicht der geforderten Serie '+serie+' (tatsächlich '+version+').');
     return {exe,prefix,version};
   }
 }
 throw Error('Python 3.10+ fehlt. Vollprüfung nicht bestanden; --js-only ist ausdrücklich nur Teilprüfung (kein Release-Freigabenachweis).');
}
const studioGenerated=fs.existsSync(path.join(root,'studio','serve.mjs'))?['index.html','studio.css','timeline.css','dashboards.css','main.mjs','scene.mjs','model.mjs','demo.mjs','timeline.mjs','model/shared/energie-zaehlerrollen.mjs','model/shared/energie-statistik.mjs','model/shared/heizkoerper-leistung.mjs','model/shared/heizenergie-verlauf.mjs','model/shared/geraete-messwerte.mjs','model/shared/kontakt-messquelle.mjs','model/shared/lueftungs-messquelle.mjs','services/ha-recorder-dienst.mjs','model/shared/messwerte.mjs','model/shared/thermische-messquelle.mjs','model/shared/import-pruefung.mjs','model/shared/ansicht-zustand.mjs','model/shared/himmelsverlauf.mjs','view/shared/himmelsverlauf-anzeige.mjs','model/archiv/zeitaufnahme.mjs','view/zeitleiste/zeitleiste-anzeige.mjs','dashboards.mjs','ha-source.mjs','insights.mjs','neon-import.mjs','outdoor.mjs','model/gebaeude/aussenbereiche.mjs','model/gebaeude/umgebung.mjs','services/aussenbereich-import.mjs','gebaeudekontext.mjs','statusmeldungen.mjs','freie-messrollen.mjs','freie-messrollen-editor.mjs','zuordnungsprofil-transfer.mjs','zuordnungsprofil-editor.mjs','temperatur-farbskala.mjs','temperatur-skala-editor.mjs','tageslicht.mjs','view/shared/raum-messwertanzeige.mjs','view/shared/szenen-eingaben.mjs','model/shared/ansichtsprofil.mjs','model/shared/planer-ansichtsvertrag.mjs','services/lokales-ansichtsprofil.mjs','model/shared/projekt-dateiname.mjs','model/shared/messwert-farbskala.mjs','view/shared/messwert-skala-editor.mjs','view/shared/raum-info.mjs','view/shared/detail-render-ablauf.mjs','radiator-inspector.mjs','model/heizung/heizkoerper-daten.mjs','radiator-inspector.css','room-bindings.mjs','model/shared/objekt-sensorrollen.mjs','messwerte.mjs','pane-leaf.mjs','transfer.js','core.js','live-data.js'].map(f=>'custom_components/thermobuilder/www/studio/'+f):[];
const generated=[...studioGenerated,'index.html','custom_components/thermobuilder/www/index.html','custom_components/thermobuilder/www/live-data.module.js','custom_components/thermobuilder/www/native-card.js','custom_components/thermobuilder/www/hersteller-quellen.mjs','custom_components/thermobuilder/heizkoerper-katalog.json'];
const normalize=s=>s.replace(/\r\n/g,'\n');
const digest=text=>createHash('sha256').update(text).digest('hex');
let tmp,gateStatus='FAIL';
try{
 const sha=candidate||git('rev-parse','HEAD').trim();
 if(git('status','--porcelain','--untracked-files=normal').trim())throw Error('Release-Prüfung benötigt einen sauberen, eingecheckten Kandidaten; keine Benutzerdateien überschreiben.');
 if(candidate){
   for(const rev of [candidate,testSource])if(git('rev-parse','--verify',rev+'^{commit}').trim()!==rev)throw Error('Vollständiger Commit erforderlich.');
   try{git('merge-base','--is-ancestor',testSource,'refs/remotes/origin/developer');}catch{throw Error('Testquelle muss im eingefrorenen developer-Kanal liegen.');}
   validateFrozenRuntime(git,testSource,candidate);
 }
 const releaseEntries=readTreeEntries(git,sha),harnessEntries=candidate?new Map([...readTreeEntries(git,testSource)].filter(([f])=>developerOnly(f))):new Map(),files=[...releaseEntries.keys(),...harnessEntries.keys()];
 if(new Set(files).size!==files.length)throw Error('Doppelte Datei im Release-Profil');
 if(!files.includes('build.mjs')||!files.includes('core.js'))throw Error('Kein gültiger ThermoBuilder-Checkout');
 for(const f of files){if(privatePath(f))throw Error('Unzulässige oder private Datei im Git-Stand (Pfad-ID '+privacyId(f)+')');}
 const python=jsOnly||securityOnly?null:interpreter();
 tmp=fs.mkdtempSync(path.join(os.tmpdir(),'thermobuilder-release-'));
 const kopierStart=performance.now(),blobIds=new Map([...releaseEntries,...harnessEntries]),blobs=readBlobs([...blobIds.values()]);
 for(const f of files){
   const dest=path.join(tmp,f);fs.mkdirSync(path.dirname(dest),{recursive:true});
   const bytes=blobs.get(blobIds.get(f));if(!bytes)throw Error('Git-Blob fehlt');fs.writeFileSync(dest,bytes);
 }
 console.log('Isolierter Git-Checkout: '+files.length+' Dateien, '+blobs.size+' eindeutige Blobs, '+((performance.now()-kopierStart)/1000).toFixed(3)+' s.');
 const vendorPrefix='custom_components/thermobuilder/www/pdfjs/',vendorFiles=files.filter(f=>f.startsWith(vendorPrefix));
 if(vendorFiles.length){
   const manifest='docs/pdfjs-vendor-sha256.txt';if(!files.includes(manifest))throw Error('PDF.js: SHA256-Manifest fehlt.');
   const seen=new Set();
   for(const line of fs.readFileSync(path.join(tmp,manifest),'utf8').trim().split(/\r?\n/)){
     const m=/^([a-f0-9]{64})  (custom_components\/thermobuilder\/www\/pdfjs\/.+)$/.exec(line);if(!m||seen.has(m[2])||!vendorFiles.includes(m[2]))throw Error('PDF.js: ungültiger oder nicht getrackter Manifestpfad.');
     const actual=digest(fs.readFileSync(path.join(tmp,m[2])));if(actual!==m[1])throw Error('PDF.js: SHA256-Abweichung in '+m[2]);seen.add(m[2]);
   }
   if(seen.size!==vendorFiles.length)throw Error('PDF.js: unvollständiges SHA256-Manifest.');
   console.log('PDF.js: '+seen.size+' getrackte Vendor-Dateien bytegenau verifiziert.');
 }
 const threeFiles=files.filter(f=>f.startsWith(threePrefix));if(threeFiles.length){
   const expected=Object.keys(threeVendor).sort(),manifest='docs/three-vendor-sha256.txt';
   if(JSON.stringify(threeFiles.sort())!==JSON.stringify(expected)||!files.includes(manifest))throw Error('Three.js: geprüfte Vendor-Dateien/Manifest unvollständig.');
   const seen=new Set();for(const line of fs.readFileSync(path.join(tmp,manifest),'utf8').trim().split(/\r?\n/)){
     const match=/^([a-f0-9]{64})  (.+)$/.exec(line);if(!match||seen.has(match[2])||threeVendor[match[2]]!==match[1])throw Error('Three.js: unbekannter Manifestpfad oder ungeprüfte Prüfsumme.');
     if(digest(fs.readFileSync(path.join(tmp,match[2])))!==match[1])throw Error('Three.js: SHA256-Abweichung in freigegebener Vendor-Datei.');seen.add(match[2]);
   }if(seen.size!==expected.length)throw Error('Three.js: unvollständiges SHA256-Manifest.');
   console.log('Three.js: '+seen.size+' offiziell geprüfte Vendor-Dateien bytegenau verifiziert.');
 }
 for(const [f,hash] of Object.entries(suncalcHashes)){if(!files.includes(f)||digest(fs.readFileSync(path.join(tmp,f)))!==hash)throw Error('SunCalc vendor SHA-256 mismatch');}
 console.log('SunCalc: source, HA runtime and license byte-for-byte verified.');
 for(const [f,hash] of Object.entries(thirdPartySourceHashes)){if(!files.includes(f)||digest(fs.readFileSync(path.join(tmp,f)))!==hash)throw Error('Corresponding third-party source archive missing or SHA-256 mismatch');}
 console.log('Liberation font corresponding source archive: SHA-256 verified.');
 for(const [f,hash] of Object.entries(coreLicenseHashes)){if(!files.includes(f)||digest(fs.readFileSync(path.join(tmp,f)))!==hash)throw Error('Required verbatim GPLv3 license file missing or SHA-256 mismatch');}
 console.log('ThermoBuilder GPLv3 license: official copies byte-identical.');
 const privacyIssues=[];
 for(const f of files){
   if(isVendor(f))continue; // verified above against pinned manifest
   if(Object.hasOwn(publicBrandHashes,f)){if(digest(fs.readFileSync(path.join(tmp,f)))!==publicBrandHashes[f])throw Error('Previously public brand asset SHA-256 mismatch');continue;}
   const buf=fs.readFileSync(path.join(tmp,f));
   if(Object.hasOwn(publicDemoHashes,f)){if(digest(buf)!==publicDemoHashes[f])throw Error('Synthetic public demo asset SHA-256 mismatch');if(f.endsWith('.png'))continue; /* Exact pixels and PNG metadata reviewed; JSON still text-scanned. */}
   if(buf.includes(0))throw Error('Unbekannte Binärdatei außerhalb verifizierter Vendor-Dateien (Pfad-ID '+privacyId(f)+')');
   for(const reason of privateContent(f,buf.toString('utf8')))privacyIssues.push({id:privacyId(f),reason});
 }
 if(privacyIssues.length)throw Error('Datenschutzprüfung fehlgeschlagen: '+privacyIssues.length+' mögliche Fundstellen (nur Kategorien/Pfad-IDs): '+JSON.stringify(privacyIssues));
 console.log('Datenschutzprüfung: '+files.length+' getrackte Dateien geprüft, keine erkannten privaten Daten.');
 const before=Object.fromEntries(generated.map(f=>[f,normalize(fs.readFileSync(path.join(tmp,f),'utf8'))]));
 console.log('Prüfe exakten Commit '+sha+' (isolierter temporärer Code-Checkout).');
 let js=0,servers=0,browserFiles=0,py=0;
 if(!pyOnly&&!securityOnly){
   run(process.execPath,['build.mjs'],tmp,{},'setup','build');
   for(const f of generated){const after=normalize(fs.readFileSync(path.join(tmp,f),'utf8'));if(before[f]!==after)throw Error('Generiertes Artefakt ist nicht aktuell/reproduzierbar: '+f);}
   const version=JSON.parse(fs.readFileSync(path.join(tmp,'custom_components/thermobuilder/manifest.json'),'utf8')).version;
   if(before['index.html'].replaceAll('studio/index.html#ha','studio/index.html?v='+version+'#ha')!==before['custom_components/thermobuilder/www/index.html'])throw Error('Lokale und HA-Oberflaeche unterscheiden sich ausserhalb der erlaubten HA-Navigation.');
   if(!before['index.html'].includes('Version '+version))throw Error('Programm- und HA-Version stimmen nicht überein.');
   const tests=files.filter(f=>/^(?:tests\/(?:javascript|integration)\/)?test-.*(?:\.cjs|-bridge\.mjs)$/.test(f)).sort().concat('tools/test-repo-analytics.mjs');
   if(tests.length<20)throw Error('Erwartete JS-Regressionen fehlen.');
   const studioUnits=files.filter(f=>/^tests\/studio-.*\.test\.mjs$/.test(f)).sort();const jsTests=[...tests,...studioUnits];await isolatedTests(jsTests,process.execPath,[],tmp,'JS');js=jsTests.length;
   const browserTests=[...files.filter(f=>/^(?:tests\/browser\/)?test-.*-browser\.mjs$/.test(f)).sort(),...files.filter(f=>/^tests\/studio-.*\.mjs$/.test(f)&&!f.endsWith('.test.mjs')).sort()];
   // Only audited independent browser fixtures with a fresh process/profile, ephemeral server
   // and explicit disabled WebGL run together. All other tests, especially performance, are exclusive.
   const domOnly=['tests/studio-view-persistence.browser.mjs','tests/studio-measurement-source.browser.mjs','tests/studio-load-order.browser.mjs','tests/studio-timeline.browser.mjs'];
   const parallel=domOnly.filter(f=>browserTests.includes(f)&&(()=>{const text=fs.readFileSync(path.join(tmp,f),'utf8');return text.includes('--disable-webgl')&&text.includes('fs.mkdtemp(')&&text.includes('listen(0,')&&text.includes('--remote-debugging-port=0');})());
   const browserEnv=process.env.CHROME_BIN?{}:process.platform==='win32'?{}:{CHROME_BIN:'google-chrome'},browserStarted=performance.now();
   for(const f of browserTests.filter(f=>!parallel.includes(f))){console.log('\n[BROWSER] '+f);run(process.execPath,[f],tmp,browserEnv,'BROWSER',f);browserFiles++;}
   if(parallel.length){console.log('\n[BROWSER] Isolierte Browser ohne WebGL: '+parallel.length+' Tests, realer 10-Sekunden-Timer unverändert.');await isolatedTests(parallel,process.execPath,[],tmp,'BROWSER',{workers:Math.min(2,workerCount),extra:browserEnv});browserFiles+=parallel.length;}
   wallTimes.BROWSER=Math.round(performance.now()-browserStarted);if(browserFiles!==browserTests.length)throw Error('Browser-Testplanung unvollständig');
   for(const name of ['test-startup-update.mjs','test-server-update.mjs','test-server-restart.mjs','test-server-channels.mjs']){const candidates=files.filter(f=>f===name||f==='tests/update/'+name);if(candidates.length!==1)throw Error('Update-Test fehlt oder doppelt: '+name);const f=candidates[0];console.log('\n[UPDATE] '+f);run(process.execPath,[f],tmp,{},'UPDATE',f);servers++;}
 }
 if(!jsOnly&&!securityOnly){
   const tests=files.filter(f=>/^(?:tests\/python\/)?test-.*\.py$/.test(f)).sort();
   if(tests.length<6)throw Error('Erwartete Python-Modelltests fehlen.');
   run(python.exe,[...python.prefix,'-c','import ast,pathlib; [ast.parse(p.read_text(encoding="utf-8"), filename=str(p)) for p in pathlib.Path("custom_components").rglob("*.py")]'],tmp);
   await isolatedTests(tests,python.exe,python.prefix,tmp,'PY');py=tests.length;
 }
 gateStatus='PASS';console.log(JSON.stringify({commit:sha,testSource:testSource||sha,full:!jsOnly&&!pyOnly&&!securityOnly,securityOnly,jsFiles:js,serverFiles:servers,browserFiles,pythonFiles:py,python:python?.version??null,artifactSHA256:digest(before['index.html']),status:'PASS'}));
 if(jsOnly||pyOnly||securityOnly)console.log('TEILPRÜFUNG – kein alleiniger Nachweis für eine Beta-/Stable-Freigabe.');
 else console.log('VOLLPRÜFUNG BESTANDEN – HA-Praxistest weiterhin separat erforderlich.');
}catch(error){console.error('RELEASE-GATE FEHLGESCHLAGEN: '+error.message);process.exitCode=1;}
finally{timingSummary(gateStatus);if(tmp){const intended=path.resolve(os.tmpdir()),resolved=path.resolve(tmp);if(path.dirname(resolved)===intended&&path.basename(resolved).startsWith('thermobuilder-release-'))fs.rmSync(resolved,{recursive:true,force:true});}}
