import {bossPathView} from './entrance.js';
const TAU=Math.PI*2;
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function path(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function line(c,points,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function rounded(c,x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
export function drawHero(c,type,x,y,scale=1,face=1,time=0,active=false,pose={}){
  c.save();c.translate(x,y);c.scale(scale*face,scale);
  const bob=active?Math.sin(time*16)*2:Math.sin(time*2)*1.3;
  ellipse(c,0,1,25,5,'#072e3255');c.translate(0,bob);
  if(type==='bunny'){
    ellipse(c,-11,-65,8,24,'#edede0');ellipse(c,8,-68,8,25,'#edede0');
    ellipse(c,-11,-66,3,16,'#e5a59e');ellipse(c,8,-69,3,17,'#e5a59e');
    ellipse(c,-21,-19,10,10,'#f8f6df');ellipse(c,0,-22,19,24,'#d7e5d6');
    ellipse(c,-10,-2,12,6,'#eff0d9');ellipse(c,12,-2,12,6,'#eff0d9');
    ellipse(c,0,-48,23,21,'#f5f2df');ellipse(c,9,-42,15,12,'#fff8e4');
    ellipse(c,12,-53,3.8,5.2,'#163b38');ellipse(c,13,-55,1.3,1.8,'#fff');
    ellipse(c,23,-43,3.5,2.7,'#cc8c86');ellipse(c,14,-38,5,3,'#efc1ad');
    rounded(c,-17,-32,34,8,4,'#47a38d');path(c,[[-14,-28],[-28,-19],[-14,-21]],'#47a38d');
    // The little watering can is visible even between attacks.
    c.save();c.translate(22,-21);c.rotate((pose.attack||0)*.35);
    c.strokeStyle='#4b8c91';c.lineWidth=4;c.beginPath();c.arc(-6,-3,10,Math.PI*.35,Math.PI*1.65);c.stroke();
    rounded(c,-6,-10,23,19,6,'#79bfc0');rounded(c,-4,-10,20,5,3,'#b4e1d5');
    path(c,[[13,-3],[31,-12],[34,-7],[15,5]],'#79bfc0');ellipse(c,34,-10,4,8,'#508f9c');
    line(c,[[32,-13],[35,-13]],'#ceeef1',1.5);line(c,[[33,-9],[36,-9]],'#ceeef1',1.5);
    c.restore();ellipse(c,16,-19,7,5,'#f6f1dc');
  } else if(type==='hedgehog'){
    for(let i=0;i<10;i++){let a=Math.PI+(i/9)*Math.PI;const xx=Math.cos(a),yy=Math.sin(a);path(c,[[xx*22,-25+yy*22],[xx*37,-25+yy*37],[Math.cos(a+.35)*24,-25+Math.sin(a+.35)*24]],i%2?'#553c36':'#795343');}
    ellipse(c,-3,-23,27,26,'#7d5745');ellipse(c,9,-26,20,20,'#dfba85');
    ellipse(c,-12,0,10,6,'#c89f75');ellipse(c,15,0,10,6,'#c89f75');
    ellipse(c,24,-25,11,8,'#e7c793');ellipse(c,33,-27,4,4,'#243b32');
    ellipse(c,13,-35,3.7,4.7,'#203c31');ellipse(c,14,-37,1,1.5,'white');
    path(c,[[-23,-24],[-5,-29],[2,-16],[-6,0],[-22,-7]],'#77a98b');
    line(c,[[-15,-21],[-9,-9]],'#d6dfad',3);line(c,[[-18,-14],[-7,-17]],'#d6dfad',3);
    // A real wooden branch, held in the front paw, with a readable swing.
    c.save();c.translate(25,-21);c.rotate(-.35+(pose.spin!==undefined?pose.spin*TAU:(pose.attack||0)*1.5));
    line(c,[[0,24],[0,-39]],'#705543',8);line(c,[[-1,22],[-1,-37]],'#c79968',4);
    line(c,[[0,-22],[12,-34]],'#9e754e',5);ellipse(c,12,-35,7,4,'#a8c58a');
    ellipse(c,0,8,7,6,'#e7c793');c.restore();
  }else{
    ellipse(c,0,-28,25,31,'#8277ac');path(c,[[-22,-45],[-24,-68],[-5,-53]],'#70669c');path(c,[[9,-54],[26,-68],[23,-43]],'#70669c');
    ellipse(c,0,-23,16,24,'#e4d9c0');ellipse(c,-17,-22,10,21,'#696b96');ellipse(c,21,-24,8,21,'#696b96');
    ellipse(c,-9,-45,12,13,'#eee9d6');ellipse(c,12,-45,12,13,'#eee9d6');
    ellipse(c,-7,-45,5,6,'#253c45');ellipse(c,13,-45,5,6,'#253c45');
    ellipse(c,-6,-47,1.5,2,'#fff');ellipse(c,14,-47,1.5,2,'#fff');
    path(c,[[0,-42],[8,-42],[4,-34]],'#e4b85d');
    line(c,[[-10,-6],[-10,1],[-16,2]],'#d8b36b',3);line(c,[[11,-6],[11,1],[17,2]],'#d8b36b',3);
    for(let i=0;i<3;i++)path(c,[[-6+i*6,-22],[-2+i*6,-22],[-4+i*6,-17]],'#bbaa99');
    if(pose.attack){c.save();c.translate(18,-30);c.rotate(-pose.attack*1.4);ellipse(c,5,-10,10,23,'#8277ac');c.restore();}
  }
  c.restore();
}
// Stable shapes in world space, including when a tree leaves and re-enters view.
function tree(c,x,base,scale,color,foliage,seed=0,detail=true){
  c.save();c.translate(x,base);c.scale(scale,scale);
  const tilt=Math.sin(seed*3.7)*25, crown=-272+Math.cos(seed*2.7)*33;
  const wide=1+.17*Math.sin(seed*4.3);
  c.save();c.scale(wide,1);
  c.fillStyle=color;c.beginPath();c.moveTo(-44,2);
  c.bezierCurveTo(-9,-12,-23,-94,tilt-10,crown);
  c.lineTo(tilt+13,crown);c.bezierCurveTo(tilt+9,-155,10,-16,48,1);c.fill();
  for(const side of [-1,1]){
    const y=crown+64+side*19;
    path(c,[[tilt*.6-6*side,y+42],[tilt+side*49,y-9],[tilt+side*69,y-52],[tilt+side*38,y-17],[tilt*.7,y+13]],color);
  }
  if(detail){
    line(c,[[12,-19],[8,-54],[tilt*.55+7,-125]],'#fbe5a733',4);
    line(c,[[-21,-8],[-12,-31],[-10,-61]],'#26494333',4);
    ellipse(c,tilt*.4-3,-110,5,10,'#23494140');
    ellipse(c,tilt*.4-2,-108,3,6,'#ffe9b528');
  }
  c.translate(tilt,crown);
  for(const [dx,dy,rx,ry] of [[-56,2,53,44],[45,-4,63,53],[0,9,65,56],[1,-42,70,53]]){
    ellipse(c,dx,dy,rx,ry,foliage);
  }
  if(detail){
    ellipse(c,-39,-21,56,40,'#d4df8c30');
    ellipse(c,19,-49,55,37,'#f9df8733');
    ellipse(c,61,-14,40,30,'#d8dc7a24');
    for(let i=0;i<9;i++){
      const lx=72*Math.sin(i*7.7+seed),ly=-31+Math.cos(i*3.9+seed)*32;
      c.save();c.translate(lx,ly);c.rotate(Math.sin(i+seed)*.8);
      ellipse(c,0,0,6,2.7,'#fff6bd49');c.restore();
    }
  }
  c.restore();c.restore();
}
export function parallaxTrees(camera,layer){
  const offset=camera*(.08+layer*.09),first=Math.floor(offset/240)-1;
  return Array.from({length:7},(_,n)=>{const index=first+n;return {index,x:index*240-offset+Math.sin(index*12)*40};});
}
export function background(c,camera=0,time=0,cameraY=0){
  const g=c.createLinearGradient(0,0,0,540);g.addColorStop(0,'#709da4');g.addColorStop(.55,'#bdd4b7');g.addColorStop(1,'#92b29a');c.fillStyle=g;c.fillRect(0,0,960,540);
  const light=c.createRadialGradient(660,95,10,660,95,350);light.addColorStop(0,'#ffecb3aa');light.addColorStop(1,'#ffe9b800');c.fillStyle=light;c.fillRect(0,0,960,540);
  ellipse(c,660-camera*.025,94-cameraY*.08,34,34,'#fff0c3');
  for(let layer=0;layer<3;layer++){
    for(const {x,index} of parallaxTrees(camera,layer)){
      const seed=index*13+layer*7;
      const tx=x+[70,-65,0][layer];
      if(tx < -180 || tx > 1140)continue;
      const size=.61+layer*.21+.10*Math.sin(seed*1.9);
      tree(c,tx,448-cameraY,size,['#a1bdaf','#86aa96','#587f71'][layer],
        layer===2?['#628e76','#71997a','#588975'][Math.abs(index)%3]:['#b1c8ad','#95b596'][layer],seed,layer===2);
    }
  }
  const sunX=660-camera*.025;
  const rays=c.createLinearGradient(0,40,0,424-cameraY);
  rays.addColorStop(0,'#fff3b900');rays.addColorStop(.4,'#fff3bd30');rays.addColorStop(1,'#fff9ce00');
  for(const [offset,width] of [[-85,24],[0,62],[92,12]]){
    const x=sunX+offset;
    path(c,[[x,30],[x+width,30],[x+width-165,442-cameraY],[x-235,442-cameraY]],rays);
  }
  const fog=c.createLinearGradient(0,175-cameraY,0,446-cameraY);
  fog.addColorStop(0,'#f5ecc800');fog.addColorStop(.8,'#e7ebc44d');fog.addColorStop(1,'#9cc09866');
  c.fillStyle=fog;c.fillRect(0,175-cameraY,960,271);
  for(let i=0;i<22;i++){
    const x=((i*127-camera*.3+time*(i%2?7:-5))%1100+1100)%1100-70;const y=180+(i*53)%240+Math.sin(time+i)*13-cameraY*.25;
    ellipse(c,x,y,1.8,1.8,'#e7f2ad99');
  }
}
function ground(c,x,y,w,depth=100){
  if(depth===27){
    // The top edge matches the collision surface exactly.
    rounded(c,x,y+3,w,25,11,'#664e44');
    rounded(c,x+3,y+6,w-10,16,7,'#987456');
    for(let i=12;i<w-40;i+=37){
      line(c,[[x+i,y+18],[x+i+8,y+16],[x+i+22,y+17]],'#725641',2);
      line(c,[[x+i+4,y+22],[x+i+16,y+21]],'#b69066',1.5);
    }
    ellipse(c,x+w-10,y+16,9,11,'#be9063');
    ellipse(c,x+w-10,y+16,5.5,7,'#896349');
    ellipse(c,x+w-10,y+16,3.5,5,'#deb27c');
    rounded(c,x,y,w,10,5,'#668b53');
    for(let i=10;i<w-9;i+=19)ellipse(c,x+i,y+7,10,5+3*Math.sin(i+x),'#779e59');
    rounded(c,x,y,w,5,3,'#c7da83');
    for(let i=17;i<w-12;i+=43)line(c,[[x+i-5,y-3],[x+i,y+2],[x+i+3,y-5]],'#a6c970',2);
    return;
  }
  const soil=c.createLinearGradient(0,y,0,y+depth);
  soil.addColorStop(0,'#496853');soil.addColorStop(1,'#243f39');
  c.fillStyle=soil;c.fillRect(x,y,w,depth);
  rounded(c,x,y,w,16,8,'#719c60');
  for(let i=15;i<w;i+=30)ellipse(c,x+i,y+13,17,5+3*Math.sin(i),'#719c60');
  rounded(c,x,y,w,5,3,'#bcd581');
  for(let i=10;i<w;i+=31)line(c,[[x+i-4,y-4],[x+i,y+2],[x+i+5,y-6]],'#9cbd77',2);
  for(let i=17;i<w;i+=69)ellipse(c,x+i,y+35+(i%33),5,3,'#58735a');
}
export function drawSnake(c,x,y,time=0,red=false,scale=1,face=-1,flash=false,pose={}){
  const windup=pose.level&&(pose.state==='windup'||pose.state==='spit');
  const dashing=pose.level&&pose.state==='dash';
  const recovering=pose.level&&pose.state==='recover';
  const crouch=Math.max(0,Math.min(1,pose.crouch||0));
  const squash=(1-crouch*.62)*(windup?.9:1);
  c.save();c.translate(x,y+14*scale*(1-squash));c.scale(scale*face*(dashing?1.16:1),scale*squash);
  ellipse(c,0,14,32,5,'#0c2e3055');
  if(dashing){
    // Soft trailing streaks make a quick lunge legible without harsh effects.
    for(let i=0;i<3;i++)line(c,[[-66-i*7,-15+i*11],[-40-i*4,-15+i*11]],i%2?'#e7d8b9b3':'#dce8c8a6',3);
  }
  const body=flash?'#fff5cd':red?'#c96362':pose.purple?'#aa8ac2':pose.yellow?'#ddc36e':recovering?'#80ad77':'#6d9a64';
  const edge=red?'#8f3847':pose.purple?'#79628f':pose.yellow?'#a78e47':'#3e7353';
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=edge;c.lineWidth=21;c.beginPath();c.moveTo(-25,7);c.bezierCurveTo(-6,-12,5,19,18,3);c.bezierCurveTo(30,-8,14,-8,15,-18);c.stroke();
  c.strokeStyle=body;c.lineWidth=15;c.stroke();ellipse(c,18,-20,15,12,body);
  ellipse(c,24,-23,3.3,recovering?3:4,'#f8eab9');ellipse(c,25,-23,1.4,recovering?2.3:3,'#203d36');
  if(windup)line(c,[[19,-29],[26,-27]],edge,1.8);
  if(dashing||pose.state==='spit'){
    // A round, open mouth rather than fangs: the dash reads as a bite.
    ellipse(c,30,-15,7,5,'#8e5853');ellipse(c,31,-13,4,1.7,'#e2a99a');
    line(c,[[29,-9],[35,-10]],body,3);
  }else if(recovering){
    line(c,[[28,-14],[33,-12],[37,-14]],'#477957',1.8);
    ellipse(c,-7,-37,2,2,'#d7e7bd');ellipse(c,-14,-32,1.4,1.4,'#d7e7bd');
  }else line(c,[[29,-14],[39,-12],[44,-16]],'#da8f89',1.8);
  // The crown belongs to the boss; ordinary red snakes remain distinct.
  if(red&&!pose.level){path(c,[[7,-32],[8,-44],[17,-38],[24,-48],[29,-34]],'#dbba69');}
  c.restore();
}
export function drawLevel(c,level,config,time,options={}){
  const worldWidth=options.worldWidth||config.level.width;
  background(c,level.camera,time,options.cameraY||0);c.save();c.translate(-level.camera,-(options.cameraY||0));
  ground(c,0,config.level.ground,worldWidth,110);
  for(const [x,y,w]of config.level.platforms)ground(c,x,y,w,27);
  for(let x=50;x<worldWidth;x+=190){
    const y=config.level.ground;
    line(c,[[x,y],[x-8,y-24],[x,y-12],[x+10,y-29]],'#619a70',3);
    ellipse(c,x+22,y-6,9,4,'#c6a37a');ellipse(c,x+22,y-10,13,5,'#c67e63');
  }
  // Midway lantern marks the saved checkpoint.
  const checkpoint=config.level.checkpoint;
  line(c,[[checkpoint,446],[checkpoint,363],[checkpoint+27,363]],'#d6bd84',5);
  rounded(c,checkpoint+15,367,24,30,6,level.checkpointReached?'#ffde8c':'#9db5a0');
  for(const b of level.berries)if(!b.taken){const yy=b.y+Math.sin(time*3+b.x)*3;ellipse(c,b.x,yy,13,13,'#d89597');ellipse(c,b.x-3,yy-3,4,4,'#f5c2ad');path(c,[[b.x-4,yy-11],[b.x-9,yy-20],[b.x+4,yy-16],[b.x+8,yy-20],[b.x+7,yy-10]],'#b2c88b');}
  // Portal to the boss: a living tree arch with a warm heart.
  const goal=config.level.goal;
  c.save();c.translate(goal,446);
  const glow=c.createRadialGradient(0,-85,8,0,-85,100);glow.addColorStop(0,'#f5dfa56b');glow.addColorStop(1,'#f5dfa500');c.fillStyle=glow;c.fillRect(-120,-200,240,200);
  c.strokeStyle='#654f3f';c.lineWidth=25;c.beginPath();c.ellipse(0,-65,49,74,0,Math.PI,TAU);c.stroke();
  for(let i=0;i<7;i++)ellipse(c,Math.cos(i*.5+3.1)*57,-67+Math.sin(i*.5+3.1)*73,26,17,'#70966c');
  c.font='600 17px system-ui';c.fillStyle='#fff0c4';c.textAlign='center';c.fillText('Старий дуб',0,-169);c.fillText(level.snakes.some(snake=>snake.hp>0)?'Змії ще в лісі':'Друзі разом',0,-146);c.restore();
  for(const snake of level.snakes)if(snake.hp>0||snake.flee>0){
    const recovering=snake.kind==='red'&&snake.state==='recover';
    const red=snake.kind==='red'&&!recovering;
    const crouch=recovering?0:snake.duck||0;
    c.globalAlpha=snake.hp>0?1:Math.min(1,snake.flee);
    drawSnake(c,snake.x,snake.y+9-(snake.hp<=0?Math.abs(Math.sin(time*16))*12:0),time,red,1,snake.dir,snake.flash>0,
      {level:true,yellow:snake.kind==='yellow',purple:snake.kind==='purple',crouch,state:snake.state,stateTime:snake.stateTime});
    c.globalAlpha=1;
    if(snake.hp<=0){c.fillStyle='#ffedb5';c.font='20px system-ui';c.fillText('✦',snake.x-15,snake.y-30);}
    const maxHp=snake.maxHp||52;
    if(snake.hp>0&&snake.hp<maxHp){
      const barY=snake.y-39+crouch*15;
      rounded(c,snake.x-22,barY,44,5,2,'#23483d');
      rounded(c,snake.x-22,barY,44*Math.max(0,Math.min(1,snake.hp/maxHp)),5,2,red?'#dfa998':recovering?'#c0df9e':'#f2cd88');
    }
  }
  for(const p of level.projectiles){
    if(p.kind==='water'){
      line(c,[[p.x-p.dir*40,p.y+3],[p.x-p.dir*17,p.y-2],[p.x,p.y]],'#a1dcebc9',7);
      for(let i=0;i<4;i++)ellipse(c,p.x-p.dir*i*11,p.y+Math.sin(time*18+i)*4,5-i*.5,3,'#d4f4f4');
    }else feather(c,p.x,p.y,p.dir);
  }
  for(const shot of level.enemyProjectiles||[]){ellipse(c,shot.x,shot.y,8,6,'#ab83c3');ellipse(c,shot.x-shot.dir*8,shot.y-2,5,4,'#d7c6e7');}
  if(!options.hideHero){
  if(level.roll>0){drawBall(c,level.x+19,level.y+31,time*22*level.facing);}
  else{
    if(level.invincible>0)ellipse(c,level.x+19,level.y+27,36,45,'#fff4bf66');
    drawHero(c,level.hero,level.x+19,level.y+53,.82,level.facing,time,Math.abs(level.vx)>0,{attack:level.swing>0?Math.sin((1-level.swing/.28)*Math.PI):0,spin:level.swing>0?1-level.swing/.28:0});
  }
  if(level.swing>0 && level.hero==='hedgehog'){
    c.save();c.translate(level.x+34,level.y+30);c.scale(level.facing,1);c.globalAlpha=level.swing/.28;c.strokeStyle='#ffedb5';c.lineWidth=5;c.beginPath();c.arc(0,0,49,(1-level.swing/.28)*TAU-.9,(1-level.swing/.28)*TAU);c.stroke();c.restore();
  }
  }
  for(const e of level.effects){c.globalAlpha=Math.min(1,e.life*2);c.font='bold 17px system-ui';c.textAlign='center';c.fillStyle=e.color;c.fillText(e.text,e.x,e.y);c.globalAlpha=1;}
  c.restore();
  // Foreground leaf silhouettes frame the landscape.
  if(!options.hideForeground)for(const x of [0,950])for(let i=0;i<5;i++){c.save();c.translate(x,540);c.rotate((x?-.7:.7)+i*.19);ellipse(c,0,-35-i*7,8,35,'#193f38');c.restore();}
}
function feather(c,x,y,face=1,angle=-.25){
  c.save();c.translate(x,y);c.rotate(angle*face);ellipse(c,0,0,15,5,'#d7c6f0');line(c,[[-12,0],[12,0]],'#8f8fb7',1.5);c.restore();
}
function drawBall(c,x,y,angle){
  c.save();c.translate(x,y);c.rotate(angle);ellipse(c,0,0,26,26,'#785744');
  for(let i=0;i<12;i++){const a=i/12*TAU;path(c,[[Math.cos(a)*22,Math.sin(a)*22],[Math.cos(a+.15)*34,Math.sin(a+.15)*34],[Math.cos(a+.3)*22,Math.sin(a+.3)*22]],'#c4a173');}
  c.restore();
}
function heart(c,x,y,size,color='#b5db9a'){
  c.save();c.translate(x,y);c.scale(size/18,size/18);c.fillStyle=color;c.beginPath();c.moveTo(0,7);c.bezierCurveTo(-22,-7,-9,-18,0,-8);c.bezierCurveTo(9,-18,22,-7,0,7);c.fill();c.restore();
}
function splash(c,x,y,amount,color='#b3e8ed'){
  if(amount<=0||amount>=1)return;
  c.save();c.globalAlpha=1-amount;
  for(let i=0;i<9;i++){const a=i/9*TAU;ellipse(c,x+Math.cos(a)*amount*65,y+Math.sin(a)*amount*45,4,6,color);}c.restore();
}
function shield(c,power=1){
  c.save();c.globalAlpha=Math.min(1,power);c.strokeStyle='#d5f3d9';c.fillStyle='#b8e3cc55';c.lineWidth=5;
  c.beginPath();c.ellipse(285,270,240,83,0,Math.PI,TAU);c.lineTo(525,326);c.lineTo(45,326);c.closePath();c.fill();c.stroke();
  path(c,[[290,230],[312,240],[310,264],[290,280],[270,264],[268,240]],'#d8efad');line(c,[[290,239],[290,267]],'#8ab495',3);c.restore();
}
const unit=v=>Math.max(0,Math.min(1,v));
const mix=(a,b,t)=>a+(b-a)*t;
export function drawBoss(c,boss,time,focus,flash,animation=null,entrance=null,scene=null){
  const p=animation?.progress||0,actor=animation?.actor,action=animation?.action;
  const attacking=actor&&actor!=='boss'&&(action==='attack'||action==='super'&&actor!=='bunny');
  const beat=Math.sin(Math.PI*p),impact=unit((p-.55)/.4);
  const bunnyAdvance=actor==='bunny'&&action==='attack'?410*Math.min(unit(p/.3),1-unit((p-.68)/.32)):0;
  const heavy=actor==='boss'?animation.heavy:boss.heavy;
  const guarded=boss.guard||actor==='boss'&&animation.guarded;
  const bossStrike=actor==='boss'&&action==='attack'?Math.sin(unit((p-.28)/.56)*Math.PI):0;
  const fleeing=actor==='boss'&&action==='flee';
  const retreat=fleeing?400*p*p:attacking&&p>.5?Math.sin(impact*Math.PI)*16:0;
  let pathView=null;
  if(scene){
    pathView=bossPathView(entrance||{progress:1,hero:scene.level.hero},scene.level,scene.config.level);
    drawLevel(c,{...scene.level,camera:pathView.cameraX},scene.config,time,{hideHero:true,hideForeground:true,cameraY:pathView.cameraY,worldWidth:pathView.worldWidth});
  }else{background(c,900,time);ground(c,0,323,960,110);}
  c.save();if(pathView)c.translate(pathView.bossOffsetX,pathView.bossOffsetY);
  tree(c,740,325,1.55,'#7b7860','#78a082');
  c.save();c.translate(retreat-bossStrike*125,actor==='boss'&&action==='attack'?-beat*20:0);
  if(fleeing)c.globalAlpha=1-unit((p-.65)/.35);
  ellipse(c,735,310,119,24,'#192f3055');
  c.save();c.translate(735,263);c.scale(2.4,2.4);ellipse(c,-2,10,35,14,heavy?'#a44750':'#507c57');ellipse(c,3,5,30,11,heavy?'#c55d63':'#739967');c.restore();
  drawSnake(c,745,260+Math.sin(time*2)*4,time,heavy,2.7,fleeing?1:-1,flash>0);c.restore();c.restore();
  const ids=['bunny','hedgehog','owl'];
  ids.forEach((hero,i)=>{
    let x=150+i*135+(hero==='bunny'?bunnyAdvance:0),y=312;const used=boss.used.includes(hero),acting=actor===hero;
    if(entrance&&pathView){const pose=pathView.heroes[hero];x=pose.x;y=pose.y;}
    if(acting&&hero==='hedgehog'&&attacking)x+=Math.sin(Math.PI*p)*355;
    if(fleeing)y-=Math.max(0,Math.sin(p*Math.PI*4+i))*12;
    if(actor==='boss'&&action==='attack'&&!guarded&&p>.5)x-=Math.sin(impact*Math.PI)*15;
    c.globalAlpha=entrance&&pathView?pathView.heroes[hero].alpha:acting||fleeing?1:used?.7:1;
    if(acting&&hero==='hedgehog'&&action==='super')drawBall(c,x,y-25,p*TAU*5);
    else drawHero(c,hero,x,y,entrance&&pathView?pathView.heroes[hero].scale:hero==='owl'?1.1:1,1,time,acting||Boolean(entrance),{attack:acting?beat:entrance&&hero==='owl'?Math.sin(entrance.progress*TAU*7)*.7:0,...(acting&&hero==='hedgehog'&&action==='attack'?{spin:p}:{})});
    c.globalAlpha=1;
    if(used){c.fillStyle='#4c6a50';c.textAlign='center';c.font='14px system-ui';c.fillText('✓',150+i*135,345);}
  });
  if(entrance&&entrance.hero!=='hedgehog'){
    const scatter=unit((entrance.progress-.35)/.6),leafOffset=pathView?pathView.bossOffsetX:0,leafY=pathView?pathView.bossOffsetY:0;
    for(let i=0;i<9;i++){c.save();c.globalAlpha=1-scatter;c.translate(leafOffset+200+scatter*40+i*8,leafY+317-Math.sin(scatter*Math.PI)*40-i%3*8);c.rotate(scatter*5+i);ellipse(c,0,0,12,5,'#91ac73');c.restore();}
  }
  if(guarded)shield(c);
  if(actor==='bunny'&&(action==='heal'||action==='super')){
    for(let h=0;h<3;h++){
      const x=150+h*135;c.save();c.globalAlpha=beat;ellipse(c,x,285,45+beat*10,50,'#c8edb780');c.restore();
      for(let i=0;i<4;i++)heart(c,x+Math.sin(p*TAU+i*2)*26,300-((p*100+i*25)%110),10,'#c6e8ac');
    }
  }
  if(actor==='hedgehog'&&action==='guard')shield(c,beat);
  if(actor==='bunny'&&action==='attack'){
    const travel=unit((p-.31)/.24);
    for(let i=0;i<15;i++){
      const t=unit(travel-i*.026);if(t<=0)continue;
      const x=mix(199+bunnyAdvance,695,t),y=mix(287,248,t)-Math.sin(t*Math.PI)*16;
      ellipse(c,x,y,5+Math.sin(i)*1.2,3.8,i%2?'#9ad9eb':'#d4f2f4');
    }
    splash(c,695,248,impact);
  }
  if(actor==='owl'&&(action==='attack'||action==='super')){
    const count=action==='super'?9:2;
    for(let i=0;i<count;i++){
      const t=unit((p-.08-i*.025)/.48);if(t<=0||t>=1)continue;
      feather(c,mix(450,695,t),mix(270,240,t)+Math.sin(t*Math.PI)*(i%2?18:-20)+(i-(count-1)/2)*5,1);
    }
    splash(c,695,248,impact,'#efe0ff');
  }
  if(actor==='hedgehog'&&attacking&&p>.48)splash(c,660,275,unit((p-.48)/.45),'#f4dfa5');
  if(actor==='boss'&&action==='attack'&&p>.4){
    c.save();c.globalAlpha=Math.sin(unit((p-.4)/.6)*Math.PI);c.strokeStyle=guarded?'#d8efbc':'#efd4ab';c.lineWidth=6;c.beginPath();c.ellipse(500-(p-.4)*450,315,38,12,0,Math.PI,TAU);c.stroke();c.restore();
    if(guarded&&p>.5){shield(c);splash(c,510,266,impact,'#e3f2c7');}
  }
  if(fleeing)for(let i=0;i<5;i++){c.fillStyle='#fff0bf';c.font='24px system-ui';c.fillText('✦',640+i*35+p*50,200+Math.sin(p*TAU+i)*24);}
}
function smooth(p){return p*p*(3-2*p);}
export function drawBossEntry(c,level,boss,config,time,entry){
  drawBoss(c,boss,time,'',0,null,entry,{level,config});
}
export function drawMenu(c,time){background(c,180,time);ground(c,0,446,960,110);tree(c,35,455,1.4,'#24483e','#32644d');tree(c,920,450,1.2,'#24483e','#32644d');}
