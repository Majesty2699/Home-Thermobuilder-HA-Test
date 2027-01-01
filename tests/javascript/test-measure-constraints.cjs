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
const el=id=>elements.get(id),read=()=>JSON.parse(stored['thermoplan-project-v1']);assert.ok(el('kpis').innerHTML.includes('12,00'));assert.ok(el('plan').innerHTML.includes('data-comp="demo-window"'));

let C=vm.runInContext('Core',ctx);
const clone=o=>JSON.parse(JSON.stringify(o));
const fixture=()=>C.initial();
const wallOf=(r,id)=>C.geometry(r).walls.find(w=>w.id===id);
const apply=(m,n)=>{assert.equal(n.ok,true,n.reason);for(const v of [n,...(n.neighbors??[])]){const r=m.rooms.find(x=>x.id===v.rid);if(v.rects!==undefined)r.rects=v.rects;if(v.points!==undefined)r.points=v.points;r.walls=v.walls;for(const c of v.components??[])Object.assign(m.components.find(x=>x.id===c.id),{wall:c.wall,offset:c.offset});}};
let m=fixture(),r=m.rooms[0],w=wallOf(r,'n0');
let n=C.resizeWall(m,r.id,w.id,4.5,'start',false);assert.equal(n.ok,true,n.reason);apply(m,n);let resized=wallOf(r,n.selectedWid);assert.equal(resized.len,4.5);assert.equal(resized.a[0],0);assert.equal(resized.b[0],4.5);
m=fixture();r=m.rooms[0];w=wallOf(r,'n0');n=C.resizeWall(m,r.id,w.id,4.6,'end',false);assert.equal(n.ok,true,n.reason);apply(m,n);resized=wallOf(r,n.selectedWid);assert.equal(resized.len,4.6);assert.equal(resized.a[0],-.6);assert.equal(resized.b[0],4);
console.log('PASS exact wall dimensions, fixed start and end, component offsets retained.');

m=fixture();r=m.rooms[0];w=wallOf(r,'n0');C.setWallConstraint(m,r,w,'length',true);
assert.equal(r.walls.n0.constraints.length,4);let before=JSON.stringify(m);n=C.moveWall(m,r.id,'e0',.25,false);assert.equal(n.ok,false);assert.match(n.reason,/Maßkonflikt/);assert.equal(JSON.stringify(m),before);
n=C.resizeWall(m,r.id,'n0',4.5,'start',false);assert.equal(n.ok,false);assert.match(n.reason,/Maßkonflikt/);
C.setWallConstraint(m,r,w,'length',false);assert.equal(C.resizeWall(m,r.id,'n0',4.5,'start',false).ok,true);
C.setWallConstraint(m,r,w,'thickness',true);let thick=r.walls.n0.thickness;r.walls.n0.thickness=thick+.01;assert.throws(()=>C.assertConstraints(m),/Wandstärke/);r.walls.n0.thickness=thick;
C.setWallConstraint(m,r,w,'angle',true);assert.equal(r.walls.n0.constraints.angle,0);r.walls.n0.constraints.angle=90;assert.throws(()=>C.assertConstraints(m),/Wandwinkel/);r.walls.n0.constraints.angle=0;C.assertConstraints(m);
assert.throws(()=>{const broken=clone(m);broken.rooms[0].walls.n0.constraints={length:-1};C.assertConstraints(broken)},/Sperrwert/);
console.log('PASS wall length/angle/thickness locks and conflict guards.');

m=fixture();let c=m.components[0];C.setComponentConstraint(m,c,'end',true);assert.equal(c.distanceConstraints.end,1.4);
n=C.moveWall(m,'demo','e0',.2,false);assert.equal(n.ok,false);assert.match(n.reason,/Wandende/);
C.setComponentConstraint(m,c,'end',false);C.setComponentConstraint(m,c,'start',true);c.offset+=.2;assert.throws(()=>C.assertConstraints(m),/Wandanfang/);c.offset-=.2;
C.setComponentConstraint(m,c,'width',true);c.width+=.1;assert.throws(()=>C.assertConstraints(m),/Bauteilbreite/);c.width-=.1;C.assertConstraints(m);
assert.match(C.planSVG(m,C.calc(m),{room:'demo',component:c.id}).body,/🔒/);
console.log('PASS independent opening-distance constraints, component width lock and lock indicator.');

