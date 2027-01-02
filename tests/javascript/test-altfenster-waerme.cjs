const assert=require('node:assert/strict'),fs=require('node:fs');
const C=Function(fs.readFileSync('core.js','utf8')+';return Core')();
const basis=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8'));
const copy=x=>JSON.parse(JSON.stringify(x));
const pane={left:.1,bottom:.1,width:2.4,height:2.3},detail={uf:1.6,ug:1.1,psi:.04};
const expected=(2.4*2.3*1.1+(2.6*2.5-2.4*2.3)*1.6+2*(2.4+2.3)*.04)/(2.6*2.5);
const cases=[
 {version:4,extra:{},u:1.3},
 {version:4,extra:{panes:[pane]},u:null},
 {version:4,extra:{panes:[pane],...detail},u:expected},
 {version:4,extra:{panes:[pane],...detail,uf:0},u:null},
 {version:4,extra:{panes:[pane],...detail,ug:0},u:null},
 {version:9,extra:{panes:[{...pane,leaf:{id:'leaf-a',role:'window',operation:'tilt',direction:'inward',contactSensor:''}}]},u:null},
 {version:9,extra:{panes:[pane],...detail},u:expected},
 {version:9,extra:{glassW:2.4,glassH:2.3,...detail},u:expected},
 {version:9,extra:{glassW:2.4,glassH:2.3,uf:1.6,ug:1.1},u:null},
 {version:9,extra:{glassW:2.4,glassH:2.3},u:1.3},
 {version:13,method:'detail',extra:{panes:[pane]},u:null},
 {version:13,method:'pauschal',extra:{panes:[pane]},u:1.3},
 {version:13,method:'detail',extra:{panes:[pane],...detail},u:expected}
];
const fixtures=cases.map(f=>{
 const m=copy(basis);m.version=f.version;const r=m.rooms[0],c=m.components[0];
 if(f.version<10)delete r.review;else r.review.thermal=true;
 if(f.method)m.windowThermalMode=f.method;Object.assign(c,f.extra);
 const raw=JSON.stringify(m),status=C.fensterThermoStatus(c,f.method??'legacy'),u=C.bauteilUwert(m,c);
 const near=(a,b)=>b===null?assert.equal(a,null):assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-8,JSON.stringify({f,a,b}));
 near(status.uw,f.u);near(u,f.u);assert.equal(status.freigabefaehig,f.u!==null);
 const row=C.calc(m).rooms[0],d=row.details.find(x=>x.id===c.id);
 near(d.u,f.u);near(d.q,f.u===null?null:6.5*f.u*30);
 assert.equal(row.load===null,f.u===null);assert.equal(C.roomThermalIssues(m,r).some(x=>x.code==='opening-u-missing'),f.u===null);
 assert.equal(JSON.stringify(m),raw);
 return {m,u:f.u,q:d.q,load:row.load};
});
if(process.argv.includes('--fixture'))console.log(JSON.stringify(fixtures));else console.log('PASS #148: 13 neutral legacy and explicit window calculation cases, unknown is never zero or an implicit fallback.');
