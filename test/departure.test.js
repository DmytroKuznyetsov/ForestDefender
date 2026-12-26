import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel} from '../public/src/platform.js';
import {arenaGround,departureView,trailOrigin,bossPathView} from '../public/src/entrance.js';
import {drawDeparture} from '../public/src/renderer.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const team=['bunny','hedgehog','owl'];
for(const stage of [1,2])for(const hero of team){
  test('continuous departure from trail '+stage+' with '+hero,()=>{
    const level=createLevel(hero,config,'easy',stage);
    const next=createLevel(hero,config,'easy',stage+1);
    const arena=bossPathView({progress:1,hero},level,level.map);
    let last=departureView(0,next);
    assert.equal(last.x,arena.heroes[hero].x);
    assert.equal(last.ground,arenaGround);
    assert.equal(last.scale,arena.heroes[hero].scale);
    assert.deepEqual(Object.keys(last.friends).sort(),team.filter(id=>id!==hero));
    let depth=0,backgrounds=0;
    const c=new Proxy({
      createLinearGradient:()=>({linear:true,addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
      save(){depth++},restore(){depth--;assert.ok(depth>=0)},
      fillRect(x,y,w,h){if(this.fillStyle.linear&&x===0&&y===0&&w===960&&h===540)backgrounds++}
    },{get:(target,key)=>target[key]??((...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))})});
    for(let i=0;i<=120;i++){
      const progress=i/120,v=departureView(progress,next);
      assert.ok(v.pan>=last.pan&&v.worldX>=last.worldX&&v.ground>=last.ground);
      assert.ok(v.x>70&&v.x<500);
      if(i%20===0){
        backgrounds=0;drawDeparture(c,{level,config,red:true},next,{progress},progress*4.6,false);
        assert.equal(depth,0);assert.equal(backgrounds,1);
      }
      last=v;
    }
    assert.equal(last.x,next.x+19);assert.equal(last.ground,next.y+53);
    assert.ok(Math.abs(last.scale-.82)<1e-8);
    assert.equal(trailOrigin(stage,level.map)+arena.cameraX+last.pan,trailOrigin(stage+1,next.map));
    if(hero!=='owl')assert.ok(last.friends.owl.y<0);
    if(hero!=='bunny')assert.ok(last.friends.bunny.x<-100);
    if(hero!=='hedgehog')assert.equal(last.friends.hedgehog.hide,1);
  });
}

test('the mobile departure reaches the next trail at its lifted camera height',()=>{
  for(const stage of [2,3]){
    const next=createLevel('hedgehog',config,'easy',stage);
    for(const lift of [37.25,41.75]){
      const first=departureView(0,next,lift);
      const last=departureView(1,next,lift);
      assert.equal(first.ground,arenaGround);
      assert.equal(last.ground,next.y+53-lift);
      assert.equal(last.x,next.x+19);
      const midpoint=departureView(.56,next,lift);
      assert.equal(midpoint.ground,departureView(.56,next).ground-lift*midpoint.travel);
    }
  }
});

test('forest lights keep drifting through the handoff to trail two with still scenery',async()=>{
  const {drawLevel}=await import('../public/src/renderer.js');
  const level=createLevel('hedgehog',config);
  const next=createLevel('hedgehog',config,'easy',2);
  const dots=[];
  const c=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    ellipse(x,y,r){if(this.fillStyle==='#fffbd7cd')dots.push([x,y,r]);}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  function frame(t){
    drawLevel(c,next,config,0,{moteTime:t});
    return dots.splice(0);
  }
  drawDeparture(c,{level,config},next,{progress:1},42,true);
  const last=dots.splice(0);
  assert.ok(last.length>10);
  assert.deepEqual(frame(42),last);
  for(const camera of [0,930,1860]){
    next.camera=camera;
    const before=frame(43);
    assert.deepEqual(frame(43),before);
    assert.notDeepEqual(frame(44),before);
  }
});
