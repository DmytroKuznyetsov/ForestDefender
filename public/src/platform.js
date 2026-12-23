import {createSnake,stepSnake,recoverSnake,snakeBounds,SNAKE_TYPES,constrainSnakeX} from './snakes.js';
export const GRAVITY = 1450;
export const PLAYER_WIDTH = 38;
export const PLAYER_HEIGHT = 53;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function terrainY(map,x){
  for(const [a,b,top] of map.stones||[])if(x>=a&&x<=b)return top;
  for(const [a,b,bottom] of map.pits||[])if(x>=a&&x<=b)return bottom;
  const points=map.profile||[];
  for(let i=1;i<points.length;i++){
    const [a,y]=points[i-1],[b,z]=points[i];
    if(x>=a&&x<=b)return y+(z-y)*(x-a)/(b-a);
  }
  return map.ground;
}
export function createLevel(hero, config, difficulty='easy',stage=1) {
  const trail=stage>1?config.trails?.[stage-2]:null;
  const source=trail?{...config.level,...trail}:config.level;
  const medium=difficulty==='medium';
  // Split each gap equally between its two logs, preserving their heights.
  const base=source.platforms;
  function extension(i){
    if(i<0||i+1>=base.length)return 0;
    const [x,,width]=base[i],next=base[i+1][0];
    if(source.waterfall&&x<source.waterfall[0]&&next>source.waterfall[1])return 0;
    return Math.max(0,Math.floor((next-x-width-60)/2));
  }
  const platforms=medium?base:base.map(([x,y,w],i)=>[x-extension(i-1),y,w+extension(i-1)+extension(i)]);
  const map={...source,platforms};
  const health=Math.round(config.heroes[hero].health*(medium ? .8 : 1));
  return {map,stage,platforms,motion:newMotion(),difficulty:medium?'medium':'easy',visits:createVisits(source.forestSpots,Math.random,hero),hero, x:100, y:source.ground-PLAYER_HEIGHT, vx:0, vy:0, facing:1, grounded:true, coyote:0.1, jumpBuffer:0,
    hp:health, maxHp:health, cooldown:0, swing:0, invincible:0, camera:0,
    charge:40, roll:0, rollHit:[], checkpoint:100, checkpointReached:false, elapsed:0, collected:0, defeated:0, outcome:null, projectiles:[], enemyProjectiles:[], effects:[],
    snakes:[...source.snakes.map(x=>({x})),...(source.platformSnakes||[])].map((spawn,i)=>{
      const snake=createSnake(spawn.x,i,map,spawn);
      if(map.profile?.some(([,y])=>y!==map.ground)&&spawn.platform===undefined){
        snake.onTrail=true;
        followTrail(snake,map);
        for(const [a,b] of [...(map.pits||[]),...(map.stones||[]),...(map.waterfall?[map.waterfall]:[])]){
          if(spawn.x<a)snake.surfaceRight=Math.min(snake.surfaceRight,a);
          if(spawn.x>b)snake.surfaceLeft=Math.max(snake.surfaceLeft,b);
        }
      }
      if(medium)snake.hp=snake.maxHp=Math.ceil(snake.maxHp*1.3);
      return snake;
    }),
    berries:source.berries.map(([x,y])=>({x,y,taken:false}))};
}

