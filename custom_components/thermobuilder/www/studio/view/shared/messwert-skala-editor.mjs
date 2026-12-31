import {messwertSkalenDefinitionen,sichereMesswertSkala,validiereMesswertSkala,messwertSkalenLegende} from '../../model/shared/messwert-farbskala.mjs?v=1.1.68';

/** One editor for separate humidity/CO2 preferences. No model or HA operations here. */
export function erstelleMesswertSkalaEditor({dialog,knoepfe,lesen,speichern,vorschau}){
 const doc=dialog.ownerDocument,$=id=>doc.getElementById(id),felder=$('messskala-felder'),meldung=$('messskala-meldung'),balken=$('messskala-vorschau'),paletten=$('messskala-paletten'),speichernKnopf=$('messskala-speichern');
 let art=null,inputs=[],timer=null;
 const stop=()=>{clearTimeout(timer);timer=null;};
 const entwurf=()=>validiereMesswertSkala(art,{anker:inputs.map(([wert,farbe])=>[wert.value.trim()===''?NaN:Number(wert.value),farbe.value])});
 const renderVorschau=(live=true)=>{stop();try{
  const skala=entwurf(),min=skala.anker[0][0],max=skala.anker.at(-1)[0];
  balken.style.background='linear-gradient(to right,'+skala.anker.map(([wert,farbe])=>farbe+' '+(wert-min)/(max-min)*100+'%').join(',')+')';
  meldung.textContent=messwertSkalenLegende(art,skala).map(([,label])=>label).join(' | ');speichernKnopf.disabled=false;
  if(live){const ziel=art;timer=setTimeout(()=>{timer=null;if(dialog.open&&art===ziel)vorschau(ziel,skala);},180);}
 }catch(fehler){meldung.textContent=fehler.message;speichernKnopf.disabled=true;}};
 const zeigen=skala=>{for(const [i,[wert,farbe]] of skala.anker.entries()){inputs[i][0].value=String(wert);inputs[i][1].value=farbe;}};
 function oeffnen(ziel){
  if(dialog.open)return;if(art){stop();vorschau(art,null);}art=ziel;const definition=messwertSkalenDefinitionen[art],skala=sichereMesswertSkala(art,lesen(art));$('messskala-titel').textContent=definition.titel+' · Farben';felder.replaceChildren();paletten.replaceChildren();inputs=[];
  for(const [index,[wert,farbe]] of skala.anker.entries()){
   const gruppe=doc.createElement('div');gruppe.className='binding-grid';
   const label=doc.createElement('label'),farblabel=doc.createElement('label'),eingabe=doc.createElement('input'),farbeingabe=doc.createElement('input');
   label.textContent='Grenze '+(index+1)+' ['+definition.einheit+']';eingabe.type='number';eingabe.min=String(definition.min);eingabe.max=String(definition.max);eingabe.step='any';eingabe.value=String(wert);eingabe.dataset.messskalaWert=String(index);eingabe.oninput=()=>renderVorschau();label.append(eingabe);
   farblabel.textContent='Farbe '+(index+1);farbeingabe.type='color';farbeingabe.value=farbe;farbeingabe.dataset.messskalaFarbe=String(index);farbeingabe.oninput=()=>renderVorschau();farblabel.append(farbeingabe);
   gruppe.append(label,farblabel);felder.append(gruppe);inputs.push([eingabe,farbeingabe]);
  }
  const beispiele=art==='humidity'?[
   ['Standard',definition.standard.anker.map(p=>p[1])],['Blau – Mint – Orange',['#2878df','#67e2c4','#ff9569']],['Kontrast',['#563c9c','#f2dfb6','#c34c18']]
  ]:[
   ['Standard',definition.standard.anker.map(p=>p[1])],['Grün – Gelb – Rot',['#1a956a','#78ba46','#ebc44d','#d63245']],['Kontrast',['#2878df','#67e2c4','#e9b86a','#b32857']]
  ];
  for(const [name,farben] of beispiele){const knop=doc.createElement('button');knop.type='button';knop.className='button skala-palettenknopf';const muster=doc.createElement('span');muster.className='skala-farbstreifen';muster.style.background='linear-gradient(to right,'+farben.join(',')+')';muster.setAttribute('aria-hidden','true');knop.append(muster,name);knop.onclick=()=>{farben.forEach((farbe,index)=>inputs[index][1].value=farbe);renderVorschau();};paletten.append(knop);}
  dialog.showModal();renderVorschau(false);
 }
 for(const [ziel,knopf] of Object.entries(knoepfe))knopf.onclick=()=>oeffnen(ziel);
 $('messskala-standard').onclick=()=>{zeigen(messwertSkalenDefinitionen[art].standard);renderVorschau();};
 $('messskala-abbrechen').onclick=()=>dialog.close();dialog.addEventListener('close',()=>{if(dialog.open)return;stop();if(art)vorschau(art,null);art=null;});
 speichernKnopf.onclick=()=>{try{stop();speichern(art,entwurf());dialog.close();}catch(fehler){meldung.textContent=fehler.message;}};
}
