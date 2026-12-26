import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY,jump} from '../public/src/platform.js';
import {levelProgressSnapshot,restoreLevelProgress,loseLife} from '../public/src/progress.js';
import {saveProgress,loadSave} from '../public/src/storage.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
function place(l,x){l.x=x-19;l.y=terrainY(l.map,x)-53;l.snakes=[];}
function move(l,dir,n,hz=60){
 for(let f=0;f<n;f++)stepLevel(l,{right:dir>0,left:dir<0},1/hz,config);
}
for(const id of Object.keys(config.heroes))for(const mode of ['easy','medium']){
  test(id+' '+mode+' can walk the slopes, drop into each pit and jump out both ways',()=>{
    for(const hz of [30,60,120])for(const dir of [-1,1]){
      const l=createLevel(id,config,mode,2);
      l.berries=[]; // Isolate fall damage from healing pickups on the way out.
      place(l,200);move(l,1,hz,hz);assert.ok(l.grounded&&l.y+53<440);
      for(const [a,b,y] of l.map.pits){
        const expected=l.hp-(mode==='easy'?1:10);
        place(l,dir>0?a-25:b+25);move(l,dir,hz,hz);
        assert.equal(l.y+53,y);assert.ok(l.grounded);assert.equal(l.hp,expected);
        jump(l);move(l,dir,hz,hz);
        assert.ok(dir>0?l.x+19>b:l.x+19<a);
        assert.ok(l.grounded);assert.equal(l.hp,expected);
      }
    }
  });
  test(id+' '+mode+' applies the correct waterfall penalty in both directions',()=>{
    for(const dir of [-1,1]){
      const l=createLevel(id,config,mode,3);
      const [a,b]=l.map.waterfall;
      const start=dir>0?a-32:b+32;
      place(l,start);move(l,dir,27);
      if(mode==='medium'){
        assert.equal(l.outcome,'lose');assert.equal(l.hp,0);assert.ok(!l.waterReturn);
        const checkpoint=loseLife(levelProgressSnapshot(l,3));
        assert.equal(checkpoint.lives,2);
        const next=restoreLevelProgress(createLevel(id,config,mode,checkpoint.trail),checkpoint,l.map);
        assert.equal(next.x,l.map.checkpoint);assert.equal(next.hp,next.maxHp);
        assert.equal(loseLife({...checkpoint,lives:1}),null);
        continue;
      }
      assert.ok(l.waterReturn);
      move(l,0,40);assert.ok(l.grounded&&!l.waterReturn);assert.equal(l.hp,l.maxHp);
      assert.ok(dir>0?l.x+19<a:l.x+19>b);
      jump(l);move(l,dir,60);
      assert.ok(dir>0?l.x+19>b:l.x+19<a);assert.ok(!l.waterReturn);
    }
  });
}
for(const trail of [1,2,3]){
  test('Trail '+trail+' restores its own checkpoint and only opens after every snake leaves',()=>{
    const l=createLevel('bunny',config,'medium',trail);
    const map=l.map;
    l.checkpointReached=true;l.snakes[0].hp=0;
    let raw;
    const store={setItem:(_,s)=>raw=s,getItem:()=>raw};
    saveProgress({progress:{checkpoint:levelProgressSnapshot(l,2)}},store);
    const saved=loadSave(store).progress.checkpoint;
    assert.equal(saved.trail,trail);
    const restored=restoreLevelProgress(createLevel(saved.hero,config,saved.difficulty,saved.trail),saved,map);
    assert.equal(restored.y+53,terrainY(map,map.checkpoint+19));
    assert.equal(restored.defeated,1);
    restored.x=map.goal;
    for(const snake of restored.snakes.slice(0,-1))snake.hp=0;
    move(restored,0,1);assert.equal(restored.outcome,null);
    restored.snakes.at(-1).hp=0;move(restored,0,1);assert.equal(restored.outcome,'boss');
  });
}
for(const hero of Object.keys(config.heroes))for(const mode of ['easy','medium']){
  test(hero+' '+mode+' lands and stands on each waterfall stone in both directions',()=>{
    for(const dir of [-1,1]){
      const l=createLevel(hero,config,mode,3);
      const stones=[...l.map.stones];
      if(dir<0)stones.reverse();
      place(l,dir===1?1730:2160);
      for(const [a,b,y] of stones){
        jump(l);
        const aim=(a+b)/2+dir*20;
        for(let i=0;i<80;i++)move(l,(aim-l.x-19)*dir>0?dir:0,1);
        assert.equal(l.y+53,y);
        assert.ok(l.x+19>=a&&l.x+19<=b&&l.grounded&&!l.waterReturn);
      }
    }
  });
}
for(const mode of ['easy','medium']){
  test(mode+' pit damage applies once per fall, including a failed escape and the last HP',()=>{
    const l=createLevel('hedgehog',config,mode,2);
    const damage=mode==='easy'?1:10;
    place(l,590);l.invincible=10;
    move(l,1,16);move(l,0,180);
    assert.equal(l.hp,l.maxHp-damage);
    jump(l);move(l,0,90);
    assert.equal(l.hp,l.maxHp-2*damage);
    l.hp=1;jump(l);move(l,0,90);
    assert.equal(l.hp,0);assert.equal(l.outcome,'lose');
  });
}
for(const stage of [2,3])for(const dir of [-1,1]){
  test('Fleeing snake follows trail '+stage+' in direction '+dir,()=>{
    const l=createLevel('hedgehog',config,'easy',stage);
    const snake=l.snakes[0];l.snakes=[snake];snake.hp=1;
    l.x=snake.x-19-dir*48;l.y=terrainY(l.map,l.x+19)-53;
    stepLevel(l,{attack:true},1/60,config);
    assert.equal(snake.hp,0);
    const start=snake.surfaceY;
    for(let i=0;i<80;i++){
      const before=snake.x;
      move(l,0,1);
      assert.ok((snake.x-before)*dir>=0&&Math.abs(snake.x-before)<=4.001);
      assert.ok(snake.x>=snake.surfaceLeft+26&&snake.x<=snake.surfaceRight-26);
      assert.equal(snake.surfaceY,terrainY(l.map,snake.x));
      assert.equal(snake.y,snake.surfaceY-23);
    }
    assert.notEqual(start,snake.surfaceY);
    assert.equal(snake.flee,0);
  });
}
test('Rolling attack starts the retreat without teleporting the snake across a slope',()=>{
  const l=createLevel('hedgehog',config,'easy',3);
  const snake=l.snakes.find(s=>s.id==='yellow:ground:1700');l.snakes=[snake];
  const start=snake.x;l.x=start-50;l.y=terrainY(l.map,l.x+19)-53;l.roll=1;
  move(l,1,1);
  assert.equal(snake.hp,0);assert.ok(Math.abs(snake.x-start)<2);
  move(l,0,15);assert.equal(snake.surfaceY,terrainY(l.map,snake.x));
});
test('Medium limits bites per snake without giving the hero a shield',()=>{
  const level=createLevel('bunny',config,'medium',1);
  const a=level.snakes[0],b={...a,id:'other'};
  level.snakes=[a];
  const touch=snake=>{
    level.x=snake.x-19;
    move(level,0,1);
  };
  touch(a);
  const hp=level.hp;
  assert.ok(hp<level.maxHp);
  assert.equal(level.invincible,0);
  touch(a);assert.equal(level.hp,hp);
  level.snakes=[b];touch(b);assert.ok(level.hp<hp);
  level.snakes=[a];level.x=100;move(level,0,61);
  const before=level.hp;touch(a);assert.ok(level.hp<before);
});
test('Easy keeps its post-hit shield',()=>{
  const l=createLevel('bunny',config,'easy',2);
  l.x=l.snakes[0].x-19;l.y=l.snakes[0].surfaceY-53;
  move(l,0,1);assert.equal(l.invincible,2);
});