export function jump(level) { if (!level.outcome) level.jumpBuffer = level.difficulty==='easy' ? 0.22 : 0.14; }
export function attack(level, config) {
  if (level.outcome || level.cooldown > 0 || level.roll > 0) return false;
  const hero = config.heroes[level.hero];
  interruptIdle(level.motion);
  level.cooldown=hero.cooldown; level.swing=0.28;
  if (level.hero==='bunny') level.projectiles.push({kind:'water',x:level.x+19+level.facing*40,y:level.y+29,dir:level.facing,speed:470,life:(hero.range-40)/470});
  else if (level.hero==='owl') level.projectiles.push({kind:'feather',x:level.x+19+level.facing*24,y:level.y+29,dir:level.facing,speed:650,life:hero.range/650});
  else for (const snake of level.snakes) {
    const dx=snake.x-(level.x+19);
    if (snake.hp>0 && Math.hypot(dx,(snake.surfaceY??config.level.ground)-12-(level.y+30))<hero.range) hitSnake(level,snake,hero.damage);
  }
  return true;
}
function effect(level,x,y,text,color='#ffedac') { level.effects.push({x,y,text,color,life:0.9}); }
function followTrail(snake,map){
  if(!snake.onTrail)return;
  snake.surfaceY=terrainY(map,snake.x);
  snake.y=snake.surfaceY-23;
}
function moveFleeingSnake(snake,map,dt){
  if(!(snake.flee>0))return;
  const step=Math.min(dt,snake.flee);
  let speed=240;
  if(snake.onTrail){
    // Fade before the edge instead of jumping to the bottom of a pit or onto a rock.
    const room=snake.dir>0?snake.surfaceRight-26-snake.x:snake.x-snake.surfaceLeft-26;
    speed=Math.min(speed,Math.max(0,room)/snake.flee);
  }
  snake.flash=Math.max(0,snake.flash-step);
  snake.x+=snake.dir*speed*step;
  snake.flee-=step;
  followTrail(snake,map);
}
function hitSnake(level,snake,damage,charge=true) {
  snake.hp=Math.max(0,snake.hp-damage); snake.flash=0.18;
  if(charge)level.charge=Math.min(100,level.charge+18+(snake.hp===0?8:0));
  effect(level,snake.x,snake.y-20,'✦');
  if (!snake.hp) {snake.flee=1.3;snake.dir=snake.x<level.x+(snake.onTrail?PLAYER_WIDTH/2:0)?-1:1;level.defeated++; effect(level,snake.x,snake.y-45,'Прогнано!','#bff4a0');}
}
function hurt(level,damage,config,snake) {
  if (level.invincible>0) return false;
  const amount=Math.round(damage*config.heroes[level.hero].incoming);
  if(level.difficulty==='medium'){
    if(snake){
      if(snake.nextBite>level.elapsed)return false;
      snake.nextBite=level.elapsed+1;
    }
  }else level.invincible=2;
  loseHealth(level,amount);
  return true;
}
function loseHealth(level,amount){
  level.hp=Math.max(0,level.hp-amount);
  effect(level,level.x,level.y-10,`−${amount}`,'#ffb9b5');
  if (!level.hp) level.outcome='lose';
}

export function superAttack(level,config) {
  if(level.outcome || level.charge<100 || level.roll>0) return false;
  if(level.hero==='bunny' && level.hp===level.maxHp)return false;
  interruptIdle(level.motion);
  level.charge=0;
  if(level.hero==='bunny'){
    const amount=level.maxHp-level.hp;level.hp=level.maxHp;
    effect(level,level.x,level.y-30,`Повне лікування +${amount} ♥`,'#d7f0a8');
  }else if(level.hero==='hedgehog'){
    level.roll=1.2;level.rollHit=[];level.invincible=level.difficulty==='medium'?level.roll:2;
    effect(level,level.x,level.y-30,'Колючий клубок!','#d7f0a8');
  }else{
    level.swing=.28;
    for(let i=0;i<7;i++)level.projectiles.push({x:level.x+19+level.facing*(25-i*17),y:level.y+29+(i%3-1)*12,dir:level.facing,life:config.heroes.owl.range/650,super:true});
    effect(level,level.x,level.y-30,'Залп пір’я!','#e7d2ff');
  }
  return true;
}

