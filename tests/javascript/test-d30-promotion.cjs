const fs=require('fs'),path=require('path'),os=require('os'),assert=require('node:assert/strict'),{execFileSync,spawnSync}=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'thermobuilder-promotion-test-')),root=process.cwd();
const git=(...args)=>execFileSync('git',args,{cwd:tmp,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const put=(f,s)=>{const a=path.join(tmp,f);fs.mkdirSync(path.dirname(a),{recursive:true});fs.writeFileSync(a,s,'utf8')};
const copy=f=>put(f,fs.readFileSync(path.join(root,f),'utf8'));
const commit=msg=>{git('add','.');git('commit','-m',msg);return git('rev-parse','HEAD');};
const version=v=>{put('custom_components/thermobuilder/manifest.json',JSON.stringify({name:'ThermoBuilder',version:v}));put('index-template.html','<span>Version '+v+'</span>');put('custom_components/thermobuilder/__init__.py','module_url="/thermobuilder-assets/panel.js?v='+v+'"');put('CHANGELOG.md','## '+v+' Test');put('README.md','Version '+v);const channel=v.split('.')[2]!=='0'?'Developer':v.split('.')[1]!=='0'?'Beta':'Stable',studio='<p>Digitales Zuhause · '+channel+' '+v+'</p>';put('studio/index.html',studio);put('custom_components/thermobuilder/www/studio/index.html',studio+'<script src="./main.mjs?v='+v+'"></script>');};
const architecture=(target,candidate,preceding,folder)=>{const r=spawnSync(process.execPath,[path.join(tmp,'tools/architektur-graph.mjs'),target,candidate,preceding,folder],{cwd:tmp,encoding:'utf8',windowsHide:true});assert.equal(r.status,0,r.stdout+r.stderr);};
const check=(target,src,candidate,ok,folder=path.join(tmp,'tools','missing-architecture'),options=[])=>{const r=spawnSync(process.execPath,[path.join(tmp,'tools/check-promotion.mjs'),target,src,candidate,'--architecture-dir',folder,...options],{cwd:tmp,encoding:'utf8',windowsHide:true});assert.equal(r.status,ok?0:1,r.stdout+r.stderr);};
try{
 git('init','--initial-branch=main');git('config','user.name','Test');git('config','user.email','neutral@example.invalid');
 put('.gitignore','tools/\n');copy('tools/check-promotion.mjs');copy('tools/release-profile.mjs');copy('tools/architektur-graph.mjs');version('1.0.0');put('core.js','base');const main=commit('main');git('update-ref','refs/remotes/origin/main',main);
 git('switch','-c','beta');version('1.1.0');const oldBeta=commit('old beta');git('update-ref','refs/remotes/origin/beta',oldBeta);
 git('switch','-c','developer');version('1.1.4');put('core.js','frozen code');put('test-fixture.cjs','// developer only');put('docs/lizenz-entwurf.md','Internal draft; not an effective license');const frozen=commit('frozen dev');put('core.js','new dev only');const newest=commit('future dev');git('update-ref','refs/remotes/origin/developer',newest);
 git('switch','beta');git('read-tree','--reset','-u',frozen);version('1.2.0');const rejected=commit('beta wrongly retaining tests');check('beta',frozen,rejected,false);git('rm','test-fixture.cjs');const retainedDraft=commit('beta incorrectly retaining license draft');check('beta',frozen,retainedDraft,false);git('rm','docs/lizenz-entwurf.md');const beta=commit('beta snapshot'),betaArch=path.join(tmp,'tools','beta-arch');check('beta',frozen,beta,false);architecture('beta',beta,oldBeta,betaArch);check('beta',frozen,beta,true,betaArch);check('beta',newest,beta,false,betaArch);const receipt=path.join(betaArch,'architektur-pruefsummen.json'),original=fs.readFileSync(receipt);fs.writeFileSync(receipt,'{}');check('beta',frozen,beta,false,betaArch);fs.writeFileSync(receipt,original);check('beta',frozen,beta,true,betaArch);
 put('core.js','unauthorized change');const bad=commit('bad');check('beta',frozen,bad,false);
 // First beta must use previous stable baseline, and must never override an existing beta ref.
 const initialBetaArch=path.join(tmp,'tools','initial-beta-arch');architecture('beta',beta,main,initialBetaArch);
 check('beta',frozen,beta,false,initialBetaArch,['--initial-beta']);git('update-ref','-d','refs/remotes/origin/beta');
 check('beta',frozen,beta,true,initialBetaArch,['--initial-beta']);check('beta',frozen,beta,false,initialBetaArch);
 git('update-ref','refs/remotes/origin/beta',beta);
 git('switch','main');git('read-tree','--reset','-u',beta);version('2.0.0');const stable=commit('stable snapshot'),stableArch=path.join(tmp,'tools','stable-arch');architecture('stable',stable,main,stableArch);check('stable',beta,stable,true,stableArch);check('stable',beta,stable,false,betaArch);check('stable',newest,stable,false,stableArch);
 git('switch','-c','unapproved',frozen);version('1.3.0');const wrong=commit('not based on beta');check('beta',frozen,wrong,false);
 console.log('PASS D30: frozen dev→beta and beta→stable, future dev excluded, modified code/incorrect ancestry rejected.');
}finally{const dest=path.resolve(tmp);if(path.dirname(dest)===path.resolve(os.tmpdir())&&path.basename(dest).startsWith('thermobuilder-promotion-test-'))fs.rmSync(dest,{recursive:true,force:true});}
