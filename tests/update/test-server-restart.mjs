// Verify a running backend cannot masquerade as a newly loaded frontend; restart unmanaged safely.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import net from 'node:net';import assert from 'node:assert/strict';import {execFileSync,spawn} from 'node:child_process';
const root=fs.mkdtempSync(path.join(os.tmpdir(),'thermobuilder-repair-'));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const port=s.address().port;await new Promise(r=>s.close(r));
const origin='http://127.0.0.1:'+port,html=v=>'<span id="version">3D · Version '+v+'</span>';
git('init','--initial-branch=main');git('config','user.name','Test');git('config','user.email','test@example.invalid');
fs.writeFileSync(path.join(root,'server.mjs'),fs.readFileSync('server.mjs','utf8').replace('PORT=8766','PORT='+port).replace('channels:true,token','channels:true,testPid:process.pid,token'));
fs.copyFileSync('channel-runner.mjs',path.join(root,'channel-runner.mjs'));fs.writeFileSync(path.join(root,'index.html'),html('1.0.0'));fs.writeFileSync(path.join(root,'.gitignore'),'data/\n');git('add','.gitignore','server.mjs','channel-runner.mjs','index.html');git('commit','-m','initial');fs.mkdirSync(path.join(root,'data'));fs.writeFileSync(path.join(root,'data','example.json'),'unchanged');
const proc=spawn(process.execPath,['server.mjs'],{cwd:root,env:{...process.env,THERMOPLAN_CHANNEL:'main',THERMOPLAN_RESTART_MANAGED:'0',THERMOPLAN_NO_OPEN:'1'},windowsHide:true,stdio:'ignore'});const pids=new Set();
async function get(match=()=>true){for(let i=0;i<80;i++){try{const r=await fetch(origin+'/api/version',{signal:AbortSignal.timeout(700)});if(r.ok){const v=await r.json();if(v.testPid)pids.add(v.testPid);if(match(v))return v;}}catch{}await new Promise(r=>setTimeout(r,150));}throw Error('Restart not verified');}
async function restart(v,customOrigin=origin){const r=await fetch(origin+'/api/restart',{method:'POST',headers:{Origin:customOrigin,'Content-Type':'application/json','X-Thermoplan-Token':v.token},body:'{}'});return {status:r.status,...await r.json()};}
try{
 const before=await get();assert.equal(before.serverVersion,'1.0.0');assert.equal(before.restartRequired,false);
 fs.writeFileSync(path.join(root,'index.html'),html('1.0.1'));git('add','index.html');git('commit','-m','new code');
 const stale=await get();assert.equal(stale.serverVersion,'1.0.0');assert.equal(stale.diskVersion,'1.0.1');assert.equal(stale.restartRequired,true);assert.notEqual(stale.commit,stale.diskCommit);
 assert.equal((await restart(stale,'http://example.invalid')).status,403);
 const d=await restart(stale);assert.equal(d.ok,true,d.message);assert.equal(d.restart,true);
 const repaired=await get(v=>v.serverVersion==='1.0.1'&&!v.restartRequired);assert.equal(repaired.commit,stale.diskCommit);assert.notEqual(repaired.token,before.token);assert.equal(fs.readFileSync(path.join(root,'data','example.json'),'utf8'),'unchanged');
 console.log('PASS actual stale backend detected, authenticated one-click repair, unmanaged process restarted, project unchanged.');
}finally{for(const pid of pids)if(pid!==process.pid){try{process.kill(pid)}catch{}}if(proc.exitCode===null)proc.kill();}
