import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY} from '../public/src/platform.js';
import {levelProgressSnapshot,restoreLevelProgress} from '../public/src/progress.js';
import {saveProgress,loadSave} from '../public/src/storage.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const stops={stag:164,oak:244,mavka:108,snail:200,stones:174,mushrooms:193};
function run(l,seconds,input={}){
  for(let i=0;i<seconds*60&&!l.outcome;i++)stepLevel(l,input,1/60,config);
}
function near(kind,stage,mode,locked){
  const l=createLevel(['bunny','owl','hedgehog'][stage-1],config,mode,stage,4,kind);
  for(const s of l.snakes.slice(locked?1:0))s.hp=0;
  l.x=l.map.goal-420;l.y=terrainY(l.map,l.x+19)-53;
  return l;
}
for(const [kind,stop] of Object.entries(stops))for(const stage of [1,2,3]){
  test(kind+' on trail '+stage+' blocks, signals, reopens and restores',()=>{
    for(const mode of ['easy','medium']){
      const l=near(kind,stage,mode,true);
      run(l,4,{right:true});
      assert.equal(l.x,l.map.goal-stop);
      assert.ok(l.goalLocked&&l.stag.hintShow===1);
      run(l,6);
      if(kind==='mavka'||kind==='snail')assert.equal(l.stag.hintShow,1);
      if(kind==='mavka')assert.ok(l.stag.armHand>.99);
      if(kind==='stones')assert.ok(l.stag.runeValue>2&&l.stag.runeValue<3);
      run(l,stage===2?1.18:1.55,{left:true});
      assert.equal(l.stag.hintShow,0);
      if(kind==='mavka')assert.ok(l.stag.armLead<.01);
      run(l,kind==="stag"?4.7:4,{right:true});
      assert.equal(l.stag.hintShow,1);
      const checkpoint=levelProgressSnapshot(l,2);
      let value;
      const store={setItem:(_,s)=>value=s,getItem:()=>value};
      saveProgress({progress:{checkpoint}},store);
      const cp=loadSave(store).progress.checkpoint;
      const next=createLevel(cp.hero,config,cp.difficulty,cp.trail,cp.flowerId,cp.passage);
      restoreLevelProgress(next,cp,next.map);
      assert.equal(next.passage,kind);
      assert.deepEqual(next.snakes.map(s=>s.hp),l.snakes.map(s=>s.hp));
      l.snakes[0].hp=0;
      run(l,6,{right:true});
      assert.equal(l.outcome,'boss');
      assert.equal(l.stag.hintShow,0);
      const clear=near(kind,stage,mode,false);
      run(clear,9,{right:true});
      assert.equal(clear.outcome,'boss');
      assert.equal(clear.stag.hintShow,0);
    }
  });
}
