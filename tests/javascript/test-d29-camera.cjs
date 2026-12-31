/* Non-browser, synthetic DOM fixture: exercise the app's event handlers on its own generated HTML. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const elements=new Map();let all=[];let stored={};const docHandlers={};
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
const timers=new Map();let timerId=0;
const html=fs.readFileSync('index.html','utf8');const markup=html.split('<script>')[0];all=parse(markup,null);const ctx={console,location:{protocol:'file:',hostname:''},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(k,f){(docHandlers[k]??=[]).push(f);}},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},setTimeout:(f,ms=0)=>{const id=++timerId;if(ms>0)timers.set(id,f);else f();return id;},clearTimeout:id=>timers.delete(id),Math,JSON,Number,Array,Object,confirm:()=>true};vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);assert.ok(el('kpis').innerHTML.includes('12,00'));assert.ok(el('plan').innerHTML.includes('data-comp="demo-window"'));

const initial=stored['thermoplan-project-v1'],preset=name=>{el('camera-preset').value=name;el('camera-preset').emit('change');},key=(key,target={tagName:'BODY'})=>{let prevented=false;for(const f of docHandlers.keydown)f({key,target,preventDefault(){prevented=true;}});return prevented;};
preset('top');assert.equal(+el('pitch').value,Math.PI/2);assert.equal(el('side-view').value,'inside');assert.equal(+el('yaw').value,0);
preset('outside');assert.equal(el('side-view').value,'outside');assert.ok(!el('iso').innerHTML.includes('data-radiator='));
preset('east');assert.equal(+el('yaw').value,Math.PI/2);assert.equal(el('side-view').value,'outside');
assert.equal(key('3',{tagName:'INPUT'}),false);assert.equal(+el('yaw').value,Math.PI/2);
assert.equal(key('3'),true);assert.equal(+el('pitch').value,Math.PI/2);
el('toggle-left').click();assert.equal(el('left-sidebar').hidden,true);assert.equal(el('toggle-left').attrs['aria-expanded'],'false');assert.equal(key('['),true);assert.equal(el('left-sidebar').hidden,false);el('toggle-right').click();assert.equal(el('right-sidebar').hidden,true);
const t=(id,kind,x,y,target,svg=el('iso'))=>svg.emit(kind,{target:target||svg,pointerType:'touch',pointerId:id,clientX:x,clientY:y});const v=svg=>svg.attrs.viewBox.split(' ').map(Number);
preset('inside');const windowHit=el('iso').children.find(e=>e.dataset.comp==='demo-window');const yaw=+el('yaw').value;t(1,'pointerdown',100,100,windowHit);t(1,'pointermove',140,80);t(1,'pointerup',140,80);assert.notEqual(+el('yaw').value,yaw);assert.equal(stored['thermoplan-project-v1'],initial);
let before=v(el('iso'));t(1,'pointerdown',100,100);t(2,'pointerdown',200,100);t(2,'pointermove',260,100);t(1,'pointerup',100,100);t(2,'pointerup',260,100);assert.ok(v(el('iso'))[2]<before[2]);
const diagram=el('plan'),hit=diagram.children.find(e=>e.dataset.wall==='n0');before=v(diagram);t(1,'pointerdown',100,100,hit,diagram);t(1,'pointermove',130,120,null,diagram);t(1,'pointerup',130,120,null,diagram);assert.ok(v(diagram)[0]<before[0]);assert.equal(stored['thermoplan-project-v1'],initial);assert.equal(el('undo').disabled,true);
console.log('PASS D29: seven presets, physical compass directions, independent side, safe keyboard focus, sidebars, single-touch orbit, pinch and plan pan without edits.');
const C=vm.runInContext('Core',ctx),m=C.initial(),r=m.rooms[0],w=C.geometry(r).walls.find(w=>w.id==='n0'),vent=C.addComponent(m,'ventilation',r,w,.4),win=m.components[0];vent.ventStatus='fan.demo';win.contactSensor='binary_sensor.demo';const live={components:{[vent.id]:{status:'valid',running:true,direction:'supply'},[win.id]:{status:'valid',open:true}}};
let hidden=false;for(let yaw=-Math.PI;yaw<=Math.PI;yaw+=.15){const body=C.isoSVG(m,C.calc(m),{room:r.id},{yaw,pitch:.6,cut:false,live}).body;if(/<polygon mask="url\(#iso-component-[^"]+\)"[^>]*data-ventilation/.test(body))hidden=true;}assert.ok(hidden,'ventilation masked by actual projected foreground wall');console.log('PASS D29: interior ventilation obeys analytic foreground wall depth.');
