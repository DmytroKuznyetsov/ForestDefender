import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,jump,attack,superAttack,PLAYER_HEIGHT} from '../public/src/platform.js';
import {createBoss,heroAction,bossResponse} from '../public/src/combat.js';
import {newCheckpoint,loseLife} from '../public/src/progress.js';
import {loadSave,saveProgress} from '../public/src/storage.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
const idle={left:false,right:false,attack:false};

for(const hero of Object.keys(config.heroes)){
  test(`${hero}: jump reaches raised platforms, lands, and cannot double-jump`,()=>{
    const level=createLevel(hero,config);level.x=320;
    jump(level);stepLevel(level,idle,1/60,config);
    const firstVelocity=level.vy;jump(level);stepLevel(level,idle,1/60,config);
    assert.ok(level.vy>firstVelocity,'second press must not reset jump velocity');
    let minY=level.y;
    for(let i=0;i<100;i++){stepLevel(level,idle,1/60,config);minY=Math.min(minY,level.y);}
    assert.ok(minY+PLAYER_HEIGHT<350,'jump reaches first platform');
    assert.equal(level.y+PLAYER_HEIGHT,350);
    assert.equal(level.grounded,true);
  });
  test(`${hero}: clears every ground and platform snake before the boss`,()=>{
    const level=playRoute(hero);
    assert.equal(level.outcome,'boss');assert.ok(level.hp>0);
    assert.equal(level.defeated,level.snakes.length);assert.equal(level.checkpointReached,true);
  });
}

