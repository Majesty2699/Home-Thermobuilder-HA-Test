/* #40: count actual physical projections, not just calls to cache getters. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const quelle=fs.readFileSync('core.js','utf8');
const hooks=['function geometry(room){','function wandAbschnitteBerechnen(model,r,w,kontext=null){'];
function laden(text){
 for(const [i,hook] of hooks.entries()){
  assert.equal(text.split(hook).length,2);
  text=text.replace(hook,hook+'globalThis.projektionen['+i+']++;');
 }
 const ctx=vm.createContext({projektionen:[0,0]});
 vm.runInContext(text+';this.C=Core;',ctx);
 return ctx;
}
const ctx=laden(quelle),C=ctx.C;
function fixture(){
 const m=C.initial();m.rooms=[];m.components=[];m.outside=-5;
 for(let i=0;i<6;i++){
  const r=C.freshRoom('Neutral '+i,0,i*3.2,4,3);r.id='r'+i;r.confirmed=true;
  for(const w of C.geometry(r).walls)r.walls[w.id]={u:1,boundary:'outside',neighborT:20,thickness:.2};
  m.rooms.push(r);
  m.components.push({id:'c'+i,room:r.id,wall:'n0',type:i===0?'window':'door',width:.8,height:1.9,sill:0,offset:1,u:2,confirmed:true});
 }
 return m;
}
const m=fixture(),varianten=[[undefined,true],[-1,false],[0,false],[1,false]],auswahl={room:'r0',component:'c0'};
const optionen={dashboard:true,dashboardStyle:'neon',heat:false,arrows:true,studioInnenwandDeckkraft:40,studioInnentuerDeckkraft:50,live:{components:{c0:{status:'valid',open:true},c1:{status:'invalid',open:null}}}};
function sammeln(m,result,gemeinsam){
 const kontext=gemeinsam?C.berechnungsKontext(m):undefined;
 return varianten.map(([richtung,aussen])=>{
  const surfaces=[],arrows=[];
  C.isoFlaechen(m,result,auswahl,{...optionen,cut:!aussen,outside:aussen,cutFacingOverride:richtung,onHeatArrow:a=>arrows.push(a),onSurface:s=>surfaces.push(s)},kontext);
  return {surfaces,arrows};
 });
}
function messung(m){
 const result=C.calc(m),vor=JSON.stringify(m);
 ctx.projektionen=[0,0];const vorher=sammeln(m,result,false),alt=ctx.projektionen.slice();
 ctx.projektionen=[0,0];const nachher=sammeln(m,result,true),neu=ctx.projektionen.slice();
 assert.deepEqual(alt,[24,96]);assert.deepEqual(neu,[6,24]);
 assert.equal(JSON.stringify(nachher),JSON.stringify(vorher),'all four variant surfaces and thermal arrows unchanged');
 assert.ok(nachher.every(v=>v.surfaces.length>0&&v.arrows.length>0));
 // The native HA card also calls the production multi-variant method.
 ctx.projektionen=[0,0];const automatisch=C.automatischeSchnittFlaechen(m,result,auswahl,optionen);
 assert.deepEqual(ctx.projektionen,[6,24]);assert.ok(automatisch.surfaces.some(s=>s.cutaway?.length===4));
 assert.equal(JSON.stringify(automatisch.arrows),JSON.stringify(vorher[1].arrows));
 assert.equal(JSON.stringify(m),vor);
 return {alt,neu,flaechen:nachher.map(v=>v.surfaces.length),bytes:Buffer.byteLength(JSON.stringify(nachher)),automatisch:JSON.stringify(automatisch)};
}
const alt=messung(m);
// The next render pass must never retain the previous dimensions, even with
// unchanged room and wall IDs. Also prove ordinary separate calls stay fresh.
m.rooms[0].rects[0][2]=4.6;
const neu=messung(m);assert.notEqual(neu.automatisch,alt.automatisch);
console.log('PASS #40: '+JSON.stringify({alt:alt.alt,neu:alt.neu,flaechen:alt.flaechen,bytes:alt.bytes,nachAenderung:neu.bytes})+'; native four masks and arrows verified after model edit.');
