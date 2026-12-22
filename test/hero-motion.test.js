import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,attack,jump,superAttack} from '../public/src/platform.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const hero of ['bunny','owl','hedgehog']){
 test(hero+' gestures alternate without overlapping blinks or actions',()=>{
   const level=createLevel(hero,config);level.snakes=[];
   const seen=new Set(),m=level.motion;
   let blink=false;
   for(let i=0;i<1440;i++){
     stepLevel(level,{},1/60,config);
     if(m.gesture){assert.equal(m.blink,1);seen.add(m.second);}
     if(m.blink<1)blink=true;
   }
   assert.equal(seen.size,2);assert.ok(blink);
   m.wait=-.7;stepLevel(level,{},1/60,config);assert.ok(m.gesture>.8);
   attack(level,config);assert.equal(m.gesture,0);
   level.charge=100;level.hp--;m.gesture=1;superAttack(level,config);assert.equal(m.gesture,0);
 });
 test(hero+' moves, jumps, lands and settles',()=>{
   const level=createLevel(hero,config);level.snakes=[];
   const tick=input=>stepLevel(level,input,1/60,config);
   for(let i=0;i<9;i++)tick({right:true});
   const m=level.motion;assert.equal(m.walk,1);assert.ok(m.step>0);
   jump(level);for(let i=0;i<22;i++)tick({});
   assert.equal(m.air,1);assert.equal(m.walk,0);
   for(let i=0;i<60&&!level.grounded;i++)tick({});
   assert.ok(level.grounded && m.land>0);
   for(let i=0;i<20;i++)tick({});
   assert.equal(m.air+m.walk+m.land,0);
 });
}

import {drawLevel} from '../public/src/renderer.js';

test('a reduced-motion background does not freeze hero poses',()=>{
  for(const hero of ['bunny','owl','hedgehog']){
    const level=createLevel(hero,config);
    level.snakes=[];level.visits=[];
    function pose(){
      const calls=[];
      const ctx=new Proxy({
        createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})
      },{get(target,key){return target[key]??((...args)=>{if(['translate','rotate','scale'].includes(key))calls.push([key,...args]);});}});
      drawLevel(ctx,level,config,0,{reduceMotion:true});
      const start=calls.findLastIndex(([op,x,y])=>op==='translate'&&x===level.x+19&&y===level.y+53);
      assert.ok(start>=0);
      return calls.slice(start+1);
    }
    const standing=pose();
    for(const state of [{walk:1,step:.25},{air:1},{gesture:1},{blink:.06}]){
      const initial=level.motion;
      level.motion={...initial,...state};
      assert.notDeepEqual(pose(),standing,hero+' '+JSON.stringify(state));
      level.motion=initial;
    }
    level.elapsed=.5;
    assert.notDeepEqual(pose(),standing);
  }
});

import {battleIdlePose} from '../public/src/renderer.js';

test('battle gestures are staggered and do not blink over either idle pose',()=>{
  const seen=[new Set(),new Set(),new Set()];
  for(let frame=0;frame<28*60;frame++){
    const t=frame/60;
    const poses=seen.map((_,i)=>battleIdlePose(t,i));
    assert.ok(poses.filter(p=>p.gesture>0).length<=(t<5?0:1));
    poses.forEach((pose,i)=>{
      if(pose.gesture>0)assert.equal(pose.blink,1);
      if(pose.gesture>.95)seen[i].add(pose.second);
    });
  }
  for(const poses of seen)assert.equal(poses.size,2);
});

test('bunny gaits track travelled distance without changing movement or water shots',()=>{
  const levels=[createLevel('bunny',config),createLevel('bunny',config)];
  levels[1].motion.hop=false;
  for(const l of levels){l.snakes=[];l.visits=[]}
  const [hop,walk]=levels;
  for(let i=0;i<130;i++){
    for(const l of levels){
      if(i===20)jump(l);
      if(i===7||i===40)attack(l,config);
      stepLevel(l,{right:i<70},1/60,config);
    }
    for(const k of ['x','y','vx','vy','grounded','projectiles'])assert.deepEqual(hop[k],walk[k]);
    if(i===14){
      assert.ok(Math.abs(hop.motion.step-.75)<1e-8);
      assert.ok(Math.abs(walk.motion.step-.5)<1e-8);
    }
  }
  assert.equal(hop.motion.walk,0);
  assert.equal(walk.motion.walk,0);
});
