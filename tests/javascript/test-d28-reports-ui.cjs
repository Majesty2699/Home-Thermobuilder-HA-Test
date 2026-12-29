/* Non-browser, synthetic DOM fixture: exercise the app's event handlers on its own generated HTML. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const elements=new Map();let all=[];let stored={};
class E{constructor(tag,attrs={},parent=null){this.tagName=tag.toUpperCase();this.attrs=attrs;this.parent=parent;this.id=attrs.id;this.dataset={};for(const [k,v] of Object.entries(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=v;this.value=attrs.value??'';this.checked='checked'in attrs;this.min=attrs.min??'';this.max=attrs.max??'';this.handlers={};this.textContent='';this.classList={add(){},remove(){},toggle(){},contains:c=>(this.attrs.class||'').split(/\s+/).includes(c)};this.children=[];if(this.id)elements.set(this.id,this);}
 set innerHTML(h){this._html=h;for(const ch of this.children){if(ch.id)elements.delete(ch.id);}this.children=parse(h,this);}
 get innerHTML(){return this._html||'';}get valueAsNumber(){return Number(this.value);}
 addEventListener(k,f){(this.handlers[k]??=[]).push(f);}setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
 querySelectorAll(q){return this.children.filter(x=>x.matches(q));} querySelector(q){return this.querySelectorAll(q)[0]??null;} matches(q){return q.split(',').some(s=>{s=s.trim();if(s.startsWith('.'))return this.classList.contains(s.slice(1));return this.tagName===s.toUpperCase()||match(this,s);});}
 closest(q){if(q.split(',').some(s=>match(this,s)))return this;return this.parent?.closest(q)||null;}
 setPointerCapture(){}createSVGPoint(){const scale=this.id==='plan'?.01:1;return {x:0,y:0,matrixTransform(){return {x:this.x*scale,y:this.y*scale}}};}getScreenCTM(){return {inverse:()=>({})}};click(){this.emit('click');}
 emit(k,opts={}){const e={target:this,currentTarget:this,button:0,clientX:0,clientY:0,pointerId:1,preventDefault(){},...opts};for(const f of this.handlers[k]??[])f(e);if(typeof this['on'+k]==='function')this['on'+k](e);}
}
function match(el,q){if(q==='button')return el.tagName==='BUTTON';let m=q.match(/^\[([a-z-]+)(?:="([^"]*)")?\]$/);return m?m[1] in el.attrs&&(m[2]===undefined||el.attrs[m[1]]===m[2]):false;}
function parse(h,parent){let out=[];for(const m of h.matchAll(/<([a-z][a-z0-9-]*)([^<>]*?)>/gi)){let a={};for(const x of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g))a[x[1]]=x[2]??'';const e=new E(m[1],a,parent);out.push(e);}return out;}
const html=fs.readFileSync('index.html','utf8');const markup=html.split('<script>')[0];all=parse(markup,null);const ctx={console,location:{protocol:'file:',hostname:''},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(){}},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},setTimeout:f=>f(),Math,JSON,Number,Array,Object,confirm:()=>true};vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);assert.ok(el('kpis').innerHTML.includes('12,00'));assert.ok(el('plan').innerHTML.includes('data-comp="demo-window"'));


let downloads=[],blob=null;
ctx.Blob=class{constructor(parts,opts){this.parts=parts;this.type=opts.type;}};
ctx.URL={createObjectURL:b=>{blob=b;return 'blob:neutral';},revokeObjectURL(){}};
ctx.document.createElement=()=>({click(){downloads.push({name:this.download,type:blob.type,bytes:Buffer.from(blob.parts[0])});}});
el('xlsx').click();el('pdf').click();assert.equal(downloads.length,2);
assert.equal(downloads[0].name,'ThermoBuilder_Bericht.xlsx');assert.equal(downloads[0].type,'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');assert.equal(downloads[0].bytes.readUInt32LE(0),0x04034b50);
assert.equal(downloads[1].name,'ThermoBuilder_Bericht.pdf');assert.equal(downloads[1].type,'application/pdf');assert.equal(downloads[1].bytes.subarray(0,8).toString(),'%PDF-1.4');
el('mode').value='sim';el('mode').emit('change');el('xlsx').click();assert.ok(downloads[2].bytes.includes(Buffer.from('Simulation (manuelle Isttemperaturen)')));
console.log('PASS generated planner UI triggers correct local binary download and selected mode.');
