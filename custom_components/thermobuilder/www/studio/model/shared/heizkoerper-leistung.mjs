/* Reine Heizkörper-Fachlogik, ohne View oder HA-Zugriff. */
const finite=Number.isFinite;
/** Passive model output under quasi-steady conditions, separately from water-side energy transport.
 * Actual measured room temperature only, no target substitution. No assumed flow or interpolation.
 */
export function estimateRadiatorOutput(component,readings,roomTempC,Core){
 const value=field=>readings?.[field]?.status==='valid'&&finite(readings[field].value)?readings[field].value:null;
 const supply=value('supply'),ret=value('return'),flow=value('flowRate'),flowLh=flow!==null&&flow>=0&&flow<=10000?flow:null;
 const out={estimatedW:null,waterW:null,deltaLogK:null,spreadK:null,flowLh,estimateReason:'',waterReason:''};
 if(supply===null||ret===null){out.estimateReason=out.waterReason='Vorlauf oder Rücklauf fehlt.';return out;}
 if(supply<ret){out.estimateReason=out.waterReason='Vorlauf unter Rücklauf: keine belastbare Heizleistung im Heizbetrieb.';return out;}
 const spread=supply-ret;out.spreadK=spread;
 if(readings?.steady===false){out.estimateReason=out.waterReason='Nicht stationärer Betrieb gemeldet.';return out;}
 if(flowLh!==null){out.waterW=1.163*flowLh*spread;out.waterReason='Momentane, wasserseitige Wärmeleistung (Näherung für Wasser).';}
 else out.waterReason='Kein gültiger gemessener Volumenstrom.';
 if(!finite(roomTempC)||roomTempC< -80||roomTempC>80){out.estimateReason='Gemessene Raumtemperatur fehlt.';return out;}
 // The passive approximation requires the same component release as thermal sizing.
 // A missing validator cannot establish approval; water-side output is independent.
 if(typeof Core?.heizkoerperNennwerteFreigegeben!=='function'){out.estimateReason='Nennwertprüfung nicht verfügbar.';return out;}
 if(!Core.heizkoerperNennwerteFreigegeben(component)){out.estimateReason='Nennleistung QN oder Exponent n nicht freigegeben; Katalogreferenz und Abmessungen prüfen.';return out;}
 if(supply===roomTempC&&ret===roomTempC){out.estimatedW=0;out.deltaLogK=0;out.estimateReason='Keine Übertemperatur gegenüber dem Raum; modellierte Heizleistung 0 W.';return out;}
 if(ret<=roomTempC){out.estimateReason='Rücklauf liegt nicht über der gemessenen Raumtemperatur.';return out;}
 const qn=component?.qn,n=component?.n;
 if(flowLh===0){out.estimateReason='Kein gemessener Durchfluss bei warmem Heizkörper: stationäre Schätzung unzulässig.';return out;}
 const delta=spread<1e-8?(supply+ret)/2-roomTempC:spread/Math.log1p(spread/(ret-roomTempC));
 const reference=10/Math.log(55/45),power=qn*Math.pow(delta/reference,n);
 if(finite(delta)&&delta>0&&finite(power)&&power>=0){out.deltaLogK=delta;out.estimatedW=power;out.estimateReason='Modellschätzung aus EN-442-Nennwerten und logarithmischer Übertemperatur; setzt näherungsweise stationären Heizbetrieb voraus.';}
 else out.estimateReason='Keine gültige logarithmische Übertemperatur.';
 return out;
}