const plan=el('plan'),hit=plan.children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='n0'&&!e.dataset.comp);assert.ok(hit);plan.emit('click',{target:hit});
assert.ok(el('wlength'));assert.ok(el('adjlength0'));assert.ok(el('lock-w-length'));el('wanchor').value='start';el('wlength').value='4.4';el('wlength').emit('change');assert.equal(read().rooms[0].rects[0][2],4.4);
let lock=el('lock-w-length');lock.checked=true;lock.emit('change');assert.equal(read().rooms[0].walls.n0.constraints.length,4.4);
el('wanchor').value='start';el('wlength').value='4.6';el('wlength').emit('change');assert.equal(read().rooms[0].rects[0][2],4.4);assert.match(el('status').textContent,/Maßkonflikt/);
lock=el('lock-w-length');lock.checked=false;lock.emit('change');assert.equal(read().rooms[0].walls.n0.constraints,undefined);
let opening=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('click',{target:opening});
let cLock=el('lock-c-start');assert.ok(cLock);cLock.checked=true;cLock.emit('change');
el('coffset').value='1.3';el('coffset').emit('change');assert.equal(read().components[0].offset,1.4);assert.match(el('status').textContent,/Maßkonflikt/);
console.log('PASS live inspector target input, wall lock checkbox, blocked numeric edit, opening lock checkbox.');

// A previously recorded geometry change must not bypass the global lock via undo.
let wallTarget=el('plan').children.find(e=>e.dataset.room==='demo'&&e.dataset.wall==='n0'&&!e.dataset.comp);el('plan').emit('click',{target:wallTarget});el('wanchor').value='start';el('wlength').value='4.5';el('wlength').emit('change');assert.equal(read().rooms[0].rects[0][2],4.5);
el('geometry-lock').checked=true;el('geometry-lock').emit('change');el('undo').click();assert.equal(read().rooms[0].rects[0][2],4.5);assert.match(el('status').textContent,/Grundriss gesperrt/);assert.equal(read().geometryLocked,true);
el('geometry-lock').checked=false;el('geometry-lock').emit('change');el('undo').click();assert.equal(read().rooms[0].rects[0][2],4.4);assert.equal(read().geometryLocked,undefined);
console.log('PASS locked geometry history cannot bypass global lock; unlock restores normal undo.');

const VorschauCore=vm.runInNewContext(fs.readFileSync('core.js','utf8')+';Core'),Vorschau=vm.runInNewContext(fs.readFileSync('src/fachlogik/massketten-vorschau.js','utf8')+';MasskettenVorschau');{const before=VorschauCore.initial(),first=before.rooms[0];first.rects=[[0,0,4,3]];const other=JSON.parse(JSON.stringify(first));other.id='neutral-adjacent';other.name='Neutral adjacent';other.rects=[[4,0,3,3]];other.confirmed=true;before.rooms.push(other);const candidate=JSON.parse(JSON.stringify(before));candidate.rooms[1].rects[0][3]=2;const original=JSON.stringify(before),plan=Vorschau.pruefen(before,candidate,VorschauCore);assert.equal(JSON.stringify(before),original);assert.ok(plan.bestaetigt.some(r=>r.id===other.id));assert.ok(plan.kontakte.some(c=>Math.abs(c.vorher.area-7.5)<1e-8&&Math.abs(c.nachher.area-5)<1e-8));assert.ok(plan.waende.length>0);assert.match(Vorschau.text(plan,before),/BESTÄTIGT.*Neutral adjacent/);}
console.log('PASS pure measure impact diff includes confirmed room, changed shared contact area and no original modifications');

const anwenden=vm.runInNewContext(fs.readFileSync('src/fachlogik/grundriss/wandbewegung-anwenden.js','utf8')+';uebernehmeWandbewegung');{const modell=VorschauCore.initial(),r=modell.rooms[0],components=modell.components.map(c=>({id:c.id,wall:c.wall,offset:c.offset})),entwurf={ok:true,rid:r.id,rects:[[0,0,4.2,3]],walls:r.walls,components},vorher=JSON.stringify(modell);assert.throws(()=>anwenden(modell,{...entwurf,neighbors:[{...entwurf,rid:'missing'}]}));assert.equal(JSON.stringify(modell),vorher);const result=anwenden(modell,entwurf);assert.equal(modell.rooms[0].rects[0][2],4.2);assert.equal(result.raeume[0],r.id);assert.equal(modell.rooms[0].confirmed,false);}
console.log('PASS isolated movement application validates all owners before mutation; explicit model and candidate contract');

