/* The selection is a view change, not a model change. Keep unrelated form DOM intact. */
function erstelleLayoutRenderAblauf({modellstand,auswahlDarstellen,allesDarstellen}){
 let letzterBerechneterStand=null;
 function vollstaendig(animate=false){allesDarstellen(animate);letzterBerechneterStand=modellstand();}
 function auswahl(animate=false){const stand=modellstand();if(letzterBerechneterStand===null||stand!==letzterBerechneterStand){vollstaendig(animate);return 'modell';}auswahlDarstellen(animate);return 'auswahl';}
 return Object.freeze({vollstaendig,auswahl});
}
