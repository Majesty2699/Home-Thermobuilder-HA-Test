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

const C=vm.runInContext('Core',ctx);
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
{
 const m=C.initial(),r=m.rooms[0],c=m.components[0];c.width=2;c.height=1.5;c.offset=.8;c.sill=.7;
 const legacy=C.uw(c);assert.equal(legacy,1.3);Object.assign(c,{ug:1.1,uf:1.5,psi:.02});
 C.setWindowPanes(c,[{left:.1,bottom:.1,width:.85,height:1.3},{left:1.05,bottom:.1,width:.85,height:1.3,ug:.9,psi:.04}]);
 const d=C.windowBreakdown(c);close(d.Ag,2.21);close(d.Af,.79);close(d.length,8.6);close(d.hGlass,2.21);close(d.hFrame,1.185);close(d.hEdge,.258);close(C.uw(c),3.653/3);
 const old=JSON.stringify(c);assert.throws(()=>C.setWindowPanes(c,[...c.panes,c.panes[0]]),/überschneiden/);assert.equal(JSON.stringify(c),old);
 const w=C.geometry(r).walls.find(a=>a.id==='n0');let box=C.fitShutterAbove(m,c);close(box.offset,.8);close(box.width,2);close(box.sill,2.2);close(box.height,.3);assert.equal(box.groupId,c.groupId);assert.equal(C.fitShutterAbove(m,c).id,box.id);assert.equal(m.components.filter(a=>a.type==='shutter').length,1);
 C.setShutterThermal(box,{rMaterial:.33,rsi:.13,rse:.04});close(C.uw(box),2);
 const details=C.calc(m).rooms[0].details;close(details.find(a=>a.id==='n0').area,6.4);close(details.find(a=>a.id===box.id).q,36);close(details.find(a=>a.id===c.id).q,109.59);
 const before=JSON.stringify(m);r.h=2.4;const invalid=JSON.stringify(m);assert.throws(()=>C.fitShutterAbove(m,c),/passt nicht/);assert.equal(JSON.stringify(m),invalid);r.h=2.5;assert.equal(JSON.stringify(m),before);
 const copy=JSON.parse(JSON.stringify(c));copy.width=2.4;C.resizeWindowPanes(copy,c);close(copy.panes[0].left,.1);close(copy.width-copy.panes[1].left-copy.panes[1].width,.1);
 assert.throws(()=>C.setWindowFrame(c,{left:.1,right:.1,top:.1,bottom:.1}),/Mehrscheiben/);
 C.disableWindowPanes(c);close(C.uw(c),3.653/3);assert.ok(!c.panes);
 C.disableShutterThermal(box);close(box.u,2);assert.ok(!box.shutterThermal);
 console.log('PASS B12/B13: exact area/frame/glass edge conductance, overlap rejection, resizing, box fits and subtracts wall area once, manual fallback retains calculated U.');
}
{
 const m=C.initial(),c=m.components[0];C.enableWindowPanes(c);C.splitWindowPane(c,0,'x',.06);assert.equal(c.panes.length,2);
 C.splitWindowPane(c,1,'z',.08);assert.equal(c.panes.length,3);
 const view=C.isoSVG(m,C.calc(m),{room:'demo',wall:'n0',component:c.id},{yaw:-.65,pitch:.1,focus:{room:'demo',wall:'n0',component:c.id}});
 assert.ok(view.body.includes('data-pane="0"')&&view.body.includes('data-pane="2"'));
 const T=vm.runInContext(fs.readFileSync('templates.js','utf8')+';TemplateTools',ctx),template=T.captureComponent(c);
 if(template){const own=T.createComponent(m,template,'demo','s0',true);close(own.panes[0].left,c.width-c.panes[0].left-c.panes[0].width);}
 console.log('PASS B12: real split profile geometry and individual glass faces in the 3D view.');
}
{
 const target=el('plan').children.find(e=>e.dataset.comp==='demo-window');el('plan').emit('click',{target});
 assert.ok(el('pane-enable'));el('pane-enable').click();assert.ok(el('pane-x-0'));el('pane-x-0').click();
 assert.equal(read().components[0].panes.length,2);assert.ok(el('inspector').innerHTML.includes('Glas 2'));
 el('pane-1-ug').value='.9';el('pane-1-ug').emit('change');close(read().components[0].panes[1].ug,.9);
 el('pane-1-psi').value='.04';el('pane-1-psi').emit('change');close(read().components[0].panes[1].psi,.04);
 assert.ok(el('iso').innerHTML.includes('data-pane="1"'));el('shutter-fit').click();
 const saved=read(),box=saved.components.find(c=>c.type==='shutter');assert.ok(box);assert.equal(box.groupId,saved.components[0].groupId);
 el('shutter-enable').click();assert.ok(read().components.find(c=>c.type==='shutter').shutterThermal);
 el('shutter-r').value='.33';el('shutter-r').emit('change');close(read().components.find(c=>c.type==='shutter').shutterThermal.rMaterial,.33);
 assert.ok(el('inspector').innerHTML.includes('U = 1 /'));
 console.log('PASS B12/B13: actual generated HTML inspector events save pane geometry, pane U, add/link box and thermal resistance.');
}

