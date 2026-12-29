
/* Reports use a neutral synthetic fixture; optional output directory for parser QA only. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('reports.js','utf8')+'\n;this.C=Core;this.R=Reports;',ctx);
const {C,R}=ctx,m=C.initial(),r=m.rooms[0],rad=m.components.find(c=>c.type==='radiator'),w=m.components[0];
m.name='=1+2 & <Plan> Übung';r.name='=1+1 Küche, Öl & <N>';r.sensor='sensor.private_fixture';r.thermostat='climate.private_fixture';m.outsideSensor='sensor.private_fixture';
r.confirmed=true;C.applyRadiatorReference(rad,'22');rad.fanCurve={enabled:true,extraQN:300,n:1,source:'Eigene Messung (Beispiel)'};rad.hydraulic=C.eclipseValve();rad.hydraulic.dpKPa=15;m.flow=75;m.return=65;
C.enableWindowPanes(w);r.ceilPatches=[{name:'XPS Rand',x:0,y:0,width:1,height:3,u:.49}];m.version=4;
const now=new Date('2026-12-27T00:00:00Z'),norm=C.calc(m),a=R.designSnapshot(m,'design',{},'1.1.4',now);
assert.equal(a.sheets[1].rows[0][13],norm.total);assert.equal(a.sheets[1].rows[0][6],12);assert.ok(a.sheets[2].rows.some(x=>x[1].includes('XPS')&&x[4]===1&&x[5]===3&&x[6]===3&&x[7]===.49));
assert.equal(a.sheets[4].rows[0][5],1709);assert.ok(a.sheets[4].rows[0][22]);assert.ok(!JSON.stringify(a).includes('private_fixture'));
const sim=R.designSnapshot(m,'sim',{},'1.1.4',now);assert.equal(sim.sheets[1].rows[0][13],norm.total);assert.equal(sim.sheets[1].rows[0][15],C.calc(m,'sim').total);
const live=R.designSnapshot(m,'live',{temps:{demo:null},outside:null},'1.1.4',now);assert.equal(live.sheets[1].rows[0][13],norm.total);assert.equal(live.sheets[1].rows[0][15],null);assert.match(live.sheets[1].rows[0][10],/fehlt/);assert.ok(live.sheets[2].rows.some(x=>x[12]===null));
const bytes=Buffer.from(R.xlsx(live)),pdf=Buffer.from(R.pdf(live));
assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);assert.ok(bytes.includes(Buffer.from('t="inlineStr"')));assert.ok(!bytes.includes(Buffer.from('<f>')));assert.ok(!bytes.includes(Buffer.from('private_fixture')));
assert.match(pdf.toString('ascii'),/^%PDF-1.4/);const offset=Number(pdf.toString('ascii').match(/startxref\n(\d+)/)[1]);assert.equal(pdf.subarray(offset,offset+4).toString(),'xref');assert.ok(Number(pdf.toString('ascii').match(/\/Count (\d+)/)[1])>=7);
if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],'report.xlsx'),bytes);fs.writeFileSync(path.join(process.argv[2],'report.pdf'),pdf);}
console.log('PASS report data design/sim/live & missing data, patch and radiator details, privacy, XLSX inline strings and PDF xref/pages.');
