import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSnake,stepSnake,patrolSnake,SNAKE_TYPES} from '../public/src/snakes.js';
import {createLevel,stepLevel,attack,jump,terrainY} from '../public/src/platform.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const map=config.level,idle={left:false,right:false,attack:false};

test('patrol recovers from overshoot instead of flipping in place',()=>{
  const snake=createSnake(480,0,map);snake.x=540.9;snake.dir=-1;
  for(let i=0;i<60;i++)patrolSnake(snake,1/60,map.width,30,60);
  assert.ok(snake.x<515,'snake must move away from the boundary');
  for(let i=0;i<2000;i++){
    patrolSnake(snake,.071,map.width,30,60);
    assert.ok(snake.x>=420&&snake.x<=540,'overshoot stays inside patrol');
  }
});
test('patrol reflections work at world edges and after large time steps',()=>{
  const snake=createSnake(45,0,map);snake.dir=-1;
  for(const dt of [.01,.8,17,.4,42]){
    patrolSnake(snake,dt,map.width,30,60);
    assert.ok(Number.isFinite(snake.x));assert.ok(snake.x>=35&&snake.x<=105);
  }
});
test('invulnerability does not repeatedly shove a player during contact',()=>{
  const level=createLevel('bunny',config);level.x=538;level.y=terrainY(level.map,557)-53;
  stepLevel(level,idle,1/60,config);
  assert.ok(level.hp<level.maxHp);const hp=level.hp;
  level.x=538;level.y=terrainY(level.map,557)-53;stepLevel(level,idle,1/60,config);
  assert.equal(level.x,538,'no second knockback during invulnerability');assert.equal(level.hp,hp);
});
test('green snakes are weaker and yellow snakes spend most of a cycle low',()=>{
  const green=createSnake(480,0,map),yellow=createSnake(1000,0,map);
  assert.ok(green.maxHp<yellow.maxHp);assert.equal(green.maxHp,30);
  let ducked=0;
  for(let i=0;i<250;i++){
    stepSnake(yellow,-1000,.01,i*.01,map.width);
    if(yellow.crouching)ducked++;
  }
  assert.ok(ducked>175,'yellow snake is low for over 70% of its cycle');
});
test('red snake warns, commits to a dash, then stops upright in recovery',()=>{
  const snake=createSnake(1360,0,map);snake.x=300;snake.home=300;
  stepSnake(snake,200,.01,0,map.width);assert.equal(snake.state,'windup');assert.equal(snake.dir,-1);
  const x=snake.x;
  for(let i=0;i<35;i++)stepSnake(snake,200,.01,0,map.width);
  assert.equal(snake.x,x);assert.ok(snake.duck>.9);
  for(let i=0;i<35;i++)stepSnake(snake,200,.01,0,map.width);
  assert.equal(snake.state,'dash');const dashX=snake.x;
  stepSnake(snake,1000,.1,0,map.width);
  assert.ok(snake.x<dashX-35,'dash does not retarget behind the snake');
  for(let i=0;i<50;i++)stepSnake(snake,200,.01,0,map.width);
  assert.equal(snake.state,'recover');assert.equal(snake.crouching,false);assert.equal(snake.duck,0);
  const restingX=snake.x;
  for(let i=0;i<65;i++)stepSnake(snake,restingX,.01,0,map.width);
  assert.equal(snake.state,'recover');assert.equal(snake.x,restingX);
});
test('red snake bites once, then recovery permits close counter-attacks',()=>{
  const level=createLevel('bunny',config);level.snakes=[createSnake(1360,0,map)];
  const snake=level.snakes[0];snake.x=170;snake.home=170;let time=0;
  while(time<2&&level.hp===level.maxHp){stepLevel(level,idle,1/60,config);time+=1/60;}
  assert.equal(level.hp,level.maxHp-SNAKE_TYPES.red.biteDamage);assert.equal(snake.state,'recover');
  const hp=level.hp;level.invincible=0;level.x=snake.x-19;
  for(let i=0;i<30;i++)stepLevel(level,idle,1/60,config);
  assert.equal(level.hp,hp,'recovering green phase does not bite again');
  level.x=snake.x-80;level.facing=1;level.cooldown=0;attack(level,config);
  for(let i=0;i<15;i++)stepLevel(level,idle,1/60,config);
  assert.ok(snake.hp<snake.maxHp,'upright recovery is vulnerable to water');
});
test('a fast water packet hits along its path, even on its last frame',()=>{
  const level=createLevel('bunny',config);level.x=300;
  level.snakes=[createSnake(480,0,map)];level.snakes[0].x=405;level.snakes[0].home=405;
  attack(level,config);stepLevel(level,idle,.24,config);
  assert.equal(level.snakes[0].hp,30-config.heroes.bunny.damage);
});


test('losing sight after a long chase never teleports a snake to its old home',()=>{
  for(const kind of ['yellow','red','purple']){
    const snake=createSnake(790,0,map,{kind});
    for(let i=0;i<120;i++)stepSnake(snake,snake.x-200,1/60,i/60,map.width,446);
    const before=snake.x;
    stepSnake(snake,300,1/60,2,map.width,250);
    assert.ok(Math.abs(snake.x-before)<3,kind+' must return to patrol continuously');
    assert.equal(snake.state,'patrol');
  }
});