{
 const m=C.initial(),r=m.rooms[0],win=m.components[0],box=C.fitShutterAbove(m,win);
 box.u=2;const old=JSON.stringify(m),before=C.calc(m).rooms[0].details.find(d=>d.id===box.id).q,windowArea=win.width*win.height;
 assert.equal(C.requiredProjectVersion(m),1);
 for(const variant of ['aufsatz','sturz']){
  C.setShutterVariant(m,box,variant);assert.equal(m.version,5);assert.equal(C.requiredProjectVersion(m),5);assert.equal(box.u,2);
  const rows=C.calc(m).rooms[0].details;close(rows.find(d=>d.id===box.id).q,before);close(rows.find(d=>d.id==='n0').area,r.h*4-windowArea-box.width*box.height);
  const faces=[];C.isoSVG(m,C.calc(m),{room:r.id,wall:'n0',component:box.id},{yaw:-.65,pitch:.1,outside:true,focus:{room:r.id,wall:'n0',component:box.id},onSurface:a=>faces.push(a)});
  const coords=faces.filter(a=>a.attrs.includes('data-shutter-variant="'+variant+'"')).flatMap(a=>a.points);
  assert.equal(coords.length,24);assert.ok(Math.min(...coords.map(p=>p[1]))<-.29);
  assert.equal(Math.max(...coords.map(p=>p[1]))>0,variant==='aufsatz');
 }
 C.setShutterVariant(m,box,'vorbau');box.shutterDepth=.25;
 // A facade box can cover part of the window in projection without becoming part of its heat path.
 box.sill=win.sill+win.height-.1;C.assertComponentEdits(m,JSON.parse(old),[box.id]);
 const thermal=C.calc(m).rooms[0].details;assert.equal(thermal.find(d=>d.id===box.id),undefined);close(thermal.find(d=>d.id==='n0').area,r.h*4-windowArea);
 const noBox=JSON.parse(JSON.stringify(m));noBox.components=noBox.components.filter(c=>c.id!==box.id);close(C.calc(m).total,C.calc(noBox).total);
 const faces=[];C.isoSVG(m,C.calc(m),{room:r.id,wall:'n0',component:box.id},{outside:true,focus:{room:r.id,wall:'n0',component:box.id},onSurface:a=>faces.push(a)});
 const p=faces.filter(a=>a.attrs.includes('data-shutter-variant="vorbau"')).flatMap(a=>a.points);assert.equal(p.length,24);assert.ok(Math.max(...p.map(a=>a[1]))<-.3);assert.ok(Math.min(...p.map(a=>a[1]))<-.54);
 const prior=JSON.stringify(m);assert.throws(()=>C.setShutterVariant(m,box,'sturz'),/überlappen/);assert.equal(JSON.stringify(m),prior);
 for(const bad of [{...box,shutterVariant:'bad'},{...box,shutterDepth:0},{...box,shutterDepth:true},{...box,shutterVariant:'sturz'},{...win,shutterVariant:'vorbau'}])assert.throws(()=>C.validateOpeningThermal(bad));
 // Insulation patch and shared wall are both unaffected by an external add-on.
 r.walls.n0={u:.76,boundary:'outside',neighborT:20,patches:[{name:'Neutral',x:.5,y:.5,width:2,height:1.9,u:.22}]};noBox.rooms[0].walls.n0=JSON.parse(JSON.stringify(r.walls.n0));close(C.calc(m).total,C.calc(noBox).total);
 delete r.walls.n0;delete noBox.rooms[0].walls.n0;const adj=C.freshRoom('Neutral neighbor',0,-3,4,3);m.rooms.push(adj);noBox.rooms.push(JSON.parse(JSON.stringify(adj)));close(C.calc(m).total,C.calc(noBox).total);
 const T=vm.runInContext('TemplateTools',ctx),t=T.captureComponent(box);assert.equal(t.component.shutterVariant,'vorbau');assert.equal(t.component.shutterDepth,.25);
 const cache={},storage={getItem:k=>cache[k]??null,setItem:(k,v)=>cache[k]=v};T.writeTemplates(storage,[{id:'one',name:'Neutral',...t},{id:'two',name:'Legacy',...T.captureComponent(win)}]);assert.equal(JSON.parse(cache['thermobuilder-templates-v1']).length,1);assert.equal(JSON.parse(cache['thermobuilder-templates-v5']).length,1);assert.equal(T.readTemplates(storage).length,2);
 console.log('PASS B6: three intentional mounting planes, format 5 opt-in, legacy U preserved, no double count over opening/patch/shared wall, safe templates.');
}
{
 const before=JSON.stringify(read()),legacy=read();assert.equal(legacy.version,4);
 assert.ok(el('shutter-variant'));el('shutter-variant').value='vorbau';el('shutter-variant').emit('change');assert.equal(read().version,5);assert.equal(read().components.find(c=>c.type==='shutter').shutterVariant,'vorbau');assert.equal(stored['thermoplan-project-v1-vor-format5'],before);assert.equal(el('migration-backup5').hidden,false);assert.equal(el('cu'),undefined);assert.ok(el('inspector').innerHTML.includes('kein Wandabzug'));
 el('shutter-depth').value='.24';el('shutter-depth').emit('change');close(read().components.find(c=>c.type==='shutter').shutterDepth,.24);assert.ok(el('plan').innerHTML.includes('data-shutter-variant="vorbau"'));
 el('shutter-variant').value='sturz';el('shutter-variant').emit('change');assert.equal(read().components.find(c=>c.type==='shutter').shutterVariant,'sturz');assert.equal(read().components.find(c=>c.type==='shutter').shutterDepth,undefined);assert.ok(el('shutter-r'));assert.ok(el('inspector').innerHTML.includes('U = 1 /'));
 console.log('PASS B6 actual inspector handler, v5 backup, disabled external heat inputs, stored mounting depth and retained thermal parameters.');
}
(async()=>{
 const m=C.initial();m.geometryOnly=true;const res=C.calc(m);assert.equal(res.total,null);for(const r of res.rooms){assert.equal(r.load,null);assert.equal(r.power,null);assert.ok(r.details.every(d=>d.q===null&&d.u===null));}
 const f=el('file');await f.onchange({target:{files:[{size:JSON.stringify(m).length,text:async()=>JSON.stringify(m)}],value:''}});assert.equal(read().geometryOnly,true);assert.equal(el('geometry-only-warning').hidden,false);assert.equal(el('heat').disabled,true);assert.equal(el('arrows').disabled,true);assert.equal(el('csv').disabled,true);assert.equal(el('xlsx').disabled,true);assert.equal(el('pdf').disabled,true);assert.ok(el('kpis').innerHTML.includes('– W'));assert.ok(!el('kpis').innerHTML.includes('0 W'));
 console.log('PASS geometry-only actual load event prevents fake thermal totals and export; project still editable.');
})().catch(err=>{console.error(err);process.exitCode=1;});
