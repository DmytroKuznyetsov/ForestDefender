import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,attack,superAttack} from '../public/src/platform.js';
import {createSnake,stepSnake,constrainSnakeX} from '../public/src/snakes.js';
import {levelProgressSnapshot,restoreLevelProgress} from '../public/src/progress.js';
import {parallaxTrees} from '../public/src/renderer.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const map=config.level,idle={left:false,right:false,attack:false};

test('yellow, red and purple pursue a visible player; green keeps patrolling',()=>{
  for(const kind of ['yellow','red','purple']){
    const snake=createSnake(500,1,map,{kind});const x=snake.x;
    stepSnake(snake,300,.1,0,map.width,446);
    assert.ok(snake.x<x,kind+' must approach instead of patrolling away');
    assert.equal(snake.state,'chase');
  }
  const green=createSnake(500,1,map,{kind:'green'});stepSnake(green,300,.1,0,map.width,446);
  assert.ok(green.x>500);
});
test('platform snakes retain their height and stay on their support while chasing',()=>{
  const snake=createSnake(930,1,map,{kind:'yellow',platform:2});
  const top=map.platforms[2][1];
  assert.equal(snake.surfaceY,top);assert.equal(snake.y,top-23);
  for(let i=0;i<600;i++)stepSnake(snake,2000,1/60,i/60,map.width,top);
  assert.ok(snake.x>=876&&snake.x<=999);assert.equal(snake.y,top-23);
  assert.equal(constrainSnakeX(snake,4000,map.width),999);
});
test('shots collide with raised enemies only at the matching height',()=>{
  const l=createLevel('bunny',config);l.snakes=[createSnake(390,0,map,{kind:'green',platform:0})];l.x=300;
  attack(l,config);for(let i=0;i<20;i++)stepLevel(l,idle,1/60,config);
  assert.equal(l.snakes[0].hp,30,'ground shot passes below a platform snake');
  l.x=300;l.y=350-53;l.vy=0;l.grounded=true;l.cooldown=0;attack(l,config);
  for(let i=0;i<8;i++)stepLevel(l,idle,1/60,config);
  assert.ok(l.snakes[0].hp<30,'same-height shot reaches the raised snake');
});
test('boss stays locked until every enemy, including platform enemies, is gone',()=>{
  const l=createLevel('bunny',config);l.x=map.goal;
  stepLevel(l,idle,1/60,config);assert.equal(l.outcome,null);assert.equal(l.goalLocked,true);
  l.snakes.forEach(s=>s.hp=0);l.snakes.at(-1).hp=1;
  stepLevel(l,idle,1/60,config);assert.equal(l.outcome,null);
  l.snakes.at(-1).hp=0;stepLevel(l,idle,1/60,config);assert.equal(l.outcome,'boss');
});
test('checkpoint saves actual defeated IDs without silently removing enemies behind it',()=>{
  const l=createLevel('owl',config);l.checkpointReached=true;l.snakes[1].hp=0;l.snakes.at(-1).hp=0;l.berries[2].taken=true;
  const snapshot=levelProgressSnapshot(l,2),restored=createLevel('owl',config);
  restoreLevelProgress(restored,JSON.parse(JSON.stringify(snapshot)),map);
  assert.equal(restored.x,map.checkpoint);assert.equal(restored.defeated,2);
  assert.equal(restored.snakes[0].hp,restored.snakes[0].maxHp,'unbeaten green behind checkpoint is still there');
  assert.equal(restored.snakes[1].hp,0);assert.equal(restored.snakes.at(-1).hp,0);
  assert.equal(restored.collected,1);assert.equal(snapshot.lives,2);
});
test('purple snake approaches, spits one short poison packet, and can damage the player',()=>{
  const l=createLevel('bunny',config);l.snakes=[createSnake(260,0,map,{kind:'purple'})];
  let fired=false;
  for(let i=0;i<200;i++){
    stepLevel(l,idle,1/60,config);
    for(const shot of l.enemyProjectiles){fired=true;assert.ok(shot.life*shot.speed<=135);}
  }
  assert.equal(fired,true);assert.ok(l.hp<l.maxHp);assert.ok(l.hp>=l.maxHp-16);
});
test('owl regular and super feathers expire within the reduced configured reach',()=>{
  const l=createLevel('owl',config);l.snakes=[];attack(l,config);
  assert.equal(config.heroes.owl.range,190);
  assert.equal(l.projectiles[0].life*650,190);
  l.charge=100;superAttack(l,config);
  assert.ok(l.projectiles.every(p=>p.life*650<=190));
});
test('parallax keeps world tree positions continuous across wrapping points',()=>{
  for(const layer of [0,1,2]){
    const rate=.08+layer*.09,camera=240/rate;
    const before=parallaxTrees(camera-.01,layer),after=parallaxTrees(camera+.01,layer);
    for(const a of before){const b=after.find(b=>b.index===a.index);if(b)assert.ok(Math.abs((a.x-b.x)-.02*rate)<1e-8);}
  }
});
test('camera eases towards movement instead of following a contact teleport',()=>{
  const l=createLevel('bunny',config);l.x=900;l.camera=600;l.snakes=[];
  stepLevel(l,idle,1/60,config);assert.ok(l.camera>600&&l.camera<620);
  const before=l.camera;l.x-=30;stepLevel(l,idle,1/60,config);
  assert.ok(Math.abs(l.camera-before)<5);
});