for(const hero of ['hedgehog','bunny','owl'])test('snake contact costs '+hero+' HP without shifting position or camera',()=>{
  for(const difficulty of ['easy','medium'])for(const direction of [-1,0,1]){
    const level=createLevel(hero,config,difficulty);
    level.x=538;level.y=terrainY(level.map,557)-53;level.camera=180;
    const free=structuredClone(level);
    free.snakes=[];
    const input={left:direction<0,right:direction>0};
    for(let i=0;i<10;i++){
      stepLevel(level,input,1/60,config);
      // The same camera path as manually releasing movement after the bite.
      stepLevel(free,i===0?input:idle,1/60,config);
      assert.equal(level.x,free.x);
      assert.equal(level.camera,free.camera);
    }
    assert.ok(level.hp<level.maxHp);
  }
});

for(const hero of ['bunny','owl'])test(hero+' can counter a bite at point-blank range without retreating',()=>{
  for(const facing of [-1,1]){
    const level=createLevel(hero,config);
    const snake=level.snakes[0];
    level.snakes=[snake];
    level.x=snake.x-19;
    level.facing=facing;
    const start=level.x;
    stepLevel(level,idle,1/60,config);
    assert.ok(level.hp<level.maxHp);
    const hp=snake.hp;
    assert.ok(attack(level,config));
    stepLevel(level,idle,1/60,config);
    assert.equal(snake.hp,Math.max(0,hp-config.heroes[hero].damage));
    assert.equal(level.x,start);
  }
});

for(const hero of ['bunny','hedgehog','owl']){
  test(hero+' pauses for 280 ms on a damaging bite and follows current input',()=>{
    for(const hz of [30,60,120])for(const mode of ['easy','medium'])for(const direction of [-1,0,1]){
      const l=createLevel(hero,config,mode),dt=1/hz;
      l.x=538;l.y=terrainY(l.map,557)-53;
      stepLevel(l,{right:true},dt,config);
      const start=l.x,hp=l.hp;
      assert.ok(hp<l.maxHp);
      assert.equal(l.biteAt,dt);
      for(let i=1;i<=hz/2;i++){
        stepLevel(l,{left:direction<0,right:direction>0},dt,config);
        const travel=direction*config.heroes[hero].speed*Math.max(0,i*dt-.28);
        assert.ok(Math.abs(l.x-start-travel)<1e-7);
        assert.equal(l.biteAt,dt);
        assert.equal(l.hp,hp);
      }
    }
  });
  test(hero+' can attack and jump during the pause and keeps air speed on contact',()=>{
    for(const airborne of [false,true]){
      const l=createLevel(hero,config);
      l.x=538;l.y=terrainY(l.map,557)-53;
      if(airborne)jump(l);
      const run={right:true};
      stepLevel(l,run,1/60,config);
      assert.ok(l.hp<l.maxHp);
      assert.ok(attack(l,config));
      if(!airborne)jump(l);
      const start=l.x;
      for(let i=0;i<12;i++)stepLevel(l,run,1/60,config);
      assert.ok(!l.grounded);
      assert.ok(Math.abs(l.x-start-config.heroes[hero].speed*.2)<1e-7);
    }
  });
}

for(const difficulty of ['easy','medium'])for(const stage of [1,2,3]){
  test('red snakes can reach a stationary hero beyond patrol on trail '+stage+' '+difficulty,()=>{
    const l=createLevel('hedgehog',config,difficulty,stage);
    for(const n of l.snakes.filter(n=>n.kind==='red')){
      const x=n.x===1110?840:n.x===2150?2340:n.x-210;
      const scene=createLevel('hedgehog',config,difficulty,stage);
      scene.snakes=[n];scene.x=x-19;scene.y=terrainY(scene.map,x)-53;
      const states=new Set();
      for(let i=0;i<200&&!n.biteUsed;i++){
        stepLevel(scene,idle,1/60,config);
        states.add(n.state);
        assert.ok(n.x>=n.surfaceLeft+26&&n.x<=n.surfaceRight-26);
      }
      assert.deepEqual([...states],['chase','windup','dash','recover'],n.id);
      assert.equal(scene.maxHp-scene.hp,Math.round(n.stats.biteDamage*config.heroes.hedgehog.incoming));
      for(let i=0;i<650;i++){
        const prev=n.x;
        stepSnake(n,-1000,1/60,i/60,scene.map.width);
        assert.ok(Math.abs(n.x-prev)<=n.stats.speed/60+1e-6);
      }
      assert.ok(n.x>=(n.patrolLeft??n.surfaceLeft)+26&&n.x<=(n.patrolRight??n.surfaceRight)-26);
    }
  });
}
test('red snake on the terrace can pursue after the yellow snake leaves',()=>{
  const l=createLevel('hedgehog',config,'easy',3);
  const red=l.snakes.find(s=>s.kind==='red'),yellow=l.snakes.find(s=>s.x===760);
  l.x=821;l.y=terrainY(l.map,840)-53;
  for(let i=0;i<90;i++)stepLevel(l,idle,1/60,config);
  assert.equal(red.state,'patrol');
  yellow.hp=0;
  stepLevel(l,idle,1/60,config);
  assert.equal(red.state,'chase');
});