// Only the simulation advances these timers, so pausing and redrawing are safe.
// Set level.motion.hop=false in animation tests to preview the lighter gait.
export function bunnyStride(hop=true){return 280/(hop?3:2)}
function newMotion(){
  return {walk:0,step:0,air:0,land:0,gesture:0,second:Math.random()<.5,
    wait:5+Math.random()*3,blinkIn:2+Math.random()*2,blink:1};
}
function interruptIdle(m){
  if(!m)return;
  m.gesture=0;
  m.wait=null;
  m.blink=1;
  if(m.blinkIn<.25)m.blinkIn=1;
}
function advanceMotion(level,dt,previousX,wasGrounded,speed){
  const m=level.motion;
  const distance=Math.min(speed*dt,Math.abs(level.x-previousX));
  const moving=distance>.001 && level.vx!==0 && !level.roll;
  const walking=level.grounded && moving;
  m.walk=clamp(m.walk+(walking?dt:-dt)*9,0,1);
  if(walking){
    const stride=level.hero==='bunny'?bunnyStride(m.hop):speed/(level.hero==='owl'?1.75:1.25);
    m.step=(m.step+distance/stride)%1;
  }
  if(!level.grounded){
    m.land=0;
    m.landing=null;
    m.air=clamp(m.air+(level.vy>420?-dt*4:dt*4),0,1);
    if(level.waterReturn)m.air=Math.sin(Math.PI*level.waterReturn.age/.58);
  }else{
    m.air=Math.max(0,m.air-dt*10);
    if(!wasGrounded)m.landing={at:level.elapsed,x:level.x+19,y:level.y+PLAYER_HEIGHT};
    m.land=wasGrounded?Math.max(0,m.land-dt):.21;
  }
  if(moving || !level.grounded || m.land || level.swing || level.roll || level.outcome){
    interruptIdle(m);
    return;
  }
  if(m.wait===null)m.wait=5+Math.random()*3;
  m.wait-=dt;
  if(m.wait<=0){
    m.blink=1;
    m.gesture=Math.sin(Math.PI*clamp(-m.wait/1.72,0,1))**2;
    if(m.wait<=-1.72){
      m.gesture=0;m.second=!m.second;
      m.wait=8+Math.random()*4;
      m.blinkIn=.7+Math.random()*2;
    }
  }else{
    m.blinkIn-=dt;
    m.blink=m.wait<.18?1:clamp(Math.abs(m.blinkIn)*13,.06,1);
    if(m.blinkIn<-.08)m.blinkIn=2.3+Math.random()*2;
  }
}

export function stepLevel(level,input,dt,config) {
  if(level.outcome)return;
  const previousX=level.x,wasGrounded=level.grounded;
  simulateLevel(level,input,dt,config);
  if(level.map.snailX)moveSnail(level,dt);
  movePitLeaves(level,dt);
  if(level.burrs?.length)level.burrs=level.burrs.filter(b=>level.elapsed<b.end);
  advanceMotion(level,dt,previousX,wasGrounded,config.heroes[level.hero].speed);
}

function moveSnail(l,dt){
 const s=l.snail??={x:5,dir:-1,hide:0,wait:0,near:false,age:0,turn:0};
 const floor=terrainY(l.map,l.map.snailX),center=l.map.snailX+s.x;
 function near(x,y,w,h){
   return Math.abs(x-center)<w+34+(s.near?6:0)&&y>floor-39&&y-h<floor+2;
 }
 s.near=near(l.x+19,l.y+53,l.roll?21:l.hero==='hedgehog'?25:19,l.roll?42:l.hero==='bunny'?74:53)||
   l.snakes.some(n=>(n.hp>0||n.flee>0)&&near(n.x,n.surfaceY,32,n.duck>.65?16:43));
 s.wait=s.near?.57:Math.max(0,s.wait-dt);
 if(s.wait>0)s.hide=Math.min(1,s.hide+dt/.19);
 else s.hide=Math.max(0,s.hide-dt/1.26);
 if(s.hide>0||s.wait>0)return;
 s.age+=dt;
 if(s.turn){
   s.turn=Math.min(1,s.turn+dt/2.5);
   if(s.turn>=1){s.dir*=-1;s.turn=0}
 }else{
   s.x+=s.dir*dt*(.87+.28*Math.sin(s.age*1.6));
   if(Math.abs(s.x)>=6){s.x=s.dir*6;s.turn=.001}
 }
}

