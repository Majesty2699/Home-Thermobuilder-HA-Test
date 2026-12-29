/* Optional, on-demand GitHub aggregate analytics. Never runs as part of the application. */
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const API_VERSION='2026-03-10';
const DEFAULT_REPO='Majesty2699/Home-Thermobuilder-HA-Test';
const headers={Accept:'application/vnd.github+json','X-GitHub-Api-Version':API_VERSION};
const maxPages=100;
const safeCount=v=>Number.isSafeInteger(v)&&v>=0?v:null;
function sumCounts(counts){return counts.every(v=>v!==null)?counts.reduce((sum,n)=>sum+n,0):null;}
function repoPath(value){
 const parts=String(value).split('/');
 if(parts.length!==2||parts.some(s=>!s||s==='.'||s==='..'||!/^[a-zA-Z0-9._-]+$/.test(s)))throw new Error('Repository bitte als OWNER/REPO angeben.');
 return '/repos/'+parts.map(encodeURIComponent).join('/');
}
function apiError(message){return Object.assign(new Error(message),{safe:true});}
export async function githubGet(endpoint){
 // Prefer an already authenticated official CLI. Never run login/status/token commands,
 // read credential files or write credentials. Arguments contain only API paths.
 const result=spawnSync('gh',['api','--hostname','github.com','--method','GET','-H','Accept: '+headers.Accept,'-H','X-GitHub-Api-Version: '+API_VERSION,endpoint.replace(/^\//,'')],{encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024,windowsHide:true,env:{...process.env,GH_PROMPT_DISABLED:'1'}});
 if(result.status===0){try{return JSON.parse(result.stdout);}catch{throw apiError('Ungültige GitHub-API-Antwort.');}}
 // Only fall back to credentials explicitly supplied in the process environment.
 // No credential file, new authorization, login or token lookup. Do not log the token.
 const token=process.env.GH_TOKEN||process.env.GITHUB_TOKEN;
 if(!token&&result.error?.code==='ENOENT')throw apiError('GitHub CLI fehlt; kein vorhandenes GH_TOKEN/GITHUB_TOKEN in der Umgebung.');
 if(!token)throw apiError('GitHub-API nicht verfügbar (Anmeldung, Repositoryberechtigung, Tarif, Netzwerk oder Ratenlimit prüfen).');
 try{
  const response=await fetch('https://api.github.com'+endpoint,{method:'GET',headers:{...headers,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw apiError('GitHub API HTTP '+response.status+'.');
  return await response.json();
 }catch(e){if(e.safe)throw e;throw apiError('GitHub API nicht erreichbar oder ungültige Antwort.');}
}
async function paginated(get,base){
 const all=[];
 for(let page=1;page<=maxPages;page++){
  const out=await get(base+'?per_page=100&page='+page);
  if(!Array.isArray(out))throw apiError('GitHub API lieferte keine Liste.');
  all.push(...out);
  if(out.length<100)return all;
 }
 throw apiError('Mehr als 100 API-Seiten; Bericht wäre unvollständig.');
}
function cleanTraffic(raw,kind){
 if(!raw||safeCount(raw.count)===null||safeCount(raw.uniques)===null||!Array.isArray(raw[kind]))throw apiError('Ungültige Traffic-Antwort.');
 return {state:'available',windowDays:14,count:raw.count,uniques:raw.uniques,days:raw[kind].map(row=>{
  if(typeof row.timestamp!=='string'||!Number.isFinite(Date.parse(row.timestamp))||safeCount(row.count)===null||safeCount(row.uniques)===null)throw apiError('Ungültige Traffic-Tageswerte.');
  return {date:row.timestamp.slice(0,10),count:row.count,uniques:row.uniques};
 })};
}
async function traffic(get,path,kind){
 try{return cleanTraffic(await get(path+'/traffic/'+kind+'?per=day'),kind);}
 catch(e){return {state:'unavailable',reason:e.safe?e.message:'Traffic-Abfrage nicht erfolgreich.'};}
}
function normalizeAsset(a){
 // Asset downloads are request counts, not unique installations; metadata and identity
 // fields are deliberately not returned. Incomplete counts must not be interpreted as zero.
 if(typeof a.name!=='string')throw apiError('Ungültige Asset-Antwort.');
 return {name:a.name,downloadCount:safeCount(a.download_count),packageArchive:/\.(?:zip|tar\.gz|tgz|tar|7z)$/i.test(a.name)};
}
export async function collect(repo,get=githubGet,now=new Date()){
 const path=repoPath(repo),report={repository:repo,checkedAt:now.toISOString(),releases:null,traffic:{clones:null,views:null}};
 try{
  const all=await paginated(get,path+'/releases'),releases=[];
  for(const release of all){
   if(release.draft===true)continue;
   if(!Number.isSafeInteger(release.id)||release.id<1||typeof release.tag_name!=='string')throw apiError('Ungültige Release-Antwort.');
   const assets=(await paginated(get,path+'/releases/'+release.id+'/assets')).map(normalizeAsset);
   const archives=assets.filter(a=>a.packageArchive);
   releases.push({tag:release.tag_name,prerelease:release.prerelease===true,publishedAt:release.published_at??null,assets,assetRequests:sumCounts(assets.map(a=>a.downloadCount)),packageArchiveRequests:sumCounts(archives.map(a=>a.downloadCount))});
  }
  report.releases={state:'available',count:releases.length,trackedAssets:releases.reduce((n,r)=>n+r.assets.length,0),trackedArchiveAssets:releases.reduce((n,r)=>n+r.assets.filter(a=>a.packageArchive).length,0),assetRequests:sumCounts(releases.map(r=>r.assetRequests)),packageArchiveRequests:sumCounts(releases.map(r=>r.packageArchiveRequests)),items:releases};
 }catch(e){report.releases={state:'unavailable',reason:e.safe?e.message:'Release-Abfrage nicht erfolgreich.'};}
 // The traffic endpoint has separate access rights from release assets. One may work
 // even if the other fails; neither is reported as a fictitious zero.
 report.traffic.clones=await traffic(get,path,'clones');
 report.traffic.views=await traffic(get,path,'views');
 return report;
}
const fmt=v=>v===null?'unbekannt':String(v);
export function formatReport(report){
 const out=['GitHub-Analyse: '+report.repository,'Abruf: '+report.checkedAt,'','Release-Assets (kumulierte Downloadanfragen):'];
 const releases=report.releases;
 if(releases.state==='available'){
  out.push('  Hochgeladene Assets: '+releases.trackedAssets+'; Archivpakete: '+releases.trackedArchiveAssets,'  Alle Asset-Downloads: '+fmt(releases.assetRequests)+'; Archivpakete: '+fmt(releases.packageArchiveRequests));
  if(!releases.trackedArchiveAssets)out.push('  Keine separat hochgeladenen Archivpakete mit messbarem Asset-Zähler gefunden.');
  for(const r of releases.items){
   out.push('  '+r.tag+(r.prerelease?' (Vorabversion)':' (Release)')+' – '+(r.assets.length?fmt(r.assetRequests)+' Asset-Downloads':'keine hochgeladenen Assets'));
   for(const a of r.assets)out.push('    '+a.name+': '+fmt(a.downloadCount)+(a.packageArchive?' [Archivpaket]':''));
  }
 }else out.push('  Nicht verfügbar: '+releases.reason);
 out.push('','GitHub-Traffic (rollierende 14 Tage):');
 for(const [name,info] of [['Vollständige Git-Clones',report.traffic.clones],['Seitenaufrufe',report.traffic.views]]){
  out.push('  '+name+': '+(info.state==='available'?info.count+' / einzigartig '+info.uniques:'nicht verfügbar ('+info.reason+')'));
  if(info.state==='available'&&info.days.length){
   out.push('    Tageswerte (UTC): '+info.days.map(d=>d.date+' '+d.count+'/'+d.uniques).join('; '));
  }
 }
 out.push('','Hinweis: Asset-Zähler erfassen keine automatisch erzeugten Source-Code-ZIP/TAR-Archive oder Code → Download ZIP. Clones sind vollständige Git-Klone, keine Fetches. Die Zähler sind weder Nutzeranzahl noch Installationen. Keine Telemetrie.');
 return out.join('\n');
}
function help(){return 'Nutzung: node tools/repo-analytics.mjs [--repo OWNER/REPO] [--json]\nNur lesende GitHub-API-Abfragen mit bereits vorhandener Anmeldung; kein Upload, kein Tracking.';}
async function main(args){
 let repo=DEFAULT_REPO,json=false;
 for(let i=0;i<args.length;i++){
  if(args[i]==='--help'||args[i]==='-h'){console.log(help());return;}
  if(args[i]==='--json')json=true;
  else if(args[i]==='--repo'&&args[i+1])repo=args[++i];
  else throw new Error('Unbekannte oder unvollständige Option.');
 }
 const report=await collect(repo);
 console.log(json?JSON.stringify(report,null,2):formatReport(report));
 if(report.releases.state==='unavailable'&&report.traffic.clones.state==='unavailable'&&report.traffic.views.state==='unavailable')process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)main(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
