import test from 'node:test';
import assert from 'node:assert/strict';
import {consumerReport} from '../studio/insights.mjs';
import {DAY_MS,MAX_GAP_MS,normalizeHistory,sampleAt,createTimeline,timelineWindow,TIMELINE_SPANS} from '../studio/timeline.mjs';
const now=Date.now()-1000, frame=(at,other={})=>({at,live:{outside:4,temps:{r1:20,r2:null},humidity:{r1:55},components:{c1:{open:true,status:'valid'}}},...other});
const history=frames=>({version:1,source:'history',frames});
test('sorts real timestamps and limits span to latest 24h, preserves missing readings',()=>{
 const v=normalizeHistory(history([frame(now),frame(now-DAY_MS-1),frame(now-DAY_MS),frame(now-60000)]),{now});
 assert.deepEqual(v.frames.map(f=>f.at),[now-DAY_MS,now-60000,now]);
 assert.equal(v.frames[0].live.temps.r2,null);assert.equal(v.frames[0].energy.solarW,null);assert.equal(v.frames[0].weather.condition,null);assert.deepEqual(v.frames[0].devices,[]);
 const oneMinute=normalizeHistory(history(Array.from({length:1441},(_,i)=>({at:now-i*60000}))),{now});assert.equal(oneMinute.frames.length,1441);
});
test('sanitizes all overlay types; rejects duplicate, future and malformed timestamps/readings',()=>{
 const f=normalizeHistory(history([frame(now,{co2:{r1:600,r2:null},energy:{gridW:-100,priceEurKWh:-.1},weather:{temperature:4,sunElevation:-10,condition:'cloudy'},devices:[{id:'dev',room:'r1',kind:'light',label:'Lamp',state:'unavailable'}],schedules:[{id:'x',room:'r1',label:'Warm',start:'06:00',end:'23:00',target:21}],events:[{id:'e',room:'r1',label:'Offline',severity:'warning',at:now-1}]})]),{now}).frames[0];
 assert.equal(f.co2.r2,null);assert.equal(f.energy.priceEurKWh,-.1);assert.equal(f.devices[0].state,'unavailable');assert.equal(f.schedules[0].target,21);assert.equal(f.events[0].severity,'warning');
 for(const frames of [[frame(now+1)],[frame(now),frame(now)],[frame(now,{live:{temps:{r:Infinity}}})],[frame(now,{schedules:[{id:'bad',start:'25:00'}]})],[frame(now,{events:[{id:'e',at:now+1}]})]])assert.throws(()=>normalizeHistory(history(frames),{now}));
 assert.throws(()=>normalizeHistory('{"version":1,"source":"history","frames":[{"at":0,"co2":{"__proto__":9}}]}',{now}));
 assert.throws(()=>normalizeHistory({version:1,source:'remote',frames:[]},{now}));
});
test('sampling never picks future frame, gaps stay missing and no extrapolation beyond latest',()=>{
 const first=now-60*60_000,h=normalizeHistory(history([frame(now),frame(first)]),{now});
 assert.equal(sampleAt(h,first-1),null);assert.equal(sampleAt(h,first+MAX_GAP_MS).at,first);assert.equal(sampleAt(h,first+MAX_GAP_MS+1),null);assert.equal(sampleAt(h,now-1),null);assert.equal(sampleAt(h,now).at,now);assert.equal(sampleAt(h,now+1),null);
});

test('optional consumer history validates sensor identifiers, rooms and duplicates, old archives unchanged',()=>{
 const consumer={id:'load',room:'r1',label:'Licht',powerEntity:'sensor.solar',powerW:15,counter:{entity:'sensor.house',value:100}};
 const row=normalizeHistory(history([frame(now,{energyConsumers:[consumer]})]),{now}).frames[0].energyConsumers[0];assert.deepEqual(row,consumer);
 assert.deepEqual(normalizeHistory(history([frame(now)]),{now}).frames[0].energyConsumers,[]);
 for(const invalid of [{...consumer,powerW:-5},{...consumer,room:'__proto__'},{...consumer,counter:{entity:'climate.test',value:10}}])assert.throws(()=>normalizeHistory(history([frame(now,{energyConsumers:[invalid]})]),{now}));
 assert.throws(()=>normalizeHistory(history([frame(now,{energyConsumers:[consumer,consumer]})]),{now}),/Duplicate consumer/);
});

test('one consumer sensor identity per frame, independent historical reassignment remains valid',()=>{
 const a={id:'a',room:'r1',label:'Neutral A',powerEntity:'sensor.solar',powerW:15,counter:{entity:'sensor.house',value:100}};
 const b={id:'b',room:'r2',label:'Neutral B',powerEntity:'sensor.grid',powerW:20,counter:{entity:'sensor.outside',value:10}};
 const read=rows=>normalizeHistory(history([frame(now,{energyConsumers:rows})]),{now});
 for(const rows of [[a,{...b,counter:{...b.counter,entity:a.counter.entity}}],[a,{...b,powerEntity:a.powerEntity}],[a,{...b,powerEntity:a.counter.entity}],[{...a,powerEntity:a.counter.entity}]])assert.throws(()=>read(rows),/Einzelverbraucher/);
 const sample=(at,rows)=>frame(at,{energyConsumers:rows});
 const ok=normalizeHistory(history([sample(now-1000,[a,b]),sample(now,[{...a,counter:{...a.counter,value:101}},{...b,counter:{...b.counter,value:12}}])]),{now});
 assert.deepEqual(consumerReport(ok.frames,now).map(row=>row.value),[1,2]);
 const swapped=normalizeHistory(history([sample(now-1000,[a,b]),sample(now,[{...a,counter:b.counter},{...b,counter:a.counter}])]),{now});
 assert.deepEqual(consumerReport(swapped.frames,now).map(row=>row.value),[null,null]);
});
test('marker identities, historical readings and centimetre coordinates retained; reject corrupt coordinates',()=>{
 const marker={id:'pin',room:'r1',kind:'light',label:'Neutral',positionCm:[10,20,120],status:'valid',reading:'An',placementValid:true};
 assert.deepEqual(normalizeHistory(history([frame(now,{markers:[marker]})]),{now}).frames[0].markers,[marker]);
 assert.throws(()=>normalizeHistory(history([frame(now,{markers:[{...marker,positionCm:[10.5,20,120]}]})]),{now}));
 assert.throws(()=>normalizeHistory(history([frame(now,{markers:[marker,marker]})]),{now}));
});

