/* Explicit adoption of schematic glass geometry. The view never treats a
 * placeholder as an entered measure or persists a partly edited draft. */
const FenstermassEditor=(()=>{
 const glasIds=['cgw','cgh'],rahmenIds=['cfl','cfr','cft','cfb'];
 function feld(num,id,label,gespeichert,vorschlag,min,max,schritt,wide=false){
  return num(id,label,gespeichert,min,max,schritt,wide,gespeichert==null&&Number.isFinite(vorschlag)?'Vorgabe: '+String(vorschlag).replace('.',','):null);
 }
 function wireUngemessen({document,bauteil,core,parseLength,change,status}){
  const $=id=>document.getElementById(id);
  const rueckmeldung=text=>{const e=$('fenster-mass-entwurf');if(e)e.textContent=text;status(text);};
  const ids=[...glasIds,...rahmenIds];
  const eingegeben=id=>$(id)?.value?.trim()??'';
  const original=id=>$(id)?.getAttribute('value')??'';
  const entwurfOffen=()=>ids.some(id=>eingegeben(id)!==original(id));
  const pruefe=(ids,unit)=>ids.map(id=>{
   const e=$(id),v=parseLength(e.value,unit);
   if(!Number.isFinite(v)||v<+e.min-1e-8||v>+e.max+1e-8)throw Error('Bitte gültige Maße im angegebenen Bereich eingeben.');
   return v;
  });
  const uebernehme=(gruppe,art)=>{
   if(!gruppe.every(id=>eingegeben(id)!=='')){rueckmeldung(art==='glas'?'Entwurf: Glasbreite und Glashöhe eingeben. Noch nichts gespeichert.':'Entwurf: alle vier Rahmenbreiten eingeben. Noch nichts gespeichert.');return;}
   if(gruppe.some(id=>$(id)?.disabled)){rueckmeldung('Objektmaße zuerst ausdrücklich entsperren.');return;}
   try{
    const v=pruefe(gruppe,art==='glas'?'m':'mm'),kandidat=JSON.parse(JSON.stringify(bauteil)),anwenden=c=>art==='glas'?core.setWindowGlass(c,null,v[0],v[1]):core.setWindowFrame(c,{left:v[0]/1000,right:v[1]/1000,top:v[2]/1000,bottom:v[3]/1000});
    anwenden(kandidat);change(()=>anwenden(bauteil),'Glas-/Rahmenmaße vollständig übernommen.');
   }catch(e){rueckmeldung(e.message);}
  };
  for(const id of glasIds)$(id)?.addEventListener('change',()=>uebernehme(glasIds,'glas'));
  for(const id of rahmenIds)$(id)?.addEventListener('change',()=>uebernehme(rahmenIds,'rahmen'));
  $('window-glasmasse-bestaetigen')?.addEventListener('click',()=>{
   if(entwurfOffen()){rueckmeldung('Bitte begonnene Maß-Eingabe vervollständigen oder leeren. Die Zeichnungsvorgabe überschreibt keinen Entwurf.');return;}
   change(()=>{const masse=core.windowGeometry(bauteil);if(bauteil.panes||masse.measured)throw Error('Glasmaße liegen bereits ausdrücklich vor.');core.setWindowFrame(bauteil,masse);},'Zeichnungsvorgabe ausdrücklich als Glasgeometrie übernommen. Detail-Uw wird bei vollständigen Werten berechnet.');
  });
 }
 return Object.freeze({feld,wireUngemessen});
})();
