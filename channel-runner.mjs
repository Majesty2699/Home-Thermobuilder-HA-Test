// Runs a verified, separate worktree without replacing the active channel or its project storage.
import {spawn,spawnSync} from 'node:child_process';
const [root,channel,mode]=process.argv.slice(2);
if(!root||!['main','beta','developer'].includes(channel))process.exit(2);
const env={...process.env,THERMOPLAN_CHANNEL:channel,THERMOPLAN_RESTART_MANAGED:'1',THERMOPLAN_NO_OPEN:'1'};
if(mode!=='--restart-only'){const start=spawnSync(process.execPath,['startup-update.mjs'],{cwd:root,env,windowsHide:true,stdio:'ignore',timeout:85000});
if(start.error||start.status!==0)process.exit(start.status??1);}
for(;;){const code=await new Promise(resolve=>{const p=spawn(process.execPath,['server.mjs'],{cwd:root,env,windowsHide:true,stdio:'ignore'});p.once('error',()=>resolve(1));p.once('exit',c=>resolve(c??1));});if(code!==75){process.exitCode=code;break;}}
