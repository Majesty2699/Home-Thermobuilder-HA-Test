const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const context=vm.createContext({});vm.runInContext(fs.readFileSync('live-trends.js','utf8')+'\nthis.LiveTrends=LiveTrends;',context);
const M=60000, H=60*M, t0=Date.UTC(2026,1,1,12),create=o=>context.LiveTrends.create(o);
function live(t,value,therm=value+1){return {temps:{a:value},thermostats:{a:therm},targets:{a:20},humidity:{a:50},sampleTimes:{temps:{a:t},thermostats:{a:t},targets:{a:t},humidity:{a:t}}};}
const s=create({maxPoints:20});
assert.match(s.markup('missing',t0),/Noch keine Messreihe/);
for(let i=0;i<5;i++){const t=t0+i*5*M;assert.ok(s.sample(live(t,20+i*.1),t));}
let q=s.summary('a',t0+20*M);
assert.equal(q.roomPoints.length,5);assert.equal(q.thermostatPoints.length,5);
assert.ok(q.trend.available);assert.ok(Math.abs(q.trend.slope-1.2)<1e-8);assert.ok(Math.abs(q.trend.forecast-20.8)<1e-8);
assert.equal(q.discrepancy.delta,1);assert.match(s.markup('a',t0+20*M),/Lineare Fortsetzung/);
assert.match(s.markup('a',t0+20*M),/Deutliche Abweichung/);
assert.match(s.markup('a',t0+20*M),/Keine bauphysikalische Vorhersage/);
assert.match(s.markup('a',t0+20*M),/Temperaturverlauf dieser Sitzung/);
assert.equal(s.sample(live(t0+20*M,20.4),t0+21*M),false);assert.equal(s.summary('a',t0+21*M).roomPoints.length,5); // same HA state
assert.ok(!s.summary('a',t0+55*M).trend.available);assert.equal(s.summary('a',t0+55*M).values.temps,undefined);
const fast=create();for(let i=0;i<5;i++){const t=t0+i*5*M;fast.sample(live(t,20+i*.1),t);}fast.sample(live(t0+20*M+1000,25),t0+20*M+1000);assert.ok(!fast.summary('a',t0+20*M+1000).trend.available); // unsampled rapid jump blocks old forecast
let off=live(t0+21*M,null,null);s.sample(off,t0+21*M);assert.equal(s.summary('a',t0+21*M).values.temps,undefined);
s.sample(live(t0+22*M,20.5),t0+22*M);q=s.summary('a',t0+22*M);assert.ok(!q.trend.available);assert.notEqual(q.roomPoints.at(-1).segment,q.roomPoints.at(-2).segment);
assert.match(s.markup('a',t0+22*M),/Messlücken werden nicht verbunden/);
let u=create();for(let i=0;i<10;i++)u.sample({temps:{a:20},thermostats:{a:21}},t0+i*5*M);q=u.summary('a',t0+45*M);assert.equal(q.roomPoints.length,1);assert.ok(q.discrepancy.observedOnly);assert.ok(!q.trend.available);
u.sample({temps:{a:20.3},thermostats:{a:21}},t0+46*M);assert.equal(u.summary('a',t0+46*M).roomPoints.length,2);
assert.match(u.markup('a',t0+46*M),/Sensorzeit unbekannt/);
u.sample({temps:{a:Infinity},thermostats:{a:'21'}},t0+47*M);assert.equal(u.summary('a',t0+47*M).values.temps,undefined);
assert.equal(u.summary('a',t0+47*M).values.thermostats,undefined);
let v=create({maxRooms:2,maxPoints:5});for(let i=0;i<12;i++){
 let t=t0+i*M;v.sample({temps:{a:20+i*.01,b:21,c:22},sampleTimes:{temps:{a:t,b:t,c:t}}},t);
}
assert.equal(v.summary('a',t0+11*M).roomPoints.length,5);assert.equal(v.summary('c',t0+11*M).roomPoints.length,0);
v.reset();assert.equal(v.summary('a',t0+11*M).roomPoints.length,0);
let w=create();for(let i=0;i<5;i++){const t=t0+i*5*M;w.sample(live(t,i===2?23:20),t);}assert.ok(!w.summary('a',t0+20*M).trend.available);
assert.match(w.summary('a',t0+20*M).trend.reason,/Temperatursprung/);
let g=create();for(let i=0;i<4;i++){let t=t0+i*5*M;g.sample(live(t,20+i*.1),t);}
g.sample(live(t0+30*M,20.4),t0+30*M);assert.ok(!g.summary('a',t0+30*M).trend.available);
let pair=create(),snap=live(t0,20,22);snap.sampleTimes.thermostats.a=t0-15*M;pair.sample(snap,t0);assert.ok(!Number.isFinite(pair.summary('a',t0).discrepancy.delta));
let solo=create();for(let i=0;i<5;i++){let t=t0+i*5*M;solo.sample({temps:{a:20},sampleTimes:{temps:{a:t}}},t);}assert.ok(solo.summary('a',t0+20*M).trend.available);assert.equal(solo.summary('a',t0+20*M).trend.slope,0);assert.ok(!Number.isFinite(solo.summary('a',t0+20*M).discrepancy.delta));
let iso=create();iso.sample(live(new Date(t0).toISOString(),20),t0);assert.equal(iso.summary('a',t0).values.temps.time,t0);
iso.sample(live(t0+20*M,20),t0);assert.equal(iso.summary('a',t0).values.temps,undefined); // far future state invalid
iso.sample({temps:{a:20},sampleTimes:{temps:{a:'bad'}}},t0+M);assert.equal(iso.summary('a',t0+M).values.temps,undefined);
iso.sample(live(t0+2*M,21),t0+2*M);iso.sample(live(t0+M,20),t0+2*M);assert.equal(iso.summary('a',t0+2*M).values.temps.value,21); // late update ignored
assert.ok(!iso.markup('<img src=x onerror=alert(1)>',t0+2*M).includes('<img'));
console.log('PASS C24 session history, real state timestamps, paired discrepancy, regression and forecast gates, no fake repeats, offline/gaps/outliers, bounded memory, reset, invalid data.');
