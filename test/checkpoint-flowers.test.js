import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {jump,flowerFrame,chooseFlower,createLevel,stepLevel,terrainY} from '../public/src/platform.js';
import {loadSave,saveProgress} from '../public/src/storage.js';
import {levelProgressSnapshot,restoreLevelProgress,loseLife} from '../public/src/progress.js';
import {drawLevel} from '../public/src/renderer.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const ids=[1,2,4,5,6,7,8,9,10];
test('nine equal intervals, no umbrella or reroll on resume',()=>{
  ids.forEach((id,i)=>{
    assert.equal(chooseFlower(undefined,()=>(i+.5)/9),id);
    assert.equal(chooseFlower(id,()=>assert.fail('reroll')),id);
  });
  for(const old of [undefined,3,11,null,'2'])assert.equal(chooseFlower(old,()=>0),1);
});
for(const trail of [1,2,3])test('checkpoint flower survives storage and respawn on trail '+trail,()=>{
 const storage={setItem(k,v){this[k]=v},getItem(k){return this[k]}};
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(obj,key)=>obj[key]??(()=>{})});
 for(const id of ids){
  const level=createLevel('hedgehog',config,'easy',trail,id);
  level.x=level.map.checkpoint;level.y=terrainY(level.map,level.x+19)-53;
  level.camera=level.x-350;
  stepLevel(level,{},1/60,config);
  assert.equal(level.checkpointReached,true);
  for(const time of [0,1.8,5]){
   level.flowerTime=time;
   drawLevel(ctx,level,config,time);
   assert.equal(level.flowerId,id);
  }
  assert.ok(saveProgress({progress:{checkpoint:levelProgressSnapshot(level,3)}},storage));
  const cp=loseLife(loadSave(storage).progress.checkpoint);
  assert.equal(cp.flowerId,id);
  const resumed=createLevel(cp.hero,config,'easy',trail,cp.flowerId);
  restoreLevelProgress(resumed,cp,resumed.map);
  assert.equal(resumed.flowerId,id);
  assert.equal(resumed.x,resumed.map.checkpoint);
  assert.equal(resumed.flowerStart,null);
 }
});
test('a running hero sees intermediate light before the checkpoint leaves the frame, including reduced motion',()=>{
 for(const reduced of [true,false])for(const hero of ['hedgehog','bunny','owl']){
  const level=createLevel(hero,config,'easy',1,4);
  level.snakes.forEach(s=>s.hp=0);
  level.x=level.map.checkpoint-490;
  level.y=terrainY(level.map,level.x+19)-53;
  level.camera=level.x-280;
  const brightness=new Set(),stack=[];
  const ctx=new Proxy({
   globalAlpha:1,
   save(){stack.push(this.globalAlpha)},
   restore(){this.globalAlpha=stack.pop()},
   createLinearGradient:()=>({addColorStop(){}}),
   createRadialGradient(x,y,z,u,v,r){
    if(y===2&&Math.abs(x)<1&&r>20&&r<26)brightness.add(this.globalAlpha);
    return {addColorStop(){}};
   }
  },{get:(obj,key)=>obj[key]??(()=>{})});
  for(let i=0;i<600;i++){
   stepLevel(level,{right:true},1/60,config);flowerFrame(level,1/60);
   if(level.x+19<level.map.checkpoint)assert.equal(level.checkpointReached,false);
   if(level.camera>level.map.checkpoint-40)break;
   if(i%3===0)drawLevel(ctx,level,config,reduced?0:level.elapsed);
  }
  assert.ok(level.flowerTime>3);
  assert.ok(brightness.size>=8,hero+' intermediate frames: '+brightness.size);
 }
});
test('the flower clock cannot slow a hero, jump, attack or camera at 30, 60 or 120 Hz',()=>{
 for(const hz of [30,60,120])for(const hero of Object.keys(config.heroes))for(const trail of [1,2,3]){
  const l=createLevel(hero,config,'easy',trail,4);
  l.snakes=[];l.x=l.map.checkpoint-610;l.camera=l.x-280;
  l.y=terrainY(l.map,l.x+19)-53;
  const normal=structuredClone(l);
  for(let i=0;i<5*hz;i++){
    const input={right:i<hz*4,left:i>=hz*4,attack:true};
    if(i===hz*2)l.jumpBuffer=normal.jumpBuffer=.1;
    flowerFrame(l,1/hz);
    stepLevel(l,input,1/hz,config);stepLevel(normal,input,1/hz,config);
    for(const key of ['x','y','vx','vy','camera','elapsed','cooldown','swing','checkpointReached'])
      assert.equal(l[key],normal[key],key);
  }
  assert.ok(l.checkpointReached);
 }
});
for(const upper of [false,true])test('six lights on an uninterrupted run '+(upper?'over logs':'on the ground'),()=>{
  const level=createLevel('hedgehog',config);
  const jumps=upper?[221,409,675,960,1238]:[];
  let flashes=0,maxLights=0,started;
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient(x,y,z,u,v,r){
      if(x===0&&y===0&&r===17)flashes++;
      return {addColorStop(){}};
    }
  },{get:(obj,key)=>obj[key]??(()=>{})});
  for(let i=0;i<800;i++){
    if(level.x>=jumps[0]){jumps.shift();jump(level)}
    stepLevel(level,{right:true},1/60,config);
    flowerFrame(level,1/60);
    if(!level.checkpointReached){
      assert.equal(level.flowerTime,undefined);
      continue;
    }
    if(started===undefined){
      started=level.flowerStart;
      assert.equal(level.y+53<level.map.ground,upper);
      assert.ok(Math.abs(level.x+19-level.map.checkpoint)<4);
    }
    assert.equal(level.flowerStart,started);
    flashes=0;
    drawLevel(ctx,level,config,level.elapsed);
    maxLights=Math.max(maxLights,flashes);
    if(level.camera>level.map.checkpoint+160)break;
  }
  assert.equal(maxLights,6);
});
test('soft glow keeps its own clock after blooming and resuming',()=>{
 for(const id of ids){
  const level=createLevel('hedgehog',config,'easy',1,id);
  level.x=level.map.checkpoint;
  level.camera=level.x-280;
  stepLevel(level,{},1/60,config);
  flowerFrame(level,10);
  assert.equal(level.flowerTime,7);
  const resumed=createLevel(level.hero,config);
  restoreLevelProgress(resumed,levelProgressSnapshot(level,3),resumed.map);
  function glass(l,time){
    let radius;
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),
      createRadialGradient(x,y,z,u,v,r){
        if(y===2&&Math.abs(x)<1&&r>20&&r<26)radius=r;
        return {addColorStop(){}};
      }
    },{get:(obj,key)=>obj[key]??(()=>{})});
    drawLevel(ctx,l,config,time);
    assert.ok(Number.isFinite(radius));
    return radius;
  }
  assert.notEqual(glass(level,10),glass(level,11));
  assert.equal(glass(level,11),glass(resumed,11));
  assert.notEqual(glass(resumed,11),glass(resumed,12));
  for(const state of [level,resumed]){
    state.elapsed=10;
    const reduced=glass(state,0);
    assert.equal(reduced,glass(state,10));
    assert.equal(reduced,glass(state,0),'redrawing a paused frame must preserve the glow');
    state.elapsed=11;
    assert.notEqual(reduced,glass(state,0),'reduced motion still allows lamp flicker');
  }
 }
});
