const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const originalHtml=fs.readFileSync('index.html','utf8'),signature="function calc(model,mode='design',live={},providedReferences=null){",html=originalHtml.replace(signature,signature+"globalThis.normAufrufe=(globalThis.normAufrufe??0)+(mode==='design'?1:0);"),markup=html.split('<script>')[0],K='thermoplan-project-v1',J=K+'-recovery-v1';
function boot(stored={},haMode=false){const elements=new Map(),downloads=[],haMessages=[];let all=[],failKey=null,confirmAction=()=>true,pendingURL=null,listener;
 class E{constructor(tag,attrs={},parent=null){this.tagName=tag.toUpperCase();this.attrs=attrs;this.parent=parent;this.id=attrs.id;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this.value=attrs.value??'';this.checked='checked'in attrs;this.min=attrs.min??'';this.max=attrs.max??'';this.handlers={};this.textContent='';this.classList={add(){},remove(){},toggle(){},contains:c=>(this.attrs.class||'').split(/\s+/).includes(c)};this.children=[];if(this.id)elements.set(this.id,this);}
  set innerHTML(h){this._html=h;for(const ch of this.children){if(ch.id)elements.delete(ch.id);}this.children=parse(h,this);}
  get innerHTML(){return this._html||'';}get valueAsNumber(){return Number(this.value);}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f);}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
  querySelectorAll(q){return this.children.filter(x=>x.matches(q));} querySelector(q){return this.querySelectorAll(q)[0]??null;} matches(q){return q.split(',').some(s=>{s=s.trim();if(s.startsWith('.'))return this.classList.contains(s.slice(1));return this.tagName===s.toUpperCase()||match(this,s);});}
  closest(q){if(q.split(',').some(s=>match(this,s)))return this;return this.parent?.closest(q)||null;}
  setPointerCapture(){}createSVGPoint(){const scale=this.id==='plan'?.01:1;return {x:0,y:0,matrixTransform(){return {x:this.x*scale,y:this.y*scale}}};}getScreenCTM(){return {inverse:()=>({})}};click(){this.emit('click');}
  showModal(){this.open=true;}close(){this.open=false;}add(){}
  emit(k,opts={}){const e={target:this,currentTarget:this,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){},...opts};for(const f of this.handlers[k]??[])f(e);if(typeof this['on'+k]==='function')return this['on'+k](e);}
 }
 function match(el,q){if(q==='button')return el.tagName==='BUTTON';let m=q.match(/^\[([a-z-]+)(?:="([^"]*)")?\]$/);return m?m[1] in el.attrs&&(m[2]===undefined||el.attrs[m[1]]===m[2]):false;}
 function parse(h,parent){let out=[];for(const m of h.matchAll(/<([a-z][a-z0-9-]*)([^<>]*?)>/gi)){let a={};for(const x of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))a[x[1]]=x[2]??'';const e=new E(m[1],a,parent);out.push(e);}return out;}
 all=parse(markup,null);const origin=haMode?'https://ha.test':'file://';
 const loc={protocol:haMode?'https:':'file:',hostname:haMode?'ha.test':'',hash:haMode?'#ha':'',origin};
 const p={postMessage:(d,o)=>haMessages.push({d,o})};
 const ctx={console,location:loc,document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(){},createElement:()=>({click(){downloads.push({name:this.download,data:pendingURL});}})},localStorage:{getItem:k=>stored[k]??null,setItem:(k,v)=>{if(k===failKey)throw Error('QuotaExceeded');stored[k]=v;}},setTimeout:(f,ms)=>{if(ms!==1500&&ms!==20000)f();return 1;},clearTimeout(){},Math,JSON,Number,Array,Object,confirm:t=>confirmAction(t),Blob:class{constructor(a){this.data=a.join('');}},URL:{createObjectURL:b=>{pendingURL=b.data;return 'blob:test';},revokeObjectURL(){}},Option:class{}};
 if(haMode)ctx.window={parent:p,addEventListener:(k,f)=>{if(k==='message')listener=f;}};
 vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
 const el=id=>elements.get(id),read=()=>JSON.parse(stored[K]),getRows=()=>JSON.parse(stored[J]).items;
 const set=(id,v)=>{el(id).value=String(v);el(id).emit('change')};
 const file=async raw=>{const target=el('file');target.files=[{size:raw.length,text:async()=>raw}];await target.emit('change');};
 const rowButton=(kind,id)=>el('project-checkpoints').children.find(e=>e.dataset['project'+kind]===id);
 return {el,read,getRows,set,file,rowButton,downloads,haMessages,stored,normAufrufe:()=>ctx.normAufrufe,fail:v=>{failKey=v},confirm:f=>{confirmAction=f},seed:()=>JSON.parse(vm.runInContext('JSON.stringify(Core.initial())',ctx)),receive:d=>listener({source:p,origin,data:{thermobuilder:true,...d}})};
}
(async()=>{
 let t=boot();const original=t.seed();assert.equal(t.el('storage-warning').hidden,true);
 const a={...original,name:'Muster A'},b={...original,name:'Muster B'};
 for(const projekt of [a,b]){let exportUI=boot({[K]:JSON.stringify(projekt)});exportUI.el('save').click();const datei=exportUI.downloads.at(-1);assert.equal(datei.name,'ThermoPlan_Projekt_'+projekt.name.replace(' ','_')+'.json');assert.deepEqual(JSON.parse(datei.data),exportUI.read());exportUI.el('project-manager-open').click();exportUI.el('project-current-export').click();assert.equal(exportUI.downloads.at(-1).name,datei.name);let haExport=boot({},true);haExport.receive({type:'model',model:projekt,revision:1});haExport.el('save').click();assert.equal(haExport.downloads.at(-1).name,datei.name);assert.equal(JSON.parse(haExport.downloads.at(-1).data).name,projekt.name);assert.ok(!haExport.haMessages.some(x=>x.d.type==='save'));}
 t.el('project-manager-open').click();assert.ok(t.el('project-manager-dialog').open);
 t.el('project-checkpoint-name').value='Vor <Umbau>';t.el('project-checkpoint-save').click();
 const saved=t.getRows().find(a=>a.kind==='manual');assert.ok(saved);assert.ok(t.el('project-checkpoints').innerHTML.includes('Vor &lt;Umbau&gt;'));assert.ok(!t.el('project-checkpoints').innerHTML.includes('Vor <Umbau>'));
 t.el('project-manager-close').click();t.set('rh',2.8);assert.equal(t.read().rooms[0].h,2.8);assert.ok(t.getRows().some(a=>a.kind==='history'));
 t.el('geometry-lock').checked=true;t.el('geometry-lock').emit('change');
 t.el('project-manager-open').click();t.rowButton('Restore',saved.id).click();assert.equal(t.read().rooms[0].h,2.8);assert.match(t.el('project-manager-info').textContent,/gesperrt/);
 t.el('project-manager-close').click();t.el('geometry-lock').checked=false;t.el('geometry-lock').emit('change');
 t.el('project-manager-open').click();t.rowButton('Restore',saved.id).click();assert.equal(t.read().rooms[0].h,2.5);
 assert.ok(t.getRows().some(a=>a.kind==='switch'&&a.project.rooms[0].h===2.8));
 t.el('project-manager-close').click();t.el('undo').click();assert.equal(t.read().rooms[0].h,2.8);
 const before=t.stored[K];await t.file('not-json');assert.equal(t.stored[K],before);assert.match(t.el('status').textContent,/Import fehlgeschlagen/);
 await t.file(JSON.stringify({...original,version:99}));assert.equal(t.stored[K],before);
 const older={...original,rooms:original.rooms.map(r=>({...r,name:'Alt'}))};await t.file(JSON.stringify(older));assert.equal(t.read().rooms[0].name,'Alt');assert.equal(t.read().version,1);assert.ok(t.getRows().some(a=>a.kind==='switch'));
 const reloaded=boot(t.stored);reloaded.el('project-manager-open').click();assert.ok(reloaded.el('project-checkpoints').innerHTML.includes('Vor &lt;Umbau&gt;'));assert.equal(reloaded.el('rn').value,'0.5');
 reloaded.rowButton('Export',saved.id).click();assert.equal(JSON.parse(reloaded.downloads.at(-1).data).rooms[0].h,2.5);
 reloaded.confirm(()=>false);reloaded.rowButton('Delete',saved.id).click();assert.ok(reloaded.getRows().some(a=>a.id===saved.id));reloaded.confirm(()=>true);reloaded.rowButton('Delete',saved.id).click();assert.ok(!reloaded.getRows().some(a=>a.id===saved.id));
 // Repeated thermal export gating in Simulation uses the cached full norm result.
 const fertig=JSON.parse(fs.readFileSync('docs/beispielhaus/Beispielhaus-Sonnenblick.json','utf8'));const exportUI=boot({[K]:JSON.stringify(fertig)});exportUI.set('mode','sim');const normStart=exportUI.normAufrufe();exportUI.el('hajs').click();exportUI.el('hajs').click();assert.equal(exportUI.downloads.length,2,'thermal export remains available');assert.equal(exportUI.normAufrufe(),normStart,'no duplicate full norm calculation for export');
 // Failed persistence must be visible and the export contains the unsaved current edit.
 t=boot();t.set('rh',2.7);const oldRaw=t.stored[K];t.fail(K);t.set('rh',2.9);assert.equal(t.stored[K],oldRaw);assert.equal(t.el('storage-warning').hidden,false);assert.match(t.el('storage-warning').textContent,/Autosave nicht bestätigt/);
 t.el('save').click();assert.equal(JSON.parse(t.downloads.at(-1).data).rooms[0].h,2.9);
 // Journal quota blocks normal checkpoint; failed switch falls back to local explicit JSON, cancellation keeps active.
 t.fail(J);t.el('project-manager-open').click();t.el('project-checkpoint-name').value='Nicht schreiben';t.el('project-checkpoint-save').click();assert.match(t.el('project-manager-info').textContent,/nicht gespeichert/);
 const savedCurrent=t.stored[K];t.confirm(()=>false);await t.file(JSON.stringify(original));assert.equal(t.stored[K],savedCurrent);assert.match(t.el('project-manager-info').textContent,/abgebrochen/);
 assert.equal(JSON.parse(t.downloads.at(-1).data).rooms[0].h,2.9);
 // Invalid active JSON stays intact until deliberate export + replacement.
 const corrupt={[K]:'{kaputt',[J]:'{defekt'};t=boot(corrupt);assert.equal(t.el('storage-warning').hidden,false);t.set('rh',2.6);assert.equal(t.stored[K],'{kaputt');assert.equal(t.stored[J],'{defekt');
 t.el('project-manager-open').click();t.el('project-raw-active').click();assert.equal(t.downloads.at(-1).data,'{kaputt');t.confirm(()=>true);t.el('project-replace-active').click();assert.equal(t.read().rooms[0].h,2.6);
 t.el('project-raw-journal').click();assert.equal(t.downloads.at(-1).data,'{defekt');t.el('project-reset-journal').click();assert.equal(t.getRows().length,0);
 // HA manager is session memory only. Explicit save is the sole save message.
 t=boot({},true);t.receive({type:'model',model:original,revision:1});t.el('ha-autosave').checked=false;t.el('ha-autosave').emit('change');t.el('project-manager-open').click();t.el('project-checkpoint-name').value='HA privat';t.el('project-checkpoint-save').click();assert.match(t.el('project-manager-info').textContent,/flüchtig/);assert.equal(t.stored[K],undefined);assert.equal(t.stored[J],undefined);
 t.el('project-manager-close').click();t.set('rh',2.9);assert.equal(t.stored[K],undefined);assert.equal(t.stored[J],undefined);assert.ok(!t.haMessages.some(x=>x.d.type==='save'));t.el('update').click();assert.equal(t.haMessages.filter(x=>x.d.type==='save').length,1);
 console.log('PASS D27 generated planner: manual checkpoint, history and reload, lock, restore/undo, bad import, older version, quota, cancellation, raw recovery and HA explicit save only.');
})().catch(e=>{console.error(e);process.exitCode=1;});
