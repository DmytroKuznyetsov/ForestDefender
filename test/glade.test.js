import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createGlade} from '../public/src/renderer.js';

const main=readFileSync(new URL('../public/src/main.js',import.meta.url),'utf8');
const menu=main.slice(main.indexOf('function victoryCount('),main.indexOf('function startLevel('));
function openMenu(checkpoint,calm=false){
  const button=()=>({addEventListener(key,fn){this[key]=fn},remove(){},setAttribute(key,v){this[key]=v},focus(){}});
  const heroes=[button(),button(),button()],nodes={};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
    {get:(o,k)=>o[k]??((...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))})});
  const data={save:{progress:{checkpoint}},heroIds:['bunny','hedgehog','owl'],runToken:0,hud:{},controls:{},bossPanel:{},
    setPhase(){},showOverlay(html){data.html=html},overlay:{querySelectorAll:()=>heroes},createGlade,reduceMotion:calm,
    sharpContext:()=>ctx,$:key=>nodes[key]??=button(),startLevel(...args){data.started=args},startBoss(...args){data.bossStart=args}};
  runInNewContext(menu+'\nmenu()',data);
  return {data,nodes,heroes,ctx};
}
for(const calm of [false,true])test('day glade separates selection, difficulty and play, calm='+calm,()=>{
  const {data,nodes,heroes,ctx}=openMenu(null,calm);
  assert.doesNotMatch(data.html,/id="(continue|sky)"/);
  assert.equal(heroes[1]['aria-pressed'],'true');
  for(const i of [2,0,1,0]){
    heroes[i].click();
    data.glade.animation.draw(ctx,.2);
    assert.equal(heroes[i]['aria-pressed'],'true');
  }
  nodes['#medium'].click();
  assert.equal(data.started,undefined);
  nodes['#play'].click();
  assert.deepEqual(data.started,['bunny',false,'medium']);
});
test('glade continues the saved journey independently of the highlighted hero',()=>{
  for(const stage of ['boss','level']){
    const {data,nodes}=openMenu({stage,hero:'owl',levelCleared:true});
    assert.match(data.html,/id="continue"/);
    nodes['#continue'].click();
    assert.deepEqual(stage==='boss'?data.bossStart:data.started,['owl',true]);
  }
});
test('flower follows a 680 ms arc, reselecting does not restart and retargeting is continuous',()=>{
  const {data,heroes,ctx}=openMenu(null);
  const a=data.glade.animation;
  let x;
  function flower(dt){a.draw(ctx,dt);return x}
  // Capture the translation immediately preceding the flower spin.
  let last;
  ctx.translate=(u,v)=>{last=[u,v]};
  ctx.rotate=()=>{if(last?.[1]>=124&&last[1]<=163)x=last[0]};
  assert.equal(flower(1),480);
  heroes[0].click();
  assert.equal(flower(.34),350);
  heroes[0].click();
  assert.equal(flower(.34),220);
  heroes[2].click();
  assert.equal(flower(.34),480);
  heroes[0].click();
  assert.equal(flower(0),480);
  assert.equal(flower(.68),220);
});
test('reduced motion is respected until the player opts into menu animation',()=>{
  const {nodes,data,heroes,ctx}=openMenu(null,true);
  const a=data.glade.animation;
  assert.equal(a.still,true);
  nodes['#glade-motion'].click();
  heroes[2].click();a.draw(ctx,.2);
  assert.equal(a.still,false);
  nodes['#glade-motion'].click();
  assert.equal(a.still,true);
  assert.equal(a.selected,2);
  assert.equal(data.started,undefined);
});