test('cover history preserves actual position and never assigns a number to invalid data',()=>{
 const shade={id:'shade',room:'r1',kind:'cover',label:'Neutral',positionCm:[100,100,210],status:'valid',reading:'35 %',placementValid:true,coverOpenings:['win','door'],coverPosition:35};
 const read=markers=>normalizeHistory(history([frame(now,{markers})]),{now}).frames[0].markers;
 assert.deepEqual(read([shade]),[shade]);
 for(const x of [{...shade,status:'invalid'},{...shade,coverPosition:101},{...shade,coverOpenings:['win','win']}])assert.throws(()=>read([x]));
 assert.equal(read([{...shade,status:'invalid',coverPosition:null}])[0].coverPosition,null);
});

test('zoom windows clamp to actual retained history, keep requested focus and never extend past latest sample',()=>{
 const h=normalizeHistory(history([frame(now-DAY_MS),frame(now-8*3600000),frame(now)]),{now});
 assert.deepEqual(timelineWindow(h),{first:now-DAY_MS,last:now});
 assert.deepEqual(timelineWindow(h,6*3600000),{first:now-6*3600000,last:now});
 assert.deepEqual(timelineWindow(h,3600000,{focusAt:now-8*3600000}),{first:now-8.5*3600000,last:now-7.5*3600000});
 assert.deepEqual(timelineWindow(h,3600000,{focusAt:now-DAY_MS}),{first:now-DAY_MS,last:now-DAY_MS+3600000});
 assert.deepEqual(timelineWindow(h,3600000,{startAt:now+60000}),{first:now-3600000,last:now});
 assert.deepEqual(timelineWindow(h,3600000,{startAt:now-DAY_MS-60000}),{first:now-DAY_MS,last:now-DAY_MS+3600000});
 assert.deepEqual(timelineWindow(history([frame(now-60000),frame(now)]),3600000),{first:now-60000,last:now});
 assert.deepEqual(timelineWindow(history([frame(now)]),3600000),{first:now,last:now});
 assert.deepEqual(timelineWindow(history([])),{first:undefined,last:undefined});
 assert.ok(TIMELINE_SPANS.includes(30*60000));
 assert.throws(()=>timelineWindow(h,DAY_MS+1),/timeline span/);
 assert.equal(sampleAt(h,now-8*3600000+MAX_GAP_MS+1),null);
});

test('radiator replay validates measured values and strips unrecognized source metadata',()=>{
 const row={climate:{status:'valid',mode:'heat',activity:'heating',currentTempC:20,targetTempC:21},temperature:{status:'unbound',value:null},valvePosition:{status:'valid',value:30},supply:{status:'valid',value:55},return:{status:'valid',value:45},flowRate:{status:'valid',value:72}};
 const read=rs=>normalizeHistory(history([frame(now,{radiators:rs})]),{now}).frames[0].radiators;
 assert.deepEqual(read({rad:row}),{rad:row});
 assert.throws(()=>read({rad:{...row,flowRate:{status:'invalid',value:5}}}),/status/);
 assert.throws(()=>read({rad:{...row,valvePosition:{status:'valid',value:101}}}));
 assert.throws(()=>read({rad:{...row,secret:'ignored'}}));
});


test('optional generic sensor unit preserved without fabricated measurement',()=>{const v=normalizeHistory(history([frame(now,{devices:[{id:'sensor.temp',room:'r1',kind:'sensor',label:'Neutral',state:'0',unit:'W'}]})]),{now});assert.equal(v.frames[0].devices[0].unit,'W');assert.equal(v.frames[0].devices[0].state,'0');});

test('recorded light colours reject invalid CSS, wrong kind, offline or off claims',()=>{
 const light={id:'lamp',room:'r1',kind:'light',label:'Lamp',state:'on',lightColor:'#16Aaff',lightKelvin:3100};
 const marker={id:'lamp',room:'r1',kind:'light',label:'Lamp',positionCm:[100,100,200],status:'valid',lightOn:true,lightColor:'#16Aaff',lightKelvin:3100};
 const f=normalizeHistory(history([frame(now,{devices:[light],markers:[marker]})]),{now}).frames[0];assert.equal(f.devices[0].lightColor,'#16aaff');assert.equal(f.markers[0].lightColor,'#16aaff');
 for(const row of [{...light,lightColor:'url(https://invalid.invalid)'},{...light,state:'off'},{...light,kind:'sensor'},{...light,lightKelvin:0}])assert.throws(()=>normalizeHistory(history([frame(now,{devices:[row]})]),{now}));
 for(const row of [{...marker,lightOn:false},{...marker,status:'invalid'},{...marker,lightColor:'#bad'}])assert.throws(()=>normalizeHistory(history([frame(now,{markers:[row]})]),{now}));
});
