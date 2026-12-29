// Real local HTTP/update integration test in a disposable, neutral Git checkout.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import {spawn,execFileSync} from 'node:child_process';import {once} from 'node:events';import assert from 'node:assert/strict';import net from 'node:net';
const channel=process.env.THERMOPLAN_TEST_CHANNEL==='beta'?'beta':'main';
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'thermoplan-server-test-'));
const remote=path.join(tmp,'remote.git'),dev=path.join(tmp,'dev'),client=path.join(tmp,'client');
const git=(cwd,...args)=>execFileSync('git',args,{cwd,stdio:['ignore','pipe','pipe'],encoding:'utf8'}).trim();
const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const port=s.address().port;await new Promise(r=>s.close(r));
const origin='http://127.0.0.1:'+port,html=v=>'<span id="version">3D · Version '+v+'</span>';
git(tmp,'init','--bare','--initial-branch='+channel,remote);git(tmp,'clone',remote,dev);git(dev,'config','user.name','Test');git(dev,'config','user.email','test@example.invalid');
fs.writeFileSync(path.join(dev,'server.mjs'),fs.readFileSync('server.mjs','utf8').replace('PORT=8766','PORT='+(port-(channel==='beta'?1:0))));fs.writeFileSync(path.join(dev,'index.html'),html('0.1.0'));
git(dev,'add','server.mjs','index.html');git(dev,'commit','-m','first');git(dev,'push','origin',channel);git(tmp,'clone',remote,client);
let proc;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function start(){proc=spawn(process.execPath,['server.mjs'],{cwd:client,env:{...process.env,THERMOPLAN_CHANNEL:channel,THERMOPLAN_RESTART_MANAGED:'1',THERMOPLAN_NO_OPEN:'1'},stdio:['ignore','ignore','pipe'],windowsHide:true});for(let i=0;i<50;i++){try{const r=await fetch(origin+'/api/version');if(r.ok)return await r.json();}catch{}await wait(100);}throw Error('Server did not start');}
async function update(v){const response=await fetch(origin+'/api/update',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Thermoplan-Token':v.token},body:'{}'});return await response.json();}
try{let v=await start();assert.match(v.version,/^0\.1\.0/);assert.equal(v.channel,channel);assert.equal((await update(v)).changed,false);
fs.writeFileSync(path.join(dev,'index.html'),html('0.1.1'));git(dev,'add','index.html');git(dev,'commit','-m','second');git(dev,'push','origin',channel);
const exited=once(proc,'exit');let r=await update(v);assert.equal(r.changed,true);assert.equal(r.restart,true);assert.equal((await exited)[0],75);
v=await start();assert.match(v.version,/^0\.1\.1/);assert.match(await(await fetch(origin)).text(),/0\.1\.1/);console.log('PASS real HTTP version from HTML, no-change update, changed update, exit-75 restart and new HTML.');}finally{if(proc&&proc.exitCode===null)proc.kill();}