import {createSnake,stepSnake,recoverSnake,snakeBounds,SNAKE_TYPES,constrainSnakeX} from './snakes.js';
export const GRAVITY = 1450;
export const PLAYER_WIDTH = 38;
export const PLAYER_HEIGHT = 53;
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function terrainY(map,x){
  for(const spans of [map.stones,map.pits]){
    if(!spans)continue;
    for(let i=0;i<spans.length;i++){
      const span=spans[i];
      if(x>=span[0]&&x<=span[1])return span[2];
    }
  }
  const points=map.profile||[];
  for(let i=1;i<points.length;i++){
    const right=points[i];
    if(x>right[0])continue;
    const left=points[i-1];
    if(x>=left[0]&&x<=right[0])return left[1]+(right[1]-left[1])*(x-left[0])/(right[0]-left[0]);
  }
  return map.ground;
}
// Stable design IDs from Lanterns-Flow, excluding the retired umbrella.
export const FLOWER_IDS = [1,2,4,5,6,7,8,9,10];
export function chooseFlower(saved, random=Math.random) {
  return FLOWER_IDS.includes(saved) ? saved : FLOWER_IDS[Math.floor(random()*FLOWER_IDS.length)];
}
export function createLevel(hero, config, difficulty='easy',stage=1,savedFlower,passage='stag') {
  const trail=stage>1?config.trails?.[stage-2]:null;
  const source=trail?{...config.level,...trail}:config.level;
  const medium=difficulty==='medium';
  // Split each gap equally between its two logs, preserving their heights.
  const base=source.platforms;
  function extension(i){
    if(i<0||i+1>=base.length)return 0;
    const [x,,width]=base[i],next=base[i+1][0];
    if(source.waterfall&&x<source.waterfall[0]&&next>source.waterfall[1])return 0;
    return Math.max(0,Math.floor((next-x-width-(source.easyGaps?.[i]??60))/2));
  }
  const platforms=medium?base.slice():base.map(([x,y,w],i)=>[x-extension(i-1),y,w+extension(i-1)+extension(i)]);
  Object.defineProperty(platforms,'grove',{value:stage});
  const origin=[config.level,...(config.trails||[])].slice(0,stage-1)
    .reduce((sum,m)=>sum+m.goal+360+960,0);
  const map={...source,platforms,origin};
  const health=Math.round(config.heroes[hero].health*(medium ? .8 : 1));
  if(!Object.hasOwn(passages,passage))passage='stag';
  return {map,stage,passage,flowerId:chooseFlower(savedFlower),platforms,motion:newMotion(),difficulty:medium?'medium':'easy',visits:createVisits(source.forestSpots,Math.random,hero),hero, x:100, y:source.ground-PLAYER_HEIGHT, vx:0, vy:0, facing:1, grounded:true, coyote:0.1, jumpBuffer:0,
    stag:{nearby:0,gather:0,air:0,dispersal:0,opening:0,hintAge:-1,hintShow:0,...passages[passage].initial},
    dandelions:(source.dandelions??[]).map(([x,h])=>({
      x,h,bend:0,v:0,near:false,release:null
    })),
    hp:health, maxHp:health, cooldown:0, swing:0, invincible:0, camera:0,
    charge:40, roll:0, rollHit:[], checkpoint:100, checkpointReached:false, elapsed:0, collected:0, defeated:0, outcome:null, projectiles:[], enemyProjectiles:[], effects:[],
    snakes:[...source.snakes.map(x=>({x})),...(source.platformSnakes||[])]
      .filter(p=>stage!==3||medium||![2150,2300].includes(p.x))
      .map(p=>stage===3&&!medium&&p.platform===6?{...p,x:2370,platform:undefined}:p)
      .map((spawn,i)=>{
      const easyBank=stage===3&&!medium&&spawn.platform===undefined&&spawn.x===1700;
      const moved=stage===3&&spawn.platform===4;
      const snake=createSnake(moved?1110:spawn.x,i,map,moved?{...spawn,platform:3}:easyBank?{...spawn,kind:'green'}:spawn);
      if(moved)snake.id='green:4:1410';
      if(easyBank){
        snake.id='yellow:ground:1700'; // Keep existing checkpoint IDs.
        snake.surfaceRight=map.stones[0][0]-20;
      }
      if(map.profile?.some(([,y])=>y!==map.ground)&&spawn.platform===undefined){
        snake.onTrail=true;
        followTrail(snake,map);
        for(const [a,b] of [...(map.pits||[]),...(map.stones||[]),...(map.waterfall?[map.waterfall]:[])]){
          if(spawn.x<a)snake.surfaceRight=Math.min(snake.surfaceRight,a);
          if(spawn.x>b)snake.surfaceLeft=Math.max(snake.surfaceLeft,b);
        }
      }
      // Keep original IDs for saves. Preserve every enemy and its home surface.
      if(spawn.platform===undefined){
        const edge=map.checkpoint;
        // The last patrol stays near the gate, but pursuit can use solid ground
        // up to the nearest pit or checkpoint. Keep the snake reachable at the oak.
        if(snake.kind==='purple'){
          snake.surfaceRight=Math.min(snake.surfaceRight,map.goal-passages.oak.stop+19+65+26);
          snake.patrolLeft=[0,2400,3280,3505][stage];
          if(stage===2)snake.patrolRight=3385;
        }
        if(stage>1&&spawn.x>=2500&&snake.kind!=='purple'){
          const borders=stage===2?[2480,2915,3055,3280,3385,3600]:[2540,2878,3026,3505,3840]
          for(const border of borders)if(spawn.x<border)snake.surfaceRight=Math.min(snake.surfaceRight,border);else snake.surfaceLeft=Math.max(snake.surfaceLeft,border)
        }
        if(stage===3&&spawn.x===2690){
          snake.home=snake.x=2820;snake.surfaceLeft=map.second+185
        }
        if(stage===1&&spawn.x===1360)snake.home=snake.x=1175;
        if(stage===3&&spawn.x===1390)snake.home=snake.x=1240;
        if(stage===2&&spawn.x===1520)snake.home=snake.x=1700;
        if(stage===2&&spawn.x===1730){snake.home=snake.x=1950;snake.patrolLeft=1800;}
        if(stage===2&&spawn.x===1520)snake.surfaceRight=1800;
        if(stage===3&&spawn.x===2370){snake.surfaceLeft=2310;snake.surfaceRight=2400;}
        if(stage===3&&!medium&&spawn.x===2540)snake.surfaceLeft=2455;
        if(stage===1&&spawn.x===480){snake.x=snake.home=558;snake.surfaceLeft=500;snake.surfaceRight=618;}
        if(stage===1&&spawn.x===1680)snake.patrolRight=1840;
        if(stage===1&&spawn.x===1970){snake.patrolLeft=1840;snake.patrolRight=2115;}
        if(stage===1&&spawn.x===2280){snake.patrolLeft=2115;snake.patrolRight=2400;}
        if(stage===3&&medium&&spawn.x===2540)snake.surfaceLeft=2415;
        if(stage===3&&spawn.x===2300){snake.surfaceRight=2415;snake.surfaceLeft=2220;}
        if(stage===3&&spawn.x===2150){snake.patrolRight=2220;snake.surfaceRight=map.second-192;}
        if(stage===3&&spawn.x===760)snake.patrolRight=844;
        if(stage===3&&spawn.x===1110){snake.patrolLeft=1000;snake.patrolRight=1180;}
        if(stage===3&&spawn.x===1390)snake.surfaceLeft=1180;
        if(stage===1&&spawn.x===1000)snake.patrolRight=1080;
        if(stage===1&&spawn.x===1360)snake.patrolLeft=1080;
        if(snake.x<edge && snake.surfaceRight>edge-192)snake.surfaceRight=edge-192;
        if(snake.x>edge && snake.surfaceLeft<edge+215)snake.surfaceLeft=edge+215;
        followTrail(snake,map);
      }
      if(medium)snake.hp=snake.maxHp=Math.ceil(snake.maxHp*1.3);
      return snake;
    }),
    berries:source.berries.map(([x,y],i)=>{
      // Old saves refer to the same berries by their original coordinates.
      const legacyId=source.berryIds?.[i];
      if(legacyId)return {x,y,id:legacyId,taken:false};
      return {x,y,taken:false};
    })};
}

