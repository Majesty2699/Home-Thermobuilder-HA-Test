/* U-value reference library and bounded one-dimensional assembly calculator. */
const MaterialTools=(()=>{
 const IWU='https://www.iwu.de/fileadmin/publikationen/energie/2024_IWU_Diefenbach_Cischinsky_Endbericht_MISIMKO.pdf#page=219';
 const IWU_HH_F='https://www.iwu.de/fileadmin/publikationen/gebaeudebestand/2003_IWU_BornEtAl_Energieeinsparung-f%C3%BCr-31-Musterh%C3%A4user-der-Geb%C3%A4udetypologie.pdf#page=71';
 const PHI='https://passregsos.passiv.de/images/c/cf/31_pdf_ratgeber-energieeffiz-bauen-sanieren.pdf#page=33';
 const R_SOURCE='https://www.baunetzwissen.de/glossar/w/waermeuebergangswiderstand-1324889';
 const ages=['bis 1978','1979–1994','1995–2008','2009–2018','2018–2023']; // source age classes, retaining overlap in 2018
 const values={
  ez:{wall:[1.4,.60,.28,.22,.17],ceil:[1,.44,.33,.2,.16],floor:[1.24,.68,.41,.30,.22],window:[2.7,2.7,1.57,1.10,.95]},
  mf:{wall:[1.35,.68,.39,.22,.17],ceil:[1.09,.45,.34,.2,.16],floor:[1.45,.69,.43,.30,.22],window:[2.7,2.7,1.57,1.10,.95]}
 };

 const B2020='https://bundesanzeiger.de/pub/publication/qzQUGd8A3unSCCbVMcf/content/qzQUGd8A3unSCCbVMcf/Banz%2520AT%252004.12.2020%2520B1.pdf%3Finline#page=5';
 const B2026='https://www.bundesanzeiger.de/pub/publication/KPhjZ2GLWyFwfbfna7a?0=';
 const LEGAL_REF='https://www.gesetze-im-internet.de/geg/anlage_1.html',LEGAL_MAX='https://www.gesetze-im-internet.de/geg/anlage_7.html';
 const ageOfficial=['bis 1918','1919–1948','1949–1957','1958–1968','1969–1978','1979–1983','1984–1994','1995–2001','ab 2002'];
 const windowAges=['bis 1978','1979–1983','1984–1994','1995–2001','ab 2002'];
 // Official fallback estimates, original construction, BAnz AT 04.12.2020 B1, Tables 2 & 3.
 const officialRows={
  wall:[['double-no','Zweischaliges Mauerwerk ohne Dämmung',[1.3,1.3,1.3,1.4,1,.8,.6,.5,.4]],['double-yes','Zweischaliges Mauerwerk mit Dämmung',[null,null,1,.9,.9,.7,.5,.5,.4]],['solid-20','Vollziegel / dichter Stein ≤20 cm',[2.8,2.8,2.8,null,null,null,null,null,null]],['solid-30','Vollziegel / dichter Stein 20–30 cm',[1.8,1.8,1.8,null,null,null,null,null,null]],['solid-thick','Vollziegel / dichter Stein >30 cm',[1.5,1.5,1.5,null,null,null,null,null,null]],['perforated','Hochlochziegel / Hohlstein, porös',[1.4,1.4,1.4,1.4,1,.8,.6,.5,.4]],['other-small','Sonstige massive Konstruktion ≤20 cm',[3,3,3,1.4,1,.8,.7,.7,.4]],['other-large','Sonstige massive Konstruktion >20 cm',[2.2,2.2,2.2,1.4,1,.8,.6,.5,.4]],['wood','Massivholz / Holzrahmen gedämmt',[.5,.5,.5,.5,.5,.5,.4,.4,.3]]],
  ceil:[['roof-massive','Dach massiv',[2.1,2.1,2.1,1.3,1.3,.6,.4,.3,.2]],['roof-wood','Dach Holzkonstruktion',[2.6,1.4,1.4,1.4,.8,.7,.5,.3,.2]],['top-massive','Oberste Geschossdecke massiv',[2.1,2.1,2.1,2.1,.6,.6,.3,.3,.2]],['top-wood','Oberste Geschossdecke Holzbalken',[1,1,.8,.7,.6,.4,.3,.3,.2]]],
  floor:[['basement-concrete','Kellerdecke Stahlbeton',[1.6,1.6,2.3,1,1,.8,.6,.6,.5]],['basement-wood','Kellerdecke Holzbalken',[1,1,1,.8,.6,.6,.4,.4,.4]],['basement-brick','Kellerdecke Ziegel/Hohlstein',[1.2,1.2,1.5,1,1,.8,.6,.6,.5]],['ground-concrete','Boden gegen Erdreich, Stahlbeton',[1.6,1.6,2.3,1.2,1.2,.8,.6,.6,.5]]],
  shutter:[['no-insulation','Rollladenkasten ungedämmt',[3.6,3.6,3.6,3.6,3.6,3.6,3.6,null,null]],['insulated','Rollladenkasten gedämmt',[2.2,2.2,2.2,1.8,1.8,1.8,1.5,1.4,.85]]],
  door:[['metal','Bestandstür überwiegend Metall',[4]],['wood','Bestandstür überwiegend Holz / Kunststoff',[2.9]]],
  window:[['wood-single','Holz, Einfachglas',[5,null,null,null,null]],['wood-double','Holz, zwei Scheiben',[2.7,2.7,2.7,1.6,1.5]],['plastic','Kunststoff, Isolierverglasung',[3,3,3,1.9,1.5]],['metal','Aluminium / Stahl, Isolierverglasung',[4.3,4.3,3.2,1.9,1.5]]]
 };

 // BAnz AT 20.11.2026 B1, Tables 2 & 3, effective 01.01.2027; k.A. is null, never inferred.
 const officialRows2027={
  wall:[['double-no','Zweischaliges Mauerwerk ohne Dämmung',[1.6,1.6,1.6,1.4,1,.8,.6,.5,.4]],['double-yes','Zweischaliges Mauerwerk mit Dämmung',[null,null,1,.9,.9,.7,.5,.5,.4]],['solid-20','Vollziegel / dichter Stein <20 cm',[2.8,2.8,2.8,null,null,null,null,null,null]],['solid-30','Vollziegel / dichter Stein 20–30 cm',[1.8,1.8,1.8,1.2,1.2,1.2,null,null,null]],['solid-thick','Vollziegel / dichter Stein >30 cm',[1.5,1.5,1.5,1.4,1,.8,.6,null,null]],['perforated-30','Hochlochziegel / Hohlstein <30 cm',[null,1.5,1.5,1.2,1.2,1,1,.7,.7]],['perforated-35','Hochlochziegel / Hohlstein 30–35 cm',[null,1.3,1.3,1,1,.8,.8,.6,.6]],['perforated-thick','Hochlochziegel / Hohlstein >35 cm',[null,1.1,1.1,.9,.9,.7,.7,.5,.5]],['other-small','Sonstige massive Konstruktion ≤20 cm',[3,3,3,1.4,1,.8,.7,.7,.4]],['other-no','Sonstige massive Konstruktion >20 cm, ohne Dämmung',[2.2,2.2,2.2,1.4,1,.8,null,null,null]],['other-yes','Sonstige massive Konstruktion >20 cm, mit Dämmung',[null,null,null,.6,.6,.6,.6,.5,.4]],['wood','Massivholz / Holzrahmen gedämmt',[.5,.5,.5,.5,.5,.5,.4,.4,.3]]],
  ceil:[['roof-massive','Dach massiv',[2.1,2.1,2.1,1.3,1.3,.6,.4,.3,.2]],['roof-wood-no','Dach Holz, ohne Dämmung',[2.6,2.6,2.6,1.4,1.4,null,null,null,null]],['roof-wood-yes','Dach Holz, mit Dämmung',[1.2,1.2,1.2,.6,.5,.7,.5,.3,.2]],['top-massive-no','Oberste Geschossdecke massiv, ohne Dämmung',[null,null,3.2,3.2,3.2,null,null,null,null]],['top-massive-yes','Oberste Geschossdecke massiv, mit Dämmung',[null,null,1.7,1.1,.7,.7,.3,.3,.2]],['top-wood','Oberste Geschossdecke Holzbalken',[1,1,.9,.7,.6,.4,.3,.3,.2]]],
  floor:[['basement-concrete-no','Kellerdecke Stahlbeton ohne Dämmung',[1.6,1.6,1.6,1.6,null,null,null,null,null]],['basement-concrete-yes','Kellerdecke Stahlbeton mit Dämmung',[null,null,1,1,.9,.7,.6,.6,.5]],['basement-wood','Kellerdecke Holzbalken',[1,1,1,.8,.6,.6,.4,.4,.4]],['basement-brick','Kellerdecke Ziegel/Hohlstein',[1.2,1.2,1.5,1,1,.8,.6,.6,.5]],['ground-concrete','Boden gegen Erdreich, Stahlbeton',[1.6,1.6,2.3,1.2,1.2,.8,.6,.6,.5]]],
  shutter:officialRows.shutter,window:officialRows.window,
  door:[['solid-wood','Massive Holztür, ohne thermische Trennung',[2.2,2.2,2.2,2.2,2.2,2.2,2.2,null,null]],['wood-metal-no','Holz-/Metalltür ohne thermische Trennung',[4.5,4.5,4.5,4.5,2.9,2.9,2.9,null,null]],['insulated','Holz-/Metalltür mit gedämmtem Profil',[null,null,null,null,null,null,null,2,1.5]]]
 };
 function officialPresets(kind,edition='2020'){
  if(!['2020','2027'].includes(edition))return [];
  const rows=edition==='2027'?officialRows2027:officialRows,ages=kind==='window'?windowAges:kind==='door'&&edition==='2020'?['altersunabhängiger Pauschalwert']:ageOfficial;
  return (rows[kind]??[]).flatMap(([id,label,values])=>values.flatMap((u,i)=>Number.isFinite(u)?[{id:'banz'+edition+'-'+id+'-'+i,label:label+' · '+ages[i]+' · '+String(u).replace('.',',')+' W/(m²K)',u,source:(edition==='2027'?'BAnz AT 20.11.2026 B1 (ab 01.01.2027)':'BAnz AT 04.12.2020 B1')+', Tabelle '+(kind==='window'?'3 (Uw)':'2'),kind}]:[]));
 }
 const legalValues={
  wall:[['Außenwand',.28,.24],['Wand gegen Erdreich / unbeheizten Keller',.35,.30]],
  ceil:[['Dach / oberste Geschossdecke',.20,.24],['Flachdach mit Abdichtung',.20,.20],['Decke zu Außenluft (andere Lage)',.28,null]],
  floor:[['Bodenplatte / Decke nach unten zum Keller',.35,.30],['Decke nach unten an Außenluft',.28,.24],['Erneuerung Fußbodenaufbau auf warmer Seite',null,.50]],
  window:[['Normales Fenster / Fenstertür Uw',1.3,1.3],['Dachflächenfenster Uw',1.4,1.4],['Nur Ersatz Verglasung Ug',null,1.1]],
  door:[['Außentür',1.8,1.8]],
  shutter:[['Außenwand inkl. Kasten (kein separater Kasten-U)',.28,null]]
 };
 function comparisons(kind){return (legalValues[kind]??[]).map(([label,reference,max])=>({label,reference,max}));}
 const labels={wall:'Außenwand',ceil:'Dach / oberste Geschossdecke',floor:'Kellerdecke / Fußboden',window:'Fenster Uw'};
 const materials=[
  ['Eigener Baustoff',null],['Gips-/Kalkputz (Beispiel)',.7],['Stahlbeton (1 % Stahlanteil, Richtwert)',2.3,'https://publications.rwth-aachen.de/record/465411/files/5323.pdf#page=98'],['Stahlbeton (2 % Stahlanteil, Richtwert)',2.5,'https://publications.rwth-aachen.de/record/465411/files/5323.pdf#page=98'],
  ['Vollziegel (Beispiel)',.81],['Hochlochziegel (Beispiel)',.45],['Porenbeton (Beispiel)',.16],
  ['Holz/OSB (Beispiel)',.13],['EPS/Mineralwolle WLS 035',.035],['XPS WLS 035',.035],
  ['Kalziumsilikat (Beispiel)',.062],['PIR (Beispiel)',.026]
 ];
 // tabulated internal resistance depends on direction; outer air film is not an indoor film.
 const surfaces={
  wall:[.13,.04],ceil:[.10,.04],floor:[.17,.04],wallInside:[.13,.13],ceilInside:[.10,.10],floorInside:[.17,.17]
 };
 const examples={
  wall:[{name:'Innenputz (Beispiel)',cm:1.5,lambda:.7},{name:'Hochlochziegel (Beispiel)',cm:24,lambda:.45},{name:'Außenputz (Beispiel)',cm:2,lambda:.7}],
  ceil:[{name:'Beton (Beispiel)',cm:20,lambda:2.3},{name:'XPS WLS 035 (Beispiel)',cm:6,lambda:.035}],
  floor:[{name:'Beton (Beispiel)',cm:20,lambda:2.3},{name:'EPS WLS 035 (Beispiel)',cm:6,lambda:.035}],
  door:[{name:'Holz (Beispiel)',cm:5,lambda:.13}],
  shutter:[{name:'OSB (Beispiel)',cm:2,lambda:.13}]
 };
 // The IWU example records the published whole-assembly U values rather than
 // reverse-engineering unknown layer conductivities. These are not measurements of the user's building.
 function constructionPresets(kind){return kind==='ceil'?[
  {id:'iwu2003-hhf-roof-24-10',kind,u:.35,label:'Hochhaus 1969–1978 · Flachdach: 24 cm Stahlbeton + 10 cm Wärmedämmung, Dachhaut/Kies · U 0,35',source:'IWU 2003, HH_F, S. 71'},
  {id:'iwu2003-hhf-roof-15-6',kind,u:.63,label:'Hochhaus 1969–1978 · Flachdach: 15 cm Stahlbeton + 6 cm Schaumglas, Dachhaut · U 0,63',source:'IWU 2003, HH_F, S. 71'}
 ]:[];}
 function assemblyTemplates(kind){
  const concrete={name:'Stahlbeton (Richtwert)',cm:20,lambda:2.3},plaster={name:'Putz (Beispiel)',cm:1.5,lambda:.7},insulation={name:'Wärmedämmung WLS 035 (Beispiel)',cm:6,lambda:.035};
  if(kind==='ceil')return [
   {id:'slab',label:'Massive Geschossdecke · Beton, ungedämmt',layers:[plaster,concrete]},
   {id:'flat-roof',label:'Massives Flachdach · Beton und Dämmung (Schichtannahmen)',layers:[plaster,concrete,{...insulation,cm:10}]},
   {id:'top-floor',label:'Oberste Geschossdecke · Beton und Dämmung',layers:[plaster,concrete,insulation]}
  ];
  if(kind==='floor')return [
   {id:'slab',label:'Massiver Boden / Geschossdecke · Beton, ungedämmt',layers:[concrete,plaster]},
   {id:'cellar',label:'Kellerdecke · Beton mit Dämmung unterseitig',layers:[concrete,insulation]},
   {id:'floating',label:'Geschossdecke · Estrich und Dämmschicht',layers:[{name:'Zementestrich (Beispiel)',cm:5,lambda:1.4},insulation,concrete]}
  ];
  return [];
 }
 const glassExamples=[
  {id:'double',label:'2-fach Wärmeschutzglas, Alu-Abstandhalter',ug:1.1,uf:1.3,psi:.06},
  {id:'triple',label:'3-fach Wärmeschutzglas, warme Kante',ug:.6,uf:1,psi:.05}
 ];
 const ok=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 const clone=v=>JSON.parse(JSON.stringify(v));
 const parse=v=>typeof v==='number'?v:(typeof v==='string'&&/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(v.trim())?Number(v.trim().replace(',','.')):NaN);
 const rounded=v=>Math.round(v*1e6)/1e6;
 function presets(kind){
  if(!Object.hasOwn(labels,kind))return [];
  // The study lists the same figures for window types of both building categories.
  return (kind==='window'?['ez']:['ez','mf']).flatMap(build=>ages.map((age,i)=>({
    id:build+'-'+i,label:(kind==='window'?'':build==='ez'?'Ein-/Zweifamilienhaus · ':'Mehrfamilienhaus · ')+age,
    u:values[build][kind][i],source:'IWU 2024, Tabelle 10 · Modellannahme nicht energetisch modernisierter Bestand',kind
  })));
 }
 function calculate(layers,ri,re){
  if(!Array.isArray(layers)||layers.length<1||layers.length>20)throw Error('Bitte 1 bis 20 Materialschichten eingeben.');
  if(!ok(ri,0,2)||!ok(re,0,2))throw Error('Rsi und Rse: jeweils 0 bis 2 m²K/W.');
  const clean=layers.map((l,i)=>{
   const name=typeof l?.name==='string'?l.name.trim():'';
   if(!name||name.length>80||!ok(l.cm,.001,300)||!ok(l.lambda,.001,500))throw Error('Schicht '+(i+1)+': Name, Dicke (0,001–300 cm) und λ (0,001–500 W/mK) angeben.');
   return {name,cm:l.cm,lambda:l.lambda};
  });
  const thickness=clean.reduce((s,l)=>s+l.cm,0);
  if(thickness>300)throw Error('Maximal 300 cm Gesamtstärke.');
  const parts=clean.map(l=>l.cm/100/l.lambda),r=ri+re+parts.reduce((s,v)=>s+v,0),u=1/r;
  if(!ok(u,.000001,20))throw Error('Berechneter U-Wert liegt außerhalb des zulässigen Bereichs (> 0 bis 20 W/m²K). Randwiderstände und Schichten prüfen.');
  return {layers:clean,ri,re,r,u:rounded(u),parts,thickness};
 }
 function detailedWindow(c){return !!c&&(Array.isArray(c.panes)&&c.panes.length>0||[c.glassW,c.glassH].every(v=>ok(v,.000001,100)));}
 function detailMethode(target,core){const modus=core.fensterWertMethode(target.model??{});return target.kind==='window'&&(modus==='detail'||modus==='legacy'&&detailedWindow(target.c));}
 function fromPreset(kind,id){
  const p=[...presets(kind),...officialPresets(kind),...officialPresets(kind,"2027"),...constructionPresets(kind)].find(p=>p.id===id);
  if(!p)throw Error('Bitte eine Baualtersklasse wählen.');
  return {method:'age',id:p.id,kind,u:p.u};
 }
 function fromLayers(kind,layers,ri,re){
  if(kind==='window')throw Error('Fensterglas und Rahmen sind parallele Wärmepfade. Bitte Fensterdetails bearbeiten.');
  const a=calculate(layers,ri,re);
  return {method:'layers',kind,layers:a.layers,ri,re,u:a.u};
 }
 function fromGlazing(id){
  const p=glassExamples.find(g=>g.id===id);
  if(!p)throw Error('Bitte eine Fensterkonstruktion wählen.');
  return {method:'glazing',kind:'window',id:p.id,ug:p.ug,uf:p.uf,psi:p.psi};
 }
 function safeRecord(record){
  try{
   if(!record||!['wall','ceil','floor','window','door','shutter'].includes(record.kind))return null;
   if(record.method==='age')return fromPreset(record.kind,record.id);
   if(record.method==='layers')return fromLayers(record.kind,record.layers,record.ri,record.re);
   if(record.method==='glazing'&&record.kind==='window')return fromGlazing(record.id);
  }catch{}
  return null;
 }
 function active(record,target,core){
  if(!record)return false;
  if(record.method==='glazing')return detailMethode(target,core)&&['ug','uf','psi'].every(k=>target.c?.[k]===record[k]);
  if(detailMethode(target,core))return false;
  return Math.abs(value(target,core)-record.u)<.000001;
 }
 function value(target,core){
  if(target.kind==='wall')return core.wallProps(target.model,target.r,target.w).u;
  if(target.kind==='ceil'||target.kind==='floor')return target.r[target.kind+'U'];
  return target.c.u;
 }
 function recordFor(target){
  if(target.kind==='wall')return safeRecord(target.r.walls[target.w.id]?.uConstruction);
  if(target.kind==='ceil'||target.kind==='floor')return safeRecord(target.r[target.kind+'Construction']);
  return safeRecord(target.c.uConstruction);
 }
 function apply(target,record,core){
  const clean=safeRecord(record);
  if(!clean||clean.kind!==target.kind)throw Error('Ungültige Konstruktion.');
  if(clean.method==='glazing'){
   if(!detailMethode(target,core))throw Error('Glas-/Rahmenkennwerte sind in der aktiven Methode nicht verfügbar.');
   // Explicit individual panes' parameters stay intact; only global default coefficients change.
   for(const k of ['ug','uf','psi'])target.c[k]=clean[k];
   target.c.uConstruction=clone(clean);return;
  }
  if(target.kind==='shutter'&&target.c.shutterThermal)throw Error('Zuerst den Rolladenkasten auf pauschalen U-Wert umstellen.');
  if(detailMethode(target,core))throw Error('Bei aktivem Detailmodell bitte Glas-/Rahmenkennwerte anpassen; ein pauschaler Uw würde ignoriert.');
  if(target.kind==='wall'){
   const queue=[{r:target.r,w:target.w}],seen=new Set(),faces=[];
   while(queue.length){const a=queue.shift(),id=a.r.id+'|'+a.w.id;if(seen.has(id))continue;seen.add(id);faces.push(a);queue.push(...core.wallContacts(target.model,a.r,a.w).map(c=>({r:c.r,w:c.w})));}
   core.setWallProperty(target.model,target.r,target.w,'u',clean.u);
   for(const a of faces){const p=a.r.walls[a.w.id];p.uConstruction=clone(clean);p.uProvenance=clean.method==='layers'?'derived':'estimated';}
  }else if(target.kind==='ceil'||target.kind==='floor'){
   target.r[target.kind+'U']=clean.u;target.r[target.kind+'Construction']=clone(clean);
  }else{
   target.c.u=clean.u;target.c.uConstruction=clone(clean);
  }
 }
 function manualRecord(target){
  // Remove recorded assumptions; numeric/manual values remain untouched.
  if(target.kind==='wall'){
   const queue=[{r:target.r,w:target.w}],seen=new Set();
   while(queue.length){const a=queue.shift(),id=a.r.id+'|'+a.w.id;if(seen.has(id))continue;seen.add(id);if(a.r.walls[a.w.id]){delete a.r.walls[a.w.id].uConstruction;delete a.r.walls[a.w.id].uProvenance;delete a.r.walls[a.w.id].uThicknessLinked;delete a.r.walls[a.w.id].uMaterialGroup;}queue.push(...Core.wallContacts(target.model,a.r,a.w).map(c=>({r:c.r,w:c.w})));}
  }else if(target.kind==='ceil'||target.kind==='floor')delete target.r[target.kind+'Construction'];
  else delete target.c.uConstruction;
 }
 function mount(root,target,options){
  // The actual inspector is an HTML element. Older synthetic DOM tests do not expose this API.
  if(!root?.ownerDocument?.createElement)return;
  if(target.kind==='shutter'&&target.c.shutterThermal)return;
  const {core,change,status}=options,kind=target.kind,stored=recordFor(target),inUse=active(stored,target,core);
  const esc=core.esc,fmt=(v,n=3)=>Number.isFinite(v)?core.fmt(v,n):'–';
  const key='material-'+kind,box=root.ownerDocument.createElement('details');
  box.id=key;box.className='rect';box.dataset.layoutOnly='thermo';box.open=!!stored;
  const supportsAge=presets(kind).length>0,supportsOfficial=officialPresets(kind).length>0,detail=detailMethode(target,core),fensterModus=kind==='window'?core.fensterWertMethode(target.model):'legacy';
  const modes=[...(supportsAge?[['age','Baualtersklasse (IWU)']]:[]),...(supportsOfficial?[['official','Amtlicher Bestand (2020)'],['official2027','Amtlicher Bestand (ab 2027)']]:[]),...(constructionPresets(kind).length?[['construction','Konkrete Bestandsaufbauten (IWU 2003)']]:[]),...(kind==='window'?[['glazing','Glas/Rahmen/Randverbund (Beispiel)']]:[['layers','Eigener Schichtaufbau']])].filter(([m])=>fensterModus==='legacy'||fensterModus==='pauschal'&&m!=='glazing'||fensterModus==='detail'&&m==='glazing');
  let method=stored?.id?.startsWith('iwu2003-')?'construction':stored?.id?.startsWith('banz2027-')?'official2027':stored?.id?.startsWith('banz2020-')?'official':stored?.method??(detail?'glazing':modes[0][0]);
  if(!modes.some(m=>m[0]===method))method=modes[0][0];
  const outside=kind==='wall'?core.wallProps(target.model,target.r,target.w).boundary==='outside':kind==='ceil'||kind==='floor'?target.r[kind+'Ref']==='outside':true;
  const surface=surfaces[(kind==='wall'||kind==='ceil'||kind==='floor')?(kind+(outside?'':'Inside')):'wall'];
  let ri=stored?.method==='layers'?stored.ri:surface[0],re=stored?.method==='layers'?stored.re:surface[1],layers=stored?.method==='layers'?clone(stored.layers):clone(examples[kind]??[]);
  let selected=stored?.id??'',glazing=stored?.method==='glazing'?stored.id:'';
  const name={wall:'Wand',ceil:'Decke',floor:'Boden',window:'Fenster / Balkontür',door:'Tür',shutter:'Rollladenkasten'}[kind];
  const baseNote=['ceil','floor','wall'].includes(kind)?' Der Wert gilt als Grundwert außerhalb separat zugewiesener Teilflächen.':'';
  box.innerHTML='<summary><b>U-Wert-Bibliothek · '+esc(name)+'</b></summary><p class="small">Schätzwerte und Schichtrechnung; kein geprüfter Bauteilnachweis. Der direkte U-Wert bleibt jederzeit bearbeitbar.'+baseNote+'</p>'+
    (stored?'<p class="small"><b>'+ (inUse?'Übernommene Annahmen (geschätzt)':'Gespeicherte Annahmen, nicht mehr aktiver Wert') +'</b></p>':'')+
    (comparisons(kind).length?'<details class="rect"><summary>Gesetzliche Vergleichswerte · nicht automatisch übernehmen</summary><p class="small">U in W/(m²K): Referenzgebäude / Sanierungshöchstwert; nur bei jeweiliger Bauteillage und Maßnahme. Keine Aussagen über den Ist-Bestand.</p>'+comparisons(kind).map(v=>'<p class="small">'+esc(v.label)+' · '+fmt(v.reference)+' / '+fmt(v.max)+'</p>').join('')+'<p class="small"><a href="'+LEGAL_REF+'" target="_blank" rel="noopener noreferrer">GModG Anlage 1</a> · <a href="'+LEGAL_MAX+'" target="_blank" rel="noopener noreferrer">GModG Anlage 7</a></p></details>':'')+'<div class="field"><label>Berechnungsmethode</label><select data-mat-method aria-label="Berechnungsmethode">'+modes.map(([k,n])=>'<option value="'+k+'" '+(method===k?'selected':'')+'>'+n+'</option>').join('')+'</select></div><div data-mat-edit></div><p data-mat-preview class="small" role="status"></p><div class="inspector-actions"><button data-mat-apply>Werte übernehmen</button>'+(stored?'<button data-mat-clear>Nur Annahmen entfernen</button>':'')+'</div>';
  const fieldId={wall:'wu',ceil:'rcu',floor:'rfu',window:'cu',door:'cu',shutter:'cu'}[kind],group=fieldId&&root.querySelector('#'+fieldId)?.closest('.form-grid');if(group?.after)group.after(box);else root.appendChild(box);
  const $=q=>box.querySelector(q),fields=$('[data-mat-edit]'),preview=$('[data-mat-preview]'),button=$('[data-mat-apply]');
  const numeric=(key,label,val,step,min,max)=>'<div class="field"><label>'+label+'</label><input data-mat="'+key+'" type="text" inputmode="decimal" value="'+esc(Number.isFinite(val)?String(val):'')+'" title="'+min+'–'+max+'; Komma oder Punkt"></div>';
  const option=(id,label,sel)=>'<option value="'+esc(id)+'" '+(id===sel?'selected':'')+'>'+esc(label)+'</option>';
  const source=(url,caption)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+caption+'</a>';
  function collect(){
   if(method==='layers'){
    ri=parse($('[data-mat="ri"]')?.value);re=parse($('[data-mat="re"]')?.value);
    layers=layers.map((old,i)=>({name:$('[data-mat="name'+i+'"]')?.value??'',cm:parse($('[data-mat="cm'+i+'"]')?.value),lambda:parse($('[data-mat="lambda'+i+'"]')?.value)}));
   }
   if(method==='age'||method==='official'||method==='official2027'||method==='construction')selected=$('[data-mat-age]')?.value??selected;
   if(method==='glazing')glazing=$('[data-mat-glazing]')?.value??glazing;
  }
  function draft(){
   if(method==='age'||method==='official'||method==='official2027'||method==='construction'){if(detail)throw Error('Detailliertes Fenster: pauschaler Uw nur als Vergleichswert, bitte Glas/Rahmen auswählen.');return fromPreset(kind,selected);}
   if(method==='glazing'){if(!detail)throw Error('Zuerst Glas-/Rahmenmaße erfassen, sonst pauschalen Uw wählen.');return fromGlazing(glazing);}
   return fromLayers(kind,layers,ri,re);
  }
  function update(){
   collect();
   try{
    const rec=draft();button.disabled=false;
    if(rec.method==='layers'){
     const a=calculate(rec.layers,rec.ri,rec.re);
     preview.innerHTML='Rsi + Σ(d/λ) + Rse = '+fmt(a.r)+' m²K/W<br><b>U = '+fmt(a.u,4)+' W/(m²K)</b> · Schichten gesamt '+fmt(a.thickness,2)+' cm.<br>R je Schicht: '+a.parts.map(v=>fmt(v)).join(' + ')+' m²K/W.'+(kind==='wall'?' Wandstärke im Grundriss bleibt unverändert.':'');
    }else if(rec.method==='age')preview.innerHTML='<b>U = '+fmt(rec.u)+' W/(m²K)</b> ('+(rec.id.startsWith('iwu2003-')?'IWU Hochhaus-Beispiel, nicht gemessen':rec.id.startsWith('banz2027-')?'Amtlicher Pauschalwert ab 2027, nicht gemessen':rec.id.startsWith('banz2020-')?'Amtlicher Pauschalwert 2020, nicht gemessen':'IWU-Modellwert, nicht gemessen')+').';
    else {
     const next={...target.c,ug:rec.ug,uf:rec.uf,psi:rec.psi},uw=core.bauteilUwert(target.model,next);
     preview.innerHTML='Ug '+fmt(rec.ug)+' · Uf '+fmt(rec.uf)+' W/(m²K) · Ψ '+fmt(rec.psi)+' W/(mK).<br><b>Uw ≈ '+(Number.isFinite(uw)?fmt(uw)+' W/(m²K)':'noch nicht berechenbar')+'</b> auf Basis der bestehenden Glas-/Rahmenmaße; individuell gesetzte Glasparameter bleiben erhalten.';
    }
   }catch(e){button.disabled=true;const p=(method==='age'||method==='official'||method==='official2027'||method==='construction')&&detail?[...presets(kind),...officialPresets(kind),...officialPresets(kind,"2027"),...constructionPresets(kind)].find(p=>p.id===selected):null;preview.textContent=(p?'Vergleich Uw '+fmt(p.u)+' W/(m²K) · ':'')+e.message;}
  }
  function draw(){
   if(method==='construction'){
    fields.innerHTML='<div class="field"><label>Konkreter Bestandsaufbau</label><select data-mat-age aria-label="Bestandsaufbau">'+option('','Bitte wählen …',selected)+constructionPresets(kind).map(p=>option(p.id,p.label,selected)).join('')+'</select></div><p class="small">Quelle: '+source(IWU_HH_F,'IWU 2003, Hochhaus-Typ HH_F, S. 71')+'. Vollständiger veröffentlichter U-Wert; Materialien und Dicken gemäß Beispiel, nicht am eigenen Gebäude bestätigt. Keine Annahme unbekannter Einzel-λ-Werte. Bei bekanntem abweichendem Aufbau eigene Schichten auswählen.</p>';
   }else if(method==='official'||method==='official2027'){
    const edition=method==='official2027'?'2027':'2020';fields.innerHTML='<div class="field"><label>Konstruktion und Baualtersklasse</label><select data-mat-age aria-label="Amtlicher Bestandswert">'+option('','Bitte wählen …',selected)+officialPresets(kind,edition).map(p=>option(p.id,p.label,selected)).join('')+'</select></div><p class="small">Quelle: '+(edition==='2027'?source(B2026,'BAnz AT 20.11.2026 B1, Tabellen 2/3 · ab 01.01.2027'):source(B2020,'BAnz AT 04.12.2020 B1, Tabellen 2/3 · bis 31.12.2026'))+'. Ausgangszustand ohne nachträgliche Dämmung; keine Bauteilmessung. Regionaltypische Konstruktion und Nachweise haben Vorrang. Fehlende Tabellenwerte bleiben unbekannt. Die Auswahl ist ausdrücklich; bestehende Projekte werden nicht automatisch umgerechnet.</p>';
   }else if(method==='age'){
    fields.innerHTML='<div class="field"><label>Typischer Ursprungszustand</label><select data-mat-age aria-label="Baualtersklasse">'+option('','Bitte wählen …',selected)+presets(kind).map(p=>option(p.id,p.label,selected)).join('')+'</select></div><p class="small">Quelle: '+source(IWU,'IWU 2024, Tabelle 10')+'. Modellannahmen nach Baualter, nicht Normgrenzwerte. Fenster bis 1978: bereits angenommener Ersatz ursprünglicher Einfachverglasung. Nicht für jede einzelne Konstruktion repräsentativ.'+(kind==='wall'?' Wandwerte beziehen sich auf Außenwände; Innenwände besser als Schichtaufbau erfassen.':'')+'</p>';
   }else if(method==='glazing'){
    fields.innerHTML='<div class="field"><label>Glas-/Rahmenbeispiel</label><select data-mat-glazing aria-label="Glas-/Rahmenbeispiel">'+option('','Bitte wählen …',glazing)+glassExamples.map(g=>option(g.id,g.label,glazing)).join('')+'</select></div><p class="small">Quelle: '+source(PHI,'Passivhaus-Institut, Beispielkonstruktionen')+'. Produktspezifische Daten haben Vorrang. Bestehende Öffnungsmaße und individuelle Scheibenwerte werden nicht verändert.</p>';
   }else{
    const templates=assemblyTemplates(kind);
    fields.innerHTML=(templates.length?'<div class="field"><label>Aufbauvorlage (editierbare Annahmen)</label><select data-mat-template>'+option('','Eigene Schichten / Vorlage wählen','')+templates.map(t=>option(t.id,t.label,'')).join('')+'</select></div><p class="small">Die Vorlage ersetzt nur die Entwurfsschichten. Dicken und λ einzeln prüfen; keine Änderung am Projekt vor Übernahme. Für Erdreich bitte amtlichen Bestandswert oder gesonderten Nachweis verwenden.</p>':'')+'<div class="form-grid">'+numeric('ri','Rsi [m²K/W]',ri,.01,0,2)+numeric('re','Rse [m²K/W]',re,.01,0,2)+'</div><div class="inspector-actions"><button data-mat-exterior>Außenluft</button><button data-mat-interior>Innen/Referenzraum</button></div><p class="small">R-Werte nach Wärmestromrichtung (oben .10, seitlich .13, unten .17 innen; außen .04). '+source(R_SOURCE,'Hintergrund Rsi/Rse')+'. Bei Erdreich, Luftspalten oder nicht homogenen Schichten reicht diese vereinfachte Rechnung nicht.</p>'+
      layers.map((l,i)=>'<div class="rect"><b>Schicht '+(i+1)+'</b><div class="field"><label>Materialname</label><input data-mat="name'+i+'" type="text" maxlength="80" value="'+esc(l.name)+'"></div><div class="field"><label>Materialvorschlag (λ geschätzt)</label><select data-mat-pick="'+i+'">'+materials.map(([n,v],j)=>option(String(j),n+(v?' · '+v:''),'0')).join('')+'</select></div><div class="form-grid">'+numeric('cm'+i,'Dicke [cm]',l.cm,.01,.001,300)+numeric('lambda'+i,'λ [W/mK]',l.lambda,.001,.001,500)+'</div><button data-mat-delete="'+i+'">Schicht entfernen</button></div>').join('')+'<button data-mat-add '+(layers.length>=20?'disabled':'')+'>+ Materialschicht</button><p class="small">Materialvorschläge sind illustrative Ingenieurannahmen; bei bekanntem Baustoff λ laut Datenblatt verwenden. Keine Feuchte- oder Wärmebrückenprüfung.</p>';
    if(templates.length)$('[data-mat-template]').onchange=e=>{const template=templates.find(t=>t.id===e.target.value);if(!template)return;collect();layers=clone(template.layers);draw();};
    fields.querySelectorAll('[data-mat-delete]').forEach(b=>b.onclick=()=>{collect();layers.splice(Number(b.dataset.matDelete),1);draw();});
    fields.querySelectorAll('[data-mat-pick]').forEach(s=>s.onchange=()=>{collect();const l=materials[Number(s.value)],i=Number(s.dataset.matPick);if(l&&l[1]){layers[i].name=l[0];layers[i].lambda=l[1];draw();}});
    $('[data-mat-add]').onclick=()=>{collect();if(layers.length<20)layers.push({name:'Eigener Baustoff',cm:1,lambda:.035});draw();};
    function films(inside){collect();const s=surfaces[['wall','ceil','floor'].includes(kind)?kind+(inside?'Inside':''):'wall'+(inside?'Inside':'')];[ri,re]=s;draw();}
    $('[data-mat-exterior]').onclick=()=>films(false);$('[data-mat-interior]').onclick=()=>films(true);
   }
   fields.querySelectorAll('input,select').forEach(e=>e.addEventListener('input',update));fields.querySelectorAll('select').forEach(e=>e.addEventListener('change',update));update();
  }
  $('[data-mat-method]').onchange=e=>{collect();method=e.target.value;draw();};
  button.onclick=()=>{try{collect();const rec=draft();change(()=>apply(target,rec,core),'U-Wert-Bibliothek: '+name+' übernommen (Schätzwert).');}catch(e){status(e.message);}};
  if(stored)$('[data-mat-clear]').onclick=()=>change(()=>manualRecord(target),'Annahmen entfernt; bisherige Zahlenwerte bleiben erhalten.');
  draw();
 }
 return {presets,officialPresets,constructionPresets,assemblyTemplates,comparisons,calculate,fromPreset,fromLayers,fromGlazing,safeRecord,recordFor,active,apply,manualRecord,detailedWindow,mount,materials,surfaces};
})();
