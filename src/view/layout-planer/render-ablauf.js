/* The selection is a view change, not a model change. Keep unrelated form DOM intact. */
function erstelleLayoutRenderAblauf({modellstand,auswahlDarstellen,allesDarstellen}){
 let letzterBerechneterStand=null;
 function vollstaendig(animate=false){allesDarstellen(animate);letzterBerechneterStand=modellstand();}
 function auswahl(animate=false){const stand=modellstand();if(letzterBerechneterStand===null||stand!==letzterBerechneterStand){vollstaendig(animate);return 'modell';}auswahlDarstellen(animate);return 'auswahl';}
 return Object.freeze({vollstaendig,auswahl});
}

/** Only visible panes invoke their expensive geometry generation. When a tab is
 * revealed, the caller repaints it from the current model, not an old DOM. */
function zeichneSichtbareLayoutAnsichten(ansicht,zeichneGrundriss,zeichneDreidimensional){
 if(!['both','plan','iso'].includes(ansicht))throw Error('Unbekannte Layoutansicht');
 const ergebnis=[];
 if(ansicht!=='iso')ergebnis.push(['plan',zeichneGrundriss()]);
 if(ansicht!=='plan')ergebnis.push(['iso',zeichneDreidimensional()]);
 return ergebnis;
}

/** Geometriepruefungen bleiben synchron; nur die teure Vorschau wird gebuendelt.
 * Pro Frame wird der aktuelle Modellstand einmal berechnet und dargestellt.
 * Ein Abbruch/Commit verwirft die Vorschau, da er selbst vollstaendig rendert. */
function erstelleBewegungsRenderAblauf({frameAnfordern,frameAbbrechen,berechnen,raumliste,inspektor,ansichten,ergebnisse}){
 let vorgemerkt=null,frame=null,serie=0;
 function ausfuehren(){
  const arbeit=vorgemerkt;vorgemerkt=null;frame=null;if(!arbeit)return;
  if(arbeit.berechnen)berechnen();
  if(arbeit.raumliste)raumliste();
  if(arbeit.inspektor)inspektor();
  ansichten();if(arbeit.berechnen)ergebnisse();
 }
 function anfordern({modell=false,baum=false,eigenschaften=false}={}){
  vorgemerkt??={berechnen:false,raumliste:false,inspektor:false};
  vorgemerkt.berechnen||=modell;vorgemerkt.raumliste||=baum;vorgemerkt.inspektor||=eigenschaften;
  if(!frameAnfordern){ausfuehren();return;}
  if(frame!==null)return;
  const aktuelleSerie=++serie;
  frame=frameAnfordern(()=>{if(aktuelleSerie===serie)ausfuehren();});
 }
 function verwerfen(){++serie;if(frame!==null)frameAbbrechen?.(frame);frame=null;vorgemerkt=null;}
 return Object.freeze({anfordern,verwerfen});
}