test('hedgehog stick circles both sides; bunny water has medium range',()=>{
  const hedge=createLevel('hedgehog',config);hedge.x=450;hedge.snakes=hedge.snakes.slice(0,1);const snake=hedge.snakes[0];
  const health=snake.hp;snake.x=400;attack(hedge,config);assert.equal(snake.hp,health-config.heroes.hedgehog.damage);snake.hp=health;
  hedge.cooldown=0;hedge.facing=-1;attack(hedge,config);assert.equal(snake.hp,health-config.heroes.hedgehog.damage);
  const bunny=createLevel('bunny',config);bunny.x=300;bunny.snakes=[{x:420,home:420,y:423,hp:52,dir:1,flash:0}];
  attack(bunny,config);assert.equal(bunny.snakes[0].hp,52,'water must travel before impact');
  assert.equal(bunny.projectiles[0].kind,'water');
  for(let i=0;i<30;i++)stepLevel(bunny,idle,1/60,config);
  assert.equal(bunny.snakes[0].hp,33,'water reaches a snake beyond melee distance');
  assert.ok(bunny.charge>40);
  const distant=createLevel('bunny',config);distant.x=100;distant.snakes=[{x:440,home:440,y:423,hp:52,dir:1,flash:0}];
  attack(distant,config);for(let i=0;i<60;i++)stepLevel(distant,idle,1/60,config);
  assert.equal(distant.snakes[0].hp,52,'water stops before owl range');
  const behind=createLevel('bunny',config);behind.x=450;behind.snakes=[{x:390,home:390,y:423,hp:52,dir:-1,flash:0}];
  attack(behind,config);for(let i=0;i<30;i++)stepLevel(behind,idle,1/60,config);
  assert.equal(behind.snakes[0].hp,52,'water follows facing direction');
});
test('owl feathers hit at the reduced range',()=>{
  const owl=createLevel('owl',config);owl.x=300;owl.snakes=owl.snakes.slice(0,1);attack(owl,config);
  for(let i=0;i<45;i++)stepLevel(owl,idle,1/60,config);
  assert.ok(owl.snakes[0].hp<owl.snakes[0].maxHp);assert.ok(owl.charge>40);
});
test('all supers require charge; rabbit fully heals, hedgehog rolls and knocks back, owl fires seven feathers',()=>{
  const bunny=createLevel('bunny',config);bunny.hp=10;
  assert.equal(superAttack(bunny,config),false);bunny.charge=100;
  assert.equal(superAttack(bunny,config),true);assert.equal(bunny.hp,bunny.maxHp);assert.equal(bunny.charge,0);
  const hedge=createLevel('hedgehog',config);hedge.charge=100;hedge.x=503;
  hedge.snakes[0].surfaceRight=850; // Isolate knockback from the short opening patrol.
  // A surviving snake is knocked back. A defeated one retreats along the slope.
  hedge.snakes[0].hp=hedge.snakes[0].maxHp=52;
  const before=hedge.snakes[0].x;
  assert.equal(superAttack(hedge,config),true);stepLevel(hedge,idle,1/60,config);
  assert.ok(hedge.roll>0);assert.ok(hedge.snakes[0].x>before+100);assert.ok(hedge.snakes[0].hp<52);assert.equal(hedge.charge,0);
  const owl=createLevel('owl',config);owl.charge=100;assert.equal(superAttack(owl,config),true);assert.equal(owl.projectiles.length,7);assert.equal(owl.charge,0);
  for(let i=0;i<70;i++)stepLevel(owl,idle,1/60,config);
  assert.equal(owl.charge,0,'super shots do not immediately recharge themselves');
});
test('berries heal, cap health, and can only be collected once',()=>{
  const level=createLevel('bunny',config);level.hp=95;level.berries=[{x:119,y:419,taken:false}];
  stepLevel(level,idle,1/60,config);assert.equal(level.hp,100);assert.equal(level.collected,1);
  stepLevel(level,idle,1/60,config);assert.equal(level.collected,1);
});
test('hedgehog takes less contact damage than rabbit and has more HP',()=>{
  const bunny=createLevel('bunny',config),hedge=createLevel('hedgehog',config);
  for(const level of [bunny,hedge]){level.x=538;stepLevel(level,idle,1/60,config);}
  assert.ok(hedge.maxHp>bunny.maxHp);assert.ok(hedge.maxHp-hedge.hp<bunny.maxHp-bunny.hp);
});
function act(state,hero,action){const result=heroAction(state,hero,action,config.boss);assert.ok(result);return result.state;}
test('boss: each hero acts once; three actions are required before boss turn',()=>{
  let boss=createBoss(config.boss);boss=act(boss,'owl','attack');
  assert.equal(heroAction(boss,'owl','attack',config.boss),null);
  assert.equal(bossResponse(boss,config.boss),null);
  boss=act(boss,'bunny','heal');boss=act(boss,'hedgehog','guard');
  const response=bossResponse(boss,config.boss);assert.equal(response.damage,12);assert.equal(response.state.used.length,0);assert.equal(response.state.heavy,false);
});
test('boss: heal + guard + owl is a winning child-friendly strategy',()=>{
  let boss=createBoss(config.boss);
  for(let round=0;round<20&&!boss.outcome;round++){
    boss=act(boss,'bunny','heal');boss=act(boss,'hedgehog','guard');boss=act(boss,'owl','attack');
    if(!boss.outcome)boss=bossResponse(boss,config.boss).state;
  }
  assert.equal(boss.outcome,'win');assert.ok(boss.partyHp>0);
});
test('boss: neglecting defense can exhaust health; no actions after the result',()=>{
  let boss=createBoss(config.boss);boss.hp=1000;boss.maxHp=1000;
  for(let i=0;i<20&&!boss.outcome;i++){
    for(const id of ['bunny','hedgehog','owl'])boss=act(boss,id,'attack');
    if(!boss.outcome)boss=bossResponse(boss,config.boss).state;
  }
  assert.equal(boss.outcome,'lose');assert.equal(heroAction(boss,'owl','attack',config.boss),null);
});
test('boss supers consume shared charge and preserve hero roles',()=>{
  let boss=createBoss(config.boss);boss.partyHp=12;
  assert.equal(heroAction(boss,'bunny','super',config.boss),null);
  boss.charge=100;boss=act(boss,'bunny','super');assert.equal(boss.partyHp,boss.maxPartyHp);assert.equal(boss.charge,0);
  boss=createBoss(config.boss);boss.charge=100;boss=act(boss,'hedgehog','super');assert.equal(boss.guard,true);assert.equal(boss.hp,config.boss.health-45);
  boss=createBoss(config.boss);boss.charge=100;boss=act(boss,'owl','super');assert.equal(boss.hp,config.boss.health-80);
});
test('three lives persist through reload, preserve checkpoint, and fully clear after the third loss',()=>{
  const values=new Map();const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  let checkpoint={...newCheckpoint('bunny'),atCheckpoint:true,collected:3};
  checkpoint=loseLife(checkpoint);assert.equal(checkpoint.lives,2);assert.equal(checkpoint.atCheckpoint,true);
  saveProgress({progress:{checkpoint}},storage);
  checkpoint=loadSave(storage).progress.checkpoint;assert.equal(checkpoint.lives,2);assert.equal(checkpoint.collected,3);
  checkpoint=loseLife(checkpoint);assert.equal(checkpoint.lives,1);
  checkpoint=loseLife(checkpoint);assert.equal(checkpoint,null);
  saveProgress({progress:{checkpoint}},storage);assert.equal(loadSave(storage).progress.checkpoint,null);
  const fresh=newCheckpoint('bunny');assert.equal(fresh.lives,3);assert.equal(fresh.atCheckpoint,false);
});
test('boss life loss restarts boss while keeping the remaining lives',()=>{
  const checkpoint=loseLife({stage:'boss',hero:'owl',lives:3,boss:createBoss(config.boss)});
  assert.equal(checkpoint.stage,'boss');assert.equal(checkpoint.lives,2);assert.equal(checkpoint.boss,undefined);
});
test('unavailable storage and corrupted saves do not stop the game',()=>{
  assert.equal(saveProgress({}, {setItem(){throw Error('quota')}}),false);
  assert.equal(loadSave({getItem(){return 'broken'}}).version,1);
});


