/* Non-browser, synthetic DOM fixture: exercise the app's event handlers on its own generated HTML. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const elements=new Map();let all=[];let stored={};
class E{constructor(tag,attrs={},parent=null){this.tagName=tag.toUpperCase();this.attrs=attrs;this.parent=parent;this.id=attrs.id;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this.value=attrs.value??'';this.checked='checked'in attrs;this.min=attrs.min??'';this.max=attrs.max??'';this.handlers={};this.textContent='';this.classList={add(){},remove(){},toggle(){}};this.children=[];if(this.id)elements.set(this.id,this);}
 set innerHTML(h){this._html=h;for(const ch of this.children){if(ch.id)elements.delete(ch.id);}this.children=parse(h,this);}
 get innerHTML(){return this._html||'';}get valueAsNumber(){return Number(this.value);}
 addEventListener(k,f){(this.handlers[k]??=[]).push(f);}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
 querySelectorAll(q){return this.children.filter(x=>match(x,q));}
 closest(q){if(q.split(',').some(s=>match(this,s)))return this;return this.parent?.closest(q)||null;}
 setPointerCapture(){}createSVGPoint(){const scale=this.id==='plan'?.01:1;return {x:0,y:0,matrixTransform(){return {x:this.x*scale,y:this.y*scale}}};}getScreenCTM(){return {inverse:()=>({})}};click(){this.emit('click');}
 emit(k,opts={}){const e={target:this,currentTarget:this,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){},...opts};for(const f of this.handlers[k]??[])f(e);if(typeof this['on'+k]==='function')this['on'+k](e);}
}
function match(el,q){if(q==='button')return el.tagName==='BUTTON';let m=q.match(/^\[([a-z-]+)(?:="([^"]*)")?\]$/);return m?m[1] in el.attrs&&(m[2]===undefined||el.attrs[m[1]]===m[2]):false;}
function parse(h,parent){let out=[];for(const m of h.matchAll(/<([a-z][a-z0-9-]*)([^<>]*?)>/gi)){let a={};for(const x of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))a[x[1]]=x[2]??'';const e=new E(m[1],a,parent);out.push(e);}return out;}
const html=fs.readFileSync('index.html','utf8');const markup=html.split('<script>')[0];all=parse(markup,null);const ctx={console,location:{protocol:'file:',hostname:''},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(){}},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},setTimeout:f=>f(),Math,JSON,Number,Array,Object,confirm:()=>true};vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);

const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);

// Exercise actual generated editor bindings from a neutral example.
el('tz-add').click();let m=read();let z=m.thermalZones[0];assert.equal(z.temp,null);
el('tz-design-0').value='15';el('tz-design-0').emit('change');assert.equal(read().thermalZones[0].temp,15);
el('ceil-ref').value=z.id;el('ceil-ref').emit('change');assert.equal(read().rooms[0].ceilRef,z.id);assert.equal(el('rct').disabled,true);
el('rcu').value='3.2';el('rcu').emit('change');el('tp-ceil-w-new').value='4 m';el('tp-ceil-h-new').value='1m';el('tp-ceil-xps').click();el('tp-ceil-add').click();
m=read();assert.equal(m.rooms[0].ceilPatches.length,1);assert.equal(m.rooms[0].ceilPatches[0].width,4);assert.ok(Math.abs(m.rooms[0].ceilPatches[0].u-.494)<.01);assert.ok(el('plan').innerHTML.includes('data-thermal-patch="ceilPatches"'));
el('tp-ceil-add').click();assert.equal(read().rooms[0].ceilPatches.length,1);assert.match(el('status').textContent,/überlappen/);
el('tz-mode-0').value='balance';el('tz-mode-0').emit('change');el('tz-h-0').value='18';el('tz-h-0').emit('change');assert.equal(read().thermalZones[0].outdoorH,18);
el('tz-remove-0').click();assert.equal(read().thermalZones.length,1);
el('tp-ceil-del-0').click();assert.equal(read().rooms[0].ceilPatches,undefined);
el('ceil-ref').value='';el('ceil-ref').emit('change');el('tz-remove-0').click();assert.equal(read().thermalZones,undefined);
console.log('PASS B14/B15 generated UI: zone creation, unlink/delete guard, patch add/overlap/delete, XPS example and equilibrium.');
