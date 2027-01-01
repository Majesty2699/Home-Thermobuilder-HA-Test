const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'thermobuilder-gate-fixture-')),root=process.cwd();
const git=(...a)=>execFileSync('git',a,{cwd:tmp,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const put=(f,s)=>{const a=path.join(tmp,f);fs.mkdirSync(path.dirname(a),{recursive:true});fs.writeFileSync(a,s,'utf8')};
const commit=msg=>{git('add','.');git('commit','-m',msg);};
const gate=(ok,fragment)=>{const r=spawnSync(process.execPath,[path.join(tmp,'tools/verify-release.mjs'),'--js-only'],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:60000});assert.equal(r.status,ok?0:1,r.stdout+r.stderr);assert.ok((r.stdout+r.stderr).includes(fragment),r.stdout+r.stderr);};
try{
 git('init','--initial-branch=main');git('config','user.name','Test');git('config','user.email','neutral@example.invalid');put('tools/verify-release.mjs',fs.readFileSync(path.join(root,'tools/verify-release.mjs'),'utf8'));put('tools/release-profile.mjs',fs.readFileSync(path.join(root,'tools/release-profile.mjs'),'utf8'));
 // The production gate requires the exact pinned astronomy vendor, even in this
 // otherwise synthetic fixture. Copy only its four known public source/license files.
 git('config','core.autocrlf','false');
 const suncalcFiles=['studio/vendor/suncalc-2.1.4/index.mjs','studio/vendor/suncalc-2.1.4/LICENSE','custom_components/thermobuilder/www/studio/vendor/suncalc-2.1.4/index.mjs','custom_components/thermobuilder/www/studio/vendor/suncalc-2.1.4/LICENSE'];
 for(const f of suncalcFiles){const dest=path.join(tmp,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,f),dest);}
 const licenseFiles=['LICENSE','custom_components/thermobuilder/LICENSE'];for(const f of licenseFiles){const dest=path.join(tmp,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,f),dest);}
 const fontSource='custom_components/thermobuilder/third_party_sources/liberation-fonts-1.07.4.orig.tar.gz',fontDest=path.join(tmp,fontSource);fs.mkdirSync(path.dirname(fontDest),{recursive:true});fs.copyFileSync(path.join(root,fontSource),fontDest);
 const demoScreenshot='docs/beispielhaus/studio-tageslauf-himmel.png';fs.mkdirSync(path.dirname(path.join(tmp,demoScreenshot)),{recursive:true});fs.copyFileSync(path.join(root,demoScreenshot),path.join(tmp,demoScreenshot));
 put('core.js','// neutral');const html='Version 1.0.0';const assets=['index.html','custom_components/thermobuilder/www/index.html','custom_components/thermobuilder/www/live-data.module.js','custom_components/thermobuilder/www/native-card.js','custom_components/thermobuilder/www/hersteller-quellen.mjs'];
 for(const f of assets)put(f,html);put('custom_components/thermobuilder/manifest.json','{"version":"1.0.0"}');
 const katalog='custom_components/thermobuilder/heizkoerper-katalog.json',katalogInhalt='{"platten":{},"bad":{}}\n';put(katalog,katalogInhalt);
 put('build.mjs','import fs from "node:fs"; for(const f of '+JSON.stringify(assets)+')fs.writeFileSync(f,"Version 1.0.0");fs.writeFileSync('+JSON.stringify(katalog)+','+JSON.stringify(katalogInhalt)+');');
 for(let i=0;i<20;i++)put('test-fake-'+i+'.cjs','// stub only for testing gate orchestration');
 put('tools/test-repo-analytics.mjs','// stub');
 for(const f of ['test-startup-update.mjs','test-server-update.mjs','test-server-restart.mjs','test-server-channels.mjs'])put(f,'// stub');
 put('.gitignore','data/\n');commit('neutral fixture');gate(true,'TEILPRÜFUNG');
 // A generated catalogue must exist and agree byte-for-byte with the build.
 git('rm',katalog);commit('missing generated radiator catalogue');gate(false,'heizkoerper-katalog.json');put(katalog,katalogInhalt);commit('restore generated radiator catalogue');
 put(katalog,'{"platten":{"neutral":{}},"bad":{}}\n');commit('stale generated radiator catalogue');gate(false,'nicht aktuell/reproduzierbar');put(katalog,katalogInhalt);commit('restore reproducible radiator catalogue');
 // Pin enforcement must reject tamper in both vendor and public image before tests.
 fs.appendFileSync(path.join(tmp,suncalcFiles[0]),'\n// tamper');commit('modified astronomy vendor');gate(false,'SunCalc vendor SHA-256 mismatch');fs.copyFileSync(path.join(root,suncalcFiles[0]),path.join(tmp,suncalcFiles[0]));commit('restore exact astronomy vendor');
 fs.appendFileSync(fontDest,Buffer.from([1]));commit('modified font source');gate(false,'Corresponding third-party source archive missing or SHA-256 mismatch');fs.copyFileSync(path.join(root,fontSource),fontDest);commit('restore exact font source');
 git('rm',fontSource);commit('missing font source');gate(false,'Corresponding third-party source archive missing or SHA-256 mismatch');fs.mkdirSync(path.dirname(fontDest),{recursive:true});fs.copyFileSync(path.join(root,fontSource),fontDest);commit('restore required font source');
 fs.appendFileSync(path.join(tmp,licenseFiles[1]),'\nnot official');commit('modified license fixture');gate(false,'Required verbatim GPLv3 license file missing or SHA-256 mismatch');fs.copyFileSync(path.join(root,licenseFiles[1]),path.join(tmp,licenseFiles[1]));commit('restore official GPL license');
 fs.appendFileSync(path.join(tmp,demoScreenshot),'neutral');commit('modified demo image');gate(false,'Synthetic public demo asset SHA-256 mismatch');fs.copyFileSync(path.join(root,demoScreenshot),path.join(tmp,demoScreenshot));commit('restore exact demo image');
 const source=git('rev-parse','HEAD');git('update-ref','refs/remotes/origin/developer',source);
 git('switch','-c','candidate');for(const f of git('ls-files').split(/\r?\n/).filter(f=>/^(tools\/)?test-/.test(f)||f==='tools/verify-release.mjs'||f==='tools/release-profile.mjs'))git('rm',f);
 commit('clean candidate');const candidate=git('rev-parse','HEAD');
 put('core.js','// modified outside frozen source');commit('changed runtime');const modified=git('rev-parse','HEAD');
 git('switch','main');
 const summary=path.join(os.tmpdir(),path.basename(tmp)+'-summary.md');
 const frozenGate=(rev)=>spawnSync(process.execPath,[path.join(tmp,'tools/verify-release.mjs'),'--js-only','--candidate',rev,'--test-source',source],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:60000,env:{...process.env,GITHUB_STEP_SUMMARY:summary}});
 try{
  const verified=frozenGate(candidate);assert.equal(verified.status,0,verified.stdout+verified.stderr);const lines=verified.stdout.split(/\r?\n/).filter(f=>f.startsWith('{')).map(JSON.parse);assert.equal(lines[0].commit,candidate);assert.equal(lines[0].testSource,source);assert.equal(lines[0].full,false);assert.equal(lines[1].timing.tests.length,25);assert.ok(lines[1].timing.tests.every(t=>t.durationMs>=0));assert.equal(lines[1].timing.slowest.length,5);assert.ok(fs.readFileSync(summary,'utf8').includes('Langsamste'));
  const retained=frozenGate(source);assert.equal(retained.status,1,retained.stdout+retained.stderr);assert.ok(retained.stderr.includes('Developer-Dateien'));
  const changed=frozenGate(modified);assert.equal(changed.status,1,changed.stdout+changed.stderr);assert.ok(changed.stderr.includes('core.js'));
 }finally{if(fs.existsSync(summary))fs.unlinkSync(summary);}
 const secret=['ghp','_','X'.repeat(36)].join('');put('core.js','// '+secret);commit('synthetic token');const privacy=spawnSync(process.execPath,[path.join(tmp,'tools/verify-release.mjs'),'--js-only'],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:60000,env:{...process.env,GITHUB_STEP_SUMMARY:''}});assert.equal(privacy.status,1,privacy.stdout+privacy.stderr);assert.ok(privacy.stderr.includes('"reason":"token"'));assert.ok(!(privacy.stdout+privacy.stderr).includes(secret));put('core.js','// neutral');commit('remove synthetic token');

 // The parallel scheduler must report all jobs and fail closed on any bad worker.
 put('test-fake-7.cjs','process.exitCode=9;');commit('worker failure fixture');const parallelFailure=spawnSync(process.execPath,[path.join(tmp,'tools/verify-release.mjs'),'--js-only'],{cwd:tmp,encoding:'utf8',windowsHide:true,timeout:60000,env:{...process.env,THERMOBUILDER_GATE_WORKERS:'3'}});assert.equal(parallelFailure.status,1,parallelFailure.stdout+parallelFailure.stderr);const workerTiming=parallelFailure.stdout.split(/\r?\n/).filter(f=>f.startsWith('{')).map(JSON.parse).find(x=>x.timing).timing;assert.equal(workerTiming.workers,3);assert.equal(workerTiming.tests.length,21);assert.equal(workerTiming.tests.filter(x=>x.status==='FAIL').length,1);assert.equal(workerTiming.tests.find(x=>x.status==='FAIL').name,'test-fake-7.cjs');assert.equal(new Set(workerTiming.tests.map(x=>x.name)).size,21);put('test-fake-7.cjs','// stub only for testing gate orchestration');commit('restore worker');
 put('core.js','// dirty');gate(false,'sauberen');git('restore','core.js');
 put('index.html','Version 0.9.9');commit('stale');gate(false,'nicht aktuell/reproduzierbar');
 put('index.html',html);const vendor='custom_components/thermobuilder/www/pdfjs/neutral.txt';put(vendor,'official-fixture');put('docs/pdfjs-vendor-sha256.txt','0'.repeat(64)+'  '+vendor+'\n');commit('invalid vendor digest fixture');gate(false,'SHA256-Abweichung');put('docs/pdfjs-vendor-sha256.txt',require('node:crypto').createHash('sha256').update('official-fixture').digest('hex')+'  '+vendor+'\n');commit('valid vendor digest fixture');gate(true,'getrackte Vendor-Dateien bytegenau verifiziert');put('custom_components/thermobuilder/www/three/unknown.js','// unknown vendor');commit('unknown vendor path fixture');gate(false,'private Datei');git('rm','custom_components/thermobuilder/www/three/unknown.js');commit('remove unknown vendor fixture');put('data/private.json','NEUTRAL NOT A REAL PROJECT');git('add','-f','data/private.json');commit('tracked private directory fixture');gate(false,'private Datei');
 console.log('PASS D30: isolated gate succeeds on synthetic fixture, dirty/stale/private-tracked data rejected; partial run explicitly incomplete.');
}finally{const dest=path.resolve(tmp);if(path.dirname(dest)===path.resolve(os.tmpdir())&&path.basename(dest).startsWith('thermobuilder-gate-fixture-'))fs.rmSync(dest,{recursive:true,force:true});}
