/* Developer-only release profile; release candidates never contain test harness code. */
import {createHash} from 'node:crypto';
import path from 'node:path';
export const SHA=/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/;
export const vendorPrefix='custom_components/thermobuilder/www/pdfjs/';
export const threePrefix='custom_components/thermobuilder/www/three/';
export const threeVendor=Object.freeze({[threePrefix+'LICENSE']:'bfe119ea4fd413f5f7ca3fcd63adb0c4a073ed39daa2fe7d3e6b769e21272601',[threePrefix+'three.core.min.js']:'61ba0df005b05991361d040d8ff670e1aadfd0ce7aeebd1fdb0725957a8957de',[threePrefix+'three.module.min.js']:'e2b5ee6bccd38fd6d8a2428546b83c5f2426d84b152ef82be8055556e3b40eb6'});
export const coreLicenseHashes=Object.freeze({'LICENSE':'3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986','custom_components/thermobuilder/LICENSE':'3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986'});
export const thirdPartySourceHashes=Object.freeze({'custom_components/thermobuilder/third_party_sources/liberation-fonts-1.07.4.orig.tar.gz':'ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406'});
export const isVendor=f=>f.startsWith(vendorPrefix)||Object.hasOwn(threeVendor,f)||Object.hasOwn(thirdPartySourceHashes,f);
export const publicBrandHashes=Object.freeze({"custom_components/thermobuilder/brand/icon.png": "d81c620ad96d2ecbfaaf5672846e181643a6498a2c3d125dd42858e0b09ed96c", "custom_components/thermobuilder/brand/icon@2x.png": "601ce226ae585b63dfb8e4634647f5c07a6ed3989a82fd1bfabfc879417919fd"});
// Exakt geprüftes, rein synthetisches README-Beispiel. Keine Freigabe beliebiger JSON-/Bilddateien.
export const publicDemoHashes=Object.freeze({'docs/beispielhaus/Beispielhaus-Sonnenblick-Uebung.json':'a324bd1253821a8c2c0916127e91c0f07bdbe344645a8b2cf695fbb06551a3bb','docs/beispielhaus/Beispielhaus-Sonnenblick.json':'92269a8a4f06da0d6c002c838e9f10010b76f460398903fc9b16a2018b8e6751','docs/beispielhaus/studio-neon.png':'b9756be81531b4a1f3d3e8e6a4141764c51078f9f2c4ea1bc5a10716c2d4db6e','docs/beispielhaus/studio-tageslicht.png':'45a4ed4c30801bba7c13231fb61eb929f51a13c04a79455b4530f074b0f096a9','docs/beispielhaus/studio-feuchte.png':'3e6de2ef30dc53cadeb6241737cecd8b0fbdca3310a980df9a2a14ec49d98777','docs/beispielhaus/studio-waermestroeme.png':'6145079bb91da6fe72d600516929449b2fe8b9f59dad362796acb4d164441fbc','docs/beispielhaus/studio-tageslauf-himmel.png':'e951e3b46ee4bb0beebcff0a39395fdcc93cd8dfd8ba557fbcf7177c45351348'});
export const suncalcHashes=Object.freeze(Object.fromEntries(['studio/vendor/suncalc-2.1.4/','custom_components/thermobuilder/www/studio/vendor/suncalc-2.1.4/'].flatMap(p=>[[p+'index.mjs','c6d9b43a0ff321751f5c8bb8149328036b3114ab538682ca9e94d72c1a30dd7c'],[p+'LICENSE','e8881f5d09f1f3c5e0e6ad4c2120521bad1079246a2af84d756af8ab1a53da3c']])));
export const generated=new Set(['index.html','custom_components/thermobuilder/www/index.html','custom_components/thermobuilder/www/live-data.module.js','custom_components/thermobuilder/www/native-card.js','custom_components/thermobuilder/heizkoerper-katalog.json']);
export function developerOnly(f){
 return f.startsWith('tests/') || /^(?:(?:tools|tests\/(?:javascript|python|browser|integration|update))\/)?test[-_][^/]+\.(?:cjs|mjs|py)$/.test(f) ||
   /^tests\/studio-.*\.mjs$/.test(f) ||
   ['tools/verify-release.mjs','tools/architektur-graph.mjs','tools/check-promotion.mjs','tools/release-profile.mjs','tests/referenzfaelle/aussentemperatur-quelle.fixture','tests/referenzfaelle/raum-messquelle.fixture','.github/workflows/quality.yml','.github/workflows/security-codeql.yml','.github/workflows/security-dependencies.yml','.github/workflows/security-integrity.yml','.github/codeql/security-config.yml','tools/security-dependencies.mjs','docs/lizenz-entwurf.md'].includes(f);
}
export function regularPath(f){
 return typeof f==='string' && f.length>0 && !path.isAbsolute(f) && !f.includes('\\') && !f.includes(':') && !f.split('/').some(s=>!s||s==='.'||s==='..');
}
export function privatePath(f){
 if(!regularPath(f))return true;
 if(/(?:^|\/)(?:data|projects?|backup|backups|node_modules|\.storage|__pycache__)(?:\/|$)/i.test(f))return true;
 if(/(?:^|\/)(?:\.env(?:\.|$)|secrets\.ya?ml$|thermoplan-card\.js$|ThermoPlan_Projekt[^/]*$)/i.test(f))return true;
 if(Object.hasOwn(publicDemoHashes,f))return false; // exact pinned synthetic example, full content scan remains active
 if(Object.hasOwn(publicBrandHashes,f))return false; // exact previously public branding; gate verifies SHA-256
 if(f.startsWith(threePrefix))return !Object.hasOwn(threeVendor,f);
 if(f.startsWith(vendorPrefix)||Object.hasOwn(thirdPartySourceHashes,f))return false;
 if(f.startsWith('custom_components/thermobuilder/third_party_sources/'))return true;
 if(/\.(?:pem|pfx|key|kdbx|xlsx|csv|zip|pdf|png|jpe?g|webp|log|bundle)$/i.test(f))return true;
 return /\.json$/i.test(f)&&!['package.json','package-lock.json','hacs.json','custom_components/thermobuilder/manifest.json','custom_components/thermobuilder/heizkoerper-katalog.json','custom_components/thermobuilder/translations/de.json','custom_components/thermobuilder/translations/en.json'].includes(f);
}
export function privateContent(f,text){
 if(isVendor(f))return [];
 const reasons=[];
 if(/-----BEGIN (?:OPENSSH |RSA |EC |DSA |ENCRYPTED )?PRIVATE KEY-----/.test(text))reasons.push('private-key');
 if(/\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}|AKIA[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{16,})\b/.test(text))reasons.push('token');
 if(/https?:\/\/[A-Za-z0-9-]+\.ui\.nabu\.casa\b/i.test(text))reasons.push('remote-ha-url');
 const ips=Array.from(text.matchAll(/(?<![\d.])(?:10|192|172|169)\.\d{1,3}\.\d{1,3}\.\d{1,3}(?![\d.])/g),m=>m[0].split('.').map(Number));
 if(ips.some(([a,b,c,d])=>[a,b,c,d].every(n=>n<256)&&(a===10||a===192&&b===168||a===172&&b>=16&&b<=31||a===169&&b===254)))reasons.push('private-ipv4');
 const paths=Array.from(text.matchAll(/(?:[A-Z]:[\\/]{1,2}Users[\\/]{1,2}|\/(?:home|Users)\/)([A-Za-z0-9._-]+)/gi),m=>m[1].toLowerCase());
 if(paths.some(n=>!['example','username','user','runner','runneradmin','public','default'].includes(n)))reasons.push('personal-home-path');
 // The exact pre-existing public branding path is a filename, not an email address.
 const emailText=f==='tools/release-profile.mjs'?text.replaceAll('custom_components/thermobuilder/brand/icon@2x.png','<public-brand-file>'):text;
 const emails=Array.from(emailText.matchAll(/\b[A-Za-z0-9._%+-]+@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g),m=>m[1].toLowerCase());
 if(emails.some(d=>!/(?:^|\.)(?:example\.(?:invalid|com|net|org)|github\.com|users\.noreply\.github\.com)$/.test(d)))reasons.push('email');
 // Explicitly neutral UI examples, not real entity mappings. New literals require review.
 const studioFixtureIds=new Set(["sensor.a","sensor.outside","sensor.temp","climate.test","sensor.humidity","sensor.absent","binary_sensor.window","binary_sensor.battery","binary_sensor.used","binary_sensor.device_batteriestand","binary_sensor.network","binary_sensor.unknown","fan.test","sensor.vent","sensor.co2","sensor.solar","sensor.grid","sensor.house","sensor.price","light.light","sensor.secret","sensor.demo_temperature","cover.test","sensor.newtemp","sensor.labeltemp","sensor.assigned","sensor.hidden","sensor.other","sensor.valve","switch.invalid"]);
 const neutral=new Set(['sensor.thermobuilder_','sensor.aussentemperatur','sensor.dachboden','binary_sensor.fenster','fan.lueftung','sensor.lueftungsrichtung','sensor.lufttemperatur','sensor.zimmer_temperatur','sensor.solltemperatur','sensor.luftfeuchte']);
 if(developerOnly(f))for(const id of ['cover.test','sensor.private_fixture','sensor.attic','binary_sensor.demo_contact','fan.demo_vent','sensor.demo_direction','sensor.demo_air','sensor.invalid','sensor.thermobuilder_feedback','binary_sensor.demo_window','sensor.demo_dir','sensor.demo_t','sensor.wrong','fan.demo','sensor.room','climate.rad','sensor.hum','sensor.out','sensor.humidity','sensor.bad','sensor.empty','sensor.unknown','binary_sensor.win','fan.device','sensor.direction','sensor.air','sensor.missing','switch.foo','sensor.thermobuilder_loop','sensor.h','sensor.no','sensor.w','switch.x','climate.private_fixture','binary_sensor.demo','sensor.shaft','binary_sensor.private_fixture','sensor.neutral_temperature'])neutral.add(id);
 // Reviewed neutral 1.1.58 fixtures, restricted to their exact test files.
 const neuePruefentitaeten={
   'tests/studio-ha-source.test.mjs':['automation.fixture','automation.unassigned','schedule.fixture','switch.fixture','sensor.neutral_direction'],
   'tests/studio-dashboards.mjs':['automation.fixture','schedule.fixture'],
   'tests/studio-measurement-source.browser.mjs':['automation.fixture','schedule.fixture','sensor.pressure'],
   'tests/studio-app.browser.mjs':['light.fixture'],
   'tests/studio-room-bindings.test.mjs':['sensor.pressure','sensor.count','sensor.text','binary_sensor.leak'],
   'tests/studio-messwerte.test.mjs':['sensor.fixture'],
   'tests/python/test-studio-bindings.py':['automation.fixture','schedule.fixture','switch.fixture','sensor.co2_a','sensor.co2_b','binary_sensor.a','binary_sensor.b','sensor.load_b','sensor.rad_b'],
   'tests/python/test-ha-frontend-registration.py':['sensor.co2_b'],
   'tests/browser/test-ha-projektidentitaet-browser.mjs':['sensor.neutral_a'],
   // 1.2.3: explicitly reviewed synthetic sensor fixtures, exact files only.
   'tests/javascript/test-aussentemperatur-quelle.cjs':['binary_sensor.neutral','climate.neutral','sensor.neutral_humidity','sensor.neutral_temp'],
   // Shared role-domain test fixture: exclusively synthetic entity IDs.
   'tests/referenzfaelle/profil-domaenen.fixture':['sensor.temp','sensor.house','sensor.solar','sensor.co2','light.light','sensor.grid','sensor.outside','switch.invalid'],
   'tests/python/test-berechnungskontext.py':['sensor.neutral'],
   'tests/python/test-c20-live.py':['climate.neutral','sensor.neutral_humidity','sensor.neutral_temp'],
   'tests/python/test-ha-model.py':['climate.neutral','sensor.neutral','sensor.thermobuilder_neutral','switch.neutral'],
   'tests/studio-sonderzonenformate.test.mjs':['climate.neutral','sensor.neutral','sensor.thermobuilder_neutral','switch.neutral']
 };
 if(developerOnly(f)&&Object.hasOwn(neuePruefentitaeten,f))for(const id of neuePruefentitaeten[f])neutral.add(id);
 if(f!=='tools/release-profile.mjs'){
   const ids=Array.from(text.matchAll(/(["'])(?:sensor|binary_sensor|switch|fan|light|cover|climate|number|input_number|input_boolean|schedule|automation)\.[a-z0-9_]+\1/g),m=>m[0].slice(1,-1));
   if(ids.some(id=>!neutral.has(id)&&!((f.startsWith('studio/')||f.startsWith('custom_components/thermobuilder/www/studio/'))&&/^(?:sensor|fan)\.demo_[a-z0-9_]+$/.test(id))&&!(developerOnly(f)&&f.startsWith('tests/studio-')&&/^(?:sensor|binary_sensor|switch|fan|light|climate)\.(?:demo_[a-z0-9_]+|[a-z][a-z0-9_]{0,20})$/.test(id)&&studioFixtureIds.has(id))))reasons.push('unreviewed-ha-entity-literal');
 }
 return reasons;
}
export function privacyId(f){return createHash('sha256').update(f).digest('hex').slice(0,12);}
export function readTreeEntries(git,rev){
 const result=git('ls-tree','-r','-z',rev).split('\0').filter(Boolean).map(line=>{
   const m=/^([0-9]+) (\w+) ([a-f0-9]+)\t([\s\S]+)$/.exec(line);
   if(!m||m[2]!=='blob'||!['100644','100755'].includes(m[1])||!regularPath(m[4]))throw Error('Ungültiger oder nicht regulärer Eintrag im Git-Tree');
   return [m[4],m[3]];
 });
 if(new Set(result.map(([file])=>file)).size!==result.length)throw Error('Doppelte Git-Pfade');
 return new Map(result);
}
export function readTree(git,rev){return [...readTreeEntries(git,rev).keys()];}
export function validateReleaseTree(files){const entries=files.filter(developerOnly);if(entries.length)throw Error('Release-Kandidat enthält '+entries.length+' Developer-Dateien; diese bleiben ausschließlich auf developer.');}
export function allowedRuntimeChange(f,source,candidate,get){
 if(['README.md','CHANGELOG.md','ROADMAP.md','PROJECT_FORMAT.md'].includes(f)||f.startsWith('docs/')||generated.has(f))return true;
 if(f==='index-template.html'){const norm=s=>s.replace(/(\bVersion\s+)\d+\.\d+\.\d+(?:-[\w.]+)?/,'$1VERSION');try{return norm(get(source,f))===norm(get(candidate,f));}catch{return false;}}
 if(f==='studio/index.html'||f==='custom_components/thermobuilder/www/studio/index.html'){const norm=s=>s.replace(/(<p>Digitales Zuhause · )(?:Developer|Beta|Stable) \d+\.\d+\.\d+(?=<\/p>)/,'$1CHANNEL VERSION').replace(/((?:src|href)=["']\.\/[^"'?#\s]+\.(?:js|mjs|css)\?v=)\d+\.\d+\.\d+(?=["'])/g,'$1VERSION');try{return norm(get(source,f))===norm(get(candidate,f));}catch{return false;}}
 const studioRuntimePrefix='custom_components/thermobuilder/www/studio/';
 if(f.startsWith(studioRuntimePrefix)&&f.endsWith('.mjs')&&!f.includes('/vendor/')){
  const original='studio/'+f.slice(studioRuntimePrefix.length),unversion=s=>s.replace(/(['"])(\.\.?\/[^'"?#\s]+\.(?:mjs|js|css))\?v=\d+\.\d+\.\d+\1/g,'$1$2$1').replace(/\.\.\/index\.html\?v=\d+\.\d+\.\d+#ha/g,'../index.html#ha');
  try{return get(source,original)===get(candidate,original)&&unversion(get(source,f))===get(source,original)&&unversion(get(candidate,f))===get(candidate,original);}catch{return false;}
 }
 if(f==='custom_components/thermobuilder/manifest.json'){const norm=r=>{const o=JSON.parse(get(r,f));delete o.version;return JSON.stringify(o);};try{return norm(source)===norm(candidate);}catch{return false;}}
 if(f==='custom_components/thermobuilder/__init__.py'){const norm=r=>get(r,f).replace(/panel\.js\?v=\d+\.\d+\.\d+(?:-[\w.]+)?/,'panel.js?v=VERSION');try{return norm(source)===norm(candidate);}catch{return false;}}
 return false;
}
export function validateFrozenRuntime(git,source,candidate){
 const src=readTree(git,source),dest=readTree(git,candidate);
 validateReleaseTree(dest);
 for(const f of [...src,...dest])if(privatePath(f))throw Error('Unzulässige oder private Datei im Git-Stand (Pfad-ID '+privacyId(f)+')');
 const sourceSet=new Set(src),destSet=new Set(dest);
 const changed=git('diff','--name-only','-z',source,candidate).split('\0').filter(Boolean),get=(r,f)=>git('show',r+':'+f).replace(/\r\n/g,'\n');
 for(const f of changed){
   if(developerOnly(f)&&sourceSet.has(f)&&!destSet.has(f))continue;
   if(allowedRuntimeChange(f,source,candidate,get))continue;
   throw Error('Nicht freigegebene Codeänderung gegenüber dem eingefrorenen Quellstand: '+f);
 }
 return changed;
}