// A deliberately selected nominal wall thickness has priority within 1 mm:
// fixed selected face, simultaneous opposite faces of a T connection, no
// lost contacts, no silent lock bypass, no input model mutations.
{
 const C=VorschauCore,m=C.initial();m.version=12;m.components=[];
 const a=C.freshRoom('Neutral A',0,0,4,6.2),b=C.freshRoom('Neutral B',4.199,0,3,3),c=C.freshRoom('Neutral C',4.199,3.2,3,3);
 a.id='a';b.id='b';c.id='c';m.rooms=[a,b,c];
 for(const r of m.rooms)for(const w of C.geometry(r).walls)r.walls[w.id]={u:1.5,boundary:'outside',neighborT:20,thickness:.2};
 a.walls.e0.thickness=.199;b.walls.w0.thickness=.199;c.walls.w0.thickness=.2;
 const clone=x=>JSON.parse(JSON.stringify(x)),alt=clone(m),raw=JSON.stringify(m),plan=C.wandnennmassKorrektur(m,'a','e0',.2);
 assert.ok(plan.ok,plan.reason);assert.equal(JSON.stringify(m),raw);assert.equal(plan.verschoben,2);const n=plan.kandidat;
 assert.deepEqual(clone(n.rooms[0].rects),clone(a.rects));assert.deepEqual(clone(n.rooms[1].rects),[[4.2,0,2.999,3]]);assert.deepEqual(clone(n.rooms[2].rects),[[4.2,3.2,2.999,3]]);
 assert.equal(n.rooms[0].walls.e0.thickness,.2);assert.equal(n.rooms[1].walls.w0.thickness,.2);assert.equal(n.rooms[2].walls.w0.thickness,.2);
 const w=C.geometry(n.rooms[0]).walls.find(w=>w.id==='e0');assert.ok(C.wallContacts(n,n.rooms[0],w).every(x=>Math.abs(x.gap-.2)<1e-8&&!x.thicknessConflict));assert.equal(C.wallContacts(n,n.rooms[0],w).length,2);
 const b2=n.rooms[1],south=C.geometry(b2).walls.find(w=>w.id==='s0');assert.ok(C.wallContacts(n,b2,south).some(x=>x.r.id==='c'&&Math.abs(x.gap-.2)<1e-8)); // T cross arm retained
 assert.ok(Vorschau.pruefen(m,n,C).betroffen.length>=3);
 for(const lock of [
  x=>x.geometryLocked=true,
  x=>x.rooms[1].review={geometry:true,objects:false,thermal:false},
  x=>x.rooms[1].walls.w0.constraints={thickness:.199},
  x=>x.rooms[1].walls.n0.constraints={length:3}
 ]){const x=clone(alt);lock(x);const before=JSON.stringify(x),p=C.wandnennmassKorrektur(x,'a','e0',.2);assert.ok(!p.ok,p.reason);assert.equal(JSON.stringify(x),before);}
 assert.ok(!C.wandnennmassKorrektur(m,'a','e0',.201).ok);
 const material=clone(alt),rho=.13+.13,u=Math.round(1/(rho+.199/2.3)*1e6)/1e6;
 for(const [rid,wid] of [['a','e0'],['b','w0'],['c','w0']])material.rooms.find(r=>r.id===rid).walls[wid].u=u;
 const pMat=material.rooms[1].walls.w0;pMat.uProvenance='derived';pMat.uThicknessLinked=true;pMat.uConstruction={kind:'wall',method:'layers',layers:[{name:'Neutral',cm:19.9,lambda:2.3}],ri:.13,re:.13,u};
 const priorMaterial=JSON.stringify(material),matResult=C.wandnennmassKorrektur(material,'a','e0',.2);
 assert.ok(!matResult.ok);assert.match(matResult.reason,/Material-U-Wert einseitig/);assert.equal(JSON.stringify(material),priorMaterial);

 // No geometry movement needed when actual gap is the nominal value and only
 // stored opposing thicknesses disagree by a millimetre.
 const rein=clone(n);rein.rooms[1].walls.w0.thickness=.199;const fix=C.wandnennmassKorrektur(rein,'a','e0',.2);assert.ok(fix.ok,fix.reason);assert.equal(fix.verschoben,0);assert.equal(fix.kandidat.rooms[1].walls.w0.thickness,.2);assert.deepEqual(clone(fix.kandidat.rooms.map(r=>r.rects)),clone(rein.rooms.map(r=>r.rects)));
 console.log('PASS explicit nominal thickness at T junction: two opposing faces corrected together by 1 mm, fixed anchor, all three contacts retained, larger deviations and locks rejected, read-only preview.');
 if(process.argv.includes('--nennmass-fixture'))process.stdout.write(JSON.stringify({vorher:m,kandidat:n}));
}
