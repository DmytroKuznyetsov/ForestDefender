import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBoss,heroAction,bossResponse} from '../public/src/combat.js';
import {createBattleAnimation,advanceBattleAnimation,restoreBossSnapshot,nextBattleStep} from '../public/src/battle-animation.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url))).boss;
const copy=value=>JSON.parse(JSON.stringify(value));

for(const [actor,actions] of [['bunny',['attack','heal','super']],['hedgehog',['attack','guard','super']],['owl',['attack','super']],['boss',['attack','flee']]]){
  for(const action of actions)test(`${actor} ${action}: one visible timeline, one impact, one finish`,()=>{
    let animation=createBattleAnimation(actor,action,{heavy:true,guarded:true,amount:30});
    const initial=copy(animation);let impacts=0,finishes=0;
    assert.ok(animation.duration>=1.1&&animation.duration<=1.5);
    for(let i=0;i<100;i++){
      const previousProgress=animation.progress;
      const step=advanceBattleAnimation(animation,.025);animation=step.animation;
      assert.ok(animation.progress>=previousProgress&&animation.progress<=1);
      if(step.impact){impacts++;assert.ok(animation.progress>=.55);}
      if(step.done)finishes++;
    }
    assert.equal(impacts,1);assert.equal(finishes,1);assert.equal(animation.progress,1);
    assert.equal(initial.progress,0);assert.equal(initial.impacted,false);
    assert.equal(animation.heavy,true);assert.equal(animation.guarded,true);
  });
}

test('paused animation freezes without firing impact/completion',()=>{
  const animation=createBattleAnimation('boss','attack',{heavy:true,guarded:true});
  const paused=advanceBattleAnimation(animation,10,true);
  assert.equal(paused.animation,animation);assert.equal(paused.impact,false);assert.equal(paused.done,false);
  const resume=advanceBattleAnimation(paused.animation,animation.duration*.56);
  assert.equal(resume.impact,true);assert.equal(resume.done,false);
});
test('a delayed frame cannot skip impact or apply it twice',()=>{
  const animation=createBattleAnimation('owl','super');
  const delayed=advanceBattleAnimation(animation,50);
  assert.equal(delayed.impact,true);assert.equal(delayed.done,true);assert.equal(delayed.animation.progress,1);
  const repeated=advanceBattleAnimation(delayed.animation,50);
  assert.equal(repeated.impact,false);assert.equal(repeated.done,false);
});
test('invalid time steps do not corrupt the timeline',()=>{
  const animation=createBattleAnimation('bunny','heal');
  for(const dt of [-1,0,NaN,Infinity])assert.deepEqual(advanceBattleAnimation(animation,dt),{animation,impact:false,done:false});
  assert.throws(()=>createBattleAnimation('unknown','attack'),RangeError);
});
test('HP, charge and used hero commit at impact, never during the wind-up',()=>{
  const original=createBoss(config),result=heroAction(original,'owl','attack',config);
  let committed=original,animation=createBattleAnimation('owl','attack');
  let step=advanceBattleAnimation(animation,animation.duration*.54);animation=step.animation;
  if(step.impact)committed=result.state;
  assert.equal(committed.hp,config.health);assert.equal(committed.used.length,0);assert.equal(committed.charge,config.startingCharge);
  step=advanceBattleAnimation(animation,animation.duration*.02);animation=step.animation;
  if(step.impact)committed=result.state;
  assert.equal(committed.hp,config.health-config.attacks.owl);assert.deepEqual(committed.used,['owl']);
  const restored=restoreBossSnapshot(copy(committed),config);
  assert.equal(restored.hp,committed.hp);assert.deepEqual(restored.used,['owl']);assert.equal(nextBattleStep(restored),'heroes');
  assert.equal('animation' in restored,false);assert.equal('elapsed' in restored,false);
});
test('reload after the third hero impact schedules one boss response',()=>{
  let state=createBoss(config);
  for(const [hero,action]of [['bunny','heal'],['hedgehog','guard'],['owl','attack']])state=heroAction(state,hero,action,config).state;
  const restored=restoreBossSnapshot(copy(state),config);
  assert.equal(nextBattleStep(restored),'boss');
  const response=bossResponse(restored,config);
  let committed=restored;
  const animation=createBattleAnimation('boss','attack',{heavy:restored.heavy,guarded:restored.guard});
  const windup=advanceBattleAnimation(animation,animation.duration*.5);
  assert.equal(windup.impact,false);assert.equal(committed.partyHp,config.partyHealth);
  const impact=advanceBattleAnimation(windup.animation,animation.duration*.1);
  if(impact.impact)committed=response.state;
  assert.equal(committed.partyHp,config.partyHealth-Math.round(config.heavyDamage*config.guardMultiplier));
  assert.equal(impact.animation.heavy,true);assert.equal(impact.animation.guarded,true);
  assert.equal(committed.heavy,false,'next-round warning differs from the attack snapshot');
  const afterReload=restoreBossSnapshot(copy(committed),config);
  assert.equal(nextBattleStep(afterReload),'heroes');
  assert.equal(bossResponse(afterReload,config),null,'already-applied boss response must not replay');
});
test('winning impact is restored into flee, and only flee completion permits the victory screen',()=>{
  const state=createBoss(config);state.hp=1;
  const winning=heroAction(state,'owl','attack',config).state;
  assert.equal(nextBattleStep(restoreBossSnapshot(copy(winning),config)),'flee');
  const flee=createBattleAnimation('boss','flee');
  const halfway=advanceBattleAnimation(flee,.8);assert.equal(halfway.done,false);
  const end=advanceBattleAnimation(halfway.animation,.8);assert.equal(end.done,true);
});
test('losing impact restores one respawn instead of another boss attack',()=>{
  const state=createBoss(config);state.partyHp=1;state.used=['bunny','hedgehog','owl'];
  const losing=bossResponse(state,config).state;
  const restored=restoreBossSnapshot(copy(losing),config);
  assert.equal(restored.partyHp,0);assert.equal(restored.outcome,'lose');assert.equal(nextBattleStep(restored),'respawn');
  assert.equal(bossResponse(restored,config),null);
});
test('restore validates saved combat fields and ignores transient animation data',()=>{
  const good=createBoss(config);good.used=['bunny'];
  const restored=restoreBossSnapshot({...copy(good),animation:{actor:'boss'},pendingResult:{partyHp:0},maxHp:999},config);
  assert.equal(restored.maxHp,config.health);assert.deepEqual(restored.used,['bunny']);
  assert.equal('pendingResult' in restored,false);assert.equal('animation' in restored,false);
  for(const invalid of [{...good,used:['bunny','bunny']},{...good,hp:-1},{...good,partyHp:NaN},{...good,charge:500},{...good,used:['boss']}])assert.deepEqual(restoreBossSnapshot(invalid,config),createBoss(config));
  assert.equal(nextBattleStep(restoreBossSnapshot({...good,hp:0,outcome:null},config)),'flee');
  assert.equal(nextBattleStep(restoreBossSnapshot({...good,partyHp:0,outcome:null},config)),'respawn');
});
