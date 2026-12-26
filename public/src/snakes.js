// Enemy movement is independent of sprite animation and projectile timing.
export const SNAKE_TYPES = {
  green: {health:30,speed:30,patrolRadius:60,contactDamage:6},
  yellow: {health:70,speed:30,chaseSpeed:105,noticeRange:320,patrolRadius:60,contactDamage:8,duckPeriod:2.5,standingTime:0.65},
  red: {health:64,speed:26,chaseSpeed:125,noticeRange:330,biteRange:110,patrolRadius:55,contactDamage:0,windup:0.65,dashSpeed:430,dashTime:0.42,recoveryTime:1.6,biteDamage:14},
  purple: {health:55,speed:24,chaseSpeed:95,noticeRange:330,patrolRadius:55,contactDamage:6,range:135,spitWindup:0.32,spitCooldown:1.5,recoveryTime:0.45,poisonDamage:8}
};
const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
function surfaceLimits(snake,width){return [Math.max(35,(snake.surfaceLeft||0)+26),Math.min(width-35,(snake.surfaceRight??width)-26)];}
export function constrainSnakeX(snake,x,width){const [left,right]=surfaceLimits(snake,width);return limit(x,left,right);}

export function createSnake(x,index,map,spawn={}) {
  const kind=spawn.kind||(map.purpleSnakes||[]).includes(x)&&'purple'||(map.redSnakes||[]).includes(x)&&'red'||(map.yellowSnakes||[]).includes(x)&&'yellow'||'green';
  const stats={...SNAKE_TYPES[kind],...map.snakeTypes?.[kind]};
  const platform=Number.isInteger(spawn.platform)?map.platforms[spawn.platform]:null;
  const surfaceY=platform?platform[1]:map.ground;
  return {id:`${kind}:${platform?spawn.platform:'ground'}:${x}`,x,home:x,y:surfaceY-23,surfaceY,
    surfaceLeft:platform?platform[0]:0,surfaceRight:platform?platform[0]+platform[2]:map.width,
    kind,stats,hp:stats.health,maxHp:stats.health,dir:index%2?1:-1,flash:0,
    duckOffset:index*.53,duck:0,crouching:false,state:'patrol',stateTime:0,biteUsed:false,spitClock:0,fire:false};
}

// Reflect movement rather than repeatedly reversing while outside a boundary.
export function patrolSnake(snake,dt,width,speed,radius) {
  const [surfaceLeft,surfaceRight]=surfaceLimits(snake,width);
  // A snake can pursue beyond its patrol, then walk back without snapping.
  const west=Math.max(surfaceLeft,(snake.patrolLeft??0)+26);
  const east=Math.min(surfaceRight,(snake.patrolRight??width)-26);
  if(snake.patrolLeft!=null||snake.patrolRight!=null){
    snake.home=limit(snake.home,west,east);
    if(snake.x<west||snake.x>east){
      const target=limit(snake.x,west,east);
      snake.dir=Math.sign(target-snake.x);
      snake.x+=snake.dir*Math.min(speed*dt,Math.abs(target-snake.x));
      return;
    }
  }
  const left=Math.max(west,snake.home-radius),right=Math.min(east,snake.home+radius),span=right-left;
  if(span<=0){snake.x=constrainSnakeX(snake,snake.home,width);return;}
  const offset=limit(snake.x,left,right)-left;
  let phase=snake.dir>0?offset:2*span-offset;
  phase=((phase+speed*dt)%(2*span)+2*span)%(2*span);
  snake.x=left+(phase<=span?phase:2*span-phase);snake.dir=phase<span?1:-1;
}
function chaseSnake(snake,playerX,dt,width,speed,stop=24){
  const distance=playerX-snake.x;
  if(Math.abs(distance)>stop){snake.dir=Math.sign(distance);snake.x=constrainSnakeX(snake,snake.x+snake.dir*Math.min(speed*dt,Math.abs(distance)-stop),width);}
}
export function recoverSnake(snake){snake.state='recover';snake.stateTime=0;snake.crouching=false;snake.home=snake.x;}

