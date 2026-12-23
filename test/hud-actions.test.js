import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,attack,jump,stepLevel,superAttack} from '../public/src/platform.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const [hero,delay] of Object.entries({hedgehog:1,bunny:2,owl:2})){
  test(hero+' medium attack and jump recover independently, with feedback only on success',()=>{
    const l=createLevel(hero,config,'medium');
    const tick=()=>stepLevel(l,{},1/60,config);
    jump(l);tick();
    assert.equal(l.jumpWait,1);
    assert.ok(attack(l,config));
    assert.equal(l.cooldown,delay);
    const start=l.attackAt;
    for(let i=1;i<60;i++)tick();
    jump(l);
    assert.equal(l.jumpBuffer,0);
    assert.equal(attack(l,config),false);
    assert.equal(l.attackAt,start);
    tick();
    assert.equal(l.jumpWait,0);
    if(delay===2){
      assert.equal(attack(l,config),false);
      for(let i=0;i<60;i++)tick();
    }
    assert.ok(attack(l,config));
    assert.ok(l.attackAt>start);
  });
  test(hero+' easy preserves original attack timing and super feedback',()=>{
    const l=createLevel(hero,config,'easy');
    assert.ok(attack(l,config));
    assert.equal(l.cooldown,config.heroes[hero].cooldown);
    assert.equal(superAttack(l,config),false);
    assert.equal(l.superAt,undefined);
    l.charge=100;l.hp--;
    assert.ok(superAttack(l,config));
    assert.equal(l.superAt,l.elapsed);
  });
}
