import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,attack,stepLevel,terrainY} from '../public/src/platform.js';
import {drawLevel,setSceneWidth} from '../public/src/renderer.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
function visitorDrawing(place,progress,camera=0){
  const level=createLevel('bunny',config);
  const spot=level.visits.find(s=>s.place===place);
  level.visits=[spot];level.camera=camera;
  // Use an ordinary meadow instead of the scripted first flight.
  Object.assign(spot,{x:420,guest:{flowers:'butterfly',sky:'owl',fern:'deer'}[place],duration:8,face:1});
  spot.age=spot.duration*progress;
  // Freeze everything but visit age, as in the reduced-motion render path.
  const calls=[];
  let depth=0,visitorDepth=0;
  const ctx=new Proxy({
    save(){depth++},
    restore(){if(depth===visitorDepth)visitorDepth=0;depth--},
    translate(x,y){
      if(x===spot.x&&y===level.map.ground)visitorDepth=depth;
      if(visitorDepth)calls.push(['translate',x,y]);
    },
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
    get(target,key){return target[key]??((...args)=>{if(visitorDepth&&['rotate','scale'].includes(key))calls.push([key,...args]);});}
  });
  drawLevel(ctx,level,config,0);
  return calls;
}
for(const place of ['sky','fern','flowers']){
  test(place+' uses visit age even when the background clock is zero',()=>{
    assert.notDeepEqual(visitorDrawing(place,.4),visitorDrawing(place,.8));
    const a=visitorDrawing(place,.8,0),b=visitorDrawing(place,.8,150);
    assert.deepEqual(a[0],['translate',420,config.level.ground]);
    assert.deepEqual(a,b);
  });
}
test('both birds pass behind the leaves of each roost on arrival and departure',()=>{
  const level=createLevel('bunny',config);
  const spot=level.visits.find(s=>s.place==='sky');
  spot.x=420;
  level.visits=[spot];
  const fills=[];
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    fill(){fills.push(this.fillStyle)}
  },{get:(target,key)=>target[key]??(()=>{})});
  for(const [roost,green] of ['#628e71','#749775','#548775','#799c72','#6a9572'].entries()){
    for(const [guest,ink] of [['owl','#385e5b'],['bird','#426962']])for(const face of [-1,1])for(const age of [.01,9.99]){
      Object.assign(spot,{roost,guest,face,age,duration:10});
      fills.length=0;
      drawLevel(ctx,level,config,1,{hideHero:true});
      const bird=fills.lastIndexOf(ink);
      assert.ok(bird>=0&&fills.lastIndexOf(green)>bird);
    }
  }
});
test('checkpoint and hit lighting render together without advancing the simulation',()=>{
  const level=createLevel('hedgehog',config);
  level.checkpointReached=true;
  level.camera=level.map.checkpoint-400;
  const snake=level.snakes[0];
  snake.x=level.map.checkpoint-210;
  snake.flash=.12;
  const lights=[];
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient(...args){lights.push(args);return {addColorStop(){}};}
  },{get(target,key){return target[key]??(()=>{});}});
  drawLevel(ctx,level,config,1);
  assert.ok(lights.some(([x,y,,,,r])=>Math.abs(x)<1&&y===2&&r>20&&r<26));
  assert.ok(lights.some(([x])=>x===snake.x));
  assert.equal(snake.flash,.12);
  assert.equal(level.elapsed,0);
});

