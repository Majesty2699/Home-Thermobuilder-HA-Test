/* Reine Statistik-Auswertung, keine HA-Kommunikation. */
const HOUR=3600000,finite=wert=>typeof wert==='number'&&Number.isFinite(wert);
// HA Recorder hourly cumulative sum, with distinct coverage for each rolling period.
export const energieStatistikZeitraeume=Object.freeze([24,168,720]);
export function energieStatistikAuswerten(zeilen,ende){
 if(!Number.isSafeInteger(ende)||ende%HOUR!==0||!Array.isArray(zeilen)||zeilen.length>722)throw Error('Ungültiger Statistikzeitraum');
 const stunden=new Map(),doppelt=new Set();for(const zeile of zeilen){if(!zeile||!Number.isSafeInteger(zeile.start)||zeile.start%HOUR!==0||zeile.end!==zeile.start+HOUR||zeile.start<ende-721*HOUR||zeile.end>ende)continue;if(stunden.has(zeile.start)){doppelt.add(zeile.start);continue;}stunden.set(zeile.start,Number.isFinite(zeile.sum)?zeile.sum:null);}
 const result={};for(const anzahl of energieStatistikZeitraeume){let kwh=null,abdeckung=0,ungueltig=0;const start=ende-anzahl*HOUR;for(let zeit=start;zeit<ende;zeit+=HOUR){if(doppelt.has(zeit)||doppelt.has(zeit-HOUR))continue;const vorher=stunden.get(zeit-HOUR),nachher=stunden.get(zeit);if(!finite(vorher)||!finite(nachher))continue;const delta=nachher-vorher;if(!finite(delta)||delta<0){ungueltig++;continue;}kwh=(kwh??0)+delta;abdeckung++;}result[anzahl]={start,end:ende,value:kwh,coveredHours:abdeckung,totalHours:anzahl,invalidHours:ungueltig};}return result;
}
