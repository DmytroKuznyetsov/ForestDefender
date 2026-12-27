import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY,superAttack} from '../public/src/platform.js';
import {levelProgressSnapshot,restoreLevelProgress} from '../public/src/progress.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
function approach(l){
  l.x=l.map.goal-310;l.y=terrainY(l.map,l.x+19)-53;
  l.camera=l.map.width-960;
}
function tick(l,seconds,dir=1,hz=60){
  for(let i=0;i<Math.round(seconds*hz);i++)
    stepLevel(l,{right:dir>0,left:dir<0},1/hz,config);
}
for(const stage of [1,2,3]){
  test('stag '+stage+': live platform snake, retreat, second visit and final release',()=>{
    for(const hz of [30,60,120]){
      const l=createLevel('hedgehog',config,'easy',stage);
      for(const s of l.snakes)s.hp=0;
      const last=l.snakes[(stage===1?config.level:config.trails[stage-2]).snakes.length];
      assert.ok(last);last.hp=1;approach(l);
      tick(l,3.5,1,hz);
      assert.equal(l.x,l.map.goal-164);
      assert.equal(l.vx,0);assert.equal(l.stag.gather,1);assert.equal(l.stag.hintShow,1);
      assert.ok(l.goalLocked);assert.equal(l.outcome,null);
      l.charge=100;superAttack(l,config);tick(l,1.5,1,hz);
      assert.equal(l.x,l.map.goal-164);
      tick(l,.65,-1,hz);tick(l,.35,0,hz);assert.ok(l.stag.dispersal>0);
      tick(l,.6,0,hz);assert.equal(l.stag.gather,0);assert.equal(l.stag.hintShow,0);
      tick(l,3.6,1,hz);assert.equal(l.stag.hintShow,1);
      last.hp=0;tick(l,.5,1,hz);assert.equal(l.stag.hintShow,0);
      assert.ok(l.stag.opening>0);assert.equal(l.x,l.map.goal-164);
      tick(l,2,1,hz);assert.equal(l.outcome,'boss');
    }
  });
  test('stag '+stage+': cleared checkpoint still reveals the stag, never requests snakes',()=>{
    for(const hero of Object.keys(config.heroes))for(const mode of ['easy','medium']){
      const l=createLevel(hero,config,mode,stage);
      l.checkpointReached=true;for(const s of l.snakes)s.hp=0;
      const r=restoreLevelProgress(createLevel(hero,config,mode,stage),levelProgressSnapshot(l,2),l.map);
      tick(r,2,0);assert.equal(r.stag.opening,0);approach(r);
      tick(r,2.7);assert.ok(r.stag.gather>.7&&r.stag.gather<1);
      assert.equal(r.stag.hintShow,0);assert.equal(r.stag.opening,0);
      tick(r,1);assert.equal(r.stag.gather,1);assert.ok(r.stag.opening>0);
      assert.equal(r.stag.hintShow,0);tick(r,2);assert.equal(r.outcome,'boss');
    }
  });
}

for(const stage of [1,2,3])test('stag '+stage+': defeat the actual last purple snake and walk through',()=>{
  for(const hero of Object.keys(config.heroes))for(const mode of ['easy','medium']){
    const l=createLevel(hero,config,mode,stage);
    approach(l);
    const last=l.snakes.find(s=>s.kind==='purple'&&s.home>2450);
    assert.ok(last);
    for(const s of l.snakes)if(s!==last)s.hp=0;
    const range=hero==='hedgehog'?45:90;
    for(let i=0;i<1800&&!l.outcome;i++){
      stepLevel(l,{right:!last.hp||last.x-l.x-19>range,attack:true},1/60,config);
      if(last.hp>0)assert.equal(l.stag.opening,0);
    }
    assert.equal(last.hp,0,hero+' '+mode);
    assert.equal(l.outcome,'boss',hero+' '+mode);
  }
});

test('stag finishes after a brief approach and plays one 2.6s bubble whether the hero returns or stays away',()=>{
  for(const hz of [30,60,120])for(const back of [false,true]){
    const l=createLevel('hedgehog',config);
    for(const s of l.snakes.slice(1))s.hp=0;
    approach(l);
    tick(l,.5,1,hz);
    assert.ok(l.stag.gather>0&&l.stag.gather<.2);
    tick(l,.8,-1,hz);
    assert.ok(l.map.goal-l.x>300);
    tick(l,1.5,0,hz);
    assert.equal(l.stag.hintShow,0);
    for(let i=0;i<hz&&l.stag.hintShow<1;i++)tick(l,1/hz,0,hz);
    assert.equal(l.stag.gather,1);
    assert.equal(l.stag.hintShow,1);
    tick(l,1,back?1:0,hz);
    tick(l,.85,0,hz);
    assert.equal(l.stag.hintShow,1);
    assert.equal(l.stag.dispersal,0);
    tick(l,.3,0,hz);
    assert.ok(l.stag.hintShow>0&&l.stag.hintShow<1);
    tick(l,.25,0,hz);
    assert.equal(l.stag.hintShow,0);
    assert.equal(l.stag.dispersal>0,!back);
    tick(l,1,0,hz);
    assert.equal(l.stag.gather,back?1:0);
    assert.equal(l.stag.hintShow,0);
  }
});
