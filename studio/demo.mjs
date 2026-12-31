/* Synthetic neutral example, never a user's plan. */
export function createDemo(core,now=Date.now()){
  const m=core.initial();
  m.name='Studio · Beispielhaus';
  m.version=4;
  m.outside=-9.4;m.currentOutside=5;m.outsideSensor='sensor.demo_outside';
  const rooms=[
    ['demo-living','Wohnbereich',0,0,5.2,4.2,21],
    ['demo-kitchen','Küche',5.35,0,3.8,4.2,20],
    ['demo-bedroom','Schlafzimmer',0,4.35,5.2,3.6,18],
    ['demo-bath','Bad',5.35,4.35,3.8,3.6,22]
  ];
  m.rooms=rooms.map(([id,name,x,y,w,d,t])=>Object.assign(core.freshRoom(name,x,y,w,d),{id,h:2.55,temp:t,actual:t,air:.5,ceilU:.35,ceilT:-9.4,floorU:.5,floorT:12,confirmed:true,sensor:'sensor.'+id.replaceAll('-','_')+'_temperature',thermostat:'climate.'+id.replaceAll('-','_'),humiditySensor:'sensor.'+id.replaceAll('-','_')+'_humidity'}));
  m.components=[];
  for(const [i,r] of m.rooms.entries()){
    const n=core.geometry(r).walls.find(w=>w.side===(i<2?'n':'s'));
    const win=core.addComponent(m,'window',r,n,n.len/2);
    Object.assign(win,{id:r.id+'-window',width:Math.min(1.7,n.len-.6),offset:(n.len-Math.min(1.7,n.len-.6))/2,confirmed:true,contactSensor:'binary_sensor.'+r.id.replaceAll('-','_')+'_window',hinge:'left',openDirection:'inward'});
    const rad=core.addComponent(m,'radiator',r,n,n.len/2);
    Object.assign(rad,{id:r.id+'-heater',confirmed:true,qn:1100+200*i});
    if(i===3){const vent=core.addComponent(m,'ventilation',r,n,.5);Object.assign(vent,{id:r.id+'-vent',confirmed:true,ventStatus:'fan.demo_bath',ventDirection:'exhaust',ventTempSensor:'sensor.demo_bath_vent_temperature'});}
  }
  m.notes='Synthetisches Demonstrationshaus; kein reales Gebäude.';
  const hour=3600000, end=Math.floor(now/60000)*60000;
  const frames=[];let demoPV=1000,demoHouse=2000,demoFridge=150;
  for(let tick=0;tick<=288;tick++){const i=tick/12;
    const at=Math.round(end-(24-i)*hour), dayHour=new Date(at).getHours(), sunlight=Math.max(0,Math.sin((dayHour-6)*Math.PI/12)),outside=4+4*sunlight;
    const temps={},thermostats={},targets={},humidity={},co2={},components={},devices=[],events=[];
    for(const [j,r] of m.rooms.entries()){
      temps[r.id]=Math.round((r.temp-.6+0.9*sunlight+0.22*Math.sin(i/2+j))*10)/10;
      thermostats[r.id]=Math.round((temps[r.id]+1.0)*10)/10;
      targets[r.id]=r.temp;
      humidity[r.id]=Math.round(45+8*Math.sin(i/4+j));
      co2[r.id]=Math.round(480+180*Math.max(0,Math.cos(i/3+j)));
      const opened=(Math.floor(i)+j)%9===4;
      components[r.id+'-window']={status:'valid',open:opened,reason:'Simuliert'};
      devices.push({id:r.id+'-light',room:r.id,kind:'light',label:'Licht '+r.name,state:dayHour>17||dayHour<6?'on':'off',brightness:dayHour>17||dayHour<6?55+j*10:null});
      devices.push({id:r.id+'-window',room:r.id,kind:'binary_sensor',label:'Fenster '+r.name,state:opened?'on':'off'});
      devices.push({id:r.id+'-cover',room:r.id,kind:'cover',label:'Rollladen '+r.name,state:(dayHour>=7&&dayHour<=20)||r.id==='demo-living'?'open':'closed',position:dayHour>=7&&dayHour<=20?100:r.id==='demo-living'?25:0});
      devices.push({id:r.id+'-heater',room:r.id,kind:'climate',label:'Heizung '+r.name,state:temps[r.id]<targets[r.id]?'heating':'idle'});
      if(tick>0&&frames.at(-1)?.live.components[r.id+'-window']?.open!==opened)events.push({id:r.id+'-window-'+tick,room:r.id,label:'Beispiel: Fenster '+(opened?'geöffnet':'geschlossen'),severity:opened?'warning':'info',at,kontakt:{componentId:r.id+'-window',leafId:null,status:'valid',open:opened}});
    }
    components['demo-bath-vent']={status:'valid',running:Math.floor(i)%3===0,direction:'exhaust',temperature:temps['demo-bath'],tempStatus:'valid',reason:'Simuliert'};
    const solarW=Math.round(sunlight*2150),houseW=Math.round(430+380*Math.max(0,Math.sin(i/2))),batteryW=solarW>houseW?-Math.min(800,solarW-houseW):Math.min(180,houseW);
    const gridW=houseW-solarW-batteryW;
    const prev=frames.at(-1);if(prev){const hours=(at-prev.at)/3600000;demoPV+=(prev.energy.solarW+solarW)*hours/2000;demoHouse+=(prev.energy.houseW+houseW)*hours/2000;}
    const energyCounters={solarKWh:{entity:'sensor.demo_pv_energy',value:demoPV},houseKWh:{entity:'sensor.demo_house_energy',value:demoHouse}};
    const fridgeW=Math.floor(i*4)%3===0?95:8,lightW=dayHour>17||dayHour<6?15:0;
    if(prev)demoFridge+=(prev.energyConsumers[0].powerW+fridgeW)*(at-prev.at)/7200000000;
    const energyConsumers=[{id:'demo-fridge',room:'demo-kitchen',label:'Kühlschrank',powerEntity:'sensor.demo_fridge_power',powerW:fridgeW,counter:{entity:'sensor.demo_fridge_energy',value:demoFridge}},{id:'demo-light',room:'demo-living',label:'Beleuchtung',powerEntity:'sensor.demo_light_power',powerW:lightW,counter:null}];
    const markers=[{id:'demo-marker-light',room:'demo-living',kind:'light',label:'Deckenleuchte',positionCm:[260,210,245],status:'valid',reading:lightW?'An · 55 %':'Aus',placementValid:true},{id:'demo-marker-fridge',room:'demo-kitchen',kind:'consumer',label:'Kühlschrank',positionCm:[75,70,100],status:'valid',reading:fridgeW+' W',placementValid:true},{id:'demo-marker-sensor',room:'demo-bedroom',kind:'sensor',label:'Raumsensor',positionCm:[280,190,120],status:'valid',reading:temps['demo-bedroom'].toLocaleString('de-DE')+' °C',placementValid:true},{id:'demo-marker-cover',room:'demo-living',kind:'cover',label:'Rollladen Wohnbereich',positionCm:[100,40,220],status:'valid',reading:(dayHour>=7&&dayHour<=20?'100':'25')+' % offen',placementValid:true,coverOpenings:['demo-living-window'],coverPosition:dayHour>=7&&dayHour<=20?100:25},{id:'demo-marker-unbound',room:'demo-bath',kind:'fan',label:'Zusätzlicher Lüfter',positionCm:[140,90,220],status:'unbound',reading:null,placementValid:true}];
    frames.push({at,energyCounters,energyConsumers,markers,live:{outside,temps,thermostats,targets,humidity,components},co2,energy:{solarW,gridW,batteryW,houseW,priceEurKWh:.27+0.04*Math.sin(i/3)},weather:{condition:sunlight>.1?'partlycloudy':'clear-night',temperature:outside,sunElevation:Math.round(sunlight*48)},devices,schedules:[{id:'demo-schedule-living',room:'demo-living',label:'Komfort',start:'06:00',end:'22:00',target:21},{id:'demo-schedule-bedroom',room:'demo-bedroom',label:'Nacht',start:'22:00',end:'06:00',target:18}],events});
  }
  return {model:m,history:{version:1,source:'demo',frames},snapshot:frames.at(-1)};
}