function simulateLevel(level,input,dt,config) {
  const hero=config.heroes[level.hero], map=level.map;
  if(level.stage===1){
    if(input.right||level.x>105||level.firstFlight)level.firstFlight=Math.min(2,(level.firstFlight||0)+dt);
    const home=level.visits.find(spot=>spot.place==='sky');
    const gap=home?Math.abs(level.x+19-(home.x-116)):Infinity;
    const den=level.den??={near:false,wait:0,depth:0};
    if(gap<=96)den.near=true;
    else if(gap>=158)den.near=false;
    den.wait=den.near?.85:Math.max(0,den.wait-dt);
    den.depth=den.wait>0?Math.min(1,den.depth+dt/.29):Math.max(0,den.depth-dt/.76);
  }
  if(map.woodpeckerX){
    const close=Math.abs(level.x+19-map.woodpeckerX)<65;
    level.birdRise=fraction((level.birdRise||0)+dt*(close?1.38:-.86));
  }
  if(map.waterfall){moveReeds(level,dt);flyDragon(level,dt);}
  advanceVisits(level,dt);
  level.elapsed+=dt; level.cooldown=Math.max(0,level.cooldown-dt); level.swing=Math.max(0,level.swing-dt); level.invincible=Math.max(0,level.invincible-dt);
  const easy=level.difficulty==='easy';
  level.coyote=level.grounded?(easy?0.17:0.1):Math.max(0,level.coyote-dt);
  level.jumpBuffer=Math.max(0,level.jumpBuffer-dt);
  level.vx=((input.right?1:0)-(input.left?1:0))*hero.speed;
  if(level.vx && level.roll<=0) level.facing=Math.sign(level.vx);
  if(level.roll>0){level.vx=level.facing*480;level.roll=Math.max(0,level.roll-dt);}
  if(level.jumpBuffer>0 && level.coyote>0) {level.vy=-hero.jump*(easy?1.1:1);level.grounded=false;level.coyote=0;level.jumpBuffer=0;}
  const previousBottom=level.y+PLAYER_HEIGHT,oldCenter=level.x+PLAYER_WIDTH/2;
  const onTrail=level.grounded&&Math.abs(previousBottom-terrainY(map,oldCenter))<1;
  if(level.waterReturn){
    const bounce=level.waterReturn;
    bounce.age+=dt;
    const t=Math.min(1,bounce.age/.58);
    level.x=bounce.from+(bounce.to-bounce.from)*t;
    level.y=bounce.y+(bounce.bankY-bounce.y)*t-PLAYER_HEIGHT-64*Math.sin(t*Math.PI);
    level.vy=0;level.grounded=t===1;
    if(t===1)level.waterReturn=null;
    return;
  }
  level.x=clamp(level.x+level.vx*dt,12,map.width-50);
  level.vy+=GRAVITY*dt; level.y+=level.vy*dt; level.grounded=false;
  let center=level.x+PLAYER_WIDTH/2;
  let floor=terrainY(map,center);
  // A pit wall stops horizontal travel only while the feet are below its rim.
  if(previousBottom>floor+1&&terrainY(map,oldCenter)-floor>5){
    level.x=oldCenter-PLAYER_WIDTH/2;center=oldCenter;floor=terrainY(map,center);
  }
  if(map.waterfall){
    const [left,right]=map.waterfall;
    if(oldCenter<=left||oldCenter>=right)level.waterSide=oldCenter<=left?-1:1;
    if(center>left&&center<right&&level.y+PLAYER_HEIGHT>=floor&&level.vy>=0){
      if(!easy){
        // Use the ordinary life-loss path so the checkpoint and remaining lives stay in sync.
        level.hp=0;level.outcome='lose';
        return;
      }
      const fromLeft=level.waterSide===-1;
      const bank=fromLeft?left-64:right+64;
      level.waterReturn={age:0,from:level.x,to:bank-PLAYER_WIDTH/2,y:floor,bankY:terrainY(map,bank)};
      level.roll=0;level.jumpBuffer=0;level.invincible=.95;
      return;
    }
  }
  if(level.vy>=0&&(level.y+PLAYER_HEIGHT>=floor||onTrail&&Math.abs(floor-previousBottom)<5)){
    level.y=floor-PLAYER_HEIGHT;level.vy=0;level.grounded=true;
  }
  const surfaces=level.platforms;
  for(const [x,y,width] of surfaces) {
    const margin=easy&&!level.grounded&&previousBottom<y&&y!==map.ground?12:0;
    if(level.vy>=0 && previousBottom<=y+1 && level.y+PLAYER_HEIGHT>=y && level.x+PLAYER_WIDTH>x-margin && level.x<x+width+margin) {
      if(margin)level.x=clamp(level.x,x-PLAYER_WIDTH+6,x+width-6);
      level.y=y-PLAYER_HEIGHT;level.vy=0;level.grounded=true;
    }
  }
  // Scenery hazards use one landing event, never an extra combat snake.
  const pit=map.pits?.findIndex(([a,b,bottom])=>center>=a&&center<=b&&floor===bottom)??-1;
  if(pit>=0 && level.grounded && previousBottom<floor && level.y+PLAYER_HEIGHT===floor){
    level.pitHit={pit,x:center,start:level.elapsed};
    if(pit%2===1)pickUpBurrs(level);
    loseHealth(level,easy?1:10);
    if(level.outcome)return;
  }
  if(input.attack) attack(level,config);
  for(const snake of level.snakes) {
    if(snake.hp<=0){moveFleeingSnake(snake,map,dt);continue;}
    stepSnake(snake,level.x+19,dt,level.elapsed,map.width,level.y+PLAYER_HEIGHT);
    followTrail(snake,map);
    if(snake.fire){
      snake.fire=false;const stats=snake.stats||SNAKE_TYPES.purple;
      level.enemyProjectiles.push({x:snake.x+snake.dir*27,y:(snake.surfaceY??map.ground)-25,dir:snake.dir,speed:280,life:(stats.range-27)/280,damage:stats.poisonDamage});
    }
    if(level.roll>0 && !level.rollHit.includes(snake) && Math.abs(snake.x-level.x-19)<62 && Math.abs(snake.y-level.y-30)<62){
      hitSnake(level,snake,38,false);level.rollHit.push(snake);
      if(snake.onTrail&&snake.hp<=0){snake.dir=level.facing;continue;}
      snake.x=constrainSnakeX(snake,snake.x+level.facing*160,map.width);snake.home=snake.x;snake.dir=level.facing;
      followTrail(snake,map);
    }
    const bounds=snakeBounds(snake,map.ground);
    if(Math.abs(snake.x-level.x-19)<38 && level.y+PLAYER_HEIGHT>bounds.top && level.y<bounds.bottom) {
      const stats=snake.stats||SNAKE_TYPES[snake.kind||'green'];
      const bites=snake.kind==='red'&&snake.state==='dash'&&!snake.biteUsed;
      const damage=snake.kind==='red'?(bites?stats.biteDamage:0):stats.contactDamage;
      const applied=damage>0&&hurt(level,damage,config,snake);
      if(bites){snake.biteUsed=true;recoverSnake(snake);}
      // Knock back once per actual hit, away from the contact point. Previously
      // every invulnerable frame pushed the player again using patrol direction.
      if(applied&&!level.outcome){
        const away=level.x+19>=snake.x?1:-1;
        level.x=clamp(level.x+away*30,12,map.width-50);
      }
    }
  }

  for(const shot of level.projectiles) {
    const previousX=shot.x,travelTime=Math.min(dt,Math.max(0,shot.life));
    shot.x+=shot.dir*(shot.speed||650)*travelTime;shot.life-=dt;
    const targets=level.snakes.filter(snake=>snake.hp>0).sort((a,b)=>shot.dir*(a.x-b.x));
    for(const snake of targets){
      const bounds=snakeBounds(snake,map.ground);
      if(travelTime>0 && Math.max(previousX,shot.x)+5>=bounds.left && Math.min(previousX,shot.x)-5<=bounds.right && shot.y+5>=bounds.top && shot.y-5<=bounds.bottom){
        hitSnake(level,snake,hero.damage,!shot.super);shot.life=0;break;
      }
    }
  }
  level.projectiles=level.projectiles.filter(s=>s.life>0);
  for(const shot of level.enemyProjectiles){
    const oldX=shot.x;shot.x+=shot.dir*shot.speed*Math.min(dt,Math.max(0,shot.life));shot.life-=dt;
    if(Math.max(oldX,shot.x)+5>=level.x&&Math.min(oldX,shot.x)-5<=level.x+PLAYER_WIDTH&&shot.y+5>=level.y&&shot.y-5<=level.y+PLAYER_HEIGHT){
      hurt(level,shot.damage,config);shot.life=0;effect(level,shot.x,shot.y,'✦','#d9c4ee');
    }
  }
  level.enemyProjectiles=level.enemyProjectiles.filter(shot=>shot.life>0);
  for(const berry of level.berries) if(!berry.taken && Math.hypot(berry.x-level.x-19,berry.y-level.y-26)<43) {
    berry.taken=true;level.collected++;level.hp=Math.min(level.maxHp,level.hp+12);effect(level,berry.x,berry.y,'+12 ♥','#bff4a0');
  }
  for(const e of level.effects) {e.life-=dt;e.y-=30*dt;}
  level.effects=level.effects.filter(e=>e.life>0);
  if(level.stage===1&&level.snakes[0]?.hp<=0&&level.bellStart==null)level.bellStart=level.elapsed;
  if(!level.checkpointReached && level.x>=map.checkpoint) {level.checkpointReached=true;level.checkpoint=map.checkpoint;effect(level,level.x,level.y-35,'Привал: прогрес збережено','#bff4a0');}
  const cameraTarget=clamp(level.x-280,0,map.width-960);
  level.camera+=(cameraTarget-level.camera)*(1-Math.exp(-dt*9));
  level.goalLocked=level.x>=map.goal&&level.snakes.some(snake=>snake.hp>0);
  if(level.x>=map.goal && level.snakes.every(snake=>snake.hp<=0) && !level.outcome)level.outcome='boss';
}

