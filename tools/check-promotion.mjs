/* D30: verify selected frozen branch snapshot, not an advancing branch head. */
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {SHA,validateFrozenRuntime} from './release-profile.mjs';
import {verifyArchitecture,pruefeSchichtabhaengigkeiten} from './architektur-graph.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [target,source,candidate,architectureFlag,architectureDir,...extra]=process.argv.slice(2);
const sha=SHA;
const initialBeta=extra.length===1&&extra[0]==='--initial-beta';
if(!['beta','stable'].includes(target)||!sha.test(source||'')||!sha.test(candidate||'')||architectureFlag!=='--architecture-dir'||!architectureDir||extra.length&&!initialBeta||initialBeta&&target!=='beta'){console.error('Usage: node tools/check-promotion.mjs beta|stable <frozen-full-commit> <candidate-full-commit> --architecture-dir <verified-output> [--initial-beta]');process.exit(2);}
const git=(...a)=>execFileSync('git',a,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']});
const get=(rev,f)=>git('show',rev+':'+f).replace(/\r\n/g,'\n');
const ancestor=(a,b)=>{try{git('merge-base','--is-ancestor',a,b);return true;}catch{return false;}};
const parts=s=>s.split('.').map(Number),greater=(a,b)=>{const x=parts(a),y=parts(b);for(let i=0;i<3;i++){if(x[i]!==y[i])return x[i]>y[i];}return false;};
const versions=/^\d+\.\d+\.\d+$/;
try{
 const sourceRef=target==='beta'?'refs/remotes/origin/developer':'refs/remotes/origin/beta';
 const refExists=ref=>{try{git('rev-parse','--verify',ref);return true;}catch{return false;}};
 if(initialBeta&&refExists('refs/remotes/origin/beta'))throw Error('Erst-Beta nur bei nicht vorhandenem origin/beta nach Remote-Abgleich zulässig.');
 const targetRef=target==='beta'&&!initialBeta?'refs/remotes/origin/beta':'refs/remotes/origin/main';
 if(git('rev-parse','--verify',source+'^{commit}').trim()!==source||git('rev-parse','--verify',candidate+'^{commit}').trim()!==candidate)throw Error('Gültige, vollständige Commit-IDs erforderlich.');
 if(!ancestor(source,sourceRef))throw Error('Gewählter Quellstand gehört nicht zum vorgesehenen Kanal '+sourceRef+'; zunächst origin prüfen/fetchen.');
 if(!ancestor(targetRef,candidate))throw Error('Kandidat baut nicht auf der bisherigen Zielversion auf; keine nichtlineare Freigabe.');
 const changed=validateFrozenRuntime(git,source,candidate),manifest='custom_components/thermobuilder/manifest.json';
 const v=JSON.parse(get(candidate,manifest)).version,old=JSON.parse(get(targetRef,manifest)).version;
 if(!versions.test(v)||!versions.test(old)||!greater(v,old))throw Error('Zielversion muss dem vereinbarten numerischen Schema entsprechen und gegenüber Zielkanal steigen.');
 const [major,minor,patch]=parts(v);if(patch!==0||(target==='stable'&&minor!==0)||(target==='beta'&&minor===0))throw Error('Beta benötigt x.y.0 (y>0), Stable x.0.0.');
 if(!get(candidate,'index-template.html').includes('Version '+v))throw Error('HTML-/Manifestversion unterscheiden sich.');
 if(!changed.includes('CHANGELOG.md')||!changed.includes('README.md'))throw Error('Freigabe erfordert aktualisierte Release Notes und README.');
 if(!get(candidate,'CHANGELOG.md').includes('## '+v+' '))throw Error('Release Notes für '+v+' fehlen.');
 const predecessor=git('rev-parse',targetRef).trim(),architecture=verifyArchitecture(root,candidate,predecessor,target,architectureDir);
 const fehler=pruefeSchichtabhaengigkeiten(architecture.graph);if(fehler.length)throw Error('Neue src-Schichten verletzen Architekturvertrag: '+JSON.stringify(fehler));
 console.log(JSON.stringify({target,source,candidate,version:v,status:'PASS',changed,architecture:architecture.hashes,predecessor}));
 console.log('Quellstand stimmt überein. Generierte Artefakte und alle Tests vom eingefrorenen Dev-Harness mit verify-release.mjs --candidate --test-source für exakt diesen Kandidaten prüfen. Kein automatischer Push.');
}catch(e){console.error('PROMOTION ABGELEHNT: '+e.message);process.exitCode=1;}
