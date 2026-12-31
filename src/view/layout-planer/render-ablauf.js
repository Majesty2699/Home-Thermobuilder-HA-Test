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
