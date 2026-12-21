import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBossEntry,advanceBossEntry,bossPathView} from '../public/src/entrance.js';
import {createBoss,heroAction,bossResponse} from '../public/src/combat.js';
import {createLevel} from '../public/src/platform.js';
import {drawBossEntry} from '../public/src/renderer.js';
import {restoreBossSnapshot,nextBattleStep} from '../public/src/battle-animation.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url))).boss;

for(const hero of ['bunny','hedgehog','owl'])test(`${hero}: continuous 3.6s entrance completes automatically once`,()=>{
  let entry=createBossEntry(hero),completions=0;
  const original={...entry};
  assert.equal(entry.duration,3.6);assert.equal(entry.progress,0);
  for(let i=0;i<300;i++){
    const before=entry.progress;
    const step=advanceBossEntry(entry,1/60);entry=step.entry;
    assert.ok(entry.progress>=before&&entry.progress<=1);
    assert.equal(entry.hero,hero);
    if(step.done)completions++;
  }
  assert.equal(completions,1);assert.equal(entry.progress,1);assert.equal(entry.completed,true);
  assert.equal(original.elapsed,0);assert.equal(original.progress,0);
});
test('pause freezes entry without consuming time or finishing early',()=>{
  const initial=createBossEntry('owl');
  const first=advanceBossEntry(initial,1);
  const paused=advanceBossEntry(first.entry,20,true);
  assert.equal(paused.entry,first.entry);assert.equal(paused.done,false);assert.equal(paused.entry.elapsed,1);
  const resumed=advanceBossEntry(paused.entry,2.6);
  assert.equal(resumed.done,true);assert.equal(resumed.entry.progress,1);
});
test('a delayed frame reaches the final pose and cannot fire completion twice',()=>{
  const finished=advanceBossEntry(createBossEntry('hedgehog'),30);
  assert.equal(finished.done,true);assert.equal(finished.entry.elapsed,3.6);assert.equal(finished.entry.progress,1);
  assert.equal(advanceBossEntry(finished.entry,30).done,false);
});
test('invalid time steps do not corrupt an entrance; invalid actors are rejected',()=>{
  const entry=createBossEntry('bunny');
  for(const dt of [-1,0,NaN,Infinity])assert.deepEqual(advanceBossEntry(entry,dt),{entry,done:false});
  assert.throws(()=>createBossEntry('snake'),RangeError);
  assert.throws(()=>createBossEntry('bunny',0),RangeError);
});
test('replaying a resumed entrance preserves committed HP, charge and spent turns',()=>{
  let boss=createBoss(config);boss.partyHp=47;
  boss=heroAction(boss,'bunny','heal',config).state;
  boss=heroAction(boss,'hedgehog','guard',config).state;
  boss=heroAction(boss,'owl','attack',config).state;
  const saved=JSON.parse(JSON.stringify(boss));
  const restored=restoreBossSnapshot(saved,config);
  const before=JSON.stringify(restored);
  const entrance=createBossEntry('owl');
  assert.equal(advanceBossEntry(entrance,3.6).done,true);
  assert.equal(JSON.stringify(restored),before,'entry must never reset combat state');
  assert.equal(nextBattleStep(restored),'boss');
  const responded=bossResponse(restored,config).state;
  assert.equal(nextBattleStep(responded),'heroes');
  assert.equal(bossResponse(responded,config),null,'next step is scheduled once');
});
test('retry creates a fresh entrance without reusing a completed timeline',()=>{
  const finished=advanceBossEntry(createBossEntry('bunny'),4).entry;
  const retry=createBossEntry('bunny');
  assert.notEqual(finished,retry);assert.equal(retry.progress,0);assert.equal(retry.completed,false);
});


const gameConfig=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const hero of ['bunny','hedgehog','owl'])test(`${hero}: enters the encounter by walking further through the same world`,()=>{
  const level=createLevel(hero,gameConfig);level.x=gameConfig.level.goal;level.camera=gameConfig.level.width-960;
  let previousCamera=level.camera,previousWorldX=level.x+19;
  for(let i=0;i<=100;i++){
    const view=bossPathView({hero,progress:i/100},level,gameConfig.level);
    assert.ok(view.cameraX>=previousCamera);assert.ok(view.heroes[hero].worldX>=previousWorldX);
    previousCamera=view.cameraX;previousWorldX=view.heroes[hero].worldX;
    if(i===0){assert.equal(view.cameraX,level.camera);assert.equal(view.cameraY,0);assert.equal(view.heroes[hero].x,level.x+19-level.camera);assert.equal(view.heroes[hero].y,level.y+53);assert.equal(view.heroes[hero].scale,.82);}
    if(i===100){assert.equal(view.cameraX,gameConfig.level.goal+360);assert.ok(view.heroes[hero].worldX>level.x+400);assert.equal(view.heroes[hero].y,323);assert.equal(view.heroes[hero].worldY,gameConfig.level.ground);assert.equal(view.bossOffsetX,0);assert.equal(view.bossOffsetY,0);}
  }
});
test('boss starts beyond the viewport and is revealed by the moving camera',()=>{
  const level=createLevel('bunny',gameConfig);level.x=gameConfig.level.goal;level.camera=gameConfig.level.width-960;
  const start=bossPathView({hero:'bunny',progress:0},level,gameConfig.level),end=bossPathView({hero:'bunny',progress:1},level,gameConfig.level);
  assert.ok(start.bossOffsetX+745>960);assert.equal(end.bossOffsetX+745,745);
  assert.ok(start.heroes.owl.y<0);assert.equal(start.heroes.hedgehog.alpha,0);
  assert.equal(end.heroes.owl.x,420);assert.equal(end.heroes.hedgehog.alpha,1);
});
test('all entrance frames render finite coordinates with an opaque continuous background',()=>{
  let alpha=1;const stack=[];
  const context=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    save(){stack.push(alpha);},restore(){alpha=stack.pop()??1;},
    fillRect(x,y,width,height){if(x===0&&y===0&&width===960&&height===540)assert.equal(alpha,1,'world background is never cross-faded');}
  }, {
    get(target,key){if(key==='globalAlpha')return alpha;if(key in target)return target[key];return (...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),String(key));};},
    set(target,key,value){if(key==='globalAlpha')alpha=value;else target[key]=value;return true;}
  });
  for(const hero of ['bunny','hedgehog','owl']){
    const level=createLevel(hero,gameConfig);level.x=gameConfig.level.goal;level.camera=gameConfig.level.width-960;level.snakes.forEach(s=>s.hp=0);
    for(const progress of [0,.001,.12,.35,.5,.75,.99,1])drawBossEntry(context,level,createBoss(config),gameConfig,1,{hero,progress});
  }
  assert.equal(stack.length,0);
});