// Only visible spots count down. A quiet visit is also a possible outcome.
export function createVisits(spots=[],random=Math.random,hero){
  const visits=spots.map(([x,place,roost])=>({x,place,roost,side:place==='flowers'&&x<220?-1:1,wait:place==='flowers'?0:.5+random()*3,guest:null}));
  return visits;
}
export function advanceVisits(level,dt,random=Math.random){
  const spots=level.visits||[];
  for(const spot of spots){
    if(!spot.guest)continue;
    spot.age+=dt;
    if(spot.age>=spot.duration){
      if(spot.guest==='butterfly')spot.side*=-1;
      spot.guest=null;
      spot.wait=8+random()*9;
    }
  }
  // The clearing is a single encounter, even when the child walks back.
  if(level.stage===1&&level.bellStart!=null){
    const deer=spots.find(spot=>spot.x===536);
    const age=(level.elapsed-level.bellStart)*2.65;
    if(deer)Object.assign(deer,{guest:age<8?'deer':null,age,duration:8,face:1});
  }
  const center=level.x+19;
  const nearby=spots.some(spot=>spot.guest&&Math.abs(center-spot.x)<720);
  const fighting=level.snakes?.some(snake=>snake.hp>0&&Math.abs(center-snake.x)<145);
  if(nearby||fighting||level.swing>0||level.roll>0)return;
  for(const spot of spots){
    if(level.stage===1&&[233,536,1336].includes(spot.x))continue;
    if(level.stage===2&&spot.place==='fern')continue;
    if(level.stage===3&&spot.x>=1400)continue;
    if(Math.abs(spot.x-center)>270)continue;
    if(spot.guest||spot.x<level.camera+30||spot.x>level.camera+930)continue;
    spot.wait-=dt;
    if(spot.wait>0)continue;
    if(spot.place==='flowers'){
      spot.guest='butterfly';spot.age=0;spot.duration=3.6+random()*1.4;
      spot.height=36+random()*28;
      spot.sway=16+random()*4;
      spot.phase=random()*Math.PI*2;
      return;
    }
    if(random()<.18){spot.wait=3+random()*5;continue;}
    const pool=spot.place==='sky'?['owl','owl','bird']
      :['bunny','hedgehog','bunny','hedgehog','deer'];
    const choices=pool.filter(id=>id!==level.hero&&!spots.some(other=>other.guest===id));
    if(!choices.length){spot.wait=2;continue;}
    spot.guest=choices[Math.floor(random()*choices.length)];
    spot.age=0;spot.duration=(spot.place==='sky'?7:5)+random()*2;
    spot.face=random()<.5?-1:1;
    return;
  }
}

