/* One resolved set of physical scene inputs per accepted scene snapshot. Camera options are separate. */
export function erstelleSzenenEingaben({rollladenZustaende,diagnosen}){
 let zuletzt=null,basis=null;
 return (zustand,kamera,{waermestromAuswahl=false,bewegungReduziert=false}={})=>{
  if(zuletzt!==zustand){
   const nichtVorgesehen=new Set(zustand.notIntended??[]);
   const thermostate=Object.fromEntries(zustand.model.components.filter(c=>c.type==='radiator').map(c=>{const id=c.id,b=zustand.radiatorBindings?.[id];return [id,{climate:b?.climate,status:zustand.radiatorLive===true?zustand.snapshot?.radiators?.[id]?.climate?.status:null,notIntended:nichtVorgesehen.has('radiator|'+id+'|climate'),diagnosen:diagnosen(zustand.snapshot,b?.climate)}];}));
   basis={dashboard:true,studioWaermestromAnsicht:zustand.overlay==='heat',studioTransparenteInnenwaende:true,studioInnenwandDeckkraft:zustand.wallOpacity,studioInnentuerDeckkraft:zustand.doorOpacity,waermestromSchaetzungen:zustand.waermestromSchaetzungen,dashboardStyle:zustand.theme==='neon'?'neon':'architectural',compactLabels:true,labels:false,roomLabels:false,heat:false,arrows:false,live:zustand.snapshot?.live??{},previousLive:zustand.coverPrior?.live,studioNotIntended:zustand.notIntended??[],studioProfileReady:zustand.profileReady!==false,studioThermostats:thermostate,studioCovers:rollladenZustaende(zustand.model,zustand.snapshot,zustand.coverPrior)};
   zuletzt=zustand;
  }
  return {...basis,heatDetails:waermestromAuswahl,reducedMotion:bewegungReduziert,cut:!zustand.exterior,outside:!!zustand.exterior,yaw:kamera.yaw,pitch:kamera.pitch};
 };
}
