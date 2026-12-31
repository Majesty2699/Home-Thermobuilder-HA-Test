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
const originalHtml=fs.readFileSync('index.html','utf8'),calcSignature="function calc(model,mode='design',live={},providedReferences=null){",html=originalHtml.replace(calcSignature,calcSignature+"globalThis.normAufrufe=(globalThis.normAufrufe??0)+(mode==='design'?1:0);");assert.notEqual(html,originalHtml);const markup=html.split('<script>')[0];all=parse(markup,null);const ctx={console,location:{protocol:'file:',hostname:''},document:{getElementById:id=>elements.get(id)||null,querySelectorAll:q=>all.filter(x=>match(x,q)),addEventListener(){}},localStorage:{getItem:k=>stored[k]||null,setItem:(k,v)=>stored[k]=v},setTimeout:f=>f(),Math,JSON,Number,Array,Object,confirm:()=>true};vm.createContext(ctx);for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],ctx);
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);assert.ok(el('kpis').innerHTML.includes('12,00'));assert.ok(el('plan').innerHTML.includes('data-comp="demo-window"'));

const findRad=()=>el('plan').children.find(e=>e.dataset.comp==='demo-radiator');
let target=findRad();const vorAuswahl=ctx.normAufrufe;el('plan').emit('pointerdown',{target});el('plan').emit('pointerup',{target:el('plan')});assert.equal(ctx.normAufrufe,vorAuswahl,'Heizkörperauswahl berechnet Norm nicht erneut');el('mode').value='sim';el('mode').emit('change');const vorSim=ctx.normAufrufe;el('plan').emit('pointerdown',{target:findRad()});el('plan').emit('pointerup',{target:el('plan')});assert.equal(ctx.normAufrufe,vorSim,'Simulation wiederverwendet Normergebnis');el('mode').value='design';el('mode').emit('change');
assert.ok(!el('inspector').innerHTML.includes('Badheizkörper-Referenz'));
el('rad-kind').value='22';el('rad-kind').emit('change');assert.ok(el('inspector').innerHTML.includes('Heizkörper-Referenz · Typ 22'));assert.ok(!el('inspector').innerHTML.includes('id="rad-bath-catalog"'));el('rad-catalog').value='22';el('rad-catalog').emit('change');el('rad-apply-catalog').click();
const readRad=()=>read().components.find(c=>c.id==='demo-radiator');
assert.equal(readRad().qn,1709);assert.equal(readRad().n,1.336);
el('rad-fan-enabled').checked=true;el('rad-fan-enabled').emit('change');
el('rad-fan-q').value='300';el('rad-fan-q').emit('change');
el('rad-fan-source').value='Synthetic fixture';el('rad-fan-source').emit('change');
assert.equal(readRad().fanCurve.extraQN,300);assert.equal(readRad().fanCurve.enabled,true);
assert.ok(el('inspector').innerHTML.includes('Hydraulischer Abgleich'));
el('flow').value='75';el('flow').emit('change');el('return').value='65';el('return').emit('change');
assert.ok(el('inspector').innerHTML.includes('Zielvolumenstrom'));
el('rad-valve').value='Synthetic fixture, 2K';el('rad-valve').emit('change');
el('rad-dp').value='10';el('rad-dp').emit('change');
el('rad-kv-curve').value='1; 0.1\n2; 0.4';el('rad-store-curve').click();
assert.equal(readRad().hydraulic.curve.length,2);
assert.ok(el('inspector').innerHTML.includes('Voreinstellung 2'));
const old=JSON.stringify(read());
el('rad-kv-curve').value='1; 0.1\n1; 0.4';el('rad-store-curve').click();assert.equal(JSON.stringify(read()),old);
el('heater-curve-toggle').click();assert.ok(el('settings').innerHTML.includes('Außen- / Vorlauf- / Rücklauf-Kennlinie'));
el('curve-outside').value='-15';el('curve-outside').emit('change');assert.ok(el('settings').innerHTML.includes('-15,0'));
assert.equal(JSON.stringify(read()),old);
el('heater-curve-toggle').click();assert.ok(!el('settings').innerHTML.includes('Maximaler Vorlauf'));
console.log('PASS B17–B19 generated-HTML controls: reference, fan, valve, invalid rollback, curve session controls.');