for(const [surface,stage] of [['ground',1],['platform',1],['trail',2]]){
  test('water drops fade during retreat on '+surface,()=>{
    const level=createLevel('bunny',config,'easy',stage);
    const snake=level.snakes.find(s=>s.kind==='green' && s.id.includes(':ground:')===(surface!=='platform'));
    level.snakes=[snake];
    snake.hp=1;
    level.x=snake.x-89;
    level.y=snake.surfaceY-53;
    const tick=dt=>stepLevel(level,{},dt,config);
    let drops=0;
    const ctx=new Proxy({
      createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
      fill(){if(['#e4ffff','#68c4e0'].includes(this.fillStyle))drops++}
    },{get:(target,key)=>target[key]??(()=>{})});
    function countDrops(){
      drops=0;drawLevel(ctx,level,config,level.elapsed);return drops;
    }
    attack(level,config);
    for(let i=0;i<15&&snake.hp;i++)tick(.01);
    assert.equal(snake.hp,0);
    assert.equal(snake.flash,.18);
    assert.equal(countDrops(),8);
    tick(.09);
    assert.equal(snake.flash,.09);
    tick(.09);
    assert.ok(snake.flee>0);
    assert.equal(countDrops(),0);
    for(let i=0;i<80;i++)tick(.02);
    assert.equal(snake.flee,0);
    assert.equal(snake.flash,0);
    snake.flash=.18; // Even stale hit state must not render for an absent snake.
    assert.equal(countDrops(),0);
  });
}

test('forest specks drift independently and halos fade continuously at a fixed camera',()=>{
  let lights=[],dark=false,litAgain=false;
  const stack=[];
  const ctx=new Proxy({
    globalAlpha:1,
    save(){stack.push(this.globalAlpha);},
    restore(){this.globalAlpha=stack.pop();},
    ellipse(x,y){
      if(this.fillStyle!=='#fffbd7cd')return;
      assert.deepEqual([x,y,this.globalAlpha],lights.at(-1));
      if(this.globalAlpha===0)dark=true;
      if(dark&&this.globalAlpha>.9)litAgain=true;
    },
    createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient(x,y){
      return {addColorStop(stop,color){
        if(color==='#fffbb577')lights.push([x,y,ctx.globalAlpha]);
      }};
    }
  },{get:(obj,key)=>obj[key]??(()=>{})});
  const level=createLevel('hedgehog',config,'easy',2);
  let prev;
  for(let i=0;i<120;i++){
    lights=[];ctx.globalAlpha=1;
    drawLevel(ctx,level,config,0,{moteTime:i/30});
    assert.ok(lights.length>10);
    if(prev){
      const speeds=new Set();
      for(const [x,y,a] of lights){
        if(x<0||x>960)continue;
        const prior=prev.find(([u,v])=>Math.hypot(u-x,v-y)<1);
        assert.ok(prior);
        assert.ok(Math.abs(a-prior[2])<.05);
        speeds.add(Math.round((x-prior[0])*30));
      }
      assert.ok(speeds.size>4);
    }
    prev=lights;
  }
  assert.ok(dark&&litAgain);
});

test('plants and visitors remain visible in both landscape margins and cull beyond them',()=>{
  function visible(width,options){
    const level=createLevel('bunny',config);
    level.camera=500;
    const positions=[25,350,1610,1990];
    level.map={...level.map,beds:positions.map(x=>[x,0,0,423]),shoots:[]};
    const flowers=level.visits.find(s=>s.place==='flowers');
    level.visits=positions.map(x=>({...flowers,x,guest:'butterfly',age:3,duration:8,face:1}));
    const beds=new Set(),visits=new Set();
    const gradient=()=>({addColorStop(){}});
    const ctx=new Proxy({
      createLinearGradient:gradient,createRadialGradient:gradient,
      translate(x,y){
        if(!positions.includes(x))return;
        if(y===423)beds.add(x);
        if(y===terrainY(level.map,x))visits.add(x);
      }
    },{get:(target,key)=>target[key]??(()=>{})});
    setSceneWidth(ctx,width);
    drawLevel(ctx,level,config,0,options);
    return [[...beds],[...visits]];
  }
  assert.deepEqual(visible(960),[[],[]]);
  const expected=[[350,1610],[350,1610]];
  assert.deepEqual(visible(1404),expected);
  assert.deepEqual(visible(960,{bleed:222}),expected);
});
