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
      if(map.profile&&spawn.platform===undefined){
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
  advanceMotion(level,dt,previousX,wasGrounded,config.heroes[level.hero].speed);
}

function simulateLevel(level,input,dt,config) {
  const hero=config.heroes[level.hero], map=level.map;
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
  if(!level.checkpointReached && level.x>=map.checkpoint) {level.checkpointReached=true;level.checkpoint=map.checkpoint;effect(level,level.x,level.y-35,'Привал: прогрес збережено','#bff4a0');}
  const cameraTarget=clamp(level.x-280,0,map.width-960);
  level.camera+=(cameraTarget-level.camera)*(1-Math.exp(-dt*9));
  level.goalLocked=level.x>=map.goal&&level.snakes.some(snake=>snake.hp>0);
  if(level.x>=map.goal && level.snakes.every(snake=>snake.hp<=0) && !level.outcome)level.outcome='boss';
}

// Only visible spots count down. A quiet visit is also a possible outcome.
export function createVisits(spots=[],random=Math.random,hero){
  const visits=spots.map(([x,place,roost])=>({x,place,roost,side:1,wait:place==='flowers'?0:.5+random()*3,guest:null}));
  // Start mid-visit so even a short run includes the clearing scene.
  for(const [place,guest,duration] of [['fern','deer',11],['sky',hero==='owl'?'bird':'owl',12]]){
    const first=visits.find(s=>s.place===place&&s.x<930);
    if(first)Object.assign(first,{guest,age:duration*.36,duration,face:-1});
  }
  return visits;
}
export function advanceVisits(level,dt,random=Math.random){
  const spots=level.visits||[];
  let count=0;
  for(const spot of spots){
    if(!spot.guest)continue;
    spot.age+=dt;
    if(spot.age>=spot.duration){
      if(spot.guest==='butterfly')spot.side*=-1;
      spot.guest=null;spot.wait=spot.place==='flowers'?(level.stage===1?.25+random()*.5:1.6+random()*.8):6+random()*10;
    }else if(spot.place!=='flowers'&&Math.abs(spot.x-level.camera-480)<740)count++;
  }
  for(const spot of spots){
    if(spot.guest||spot.x<level.camera+30||spot.x>level.camera+930)continue;
    spot.wait-=dt;
    if(spot.wait>0)continue;
    if(spot.place==='flowers'){
      spot.guest='butterfly';spot.age=0;spot.duration=3.6+random()*1.4;
      if(level.stage===1){spot.height=92+random()*48;continue;}
      // Sample once per flight, never per frame.
      spot.height=86+random()*50;
      spot.sway=24+random()*32;
      spot.phase=random()*Math.PI*2;
      spot.turns=.8+random()*.85;
      spot.dip=7+random()*13;
      continue;
    }
    if(count>=2)continue;
    if(random()<.18){spot.wait=3+random()*5;continue;}
    const pool=spot.place==='sky'?['owl','owl','bird']
      :['bunny','hedgehog','bunny','hedgehog','deer'];
    const choices=pool.filter(id=>id!==level.hero&&!spots.some(other=>other.guest===id));
    if(!choices.length){spot.wait=2;continue;}
    spot.guest=choices[Math.floor(random()*choices.length)];
    spot.age=0;spot.duration=(spot.place==='sky'?7:5)+random()*2;
    spot.face=random()<.5?-1:1;
    count++;
  }
}
