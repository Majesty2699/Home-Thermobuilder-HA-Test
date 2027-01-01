/* Neutral C23 regressions: physically directed, calculated heat-stream overlays. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+';globalThis.C=Core;',context);const C=context.C;
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
const room=(id,x,y,w,h,temp=20)=>({...C.freshRoom(id,x,y,w,h),id,temp,actual:temp,air:0,ceilU:0,floorU:0,confirmed:true});
const model=(rs,components=[])=>({...C.initial(),rooms:rs,components}),deltas=a=>a.to.map((v,i)=>v-a.from[i]);
let a=room('a',0,0,4,4,20),b=room('b',4,1,3,2,16),door={id:'door',room:'b',wall:'w0',type:'door',offset:.5,width:1,height:2,sill:0,u:2,confirmed:true};
let m=model([a,b],[door]),result=C.calc(m);
const sharedFrom=(arrows,room)=>arrows.filter(x=>x.room===room&&x.wall===(room==='a'?'e0':'w0')&&(x.component==='door'||Math.abs(x.q)===12));
let streams=C.heatFlowArrows(m,result,{room:'a'}),shared=streams.filter(x=>x.room==='a'&&x.wall==='e0'&&x.component==='door');
assert.equal(shared.length,1);close(shared[0].q,16);assert.ok(deltas(shared[0])[0]>0);assert.equal(streams.filter(x=>x.component==='door').length,1);
let wall=streams.find(x=>x.room==='a'&&x.wall==='e0'&&Math.abs(x.q-12)<1e-8);assert.ok(wall);assert.ok(deltas(wall)[0]>0);
streams=C.heatFlowArrows(m,result,{room:'b'});shared=streams.filter(x=>x.room==='b'&&x.wall==='w0');assert.equal(shared.length,2);assert.ok(shared.every(x=>x.q<0&&deltas(x)[0]>0));assert.equal(streams.filter(x=>x.component==='door').length,1);
console.log('PASS shared partial wall and mirrored opening drawn once; signed gain/loss and physical arrow direction invariant under room selection.');

a=room('warm',0,0,4,3,20);a.ceilU=1;a.ceilT=10;a.floorU=1;a.floorT=25;m=model([a]);m.outside=28;
result=C.calc(m);streams=C.heatFlowArrows(m,result);const north=streams.find(x=>x.wall==='n0'),ceil=streams.find(x=>x.kind==='ceil'),floor=streams.find(x=>x.kind==='floor');
assert.ok(north.q<0&&deltas(north)[1]>0);close(ceil.q,120);assert.ok(deltas(ceil)[2]>0);close(floor.q,-60);assert.ok(floor.from[2]<0&&floor.to[2]>0);assert.ok(ceil.qLabel.includes('120 W')&&floor.qLabel.includes('60 W'));
assert.ok(!C.planSVG(m,result).body.includes('data-heat-arrow'));const plan=C.planSVG(m,result,{}, {arrows:true,heat:false}).body;
assert.ok(plan.includes('data-heat-streams="modeled"'));assert.ok(plan.includes('data-heat-arrow="ceil"')&&plan.includes('data-heat-arrow="floor"'));assert.ok(plan.includes('keine Messung'));assert.ok(plan.includes('Decke +120 W'));assert.ok(plan.includes('Boden \u221260 W'));
console.log('PASS outdoor gain, ceiling loss and floor gain; independent optional plan overlay and modeled W labels.');

result=C.calc(m,'live',{temps:{warm:20},outside:null});streams=C.heatFlowArrows(m,result);assert.ok(streams.length>0&&streams.every(x=>['ceil','floor'].includes(x.kind)));
result=C.calc(m,'live',{temps:{},outside:5});assert.equal(C.heatFlowArrows(m,result).length,0);
result=C.calc(m);for(const pitch of [.06,.63,Math.PI/2])for(const yaw of [-.65,0,Math.PI/2]){
 const iso=C.isoSVG(m,result,{}, {arrows:true,yaw,pitch}).body,match=iso.match(/data-heat-arrow="ceil"[^>]+data-screen-from="([^"]+)" data-screen-to="([^"]+)"/);
 assert.ok(match);const from=match[1].split(',').map(Number),to=match[2].split(',').map(Number),a2=C.projectIso(m,yaw,pitch,ceil.from),b2=C.projectIso(m,yaw,pitch,ceil.to);
 for(let i=0;i<2;i++){close(from[i],a2[i],.001);close(to[i],b2[i],.001);}
 assert.ok(!iso.includes('NaN'));assert.ok(iso.includes('data-heat-streams="modeled"'));
 const focused=C.isoSVG(m,result,{room:'warm',wall:'n0'},{arrows:true,yaw,pitch,focus:{room:'warm',wall:'n0'}}).body;
 assert.ok(focused.includes('data-heat-wall="n0"'));assert.ok(!focused.includes('data-heat-arrow="ceil"'));assert.ok(!focused.includes('data-heat-wall="s0"'));
}
console.log('PASS unknown rows omitted, 3D projected arrows follow camera at elevation/oblique/zenith, focus excludes unrelated surfaces.');

a=room('mixed',0,0,4,3,20);a.walls.n0={u:1,boundary:'outside',neighborT:20,patches:[{x:0,y:0,width:1,height:1,u:.5,name:'Patch'}]};
const win={id:'window',room:'mixed',wall:'n0',type:'window',offset:1.3,width:1,height:1,sill:1,u:1.3,confirmed:true};m=model([a],[win]);m.outside=0;result=C.calc(m);
streams=C.heatFlowArrows(m,result);const patch=streams.find(x=>x.detail==='n0-patch-0'),opening=streams.find(x=>x.component==='window'),residual=streams.find(x=>x.detail==='n0');
assert.ok(patch&&opening&&residual);assert.ok(patch.anchor[0]<1&&patch.anchor[2]<1);assert.ok(opening.anchor[0]>1.3&&opening.anchor[0]<2.3&&opening.anchor[2]>1&&opening.anchor[2]<2);
assert.ok(!(residual.anchor[0]>1.3&&residual.anchor[0]<2.3&&residual.anchor[2]>1&&residual.anchor[2]<2));close(patch.q,10);close(opening.q,26);
const triangle={...room('diagonal',0,0,4,3),points:[[0,0],[4,0],[2,3]]};delete triangle.rects;m=model([triangle]);m.outside=0;streams=C.heatFlowArrows(m,C.calc(m));const diag=streams.find(x=>Math.abs(x.normal[0])>0.1&&Math.abs(x.normal[1])>0.1);
assert.ok(diag&&diag.q>0);const v=deltas(diag);assert.ok(v[0]*diag.normal[0]+v[1]*diag.normal[1]>0);close(v[0]*diag.normal[1]-v[1]*diag.normal[0],0);
console.log('PASS partial wall and opening anchor on the corresponding surface, diagonal wall arrow follows exact normal.');

// A full facade opening has no residual wall, but the opening heat loss is nonzero.
const facade=room('facade',0,0,4,3,20);facade.walls.n0={u:1.6,boundary:'outside',neighborT:20};
const full={id:'full',room:facade.id,wall:'n0',type:'window',offset:0,width:4,height:facade.h,sill:0,u:0,ug:1.6,uf:3,psi:.04,confirmed:true};
C.setWindowPanes(full,[{left:.1,bottom:.1,width:3.8,height:facade.h-.2}]);
let front=model([facade],[full]);front.outside=0;let balance=C.calc(front),rows=balance.rooms[0].details;
close(rows.find(d=>d.id==='n0').area,0);close(rows.find(d=>d.id==='n0').q,0);close(rows.find(d=>d.id==='full').q,C.uw(full)*4*facade.h*20);assert.ok(rows.find(d=>d.id==='full').q>0);
const labels=(m,r,wall)=>[C.planSVG(m,r,{room:m.rooms[0].id}, {heat:true}).body,C.isoSVG(m,r,{room:m.rooms[0].id,wall},{heat:true,yaw:0,pitch:.1,focus:{room:m.rooms[0].id,wall}}).body].map(html=>html.match(new RegExp('data-thermal-wall-label="'+wall+'"[^>]*>([^<]+)<'))?.[1]);
for(const label of labels(front,balance,'n0')){assert.equal(label,'Fenster '+C.fmt(rows.find(d=>d.id==='full').q,0)+' W');assert.ok(!label.includes('Wand'));}
// Partial wall: each opening is deducted once and keeps its independent U.
const partial={...full,id:'partial',width:1,height:1,sill:1,offset:.2,u:1.4};delete partial.panes;
const door2={id:'door2',room:facade.id,wall:'n0',type:'door',offset:2,width:1,height:2,sill:0,u:2,confirmed:true};front=model([facade],[partial,door2]);front.outside=0;balance=C.calc(front);rows=balance.rooms[0].details;close(rows.find(d=>d.id==='n0').area,7);close(rows.find(d=>d.id==='n0').q,224);close(rows.find(d=>d.id==='partial').q,28);close(rows.find(d=>d.id==='door2').q,80);
for(const label of labels(front,balance,'n0'))assert.equal(label,'Wand 224 W · Fenster 28 W · Tür 80 W');
front.outside=25;balance=C.calc(front);for(const label of labels(front,balance,'n0'))assert.equal(label,'Wand -56 W · Fenster -7 W · Tür -20 W');
front.geometryOnly=true;balance=C.calc(front);assert.deepEqual(labels(front,balance,'n0'),[undefined,undefined]);
const narrow=room('narrow',0,0,.7,3,20),tinyDoor={id:'tiny',room:'narrow',wall:'n0',type:'door',offset:0,width:.7,height:2,sill:0,u:2,confirmed:true};narrow.walls.n0={u:1,boundary:'outside',neighborT:20};front=model([narrow],[tinyDoor]);front.outside=0;balance=C.calc(front);for(const label of labels(front,balance,'n0'))assert.equal(label,'Wand 7 W · Tür 56 W');
// A door belonging to the other room is still labelled exactly once in the selected room balance.
const aa=room('aa',0,0,4,4,20),bb=room('bb',4,1,3,2,16),sharedDoor={...door,room:'bb'};front=model([aa,bb],[sharedDoor]);balance=C.calc(front);const matching=labels(front,balance,'e0');for(const label of matching){assert.ok(label.includes('Tür 16 W'));assert.equal(label.split('Tür').length,2);}
console.log('PASS full facade and partial wall with window and door: exact area deduction, effective detailed U, separate 2D/3D labels, negative heat gain and unreleased suppression.');

const warmraum=room('warm_balance',0,0,2,2,24),kaltraum=room('cold_balance',2,0,2,2,20);
for(const raum of [warmraum,kaltraum])for(const wand of C.geometry(raum).walls)raum.walls[wand.id]={u:1,boundary:'adiabatic',neighborT:20};
warmraum.walls.e0.boundary=kaltraum.id;kaltraum.walls.w0.boundary=warmraum.id;
const nurInnenwand=model([warmraum,kaltraum]),innereBilanz=C.calc(nurInnenwand);
close(innereBilanz.rooms[0].total,20);close(innereBilanz.rooms[1].total,-20);close(innereBilanz.total,20);close(innereBilanz.netTotal,0);
const waermeAus=C.heatFlowArrows(nurInnenwand,innereBilanz,{room:warmraum.id})[0],waermeEin=C.heatFlowArrows(nurInnenwand,innereBilanz,{room:kaltraum.id})[0];
close(waermeAus.q,-waermeEin.q);assert.ok(deltas(waermeAus)[0]>0&&deltas(waermeEin)[0]>0);
assert.equal(C.calc(nurInnenwand,'live',{temps:{warm_balance:24},outside:0}).netTotal,null);
console.log('PASS signed building net cancels internal gains/losses, distinct nonnegative heating demand, same physical arrow direction.');
// Summary uses each signed row once, never clips a gain or silently treats missing as zero.
const balanceRoom=room('signed',0,0,4,3,20);balanceRoom.ceilU=1;balanceRoom.ceilT=10;balanceRoom.floorU=1;balanceRoom.floorT=25;
for(const w of C.geometry(balanceRoom).walls)balanceRoom.walls[w.id]={u:1,boundary:'adiabatic',neighborT:20};
balanceRoom.walls.n0={u:1,boundary:'outside',neighborT:20};const signedModel=model([balanceRoom]);signedModel.outside=0;
const signedRow=C.calc(signedModel).rooms[0],sum=signedRow.heatBalance;
close(sum.verlust,320);close(sum.gewinn,-60);close(sum.netto,260);close(sum.bedarf,260);
close(sum.gruppen.reduce((v,g)=>v+g.netto,0),signedRow.total);
assert.equal(sum.gruppen.find(g=>g.id==='air').netto,0);assert.equal(sum.gruppen.find(g=>g.id==='ceil').netto,120);assert.equal(sum.gruppen.find(g=>g.id==='floor').netto,-60);
const missing=C.calc(signedModel,'live',{temps:{signed:20},outside:null}).rooms[0].heatBalance;assert.equal(missing.netto,null);assert.equal(missing.verlust,null);assert.equal(missing.gewinn,null);assert(missing.fehlend>0);
assert.match(C.waermebilanzText(signedRow),/Netto: \+260,0 W/);assert.match(C.waermebilanzText(signedRow),/Boden: -60,0 W/);
console.log('PASS 200 W wall + 120 W ceiling − 60 W floor = 260 W net, ventilation 0 W, missing reference not treated as zero.');

// Dedicated heat-arrow SVG equals the exact suffix of the full scene. No face
// generation or extra projection masks are involved in this display adapter.
for(const [modell,berechnung] of [[m,C.calc(m)],[front,balance],[nurInnenwand,innereBilanz]]){
 for(const yaw of [-.65,0,Math.PI/2])for(const pitch of [.06,.63,Math.PI/2])for(const outside of [true,false]){
  const optionen={arrows:true,heatDetails:true,yaw,pitch,outside,cut:!outside},auswahl={room:modell.rooms[0].id},pfeile=[];
  const separat=C.isoWaermepfeileSVG(modell,berechnung,auswahl,{...optionen,onHeatArrow:pfeil=>pfeile.push(pfeil)});
  assert.ok(C.isoSVG(modell,berechnung,auswahl,optionen).body.endsWith(separat),'same serialized projection and accessible click metadata');
  assert.deepEqual(JSON.parse(JSON.stringify(pfeile)),JSON.parse(JSON.stringify(C.heatFlowArrows(modell,berechnung,auswahl,optionen))));
 }
 assert.equal(C.isoWaermepfeileSVG(modell,berechnung,{}, {arrows:false}),'');
}
console.log('PASS 54 focused/gain/loss 3D arrow variants; separate overlay exact byte suffix and physical arrows');

// A reviewed room may display estimated arrows without filling missing live readings or sums.
const ersatzModell=C.initial(),ersatzRaum=ersatzModell.rooms[0];ersatzModell.version=12;ersatzRaum.confirmed=true;ersatzRaum.review={geometry:true,objects:true,thermal:true};
for(const w of C.geometry(ersatzRaum).walls)C.setWallProperty(ersatzModell,ersatzRaum,w,'u',1);
for(const c of ersatzModell.components){c.confirmed=true;if(c.type==='radiator')c.radiatorNominalConfirmed=true;}
const norm=C.calc(ersatzModell),ohneAussen=C.calc(ersatzModell,'live',{temps:{demo:23},outside:null}),vorherLive=JSON.stringify(ohneAussen),ersatzWerte=C.waermestromSchaetzungen(ohneAussen,norm),ersatzOptionen={arrows:true,waermestromSchaetzungen:ersatzWerte};
assert.equal(ersatzWerte.size,5);const ersatzPfeile=C.heatFlowArrows(ersatzModell,ohneAussen,{},ersatzOptionen),aussenPfeil=ersatzPfeile.find(x=>x.detail==='e0'),echteDecke=ersatzPfeile.find(x=>x.kind==='ceil');close(aussenPfeil.q,7.5*33);assert.match(aussenPfeil.qLabel,/^~ /);assert.equal(aussenPfeil.quelle,'norm-ersatz');close(echteDecke.q,120);assert.equal(echteDecke.quelle,undefined);
for(const svg of [C.planSVG(ersatzModell,ohneAussen,{},ersatzOptionen),C.isoSVG(ersatzModell,ohneAussen,{},ersatzOptionen)]){assert.match(svg.body,/data-heat-source="norm-ersatz"/);assert.match(svg.body,/#f1bb3f/);assert.match(svg.body,/Norm-Ersatz für fehlende Temperatur/);}
const text=C.waermestromDetailText(ohneAussen,'demo','e0','Live',ersatzWerte);assert.match(text,/Norm-Ersatz für Gegentemperatur/);assert.match(text,/Unveränderte Live-Bilanz/);assert.match(text,/Netto: nicht verfügbar/);assert.equal(JSON.stringify(ohneAussen),vorherLive);assert.equal(ohneAussen.total,null);
const ohneRaum=C.calc(ersatzModell,'live',{temps:{},outside:5});const eRaum=C.waermestromSchaetzungen(ohneRaum,norm);const aRaum=C.heatFlowArrows(ersatzModell,ohneRaum,{}, {waermestromSchaetzungen:eRaum}).find(x=>x.detail==='e0');close(aRaum.q,7.5*15);assert.equal(aRaum.quelle,'norm-ersatz');
const ohneBeide=C.calc(ersatzModell,'live',{temps:{},outside:null});const aBeide=C.heatFlowArrows(ersatzModell,ohneBeide,{}, {waermestromSchaetzungen:C.waermestromSchaetzungen(ohneBeide,norm)}).find(x=>x.detail==='e0');close(aBeide.q,225);
const wieder=C.calc(ersatzModell,'live',{temps:{demo:23},outside:5});assert.equal(C.waermestromSchaetzungen(wieder,norm).size,0);assert.ok(C.heatFlowArrows(ersatzModell,wieder,{}, {waermestromSchaetzungen:C.waermestromSchaetzungen(wieder,norm)}).every(x=>!x.quelle));
ersatzRaum.review.thermal=false;const offen=C.calc(ersatzModell,'live',{temps:{},outside:null});assert.equal(C.waermestromSchaetzungen(offen,C.calc(ersatzModell)).size,0);assert.equal(C.heatFlowArrows(ersatzModell,offen).length,0);
console.log('PASS reviewed heat arrows: partial/live/norm temperatures, no invented U-values, explicit yellow estimate/detail and unchanged live balance, sensor recovery.');
// Two reviewed neighboring rooms: a missing measurement produces the same physical
// direction and opposite signed estimates from either selection, without duplication.
ersatzRaum.review.thermal=true;const nachbar=C.freshRoom('Neutral B',4.3,0,3,3);nachbar.id='neutral-b';nachbar.temp=19;nachbar.confirmed=true;nachbar.review={geometry:true,objects:true,thermal:true,noRadiator:true};ersatzModell.rooms.push(nachbar);
for(const r of ersatzModell.rooms)for(const w of C.geometry(r).walls){C.setWallProperty(ersatzModell,r,w,'u',1);C.setWallProperty(ersatzModell,r,w,'thickness',.3);}
const verbunden=C.calc(ersatzModell,'live',{temps:{demo:23},outside:5}),verbundenNorm=C.calc(ersatzModell),verbundenOption={waermestromSchaetzungen:C.waermestromSchaetzungen(verbunden,verbundenNorm)};
const weg=C.heatFlowArrows(ersatzModell,verbunden,{room:'demo'},verbundenOption).filter(x=>x.room==='demo'&&x.wall==='e0'),hin=C.heatFlowArrows(ersatzModell,verbunden,{room:'neutral-b'},verbundenOption).filter(x=>x.room==='neutral-b'&&x.wall==='w0');assert.equal(weg.length,1);assert.equal(hin.length,1);close(weg[0].q,30);close(hin[0].q,-30);assert.equal(weg[0].quelle,'norm-ersatz');assert.equal(hin[0].quelle,'norm-ersatz');assert.ok(deltas(weg[0])[0]>0&&deltas(hin[0])[0]>0);assert.equal(verbunden.netTotal,null);
console.log('PASS reciprocal shared wall estimates agree and are shown once per viewpoint, actual net remains unknown.');

assert.equal(weg[0].farbe,'#d87529');assert.equal(hin[0].farbe,'#2583c4');
assert.match(C.isoSVG(ersatzModell,ohneAussen,{},ersatzOptionen).body,/data-heat-estimate-marker="true"/);
