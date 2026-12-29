// Check for a newer commit before starting a fresh server process.
import {spawnSync,spawn} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
const ROOT=path.dirname(fileURLToPath(import.meta.url));
export function updateOnStart(root=ROOT,git=process.env.THERMOPLAN_GIT||'git',channel=['beta','developer'].includes(process.env.THERMOPLAN_CHANNEL)?process.env.THERMOPLAN_CHANNEL:'main'){
 if(!['main','beta','developer'].includes(channel))return {state:'branch',message:'Unbekannter Update-Kanal. Update uebersprungen.'};
 const run=(args)=>{
  const p=spawnSync(git,args,{cwd:root,windowsHide:true,encoding:'utf8',timeout:15000,maxBuffer:256000,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'}});
  if(p.error||p.status!==0)throw Error((p.error?.message||p.stderr||p.stdout||'Git failed').trim().slice(0,400));
  return p.stdout.trim();
 };
 try{
  if(run(['status','--porcelain','--untracked-files=no']))return {state:'dirty',message:'Lokale Codeaenderungen vorhanden. Update uebersprungen.'};
  if(run(['symbolic-ref','--short','HEAD'])!==channel||run(['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}'])!=='origin/'+channel)return {state:'branch',message:'Kein regulaerer '+channel+'-Branch. Update uebersprungen.'};
  const before=run(['rev-parse','HEAD']);
  run(['fetch','--no-tags','origin','refs/heads/'+channel]);
  if(run(['status','--porcelain','--untracked-files=no']))return {state:'dirty',message:'Lokale Codeaenderungen vorhanden. Update uebersprungen.'};
  run(['merge','--ff-only','--no-overwrite-ignore','FETCH_HEAD']);
  const after=run(['rev-parse','HEAD']);
  return before===after?{state:'current',message:'Bereits auf dem aktuellen Stand.'}:{state:'updated',message:'Update erfolgreich installiert: '+after.slice(0,12)};
 }catch(e){return {state:'skipped',message:'Update nicht moeglich. Lokale Version wird gestartet. '+e.message};}
}
async function main(){
 const channel=['beta','developer'].includes(process.env.THERMOPLAN_CHANNEL)?process.env.THERMOPLAN_CHANNEL:'main',origin='http://127.0.0.1:'+(channel==='beta'?8767:channel==='developer'?8768:8766);
 // A running instance owns the stable URL. Leave its code and browser state alone.
 try{
  const existing=await fetch(origin+'/api/version',{signal:AbortSignal.timeout(700)});
  if(existing.ok&&(await existing.json()).ok===true){
   console.log('ThermoPlan laeuft bereits. Bestehende Instanz wird geoeffnet.');
   if(process.platform==='win32'&&process.env.THERMOPLAN_NO_OPEN!=='1')spawn('cmd.exe',['/d','/c','start','',origin],{windowsHide:true,stdio:'ignore'}).on('error',()=>{});
   process.exitCode=10; return;
  }
 }catch{}
 console.log('Suche automatisch nach Updates...');
 console.log(updateOnStart().message);
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)await main();