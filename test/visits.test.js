import test from 'node:test';
import assert from 'node:assert/strict';
import {createLevel,advanceVisits,stepLevel,terrainY} from '../public/src/platform.js';
import {butterflyPoint} from '../public/src/renderer.js';
import {readFileSync} from 'node:fs';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const hero of Object.keys(config.heroes)){
  test('Forest visitors exclude '+hero+' and include both friends and deer',()=>{
    const level=createLevel(hero,config),seen=new Set();
    let seed=153;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32);
    level.snakes=[];
    for(const spot of level.visits)spot.wait=0;
    for(let i=0;i<2400;i++){
      level.camera=1860*Math.abs((i%400)/200-1);
      level.x=level.camera+480;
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
test('A nearby animal or a fight keeps the meadow quiet until it clears',()=>{
  const level=createLevel('bunny',config,'easy',2);
  const [flowers,fern]=level.visits;
  Object.assign(fern,{guest:'deer',duration:5,age:0});
  advanceVisits(level,1);
  assert.equal(flowers.guest,null);
  level.snakes[0].x=level.x;
  advanceVisits(level,5);
  assert.equal(flowers.guest,null);
  level.snakes=[];
  advanceVisits(level,.1);
  assert.equal(flowers.guest,'butterfly');
});
for(const hero of Object.keys(config.heroes)){
  test('First flight follows movement and the deer follows the first retreat for '+hero,()=>{
    const level=createLevel(hero,config);
    const tick=(right=false)=>stepLevel(level,{right},1/60,config);
    tick();
    assert.ok(!level.firstFlight);
    tick(true);
    for(let i=0;i<130;i++)tick();
    assert.equal(level.firstFlight.to,2);
    assert.ok(level.firstFlight.age>=level.firstFlight.duration);
    const deer=level.visits.find(s=>s.x===536);
    assert.equal(deer.guest,null);
    level.snakes[0].hp=0;
    tick();tick();
    assert.equal(deer.guest,'deer');
    for(let i=0;i<210;i++)tick();
    assert.equal(deer.guest,null);
  });
}
test('Each meadow flight varies within bounds and rests on its destination flower',()=>{
  const level=createLevel('bunny',config,'easy',2),spot=level.visits[0];
  const middles=new Set();
  for(let n=0;n<20;n++){
    advanceVisits(level,.02,()=>n/20);
    assert.equal(spot.guest,'butterfly');
    const start=butterflyPoint(spot,0),end=butterflyPoint(spot,1);
    assert.equal(start.x,-44*spot.side);
    assert.ok(Math.abs(end.x+start.x)<.001);
    for(let i=0;i<=100;i++){
      const {x,y}=butterflyPoint(spot,i/100);
      assert.ok(Math.abs(x)<=100&&y>=-186&&y<=-27);
    }
    middles.add(butterflyPoint(spot,.5).x);
    spot.age=spot.duration-.005;
    advanceVisits(level,.01);
    assert.equal(spot.guest,null);
    assert.ok(spot.wait>=8&&spot.wait<=17);
    assert.ok(Math.abs(butterflyPoint(spot,0).x-end.x)<.001);
    spot.wait=0;
  }
  assert.equal(middles.size,20);
});
test('five stable owl roosts across the trails, no repetition within a trail',()=>{
  const all=new Set();
  for(const n of [1,2,3]){
    const spots=createLevel('bunny',config,'easy',n).visits.filter(s=>s.place==='sky');
    const ids=spots.map(s=>s.roost);
    assert.equal(new Set(ids).size,spots.length);
    ids.forEach(id=>all.add(id));
  }
  assert.deepEqual([...all].sort(),[0,1,2,3,4]);
});

test('opening butterfly returns from the log and keeps visiting all daisies while the player waits',()=>{
  const level=createLevel('hedgehog',config);
  const spot=level.visits.find(s=>s.x===233);
  const destinations=[],dt=1/60;
  const point=()=>butterflyPoint(spot,0,level);
  let prev=point();
  for(let i=0;i<60*48;i++){
    stepLevel(level,{right:i===0},dt,config);
    const f=level.firstFlight,now=point();
    assert.ok(Math.hypot(now.x-prev.x,now.y-prev.y)<8);
    if(now.q===1&&prev.q<1){
      destinations.push(f.to);
      assert.ok(Math.abs(now.x-[-44,44,96][f.to])<.001);
      assert.ok(Math.abs(now.y-(f.to===2?-132:-29))<.001);
    }
    if(now.y>-106&&now.y<-59)assert.ok(now.x<87);
    prev=now;
  }
  assert.deepEqual(destinations.slice(0,3),[2,1,0]);
  assert.ok(destinations.length>=9);
  for(let i=0;i<9;i+=3)assert.deepEqual(destinations.slice(i,i+3).sort(),[0,1,2]);
});

for(const hero of Object.keys(config.heroes)){
  test(hero+' flushes a perched butterfly and can redirect it in flight',()=>{
    const l=createLevel(hero,config),spot=l.visits[0];
    l.snakes=[];
    const tick=()=>stepLevel(l,{},1/60,config);
    const point=()=>butterflyPoint(spot,0,l);
    l.x=spot.x-44-19-33;
    const start=point();
    tick();
    const first=spot.escape;
    assert.ok(first&&point().y<start.y&&point().x>start.x);
    for(let i=0;i<42;i++)tick();
    assert.ok(point().y<start.y-65);
    const airborne=point();
    l.x=spot.x+airborne.x-19+22;
    l.y=l.map.ground+airborne.y-25;
    l.grounded=false;
    tick();
    assert.notEqual(spot.escape,first);
    assert.ok(point().x<airborne.x&&point().y<airborne.y);
    assert.ok(Math.hypot(point().x-airborne.x,point().y-airborne.y)<13);
    l.x=170;l.y=l.map.ground-53;
    for(let i=0;i<190&&spot.escape;i++)tick();
    assert.ok(!spot.escape);
    assert.notEqual(l.firstFlight.to,0);
    assert.equal(point().air,0);
  });
}
test('a butterfly leaves the upper flower on approach and avoids the log',()=>{
  const l=createLevel('bunny',config),spot=l.visits[0];
  l.snakes=[];
  l.firstFlight={from:0,to:2,age:2,duration:1.9,rest:2};
  l.x=340;l.y=l.platforms[0][1]-53;
  for(let i=0;i<180;i++){
    stepLevel(l,{},1/60,config);
    if(i===0)assert.ok(spot.escape);
    const {x,y}=butterflyPoint(spot,0,l);
    if(y>=-106&&y<=-60)assert.ok(x<87);
  }
  assert.ok(!spot.escape);
  assert.notEqual(l.firstFlight.to,2);
});

test('ladybird walks on an idle hero and takes flight on the first step',()=>{
  for(const hero of Object.keys(config.heroes))for(const stage of [1,2,3]){
    const level=createLevel(hero,config,'easy',stage);
    const tick=(right=false)=>stepLevel(level,{right},1/60,config);
    tick();
    const bug=level.ladybird;
    // Replay a route that chooses a head without changing the game's random encounters.
    bug.seed=2;
    bug.duration=1.5;
    for(let i=0;i<400&&bug.surface!=='head';i++)tick();
    assert.equal(bug.surface,'head',hero+' on trail '+stage);
    const x=bug.x;
    for(let i=0;i<50;i++)tick();
    assert.equal(bug.surface,'head');
    assert.ok(bug.x>x&&Math.abs(bug.x-level.x-19)<=6);
    const y=bug.y;
    tick(true);
    assert.equal(bug.mode,'rise');
    for(let i=0;i<8;i++)tick(true);
    assert.ok(bug.open>.9&&bug.wing>.9&&bug.y<y);
  }
});

test('gate dandelions release once per pass in either direction and regrow',()=>{
  for(const hero of Object.keys(config.heroes)){
    const level=createLevel(hero,config);
    level.snakes=[];
    level.stag.opening=1; // Isolate both seed heads beyond the stop line.
    level.x=level.map.goal-215;
    const tick=(input,n)=>{for(let i=0;i<n;i++)stepLevel(level,input,1/60,config)};
    tick({right:true},39);
    const [left,right]=level.dandelions;
    assert.ok(left.release.at<right.release.at);
    assert.equal(right.release.face,1);
    tick({},200);
    assert.equal(left.release,null);
    assert.equal(right.release,null);
    tick({right:true},Math.ceil(170*60/config.heroes[hero].speed)-39);
    tick({left:true},29);
    assert.equal(left.release.face,-1);
    assert.equal(right.release.face,-1);
  }
});

for(const stage of [1,2,3])test('trail '+stage+' releases seeds on ground runs and return trips',()=>{
  const trail=stage===1?config.level:config.trails[stage-2];
  assert.ok(trail.dandelions.length>=2);
  for(const hero of Object.keys(config.heroes))for(const difficulty of ['easy','medium']){
    for(const [i,[x,h]] of trail.dandelions.entries()){
      const l=createLevel(hero,config,difficulty,stage);
      l.snakes=[];
      l.stag.opening=1;
      l.x=x-19-60;
      l.y=terrainY(l.map,x-60)-53;
      const plant=l.dandelions[i];
      const tick=input=>stepLevel(l,input,1/60,config);
      for(let n=0;n<60&&l.x+19<x+60;n++)tick({right:true});
      assert.equal(plant.release.face,1);
      assert.ok(Math.abs(plant.release.y-terrainY(l.map,x)+h)<2);
      for(let n=0;n<190;n++)tick({});
      assert.equal(plant.release,null);
      for(let n=0;n<60&&l.x+19>x-60;n++)tick({left:true});
      assert.equal(plant.release.face,-1);
    }
  }
});

test('passing above the seed heads does not scatter seeds',()=>{
  const level=createLevel('bunny',config);
  level.snakes=[];
  level.x=level.dandelions[0].x-19;
  level.y-=90;level.grounded=false;
  stepLevel(level,{},1/60,config);
  assert.equal(level.dandelions[0].release,null);
  for(let i=0;i<30;i++)stepLevel(level,{},1/60,config);
  assert.ok(level.dandelions[0].release);
});
