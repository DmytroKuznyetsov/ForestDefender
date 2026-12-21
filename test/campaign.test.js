import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as combat from '../public/src/combat.js';
import * as animation from '../public/src/battle-animation.js';
import * as entrance from '../public/src/entrance.js';
import * as platform from '../public/src/platform.js';
import * as progress from '../public/src/progress.js';

const game=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const main=readFileSync(new URL('../public/src/main.js',import.meta.url),'utf8');
const source=main.slice(main.indexOf('const $='),main.indexOf('async function initialize'));
test('Three team battles resume on their own trail and only the last victory ends the game',()=>{
  const element={dataset:{},addEventListener(){},remove(){},append(){},setAttribute(){},querySelectorAll:()=>[],classList:{toggle(){}},
    getBoundingClientRect:()=>({width:80,height:90}),getContext:()=>({setTransform(){},clearRect(){}})};
  const document={querySelector:()=>element,createElement:()=>({...element}),querySelectorAll:()=>[],addEventListener(){}};
  const api=runInNewContext(source+`
    config=game;
    startLevel('owl',false,'medium');
    ({startBoss,openBossBattle,act,updateBattleAnimation,advanceDeparture,togglePause,
      get state(){return {phase,level,boss,checkpoint:save.progress.checkpoint,wins:victoryCount()}}})
  `,{...combat,...animation,...entrance,...platform,...progress,game,document,matchMedia:()=>({matches:false}),
    loadSave:()=>({progress:{}}),saveProgress:()=>true,addEventListener(){},drawHero(){}});
  for(let stage=1;stage<=3;stage++){
    assert.equal(api.state.phase,'level');
    assert.equal(api.state.level.stage,stage);
    assert.equal(api.state.level.hero,'owl');
    assert.equal(api.state.level.difficulty,'medium');
    api.startBoss('owl');api.openBossBattle();
    api.act('owl','attack');api.updateBattleAnimation(5);
    const hp=api.state.boss.hp;
    assert.ok(hp<game.boss.health);
    assert.equal(api.state.checkpoint.trail,stage);
    api.startBoss('owl',true);api.openBossBattle();
    assert.equal(api.state.level.stage,stage);
    assert.equal(api.state.boss.hp,hp);
    for(let i=0;i<20&&!api.state.boss.outcome;i++){
      for(const [id,action] of [['hedgehog','guard'],['bunny','heal'],['owl','attack']]){
        if(api.state.boss.used.includes(id))continue;
        api.act(id,action);api.updateBattleAnimation(5);
        if(api.state.boss.outcome)break;
      }
      if(!api.state.boss.outcome)api.updateBattleAnimation(5);
    }
    assert.equal(api.state.boss.outcome,'win');
    assert.equal(api.state.phase,'boss');
    assert.equal(api.state.wins,0);
    api.updateBattleAnimation(5);
    if(stage<3){
      assert.equal(api.state.phase,'departure');
      assert.equal(api.state.checkpoint.trail,stage+1);
      api.togglePause();api.advanceDeparture(6);
      assert.equal(api.state.phase,'departure');
      api.togglePause();api.advanceDeparture(2);
      assert.equal(api.state.phase,'departure');
      api.advanceDeparture(3);
      assert.equal(api.state.phase,'level');
      assert.equal(api.state.level.stage,stage+1);
    }
  }
  assert.equal(api.state.phase,'win');
  assert.equal(api.state.wins,1);
  assert.equal(api.state.checkpoint,null);
});
