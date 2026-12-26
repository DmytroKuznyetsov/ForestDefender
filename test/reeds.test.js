import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY,reedBanks} from '../public/src/platform.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const [bank,x] of reedBanks.entries()){
  test('Reeds on bank '+x+' keep pressure through stops and turns and recover after retreat',()=>{
    const l=createLevel('bunny',config,'easy',3);
    const n=l.snakes[0],side=bank===0?-1:1;
    l.snakes=[n];
    const center=x+side*22;
    function contact(dir,duck,frames){
      for(let i=0;i<frames;i++){
        for(const s of l.snakes)Object.assign(s,{dir,duck,x:center,surfaceY:terrainY(l.map,center)});
        stepLevel(l,{},1/60,config);
      }
    }
    contact(side,0,30);
    assert.ok(l.reeds[bank].every(value=>value>.99));
    assert.deepEqual(l.reeds[1-bank],[0,0,0]);
    contact(-side,0,1);
    assert.ok(l.reeds[bank].every(value=>value>.99));
    l.snakes.push({...n});
    contact(side,0,12);
    assert.ok(l.reeds[bank].every(value=>value>.99&&value<=1));
    l.snakes=[l.snakes[1]];
    contact(-side,1,65);
    assert.ok(l.reeds[bank].every(value=>value>.67&&value<.71));
    l.snakes=[];
    contact(side,0,1);
    assert.ok(l.reeds[bank].every(value=>value>.6));
    contact(side,0,100);
    assert.ok(l.reeds[bank].every(value=>value<.005));
  });
}

for(const [bank,x] of reedBanks.entries()){
  test('Reed tips release while leaves stay pressed at '+x,()=>{
    for(const hz of [30,60,120]){
      const l=createLevel('hedgehog',config,'easy',3);
      const n=l.snakes.find(s=>s.kind==='green'&&s.onTrail),dir=bank?-1:1;
      l.snakes=[n];
      function tick(at,face=dir){
        Object.assign(n,{x:at,dir:face,surfaceY:terrainY(l.map,at)});
        stepLevel(l,{},1/hz,config);
        return l.reedStems[bank][1].angle*dir;
      }
      assert.equal(Math.abs(tick(x-dir*55)),0);
      const angles=Array.from({length:2*hz},()=>tick(x));
      assert.ok(Math.max(...angles)>.06&&Math.max(...angles)<.14);
      assert.ok(Math.min(...angles)<-.003);
      assert.equal(Math.abs(angles.at(-1)),0);
      assert.ok(l.reeds[bank].every(pressure=>pressure>.99));
      assert.equal(Math.abs(tick(x,-dir)),0);
      tick(x-dir*55);
      assert.ok(tick(x)>0);
    }
  });
}

test('A hero can brush a reed again after leaving it',()=>{
  const l=createLevel('bunny',config,'easy',3);
  l.snakes=[];
  function tick(center){
    l.x=center-19;l.y=terrainY(l.map,center)-53;
    stepLevel(l,{},1/60,config);
    return l.reedStems[0][1].angle;
  }
  const x=reedBanks[0];
  assert.ok(tick(x-5)>0);
  for(let i=0;i<120;i++)tick(x-5);
  assert.equal(tick(x-5),0);
  tick(x-60);
  assert.ok(tick(x+5)<0);
});
