/* Guided, explicit input table. Preview is bound to the exact model and row
 * values; opening, detecting or typing does not mutate the project. */
const WanddickenEditor=(()=>{
 const kategorien={inside:'Innenwand',outside:'Außenwand',neighbor:'Nachbar / Referenz'};
 function markup(){return '<details class="rect" id="wanddicken-vorgaben"><summary>Globale Wanddicken-Vorlagen</summary><p class="small">1. Wanddicken aus dem Grundriss ermitteln oder selbst eingeben. 2. U-Wert direkt wählen oder aus Material und λ berechnen. 3. Vorschau prüfen und übernehmen. Eindeutige Vorlagen innerhalb ±1 mm werden zugeordnet; Maße bleiben unverändert. Ohne eindeutige Vorlage bleibt U = 0 zur Prüfung. Individuelle Werte und bestätigte Räume bleiben geschützt.</p><div class="inspector-actions"><button id="wd-erkennen" type="button">Wanddicken aus Grundriss ermitteln</button><button id="wd-add" type="button">+ Wanddicke</button></div><p id="wd-erkannt" class="small" role="status"></p><div id="wd-zeilen"></div><label><input id="wd-bestand" type="checkbox"> Freie, bisherige pauschale Werte und Standardgruppen neu zuordnen</label><div class="inspector-actions"><button id="wd-vorschau" type="button">Vorschau</button><button id="wd-anwenden" type="button" disabled>Vorlagen übernehmen</button></div><pre id="wd-ergebnis" class="small" style="white-space:pre-wrap;max-height:180px;overflow:auto" role="status"></pre></details>';}
 function wire({document,modellLesen,core,materialien,change,status}){
  const $=id=>document.getElementById(id),root=$('wd-zeilen');if(!root)return;let vorschau=null;
  const clear=()=>{vorschau=null;$('wd-anwenden').disabled=true;$('wd-ergebnis').textContent='';};
  const feld=(box,k)=>box.querySelector('[data-wd='+k+']');
  const mmLesen=box=>{const cm=feld(box,'cm').valueAsNumber;return Math.abs(cm*10-Math.round(cm*10))<1e-8?Math.round(cm*10):NaN;};
  const materialLesen=box=>({name:feld(box,'name').value.trim(),lambda:feld(box,'lambda').valueAsNumber,provenance:feld(box,'provenance').value});
  function add(row={kind:'inside',mm:null,u:null}){
   const box=document.createElement('div');box.className='rect';box.dataset.wdZeile='true';
   box.innerHTML='<div class="form-grid"><label>Wandart<select data-wd="kind">'+Object.entries(kategorien).map(([v,n])=>'<option value="'+v+'">'+n+'</option>').join('')+'</select></label><label>Nennwanddicke [cm]<input data-wd="cm" type="number" min="1" max="300" step="0.1"></label><label>Berechnung<select data-wd="method"><option value="direct">U-Wert bekannt</option><option value="material">Aus Material / λ</option></select></label><label data-wd-area="direct">U [W/m²K]<input data-wd="u" type="number" min="0.001" max="20" step="0.001"></label></div><div class="form-grid" data-wd-area="material" hidden><label>Materialvorschlag<select data-wd="catalog"><option value="">Eigene Angaben</option></select></label><label>Material<input data-wd="name" type="text" maxlength="80"></label><label>λ [W/(m·K)]<input data-wd="lambda" type="number" min="0.001" max="500" step="0.001"></label><label>Herkunft<select data-wd="provenance"><option value="estimated">Material / λ geschätzt</option><option value="derived">Material und λ belegt</option></select></label><p class="small" data-wd="result" role="status"></p><p class="small" data-wd="catalog-source"></p></div><p class="small" data-wd="detected"></p><button type="button" data-wd="remove">Entfernen</button>';
   // Populate with text, not unescaped manufacturer/material names.
   for(const [i,[name,lambda]] of (materialien?.materials??[]).entries())if(Number.isFinite(lambda)&&lambda>0){const opt=document.createElement('option');opt.value=String(i);opt.textContent=name+' · λ '+String(lambda).replace('.',',');feld(box,'catalog').append(opt);}
   feld(box,'kind').value=row.kind;feld(box,'cm').value=row.mm===null?'':row.mm/10;feld(box,'u').value=row.u??'';
   feld(box,'method').value=row.material?'material':'direct';feld(box,'name').value=row.material?.name??'';feld(box,'lambda').value=row.material?.lambda??'';feld(box,'provenance').value=row.material?.provenance??'estimated';
   if(row.anzahl)feld(box,'detected').textContent=row.anzahl+' physische Wand/Wände mit dieser erfassten Dicke. Nennmaß vor Übernahme prüfen.';
   const aktualisieren=()=>{
    const material=feld(box,'method').value==='material';
    box.querySelector('[data-wd-area=direct]').hidden=material;box.querySelector('[data-wd-area=material]').hidden=!material;
    if(material){try{const art=feld(box,'kind').value,mm=mmLesen(box),m=materialLesen(box),[ri,re]=core.wandUebergangswiderstaende(art),u=core.wanddickenMaterialU(art,mm,m);
     feld(box,'result').textContent='Rsi '+core.fmt(ri,2)+' + d/λ + '+(art==='outside'?'Rse ':'Rsi Gegenseite ')+core.fmt(re,2)+' m²K/W · U = '+core.fmt(u,3)+' W/(m²K) (homogene Wand, Nennmaß).';
    }catch(e){feld(box,'result').textContent=e.message;}}
   };
   feld(box,'catalog').onchange=()=>{const v=feld(box,'catalog').value;if(v!==''){const [name,lambda,quelle]=materialien.materials[Number(v)];feld(box,'name').value=name;feld(box,'lambda').value=lambda;feld(box,'provenance').value='estimated';const p=feld(box,'catalog-source');p.textContent='λ-Richtwert, kein Materialnachweis.';if(quelle){const a=document.createElement('a');a.textContent=' Quelle';a.href=quelle;a.target='_blank';a.rel='noopener noreferrer';p.append(a);}}aktualisieren();clear();};
   for(const key of ['name','lambda'])feld(box,key).addEventListener('input',()=>{feld(box,'catalog').value='';feld(box,'catalog-source').textContent='';});
   box.addEventListener('input',()=>{aktualisieren();clear();});box.addEventListener('change',()=>{aktualisieren();clear();});
   feld(box,'remove').onclick=()=>{box.remove();clear();};root.append(box);aktualisieren();
  }
  for(const row of WanddickenVorgaben.vorlagen(modellLesen()))add(row);
  $('wd-add').onclick=()=>{add();clear();};$('wd-bestand').onchange=clear;
  const lesen=()=>Array.from(root.querySelectorAll('[data-wd-zeile]')).map(box=>({kind:feld(box,'kind').value,mm:mmLesen(box),...(feld(box,'method').value==='material'?{material:materialLesen(box)}:{u:feld(box,'u').valueAsNumber})}));
  $('wd-erkennen').onclick=()=>{try{const rows=lesen(),vorschlaege=WanddickenVorgaben.erfasseWanddicken(modellLesen(),core,rows);for(const v of vorschlaege)add(v);$('wd-erkannt').textContent=vorschlaege.length?vorschlaege.length+' noch nicht zugeordnete gemessene/eingetragene Dicken vorgeschlagen. Nahe Maße bei Bedarf auf ein Nennmaß zusammenfassen; U oder Material ergänzen.':'Keine weiteren eindeutigen, eingetragenen Wanddicken erkannt.';clear();}catch(e){status('Vorhandene Vorlagen zuerst vervollständigen. '+e.message);}};
  $('wd-vorschau').onclick=()=>{try{const modell=modellLesen(),rows=lesen(),bestand=$('wd-bestand').checked,plan=WanddickenVorgaben.vorschau(modell,rows,core,{bestand});vorschau={modell:JSON.stringify(modell),rows,bestand};$('wd-anwenden').disabled=!!plan.blockiert.length;const bezeichnung=x=>(modell.rooms.find(r=>r.id===x.raum)?.name??x.raum)+' / '+x.wand;$('wd-ergebnis').textContent=plan.treffer.filter(x=>x.u>0).length+' passende Vorlagen; '+plan.treffer.filter(x=>x.u===0).length+' offen (U=0); '+plan.geschuetzt.length+' geschützt.\n'+[...plan.treffer,...plan.geschuetzt,...plan.blockiert].map(x=>bezeichnung(x)+': '+(Number.isFinite(x.mm)?x.mm/10+' cm · ':'')+(Number.isFinite(x.u)?core.fmt(x.u,3)+' W/(m²K) · ':'')+x.grund).join('\n');}catch(e){clear();status(e.message);}};
  $('wd-anwenden').onclick=()=>{const aktuell=lesen(),bestand=$('wd-bestand').checked;if(!vorschau||vorschau.modell!==JSON.stringify(modellLesen())||JSON.stringify(aktuell)!==JSON.stringify(vorschau.rows)||bestand!==vorschau.bestand){clear();status('Vorschau erneuern.');return;}change(()=>WanddickenVorgaben.anwenden(modellLesen(),aktuell,core,{bestand}),'Wanddicken-Vorlagen übernommen; ungeklärte Werte bleiben 0 zur Prüfung.');};
 }
 return {markup,wire};
})();