export const quickActions={attack:1,jump:1},rangedActions={attack:2,jump:1};
export function actionTimes(hero){return hero==='hedgehog'?quickActions:rangedActions}
export function jump(level) { if (!level.outcome && !(level.jumpWait>0) && !(level.difficulty==='medium'&&level.waterReturn)) level.jumpBuffer = level.difficulty==='easy' ? 0.22 : 0.14; }
export function attack(level, config) {
  if (level.outcome || level.cooldown > 0 || level.roll > 0) return false;
  const hero = config.heroes[level.hero];
  interruptIdle(level.motion);
  level.cooldown=level.difficulty==='medium'?actionTimes(level.hero).attack:hero.cooldown;
  level.attackAt=level.elapsed; level.swing=0.28;
  if (level.hero==='bunny') level.projectiles.push({kind:'water',startX:level.x+19+level.facing*24,x:level.x+19+level.facing*40,y:level.y+29,dir:level.facing,speed:470,life:(hero.range-40)/470});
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
  if(snake.onTrail||(snake.surfaceRight<=map.checkpoint&&snake.surfaceRight>map.checkpoint-360)){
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
  const before=level.hp;
  loseHealth(level,amount);
  if(snake && level.hp<before)level.biteAt=level.elapsed;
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
  level.charge=0;level.superAt=level.elapsed;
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

// The gate belongs to this playthrough. A checkpoint restores snake IDs,
// never a half-drawn silhouette or a hint from a previous visit.
const passages={
  stag:{stop:164,release:.61},
  oak:{stop:244,near:262,release:.52},
  mavka:{initial:{armLead:0,armFollow:0,armHand:0,resumeArm:0,lowering:null},stop:108,near:148,release:.52},
  snail:{initial:{snailFright:0,visitAge:0,wasClose:false},stop:200,near:224,release:.52},
  stones:{initial:{runeValue:0,runeTarget:0,runeTime:0,runeFrom:0,runeHold:0},stop:174,near:199,release:.67},
  mushrooms:{stop:193,near:207,release:.52}
};
function advanceArm(g,dt,distance,retreat,locked){
  if(g.lowering&&(!locked||distance<177)){g.lowering=null;g.resumeArm=.32}
  if(locked&&!g.lowering&&distance>195&&retreat&&g.armLead>.03){
    g.lowering={shoulder:g.armLead,elbow:g.armFollow,hand:g.armHand,t:0};
  }
  if(g.lowering){
    const m=g.lowering;
    if(m.t===1)return;
    m.t=Math.min(1,m.t+dt/.72);
    const step=(a,b)=>{const v=fraction((m.t-a)/(b-a));return v*v*v*(10+v*(6*v-15))};
    g.armLead=m.shoulder*(1-step(0,.92));
    g.armFollow=m.elbow*(1-step(.09,.79))+.12*m.elbow*Math.sin(Math.PI*m.t)**2;
    g.armHand=m.hand*(1-step(.08,.84))-.016*m.hand*Math.sin(Math.PI*fraction((m.t-.61)/.39))**2;
    return;
  }
  const approach=fraction(g.nearby*1.23);
  const reach=locked?approach:Math.max(approach,easeFraction(fraction(g.opening*3)));
  g.resumeArm=Math.max(0,g.resumeArm-dt);
  const rate=1-easeFraction(fraction(g.resumeArm/.32)),response=1-Math.exp(-dt*17*rate);
  g.armLead+=(easeFraction(fraction(reach*1.38))-g.armLead)*response;
  g.armFollow+=(easeFraction(fraction((reach-.13)*1.38))-g.armFollow)*response;
  g.armHand+=(easeFraction(fraction((reach-.35)/.65))-g.armHand)*(1-Math.exp(-dt*19*rate));
}
function advancePassage(level,dt,design){
  const g=level.stag,kind=level.passage,distance=level.map.goal-level.x;
  const stones=kind==='stones',mavka=kind==='mavka',snail=kind==='snail';
  // Count living snakes on every support, including those behind a checkpoint.
  let left=0;
  for(const s of level.snakes)if(s.hp>0){left++;if(!stones)break}
  if(stones){
    const total=level.snakes.length,target=total?3*(total-left)/total:3;
    if(target!==g.runeTarget){g.runeTime=0;g.runeFrom=g.runeValue;g.runeTarget=target}
    g.runeTime=Math.min(1,g.runeTime+dt/(.28+.28*Math.abs(target-g.runeFrom)));
    g.runeValue=g.runeTime===1?target:g.runeFrom+(target-g.runeFrom)*easeFraction(g.runeTime);
    g.runeHold=g.runeValue===3?g.runeHold+dt:0;
    if(g.runeHold>.23)g.opening=Math.min(1,g.opening+dt/1.26);
  }
  if(distance>design.near+150&&g.nearby<.00001&&!g.hintShow&&left)return;
  g.nearby+=(fraction(1-(distance-design.near)/130)-g.nearby)*(1-Math.exp(-dt*9));
  if(mavka)advanceArm(g,dt,distance,level.vx<0,left);
  if(snail){
    if(g.nearby>.47&&!g.wasClose){g.wasClose=true;g.visitAge=0}
    if(g.nearby<.18)g.wasClose=false;
    g.visitAge+=dt;
    g.snailFright=g.wasClose&&left?easeFraction(fraction(g.visitAge/.22))*(1-easeFraction(fraction((g.visitAge-.46)/.67))):0;
  }
  if(!left||g.nearby<(mavka?.28:.18))g.hintAge=-1;
  else if(g.hintAge>=0)g.hintAge+=dt;
  else if(g.nearby>(mavka?.48:.66))g.hintAge=0;
  const show=g.hintAge>=0&&(mavka||snail||g.hintAge<5.4);
  g.hintShow=fraction(g.hintShow+dt*(show?3.5:-3.15));
  if(!stones&&!left)g.opening=Math.min(1,g.opening+dt/(snail?3.15:1.6));
}
export const STAG_HINT_DURATION=2.6;
function advanceStag(level,dt){
  const gate=level.stag,distance=level.map.goal-level.x;
  if(distance>=350&&!gate.gather&&!gate.dispersal&&!gate.opening&&!gate.hintShow)return;
  const locked=level.snakes.some(s=>s.hp>0);
  gate.nearby+=(clamp(1-(distance-188)/130,0,1)-gate.nearby)*(1-Math.exp(-dt*9));
  const canLeave=locked&&distance>250&&gate.hintAge>=STAG_HINT_DURATION;
  if(gate.dispersal>0||canLeave){
    gate.dispersal+=dt/.64;
    if(gate.dispersal>=1)gate.gather=gate.air=gate.dispersal=0;
  }else if(distance<250||gate.gather>0){
    gate.gather=Math.min(1,gate.gather+dt/2.86);
  }
  gate.air=gate.gather>.665?gate.air+dt:0;
  // Even if the path was cleared off screen, finish the first reveal here.
  // Once released, the passage stays open if the player turns back.
  if(!locked&&!gate.dispersal&&(gate.opening||gate.gather===1)){
    gate.opening=Math.min(1,gate.opening+dt/2.16);
  }
  // The fade belongs to the single illustration cycle. Keep its final pose on exit.
  if(!locked||gate.dispersal||gate.gather<1){
    gate.hintShow=Math.max(0,gate.hintShow-dt*3.15);
    if(!gate.hintShow)gate.hintAge=-1;
  }else{
    gate.hintAge=gate.hintAge<0?0:Math.min(STAG_HINT_DURATION,gate.hintAge+dt);
    gate.hintShow=Math.min(1,gate.hintAge*3.5,(STAG_HINT_DURATION-gate.hintAge)*3.15);
  }
}

export function stepLevel(level,input,dt,config) {
  if(level.outcome)return;
  const previousX=level.x,wasGrounded=level.grounded;
  simulateLevel(level,input,dt,config);
  visitLadybird(level,dt);
  if(level.map.snailX)moveSnail(level,dt);
  movePitLeaves(level,dt);
  if(level.burrs?.length)level.burrs=level.burrs.filter(b=>level.elapsed<b.end);
  advanceMotion(level,dt,previousX,wasGrounded,config.heroes[level.hero].speed);
  if(level.dandelions)touchDandelions(level,dt);
}

// Landing on an overhead log must not push the seed heads on the ground.
function touchDandelions(l,dt){
  for(const p of l.dandelions){
    const d=p.x-l.x-PLAYER_WIDTH/2;
    if(Math.abs(d)>56&&!p.release&&!p.near&&Math.abs(p.bend)+Math.abs(p.v)<.0001)continue;
    const floor=terrainY(l.map,p.x);
    const height=floor-l.y-PLAYER_HEIGHT,side=Math.sign(d)||l.facing;
    const near=fraction(1-Math.abs(d)/38)*fraction((p.h+6-height)/13);
    const landing=l.motion.landing;
    const age=l.elapsed-(landing?.at??-1);
    const puff=landing&&age<.34&&landing.y===terrainY(l.map,landing.x)?side*fraction(1-Math.abs(d)/56)*Math.sin(Math.PI*age/.34)*.95:0;
    const target=near*(l.vx?l.facing*.94:side*.62)+puff;
    p.v+=((target-p.bend)*225-16*p.v)*dt;
    p.bend+=p.v*dt;
    if(p.release&&l.elapsed-p.release.at>=3)p.release=null;
    if(near>.26&&!p.near&&!p.release){
      p.release={at:l.elapsed,face:l.facing,x:p.x+p.h*Math.sin(p.bend),y:floor-p.h*Math.cos(p.bend)};
    }
    p.near=near>.26;
  }
}

export function visitLadybird(l,dt){
  const floor=x=>terrainY(l.map,x),end=l.map.width-22;
  const f=l.ladybird??={x:55,y:l.stage===1?426:floor(55)-5,dir:1,tilt:0,age:0,mode:'walk',
    surface:l.stage===1?'leaf':'ground',lo:45,hi:71,way:1,open:0,wing:0,beat:0,steps:0,
    seed:Math.floor(Math.random()*4294967296),cool:0,still:0};
  // Separate stream for roaming. No changes to the route when frames are skipped.
  const rand=()=>((f.seed=(Math.imul(f.seed,1664525)+1013904223)>>>0)/4294967296);
  const range=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)];
  const ease=t=>easeFraction(fraction(t)),mix=blendFlight;
  const gap=heroClearance(l),cx=l.x+19;
  const idle=l.grounded&&!l.roll&&!l.swing&&Math.abs(l.vx)<1&&!l.outcome;
  f.still=idle?f.still+dt:0;f.cool=Math.max(0,f.cool-dt);f.age+=dt;
  const headY=x=>l.y+53-({bunny:63,owl:57,hedgehog:57}[l.hero])+Math.abs(x-cx)*.10;
  const blocked=x=>[...(l.map.pits||[]),...(l.map.waterfall?[l.map.waterfall]:[])]
    .some(([a,b])=>x>a-4&&x<b+4);
  function walkY(x){
    if(f.surface==='head')return headY(x);
    if(f.surface==='leaf')return 432-6*Math.sin(Math.PI*(x-45)/26);
    if(f.surface==='ground')return floor(x)-5;
    return f.base;
  }
  function launch(mode,x,y,duration,arc){
    f.start={x:f.x,y:f.y,dir:f.dir,tilt:f.tilt,open:f.open,wing:f.wing};
    Object.assign(f,{mode,tx:x,ty:y,duration,arc,age:0,wave:range(-9,9)});
  }
  function rise(startled){
    if(f.surface==='head'||f.target?.surface==='head')f.cool=range(16,35);
    f.surface=null;
    const sign=startled?(Math.sign(f.x-cx)||1):rand()<.5?-1:1;
    const x=clamp(f.x+sign*range(40,108),24,end);
    launch('rise',x,Math.max(92,f.y-range(76,138)),startled?.57:.84,range(6,19));
  }
  function choose(){
    let target;
    if(f.still>.6&&!f.cool&&Math.abs(cx-f.x)<305&&rand()<.4){
      target={surface:'head',x:cx-5,y:headY(cx-5),lo:cx-6,hi:cx+6};
    }else{
      const logs=l.platforms.filter(([x,y,w])=>x+w>f.x-430&&x<f.x+520&&w>42);
      if(logs.length&&rand()<.38){
        const [left,y,width]=pick(logs),lo=left+10,hi=left+width-10;
        target={surface:'log',x:range(lo,hi),y:y-5,lo,hi};
      }else if(l.stage===1&&f.x<310&&rand()<.24){
        target={surface:'leaf',x:57,y:426,lo:45,hi:71};
      }else{
        for(let i=0;i<10;i++){
          const x=rand()<.2?range(24,end):f.x+range(-440,540);
          if(x<24||x>end||blocked(x)||Math.abs(x-f.x)<45)continue;
          target={surface:'ground',x,y:floor(x)-5,lo:22,hi:end};break;
        }
      }
    }
    if(!target||target.surface!=='head'&&gap(target.x,target.y)<32){
      launch('cruise',clamp(f.x+range(-180,240),24,end),range(136,270),1,24);return;
    }
    f.target=target;
    const dx=target.x-f.x;
    if(Math.abs(dx)>320){
      launch('cruise',target.x-Math.sign(dx)*150,range(152,254),.5+(Math.abs(dx)-150)/range(245,340),range(24,56));
    }else land();
  }
  function land(){
    const a=f.target;
    launch('land',a.x,a.y,.88+Math.abs(a.x-f.x)/210,range(24,56));
  }
  const head=f.surface==='head'||(f.mode==='land'&&f.target.surface==='head');
  const close=gap(f.x,f.y)<15||(gap(f.x,f.y)<38&&gap(f.x-l.vx*.085,f.y-l.vy*.065)<16);
  const disturbed=head&&(!idle||Math.abs(cx-(f.mode==='land'?f.tx+5:f.lo+6))>1);
  if(disturbed||(!head&&close&&(f.mode!=='rise'||f.age>.42))){
    rise(true);f.target=null;
  }
  if(f.mode==='walk'){
    f.duration??=range(1.05,2.65);
    if(f.age>=f.duration)rise(false);
    else{
      f.turnIn=(f.turnIn??.65)-dt;
      if(f.turnIn<=0){
        f.turnIn=range(.45,1.3);f.pause=range(.08,.38);
        if(rand()<.49)f.way*=-1;
      }
      f.pause=Math.max(0,(f.pause||0)-dt);
      const step=dt*f.way*(f.surface==='head'?7:(15+2*Math.sin(f.age*5)))*(f.pause?0:1);
      const next=f.x+step;
      if(next<f.lo||next>f.hi||f.surface==='ground'&&(blocked(next)||Math.abs(floor(next)-floor(f.x))>3))f.way*=-1;
      else{f.x=next;f.steps+=Math.abs(step)*1.3}
      f.dir+=(f.way-f.dir)*(1-Math.exp(-dt*12));
      f.y=walkY(f.x)-.24*Math.sin(f.steps);
      f.tilt+=(Math.atan((walkY(f.x+1)-walkY(f.x-1))*.5)-f.tilt)*(1-Math.exp(-dt*9));return;
    }
  }
  const a=f.start,t=fraction(f.age/f.duration),lift=f.mode==='rise',landed=f.mode==='land';
  const u=lift?1-(1-fraction((t-.085)/.915))**3:ease(t);
  const arc=Math.sin(Math.PI*u);
  f.x=mix(a.x,f.tx,lift?ease(t):u);
  f.y=mix(a.y,f.ty,u)-arc*(f.arc+f.wave*Math.sin(u*6.28* Math.ceil(f.duration)));
  f.dir=mix(a.dir,Math.sign(f.tx-a.x)||1,ease(t*2.7));
  f.tilt=mix(a.tilt,f.dir*(landed?.22:-.25),ease(t*4))*(landed?1-ease((t-.7)/.3):1);
  f.open=mix(a.open,1,ease(f.age/.105))*(landed?1-ease((f.age-f.duration+.16)/.16):1);
  f.wing=mix(a.wing,1,ease((f.age-.036)/.092))*(landed?1-ease((f.age-f.duration+.1)/.1):1);
  f.beat+=dt*2*Math.PI*13*f.wing;
  if(t<1)return;
  if(landed){
    const p=f.target;f.target=null;
    Object.assign(f,{age:0,mode:'walk',surface:p.surface,lo:p.lo,hi:p.hi,base:p.y,way:head?1:pick([-1,1]),
      duration:head?range(2,3.3):range(1.6,4.2),turnIn:head?1.32:range(.6,1.2),pause:.18});
  }else if(f.mode==='cruise'&&f.target)land();
  else choose();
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

function heroClearance(l){
  // Short clearance from the silhouette, excluding weapons.
  const feet=l.y+53,half=l.roll?22:l.hero==='hedgehog'?24:19;
  const tall=l.roll?44:l.hero==='bunny'?74:l.hero==='owl'?55:52;
  return (x,y)=>Math.hypot(Math.max(0,Math.abs(x-l.x-19)-half),
    Math.max(0,feet-tall-y,y-feet));
}

const daisyOffsets=[-44,44,96];
const wingCycle=2*Math.PI;
const blendFlight=(a,b,t)=>a+(b-a)*t;
// The renderer and proximity check must use the same point on the wing path.
export function meadowPose(spot,p,actor=null,clock=actor?.elapsed??0){
  const {calm}=spot;
  const first=spot.x===233&&!!actor;
  const flight=first?actor.firstFlight:null;
  const from=flight?.from??0,to=flight?.to??2;
  const q=first?(flight?fraction(flight.age/flight.duration):0):p;
  const u=easeFraction(q),air=easeFraction(fraction(q*8))*easeFraction(fraction((1-q)*7));
  const lift=Math.sin(u*Math.PI),dir=first?Math.sign(to-from):spot.side;
  const beats=first?Math.round((flight?.duration??1.9)*5.25):Math.round((spot.duration||4)*4.7);
  const beat=wingCycle*(beats*q+.19*Math.sin(q*wingCycle*1.9)+.09*Math.sin(q*wingCycle*3.2));
  const phase=flight?.phase??spot.phase??.45;
  const flowers=daisyOffsets;
  let x=first?blendFlight(flowers[from],flowers[to],u):dir*(88*u-44);
  const perch=first?actor.platforms[0][1]-terrainY(actor.map,spot.x)-32:0;
  let y=first?blendFlight(from===2?perch-4:-29,to===2?perch-4:-29,u):-29;
  // Pass to the left of the log on the steep, short leg, in either direction.
  if(first&&from+to===3)x-=35*lift;
  const h=first?(flight?.height??53):(spot.height??65);
  x+=dir*lift*(calm?3:first?13:(spot.sway??17))*Math.sin(u*wingCycle*(spot.turns??1.12)+phase);
  y-=lift*(calm?.65:1)*(h+9*Math.sin(4*Math.PI*u+phase));
  y-=air*(calm?.45:1.55)*Math.sin(beat-1.25);
  const turnBack=first
    ?(flight&&flight.to!==1?1-2*easeFraction(fraction((flight.age-flight.duration-.35)/.7)):1)
    :1-2*easeFraction(fraction((q-.73)/.23));
  const yaw=dir*((1.34+.05*Math.sin(clock*1.6))*(1-air)*turnBack+
    air*(.6-.55*Math.sin(2*Math.PI*u+phase))*(first?1:1-2*easeFraction(fraction((q-.63)/.32))));
  const pose={x,y,u,air,beat,lift,phase,dir,q,first,perch,yaw};
  if(spot.escape)Object.assign(pose,spot.escape.pose);
  return pose;
}

function avoidHero(l,spot,dt){
  let escape=spot.escape;
  if(!escape&&Math.abs(l.x+19-spot.x)>190)return;
  const gap=heroClearance(l),floor=terrainY(l.map,spot.x);
  const p=spot.guest==='butterfly'?fraction(spot.age/spot.duration):0;
  const current=escape?.pose??meadowPose(spot,p,l);
  const x=spot.x+current.x,y=floor+current.y;
  const d=gap(x,y);
  const close=d<17||(d<39&&gap(x-l.vx*.085,y-l.vy*.065)<18);
  // Commit to the first wing strokes, then allow another dodge even on approach.
  if(close&&(!escape||escape.flower!=null||escape.age>.36)){
    const dir=Math.sign(x-l.x-19)||Math.sign(l.vx)||1;
    const high=spot.x===233;
    const belowLog=high&&current.y>l.platforms[0][1]-floor-30;
    const tx=clamp(current.x+dir*(64+Math.random()*30),-143,belowLog?70:137);
    const ty=Math.max(-239,current.y-76-Math.random()*23);
    escape=spot.escape={start:current,pose:current,age:0,duration:.56,tx,ty,dir,high};
  }
  if(!escape)return;
  const e=escape;
  e.age+=dt;
  const t=fraction(e.age/e.duration),landing=e.flower!=null;
  const u=landing?easeFraction(t):1-(1-t)**2;
  const arc=Math.sin(Math.PI*u),start=e.start;
  const turn=easeFraction(fraction(e.age/.22));
  const beat=start.beat+2*Math.PI*e.age*(landing?5.4:7.8);
  const air=landing?1-easeFraction(fraction((t-.8)/.2)):blendFlight(start.air,1,easeFraction(fraction(t*5)));
  const yaw=blendFlight(start.yaw,e.dir*(.78+.26*Math.sin(t*7)),turn);
  e.pose={
    x:blendFlight(start.x,e.tx,u)+arc*(e.dir*7*Math.sin(t*8)-(e.high&&landing?28:0)),
    y:blendFlight(start.y,e.ty,u)-arc*((landing?28:16)+2*Math.sin(beat)),
    yaw:landing?blendFlight(yaw,e.face*1.34,1-air):yaw,beat,air,lift:arc
  };
  if(e.high&&landing){
    // Steer around the exposed end of the first log while crossing its height.
    const top=l.platforms[0][1]-floor;
    const edge=l.platforms[0][0]-spot.x-16;
    const clear=easeFraction(fraction((top-12-e.pose.y)/18));
    e.pose.x=Math.min(e.pose.x,edge+95*clear);
  }
  if(t<1)return;
  if(!landing){
    // Favor clear perches away from the hero's projected path.
    let best=-Infinity;
    for(let i=0;i<(e.high?3:2);i++){
      const dx=daisyOffsets[i],dy=i===2?l.platforms[0][1]-floor-36:-29;
      const score=gap(spot.x+dx-l.vx*.16,floor+dy)-.14*Math.hypot(dx-e.tx,dy-e.ty);
      if(score>best){best=score;e.flower=i;e.goalX=dx;e.goalY=dy;}
    }
    e.start=e.pose;e.age=0;
    e.tx=e.goalX;e.ty=e.goalY;
    e.duration=.86+Math.hypot(e.tx-e.start.x,e.ty-e.start.y)/220;
    e.dir=Math.sign(e.tx-e.start.x)||1;
    e.face=e.high?(e.flower===0?-1:1):(e.flower===0?1:-1);
    return;
  }
  if(e.high){
    // Resume the normal circuit at the actual landing flower.
    const from=e.flower===0?1:0;
    l.firstFlight={from,to:e.flower,first:false,age:2,duration:2,rest:2.2};
  }else{
    spot.guest=null;spot.side=e.face;spot.wait=8+Math.random()*9;
  }
  spot.escape=null;
}

// Both lower daisies and the one on the log get a visit in each circuit.
export const rand=i=>{const z=Math.sin((i+1)*12.9898)*43758.5453;return z-Math.floor(z)};
const bends=new WeakMap();
export function flowerTouch(l,x,y){
 return brush(l,x,y,true,true);
}
export function brush(l,x,y,includeSnakes=true,flower=false){
 if(!l.map||!Number.isFinite(l.elapsed))return 0;
 let m=bends.get(l.map);if(!m)bends.set(l.map,m=new Map());
 const key=x+'_'+y+'_'+includeSnakes+'_'+flower;
 let p=m.get(key);
 if(!p){p={x,last:l.elapsed,stems:[{root:0,h:26,a:0,bend:0,flower,weight:.81,j:2}]};m.set(key,p)}
 if(p.last!==l.elapsed){touch(p,Math.min(.08,l.elapsed-p.last),l,y,includeSnakes);p.last=l.elapsed}
 return p.stems[0].bend;
}
export function touch(p,dt,l,floor,includeSnakes=true){
 const hedgehog=l.hero==='hedgehog',dx=l.vx,face=l.facing,y=floor-l.y-53;
 const stick=hedgehog&&l.swing>0&&Math.abs(l.x+19-p.x)<110?twig(l):[];
 for(const s of p.stems){
  const at=p.x+s.root,d=at-l.x-19,rootY=floor+(s.offset||0),height=rootY-l.y-53;
  const reach=s.h*Math.cos(s.a*.7);
  const width=hedgehog?(l.roll?34:27):20;
  const contact=easeFraction(fraction((width-Math.abs(d))/13))*easeFraction(fraction((reach-height)/8))*easeFraction(fraction((height+9)/8));
  if(contact>.001&&!s.dir)s.dir=dx&&y<5?Math.sign(dx):(Math.sign(d)||face);
  if(contact<=.001)s.dir=0;
  if(stick.some(([a,b])=>Math.abs(a-at)<10&&b>=rootY-reach-5&&b<=rootY+5)){
    s.until=l.elapsed+.09;s.push=Math.sign(d)||face;
  }
  let aim=s.until>l.elapsed?s.push*1.24:s.dir*contact*Math.min(1.22,s.weight*(hedgehog?(l.roll?2.3:1.55):1.1));
  for(const n of (includeSnakes&&l.snakes)||[]){
    if(!(n.hp>0||n.flee>0)||Math.abs(n.x-at)>42)continue;
    const dx=(at-n.x)*n.dir;
    const ground=n.onTrail?terrainY(l.map,at):n.surfaceY;
    if(Math.abs(rootY-ground)>5)continue;
    const press=easeFraction(fraction((dx+38)/18))*easeFraction(fraction((29-dx)/17));
    const bend=n.dir*press*s.weight*(n.state==='dash'?1.55:1.13);
    if(Math.abs(bend)>Math.abs(aim))aim=bend;
  }
  if(s.flower){
    // Damped spring with a small travel limit, even for a roll or a stick swipe.
    const target=.145*Math.tanh(2.4*aim),delta=s.bend-target,v=s.velocity||0;
    const decay=Math.exp(-6*dt),cs=Math.cos(8*dt),sn=Math.sin(8*dt)/8;
    s.bend=target+decay*(delta*cs+(v+6*delta)*sn);
    s.velocity=decay*(v*cs-(6*v+100*delta)*sn);
    continue;
  }
  if(aim===s.bend)continue;
  const tau=Math.abs(aim)>Math.abs(s.bend)?.03:.135+.03*rand(s.j);
  s.bend+=(aim-s.bend)*(-Math.expm1(-dt/tau));
 }
}

const meadowFive=[[579,25,-4],[642,32,2],[821,37,2],[935,24,3],[977,38,-3]]
export function meadowLayout(l){
 return l.patchLayout??=meadowFive.map(([x,h,a])=>[x+Math.round(Math.random()*10-5),h,a]).concat([[275,32,-4]])
}
export function meadowHead(l,i,t){
 const [x,h,a]=meadowLayout(l)[i],y=terrainY(l.map,x)
 const d=flowerTouch(l,x,y)+.036*Math.sin(t*1.85+i*2.7)
 return {x:x+a+h*Math.sin(d),y:y-h*Math.cos(d)}
}
// Ground flowers share their meadow's baseline. The opening log has its own.
function linkMeadows(l){
  const gardens=l.visits.filter(v=>v.place==='flowers');
  const perches=[];
  for(const garden of gardens){
    const y=terrainY(l.map,garden.x),first=garden.x===233;
    const start=perches.length;
    perches.push([garden.x-44,24,y],[garden.x+44,24,y]);
    if(first)perches.push([garden.x+96,32,l.platforms[0][1]]);
    const index=first?l.firstFlight?.to??0:garden.side===1?0:1;
    garden.flight={to:start+index,age:0,len:0,stay:first?.3:2.5,yaw:first?-1.28:garden.side*1.28};
    garden.guest=null;
  }
  l.meadows={perches,gardens};
}

function landing(l,i){
  if(!l.meadows){
    const head=meadowHead(l,i,l.elapsed);
    return {x:head.x,y:head.y-5};
  }
  const [x,h,floor]=l.meadows.perches[i],angle=flowerTouch(l,x,floor);
  return {x:x+h*Math.sin(angle),y:floor-h*Math.cos(angle)-(h===32?4:5)};
}

function meadowFlight(l,s,dt){
 const f=s.flight??={to:2,age:0,len:0,stay:2.4,yaw:1.28}
 const goal=landing(l,f.to)
 if(l.meadows||l.x>440||f.len||f.age>0)f.age+=dt
 const p=f.len?fraction(f.age/f.len):1,u=easeFraction(p),lift=Math.sin(u*Math.PI)
 const wave=(f.beat??0)+2*Math.PI*f.age*5.2
 const long=f.span>450
 const climb=long?easeFraction(fraction(p*4))*easeFraction(fraction((1-p)*4)):lift
 const air=blendFlight(f.air??0,1,easeFraction(fraction(p*6)))*easeFraction(fraction((1-p)*6))
 const travel=long?easeFraction(fraction((p-.12)/.76)):u
 let x=blendFlight(f.x??goal.x,goal.x,travel)+lift*3*Math.sin(wave*.23)
 const base=blendFlight(f.y??goal.y,goal.y,u)
 const height=(f.height??0)+4*Math.sin(wave*.24)
 let y
 if(l.meadows){
   // Long trips have a rising arc and a gently undulating cruising height.
   const altitude=176+(f.lane||0)+13*Math.sin(wave*.09)+4*Math.sin(wave*.24)
   y=long?blendFlight(base,altitude,climb):base-lift*height
   if(l.stage===1&&!long&&f.span&&Math.min(x,goal.x)<350&&Math.abs(goal.y-f.y)>60)x-=44*lift
 }else{
   const clearance=.29+.71*easeFraction(fraction((x-750)/65))
   y=base-lift*Math.min(base-310,height)*clearance
   // Leave room under the first log when flying to the solitary daisy.
   if(f.span&&Math.min(goal.x,f.x)<300){
     const under=easeFraction(fraction((x-275)/125))*easeFraction(fraction((558-x)/60))
     y=blendFlight(y,Math.max(y,l.platforms[0][1]+50),under)
   }
 }
 if(f.overHero){
   const above=easeFraction(fraction(p*4))*easeFraction(fraction((1-p)*4))
   y=blendFlight(y,Math.min(y,f.overHero),above)
 }
 f.pose={x,y,air,beat:wave,yaw:blendFlight(f.yaw,f.dir??1.28,easeFraction(fraction(p*3)))}
 // One encounter triggers one escape. Re-arm only after clearing the hero.
 const gap=heroClearance(l),distance=gap(x,y)
 if(distance>43)f.escaping=false
 const danger=distance<39&&f.age>.22&&(!f.escaping||p===1)
 if(f.age>=f.len+f.stay||danger){
   const layout=l.meadows?.perches??meadowLayout(l)
   const center=l.x+19,choices=[]
   // Reserve a destination as soon as the other butterfly takes off.
   const other=l.meadows?.gardens.find(g=>g!==s)?.flight
   for(let i=0;i<layout.length;i++){
     if(i===f.to||i===other?.to)continue
     const head=landing(l,i)
     if(gap(head.x,head.y)<=43||Math.abs(head.x-x)<=15)continue
     choices.push(i)
   }
   if(!choices.length)return
   const sameSide=choices.filter(i=>(layout[i][0]-center)*(x-center)>0)
   const safe=danger&&sameSide.length?sameSide:choices
   const visits=f.visits??=layout.map(()=>0)
   visits[f.to]=l.elapsed
   // Prefer nearby perches first, but let each butterfly visit every free flower.
   const score=i=>(l.elapsed-visits[i])*24-Math.abs(layout[i][0]-x)*(danger?.5:.15)+Math.random()*42
   let to=safe[0],best=score(to)
   for(const i of safe.slice(1)){
     const value=score(i)
     if(value>best){best=value;to=i}
   }
   const dx=layout[to][0]-x,span=Math.abs(dx)
   const crosses=(layout[to][0]-center)*(x-center)<0
   Object.assign(f,{to,x,y,span,overHero:crosses?l.y-58:null,lane:l.meadows?.gardens[0]===s?-24:24,
     age:0,escaping:danger,beat:wave,air,yaw:f.pose.yaw,dir:Math.sign(dx)*1.28,
     len:(danger?.54:.92)+span/(span>450?210:158),stay:1.1+Math.random()*1.65,height:20+Math.random()*12})
 }
}
function visitDaisies(level,dt){
  const flight=level.firstFlight??={from:0,to:2,age:0,duration:1.9,rest:2,first:true,phase:.45,height:53};
  flight.age+=dt;
  if(flight.age<flight.duration+flight.rest)return;
  if(level.x>440||flight.to===0){
    linkMeadows(level);
    return;
  }
  flight.age-=flight.duration+flight.rest;
  flight.first=false;
  const {from,to}=flight;
  flight.from=to;
  flight.to=to===0?(Math.random()<.5?1:2):3-from-to;
  const high=to===2||flight.to===2;
  flight.duration=(high?1.9:1.55)+Math.random()*.55;
  flight.rest=1.8+Math.random()*.9;
  flight.phase=Math.random()*Math.PI*2;
  flight.height=(high?46:32)+Math.random()*15;
}

function simulateLevel(level,input,dt,config) {
  const hero=config.heroes[level.hero], map=level.map;
  if(level.stage===1){
    const opening=level.visits.find(s=>s.x===233);
    if(!level.meadows&&!opening?.escape&&(input.right||level.x>105||level.firstFlight))visitDaisies(level,dt);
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
  if(!level.meadows&&(level.stage===2||(level.stage===1&&level.checkpointReached&&!level.firstFlight)))linkMeadows(level);
  for(const spot of level.visits){
    if(spot.place==='flowers'&&level.meadows)meadowFlight(level,spot,dt);
    else if(spot.place==='daisies'&&level.camera<1320)meadowFlight(level,spot,dt);else if(spot.place==='flowers')avoidHero(level,spot,dt);
  }
  advanceVisits(level,dt);
  level.elapsed+=dt; level.cooldown=Math.max(0,level.cooldown-dt);
  if(level.difficulty==='medium'){
    if(level.cooldown<1e-8)level.cooldown=0;
    level.jumpWait=Math.max(0,(level.jumpWait||0)-dt);
    if(level.jumpWait<1e-8)level.jumpWait=0;
  }
  level.swing=Math.max(0,level.swing-dt); level.invincible=Math.max(0,level.invincible-dt);
  const easy=level.difficulty==='easy';
  level.coyote=level.grounded?(easy?0.17:0.1):Math.max(0,level.coyote-dt);
  level.jumpBuffer=Math.max(0,level.jumpBuffer-dt);
  level.vx=((input.right?1:0)-(input.left?1:0))*hero.speed;
  if(level.biteAt!=null && level.grounded && !level.jumpBuffer && level.roll<=0)
    level.vx*=clamp((level.elapsed-level.biteAt-.28)/dt,0,1);
  if(level.vx && level.roll<=0) level.facing=Math.sign(level.vx);
  if(level.roll>0){level.vx=level.facing*480;level.roll=Math.max(0,level.roll-dt);}
  if(level.jumpBuffer>0 && level.coyote>0 && (easy||(!level.jumpWait&&!level.waterReturn))) {
    if(!easy)level.jumpWait=actionTimes(level.hero).jump;
    level.jumpAt=level.elapsed;
    level.vy=-hero.jump*(easy?1.1:1);level.grounded=false;level.coyote=0;level.jumpBuffer=0;}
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
  // Stop forward travel only. Jumping, attacks and retreat remain available.
  const design=passages[level.passage],limit=map.goal-design.stop;
  if(level.stag.opening<design.release&&level.vx>0&&level.x<=limit){
    level.vx=Math.min(level.vx,(limit-level.x)/(dt||1));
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
    // Outside its own patrol, don't join a nearby ground snake already engaging the hero.
    const outside=center<snake.patrolLeft||center>snake.patrolRight;
    const busy=snake.kind==='red'&&outside&&level.snakes.some(other=>
      other!==snake&&other.onTrail&&other.hp>0&&Math.abs(other.x-center)<120&&
      Math.abs(other.surfaceY-level.y-PLAYER_HEIGHT)<55);
    const onSlope=snake.kind==='purple'&&snake.onTrail&&level.grounded&&pit<0&&
      Math.abs(level.y+PLAYER_HEIGHT-terrainY(map,center))<1&&Math.abs(snake.surfaceY-level.y-PLAYER_HEIGHT)>23;
    stepSnake(snake,level.x+19,dt,level.elapsed,map.width,level.y+PLAYER_HEIGHT,!busy,onSlope);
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
      if(damage>0)hurt(level,damage,config,snake);
      if(bites){snake.biteUsed=true;recoverSnake(snake);}
    }
  }

  for(const shot of level.projectiles) {
    // Include the spout on the first frame so water reaches overlapping snakes.
    const previousX=shot.startX??shot.x,travelTime=Math.min(dt,Math.max(0,shot.life));
    if(shot.startX!=null)shot.startX=null;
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
  if(!level.checkpointReached && Math.max(center,level.x+PLAYER_WIDTH/2)>=map.checkpoint){
    level.checkpointReached=true;
    level.flowerStart=level.elapsed;level.flowerTime=0;
    level.checkpoint=map.checkpoint;
  }
  if(map.second && level.checkpoint<map.second && level.x+PLAYER_WIDTH/2>=map.second){
    level.checkpoint=map.second;
    level.flowerStart=level.elapsed;level.flowerTime=0;
  }
  const cameraTarget=clamp(level.x-280,0,map.width-960);
  level.camera+=(cameraTarget-level.camera)*(1-Math.exp(-dt*9));
  if(level.passage==='stag')advanceStag(level,dt);
  else advancePassage(level,dt,design);
  level.goalLocked=level.x>=limit&&level.snakes.some(snake=>snake.hp>0);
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
    spot.landed=false;
    if(spot.escape||!spot.guest)continue;
    spot.age+=dt;
    if(spot.age>=spot.duration){
      if(spot.guest==='butterfly')spot.side*=-1;
      spot.guest=null;
      spot.wait=8+random()*9;
      spot.landed=true;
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
    if(spot.flight||spot.place==='daisies'||spot.landed||spot.escape||spot.guest||spot.x<level.camera+30||spot.x>level.camera+930)continue;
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
  // Leaves carry sustained pressure. Each background stem gets one light tap per crossing.
  const stems=l.reedStems??=reedBanks.map(()=>[0,1,2].map(()=>({angle:0,speed:0,snake:false,hero:false})));
  for(const [bank,x] of reedBanks.entries()){
    const floor=terrainY(l.map,x);
    for(let i=0;i<3;i++){
      const root=x+8*(i-1);
      let pressure=0;
      for(const n of l.snakes){
        if(!(n.hp>0||n.flee>0)||Math.abs(n.surfaceY-floor)>39)continue;
        // Measure the head and tail separately. Only the body stretches during a dash.
        const along=(root-n.x)*n.dir/(n.state==='dash'?1.16:1);
        const reach=along>0?36:40;
        if(Math.abs(along)>=reach)continue;
        const height=1-.32*(n.state==='recover'?0:n.duck||0);
        const overlap=easeFraction(fraction((reach-Math.abs(along))/(reach-30)))*easeFraction(fraction((39-Math.abs(n.surfaceY-floor))/16));
        pressure=Math.max(pressure,height*overlap);
      }
      const stem=stems[bank][i],dx=root-l.x-19,above=floor-l.y-53;
      const hero=Math.abs(dx)<(stem.hero?27:21)&&above>=-9&&above<(stem.hero?76:65);
      const snake=pressure>(stem.snake?.04:.18);
      const toward=bank===0?1:-1;
      if(hero&&!stem.hero)stem.speed+=2.05*(Math.sign(l.vx)||Math.sign(dx)||toward);
      else if(snake&&!stem.snake)stem.speed+=toward*1.95*pressure**.25;
      stem.hero=hero;stem.snake=snake;
      if(stem.speed||stem.angle){
        const w=8.5+i*.62,k=5.6,decay=Math.exp(-k*dt);
        const a=stem.angle,v=Math.max(-2.4,Math.min(2.4,stem.speed)),cs=Math.cos(w*dt),sn=Math.sin(w*dt)/w;
        stem.angle=decay*(a*cs+(v+k*a)*sn);
        stem.speed=decay*(v*cs-(k*v+(k*k+w*w)*a)*sn);
        if(Math.abs(stem.angle)<.00015&&Math.abs(stem.speed)<.002)stem.angle=stem.speed=0;
      }
      const old=banks[bank][i];
      if(old===pressure)continue;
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
  const gap=heroClearance(l);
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

// One crossing at any altitude. The renderer never advances simulation time.
export function flowerFrame(l,dt){
  if(l.flowerStart==null)return;
  const distance=l.x+PLAYER_WIDTH/2-l.checkpoint;
  const phase=l.flowerTime??0;
  // At rest use the reference clock. While moving, fit the same phases into the visible span.
  const rate=Math.max(1,Math.min(6,1+(distance/79-phase)*8));
  l.flowerTime=Math.min(7,phase+dt*rate);
}
