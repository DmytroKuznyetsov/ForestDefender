import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,jump,terrainY} from '../public/src/platform.js';
import {restoreLevelProgress,levelProgressSnapshot} from '../public/src/progress.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
test('the first valley carries pickups, ground enemies and checkpoint at the new heights',()=>{
  const l=createLevel('bunny',config);
  assert.equal(terrainY(l.map,1450),472);
  assert.equal(terrainY(l.map,2250),446);
  l.berries.forEach((b,i)=>assert.equal(b.y,l.platforms[i][1]-40));
  for(const s of l.snakes.filter(s=>s.onTrail))assert.equal(s.surfaceY,terrainY(l.map,s.x));
  const cp=levelProgressSnapshot(l,2);
  restoreLevelProgress(l,{...cp,atCheckpoint:true,collectedIds:['930:310']},l.map);
  assert.equal(l.y+53,472);
  assert.ok(l.berries[2].taken);
});
for(const mode of ['easy','medium']){
  test('old waterfall saves keep the moved snake and berry identities on '+mode,()=>{
    const l=createLevel('owl',config,mode,3);
    const snake=l.snakes.find(s=>s.id==='green:4:1410');
    assert.equal(snake.x,1110);
    assert.equal(snake.surfaceY,l.platforms[3][1]);
    assert.equal(l.berries[4].x,1380);
    restoreLevelProgress(l,{atCheckpoint:true,defeatedIds:['green:4:1410'],collectedIds:['1410:210']},l.map);
    assert.equal(snake.hp,0);
    assert.ok(l.berries[4].taken);
    assert.equal(l.defeated,1);
  });
  for(const stage of [1,2,3])test('clear checkpoint log on trail '+stage+' '+mode,()=>{
    const l=createLevel('hedgehog',config,mode,stage);
    const [x,y,w]=l.platforms[4];
    for(const s of l.snakes.filter(s=>!s.onTrail)){
      assert.ok(s.surfaceRight<x||s.surfaceLeft>x+w);
      s.x=s.surfaceRight<x?s.surfaceRight-26:s.surfaceLeft+26;
      s.dir=s.surfaceRight<x?1:-1;
      s.hp=0;s.flee=1.3;
    }
    for(let i=0;i<80;i++){
      stepLevel(l,{},1/60,config);
      for(const s of l.snakes.filter(s=>!s.onTrail))assert.ok(s.x+26<x||s.x-26>x+w);
    }
    for(const hero of Object.keys(config.heroes)){
      const a=createLevel(hero,config,mode,stage);
      const [left,top,width]=a.platforms[3];
      a.snakes=[];a.x=left+width-36-19;a.y=top-53;
      // Run to the lip before jumping across the long uphill gap.
      for(let n=0;n<20&&a.x+19<left+width+12;n++)stepLevel(a,{right:true},1/60,config);
      jump(a);
      for(let i=0;i<90;i++){
        stepLevel(a,{right:a.x+19<x+w/2},1/60,config);
        if(a.grounded&&a.x+19>=x+w/2)break;
      }
      assert.equal(a.y+53,y,hero);
      assert.ok(a.x+19>=x&&a.x+19<=x+w);
    }
  });
}
test('a defeated snake retreats continuously along the new first slope after a roll',()=>{
  const l=createLevel('hedgehog',config);
  const s=l.snakes[0],x=s.x;
  l.x=x-50;l.roll=1;
  stepLevel(l,{right:true},1/60,config);
  assert.equal(s.hp,0);
  assert.ok(Math.abs(s.x-x)<2);
  for(let i=0;i<30;i++){
    const prev=s.x;
    stepLevel(l,{},1/60,config);
    assert.ok(s.x>prev&&s.x-prev<=4.001);
    assert.equal(s.surfaceY,terrainY(l.map,s.x));
  }
  assert.ok(s.x>x+10&&s.x<s.surfaceRight-26);
});