export function stepSnake(snake,playerX,dt,elapsed,width,playerFeet=snake.surfaceY??snake.y+23,canPursue=true,onSlope=false) {
  if(!Number.isFinite(dt)||dt<=0||snake.hp<=0)return;
  const kind=snake.kind||'green',stats=snake.stats||SNAKE_TYPES[kind];
  const sees=canPursue&&kind!=='green'&&Math.abs(playerX-snake.x)<=stats.noticeRange&&Math.abs(playerFeet-(snake.surfaceY??snake.y+23))<85;
  snake.stateTime=(snake.stateTime||0)+dt;snake.flash=Math.max(0,(snake.flash||0)-dt);
  if(kind==='red'){
    snake.state||='patrol';
    if(snake.state==='patrol'||snake.state==='chase'){
      if(sees){
        if(Math.abs(playerX-snake.x)<=stats.biteRange){snake.state='windup';snake.stateTime=0;snake.biteUsed=false;snake.dir=playerX>=snake.x?1:-1;}
        else{snake.state='chase';chaseSnake(snake,playerX,dt,width,stats.chaseSpeed,stats.biteRange-2);}
      }else{if(snake.state==='chase')snake.home=snake.x;snake.state='patrol';patrolSnake(snake,dt,width,stats.speed,stats.patrolRadius);}
    }else if(snake.state==='windup'){
      if(snake.stateTime>=stats.windup){snake.state='dash';snake.stateTime=0;}
    }else if(snake.state==='dash'){
      const [left,right]=surfaceLimits(snake,width);
      snake.x=constrainSnakeX(snake,snake.x+snake.dir*stats.dashSpeed*dt,width);
      if(snake.stateTime>=stats.dashTime||snake.x===left||snake.x===right)recoverSnake(snake);
    }else if(snake.state==='recover'&&snake.stateTime>=stats.recoveryTime){snake.state='patrol';snake.stateTime=0;}
    snake.crouching=snake.state==='windup'||snake.state==='dash';
  }else if(kind==='purple'){
    snake.spitClock=Math.max(0,(snake.spitClock||0)-dt);
    if(snake.state==='spit'){
      if(snake.stateTime>=stats.spitWindup){snake.fire=true;snake.spitClock=stats.spitCooldown;recoverSnake(snake);}
    }else if(snake.state==='recover'){
      if(snake.stateTime>=stats.recoveryTime){snake.state='patrol';snake.stateTime=0;}
    }else if(sees){
      snake.dir=playerX>=snake.x?1:-1;
      // A horizontal shot from the lower bank would pass under the hero's feet.
      const stop=onSlope?Math.min(65,stats.range-12):stats.range-12;
      if(Math.abs(playerX-snake.x)>stop){snake.state='chase';chaseSnake(snake,playerX,dt,width,stats.chaseSpeed,stop);}
      else if(snake.spitClock<=0){snake.state='spit';snake.stateTime=0;}
    }else{if(snake.state==='chase')snake.home=snake.x;snake.state='patrol';patrolSnake(snake,dt,width,stats.speed,stats.patrolRadius);}
    snake.crouching=snake.state==='spit';
  }else{
    snake.crouching=kind==='yellow'&&(elapsed+(snake.duckOffset||0))%stats.duckPeriod>=stats.standingTime;
    if(sees){snake.state='chase';chaseSnake(snake,playerX,dt,width,stats.chaseSpeed*(snake.crouching?.75:1));}
    else{if(snake.state==='chase')snake.home=snake.x;snake.state='patrol';patrolSnake(snake,dt,width,snake.crouching?10:stats.speed,stats.patrolRadius);}
  }
  snake.duck=limit((snake.duck||0)+(snake.crouching?1:-1)*dt*10,0,1);
}
export function snakeBounds(snake,ground){const floor=snake.surfaceY??ground;return {left:snake.x-26,right:snake.x+26,top:floor-(snake.duck>.65?10:28),bottom:floor};}