test('waterfall only on trail three with clear water and safe snake spawns',()=>{
  for(const mode of ['easy','medium']){
    assert.ok(!createLevel('owl',config,mode,2).map.waterfall);
    const l=createLevel('owl',config,mode,3);
    const [a,b]=l.map.waterfall;
    for(const [x,,w] of l.platforms)assert.ok(x+w<=a || x>=b);
    for(const snake of l.snakes)assert.ok(snake.x<a || snake.x>b);
  }
});
test('both pit hazards react once on landing without adding enemies',()=>{
  for(const index of [0,1]){
    const l=createLevel('owl',config,'easy',2);
    const [a]=l.map.pits[index];
    l.berries=[]; // The jump back down can collect the berry above the second pit.
    place(l,a-20);move(l,1,30);
    assert.equal(l.pitHit.pit,index);
    const first=l.pitHit;
    move(l,0,120);
    assert.equal(l.pitHit,first);assert.equal(l.hp,l.maxHp-1);
    jump(l);move(l,0,90);
    assert.ok(l.pitHit.start>first.start);assert.equal(l.hp,l.maxHp-2);
    assert.equal(l.snakes.length,0);
  }
});

test('trail two draws the leaf snake and thorn plants before the player lands',async()=>{
  const {drawLevel}=await import('../public/src/renderer.js');
  const level=createLevel('bunny',config,'easy',2);
  level.camera=490;
  const fills=new Set();
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    fill(){fills.add(this.fillStyle)}
  },{get:(target,key)=>target[key]??(()=>{})});
  drawLevel(ctx,level,config,0);
  assert.ok(fills.has('#88a859'),'snake head');
  assert.ok(fills.has('#714e69'),'thorns');
});
