import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY} from '../public/src/platform.js';
import {restoreLevelProgress,levelProgressSnapshot} from '../public/src/progress.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const bankId='yellow:ground:1700';
for(const mode of ['easy','medium']){
  test('waterfall descent and existing snake saves on '+mode,()=>{
    const l=createLevel('owl',config,mode,3);
    const snake=l.snakes.find(s=>s.id===bankId);
    assert.deepEqual([snake.kind,snake.hp],mode==='easy'?['green',30]:['yellow',91]);
    for(const [x,y] of [[1450,342],[1470,344.156],[1490,350.625],[1600,398.062],[1630,407.766],[1660,411],[1770,411]]){
      assert.equal(terrainY(l.map,x),y);
    }
    const save={...levelProgressSnapshot(l,3),atCheckpoint:true,defeatedIds:[bankId]};
    restoreLevelProgress(l,save,l.map);
    assert.equal(snake.hp,0);
    assert.deepEqual(levelProgressSnapshot(l,3).defeatedIds,[bankId]);
  });
}
test('green snake patrol turns before the left stone',()=>{
  const l=createLevel('bunny',config,'easy',3);
  const snake=l.snakes.find(s=>s.id===bankId);
  let min=Infinity,max=-Infinity;
  for(let i=0;i<360;i++){
    stepLevel(l,{},1/60,config);
    min=Math.min(min,snake.x);max=Math.max(max,snake.x);
  }
  assert.deepEqual([min,max],[1691,1734]);
});
for(const hero of ['bunny','owl'])test(hero+' can drive the green snake away from the slope',()=>{
  const l=createLevel(hero,config,'easy',3);
  const snake=l.snakes.find(s=>s.id===bankId);
  l.x=1610-19;l.y=terrainY(l.map,1610)-53;
  for(let i=0;i<120&&snake.hp>0;i++)stepLevel(l,{attack:true},1/60,config);
  assert.equal(snake.hp,0);
  assert.equal(l.hp,l.maxHp);
});
