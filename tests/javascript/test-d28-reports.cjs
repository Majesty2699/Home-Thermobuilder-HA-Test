
/* Reports use a neutral synthetic fixture; optional output directory for parser QA only. */
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('path');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('core.js','utf8')+'\n'+fs.readFileSync('reports.js','utf8')+'\n;this.C=Core;this.R=Reports;',ctx);
const {C,R}=ctx,m=C.initial(),r=m.rooms[0],rad=m.components.find(c=>c.type==='radiator'),w=m.components[0];
m.name='=1+2 & <Plan> Übung';r.name='=1+1 Küche, Öl & <N>';r.sensor='sensor.private_fixture';r.thermostat='climate.private_fixture';m.outsideSensor='sensor.private_fixture';
r.confirmed=true;C.applyRadiatorReference(rad,'22');rad.fanCurve={enabled:true,extraQN:300,n:1,source:'Eigene Messung (Beispiel)'};rad.hydraulic=C.eclipseValve();rad.hydraulic.dpKPa=15;m.flow=75;m.return=65;
C.enableWindowPanes(w);Object.assign(w,{uf:1.8,ug:1.1,psi:.02});r.ceilPatches=[{name:'XPS Rand',x:0,y:0,width:1,height:3,u:.49}];m.version=4;
const now=new Date('2026-12-27T00:00:00Z'),norm=C.calc(m),a=R.designSnapshot(m,'design',{},'1.1.4',now);
assert.equal(a.sheets[1].rows[0][13],norm.total);assert.equal(a.sheets[1].rows[0][6],12);assert.ok(a.sheets[2].rows.some(x=>x[1].includes('XPS')&&x[4]===1&&x[5]===3&&x[6]===3&&x[7]===.49));
assert.equal(a.sheets[4].rows[0][5],1709);assert.ok(a.sheets[4].rows[0][22]);assert.ok(!JSON.stringify(a).includes('private_fixture'));
// An independently incomplete legacy detail may not silently supply a zero heat loss or valve preset.
const altOffen=JSON.parse(JSON.stringify(m));delete altOffen.components[0].uf;const offen=R.designSnapshot(altOffen,'design',{},'1.1.4',now);assert.equal(C.calc(altOffen).total,null);assert.equal(offen.sheets[2].rows.find(row=>row[1].startsWith('Fenster'))[7],null);assert.equal(offen.sheets[4].rows[0][22],'');assert.equal(offen.sheets[4].rows[0][21],null);assert.match(offen.sheets[4].rows[0][26],/Heizlast unbekannt/);
const sim=R.designSnapshot(m,'sim',{},'1.1.4',now);assert.equal(sim.sheets[1].rows[0][13],norm.total);assert.equal(sim.sheets[1].rows[0][15],C.calc(m,'sim').total);
const live=R.designSnapshot(m,'live',{temps:{demo:null},outside:null},'1.1.4',now);assert.equal(live.sheets[1].rows[0][13],norm.total);assert.equal(live.sheets[1].rows[0][15],null);assert.match(live.sheets[1].rows[0][10],/fehlt/);assert.ok(live.sheets[2].rows.some(x=>x[12]===null));
const bytes=Buffer.from(R.xlsx(live)),pdf=Buffer.from(R.pdf(live));
assert.equal(bytes.readUInt32LE(0),0x04034b50);assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);assert.ok(bytes.includes(Buffer.from('t="inlineStr"')));assert.ok(!bytes.includes(Buffer.from('<f>')));assert.ok(!bytes.includes(Buffer.from('private_fixture')));
assert.match(pdf.toString('ascii'),/^%PDF-1.4/);const offset=Number(pdf.toString('ascii').match(/startxref\n(\d+)/)[1]);assert.equal(pdf.subarray(offset,offset+4).toString(),'xref');assert.ok(Number(pdf.toString('ascii').match(/\/Count (\d+)/)[1])>=7);
if(process.argv[2]){fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],'report.xlsx'),bytes);fs.writeFileSync(path.join(process.argv[2],'report.pdf'),pdf);}
console.log('PASS report data design/sim/live & missing data, patch and radiator details, privacy, XLSX inline strings and PDF xref/pages.');

// Both report surfaces must consume the active project-window method, not
// recompute an inactive detailed Uw when a global scalar method is selected.
const fensterModell=JSON.parse(fs.readFileSync('tests/referenzfaelle/vollfenster-rundung.fixture','utf8')),fenster=fensterModell.components[0];
Object.assign(fenster,{glassW:2.4,glassH:2.3,uf:1.8,ug:.8,psi:.02});fensterModell.rooms[0].review.thermal=true;
const detailUw=C.windowBreakdown(fenster).U;assert.ok(Math.abs(detailUw-fenster.u)>.1);
for(const fensterMethode of ['pauschal','detail','legacy']){
 const projekt=JSON.parse(JSON.stringify(fensterModell));if(fensterMethode!=='legacy'){projekt.version=13;projekt.windowThermalMode=fensterMethode;}
 const original=JSON.stringify(projekt),wert=C.bauteilUwert(projekt,projekt.components[0]);assert.equal(wert,fensterMethode==='pauschal'?1.3:detailUw);
 for(const [modus,liveDaten] of [['design',{}],['sim',{}],['live',{outside:5,temps:{demo:20}}]]){
  const bericht=R.designSnapshot(projekt,modus,liveDaten,'1.2.2',now),flaeche=bericht.sheets[2].rows.find(row=>row[1].startsWith('Fenster')),detail=bericht.sheets[3].rows[0];
  assert.equal(flaeche[7],wert);assert.equal(detail[14],wert);
  if(fensterMethode==='pauschal'){
   assert.equal(detail[2],'Pauschal-Uw');assert.ok(detail.slice(5,14).every(x=>x===null));assert.match(detail[15],/Detailwerte nicht aktiv/);assert.match(flaeche[13],/Pauschal-Uw/);
  }else{assert.match(detail[2],/Glasscheibe/);assert.match(flaeche[13],/Glas\/Platte\/Rahmen/);}
  const xlsxDaten=Buffer.from(R.xlsx(bericht)),pdfDaten=Buffer.from(R.pdf(bericht));assert.ok(xlsxDaten.includes(Buffer.from(fensterMethode==='pauschal'?'Pauschal-Uw':'Glasscheibe')));assert.match(pdfDaten.toString('ascii'),/^%PDF-1.4/);
 }
 assert.equal(JSON.stringify(projekt),original);
}
const fehlendeDetailwerte=JSON.parse(JSON.stringify(fensterModell));fehlendeDetailwerte.version=13;fehlendeDetailwerte.windowThermalMode='pauschal';
C.enableWindowPanes(fehlendeDetailwerte.components[0]);C.setWindowPaneMaterial(fehlendeDetailwerte.components[0],0,'panel',undefined,undefined,'pauschal');
assert.equal(R.designSnapshot(fehlendeDetailwerte).sheets[3].rows[0][14],1.3);
console.log('PASS report active scalar/detail/legacy Uw, inactive detail fields, actual XLSX/PDF generation and immutable input.');