test('yellow snakes crouch periodically while green snakes stay upright',()=>{
  const level=createLevel('bunny',config);
  const yellow=level.snakes.find(s=>s.kind==='yellow'),green=level.snakes.find(s=>s.kind==='green');
  assert.ok(yellow);yellow.duckOffset=0;level.elapsed=2.2;
  for(let i=0;i<15;i++)stepLevel(level,idle,1/60,config);
  assert.equal(yellow.crouching,true);assert.ok(yellow.duck>.9);assert.equal(green.duck,0);
  level.elapsed=2.51;for(let i=0;i<15;i++)stepLevel(level,idle,1/60,config);
  assert.equal(yellow.crouching,false);assert.equal(yellow.duck,0);
});
test('water passes over a crouching yellow snake and hits when it stands up',()=>{
  const level=createLevel('bunny',config);level.x=300;level.elapsed=2.2;
  level.snakes=[{x:405,home:405,y:423,hp:52,dir:1,flash:0,kind:'yellow',duckOffset:0,duck:1,crouching:true}];
  attack(level,config);for(let i=0;i<20;i++)stepLevel(level,idle,1/60,config);
  assert.equal(level.snakes[0].hp,52,'a low snake dodges the stream');
  level.elapsed=2.51;for(let i=0;i<15;i++)stepLevel(level,idle,1/60,config);
  level.cooldown=0;attack(level,config);for(let i=0;i<20;i++)stepLevel(level,idle,1/60,config);
  assert.equal(level.snakes[0].hp,33,'standing up opens the same snake to water');
});

function playRoute(hero){
 const l=createLevel(hero,config);let drop=null;
 for(let i=0;i<24000&&!l.outcome;i++){
  const target=l.snakes.filter(s=>s.hp>0).sort((a,b)=>a.home-b.home)[0];
  let direction=1;
  if(target){
   const feet=l.y+53,dy=feet-target.surfaceY,dx=target.x-l.x-19;
   const range=hero==='hedgehog'?55:config.heroes[hero].range-35;
   if(dy>20&&target.surfaceY<config.level.ground){
    const desired=Math.max(target.surfaceLeft+20,Math.min(target.surfaceRight-20,target.x));
    direction=Math.sign(desired-l.x-19);
    if(l.grounded&&l.x>target.surfaceLeft-80&&l.x<target.surfaceRight+30)jump(l);
   }else if(dy< -25){const platform=config.level.platforms.find(([x,y,w])=>Math.abs(feet-y)<2&&l.x+38>x&&l.x<x+w);if(drop&&feet>drop.y+12)drop=null;if(!drop&&platform)drop={y:platform[1],dir:target.x<platform[0]+platform[2]/2?-1:1};direction=drop?drop.dir:Math.sign(dx)||1;}
   else direction=Math.abs(dx)>range?Math.sign(dx):l.facing!==Math.sign(dx)&&Math.abs(dx)>4?Math.sign(dx):0;
   if(l.charge===100&&(hero!=='bunny'||l.hp<55))superAttack(l,config);
  }
  stepLevel(l,{left:direction<0,right:direction>0,attack:true},1/60,config);
 }
 return l;
}
