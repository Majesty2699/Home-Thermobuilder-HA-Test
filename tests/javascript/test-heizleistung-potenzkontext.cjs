/* #152: exact canonical radiator powers, repeated exponent evaluated once per inverse step. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),{spawnSync}=require('node:child_process');
const quelle=fs.readFileSync('core.js','utf8');
const alt=quelle.replace('return cs.reduce((sum,c)=>sum+radiatorPower(c,t,rueck,r.T,true,potenz),0);','return cs.reduce((sum,c)=>sum+radiatorPower(c,t,rueck,r.T),0);');
assert.notEqual(alt,quelle);
function engine(code){
 let count=0;const math=Object.create(Math);math.pow=(a,b)=>{count++;return Math.pow(a,b);};
 const ctx=vm.createContext({Math:math,console});vm.runInContext(code+';this.C=Core;',ctx);
 return {C:ctx.C,reset:()=>count=0,count:()=>count};
}
const vorher=engine(alt),nachher=engine(quelle);
const rooms=Array.from({length:50},(_,i)=>({r:{id:'neutral-'+i,name:'Raum '+i},T:20,load:3000+i}));
const components=rooms.flatMap(({r})=>Array.from({length:10},(_,i)=>({id:r.id+'-heizkoerper-'+i,room:r.id,type:'radiator',qn:1000,n:1.3,radiatorNominalConfirmed:true})));
const model={version:12,components},result={total:rooms.reduce((s,r)=>s+r.load,0),rooms};
const spreizung={ruecklaufArt:'spread',spreizung:10,maxVorlauf:90},fixed={ruecklaufArt:'fixed',ruecklauf:40,maxVorlauf:100};
const mixed=JSON.parse(JSON.stringify(model));
for(const [i,c] of mixed.components.entries()){
 c.n=[.1,.8,1.3,1.3,2,5][i%6]; c.qn=[0,125,2000,511,720,3300][i%6];
 c.fanCurve={enabled:i%3!==0,extraQN:723,n:[1.3,1.3,2,.1][i%4],source:i%4===0?' ':'Neutrale Referenz'};
}
const a=JSON.parse(JSON.stringify(result));a.rooms[0].load=null;
const b=JSON.parse(JSON.stringify(result));b.rooms[0].load=0;
const c=JSON.parse(JSON.stringify(result));c.rooms[0].load=1e6;
const d=JSON.parse(JSON.stringify(result));d.rooms[0].load=5;
const cases=[{model,result,opt:spreizung},{model:mixed,result,opt:spreizung},{model:mixed,result,opt:fixed},{model,result:a,opt:spreizung},{model,result:b,opt:spreizung},{model,result:c,opt:spreizung},{model,result:d,opt:fixed},{model,result,opt:{...spreizung,maxVorlauf:30}},{model,result,opt:{...fixed,ruecklauf:20}},{model,result,opt:{...spreizung,spreizung:0}}];
for(const [i,f] of cases.entries()){
 const raw=JSON.stringify(f);vorher.reset();nachher.reset();
 const x=vorher.C.heiztemperaturAusRaumlast(f.model,f.result,f.opt),y=nachher.C.heiztemperaturAusRaumlast(f.model,f.result,f.opt);
 assert.equal(JSON.stringify(x),JSON.stringify(y));assert.equal(JSON.stringify(f),raw);
 if(i===0){assert.equal(vorher.count(),31000);assert.equal(nachher.count(),3100);assert.equal(y.status,'ok');const analytisch=20+5+50*Math.pow(3049/10000,1/1.3);assert.ok(Math.abs(y.flow-analytisch)<1e-10);}
 assert.ok(nachher.count()<=vorher.count());
 f.js=y;f.countBefore=vorher.count();f.countAfter=nachher.count();
}
const py=spawnSync(process.env.THERMOBUILDER_PYTHON||process.env.PYTHON||'python',['-c',`import builtins, json, pathlib, sys
source=pathlib.Path('custom_components/thermobuilder/model.py').read_text(encoding='utf-8')
old=source.replace('return sum(radiator_power(c, t, rueck, temp, potenz=potenz) for c in cs)', 'return sum(radiator_power(c, t, rueck, temp) for c in cs)')
assert source!=old
def engine(code):
    calls=[0]
    def power(base,n):
        calls[0]+=1
        return builtins.pow(base,n)
    namespace={'__name__':'neutral_model','__file__':str(pathlib.Path('custom_components/thermobuilder/model.py').resolve()),'pow':power}
    exec(compile(code,namespace['__file__'],'exec'),namespace)
    return namespace['heiztemperatur_aus_raumlast'], calls
x, before=engine(old); y, after=engine(source)
out=[]
for case in json.load(sys.stdin):
    before[0]=after[0]=0
    args=case['model'],case['result'],case['opt']
    a,b=x(*args),y(*args)
    assert a==b, (a,b)
    out.append([b,before[0],after[0]])
print(json.dumps(out))`],{input:JSON.stringify(cases),encoding:'utf8',maxBuffer:10e6});
assert.equal(py.status,0,py.stderr);
function parity(x,y){
 if(typeof x==='number'){assert.equal(typeof y,'number');assert.ok(Math.abs(x-y)<=1e-8*Math.max(1,Math.abs(x)),x+' vs '+y);return;}
 if(x===null||typeof x!=='object'){assert.equal(x,y);return;}
 assert.deepEqual(Object.keys(x).sort(),Object.keys(y).sort());for(const k of Object.keys(x))parity(x[k],y[k]);
}
for(const [i,[actual,before,after]] of JSON.parse(py.stdout).entries()){
 parity(cases[i].js,actual);assert.equal(before,cases[i].countBefore);assert.equal(after,cases[i].countAfter);
}
console.log('PASS #152 JS/Python 50 rooms × 10 radiators, 31000→3100 actual exponent evaluations; bit-exact within each runtime, mixed sourced/unapproved fan, fixed/spread temperatures and bounds, zero/unknown/insufficient loads preserved.');
