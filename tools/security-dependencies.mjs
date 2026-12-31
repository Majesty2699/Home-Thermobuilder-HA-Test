/* Public software versions only; no project files or system data are sent to OSV. */
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
function versionFrom(file,regexp){
 const content=fs.readFileSync(path.join(root,file),'utf8'),match=regexp.exec(content);
 if(!match||!/^\d+\.\d+\.\d+$/.test(match[1]))throw Error('Documented vendor version missing: '+file);
 return match[1];
}
const packages=[
 {name:'pdfjs-dist',version:versionFrom('docs/pdfjs-vendor.md',/PDF\.js (\d+\.\d+\.\d+)/)},
 {name:'three',version:versionFrom('docs/three-vendor.md',/release \*\*(\d+\.\d+\.\d+)/)},
 {name:'suncalc',version:versionFrom('docs/suncalc-vendor.md',/SunCalc (\d+\.\d+\.\d+)/)}
];
async function query(pkg){
 const ids=new Set();let page_token;
 for(let page=0;page<10;page++){
  const result=await fetch('https://api.osv.dev/v1/query',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({package:{ecosystem:'npm',name:pkg.name},version:pkg.version,...(page_token?{page_token}:{})}),signal:AbortSignal.timeout(25000),redirect:'error'});
  if(!result.ok)throw Error('OSV HTTP '+result.status+' for '+pkg.name);
  const data=await result.json();if(!data||typeof data!=='object'||data.vulns!==undefined&&!Array.isArray(data.vulns))throw Error('Malformed OSV response');
  for(const item of data.vulns??[]){if(typeof item.id!=='string'||!/^[-A-Za-z0-9_.:]+$/.test(item.id))throw Error('Malformed advisory ID');ids.add(item.id);}
  if(!data.next_page_token)return [...ids].sort();if(typeof data.next_page_token!=='string'||data.next_page_token===page_token)throw Error('Invalid OSV pagination');page_token=data.next_page_token;
 }throw Error('OSV result not fully paginated');
}
try{
 let count=0;const lines=[];
 for(const pkg of packages){const ids=await query(pkg);count+=ids.length;const line=pkg.name+' '+pkg.version+': '+ids.length+' known advisory IDs'+(ids.length?' ('+ids.join(', ')+')':'');console.log(line);lines.push(line);}
 const summary=['## Vendored npm security check',...lines.map(x=>'- '+x),'','Scope: exact documented npm releases; bundled CMaps, fonts/WASM subcomponents and host Home Assistant are not independently covered by this query. No result is not proof of absence of vulnerabilities.'];
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,summary.join('\n')+'\n');
 if(count){console.error('Known advisories: '+count+'; review applicability and update if needed.');process.exitCode=1;}
}catch(error){console.error('Security check incomplete: '+error.message);process.exitCode=1;}