// Bend towards the stone, not the snake's heading. Overlapping bodies press
// the same stalk only once, and turning in place never flips the fan.
export const reedBanks=[1767,2139];
function moveReeds(l,dt){
  const banks=l.reeds??=reedBanks.map(()=>[0,0,0]);
  for(const [bank,x] of reedBanks.entries()){
    const floor=terrainY(l.map,x);
    for(let i=0;i<3;i++){
      const root=x+8*(i-1);
      let pressure=0;
      for(const n of l.snakes){
        if(!(n.hp>0||n.flee>0)||Math.abs(n.surfaceY-floor)>39)continue;
        const d=Math.abs(n.x-root);
        const height=1-.32*(n.state==='recover'?0:n.duck||0);
        const overlap=easeFraction(fraction((87-d)/38))*easeFraction(fraction((39-Math.abs(n.surfaceY-floor))/16));
        pressure=Math.max(pressure,height*overlap);
      }
      const old=banks[bank][i];
      const tau=pressure>old?.042:.24+i*.024;
      banks[bank][i]+=(pressure-old)*(-Math.expm1(-dt/tau));
    }
  }
}

function flyDragon(l,dt){
  if(l.camera+960<1600||l.camera>2310)return;
  const f=l.dragon??={x:1945,y:244,dir:1,mode:'hover',age:0,duration:.32,bag:[],hops:1,side:1};
  const range=(a,b)=>a+(b-a)*Math.random();
  const next=(mode,duration)=>{f.mode=mode;f.duration=duration;f.age=0};
  const travel=(x,y,mode)=>{
    f.fromX=f.x;f.fromY=f.y;f.toX=x;f.toY=y;f.startDir=f.dir;
    f.endDir=Math.sign(x-f.x)||f.dir;f.arc=range(5,23);
    next(mode,.34+Math.hypot(x-f.x,y-f.y)/range(335,475));
  };
  f.age+=dt;
  const t=clamp(f.age/f.duration,0,1),k=t*t*(3-2*t);
  // Short clearance from the silhouette, excluding weapons.
  const feet=l.y+53,half=l.roll?22:l.hero==='hedgehog'?24:19;
  const tall=l.roll?44:l.hero==='bunny'?74:l.hero==='owl'?55:52;
  const gap=(x,y)=>Math.hypot(Math.max(0,Math.abs(x-l.x-19)-half),
    Math.max(0,feet-tall-y,y-feet));
  // Check a short lead only when the two silhouettes are already close.
  const dx=f.x-l.x-19, vx=l.vx||0, vy=l.vy||0;
  const ahead=gap(f.x-vx*.063,f.y-vy*.055);
  const close=gap(f.x,f.y)<12||(gap(f.x,f.y)<29&&ahead<12);
  if(f.mode==='evade'){
    const out=1-(1-t)**3;
    f.x=f.fromX+(f.toX-f.fromX)*out;
    f.y=f.fromY+(f.toY-f.fromY)*out-f.arc*4*out*(1-out);
    const turn=clamp(t*1.85,0,1);
    f.dir=f.startDir+(f.endDir-f.startDir)*turn*turn*(3-2*turn);
    if(t===1){f.hops=1;next('hover',range(.48,.85))}
    return;
  }
  if(close){
    const away=Math.sign(dx)||Math.sign(vx)||1;
    const perched=f.mode==='rest'||f.mode==='launch'||f.mode==='land';
    if(f.mode==='rest')f.home={x:f.x,y:f.y,kind:f.kind,side:f.side};
    if(f.mode==='launch')f.y-=39*k;
    const fast=Math.abs(vx)>100||Math.abs(vy)>90;
    const span=fast?94:66;
    travel(clamp(f.x+away*span,1650,2240),Math.max(165,f.y-(perched?83:fast?42:25)),'evade');
    f.arc=perched?15:7;f.duration=fast?.34:.32;
    return;
  }
  if(f.mode==='hover'){
    if(t<1)return;
    if(f.home){
      const h=f.home;f.home=null;
      if(gap(h.x,h.y)>25){
        f.kind=h.kind;f.side=h.side;travel(h.x,h.y,'land');f.endDir=h.side;return;
      }
    }
    if(f.hops-->0){
      const x=f.x>1945?range(1834,1932):range(1959,2055);
      travel(x,range(226,274),'dart');
    }else{
      if(!f.bag.length){
        f.bag=['tip','leaf','stone'];
        for(let i=2;i;i--){const j=Math.floor(range(0,i+1));[f.bag[i],f.bag[j]]=[f.bag[j],f.bag[i]]}
        if(f.bag[2]===f.kind)f.bag.reverse();
      }
      f.kind=f.bag.pop();f.side=Math.random()<.5?-1:1;
      const stone=f.kind==='stone';
      const landingX=s=>stone?(s<0?1841:2051):reedBanks[s<0?0:1];
      const landingY=s=>stone?363:terrainY(l.map,landingX(s))-(f.kind==='tip'?(s<0?92:101):57);
      if(gap(landingX(f.side),landingY(f.side))<12)f.side*=-1;
      const x=landingX(f.side);
      travel(x,landingY(f.side),'land');
      f.endDir=f.side;
    }
  }else if(f.mode==='rest'){
    if(t===1)next('launch',.51);
  }else if(f.mode==='launch'){
    if(t===1){
      f.y-=39;f.hops=1+Math.floor(range(0,3));
      travel(1945+range(-48,48),range(214,265),'dart');
    }
  }else{
    f.x=f.fromX+(f.toX-f.fromX)*k;
    f.y=f.fromY+(f.toY-f.fromY)*k-f.arc*4*k*(1-k);
    const u=clamp(f.age/.31,0,1);
    f.dir=f.startDir+(f.endDir-f.startDir)*u*u*(3-2*u);
    if(t===1){
      if(f.mode==='land')next('rest',range(1.35,2.7));
      else next('hover',range(.32,1.18));
    }
  }
}