el('rad-valve-mode').value='flow';el('rad-valve-mode').emit('change');el('rad-eclipse').click();
assert.equal(readRad().hydraulic.mode,'flow');assert.equal(readRad().hydraulic.dpKPa,null);assert.equal(readRad().hydraulic.curve.length,15);
assert.ok(el('inspector').innerHTML.includes('Druck nicht eingetragen'));
el('rad-dp').value='15';el('rad-dp').emit('change');assert.ok(el('inspector').innerHTML.includes('Voreinstellung 10'));
el('rad-dp').value='70';el('rad-dp').emit('change');assert.ok(el('inspector').innerHTML.includes('bei diesem Druck zulässiger'));
el('rad-valve-mode').value='kv';el('rad-valve-mode').emit('change');assert.equal(readRad().hydraulic.mode,'kv');assert.equal(readRad().hydraulic.curve.length,0);assert.equal(readRad().hydraulic.dpKPa,null);
console.log('PASS Eclipse reference UI, missing and out-of-range pressure, explicit mode switch.');
const beforeAQ=readRad();el('rad-valve-mode').value='flow';el('rad-valve-mode').emit('change');el('rad-oventrop-aq').click();assert.equal(readRad().hydraulic.mode,'flow');assert.equal(readRad().hydraulic.curve.length,17);assert.equal(readRad().hydraulic.dpKPa,null);assert.equal(readRad().qn,beforeAQ.qn);assert.equal(readRad().width,beforeAQ.width);
assert.ok(el('inspector').innerHTML.includes('Druck nicht eingetragen'));el('rad-dp').value='10';el('rad-dp').emit('change');assert.ok(el('inspector').innerHTML.includes('Voreinstellung 10'));
el('rad-dp').value='61';el('rad-dp').emit('change');assert.ok(el('inspector').innerHTML.includes('bei diesem Druck zulässiger'));
el('rad-valve-mode').value='kv';el('rad-valve-mode').emit('change');assert.equal(readRad().hydraulic.curve.length,0);assert.equal(readRad().hydraulic.dpKPa,null);
console.log('PASS Oventrop AQ UI explicit reference, unchanged radiator geometry and nominal data, pressure verification and limit.');

el('rad-dp').value='12';el('rad-dp').emit('change');
el('rad-valve-catalog').value='av6-1.5k';el('rad-apply-valve-catalog').click();
assert.equal(readRad().hydraulic.valve,'Oventrop AV 6 (1,5 K)');
assert.equal(readRad().hydraulic.dpKPa,12);
assert.equal(readRad().hydraulic.curve[3][1],.370);
assert.ok(el('inspector').innerHTML.includes('Hersteller-Kennlinie'));
el('rad-dp').value='60';el('rad-dp').emit('change');
assert.ok(el('inspector').innerHTML.includes('Außerhalb des empfohlenen Druckbereichs'));
el('rad-dp').value='101';el('rad-dp').emit('change');
assert.ok(el('inspector').innerHTML.includes('Hersteller-Grenze überschritten'));
assert.ok(!el('inspector').innerHTML.includes('Voreinstellung 2'));
el('rad-valve-catalog').value='v-exact-ii-2k';el('rad-apply-valve-catalog').click();
assert.equal(readRad().hydraulic.dpKPa,101);
assert.equal(readRad().hydraulic.curve[7][1],.670);
console.log('PASS selectable manufacturer catalog, pressure preserved, correct warnings, changing model.');

// Selecting a type changes only certified catalog depth, retains actual wall gap and requires revalidation of nominal data.
const vorher=readRad(),wandabstand=(vorher.visualWallOffset??.1)-(vorher.visualDepth??.13)/2;
el('rad-kind').value='33';el('rad-kind').emit('change');assert.equal(readRad().radiatorKind,'33');assert.equal(readRad().visualDepth,.152);assert.ok(Math.abs(readRad().visualWallOffset-.152/2-Math.max(0,wandabstand))<1e-8);assert.equal(readRad().radiatorNominalConfirmed,vorher.radiatorNominalConfirmed);assert.deepEqual(readRad().radiatorReference,vorher.radiatorReference);assert.ok(el('inspector').innerHTML.includes('Bauart oder Maße weichen'));assert.equal(readRad().qn,vorher.qn);
el('rad-kind').value='22';el('rad-kind').emit('change');assert.equal(readRad().visualDepth,.102);assert.equal(el('rad-depth').value,'0.102');
el('rad-depth').value='105 mm';el('rad-depth').emit('change');assert.equal(readRad().visualDepth,.105);
el('rad-kind').value='bath';el('rad-kind').emit('change');assert.equal(readRad().visualDepth,.105);assert.equal(readRad().radiatorKind,'bath');console.log('PASS automatic exact type depth, manual override and bath radiator retains measured depth.');

el('cwidth').value='500 mm';el('cwidth').emit('change');el('cheight').value='1222 mm';el('cheight').emit('change');assert.equal(readRad().width,.5);assert.equal(readRad().height,1.222);const vorBad=readRad();el('rad-bath-catalog').value='flores2025';assert.equal(readRad().qn,vorBad.qn);el('rad-apply-bath-catalog').click();assert.equal(readRad().qn,581);assert.equal(readRad().n,1.3115);assert.equal(readRad().visualDepth,vorBad.visualDepth);assert.equal(readRad().confirmed,vorBad.confirmed);assert.equal(readRad().badheizkoerperReferenz.type,'flores2025');el('rad-bath-depth-series').value='flores2025';el('rad-bath-depth-apply').click();assert.equal(readRad().visualDepth,.03);assert.equal(readRad().qn,581);console.log('PASS bath catalog actual layout control applies exact total QN, exponent and depth only explicitly');
