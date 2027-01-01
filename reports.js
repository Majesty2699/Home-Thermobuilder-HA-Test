/* D28. Read-only report snapshots and dependency-free local XLSX/PDF writers. */
const Reports=(()=>{
 const finite=x=>Number.isFinite(x)?x:null;
 const clean=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').slice(0,2000);
 const fx=(v,n=2)=>Number.isFinite(v)?Core.fmt(v,n):'–';
 const round=v=>Number.isFinite(v)?Math.round(v*1e8)/1e8:null;
 const modes={design:'Norm-Heizlast (stationäre Auslegung)',sim:'Simulation (manuelle Isttemperaturen)',live:'HA-Live (berechnet aus verfügbaren Sensorwerten)'};
 const statusNames={'ok':'Ausreichend',insufficient:'Heizkörperleistung nicht ausreichend','missing-load':'Heizlast unbekannt','invalid-temperatures':'Unplausibler Vor-/Rücklauf','no-capacity':'Keine verfügbare Heizkörperleistung','unconfirmed-emitter':'Heizkörper-Nenndaten oder Katalogreferenz nicht bestätigt',off:'Kein Heizbedarf'};
 function construction(record,u){
   if(!record||typeof record!=='object')return 'Manuell/Standard, Quelle nicht erfasst';
   const active=Number.isFinite(record.u)&&Number.isFinite(u)&&Math.abs(record.u-u)<1e-5;
   if(record.method==='age')return 'Baualters-Schätzwert '+(record.id?.startsWith('mf-')?'Mehrfamilienhaus ':record.id?.startsWith('ez-')?'Ein-/Zweifamilienhaus ':'')+(['bis 1978','1979–1994','1995–2008','2009–2018','2018–2023'][Number(record.id?.split('-')[1])]??clean(record.id))+' (IWU 2024)'+(active?'':' – gespeicherte Annahme ggf. nicht aktiv');
   if(record.method==='layers')return 'Schichtmodell: '+(record.layers??[]).map(l=>clean(l.name)+' '+fx(l.cm,2)+' cm, Lambda '+fx(l.lambda,3)+' W/(mK)').join('; ')+'; Rsi '+fx(record.ri,3)+', Rse '+fx(record.re,3)+(active?'':' – gespeicherte Annahme ggf. nicht aktiv');
   if(record.method==='glazing')return 'Glas-/Rahmen-Beispiel '+clean(record.id)+'; Einzelscheiben ggf. abweichend';
   return 'Manuell/Standard, Quelle nicht erfasst';
 }
 function valveStatus(v){
   if(!v)return 'Keine Einstellung bestätigt (Druck/Kennlinie oder Leistung prüfen)';
   if(v.status==='ok'||v.status==='over')return 'Berechneter Vorschlag'+(v.status==='over'?' (>10 % über Ziel – prüfen)':'');
   if(v.status==='pressure-range')return 'Außerhalb zulässiger Differenzdruckgrenzen, kein bestätigter Vorschlag';
   if(v.status==='pressure-unverified')return 'Differenzdruck nicht nachgewiesen, nur Kandidat';
   if(v.status==='insufficient')return 'Keine ausreichend große Einstellung';
   if(v.status==='off')return 'Kein Durchfluss erforderlich';
   return 'Passende Herstellerkennlinie fehlt';
 }
 function thermalRef(model,rr,d){
   if(d.refZone)return model.thermalZones?.find(z=>z.id===d.refZone)?.name??'Referenzbereich';
   if(d.section?.contact)return d.section.contact.r.name;
   if(d.w){const p=Core.wallProps(model,rr.r,d.w),r=model.rooms.find(x=>x.id===p.boundary);
     if(d.section&&!d.section.contact&&!rr.r.walls[d.w.id]?.boundary)return 'Außen / nicht überdeckte Teilfläche';
     return p.boundary==='outside'?'Außen':p.boundary==='adiabatic'?'Kein Wärmeaustausch':r?.name??'Feste Nachbartemperatur';
   }
   if(d.id.startsWith('air'))return 'Außenluft';
   return 'Feste Referenztemperatur';
 }
 function designSnapshot(model,mode='design',live={},version='',when=new Date()){
   if(!Core.thermalExportReady(model))throw Error('Thermische Berichte sind bis zur vollständigen Wärmefreigabe gesperrt.');
   if(!Object.hasOwn(modes,mode))throw Error('Unbekannter Berichtsmodus.');
   const norm=Core.calc(model,'design'),current=mode==='design'?norm:Core.calc(model,mode,live);
   const name=clean(model.name||'Unbenanntes Projekt'),reportMode=modes[mode],heaterRoom=norm.rooms.filter(x=>!Core.isSpecial(x.r)),area=heaterRoom.reduce((s,x)=>s+x.g.area,0);
   const notes=[
     'Heizlast und Wärmebedarf sind stationäre Modellwerte, keine zertifizierte Normberechnung und keine gemessenen Wärmeströme.',
     'Wand-/Öffnungsflächen stammen aus den lichten Innenmaßen; Teilflächen und gemeinsame Flächen werden entsprechend dem Modell aufgeteilt.',
     'Transmission Q = U × A × (T innen − T gegen). Positiv = Verlust nach außen/ins Gegenüber, negativ = Zufluss. Raumheizlast max(0, Nettobelastung).',
     'Gemeinsame Wände können aus Sicht beider Räume erscheinen; keine Bauteilzeilen blind summieren. Projekt-Gesamtlast ist Summe der eigenen beheizten Raumlasten.',
     'Lüftung: 0,34 × Volumenstrom × Temperaturdifferenz, ggf. abzüglich Wärmerückgewinnung. In der Liveansicht sind Lüftungsansätze keine gemessenen Luftströme.',
     'Leere Zellen/Striche stehen für fehlende bzw. nicht anwendbare Werte, nicht für 0. Bei ungültigen Daten bleibt der betreffende Wärmefluss unbekannt.',
     'Heizkörper: passive Leistung und optionaler Lüfterzuschlag aus separaten Kennlinien; Auslegung mit eingestellt. Vor- und Rücklauf, kein Leistungszähler.',
     'Hydraulik: ausschließlich Normlast. Zielvolumenstrom Q/(1,163 × Spreizung); gegebenenfalls zusätzliche Kennlinien-Spreizung bei festem Vorlauf. Ventilwerte gelten nur bei passender Kennlinie und bekanntem Differenzdruck; keine automatische Anlagensteuerung.',
     'Heizkurve: Norm-Sollwerte, angenommene feste Systemspreizung und Testgrenze 90 °C. Keine Pumpen-/Rohrnetzberechnung oder Regelungsprognose.',
     'Quellenmaterial: U-Wert-Bibliothek IWU 2024 (Baualters-Modellannahmen), Purmo Compact 2016, IMI Heimeier Eclipse 10–150 l/h und Oventrop AQ 10–170 l/h (falls verwendet). Herstelleridentität und Anlagenbedingungen vor Verwendung prüfen.',
     'Bericht enthält nur modellrelevante Daten und gegebenenfalls verfügbare Messwerte, keine automatisch übernommenen HA-Entitäts- oder internen Modell-IDs.'
   ];
   const meta=[['Projekt',name],['Erstellt (UTC)',when.toISOString()],['Planer-Version',clean(version)],['Projektformat',model.version],['Aktiver Modus',reportMode],['Außen Norm °C',finite(norm.outside)],['Außen aktiver Modus °C',finite(current.outside)],['Außen Temperaturquelle aktiv',mode==='live'?(Number.isFinite(current.outside)?'HA-Temperatur (verfügbar)':'HA-Temperatur fehlt'):mode==='sim'?'Manueller Istwert':'Norm-Außentemperatur'],['Außen Messwert-Zeitpunkt UTC',mode==='live'&&Number.isFinite(current.outside)&&Number.isFinite(live.status?.outside?.at)?new Date(live.status.outside.at).toISOString():''],['Vorlauf °C',finite(model.flow)],['Rücklauf °C',finite(model.return)],['Systemspreizung K',finite(model.flow-model.return)],['Beheizte Räume',heaterRoom.length],['Beheizte Fläche m²',area],['Gesamt-Normheizlast W',norm.total],['Gesamt aktiver Modus W',current.total],['Status Norm',Number.isFinite(norm.total)?'Berechnet (Annahmen prüfen)':'Unvollständig'],['Status aktiv',Number.isFinite(current.total)?'Berechnet (Annahmen prüfen)':'Unvollständig']];
   const roomRows=[],surfaceRows=[],heaterRows=[],windowRows=[],referenceRows=[],curveRows=[];
   const currById=new Map(current.rooms.map(r=>[r.r.id,r]));
   const roomLabel=new Map(norm.rooms.map((rr,i)=>[rr.r.id,(i+1)+'. '+clean(rr.r.name)]));
   const partLabel=new Map(model.components.map((c,i)=>[c.id,Core.types[c.type]?.label+' '+(i+1)]));
   const fenstermodus=Core.fensterWertMethode(model),fensterQuellen=new Map();
   function fensterBerichtsquelle(c){
     if(!c||!['window','balcony'].includes(c.type))return null;
     if(!fensterQuellen.has(c.id)){
       const status=Core.fensterThermoStatus(c,fenstermodus),detail=status.detail,uw=finite(Core.bauteilUwert(model,c));
       const annahme=detail?'Glas/Platte/Rahmen/Randverbund; ganze Öffnung'+(status.freigabefaehig?'':' – Detailwerte nicht vollständig geprüft'):
        fenstermodus==='detail'?'Detailmodell unvollständig; kein aktiver Uw':
        (fenstermodus==='pauschal'?'Pauschal-Uw; Detailwerte nicht aktiv':'Keine aktiven detaillierten Glas-/Rahmendaten')+'; '+construction(c.uConstruction,uw);
       fensterQuellen.set(c.id,{detail,uw,annahme,teil:fenstermodus==='detail'&&!detail?'Detailmodell offen':'Pauschal-Uw'});
     }
     return fensterQuellen.get(c.id);
   }
      for(const nr of norm.rooms){
     const rr=currById.get(nr.r.id),r=nr.r,room=roomLabel.get(r.id),g=nr.g,status=[...new Set([...nr.warnings,...rr.warnings])].join(' · ');
     const shape=r.points?'Polygon':r.rects?.length>1?'Zusammengesetzte Fläche':'Rechteck';
     const ti=mode==='live'?live.status?.rooms?.[r.id]?.temps:null;
     const roomSource=mode==='design'?'Norm-Sollwert':mode==='sim'?'Manueller Istwert':Core.isSpecial(r)&&!r.sensor?'Manuelle Referenz':Number.isFinite(rr.T)?'HA-Temperatur (verfügbar)':'HA-Temperatur fehlt';
     roomRows.push([room,Core.isSpecial(r)?Core.zoneLabel(r)+' – Referenz':'Beheizter Raum',shape,g.bbox[2]-g.bbox[0],g.bbox[3]-g.bbox[1],r.h,g.area,g.area*r.h,nr.T,finite(rr.T),roomSource,ti?.at&&Number.isFinite(rr.T)?new Date(ti.at).toISOString():'',nr.total,nr.load,rr.total,rr.load,nr.power,rr.power,r.confirmed?'Geometrie bestätigt':'Geometrie vorläufig',status||'Keine Modellwarnung (keine Prüfung vor Ort)']);
     const nd=new Map(nr.details.map(d=>[d.id,d]));
     // Design and selected modes share geometry and detail keys. Never use design
     // reference/heat as a fallback for an unavailable live sensor.
     for(const d of rr.details){
       const n=nd.get(d.id),roomWall=d.w?d.w.id:'',unit=d.unit??(d.id==='air'?'m³':'m²'),component=d.c;
       const section=d.section,patch=d.patch;
       const w=component?component.width:patch?patch.width:section?section.hi-section.lo:d.w?.len;
       const h=component?component.height:patch?patch.height:section?section.z1-section.z0:d.w?r.h:null;
       const label=component?partLabel.get(component.id)??d.name:d.name;
       const record=component?.uConstruction??(d.w?r.walls[d.w.id]?.uConstruction:d.id.startsWith('ceil')?r.ceilConstruction:d.id.startsWith('floor')?r.floorConstruction:null);
       const material=unit==='m²'?patch?'Eigener U-Wert Teilfläche':fensterBerichtsquelle(component)?.annahme??(component&&Core.shutterBreakdown(component)?'Widerstandsmodell Rollladenkasten':construction(record,d.u)):'Lüftungsansatz im Modell';
       surfaceRows.push([room,label,roomWall,unit,finite(w),finite(h),finite(d.area),finite(d.u),clean(thermalRef(model,rr,d)),finite(n?.ref),finite(d.ref),finite(n?.q),finite(d.q),material,Number.isFinite(d.q)&&Number.isFinite(n?.q)?(component&&!component.confirmed?'Position vorläufig':'Berechnet'):'Fehlende/ungültige Angaben']);
     }
     for(const c of model.components.filter(c=>c.room===r.id)){
       if(c.type==='radiator'){
         const hd=Core.hydraulicDesign(model,nr,c),v=hd.valve,ref=c.radiatorReference,source=ref?'Purmo Compact 2016 Typ '+ref.type+(!Core.heizkoerperReferenzPasst(c)?' (Referenzabweichung: Bauart, Maße oder Nennwerte prüfen)':''):'Manuelle QN/Eingabe – Quelle prüfen';
         const f=c.fanCurve,fan=f?.enabled?f.extraQN:0,fanSource=f?.enabled?(Core.heizkoerperLuefterFreigegeben(c)?f.source:'Quelle fehlt oder Kennlinie ungültig – unbestätigt, nicht eingerechnet'):'Deaktiviert';
         heaterRows.push([room,partLabel.get(c.id),c.wall,c.width,c.height,finite(c.qn),finite(c.n),source,fan,f?.enabled?finite(f.n):null,fanSource,nr.thermalReview?.emitterReady===false?null:finite(Core.radiatorPower(c,model.flow,model.return,nr.T)),rr.thermalReview?.emitterReady===false?null:finite(Core.radiatorPower(c,model.flow,model.return,rr.T)),finite(hd.load),finite(hd.spread),finite(hd.designFlow),finite(hd.feasibleSpread),finite(hd.adjustedFlow),c.hydraulic?.valve??'',c.hydraulic?.mode==='flow'?'Durchflussbegrenzung':'kv',finite(c.hydraulic?.dpKPa),finite(v?.requiredKv??v?.kv),v?.setting??'',finite(v?.flow),finite(v?.min),finite(v?.max),statusNames[hd.status]??hd.status,valveStatus(v),c.confirmed?'Position bestätigt':'Position vorläufig']);
       }else if(['window','balcony'].includes(c.type)){
         const quelle=fensterBerichtsquelle(c),b=quelle.detail;
         if(b)for(const [i,p] of b.panes.entries())windowRows.push([room,partLabel.get(c.id),(Core.opaquePane(p)?'Opake Platte ':'Glasscheibe ')+(i+1),c.width,c.height,p.width,p.height,p.area,Core.opaquePane(p)?p.up:p.ug,Core.opaquePane(p)?p.panelPsi:p.psi,p.length,finite(c.uf),b.Ag,b.Af,quelle.uw,quelle.annahme,b.Ap]);
         else windowRows.push([room,partLabel.get(c.id),quelle.teil,c.width,c.height,null,null,null,null,null,null,null,null,null,quelle.uw,quelle.annahme]);
       }else if(c.type==='shutter'){
         const b=Core.shutterBreakdown(c),variant=Core.shutterVariants[c.shutterVariant]??'Rollladenkasten';if(Core.exteriorShutter(c))windowRows.push([room,partLabel.get(c.id),variant,c.width,c.height,null,null,null,null,null,null,null,null,null,null,'Außerhalb der thermischen Hülle; kein zusätzlicher Wärmeverlust und kein Wandabzug.']);else if(b)windowRows.push([room,partLabel.get(c.id),variant,c.width,c.height,null,null,null,null,null,null,null,null,null,b.U,'R Material '+fx(b.rMaterial,3)+'; Rsi '+fx(b.rsi,3)+'; Rse '+fx(b.rse,3)+' m²K/W']);else if(c.shutterVariant)windowRows.push([room,partLabel.get(c.id),variant,c.width,c.height,null,null,null,null,null,null,null,null,null,finite(c.u),'Pauschal-U, separat vermessene Kastenfläche ersetzt Wandfläche; '+construction(c.uConstruction,c.u)]);
       }
     }
   }
   for(const z of model.thermalZones??[])referenceRows.push([clean(z.name),z.mode==='balance'?'Berechnet (stationäre Bilanz)':z.mode==='sensor'?'Norm manuell; HA Ist bei Verfügbarkeit':'Manuelle Temperatur',finite(norm.referenceTemps?.[z.id]),finite(current.referenceTemps?.[z.id]),finite(z.outdoorH),Number.isFinite(current.referenceTemps?.[z.id])?'Referenz vorhanden (Annahmen prüfen)':'Referenz fehlt']);
   for(const t of [...new Set([-20,-15,-10,-5,0,5,10,15,20,model.outside])].filter(Number.isFinite).sort((a,b)=>a-b)){
     const x=Core.heatCurve(model,t,model.flow-model.return,90);
     curveRows.push([t,finite(x.load),finite(x.flow),finite(x.return),x.limiting??'',x.status==='ok'?'Modellwert':x.status==='off'?'Heizung aus':x.status==='infeasible'?'Nicht erreichbar / unvollständig':'Ungültige Eingaben',x.minReturn?'Rücklaufgrenze bestimmt Mindestvorlauf':'']);
   }
   return {name,version:clean(version),reportMode,when:when.toISOString(),meta,notes,sheets:[
     {name:'Überblick',header:['Angabe','Wert'],rows:[...meta,...notes.map((n,i)=>['Annahme '+(i+1),n])],widths:[32,85]},
     {name:'Räume',header:['Raum','Bereich','Raumform','Hüllmaß B m','Hüllmaß T m','Lichte Höhe m','Lichte Fläche m²','Volumen m³','Norm T °C','Aktiv T °C','Temperaturquelle aktiv','Zeitpunkt UTC (HA)','Norm netto W','Norm Heizlast W','Aktiv netto W','Aktiv Bedarf W','HK Leistung Norm W','HK Leistung aktiv W','Geometrie','Modellwarnungen'],rows:roomRows,widths:[25,23,23,15,15,15,15,15,13,13,30,26,15,16,15,16,18,18,25,60]},
     {name:'Wärmeflächen',header:['Raum','Bauteil / Teilfläche','Wandlage','Einheit','Bauteil B/L m','Bauteil H m','Fläche / Luftmenge','U W/(m²K)','Gegenseite','Norm Gegen °C','Aktiv Gegen °C','Norm Q W','Aktiv Q W','U-Wert / Annahme','Status'],rows:surfaceRows,widths:[25,30,12,12,15,15,18,14,25,16,16,15,15,75,35]},
     {name:'Fenster und Kästen',header:['Raum','Bauteil','Teil','Gesamt B m','Gesamt H m','Feld B m','Feld H m','Feld m²','Ug/Up W/(m²K)','Psi/Ψp W/(mK)','Randlänge m','Uf W/(m²K)','Glas gesamt m²','Rahmen gesamt m²','Uw gesamt W/(m²K)','Annahme','Platte gesamt m²'],rows:windowRows.map(r=>r.length===16?[...r,null]:r),widths:[25,24,23,15,15,15,15,15,16,15,15,16,18,18,19,65,18]},
     {name:'Heizkörper und Hydraulik',header:['Raum','Heizkörper','Wandlage','B m','H m','QN W (75/65/20)','Exponent n','Referenz / QN','Lüfter Zusatz-QN W','Lüfter n','Lüfter Quelle','HK Norm W','HK aktiv W','Normlast Anteil W','Zielspreizung K','Sollstrom l/h','Kennlinien-Spreizung K','Kennlinien-Strom l/h','Ventil / Quelle','Ventiltyp','Δp kPa','kv erforderlich','Voreinstellung / Kandidat','Voreinst. Durchfluss l/h','Δp min kPa','Δp max kPa','Auslegungsstatus','Ventilstatus','Position'],rows:heaterRows,widths:[25,18,12,12,12,18,13,42,18,13,30,16,16,18,18,16,20,20,45,24,14,16,20,20,14,14,36,55,22]},
     {name:'Temperaturreferenzen',header:['Referenz','Verfahren','Norm °C','Aktiv °C','Kopplung außen W/K','Status'],rows:referenceRows,widths:[30,45,15,15,24,50]},
     {name:'Heizkurve',header:['Außen °C','Heizlast W','Vorlauf erforderlich °C','Rücklauf °C','Begrenzender Raum','Status','Hinweis'],rows:curveRows,widths:[14,16,24,16,35,34,45]}
   ]};
 }
 const utf8=s=>{if(typeof TextEncoder!=='undefined')return new TextEncoder().encode(s);return Uint8Array.from(unescape(encodeURIComponent(s)),c=>c.charCodeAt(0));};
 const xml=s=>clean(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 function concat(parts){const out=new Uint8Array(parts.reduce((s,a)=>s+a.length,0));let p=0;for(const a of parts){out.set(a,p);p+=a.length;}return out;}
 function little(size){const a=new Uint8Array(size),v=new DataView(a.buffer);return {a,w:(o,x)=>v.setUint16(o,x,true),d:(o,x)=>v.setUint32(o,x,true)};}
 function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
 function zip(entries){
   const data=[],central=[];let off=0;
   for(const [name,content] of entries){const bn=utf8(name),body=utf8(content),crc=crc32(body),local=little(30),dir=little(46);
     local.d(0,0x04034b50);local.w(4,20);local.w(6,0x800);local.w(12,33);local.d(14,crc);local.d(18,body.length);local.d(22,body.length);local.w(26,bn.length);
     dir.d(0,0x02014b50);dir.w(4,20);dir.w(6,20);dir.w(8,0x800);dir.w(14,33);dir.d(16,crc);dir.d(20,body.length);dir.d(24,body.length);dir.w(28,bn.length);dir.d(42,off);
     data.push(local.a,bn,body);central.push(dir.a,bn);off+=local.a.length+bn.length+body.length;
   }
   const cd=concat(central),end=little(22);end.d(0,0x06054b50);end.w(8,entries.length);end.w(10,entries.length);end.d(12,cd.length);end.d(16,off);return concat([...data,cd,end.a]);
 }
 const xp='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const sheetNs='http://schemas.openxmlformats.org/spreadsheetml/2006/main',relNs='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkgNs='http://schemas.openxmlformats.org/package/2006/relationships';
 function colName(i){let n=i+1,x='';while(n){n--;x=String.fromCharCode(65+n%26)+x;n=Math.floor(n/26);}return x;}
 function cell(v,col,row,head=false){
   const r=colName(col)+row,style=head?1:typeof v==='number'?2:3;
   if(v===null||v===undefined||typeof v==='number'&&!Number.isFinite(v))return '<c r="'+r+'" s="'+style+'"/>';
   if(typeof v==='number')return '<c r="'+r+'" s="'+style+'"><v>'+String(round(v))+'</v></c>';
   // Always inline strings: no formula nodes, even for values beginning =,+,-,@.
   return '<c r="'+r+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
 }
 function worksheet(sheet){
   const all=[sheet.header,...sheet.rows],last=colName(sheet.header.length-1)+all.length;
   return xp+'<worksheet xmlns="'+sheetNs+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>'+sheet.widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+all.map((r,i)=>'<row r="'+(i+1)+'" ht="'+(i===0?32:Math.min(180,Math.max(18,Math.max(...r.map((v,j)=>typeof v==='string'?Math.ceil(v.length/Math.max(10,(sheet.widths[j]??20)-2))*15:15)))))+'" customHeight="1">'+r.map((v,j)=>cell(v,j,i+1,i===0)).join('')+'</row>').join('')+'</sheetData>'+(sheet.rows.length?'<autoFilter ref="A1:'+last+'"/>':'')+'</worksheet>';
 }
 function xlsx(report){
   const sheets=report.sheets,entries=[];
   entries.push(['[Content_Types].xml',xp+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>']);
   entries.push(['_rels/.rels',xp+'<Relationships xmlns="'+pkgNs+'"><Relationship Id="rId1" Type="'+relNs+'/officeDocument" Target="xl/workbook.xml"/></Relationships>']);
   entries.push(['xl/workbook.xml',xp+'<workbook xmlns="'+sheetNs+'" xmlns:r="'+relNs+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>']);
   entries.push(['xl/_rels/workbook.xml.rels',xp+'<Relationships xmlns="'+pkgNs+'">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+relNs+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rIdStyles" Type="'+relNs+'/styles" Target="styles.xml"/></Relationships>']);
   entries.push(['xl/styles.xml',xp+'<styleSheet xmlns="'+sheetNs+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="0.########"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF19455A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>']);
   sheets.forEach((s,i)=>entries.push(['xl/worksheets/sheet'+(i+1)+'.xml',worksheet(s)]));
   return zip(entries);
 }
 // PDF uses base-14 Helvetica with WinAnsi; encode all text as HEX, never raw
 // operators. German/Latin letters and symbols are kept; uncommon Unicode math
 // glyphs and arrows transliterate explicitly. Pages, xref and streams are real PDF.
 const winMap={'€':128,'‚':130,'ƒ':131,'„':132,'…':133,'†':134,'‡':135,'ˆ':136,'‰':137,'Š':138,'‹':139,'Œ':140,'Ž':142,'‘':145,'’':146,'“':147,'”':148,'•':149,'–':150,'—':151,'˜':152,'™':153,'š':154,'›':155,'œ':156,'ž':158,'Ÿ':159};
 function latin(s){return clean(s).replace(/[Δδ]/g,'Delta').replace(/[Λλ]/g,'Lambda').replace(/[Ψψ]/g,'Psi').replace(/≥/g,'>=').replace(/≤/g,'<=').replace(/≠/g,'!=').replace(/−/g,'-').replace(/→/g,'->').replace(/←/g,'<-').replace(/[⚠🔒]/gu,'!').replace(/[^\x20-\x7e\xa0-\xff€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n\r]/g,'?');}
 const hex=s=>Array.from(latin(s),c=>(winMap[c]??(c.charCodeAt(0)<=255?c.charCodeAt(0):63)).toString(16).padStart(2,'0')).join('');

 function wrap(value,width,size=8.5){
   const s=typeof value==='number'?fx(value,2):value==null?'–':latin(value);
   const max=Math.max(2,width),rows=[];
   const measure=v=>Array.from(v).reduce((n,c)=>n+(c==='W'||c==='M'||c==='@'?.98:/[A-ZÄÖÜ]/.test(c)?.77:/[ilI.,:; !|']/ .test(c)?.35:/[mw]/.test(c)?.85:.65)*size,0);
   for(const para of s.split(/\r?\n/)){let line='';for(let word of para.split(/\s+/)){
       while(measure(word)>max){if(line){rows.push(line);line='';}let k=1;while(k<word.length&&measure(word.slice(0,k+1))<=max)k++;rows.push(word.slice(0,k));word=word.slice(k);}
       if(line&&measure(line+' '+word)>max){rows.push(line);line='';}line+=(line?' ':'')+word;
     }rows.push(line);}
   return rows.length?rows:[''];
 }
 function pdf(report){
   const W=842,H=595,L=32,R=810,B=42,bodyW=R-L,pages=[];let ops=[],y=73;
   const text=(x,top,s,size=8.5,bold=false,color='0.11 0.17 0.21')=>ops.push('BT /'+(bold?'F2':'F1')+' '+size+' Tf '+color+' rg 1 0 0 1 '+x.toFixed(2)+' '+(H-top).toFixed(2)+' Tm <'+hex(s)+'> Tj ET');
   const rect=(x,top,w,h,color)=>ops.push(color+' rg '+x.toFixed(2)+' '+(H-top-h).toFixed(2)+' '+w.toFixed(2)+' '+h.toFixed(2)+' re f');
   function finish(){if(!ops.length)return;rect(L,H-35,bodyW,.7,'0.5 0.64 0.69');text(L,H-19,'Home-Thermobuilder | Modellbericht | '+report.when.slice(0,10),8);text(R-68,H-19,'Seite '+(pages.length+1),8);pages.push(ops.join('\n')+'\n');ops=[];}
   function start(title){finish();y=60;rect(0,0,W,42,'0.09 0.22 0.29');text(L,25,'HOME-THERMOBUILDER  |  '+title,15,true,'1 1 1');text(L,53,latin(report.name).slice(0,100)+'  |  '+report.reportMode,9);y=73;}
   function rowHeight(lines,size=8.5){return lines*Math.max(10,size+2)+8;}
   function table(title,heads,rows,widths){
     start(title);let rowNo=0;
     const cols=widths.map(v=>v*bodyW/widths.reduce((a,b)=>a+b,0));
     function header(){const wr=heads.map((s,i)=>wrap(s,cols[i]-10,9)),h=rowHeight(Math.max(...wr.map(v=>v.length)),9);rect(L,y,bodyW,h,'0.11 0.31 0.40');let x=L;for(const [i,v] of wr.entries()){for(const [j,l] of v.entries())text(x+5,y+11+j*11,l,9,true,'1 1 1');x+=cols[i];}y+=h;}
     header();
     if(!rows.length)rows=[['Keine Einträge']];
     for(const row of rows){
       const wr=cols.map((_,i)=>wrap(row[i],cols[i]-10)),lines=Math.max(...wr.map(v=>v.length));
       // Split long analytical/user data across pages instead of truncating. Repeat
       // the table header and show the leading identity again on continuation.
       let offset=0;
       while(offset<lines){let max=Math.floor((H-B-y-8)/10.5);if(max<1){start(title+' (Fortsetzung)');header();max=Math.floor((H-B-y-8)/10.5);}
         const count=Math.max(1,Math.min(lines-offset,max)),h=rowHeight(count);
         rect(L,y,bodyW,h,(rowNo%2?'0.94 0.97 0.98':'0.99 0.99 0.99'));let x=L;
         for(const [i,v] of wr.entries()){const ls=v.slice(offset,offset+count);if(i===0&&offset>0&&!ls.length)text(x+5,y+12,latin(row[0]).slice(0,Math.floor((cols[0]-10)/5))+'…',8.5,true);
           for(const [j,l] of ls.entries())text(x+5,y+12+j*10.5,l);x+=cols[i];}
         y+=h;offset+=count;if(offset<lines){start(title+' (Fortsetzung)');header();}
       }
       rowNo++;
     }
   }
   const sheet=name=>report.sheets.find(s=>s.name===name);
   table('Projektübersicht und Modellannahmen',['Angabe','Wert'],[...report.meta,...report.notes.map((n,i)=>['Annahme '+(i+1),n])],[2,5]);
   const rooms=sheet('Räume').rows;table('Räume und Heizlast',['Raum und Bereich','Lichte Maße und Fläche','Temperaturen / Quelle','Heizlast und HK (Norm / aktiv)','Status / Warnungen'],rooms.map(r=>[r[0]+'; '+r[1],r[2]+'; Hüllmaß '+fx(r[3])+' x '+fx(r[4])+' m; Höhe '+fx(r[5])+' m; '+fx(r[6])+' m²; '+fx(r[7])+' m³','Norm '+fx(r[8])+' °C; Aktiv '+fx(r[9])+' °C; '+r[10]+(r[11]?'; '+r[11]:''),'Netto '+fx(r[12])+' / '+fx(r[14])+' W; Last '+fx(r[13])+' / '+fx(r[15])+' W; HK '+fx(r[16])+' / '+fx(r[17])+' W',r[18]+'; '+r[19]]),[1.4,1.65,1.5,1.7,2.1]);
   table('Bauteilflächen und Wärmeströme',['Raum / Bauteil','Maße / Fläche / U','Gegenseite / °C Norm / aktiv','Q Norm / aktiv [W]','Annahmen / Status'],sheet('Wärmeflächen').rows.map(r=>[r[0]+' / '+r[1]+(r[2]?' ('+r[2]+')':''),fx(r[4])+' x '+fx(r[5])+' m; '+fx(r[6])+' '+r[3]+'; U '+fx(r[7],3),r[8]+'; '+fx(r[9])+' / '+fx(r[10]),fx(r[11])+' / '+fx(r[12]),r[13]+'; '+r[14]]),[1.6,1.3,1.3,1,2.7]);
   table('Fenster, Glas und Rollladenkästen',['Raum / Bauteil / Teil','Gesamt- / Scheibenmaße','Glas-/Randkennwerte','Gesamtwerte','Annahme'],sheet('Fenster und Kästen').rows.map(r=>[r[0]+' / '+r[1]+' / '+r[2],fx(r[3])+' x '+fx(r[4])+' m; Glas '+fx(r[5])+' x '+fx(r[6])+' m','Ag '+fx(r[7])+' m²; Ug '+fx(r[8],3)+'; Psi '+fx(r[9],3)+'; Rand '+fx(r[10])+' m','Uf '+fx(r[11],3)+'; Ag '+fx(r[12])+' m²; Af '+fx(r[13])+' m²; U '+fx(r[14],3),r[15]]),[1.7,1.5,1.4,1.45,2]);
   table('Heizkörperauslegung und hydraulischer Abgleich',['Raum / Heizkörper','QN / Kennlinien / Quelle','Leistung / Normlast / Volumenstrom','Ventil / Druck / Einstellung','Status'],sheet('Heizkörper und Hydraulik').rows.map(r=>[r[0]+' / '+r[1]+' ('+r[2]+')\n'+fx(r[3])+' x '+fx(r[4])+' m','QN '+fx(r[5])+' W; n '+fx(r[6],4)+'; '+r[7]+'; Lüfter '+fx(r[8])+' W; n '+fx(r[9],3)+'; '+r[10],'HK Norm '+fx(r[11])+' / aktiv '+fx(r[12])+' W; Last '+fx(r[13])+' W; Ziel '+fx(r[14])+' K, '+fx(r[15])+' l/h; Kennlinie '+fx(r[16])+' K, '+fx(r[17])+' l/h',r[18]+'; '+r[19]+'; Δp '+fx(r[20])+' kPa; kv '+fx(r[21],4)+'; Vorschlag/Kandidat '+(r[22]||'–')+'; '+fx(r[23])+' l/h; zulässig '+fx(r[24])+'–'+fx(r[25])+' kPa',r[26]+'; '+r[27]+'; '+r[28]]),[1.3,1.6,2,2,1.5]);
   table('Temperaturreferenzen',sheet('Temperaturreferenzen').header,sheet('Temperaturreferenzen').rows,[2,2,1,1,1.2,2.2]);
   table('Erforderliche Heizkurve',sheet('Heizkurve').header,sheet('Heizkurve').rows,[1,1,1.3,1,1.6,1.6,2]);
   finish();
   const objects=['<< /Type /Catalog /Pages 2 0 R >>','', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
   const kids=[];for(const content of pages){const pid=objects.length+1,cid=pid+1;kids.push(pid+' 0 R');objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+cid+' 0 R >>','<< /Length '+content.length+' >>\nstream\n'+content+'endstream');}
   objects[1]='<< /Type /Pages /Count '+pages.length+' /Kids ['+kids.join(' ')+'] >>';
   let result='%PDF-1.4\n% Generated locally\n',offsets=[0];for(const [i,o] of objects.entries()){offsets.push(result.length);result+=(i+1)+' 0 obj\n'+o+'\nendobj\n';}
   const xref=result.length;result+='xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(v=>String(v).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n';return utf8(result);
 }
 return {designSnapshot,xlsx,pdf};
})();
