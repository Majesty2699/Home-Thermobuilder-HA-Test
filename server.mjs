// Local application server. No network listener outside loopback, no personal project files served.
import http from 'node:http';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const ROOT=path.dirname(fileURLToPath(import.meta.url)),HOST='127.0.0.1',channel=['beta','developer'].includes(process.env.THERMOPLAN_CHANNEL)?process.env.THERMOPLAN_CHANNEL:'main',PORT=8766+(channel==='beta'?1:channel==='developer'?2:0),ORIGIN=`http://${HOST}:${PORT}`,token=randomBytes(32).toString('hex'),git=process.env.THERMOPLAN_GIT||'git';
let busy=false,restarting=false;
function run(args,cwd=ROOT){return new Promise((resolve,reject)=>{const p=spawn(git,args,{cwd,windowsHide:true,env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'},stdio:['ignore','pipe','pipe']});let out='',err='';const limit=()=>{if(out.length+err.length>256000){p.kill();reject(Error('Git-Ausgabe zu groß.'));}};p.stdout.on('data',d=>{out+=d;limit()});p.stderr.on('data',d=>{err+=d;limit()});const timer=setTimeout(()=>{p.kill();reject(Error('Git-Zeitlimit erreicht. Bitte in GitHub Desktop prüfen.'));},45000);p.on('error',e=>{clearTimeout(timer);reject(Error('Git konnte nicht gestartet werden: '+e.message));});p.on('close',code=>{clearTimeout(timer);if(code===0)resolve(out.trim());else reject(Error((err||out||'Git-Befehl fehlgeschlagen').trim().slice(0,1200)));});});}
async function identity(){let version='unbekannt',commit='';try{const html=await fs.readFile(path.join(ROOT,'index.html'),'utf8');version=html.match(/id="version"[^>]*>[^<]*Version\s+([0-9][0-9A-Za-z.-]*)/)?.[1]||version;commit=await run(['rev-parse','--short','HEAD']);}catch{}return {version,commit};}
 const loaded=await identity();
 const mismatch=disk=>disk.version!==loaded.version||disk.commit!==loaded.commit;
 function scheduleRestart(){if(restarting)return;restarting=true;setTimeout(()=>{server.close(()=>{
  if(process.env.THERMOPLAN_RESTART_MANAGED==='1'){process.exitCode=75;return;}
  const child=spawn(process.execPath,[path.join(ROOT,'channel-runner.mjs'),ROOT,channel,'--restart-only'],{cwd:ROOT,env:{...process.env,THERMOPLAN_GIT:git,THERMOPLAN_NO_OPEN:'1'},windowsHide:true,detached:true,stdio:'ignore'});child.on('error',e=>console.error('Neustart fehlgeschlagen: '+e.message));child.unref();
 });server.closeAllConnections();},600);}
 const channels={main:{port:8766,label:'Stable'},beta:{port:8767,label:'Beta'},developer:{port:8768,label:'Dev'}};
 const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
 async function readUpdate(req){let size=0,body='';for await(const chunk of req){size+=chunk.length;if(size>1024)throw Error('Ungültige Update-Anfrage.');body+=chunk;}const data=JSON.parse(body||'{}');if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Ungültige Update-Anfrage.');const target=data.channel??channel;if(typeof target!=='string'||!own(channels,target))throw Error('Unbekannter Update-Kanal.');if(target!==channel&&target!=='main'&&data.acknowledged!==true)throw Error('Vorabversion muss ausdrücklich bestätigt werden.');return target;}
 function readWorktrees(raw){return raw.split(/\r?\n\r?\n/).map(x=>{const lines=x.split(/\r?\n/);return {root:lines.find(s=>s.startsWith('worktree '))?.slice(9),branch:lines.find(s=>s.startsWith('branch refs/heads/'))?.slice(18)};}).filter(x=>x.root);}
 async function existingChannel(target,root,allowStale=false){try{const url='http://127.0.0.1:'+channels[target].port;const response=await fetch(url+'/api/version',{signal:AbortSignal.timeout(700)});if(!response.ok)return false;const v=await response.json(),head=await run(['rev-parse','--short','HEAD'],root);const commit=v.commit||String(v.version||'').match(/ · ([a-f0-9]{7,64})$/i)?.[1];return v.ok===true&&(v.channel===target||(target==='main'&&!v.channel))&&(commit===head&&!v.restartRequired||allowStale&&v.restartRequired&&v.diskCommit===head)?v:null;}catch{return null;}}
 async function activateChannel(target){
 const worktrees=readWorktrees(await run(['worktree','list','--porcelain']));
 let root=worktrees.find(x=>x.branch===target)?.root;
 if(!root){
  await run(['fetch','--no-tags','origin','refs/heads/'+target+':refs/remotes/origin/'+target]);
  const mainRoot=worktrees.find(x=>x.branch==='main')?.root||ROOT;
  const suffix={main:'Stable',beta:'Beta',developer:'Dev'}[target];
  root=path.join(path.dirname(mainRoot),path.basename(mainRoot)+'-'+suffix);
  try{await fs.lstat(root);throw Error('Der Zielordner existiert bereits. Er wird nicht überschrieben.');}catch(e){if(e.code!=='ENOENT')throw e;}
  let local=false;try{await run(['show-ref','--verify','refs/heads/'+target]);local=true;}catch{}
  if(local){if(await run(['rev-parse','--abbrev-ref','--symbolic-full-name',target+'@{upstream}'])!=='origin/'+target)throw Error('Lokaler Zielbranch hat keinen passenden Upstream.');await run(['worktree','add',root,target]);}
  else await run(['worktree','add','--track','-b',target,root,'origin/'+target]);
 }
 root=await fs.realpath(root);
 if(await run(['symbolic-ref','--short','HEAD'],root)!==target||await run(['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}'],root)!=='origin/'+target)throw Error('Zielbranch stimmt nicht überein.');
 const url='http://127.0.0.1:'+channels[target].port,existing=await existingChannel(target,root,true);
 if(existing){
 const response=await fetch(url+'/api/update',{method:'POST',headers:{Origin:url,'Content-Type':'application/json','X-Thermoplan-Token':existing.token},body:'{}',signal:AbortSignal.timeout(90000)}),d=await response.json();if(!response.ok||!d.ok)throw Error(d.message||'Update des Zielkanals fehlgeschlagen.');
 if(d.restart)await new Promise(r=>setTimeout(r,850));
 for(let i=0;i<30;i++){if(await existingChannel(target,root))return url+'/';await new Promise(r=>setTimeout(r,500));}
 throw Error('Zielkanal ist nach dem Update nicht erreichbar.');
 }
 if(await run(['status','--porcelain','--untracked-files=no'],root))throw Error('Lokale Codeänderungen im Zielkanal vorhanden; bitte zuerst sichern.');
 for(const file of ['startup-update.mjs','server.mjs'])if(!(await run(['ls-files','--',file],root)))throw Error('Startdatei fehlt im Zielkanal.');
 const child=spawn(process.execPath,[path.join(ROOT,'channel-runner.mjs'),root,target],{cwd:ROOT,env:{...process.env,THERMOPLAN_GIT:git,THERMOPLAN_NO_OPEN:'1'},windowsHide:true,detached:true,stdio:'ignore'});child.on('error',()=>{});child.unref();
 for(let i=0;i<60;i++){if(await existingChannel(target,root))return 'http://127.0.0.1:'+channels[target].port+'/';if(child.exitCode!==null)break;await new Promise(r=>setTimeout(r,500));}
 throw Error('Der Zielkanal konnte nicht gestartet werden. Bitte Zielordner und Port prüfen.');
 }
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const json=(res,status,data)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));};
const equal=(x,y)=>typeof x==='string'&&Buffer.byteLength(x)===Buffer.byteLength(y)&&timingSafeEqual(Buffer.from(x),Buffer.from(y));
const PDF_ROOT=path.join(ROOT,'custom_components','thermobuilder','www','pdfjs');
const pdfTypes={'.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.bcmap':'application/octet-stream','.pfb':'application/octet-stream','.ttf':'font/ttf','.icc':'application/octet-stream','.wasm':'application/wasm'};
const server=http.createServer(async(req,res)=>{try{
 if(req.headers.host!==`${HOST}:${PORT}`){json(res,403,{ok:false,message:'Nur lokaler Zugriff erlaubt.'});return;}
 const u=new URL(req.url,ORIGIN);
 if(u.pathname.startsWith('/studio/')||u.pathname==='/scene-3d.mjs'||u.pathname.startsWith('/three/')){const {serveStudio}=await import('./studio/serve.mjs');if(await serveStudio(req,res,u.pathname,ROOT,headers))return;}
 if(req.method==='GET'&&u.pathname.startsWith('/pdfjs/')){const rel=u.pathname.slice(7),allowed=/^(?:build\/pdf\.(?:min|worker\.min|renderer)\.mjs|(?:cmaps|standard_fonts|iccs|wasm)\/[A-Za-z0-9_-][A-Za-z0-9._-]{0,100})$/.test(rel)&&!rel.includes('..'),type=pdfTypes[path.extname(rel)];if(!allowed||!Object.hasOwn(pdfTypes,path.extname(rel))){res.writeHead(404,headers);res.end();return;}try{const data=await fs.readFile(path.join(PDF_ROOT,rel));res.writeHead(200,{...headers,'Content-Type':type});res.end(data);}catch(e){res.writeHead(404,headers);res.end();}return;}
 if(req.method==='GET'&&(u.pathname==='/'||u.pathname==='/index.html')){const html=await fs.readFile(path.join(ROOT,'index.html'));res.writeHead(200,{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});res.end(html);return;}
 if(req.method==='GET'&&u.pathname==='/api/version'){const disk=await identity();json(res,200,{ok:true,version:loaded.commit?loaded.version+' · '+loaded.commit:loaded.version,commit:loaded.commit,channel,serverVersion:loaded.version,diskVersion:disk.version,diskCommit:disk.commit,restartRequired:mismatch(disk),restartSupported:true,channels:true,token});return;}
 if(req.method==='POST'&&u.pathname==='/api/restart'){
  if(req.headers.origin!==ORIGIN||!equal(req.headers['x-thermoplan-token'],token)||req.headers['content-type']!=='application/json'){json(res,403,{ok:false,message:'Neustart nur aus dem lokalen Planer erlaubt.'});return;}
  if(busy||restarting){json(res,409,{ok:false,message:'Ein Update oder Neustart läuft bereits.'});return;}
  const disk=await identity();json(res,200,{ok:true,restart:true,channel,commit:disk.commit,message:'Lokaler Server wird neu gestartet. Projekt bleibt gespeichert.'});scheduleRestart();return;
 }
 if(req.method==='POST'&&u.pathname==='/api/update'){
  if(req.headers.origin!==ORIGIN||!equal(req.headers['x-thermoplan-token'],token)||req.headers['content-type']!=='application/json'){json(res,403,{ok:false,message:'Update nur aus dem lokalen Planer erlaubt.'});return;}
  if(busy||restarting){json(res,409,{ok:false,message:'Ein Update oder Neustart läuft bereits.'});return;}
  busy=true;try{const target=await readUpdate(req);if(target!==channel){if(mismatch(await identity()))throw Error('Oberfläche und Server stimmen nicht überein. Bitte Server neu starten.');if(await run(['symbolic-ref','--short','HEAD'])!==channel||await run(['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}'])!=='origin/'+channel)throw Error('Kein regulärer Update-Kanal.');const switchUrl=await activateChannel(target);json(res,200,{ok:true,channel:target,switchUrl,message:'Update-Kanal '+channels[target].label+' geöffnet. Projektstände bleiben getrennt.'});return;}if(await run(['status','--porcelain','--untracked-files=no']))throw Error('Lokale Codeänderungen vorhanden. Bitte zuerst mit GitHub Desktop sichern oder committen.');try{await run(['remote','get-url','origin']);}catch{throw Error('Kein privates Remote eingerichtet. Bitte zuerst den GitHub-Clone verbinden.');}const before=await run(['rev-parse','HEAD']);if(await run(['symbolic-ref','--short','HEAD'])!==channel||await run(['rev-parse','--abbrev-ref','--symbolic-full-name','@{upstream}'])!=='origin/'+channel)throw Error('Kein regulaerer '+channel+'-Branch.');await run(['fetch','--no-tags','origin','refs/heads/'+channel]);if(await run(['status','--porcelain','--untracked-files=no']))throw Error('Lokale Codeaenderungen vorhanden.');await run(['merge','--ff-only','--no-overwrite-ignore','FETCH_HEAD']);const after=await run(['rev-parse','HEAD']);const changed=before!==after,disk=await identity(),restart=changed||mismatch(disk);json(res,200,{ok:true,changed,restart,commit:disk.commit,channel,message:restart?'Server wird mit dem aktuellen Stand neu gestartet.':'Bereits auf dem aktuellen Stand.'});if(restart)scheduleRestart();}catch(e){json(res,409,{ok:false,message:e.message});}finally{busy=false;}return;
 }
 json(res,404,{ok:false,message:'Nicht gefunden.'});
 }catch(e){json(res,500,{ok:false,message:'Lokaler Server: '+e.message});}});
server.on('error',e=>{if(e.code==='EADDRINUSE')console.error('Port belegt: '+ORIGIN+' – wenn ThermoPlan bereits läuft, im bestehenden Browser öffnen.');else console.error(e.message);process.exitCode=1;});
server.listen(PORT,HOST,()=>{console.log('ThermoPlan läuft unter '+ORIGIN);console.log('Fenster geöffnet lassen. Strg+C beendet den lokalen Server.');if(process.platform==='win32'&&process.env.THERMOPLAN_NO_OPEN!=='1'){spawn('cmd.exe',['/d','/c','start','',ORIGIN],{windowsHide:true,stdio:'ignore'}).on('error',()=>{});}});
