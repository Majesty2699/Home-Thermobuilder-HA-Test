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
assert.equal(el('r0w').attrs.type,'text');assert.equal(el('r0w').attrs['data-length-unit'],'m');
el('r0w').value='350 cm';el('r0w').emit('change');assert.equal(read().rooms[0].rects[0][2],3.5);
el('r0d').value='3,50 m';el('r0d').emit('change');assert.equal(read().rooms[0].rects[0][3],3.5);
let unchanged=JSON.stringify(read());el('r0w').value='3.5 potatoes';el('r0w').emit('change');assert.equal(JSON.stringify(read()),unchanged);
assert.equal(el('rt').attrs.type,'number');el('rt').value='21.5';el('rt').emit('change');assert.equal(read().rooms[0].temp,21.5);
el('template-name').value='Neutral';el('template-save').click();let lib=JSON.parse(stored['thermobuilder-templates-v1']);assert.equal(lib.length,1);assert.equal(lib[0].name,'Neutral');
el('templates').children.find(e=>e.dataset.templateInsert===lib[0].id).click();assert.equal(read().rooms.length,2);assert.equal(read().rooms[1].rects[0][2],3.5);
el('template-mirror').click();assert.equal(read().rooms.length,3);assert.ok(read().rooms[2].name.includes('gespiegelt'));assert.equal(read().components.length,6);
el('undo').click();assert.equal(read().rooms.length,2);assert.equal(read().components.length,4);
el('roomlist').children.find(e=>e.dataset.id==='demo').click();
el('inspector').children.find(e=>e.dataset.compid==='demo-window').click();assert.ok(el('coffset'));
el('coffset').value='125 cm';el('coffset').emit('change');assert.equal(read().components.find(c=>c.id==='demo-window').offset,1.25);
el('template-name').value='Window-neutral';el('template-save').click();lib=JSON.parse(stored['thermobuilder-templates-v1']);assert.equal(lib.length,2);
el('template-duplicate').click();assert.equal(read().components.length,5);const newComp=read().components.at(-1);assert.equal(newComp.type,'window');assert.ok(newComp.offset+newComp.width<=3.5);
el('templates').children.find(e=>e.dataset.templateDelete===lib[0].id).click();assert.equal(JSON.parse(stored['thermobuilder-templates-v1']).length,1);
assert.ok(!read().templates); // templates do not travel in project/HA data.
console.log('PASS generated UI: typed units, validation, template save/insert/delete, room mirror/undo, component duplicate.');