const fraction=v=>clamp(v,0,1);
const easeFraction=v=>v*v*(3-2*v);
const interpolatePit=(a,b,t)=>a+(b-a)*t;

function pickUpBurrs(l){
 const list=l.burrs??=[];
 const free=[0,1,2,3,4].filter(i=>!list.some(b=>b.slot===i));
 const count=Math.min(free.length,1+Math.floor(Math.random()*2));
 for(let j=0;j<count;j++){
   const choices=free.filter(i=>i!==l.lastBurr),pool=choices.length?choices:free;
   const slot=pool[Math.floor(Math.random()*pool.length)];
   free.splice(free.indexOf(slot),1);l.lastBurr=slot;
   const born=l.elapsed+.055*j;
   list.push({slot,born,end:born+4.4+Math.random()*1.25,tilt:(Math.random()-.5)*.24});
 }
}

export function pitPose(l,i,a,b){
 const age=l.pitHit?.pit===i?l.elapsed-l.pitHit.start:Infinity;
 const active=age<.85;
 const rise=active?easeFraction(fraction(age/.14))*(1-easeFraction(fraction((age-.30)/.55))):0;
 const target=active?l.pitHit.x-a:(b-a)/2,dir=target>(b-a)/2?1:-1;
 return {active,rise,age,dir,headX:interpolatePit((b-a)/2,target-dir*22,rise)};
}
function movePitLeaves(l,dt){
 const groups=l.pitLeaves??=[];
 const x=l.x+19,foot=l.y+53;
 const stick=l.hero==='hedgehog'&&l.swing>0&&!l.roll?twig(l):[];
 for(const [i,[a,b,y]] of (l.map.pits||[]).entries()){
   const leaves=groups[i]??=Array.from({length:11},()=>({bend:0,press:0}));
   const {rise,headX,dir,age}=pitPose(l,i,a,b);
   const h=i%2?9:19;
   const grounded=easeFraction(fraction((foot-y+h)/h))*easeFraction(fraction((y+12-foot)/12));
   const span=l.roll?33:l.hero==='hedgehog'?25:20;
   for(const [j,s] of leaves.entries()){
     const root=a+11+j*(b-a-22)/10;
     const d=root-x,side=j%2?1:-1;
     const push=grounded*easeFraction(fraction((span+14-Math.abs(d))/21));
     if(push>.001&&!s.side)s.side=l.vx?Math.sign(l.vx):Math.sign(d)||side;
     if(!push)s.side=0;
     const impact=age<.38?Math.sin(Math.PI*fraction(age/.38))*easeFraction(fraction((64-Math.abs(root-l.pitHit.x))/42)):0;
     const head=root-a-headX;
     const snake=i%2?0:rise*easeFraction(fraction((32-Math.abs(head+dir*6))/20));
     if(stick.some(([sx,sy])=>Math.abs(sx-root)<9&&sy>=y-h-5&&sy<y+6)){
       s.until=l.elapsed+.09;s.sweep=Math.sign(d)||l.facing;
     }
     let press=Math.max(push,impact*.74,snake*.86);
     let sign=push>=snake*.86&&push>=impact*.74?s.side:(snake*.86>impact*.74?Math.sign(head):Math.sign(root-l.pitHit?.x));
     if(s.until>l.elapsed){press=1;sign=s.sweep}
     const faster=press>s.press;
     const k=-Math.expm1(-dt/(faster?.039:.155+.012*(j%3)));
     s.press+=(press-s.press)*k;
     s.bend+=((sign||side)*press-s.bend)*k;
   }
 }
}

export function twig(l){
 const r=l.swing>0?(1-l.swing/.28)*(Math.PI*2):0,u=(1-Math.cos(r))*.5;
 const x=40-48*u+18*Math.sin(r),y=-24+9*u;
 return [-39,-30,-21,-12,-3,6,15,24].map(h=>[l.x+19+l.facing*.82*(x-h*Math.sin(r+.18)),l.y+53+.82*(y+h*Math.cos(r+.18))]);
}
