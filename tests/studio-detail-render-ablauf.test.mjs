import assert from 'node:assert/strict';
import {zeichneStudioDetailbereiche} from '../studio/view/shared/detail-render-ablauf.mjs';
let dashboard=0,zuordnung=0,heizkoerper=0,picker=0;
const render=(sichtbar,heizkoerperAktiv)=>zeichneStudioDetailbereiche({sichtbar,heizkoerperAktiv,dashboardZeichnen:()=>dashboard++,heizkoerperZeichnen:v=>{picker++;if(v&&heizkoerperAktiv)heizkoerper++;},zuordnungenZeichnen:()=>zuordnung++});
for(let i=0;i<200;i++)render(false,i%2===0);
assert.deepEqual({dashboard,zuordnung,heizkoerper,picker},{dashboard:0,zuordnung:0,heizkoerper:0,picker:200});
render(true,false);render(true,true);render(false,true);render(true,false);
assert.deepEqual({dashboard,zuordnung,heizkoerper,picker},{dashboard:2,zuordnung:3,heizkoerper:1,picker:204});
console.log('PASS hidden Studio detail stack skips dashboard and binding computation for 200 updates, picker remains available; reopen renders current content.');
