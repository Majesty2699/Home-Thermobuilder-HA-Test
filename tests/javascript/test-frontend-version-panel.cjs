const assert=require('node:assert/strict'),fs=require('node:fs');
// Execute the actual panel class and version functions with minimal neutral DOM/HA shims.
// This is a unit/integration harness, not a real browser or HA installation.
const p='custom_components/thermobuilder/www/panel.js';
let source=fs.readFileSync(p,'utf8');
source=source.replace("const release=new URL(import.meta.url).searchParams.get('v');","const release='1.1.40';").replace("const asset=relative=>{const u=new URL(relative,import.meta.url);if(/^\\d+\\.\\d+\\.\\d+$/.test(release??''))u.searchParams.set('v',release);return u.href;};","const asset=relative=>relative;").replace("const {LiveData}=await import(asset('./live-data.module.js'));","const LiveData={candidates:()=>[],collect:()=>({})};");
assert(!source.includes('import.meta.url'));assert(!source.includes('await import(asset(\'./live-data.module.js\'))'));
const notice={hidden:true,textContent:''},origin='https://neutral.invalid',posts=[];
const frame={contentWindow:{postMessage:(data,target)=>posts.push({data,target})},contentDocument:{querySelector:()=>null}};
class HTMLElement{
 constructor(){this.isConnected=true;this.style={};}
 attachShadow(){this.shadowRoot={querySelector:s=>s==='.version-notice'?notice:s==='iframe'?frame:null};}
 hasAttribute(){return false;}
}
const {Panel,noticeFor,childVersion,releaseNotice}=Function('HTMLElement','customElements','location',source+';return {Panel:ThermoBuilderPanel,noticeFor:frontendVersionNotice,childVersion:childFrontendVersion,releaseNotice:releaseNoticeFor}')(HTMLElement,{get:()=>false,define:()=>{}},{origin});
const active={loaded:'1.1.40',installed:'1.1.40'},older={loaded:'1.1.39',installed:'1.1.40'};
assert(!noticeFor(active,'1.1.40','1.1.40'));assert.match(noticeFor(older,'1.1.39','1.1.39'),/Core neu starten/);assert.match(noticeFor(active,'1.1.39','1.1.40'),/Browser neu laden/);assert.match(noticeFor(active,'1.1.40','1.1.39'),/Browser neu laden/);assert(!noticeFor(null,'1.1.39','1.1.40'));assert(!noticeFor({loaded:'broken',installed:'1.1.40'},'1.1.39','1.1.40'));
const labelled=(selector,text)=>({contentDocument:{querySelector:s=>s===selector?{textContent:text}:null}});
assert.equal(childVersion(labelled('#version','3D · Version 1.1.37')), '1.1.37');
assert.equal(childVersion(labelled('.brand p','Digitales Zuhause · Developer 1.1.25')), '1.1.25');
assert.equal(childVersion(labelled('.brand p','Digitales Zuhause · Developer 1.1.25.0')),undefined);
assert.equal(childVersion({get contentDocument(){throw Error('forbidden');}},'1.1.40'),'1.1.40');
assert.equal(childVersion(null,'not valid'),undefined);
const flush=()=>new Promise(r=>setImmediate(r));
async function main(){
 const panel=new Panel();panel._frame=frame;panel._versionGeneration=1;panel._load=async()=>{};panel._loadStudio=async()=>{};
 let calls=[];let response=active;
 const hass={user:{id:'neutral-admin',is_admin:true},callWS:async q=>{calls.push(q);if(response instanceof Error)throw response;return response;}};
 panel._hass=hass;
 frame.contentDocument=labelled('#version','3D · Version 1.1.37').contentDocument;
 // Old child sends a valid-origin, valid-source ready handshake, but no version.
 await panel._receive({origin,source:frame.contentWindow,data:{thermobuilder:true,type:'ready'}});await flush();
 assert.equal(panel._childVersion,'1.1.37');assert(!notice.hidden);assert.match(notice.textContent,/Browser neu laden/);assert(!/Core neu starten/.test(notice.textContent));
 // A newer label clears the real banner on next read, without any command or auto-reload.
 frame.contentDocument=labelled('.brand p','Digitales Zuhause · Developer 1.1.40').contentDocument;
 await panel._checkFrontendVersion();assert.equal(notice.hidden,true);
 response=older;await panel._checkFrontendVersion();assert.match(notice.textContent,/Core neu starten/);
 const confirmed=notice.textContent;response=Error('No socket');await panel._checkFrontendVersion();assert.equal(notice.textContent,confirmed);
 // Foreign origin or source cannot modify the cached child version nor trigger version query.
 const before=calls.length;await panel._receive({origin:'https://other.invalid',source:frame.contentWindow,data:{thermobuilder:true,type:'ready',version:'8.8.8'}});await panel._receive({origin,source:{},data:{thermobuilder:true,type:'ready',version:'8.8.8'}});assert.equal(calls.length,before);
 // Delayed result cannot surface to a new non-admin user.
 let settle;panel._hass={...hass,callWS:()=>new Promise(r=>settle=r)};const stale=panel._checkFrontendVersion();panel.hass={user:{id:'neutral-viewer',is_admin:false}};settle(older);await stale;assert(notice.hidden);
 // Neither the version notice nor its failure can generate a model save, start or reload.
 assert(calls.every(q=>q.type==='thermobuilder/frontend_version'));
 assert(!posts.some(p=>['save','saved','reload','restart'].includes(p.data.type)));
 const update={state:'available',installed:'1.1.9',version:'1.1.10',channel:'developer',url:'https://github.com/Majesty2699/Home-Thermobuilder-HA-Test/releases/tag/1.1.10'};
 assert.match(releaseNotice(update).text,/1\.1\.10.*Developer.*Marketplace/);
 for(const invalid of [{...update,version:'1.1.2'},{...update,channel:'beta'},{...update,url:'https://neutral.invalid/'},{...update,state:'current'}])assert.equal(releaseNotice(invalid),null);
 assert.match(releaseNotice({...update,state:'unavailable'}).text,/nicht eindeutig verfügbar/);
 const releaseText={textContent:''},releaseLink={hidden:true,href:'',removeAttribute(){this.href='';}},releaseBox={hidden:true,querySelector:s=>s==='span'?releaseText:releaseLink};
 const releasePanel=new Panel();releasePanel._frame=frame;releasePanel._versionGeneration=1;releasePanel.shadowRoot={querySelector:s=>s==='.release-notice'?releaseBox:s==='.version-notice'?notice:null};releasePanel._hass={user:{id:'neutral-admin',is_admin:true},callWS:async q=>{assert.equal(q.type,'thermobuilder/release_status');return update;}};
 await releasePanel._checkReleaseStatus();assert(!releaseBox.hidden&&!releaseLink.hidden);assert.equal(releaseLink.href,update.url);
 releasePanel._hass.callWS=async()=>({...update,state:'current'});await releasePanel._checkReleaseStatus();assert(releaseBox.hidden&&releaseLink.hidden);
 let ausstehend;releasePanel._hass.callWS=()=>new Promise(r=>ausstehend=r);const altePruefung=releasePanel._checkReleaseStatus();releasePanel.hass={user:{id:'neutral-viewer',is_admin:false}};ausstehend(update);await altePruefung;assert(releaseBox.hidden);
 console.log('PASS independent same-channel update notice, no downgrade or foreign URLs, no stale admin response');
 console.log('PASS actual panel class with neutral DOM/HA stubs: old editor/studio labels, version mismatch states, cleared banner, old API/offline, rejected foreign frames, stale admin response and read-only workflow.');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
