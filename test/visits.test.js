import test from 'node:test';
import assert from 'node:assert/strict';
import {createLevel,advanceVisits} from '../public/src/platform.js';
import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const hero of Object.keys(config.heroes)){
  test('Forest visitors exclude '+hero+' and include both friends and deer',()=>{
    const level=createLevel(hero,config),seen=new Set();
    let seed=153;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
    for(const spot of level.visits)spot.wait=0;
    for(let i=0;i<2400;i++){
      level.camera=1860*Math.abs((i%400)/200-1);
      advanceVisits(level,.1,random);
      const guests=level.visits.map(s=>s.guest).filter(Boolean);
      const animals=guests.filter(id=>id!=='butterfly');
      assert.equal(animals.length,new Set(animals).size);
      for(const id of guests)seen.add(id);
    }
    assert.ok(!seen.has(hero));
    for(const id of ['bunny','owl','hedgehog','deer','butterfly'])if(id!==hero)assert.ok(seen.has(id),id);
  });
}
test('Butterfly rests on the flower it landed on even after camera moves away',()=>{
  const spot={place:'flowers',x:200,side:1,guest:'butterfly',age:2,duration:5};
  const level={visits:[spot],camera:1500};
  advanceVisits(level,1);
  assert.equal(spot.guest,'butterfly');
  advanceVisits(level,2);
  assert.equal(spot.guest,null);
  assert.equal(spot.side,-1);
  level.camera=0;
  advanceVisits(level,17,()=>.5);
  assert.equal(spot.guest,'butterfly');
  assert.equal(spot.side,-1);
});
test('Butterflies fly repeatedly even with two other visitors and no camera movement',()=>{
  const level=createLevel('bunny',config);
  for(const s of level.visits.slice(1,3))Object.assign(s,{guest:s.place==='sky'?'owl':'deer',duration:30,age:0});
  const first=level.visits[0];
  let flights=0,idle=0;
  for(let i=0;i<1200;i++){
    const wasFlying=first.guest;
    advanceVisits(level,1/60,()=>.05);
    if(!wasFlying&&first.guest)flights++;
    idle=first.guest?0:idle+1;
    assert.ok(idle<60);
  }
  assert.ok(flights>=4);
});
for(const hero of Object.keys(config.heroes)){
  test('Opening clearing is visible for '+hero,()=>{
    const level=createLevel(hero,config);
    for(let i=0;i<120;i++){
      advanceVisits(level,1/60);
      for(const guest of ['deer',hero==='owl'?'bird':'owl']){
        const visitor=level.visits.find(s=>s.guest===guest);
        assert.ok(visitor.x>0&&visitor.x<960);
        assert.ok(visitor.age/visitor.duration>=.35&&visitor.age/visitor.duration<.61);
      }
    }
  });
}
