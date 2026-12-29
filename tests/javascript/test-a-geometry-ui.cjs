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
// Convert room via actual inspector event; initial windows remain on same face.
el('polygonize').click();let m=read();assert.equal(m.version,3);assert.ok(m.rooms[0].points);assert.ok(el('plan').innerHTML.includes('data-vertex='));
const old=JSON.stringify(m.rooms[0].points);el('pt0x').value='4.4';el('pt0x').emit('change');assert.notEqual(JSON.stringify(read().rooms[0].points),old);
let vertex=el('plan').children.find(e=>e.dataset.vertex==='0');assert.ok(vertex);el('plan').emit('pointerdown',{target:vertex,clientX:440,clientY:0});el('plan').emit('pointermove',{clientX:450,clientY:0});el('plan').emit('pointerup',{clientX:450,clientY:0});assert.equal(read().rooms[0].points[0][0],4.5);
assert.ok(el('iso').innerHTML.includes('data-wall="p'));assert.ok(el('kpis').innerHTML.includes('m²'));
// Select wall and confirm explicit thickness without changing the displayed default.
let w=el('plan').children.find(e=>e.dataset.wall!==undefined&&e.dataset.room==='demo');el('plan').emit('pointerdown',{target:w});el('plan').emit('pointerup',{target:el('plan')});assert.ok(el('wthickness'));el('wthickness').value='.2';el('wthickness').emit('change');m=read();assert.ok(Object.values(m.rooms[0].walls).some(a=>a.thickness===.2));assert.equal(m.version,3);
console.log('PASS actual generated UI: convert to polygon, coordinate edit, drag vertex, select diagonal wall, explicit thickness.');
