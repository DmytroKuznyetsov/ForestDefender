import {fallen,logStyle} from './moss.js';
import {createPassagePainter} from './passages.js';
import {STAG_HINT_DURATION,FLOWER_IDS,rand,brush,flowerTouch,touch,meadowLayout,meadowHead,terrainY,bunnyStride,pitPose,twig,reedBanks,meadowPose} from './platform.js';
import {bossPathView,arenaGround,departureView,trailOrigin,trailWalk} from './entrance.js';
// Horizontal bounds in world pixels including the wind and opening motion.
const passageBounds={oak:[560,355],mavka:[330,330],snail:[210,245],stones:[210,210],mushrooms:[220,220]};
let paintPassage,paintKind;
const TAU=Math.PI*2;
function ellipse(c,x,y,rx,ry,color){c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function path(c,points,color){c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function line(c,points,color,width=2){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function rounded(c,x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
// Curved colour patches drawn at the canvas resolution, including portrait sizes.
function patch(c,color,x,y,...curves){
  c.beginPath();c.moveTo(x,y);
  for(const curve of curves)c.bezierCurveTo(...curve);
  c.fillStyle=color;c.fill();
}
function eye(c,x,y,r,blink){
  c.save();c.translate(x,y);c.scale(1,blink);
  ellipse(c,0,0,r,r*1.17,'#203c3c');
  ellipse(c,-r*.23,-r*.46,r*.29,r*.31,'#fff9e6');
  ellipse(c,r*.42,r*.46,r*.13,r*.13,'#b3cfc3');c.restore();
}
// Project the footprint onto the trail or a reachable log, in world coordinates.
export function heroSupport(map,platforms,x,feet,grounded){
  if(map.waterfall && x>map.waterfall[0] && x<map.waterfall[1])return null;
  let y=terrainY(map,x),left=-Infinity,right=Infinity,slope=0;
  for(const [a,top,w] of platforms){
    const edge=grounded && Math.abs(top-feet)<.01 ? 19 : 0;
    if(x>=a-edge && x<=a+w+edge && top>=feet-.01 && top<y){
      y=top;left=a;right=a+w;
    }
  }
  if(left===-Infinity){
    for(const [a,b] of [...(map.pits||[]),...(map.stones||[])]){
      if(x<a)right=Math.min(right,a);
      else if(x>b)left=Math.max(left,b);
      else {left=Math.max(left,a);right=Math.min(right,b);}
    }
    // Never include the adjacent step in a tangent, even at its inclusive edge.
    const a=x-1>left?x-1:x,b=x+1<right?x+1:x;
    slope=b>a?(terrainY(map,b)-terrainY(map,a))/(b-a):0;
  }
  return {x,y,left,right,slope,height:Math.max(0,y-feet)};
}
// Feet stay on the support while the body settles and gently rebounds.
function landingDepth(hero,age){
  if(age>=.37)return 0;
  const depth=hero==='owl'?2.6:hero==='bunny'?3.8:5;
  const press=age<.068?smooth(age/.068):1-smooth(unit((age-.068)/.138));
  const rebound=Math.sin(unit((age-.135)/.235)*Math.PI)**2;
  return depth*(press-.16*rebound);
}
function heroShadow(c,s,scale){
  if(!s || s.height>=210)return;
  const fade=1-s.height/210;
  c.save();
  c.translate(s.x,s.y);
  c.globalAlpha*=fade;
  c.beginPath();c.rect(Math.max(-40,s.left-s.x),-30,Math.min(40,s.right-s.x)-Math.max(-40,s.left-s.x),60);c.clip();
  c.rotate(Math.atan(s.slope));
  ellipse(c,0,1,25*scale*(.64+.36*fade),4*scale,'#123b3455');
  c.restore();
}
export function drawHero(c,type,x,y,scale=1,face=1,time=0,active=false,pose={}){
  c.save();c.translate(x,y);c.scale(scale*face,scale);
  const {step=0,air=0,angle=0,gesture=0,second=false,land=0,walk=0}=pose;
  const age=pose.biteAge??1;
  const e=(a,b)=>smooth(unit((age-a)/(b-a)));
  const pulse=(a,b,c,d)=>e(a,b)-e(c,d);
  const flinch=pulse(0,.084,.093,.21);
  const puzzled=pulse(.086,.172,.272,.47);
  const lean=pulse(0,.105,.12,.43)-.09*pulse(.30,.39,.39,.49);
  const lagBite=pulse(.025,.135,.145,.32)-.19*pulse(.25,.36,.36,.49);
  const normalBlink=pose.blink??(active?1:Math.max(.06,Math.min(1,Math.abs((time+1)%4.8-4.6)*13)));
  const blink=mix(normalBlink,.07,flinch);
  function faceEye(x,y,r){
    if(flinch>.8){
      c.beginPath();c.moveTo(x-r,y+1);c.quadraticCurveTo(x,y-2.8,x+r,y+1);
      c.lineCap='round';c.lineWidth=1.9;c.strokeStyle='#203c3c';c.stroke();return;
    }
    eye(c,x-.7*puzzled,y-1.6*puzzled,r*(1+.18*puzzled),blink);
  }
  const gasp=pulse(.055,.15,.28,.435);
  const rest=(1-walk)*Math.sin(time*2.35)*.76;
  const breath=rest+walk*Math.sin(step*TAU*2)*.85;
  const slowStep=Math.sin(step*TAU)*walk;
  const chest=type==='owl'?rest+.35*slowStep:breath;
  const flight=pose.flight||0;
  const strideWave=walk*Math.sin(step*TAU*2-.8);
  const bunny=type==='bunny',hop=pose.hop!==false;
  const cycle=step*TAU*(hop?1:2),height=(1-Math.cos(cycle))*.5;
  const bob=bunny?-4-rest+land+walk*(hop?1.2-5.8*height:.45-1.85*height):-4-chest+land-strideWave;
  const stretch=flight*flight*(type==='hedgehog'?.03:.064);
  const paired=bunny&&hop;
  const weight=smooth(walk);
  function paw(near,front=false){
    const side=near?-1:1;
    const u=((step%1)+1)%1,phase=u>.5?u-1:u;
    // The paw follows the ground through support, rolls off and folds under the hips.
    const theta=TAU*u;
    const lift=.5-.5*Math.cos(theta);
    const roll=.5+.5*Math.cos(theta-.28*TAU);
    const toe=roll**3*lift/(lift+.095);
    const tuck=lift*lift;
    const centre=near?-10.4:7.6;
    // Periodic position, velocity and acceleration at the join.
    const lead=-7.45*Math.sin(theta)-2.9*Math.sin(2*theta)-1.04*Math.sin(3*theta);
    const dx=mix(side*11,centre+lead-(near?1:1.75)*tuck,weight)-side*air*4;
    const pitch=weight*(.57*toe+(near?.13:.04)*tuck-.14*lift*(1-roll));
    const dy=dx*angle-weight*((near?5.7:2.9)*lift+2.55*toe)-air*(side>0?8:4);
    const shade='#eff0d9';
    if(!front)line(c,[[side*10,-13],[dx,dy-5]],'#d7e5d6',9);
    c.save();
    if(near&&!front)return c.restore();
    c.translate(dx,dy);c.rotate(Math.atan(angle)+side*air*.38+pitch);
    ellipse(c,0,-4,11-(near?1.8:2.55)*weight,4.6,shade);c.restore();
  }
  function foot(side,base,rx,color){
    let dx,dy;
    if(bunny){
      // The paws travel backwards at ground speed while in contact.
      const u=(step+(hop?side*.042:side*.25)+1)%1;
      const phase=u>.5?u-1:u,stance=hop?.19:.14;
      const v=unit((u-stance/2)/(1-stance));
      const stride=bunnyStride(hop)/.82*(Math.abs(phase)<=stance/2?-phase:smooth(v)-u);
      dx=mix(base,side*(hop?5:3)+stride,walk)-side*air*4;
      dy=dx*angle-walk*Math.sin(v*Math.PI)**2*(hop?10:7)-air*(side>0?8:4);
    }else{
      const phase=(step+(side>0?.5:0))%1;
      const stride=phase<.5?1-phase*4:-Math.cos((phase-.5)*TAU);
      const lift=phase>.5?Math.sin((phase-.5)*TAU)*7*walk:0;
      dx=base+stride*8*walk-side*air*4;
      dy=dx*angle-lift-air*(side>0?8:4);
    }
    if(type==='owl')line(c,[[side*8,-15],[dx,dy-3]],color,3.8);
    else line(c,[[side*10,-13],[dx,dy-5]],type==='bunny'?'#d7e5d6':'#b98e63',9);
    c.save();c.translate(dx,dy);c.rotate(Math.atan(angle)+side*air*.38);
    if(type==='owl')line(c,[[0,-10],[0,-2],[6*side,-2]],color,3.8);
    else ellipse(c,0,-4,rx,4.6,color);c.restore();
  }
  if(paired){paw(false);paw(true);c.save()}
  else if(type==='owl'){foot(-1,-9,0,'#d8a254');foot(1,9,0,'#d8a254')}
  else for(const side of [-1,1])foot(side,side*(type==='bunny'?11:13),type==='bunny'?11:9,type==='bunny'?'#eff0d9':'#c89f75');
  if(age<.49){
    c.translate(0,-9);c.rotate(-lean*(bunny?.149:type==='hedgehog'?.185:.14));
    c.scale(1+.036*flinch,1-.085*flinch+.035*puzzled);c.translate(0,9);
  }
  c.rotate(Math.atan(angle)*.53+walk*(bunny?(hop?.078+.018*Math.sin(cycle):.06):.065)+flight*.105+(pose.attack||0)*.055);
  c.scale(1+land*.008-stretch*.6,1-land*.018+stretch);
  c.translate(0,bob);
  if(type==='bunny'){
    const sway=Math.sin(time*2.7)*.035;
    for(const side of [-1,1]){
      c.save();c.translate(-4+side*8,-60);c.rotate(-lagBite*(.48-.12*side)+side*.23-.1+sway-.43*air+.35*flight-.27*(pose.lag||0)*(.9-side*.21)+walk*((hop?.063:.03)*Math.sin(cycle-.8-side*.23)-(hop?.28:.22))+(second?0:gesture*(side<0?-.75:.34)));
      patch(c,side<0?'#d7e5d6':'#f5f2df',-6,2,[-14,-39,8,-47,7,-24],[7,-14,5,-4,4,0]);
      patch(c,'#e5a59e',-3,-2,[-7,-31,5,-38,3,-16],[2,-9,2,-5,1,-1]);c.restore();
    }
    ellipse(c,-21,-17+walk*Math.sin(cycle-.58)*.8+flight*4,10,10,'#fff8e4');
    patch(c,'#d7e5d6',-10,-41,[-33,-12,-23,1,-2,1],[24,2,21,-24,14,-38]);

    if(paired){
      const bodyMatrix=c.getTransform();c.restore();paw(true,true);c.setTransform(bodyMatrix);
    }
    patch(c,'#f5f2df',-23,-47,[-23,-73,12,-77,20,-55],[24,-48,32,-45,23,-37],[10,-25,-25,-28,-23,-47]);
    patch(c,'#fff8e4',-6,-32,[1,-43,12,-47,25,-45],[32,-38,17,-29,-6,-32]);
    ellipse(c,3,-42,5.6,3.4,'#efc1ad');
    faceEye(11,-52,4.7);
    patch(c,'#cc8c86',21,-45,[21,-48,31,-47,27,-43],[25,-41,24,-41,21,-45]);
    if(gasp>.15)ellipse(c,21,-39,2.55*gasp,3.1*gasp,'#80504a');
    else{c.beginPath();c.moveTo(24,-42);c.quadraticCurveTo(21,-37,17,-40);c.lineWidth=1.2;c.strokeStyle='#805e51';c.stroke();}
    for(let i=0;i<3;i++)line(c,[[-17+i*3,-49-i],[-15+i*3,-46-i]],'#d7e5d6',1.6);
    rounded(c,-17,-32,34,8,4,'#47a38d');path(c,[[-14,-28],[-28,-19],[-14,-21]],'#47a38d');
    // The little watering can is visible even between attacks.
    c.save();c.translate(0,walk*((hop?1.55:.62)*height-.28*Math.sin(cycle-.6)));c.save();c.translate(22,-21);c.rotate((pose.can||0)*.32+(pose.attack||0)*.12-.10*air+(second ? .58*gesture:0)+rest*.033+walk*.012*Math.sin(cycle-.7));
    c.strokeStyle='#4b8c91';c.lineWidth=4;c.beginPath();c.arc(-6,-3,10,Math.PI*.35,Math.PI*1.65);c.stroke();
    rounded(c,-6,-10,23,19,6,'#79bfc0');rounded(c,-4,-10,20,5,3,'#b4e1d5');
    path(c,[[13,-3],[31,-12],[34,-7],[15,5]],'#79bfc0');ellipse(c,34,-10,4,8,'#508f9c');
    line(c,[[32,-13],[35,-13]],'#ceeef1',1.5);line(c,[[33,-9],[36,-9]],'#ceeef1',1.5);
    if(pose.nozzle?.det){
      const m=c.getTransform(),z=pose.nozzle,dx=m.a*37-m.c*10+m.e-z.e,dy=m.b*37-m.d*10+m.f-z.f;
      z.x=(z.d*dx-z.c*dy)/z.det;z.y=(z.a*dy-z.b*dx)/z.det;
    }
    c.restore();ellipse(c,16,-19,7,5,'#f6f1dc');c.restore();
  } else if(type==='hedgehog'){
    patch(c,'#795343',-29,-9,[-46,-31,-28,-58,-4,-57],[21,-57,32,-34,22,-14],[17,0,-13,4,-29,-9]);
    for(let i=0;i<9;i++){
      c.save();c.translate(-5,-27);c.rotate(-1.85+i*.35);
      patch(c,i%2?'#795343':'#674839',-7,-23,[-17,-43,-10,-36,3,-29],[10,-25,7,-19,4,-17]);c.restore();
    }
    for(let i=0;i<13;i++){
      c.save();c.translate(-5,-27);c.rotate(-1.9+(i%7)*.43);
      const h=i<7?-28:-20;
      line(c,[[-4,h],[0,h+3]],i%2?'#ad7959':'#c79467',2);c.restore();
    }

    c.save();c.translate(2,-24);c.rotate(-.11*lagBite+.13*puzzled+(second?-.32*gesture:0)-.12*flight-.05*strideWave);c.translate(-2,24);patch(c,'#dfba85',-9,-27,[-8,-46,13,-51,22,-37],[27,-30,37,-31,33,-23],[23,-7,-13,-5,-9,-27]);
    ellipse(c,-6,-36,6,6,'#dfba85');ellipse(c,-6,-36,3.4,3.6,'#bd8663');
    patch(c,'#e7c793',6,-14,[9,-24,20,-27,33,-26],[35,-19,21,-12,6,-14]);
    ellipse(c,4,-26,5,3,'#da9674');faceEye(13,-34,4.4);
    ellipse(c,33,-28,4.4,4,'#243b32');ellipse(c,32,-30,1.3,1,'#f5e5bb');
    if(gasp>.15)ellipse(c,22,-20,2.55*gasp,3.1*gasp,'#80504a');
    else{c.beginPath();c.moveTo(18,-21);c.quadraticCurveTo(21,-18,26,-22);c.strokeStyle='#805e51';c.lineWidth=1.2;c.stroke();}
    c.restore();path(c,[[-23,-24],[-5,-29],[2,-16],[-6,0],[-22,-7]],'#77a98b');
    line(c,[[-15,-21],[-9,-9]],'#d6dfad',3);line(c,[[-18,-14],[-7,-17]],'#d6dfad',3);
    if(!pose.hudBust){
    // A real wooden branch, held in the front paw, with a readable swing.
    const spin=pose.spin===undefined?0:pose.spin*TAU;
    const turn=(1-Math.cos(spin))*.5;
    const gripX=40-48*turn+18*Math.sin(spin),gripY=-24-gesture*4+9*turn;
    line(c,[[17-31*turn,-11],[gripX,gripY+8*Math.cos(spin)]],'#c89f75',9);
    c.save();c.translate(gripX,gripY);c.rotate(.18-.21*(pose.leaf||0)+air*.35+breath*.03+(second?0:gesture*.65)+(pose.spin!==undefined?spin:(pose.attack||0)*1.5));
    line(c,[[0,24],[0,-39]],'#705543',8);line(c,[[-1,22],[-1,-37]],'#c79968',4);
    line(c,[[0,-22],[12,-34]],'#9e754e',5);ellipse(c,12,-35,7,4,'#a8c58a');
    ellipse(c,0,8,7,6,'#e7c793');c.restore();}
  }else{

    patch(c,'#8277ac',-25,-32,[-27,-69,25,-69,26,-30],[30,11,-28,10,-25,-32]);
    ellipse(c,2,-23,18,21,'#e4d9c0');
    for(let i=0;i<5;i++){
      const x=(i%3)*8-7+(i>2?4:0),y=i>2?-14:-22;
      patch(c,'#bbaa99',x-3,y,[x-1,y+1,x+1,y+1,x+3,y],[x+2,y+5,x-2,y+5,x-3,y]);
    }
    // Pivot the existing wings behind the face. Blend out the flight stroke
    // during release so a mid-air shot cannot rotate the wing over the head.
    const release=pose.attack||0;
    for(const side of [-1,1]){
      const flap=.65*lagBite+(pose.wing||0)+(pose.lag||0)*.32+air*(1.15+.42*Math.sin(time*16))+.22*walk+.14*strideWave+
        (second?gesture*1.1:0)+Math.abs(rest)*.04;
      const reach=side>0?1.26:pose.volley?1.13:.46;
      const blend=side>0||pose.volley?release:release*(1-air);
      c.save();c.scale(side,1);c.translate(19,-38);
      c.rotate(-flap*(1-blend)-reach*blend);
      c.translate(-19,38);
      patch(c,'#696b96',19,-39,[29,-37,30,-15,22,-7],[17,-3,10,-31,19,-39]);
      for(let j=0;j<3;j++)line(c,[[19+j*2,-25+j*3],[21+j*2,-22+j*3]],'#9489b6',1.6);
      c.restore();
    }
    // Counter the chest motion so the owl keeps a steady gaze.
    c.save();c.translate(0,.35*slowStep);c.translate(0,-44);c.rotate(-Math.atan(angle)*.53);c.rotate(.15*puzzled+(second?0:gesture*.36));c.translate(0,44);patch(c,'#8277ac',-27,-43,[-27,-55,-34,-72,-23,-64],[-10,-55,10,-61,24,-65],[31,-67,27,-56,28,-45],[31,-21,-26,-20,-27,-43]);
    patch(c,'#eee9d6',2,-50,[-16,-70,-32,-43,-17,-34],[-7,-27,0,-30,3,-27],[12,-31,25,-28,25,-45],[25,-59,10,-61,2,-50]);
    for(const x of [-9,14]){
      faceEye(x,-44,6.2);ellipse(c,x+(x<0?-5:5),-36,3.7,1.9,'#efc1ad');
    }
    if(gasp>.01)ellipse(c,2,-35,3.5*gasp,3.6*gasp,'#79472e');
    patch(c,'#e4b85d',-2,-40,[-2,-44,8,-44,8,-40],[6,-36,4,-35,3,-34]);
    for(let i=0;i<3;i++)line(c,[[-4+i*5,-58],[-3+i*5,-55]],'#afa3cb',2);
    c.restore();
  }
  drawBurrs(c,type,pose.burrs,pose.burrTime);
  c.restore();
}
// Stable shapes in world space, including when a tree leaves and re-enters view.
// Retain the outlines, not a screen-sized layer. A moving or zooming
// camera still rasterizes these shapes directly at the display resolution.
function reusablePatch(x,y,...curves){
  if(typeof Path2D!=='function')return (c,color)=>patch(c,color,x,y,...curves);
  const p=new Path2D();
  p.moveTo(x,y);
  for(const curve of curves)p.bezierCurveTo(...curve);
  return (c,color)=>{c.fillStyle=color;c.fill(p)};
}
const crownShape=reusablePatch(-110,3,[-114,-23,-85,-34,-70,-36],[-53,-85,-19,-74,1,-89],
    [36,-103,70,-76,73,-46],[108,-38,129,4,91,19],[68,39,42,30,27,46],
    [5,64,-40,60,-52,39],[-74,32,-103,39,-110,3]);
const crownLight=reusablePatch(-98,-8,[-86,-32,-53,-31,-45,-52],[-31,-80,33,-99,61,-56],
      [82,-13,15,-42,-4,-18],[-28,8,-54,-16,-98,-8]);
const crownTip=reusablePatch(-32,-61,[-16,-75,29,-98,48,-68],[59,-52,12,-73,-4,-61],[-21,-51,-25,-57,-32,-61]);
const crownShade=reusablePatch(-88,24,[-29,19,-16,44,19,17],[53,-2,89,22,106,-3],
      [88,36,49,22,25,42],[-14,66,-42,25,-88,24]);
const crownLeaf=reusablePatch(0,0,[1,-8,5,-11,6,-11],[7,-5,4,-2,0,0]);
const vineLeaf=reusablePatch(0,0,[4,-5,13,0,14,9],[7,10,2,7,0,0]);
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
    path(c,[[tilt*.6-6*side,y+42],[tilt+side*49,y-9],[tilt+side*55,crown-4],[tilt+side*38,y-17],[tilt*.7,y+13]],color);
  }
  if(detail){
    patch(c,'#f3d37e53',4,-4,[11,-57,tilt+3,-145,tilt+8,crown+33],
      [tilt+12,crown+42,11,-40,24,-3]);
    line(c,[[12,-19],[8,-54],[tilt*.55+7,-125]],'#fbe5a733',4);
    line(c,[[-21,-8],[-12,-31],[-10,-61]],'#26494333',4);
    ellipse(c,tilt*.4-3,-110,5,10,'#23494140');
    ellipse(c,tilt*.4-2,-108,3,6,'#ffe9b528');
  }
  c.translate(tilt,crown);
  c.scale(seed%2?-1:1,1+.11*Math.cos(seed));
  crownShape(c,foliage);
  if(detail){
    crownLight(c,'#d4df8c30');
    crownTip(c,'#f9df8733');
    crownShade(c,'#23494123');
    for(let i=0;i<6;i++){
      const lx=76*Math.sin(i*7.7+seed),ly=-15+Math.cos(i*3.9+seed)*23;
      c.save();c.translate(lx,ly);c.rotate(Math.sin(i+seed)*.8);
      for(let j=0;j<3;j++){
        c.rotate(.58);crownLeaf(c,i%2?'#fff6bd49':'#23494133');
      }
      c.restore();
    }
  }
  c.restore();c.restore();
}
export function parallaxTrees(camera,layer,bleed=0){
  const extra=Math.ceil(bleed/240);
  const offset=camera*(.08+layer*.09),first=Math.floor(offset/240)-1-extra;
  return Array.from({length:7+2*extra},(_,n)=>{const index=first+n;return {index,x:index*240-offset+Math.sin(index*12)*40};});
}
// Bake the repeat once at logical resolution. The walk-in fades a single
// image rather than sampling a repeating pattern across the Retina buffer.
const sceneMargins=new WeakMap();
let paper;
export function preparePaper(c){
  if(!paper){
    const sheet=c.canvas?.ownerDocument?.createElement('canvas') ??
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(960,540):null);
    if(!sheet)return;
    sheet.width=960;sheet.height=540;
    const brush=sheet.getContext('2d'),pixels=brush.createImageData(960,540);
    const data=pixels.data;
    let seed=512;
    for(let y=0;y<192;y++){
      const row=y*960*4;
      for(let i=row;i<row+192*4;i+=4){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        data[i]=data[i+1]=data[i+2]=seed&65536?255:0;
        data[i+3]=seed>>>29;
      }
      for(let x=192;x<960;x+=192)data.copyWithin(row+x*4,row,row+192*4);
    }
    const band=192*960*4;
    data.copyWithin(band,0,band);
    data.copyWithin(2*band,0,band);
    brush.putImageData(pixels,0,0);
    paper=sheet;
  }
}
function paperWash(c,bleed=sceneMargins.get(c)??0){
  if(c.globalAlpha===0)return;
  if(!paper)preparePaper(c);
  if(!paper)return;
  c.drawImage(paper,0,0);
  for(let offset=0;offset<bleed;offset+=960){
    const w=Math.min(960,bleed-offset);
    c.drawImage(paper,960-w,0,w,540,-offset-w,0,w,540);
    c.drawImage(paper,0,0,w,540,960+offset,0,w,540);
  }
}
function forestGlow(c,x,y,r,tint){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,tint.slice(0,7)+'00');
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

// A soft edge on each shaft keeps the path and the actors in focus.
// A gap in the canopy and its patch of sunlight share a world position.
const glades=[[255,152],[612,98],[1270,132],[1935,192],[2475,86],[3090,162]];
// Shared soft fleck. Keep the original falloff and wind on the sunlit trail.
let sunFleck;
function fleck(c,x,y,w,h){
  if(!sunFleck){
    sunFleck=c.canvas?.ownerDocument?.createElement?.('canvas') ??
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(96,32):null);
    if(!sunFleck){
      c.save();c.translate(x,y);c.scale(w,h);forestGlow(c,0,0,1,'#fff8928a');c.restore();return;
    }
    sunFleck.width=96;sunFleck.height=32;
    const g=sunFleck.getContext('2d');
    g.scale(3,1);forestGlow(g,16,16,16,'#fff8928a');
  }
  c.drawImage(sunFleck,x-w,y-h,w*2,h*2);
}
// The glade layout is fixed. Keep the moving light in world coordinates
// and share the same wind between sky, grass and logs for this instant.
const windowsByTrail=[glades,
 [[269,145],[565,105],[907,109],[1300,123],[1780,120],[2010,104],[2390,107],[3090,162]],
 [[240,124],[604,105],[947,115],[1360,102],[1765,149],[2225,119],[2550,105],[2750,117],[2858,104],[3154,98],[3410,97],[3870,162]],
 [[260, 140], [586, 88], [825, 106], [1196, 116], [1505, 112], [1910, 133], [2235, 105], [2448,96],[2726,119],[3026,112],[3285,127],[3610,115],[4110,162]]];
const sunlightLayout=[];
function sunlight(stage=0){
  return sunlightLayout[stage]??=windowsByTrail[stage].map(([center,radius])=>({
    center,radius,
    dots:Array.from({length:20},(_,i)=>{
      const offset=radius*(rand(center+i*8)*2-1),size=rand(i+center),y=rand(i+6);
      return {offset,anchor:center+offset,grassW:19*((3+size*16)*.09+.6),logW:8+size*23,grassY:y*13,logY:y*4};
    }),
    beams:Array.from({length:9},(_,i)=>({x:(rand(center+i*7)-.5)*225,half:5+rand(i+9)*29})),
    pollen:Array.from({length:15},(_,i)=>{
      const phase=center+i*82;
      return {phase,y:65+rand(phase)*276,x:rand(phase+2)*191-98};
    })
  }));
}
function gladeWind(g,t){
  if(g.time!==t){
    g.time=t;
    g.wind=Math.sin(t*.83+g.center)+.46*Math.sin(t*1.72+g.center*.03);
  }
  return g.wind;
}
// Project the profile onto the same plane as the shafts. A beam with
// coordinate u meets the slope where x + .55 * (y - 445) = u.
const sunProfiles=new WeakMap();
function sunProfile(profile){
  let projected=sunProfiles.get(profile);
  if(!projected){
    projected=profile.map(([x,y],i)=>{
      const [x0,y0]=profile[i-1]??[x,y];
      return {x,y,u:x+.55*(y-445),angle:Math.atan2(y-y0,x-x0)};
    });
    sunProfiles.set(profile,projected);
  }
  return projected;
}
function leafLight(c,camera,t,groundMap,logs=[],bleed=0){
  const profile=groundMap&&sunProfile(groundMap.profile);
  for(const glade of sunlight(logs.grove)){
    const {center,radius}=glade;
    const x=center-camera;
    // Account for the whole glow, including the tilt and wide windows.
    if(x < -bleed-260-2*radius || x>960+bleed+56+2*radius)continue;
    const wind=gladeWind(glade,t);
    c.save();
    if(groundMap){
      c.globalAlpha*=.78+.1*wind;
      for(const {anchor,grassW,grassY} of glade.dots){
        const u=anchor+wind*4;
        let lo=0,hi=profile.length-1;
        if(!hi||u<profile[0].u||u>profile[hi].u)continue;
        while(hi-lo>1){
          const m=(lo+hi)>>1;
          if(profile[m].u<u)lo=m;else hi=m;
        }
        const a=profile[lo],b=profile[hi],f=(u-a.u)/(b.u-a.u);
        const at=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
        if(at+grassW<camera-bleed||at-grassW>camera+960+bleed)continue;
        let sun=1;
        for(const [left,top,w] of logs){
          if(top>=y)continue;
          const u=at+.55*(y-top)-left;
          sun=Math.min(sun,unit(.5-Math.min(u,w-u)/48));
        }
        if(sun<=0)continue;
        c.save();c.globalAlpha*=sun;
        c.translate(at,y+grassY);
        c.rotate(b.angle);
        fleck(c,0,0,grassW,4.75);
        c.restore();
      }
    }else{
      c.translate(x,445);
      c.transform(1,0,-.55,1,0,0);
      c.scale(radius/145,1);
      const light=c.createRadialGradient(0,-195,0,0,-195,285);
      light.addColorStop(0,'#fff6b8a8');light.addColorStop(1,'#ffec8c00');
      c.fillStyle=light;c.fillRect(-285,-480,570,570);
      // Block direct shafts only. Haze and drifting pollen remain in the shade.
      c.save();
      for(const [left,top,w] of logs){
        const u=(left-center-.55*(445-top))*145/radius;
        const end=u+w*145/radius;
        if(end < -155 || u>155)continue;
        c.beginPath();c.rect(-160,-490,320,585);
        c.rect(Math.max(-160,u),top-445,Math.min(end,160)-Math.max(-160,u),540-top);
        c.clip('evenodd');
      }
      for(let i=0;i<9;i++){
        const dx=glade.beams[i].x+wind*3,half=glade.beams[i].half;
        const shaft=c.createLinearGradient(dx-half,0,dx+half,0);
        shaft.addColorStop(0,'#fff6bf00');shaft.addColorStop(.5,'#fffab9');shaft.addColorStop(1,'#fff6bf00');
        c.save();c.globalAlpha*=.11+.095*Math.sin(i+wind*.7);
        c.fillStyle=shaft;c.fillRect(dx-half,-485,half*2,580);c.restore();
      }
      c.restore();
      const alpha=c.globalAlpha;
      for(const p of glade.pollen){
        const intensity=unit(Math.sin(t*.98+p.phase));
        if(!intensity)continue;
        const h=p.y+Math.sin(p.phase+t*.67)*9;
        const dx=p.x+Math.sin(t*.51+p.phase)*13;
        c.globalAlpha=alpha*(.58*intensity);
        ellipse(c,dx,-h,1.1,1.15,'#fffdda');
      }
    }
    c.restore();
  }
}

function understory(c,camera,t,bleed){
  const scroll=camera*.66;
  const start=Math.floor(scroll/112)-2,extra=Math.ceil(bleed/112);
  for(let i=start-extra;i<start+14+extra;i++){
    const x=i*112-scroll;
    if(x < -110-bleed || x>1070+bleed)continue;
    const y=408+28*Math.sin(i*1.07);
    const lit=rand(i+12)>.53;
    ellipse(c,x,y+58,108,76,lit?'#769952':'#446e55');
    for(let j=0;j<23;j++){
      const seed=i*63+j;
      const dx=rand(seed)*145-72;
      if(x+dx < -30-bleed || x+dx>990+bleed)continue;
      const h=8+rand(seed+15)*38;
      const sway=4*Math.sin(t*1.6-x*.009-j*.15);
      const lean=dx*.23+sway;
      const color=lit?['#93af51','#b6c761','#71964a']:['#366455','#507f59','#679451'];
      patch(c,color[j%3],x+dx,y+4,[x+dx-6,y-h*.4,x+dx+lean-7,y-h,x+dx+lean,y-h],
        [x+dx+lean+7,y-h*.8,x+dx+6,y-5,x+dx,y+4]);
    }
  }
}

// The canopy has hundreds of moving leaves, but only two repeated outlines.
const leafBody=reusablePatch(0,0,[-12,8,-4,18,0,22],[6,16,11,6,0,0]);
const leafRib=reusablePatch(0,0,[1,7,0,13,0,22],[5,15,10,7,0,0]);
const leafTurns=new Float64Array(7);
function boughs(c,camera,t,bleed){
  const shift=camera*.49;
  for(let i=Math.floor((shift-bleed)/355)-1;i<=Math.floor((shift+bleed+1170-63)/355);i++){
    const x=i*355-shift+63, y=12+19*Math.sin(i*12.7);
    if(x < -210-bleed || x>1170+bleed)continue;
    c.save();c.translate(x,y);
    for(let n=-2;n<=2;n++){
      const h=43+24*Math.cos(n*4+i);
      ellipse(c,n*47,-13-Math.abs(n)*11,69,h,'#376d61');
      ellipse(c,n*47-8,-21-Math.abs(n)*11,65,h,'#28584f');
    }
    // All six twigs share the same seven wind angles.
    for(let j=0;j<7;j++)leafTurns[j]=(j%2?1.13:-.77)+.12*Math.sin(t*1.86+i+j*.39);
    for(let cluster=0;cluster<6;cluster++){
      const branch=i*6+cluster;
      const start=cluster*54-148;
      if(x+start < -60-bleed || x+start>1020+bleed)continue;
      const length=23+rand(branch)*44;
      const direction=branch%2?1:-1,litTip=rand(branch+7)>.49;
      c.save();
      c.translate(start,0);
      c.rotate(.035*Math.sin(t*1.35+branch));
      c.scale(direction,1);
      line(c,[[0,-10],[9,length*.53],[31,length]],'#315d47',2);
      for(let j=0;j<7;j++){
        const f=j/7;
        c.save();c.translate(30*f*f,length*f);
        c.rotate(leafTurns[j]);
        const sunlit=j>=4&&litTip;
        const color=sunlit?'#a1bb59':j%2?'#397458':'#518554';
        const rib=sunlit?'#d8dc72':'#a2bb654d';
        leafBody(c,color);
        leafRib(c,rib);
        c.restore();
      }
      c.restore();
    }
    for(let n=0;n<3;n++){
      const anchor=-86+n*72;
      if(x+anchor < -24-bleed || x+anchor>984+bleed)continue;
      c.save();c.translate(anchor,3);c.rotate(.066*Math.sin(t*.95+i+n*.5));
      const length=41+26*Math.sin(i+n*4);
      c.beginPath();c.moveTo(0,-12);c.bezierCurveTo(-12,10,8,24,0,length);
      c.strokeStyle='#376d61';c.lineWidth=2;c.stroke();
      for(let j=0;j<length/10;j++){
        c.save();c.translate(0,length-j*10);c.scale(j%2?-1:1,1);
        vineLeaf(c,j%3?'#427868':'#62956f');c.restore();
      }
      c.restore();
    }
    c.restore();
  }
}

function nearLeaves(c,camera,t,waterfall,bleed=sceneMargins.get(c)??0){
  const shift=camera*1.14;
  for(let i=Math.floor((shift-bleed)/142)-1;i<=Math.floor((shift+bleed)/142)+8;i++){
    const x=i*142-shift+26*Math.cos(i*13.9);
    if(x < -90-bleed || x > 1050+bleed || rand(i+6)<.33)continue;
    // Ease leaves down at the stream banks as parallax shifts their roots.
    const bank=waterfall?Math.max(waterfall[0]-x-camera,x+camera-waterfall[1]):120;
    const growth=smooth(unit((bank-55)/60));
    if(!growth)continue;
    for(let j=-3;j<=3;j++){
      const h=growth*((46+23*Math.cos(i*8.6))*(1-.05*Math.abs(j))+8*Math.sin(j*13.2+i));
      const dx=j*21+5*Math.sin(t*1.4+i+j*.3);
      patch(c,['#1e4944','#285950','#173f3d'][Math.abs(i+j)%3],x,543,
        [x+dx*.5-20,543-h*.68,x+dx-10,543-h*.91,x+dx,543-h],
        [x+dx+16,543-h*.65,x+dx*.5+19,543-h*.23,x,543]);
    }
  }
}

// Each speck drifts near a fixed patch of forest. Sample from the game clock
// so pausing, resizing or revisiting a patch never rerolls the pattern.
function drawForestMotes(c,camera,cameraY,bleed,t){
  const period=1100,alpha=c.globalAlpha;
  for(let i=0;i<22;i++){
    const phase=i*2.39996;
    const drift=i*50+18*Math.sin(i*19.7)-camera*.3
      +17*Math.sin(t*(.29+.09*Math.sin(i*4))+phase)+6*Math.sin(.63*t+i);
    const y=180+(i*91)%240-cameraY*.25
      +10*Math.sin(t*(.47+.13*Math.cos(i*5))+i*3.7)+4*Math.cos(.81*t+phase);
    const pulse=.5+.35*Math.sin(t*(1.1+.27*Math.cos(i*2))+phase)+.15*Math.sin(.73*t+i*4);
    const r=.8+1.55*pulse;
    const start=drift+period*Math.ceil((-bleed-15-drift)/period);
    for(let x=start;x<=960+bleed+15;x+=period){
      c.globalAlpha=alpha*smooth(unit((pulse-.18)/.72));
      forestGlow(c,x,y,r*6,'#fffbb577');
      ellipse(c,x,y,r,r,'#fffbd7cd');
      c.globalAlpha=alpha;
    }
  }
}

export function background(c,camera=0,time=0,cameraY=0,bleed=0,skyBottom=540,logs=[],lightCamera=camera,moteTime=time){
  const sunX=660-camera*.025,sunY=94-cameraY*.08;
  const g=c.createLinearGradient(0,0,0,540);g.addColorStop(0,'#85b6af');g.addColorStop(.55,'#f4f4bc');g.addColorStop(1,'#aec665');c.fillStyle=g;c.fillRect(-bleed,0,960+2*bleed,skyBottom);
  forestGlow(c,sunX,sunY,390,'#fff3b9eb');
  ellipse(c,sunX,sunY,34,34,'#fff8d7');
  for(let layer=0;layer<3;layer++){
    for(const {x,index} of parallaxTrees(camera,layer,bleed)){
      const seed=index*13+layer*7;
      const tx=x+[70,-65,0][layer];
      if(tx < -180-bleed || tx > 1140+bleed)continue;
      const size=.61+layer*.21+.10*Math.sin(seed*1.9);
      tree(c,tx,448-cameraY,size*(.95+.19*Math.sin(seed*3.1)),['#a1be99','#719e87','#315b50'][layer],
        layer===2?['#497947','#62924b','#30634a'][Math.abs(index)%3]:['#b1c8ad','#95b596'][layer],seed,layer===2);
    }
  }
  understory(c,camera,time,bleed);
  leafLight(c,lightCamera,time,null,logs,bleed);
  boughs(c,camera,time,bleed);
  const shade=c.createRadialGradient(485,310,196,485,310,568);
  shade.addColorStop(0,'#174a4900');shade.addColorStop(1,'#123f4299');
  c.fillStyle=shade;c.fillRect(-bleed,0,960+2*bleed,skyBottom);
  const fog=c.createLinearGradient(0,175-cameraY,0,446-cameraY);
  fog.addColorStop(0,'#f5ecc800');fog.addColorStop(.8,'#dce9b22b');fog.addColorStop(1,'#658d6921');
  c.fillStyle=fog;c.fillRect(-bleed,175-cameraY,960+2*bleed,365);
  drawForestMotes(c,camera,cameraY,bleed,moteTime);
}
function ground(c,x,y,w,depth=100,extension=0,style=0){
  if(depth===27){
    if(typeof Path2D==="function")return fallen(c,x,y,w,style);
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
    return;
  }
  const soil=c.createLinearGradient(0,y,0,y+depth);
  soil.addColorStop(0,'#496853');soil.addColorStop(1,'#243f39');
  c.fillStyle=soil;c.fillRect(x-extension,y,w+extension,depth);
  rounded(c,x-extension,y,w+extension,16,8,'#719c60');
  // The clearing extends one screen to the left of the first trail.
  const start=extension?Math.max(-extension,-x-extension+960):0;
  const end=extension?Math.min(w,extension-x+20):w;
  for(let i=15+30*Math.floor(start/30);i<end;i+=30)ellipse(c,x+i,y+13,17,5+3*Math.sin(i),'#719c60');
  rounded(c,x-extension,y,w+extension,5,3,'#bcd581');
  for(let i=10+31*Math.floor(start/31);i<end;i+=31)line(c,[[x+i-4,y-4],[x+i,y+2],[x+i+5,y-6]],'#9cbd77',2);
  for(let i=17+69*Math.floor(start/69);i<end;i+=69){
    c.save();c.translate(x+i,y+35+(i%33));c.rotate(Math.sin(i)*.45);
    for(let j=0;j<3;j++){
      c.rotate(.54);ellipse(c,0,-8,2.4,6+j,i%2?'#719c6066':'#243f3955');
    }
    c.restore();
  }
}
export function drawSnake(c,x,y,time=0,red=false,scale=1,face=-1,flash=false,pose={}){
  const windup=pose.level&&(pose.state==='windup'||pose.state==='spit');
  const dashing=pose.level&&pose.state==='dash';
  const recovering=pose.level&&pose.state==='recover';
  const crouch=Math.max(0,Math.min(1,pose.crouch||0));
  const sway=pose.level&&!windup&&!dashing&&!recovering?Math.sin(time*4+x*.027):0;
  const squash=(1-crouch*.62)*(windup?.9:1)*(1+sway*.043);
  c.save();c.translate(x,y+14*scale*(1-squash));c.scale(scale*face*(dashing?1.16:1),scale*squash);
  if(!pose.boss)ellipse(c,0,14,32,5,'#0c2e3055');
  if(dashing){
    // Soft trailing streaks make a quick lunge legible without harsh effects.
    for(let i=0;i<3;i++)line(c,[[-66-i*7,-15+i*11],[-40-i*4,-15+i*11]],i%2?'#e7d8b9b3':'#dce8c8a6',3);
  }
  const body=flash?'#fff5cd':red?'#c96362':pose.purple?'#aa8ac2':pose.yellow?'#ddc36e':recovering?'#80ad77':'#6d9a64';
  const edge=red?'#8f3847':pose.purple?'#79628f':pose.yellow?'#a78e47':'#3e7353';
  c.lineCap='round';c.lineJoin='round';c.strokeStyle=edge;c.lineWidth=21;c.beginPath();c.moveTo(-25-sway*3,7);c.bezierCurveTo(-6,-12+sway*4,5,19,18,3);c.bezierCurveTo(30,-8,14,-8,15,-18);c.stroke();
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
  }else line(c,[[29,-14],[39,-12],[44+sway*2,-16+sway*2]],'#da8f89',1.8);
  c.restore();
}
// The straight section of each tail sits one stroke radius above the grass.
const trailKings={
  1:{
    kind:'leaf',palette:['#305e50','#6a9c62','#508557','#c9dd88'],
    head:[-46,-102,43,32],crownTilt:.06,width:46,
    tail(c){c.moveTo(-45,-94);c.bezierCurveTo(-55,-71,-64,-22,-21,-22);c.lineTo(13,-22);c.bezierCurveTo(43,-22,55,-38,82,-22);},
    belly(c){c.moveTo(-57,-80);c.quadraticCurveTo(-78,-10,-17,-11);c.lineTo(7,-11);}
  },
  2:{
    kind:'blue',palette:['#47597a','#768abd','#5f70a3','#bacde6'],
    head:[-53,-98,40,31],crownTilt:.15,width:45,
    tail(c){c.moveTo(-52,-90);c.bezierCurveTo(-75,-28,-40,-21.5,-14,-21.5);c.lineTo(23,-21.5);c.quadraticCurveTo(80,-21.5,80,-64);},
    belly(c){c.moveTo(-64,-80);c.quadraticCurveTo(-76,-11,-12,-11);c.lineTo(16,-11);}
  },
  3:{
    kind:'emerald',palette:['#23595a','#479487','#32786f','#9ad6b3'],
    head:[-38,-115,39,33],crownTilt:-.04,width:42,
    tail(c){c.moveTo(-39,-111);c.bezierCurveTo(-26,-70,-58,-20,-10,-20);c.lineTo(35,-20);c.quadraticCurveTo(70,-20,81,-39);},
    belly(c){c.moveTo(-46,-88);c.quadraticCurveTo(-71,-9,-10,-10);c.lineTo(25,-10);}
  }
};

function drawKing(c,stage,red,t,offset,lift,flee,flash){
  const {kind,palette,head,crownTilt,width,tail,belly}=trailKings[stage]??trailKings[1];
  const [ink,base,shade,light]=red?['#8e4149','#cc6663','#ad4e52','#f4ac7d']:palette;
  const body=flash?'#fff5cd':base;
  const gold='#efbb58',cream='#fff0bb';
  const dot=(x,y,r,col)=>ellipse(c,x,y,r,r,col);
  function stroke(curve,width,color){
    c.lineJoin=c.lineCap='round';c.lineWidth=width;c.strokeStyle=color;
    c.beginPath();curve(c);c.stroke();
  }
  function leaf(x,y,angle,len,col){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(len/30,len/30);
    patch(c,col,0,0,[-10,-7,-13,-22,0,-30],[12,-20,11,-8,0,0]);
    line(c,[[0,-2],[0,-19]],'#fff9cd55',1.8);c.restore();
  }
  function gem(x,y,r,col){
    path(c,[[x,y-r],[x+r*.75,y],[x,y+r],[x-r*.75,y]],col);
  }
  const [x,y,w,h]=head;
  const headX=x-(red?4:0),headY=y+Math.sin(t*2.35+stage)*1.6;
  const tilt=red?-.10:.015*Math.sin(t*1.6);
  if(flee<1){
    c.save();
    c.translate(745+offset,arenaGround);
    ellipse(c,0,4,96,6,'#192f3055');
    c.translate(0,-lift);
    if(flee>.42)c.scale(-1,1);
    stroke(tail,width+6,ink);stroke(tail,width,body);
    stroke(belly,11,light);

    if(kind==='leaf'){
      for(let i=0;i<5;i++)leaf(1+i*16,-21-13*Math.sin(.85*i),.6,17,light);
      for(let j=0;j<7;j++)leaf(x+2,y+18,-1.7+j*.5,55+Math.sin(j)*5,j%2?shade:ink);
      for(let j=0;j<5;j++)leaf(x+7,y+16,-1.25+j*.52,48,j%2?body:light);
    }
    if(kind==='emerald'){
      patch(c,ink,-42,-37,[-119,-97,-78,-155,-22,-148],[47,-150,51,-76,-42,-37]);
      patch(c,body,-42,-43,[-108,-93,-75,-150,-22,-142],[38,-143,46,-84,-42,-43]);
      patch(c,shade,-36,-53,[4,-83,9,-117,-14,-136],[39,-122,27,-85,-36,-53]);
      for(let j=0;j<3;j++)gem(13-j*5,-109+j*17,6-j*.7,light);
      for(let j=0;j<4;j++){gem(8+j*18,-23-[0,0,4,14][j],9,shade);gem(8+j*18,-23-[0,0,4,14][j],5,light)}
      stroke(ctx=>{ctx.moveTo(-58,-63);ctx.quadraticCurveTo(-36,-45,-12,-67);},6,gold);gem(-33,-56,9,cream);gem(-33,-56,5,ink);
    }
    if(kind==='blue'){
      for(let j=0;j<5;j++){
        const a=4+j*17,b=-31-[0,3,6,9,21][j];
        dot(a,b,j%2?3:6,light);dot(a+5,b+8,1.8,cream);
      }
      for(let j=0;j<3;j++)leaf(-24,-85,1.35-j*.5,42-j*4,j===1?light:shade);
      for(let j=0;j<4;j++)gem(-56+j*7,-52-j*2,3,cream);
      dot(81,-65,11,gold);dot(78,-69,4,cream);
    }
    c.translate(headX,headY);
    c.rotate(tilt);
    ellipse(c,0,0,w+3,h+3,ink);ellipse(c,0,0,w,h,body);
    ellipse(c,-6,h*.43,w*.80,h*.47,light);
    ellipse(c,-5,2,w*.93,h*.52,body);
    const blink=Math.max(.07,Math.min(1,Math.abs((t+stage*.43)%4.2-3.85)*13));
    ellipse(c,-12,-6,10,13*blink,cream);ellipse(c,-15,-6,5.4,10*blink,'#173c39');
    dot(-16,-10*blink-2,2*blink,'#fffced');
    ellipse(c,-w+7,2,2.2,1.6,ink);
    ellipse(c,5,7,6,3.8,red?'#ef9281':'#eeb38c');
    stroke(ctx=>{ctx.moveTo(-37,12);ctx.quadraticCurveTo(-24,19,-16,11);},2.2,ink);
    if(red)line(c,[[-21,-20],[-5,-25]],ink,3);
    const tongue=6+Math.max(0,Math.sin(t*3))*14;
    line(c,[[-34,14],[-36-tongue,17],[-42-tongue,13]],'#d87979',3);
    if(kind==='leaf')for(let i=0;i<3;i++)dot(15+i*6,-10+i*3,2.5,light);
    if(kind==='blue')gem(18,-7,7,cream);
    c.restore();

  }
  // Release the same crown from its actual perch, outside the escaping body's transform.
  const u=unit(flee/.51),bounce=unit((flee-.51)/.16);
  const perchX=745+headX+(h-2)*Math.sin(tilt);
  const perchY=arenaGround+headY-(h-2)*Math.cos(tilt);
  const crownX=mix(perchX,565,1-(1-u)**1.5)+(flee?0:offset);
  const crownY=mix(perchY-lift,arenaGround-2,u*u)-35*Math.sin(Math.PI*u)-10*Math.sin(Math.PI*bounce);
  c.save();
  if(u>.65){
    c.save();c.globalAlpha*=(u-.65)/.35;
    ellipse(c,crownX,arenaGround,24,4,'#193d3855');c.restore();
  }
  c.translate(crownX,crownY);
  c.rotate((tilt+crownTilt)*(1-u)-.55*Math.sin(Math.PI*u)+.18*Math.sin(Math.PI*bounce));
  if(kind==='leaf')for(let i=-1;i<=1;i++)leaf(i*9,-5,i*.62,27,i?gold:cream);
  if(kind==='emerald'){path(c,[[-19,0],[-23,-24],[-10,-15],[0,-34],[10,-15],[23,-24],[19,0]],gold);gem(0,-16,8,ink)}
  if(kind==='blue'){for(let i=-1;i<=1;i++){line(c,[[i*12,-4],[i*16,-18]],gold,4);dot(i*16,-18,4,cream)}gem(0,-20,12,gold);gem(0,-20,7,cream)}
  rounded(c,-21,-9,42,11,4,gold);line(c,[[-17,-2],[17,-2]],cream,2);dot(0,-5,4,ink);c.restore();
}
function drawFive(c,l,s,t){
 for(let i=0;i<6;i++){
  const [x,h,a]=meadowLayout(l)[i],y=terrainY(l.map,x),head=meadowHead(l,i,t)
  const px=head.x,py=head.y
  c.beginPath();c.moveTo(x,y+3);c.quadraticCurveTo(x-a*.45,y-h*.62,px,py);c.strokeStyle='#547a48';c.lineWidth=1.9;c.stroke()
  for(let j=0;j<2;j++){
    c.save();c.translate(x+(px-x)*.18,y-8-j*6);c.scale((i+j)%2?1:-1,1);c.rotate(-.43-j*.18)
    ellipse(c,4,0,5.3,2.1,j?'#8fb05a':'#69964e');c.restore()
  }
  c.save();c.translate(px,py);c.rotate(i*2.14)
  for(let j=0;j<6;j++){c.rotate(Math.PI/3);ellipse(c,0,-4.4,2.85,3.98,j%2?'#fff5d5':'#fffbe6')}
  ellipse(c,0,0,3.7,3.45,'#e6a14a');ellipse(c,-.7,-.9,2.4,1.8,'#ffd475');c.restore()
 }
}
function drawMeadowWings(c,l,s,t){
 const f=s.flight
 const q=f?.pose??{...meadowHead(l,2,t),air:0,beat:0,yaw:1.28}
 c.save();c.translate(q.x,q.y-(f?0:5));c.scale(1.05,1.05)
 paintedWings(c,q.yaw,q.beat,q.air,t,1-q.air,!t);c.restore()
}

function paintedWings(c,yaw,beat,air,clock,rest,calm){
  const side=Math.sin(yaw),front=Math.cos(yaw);
  const nod=Math.sin(beat-.8)*air;
  const open=smooth(unit((Math.cos(clock*1.52+.22)-.37)/.63));
  const angle=(1-air)*(1.36-.98*open+.045*Math.sin(clock*3.1))+air*(.56+.86*Math.cos(beat));
  const lean=side*(.04+air*.22+.09*nod);
  c.save();c.rotate(-lean);
  function pair(s){
    const far=s*side<0;
    function project(a){
      const span=Math.cos(a),up=Math.sin(a);
      c.transform(s*front*span-side*.34*up,s*side*.48*span-.93*up,-side*.9,front*.94+side*side*.21,0,0);
    }
    const edge=far?'#744961':'#844763';
    c.save();project(angle+.11*air*Math.sin(beat-.45));
    c.fillStyle=edge;c.beginPath();c.moveTo(0,0);c.bezierCurveTo(8,-5,17,-1,13,6);c.bezierCurveTo(9,14,2,11,0,4);c.fill();
    c.fillStyle=far?'#cc695b':'#f28a70';c.beginPath();c.moveTo(1,1);c.bezierCurveTo(9,-3,15,0,10,6);c.bezierCurveTo(6,11,3,7,1,1);c.fill();
    ellipse(c,7,4.6,1.7,1.6,'#ffe7a7');c.restore();
    c.save();project(angle);
    c.fillStyle=edge;c.beginPath();c.moveTo(0,2);c.bezierCurveTo(1,-5,15,-18,19,-13);c.bezierCurveTo(23,-7,15,1,9,2);c.quadraticCurveTo(5,3,0,2);c.fill();
    c.fillStyle=far?'#e59249':'#ffb651';c.beginPath();c.moveTo(1,0);c.bezierCurveTo(6,-6,16,-14,16,-9);c.quadraticCurveTo(15,-3,10,-1);c.fill();
    ellipse(c,15,-9,1.7,2.2,'#fff3bb');ellipse(c,16,-4,1,1.2,'#ffdea0');
    line(c,[[2,0],[11,-4]],'#a956484f',.75);c.restore();
  }
  pair(side<0?1:-1);
  const dx=side*5,dy=-front*4.8-side*side*1.15;
  line(c,[[-dx*1.24,-dy*1.24],[0,0],[dx,dy]],'#613e48',2.4);
  for(const s of [-1,1]){
    const tip=dx+side*4+s*front*3,ty=dy-4+s*side*1.6+.5*Math.sin(clock*3+s);
    line(c,[[dx,dy],[tip-side,ty+1],[tip,ty]],'#553747',.68);
    ellipse(c,tip,ty,.64,.65,'#553747');
    if(rest>.05)line(c,[[s*1.5,0],[s*3,rest*2],[s*3+side,rest*4.6]],'#623c40',.72);
  }
  ellipse(c,dx,dy,1.94,1.85,'#543447');ellipse(c,dx+.5,dy-.55,.56,.58,'#fff5cf');
  pair(side<0?-1:1);c.restore();
}
export function butterflyPoint(spot,p,actor=null){
  return meadowPose(spot,p,actor);
}
function meadow(c,spot,t,clock=t,actor=null){
  const {calm}=spot;
  const p=spot.guest==='butterfly'?unit(t/spot.duration):0;
  let {x,y,air,beat,lift,first,perch,yaw}=meadowPose(spot,p,actor,clock);
  if(!actor)y-=2.5;
  const flight=first?actor.firstFlight:null;
  for(const s of [-1,1]){
    const bend=spot.flight?0:1.5*Math.max(0,1-Math.abs(x-44*s)/12)*(1-air)*(1-lift);
    const turn=actor?flowerTouch(actor,spot.x+s*44,terrainY(actor.map,spot.x)):0;
    const contact=unit(1-Math.abs(x-44*s)/18)*(1-air)*(1-lift);
    x+=24*Math.sin(turn)*contact;y+=(bend+24*(1-Math.cos(turn)))*contact;
    c.save();c.translate(s*44,bend);c.rotate(turn);
    const rootY=spot.rootY===undefined?1:spot.rootY-bend;
    line(c,[[s*6,rootY],[s*3,-12],[0,-24]],'#57835e',2);
    ellipse(c,s*7,-10,6,2.4,'#86aa61');
    for(let i=0;i<6;i++)ellipse(c,5*Math.cos(i*TAU/6),-24+4*Math.sin(i*TAU/6),3.7,3,'#fff5d5');
    ellipse(c,0,-24,3.8,3,'#e6a957');c.restore();
  }
  if(first){
    const turn=flowerTouch(actor,spot.x+96,actor.platforms[0][1]);
    const contact=unit(1-Math.abs(x-96)/18)*(1-air)*(1-lift);
    x+=32*Math.sin(turn)*contact;y+=32*(1-Math.cos(turn))*contact;
    c.save();c.translate(96,perch+32);c.rotate(turn);c.translate(-110,81);
    line(c,[[110,-81],[111,-97],[110,-113]],'#5b9158',1.8);
    for(let i=0;i<6;i++)ellipse(c,110+5*Math.cos(i*TAU/6),-113+4*Math.sin(i*TAU/6),3.7,3,'#fff5d5');
    ellipse(c,110,-113,3.8,3,'#e6a957');c.restore();
    const a=flight?.first&&!spot.escape?unit(flight.age/.68):0;
    if(a>0&&a<1){c.save();c.globalAlpha=Math.sin(Math.PI*a);
    for(let j=0;j<6;j++)ellipse(c,-44+(j-2.5)*7*a,-32-a*(16+11*Math.sin(j*4)),1,1,'#ffec93');c.restore()}
  }
  if(spot.flight)return;
  c.save();c.translate(x,y);
  c.scale(1.05,1.05);
  paintedWings(c,yaw,beat,air,clock,1-air,calm);
  c.restore();
}
// Each silhouette is relative to the landing point, so guests can use the same flight path.
const roosts=[
  {height:268,root:-141,bend:-190,fork:-112,bark:'#527c6b',green:'#628e71',
    clusters:[[-157,-91,92,69],[-85,-135,100,53],[97,-104,78,53]]},
  {height:242,root:116,bend:85,fork:126,bark:'#758a71',green:'#749775',
    clusters:[[141,-50,60,54],[114,-121,66,79],[64,-164,55,53]]},
  {height:279,root:-115,bend:-44,fork:-98,bark:'#537c70',green:'#548775',
    clusters:[[-136,-66,78,56],[-68,-109,105,66],[74,-93,100,45]]},
  {height:247,root:124,bend:193,fork:89,bark:'#59796d',green:'#799c72',
    clusters:[[153,-81,71,68],[42,-131,101,56],[-104,-85,63,38]]},
  {height:261,root:-121,bend:-162,fork:-138,bark:'#678779',green:'#6a9572',
    clusters:[[-178,-50,52,55],[-129,-120,73,71],[-56,-152,66,53],[82,-103,57,40]]}
];
function roostTree(c,variant,height){
  const {root,bend,fork,bark,clusters}=roosts[variant];
  const sign=Math.sign(root),base=height+82,wide=[38,21,30,31,24][variant];
  patch(c,bark,root-wide,base,[bend-wide*.5,130,fork-19,74,fork-12,-70],
    [fork-6,-90,fork+13,-90,fork+13,-65],[fork+14,58,bend+wide*.7,155,root+wide,base]);
  patch(c,'#e1e4a834',root-wide*.65,base,[bend-22,140,fork-12,65,fork-7,-62],
    [fork-11,64,bend-5,145,root-4,base]);
  for(const [x,y] of clusters){
    const from=x*sign<0?22:-16;
    patch(c,bark,fork,from,[fork*.68,from-55,x*.54,y+9,x,y-5],
      [x*.67,y+28,fork*.59,from-42,fork,from+29]);
  }
  // The upper edge passes directly under the owl's feet.
  c.save();c.scale(-sign,1);
  patch(c,bark,-Math.abs(fork)-5,-38,[-75,-8,-51,0,0,0],[22,0,48,-12,65,-21],
    [53,-8,20,7,0,7],[-59,7,-73,-6,-Math.abs(fork),-11]);
  line(c,[[-45,0],[-34,-17],[-17,-24]],bark,3);
  for(const [x,y] of [[-33,-19],[-21,-25],[54,-17],[65,-22]]){
    ellipse(c,x,y,9,4,'#a5bd77');
  }
  c.restore();
  if(variant===1){
    for(let i=0;i<5;i++)line(c,[[111+i*2,53+i*34],[121+i*2,51+i*34]],'#435e564d',3);
  }
  if(false){
    ellipse(c,115,94,12,21,'#456858');ellipse(c,115,98,8,15,'#395f52');
  }
}
function roostLeaves(c,variant){
  const {green,clusters}=roosts[variant]??variant;
  for(const [x,y,w,h] of clusters){
    c.save();c.translate(x,y);c.scale(w/100,h/70);
    patch(c,green,-99,2,[-103,-41,-59,-70,-18,-61],[39,-86,99,-48,98,-2],
      [110,38,53,61,17,59],[-41,77,-102,50,-99,2]);
    patch(c,'#e6e89132',-88,3,[-76,-44,-31,-54,4,-43],[43,-60,81,-29,84,-10],
      [32,-28,17,11,-22,-1],[-45,-8,-64,6,-88,3]);
    patch(c,'#294f4324',-91,23,[-24,26,10,55,94,9],[76,68,-58,81,-91,23]);
    c.restore();
    for(let i=0;i<4;i++){
      c.save();c.translate(x+w*(i*.15-.36),y+h*(.12+.09*Math.sin(i*3+x)));
      c.rotate(.53*Math.cos(i*3));ellipse(c,0,0,5,2.4,'#d3df8a96');c.restore();
    }
    if(variant===2)for(let i=0;i<3;i++)ellipse(c,x+w*.42+i*6,y+9+i%2*4,3.3,3.6,'#cb9272');
    if(variant===4)for(let i=0;i<4;i++){
      const dx=x+w*(i*.35-.55),dy=y+h*.52;
      const len=19+13*Math.cos(i*3+x);
      line(c,[[dx,dy],[dx-3,dy+len]],green,2);
      for(let j=0;j<3;j++)ellipse(c,dx-3+j%2*5,dy+len-j*6,4,6,'#87a976');
    }
  }
}
function canopyVisit(c,spot,t){
  const variant=spot.roost??0;
  const height=roosts[variant].height;
  c.save();c.translate(0,-height);
  roostTree(c,variant,height);
  if(spot.guest){
    const owl=spot.guest==='owl',p=t/spot.duration;
    // Fly between the outer crowns, accounting for asymmetric trees.
    const leaving=p>.64;
    const side=leaving?spot.face:-spot.face;
    const [cx,cy]=roosts[variant].clusters.reduce((a,b)=>side*b[0]>side*a[0]?b:a);
    const flight=smooth(unit(leaving?(p-.64)/.36:1-p/.34));
    const beat=Math.sin(t*(spot.calm?8:12));
    const arc=Math.sin(flight*Math.PI);
    const x=cx*flight-(side*cx<0?arc*34:0);
    const y=(cy+(owl?17:9))*flight+arc*(8+beat*3);
    const facing=side*cx<0&&flight>.3?-spot.face:spot.face;
    c.save();c.translate(x,y);c.scale(facing,1);
    if(owl){
      const spread=smooth(unit(flight*7))*smooth(unit((1-flight)*5));
      for(const s of [-1,1]){
        c.save();c.translate(s*9,-14);c.scale(s*(.43+.57*spread),.52+.48*spread);
        c.rotate(1.35*(1-spread)+spread*(.64*beat-.24));
        c.fillStyle='#375b5a';c.beginPath();c.moveTo(-2,0);
        c.bezierCurveTo(5,-11,19,-9,29,-5);
        c.quadraticCurveTo(26,0,19,1);c.quadraticCurveTo(20,5,12,5);
        c.quadraticCurveTo(6,9,-2,4);c.fill();
        line(c,[[6,-3],[14,-3],[21,-4]],'#62877b',1.8);c.restore();
      }
      ellipse(c,0,-13,13,13,'#345856');ellipse(c,0,-10,9,9,'#496e62');
      for(const s of [-1,1])line(c,[[s*4,-3],[s*6,0],[s*3,0]],'#395e58',2);
      c.translate(0,-23);c.rotate(.19*Math.sin(t*3)*(1-spread));
      ellipse(c,0,0,15,12,'#385e5b');
      path(c,[[-14,-3],[-15,-14],[-4,-9],[6,-9],[15,-14],[14,-3]],'#385e5b');
      for(const s of [-1,1]){
        const eye=s*6;ellipse(c,eye,0,6.6,7,'#fff0cf');
        const blink=Math.abs(t-spot.duration*.5)<.09;
        ellipse(c,eye+Math.cos(t*2),0,3.3,blink?.6:4,'#303749');
        if(!blink)ellipse(c,eye+1,-1.7,1.1,1.1,'#fff');
      }
      path(c,[[-3,4],[3,4],[0,8]],'#719181');
    }else{
      ellipse(c,0,-7,11,7,'#426962');ellipse(c,7,-13,6,6,'#426962');
      path(c,[[12,-14],[19,-11],[12,-10]],'#426962');
      line(c,[[0,-8],[-15,-5-flight*(9+beat*12)]],'#628b7b',6);
      ellipse(c,9,-14,1.3,1.3,'#eee8c2');
    }
    c.restore();
  }
  roostLeaves(c,variant);
  c.restore();
}
function fernVisit(c,spot,t,visibility){
  c.save();c.translate(0,-71);
  ellipse(c,0,85,202,85,'#91b299');
  ellipse(c,-65,86,122,77,'#8baa8c');
  const {guest,face,duration}=spot;
  const p=guest?t/duration:0;
  const start=smooth(unit(p/.4)),end=smooth(unit((p-.61)/.39));
  const progress=(start+end)/2;
  const stride=progress*TAU*3;
  const ink='#345b55';
  if(guest&&visibility>0){
    c.save();c.scale(face,1);c.globalAlpha*=visibility*.86;
    c.beginPath();c.rect(-130,-100,260,100);c.clip();
    const hop=guest==='bunny'?16:guest==='deer'?3:1.5;
    c.translate(176*progress-88,26*(1-smooth(unit(Math.min(p,1-p)/.12)))-2-hop*Math.sin(stride)**2);
    const eye=(x,y)=>ellipse(c,x,y,1.5,Math.abs(p-.52)<.012?.45:1.8,'#fff2bb');
    if(guest==='deer'){
      for(const s of [-1,1])for(const leg of [-1,1]){
        const dx=leg*s*6*Math.sin(stride);
        line(c,[[s*12,-21],[s*13+dx,-10],[s*14+dx*1.6,-1]],ink,3);
      }
      ellipse(c,0,-23,21,10,ink);
      ellipse(c,-19,-27,5,4,'#628575');
      c.save();c.translate(13,-24);
      c.rotate(.12*Math.sin(stride)+.86*Math.sin(Math.PI*unit((p-.4)/.21))**2);
      path(c,[[-8,2],[4,-23],[11,-22],[6,4]],ink);
      ellipse(c,9,-23,10,8,ink);ellipse(c,17,-20,8,4,ink);
      for(const s of [-1,1]){
        c.save();c.translate(8+s*4,-28);c.rotate(s*.72+.13*Math.sin(5*t));
        ellipse(c,0,-6,3.8,9,ink);c.restore();
      }
      eye(13,-25);c.restore();
      for(const [x,y] of [[-12,-26],[-6,-23],[-1,-27]])ellipse(c,x,y,1.5,1.1,'#729585');
    }else if(guest==='bunny'){
      ellipse(c,-13,-10,5,5,'#628575');ellipse(c,-3,-12,12,14,ink);
      ellipse(c,5,-25,12,10,ink);ellipse(c,3,-2,11,3,ink);
      for(const s of [-1,1]){
        c.save();c.translate(4+s*4,-30);c.rotate(s*.23-.4*Math.sin(stride)**2+.1*Math.sin(t*5));
        ellipse(c,0,-8,3.8,13,ink);c.restore();
      }
      eye(10,-27);
    }else{
      ellipse(c,-3,-11,17,13,ink);
      for(let i=0;i<8;i++){
        c.save();c.translate(-3,-8);c.rotate(-1.65+i*.36);
        path(c,[[-6,-9],[-6,-22],[6,-10]],ink);c.restore();
      }
      c.translate(0,1.8*Math.sin(t*6));
      ellipse(c,12,-9,10,8,ink);ellipse(c,22,-8,3,3,ink);eye(15,-12);
    }
    c.restore();
  }
  ellipse(c,0,79,177,80,'#83a887');
  // Both ends of the path are hidden by leaves, even between visits.
  for(const s of [-1,1]){
    c.save();c.translate((spot.x===536?108:88)*s,0);c.scale(s,1);
    const rustle=guest?smooth(unit(Math.min(p,1-p)/.1))*Math.max(0,1-Math.abs(176*progress-88-88*s*face)/40):0;
    for(let i=-3;i<=3;i++){
      c.save();c.translate(i*7,4);c.rotate(i*.23+.06*rustle*Math.sin(8*t+i));
      ellipse(c,0,-26,14,36+4*Math.cos(i*3),i%2?'#69956f':'#729e72');
      line(c,[[0,0],[0,-43]],'#89af7d',1.6);c.restore();
    }
    c.restore();
  }
  for(let i=-10;i<=10;i++){
    c.save();c.translate(i*10,0);c.rotate(.65*Math.sin(i*4));
    ellipse(c,0,-5,7,10+3*Math.cos(i*3),i%2?'#689269':'#82a773');c.restore();
  }
  c.restore();
}
const burrSlots={
 hedgehog:[[-30,-17,-1.35],[-36,-33,-1.07],[-25,-49,-.56],[-7,-55,-.15],[8,-49,.45]],
 bunny:[[-23,-14,-1.23],[-16,-26,-.96],[-19,-39,-1.34],[-20,-54,-.89],[-6,-8,-.4]],
 owl:[[-20,-32,-1.37],[-14,-17,-1.1],[0,-9,-.15],[14,-17,1.1],[24,-31,1.33]]
};
function drawBurrs(c,type,list,now,ball=false){
 for(const b of list||[]){
   if(now<=b.born||now>=b.end)continue;
   const a=smooth(unit((now-b.born)/.135)),fade=smooth(unit((b.end-now)/.68));
   const [x,y,angle]=burrSlots[type][b.slot];
   c.save();
   if(ball){c.rotate((b.slot-2)*.92);c.translate(0,-22)}
   else {c.translate(x,y);c.rotate(angle)}
   c.rotate(b.tilt+.16*(1-a));c.globalAlpha*=fade;
   const z=(.52+.48*a)*(.56+.44*fade);c.scale(z,z);
   patch(c,'#80485e',-5,0,[-4,-6,-2,-12,0,-12],[3,-12,5,-4,5,0],[4,3,-4,3,-5,0]);
   patch(c,'#ed94a0',-3,0,[-3,-4,-1,-10,0,-10],[2,-9,3,-3,3,0],[1,1,-1,1,-3,0]);
   ellipse(c,0,-10,2.4,2.4,'#ffe7a7');c.restore();
 }
}

function pitHazards(c,level,foreground=false){
  const hit=level.pitHit;
  for(const [index,[a,b,y]] of (level.map?.pits??[]).entries()){
    if(foreground!==(index%2===0))continue;
    const {age,active,rise,dir,headX}=pitPose(level,index,a,b);
    c.save();c.translate(a,y);
    const width=b-a;
    if(index%2===0){
      const headY=-16-12*rise;
      c.save();c.translate(headX,headY);c.scale(dir,1);
      for(const [color,size] of [['#426552',15],['#88a859',10]]){
        c.beginPath();c.moveTo(-26,12+16*rise);c.quadraticCurveTo(-11,11+14*rise,-6,1);
        c.strokeStyle=color;c.lineWidth=size;c.lineCap='round';c.stroke();
      }
      ellipse(c,0,0,13,10,'#88a859');ellipse(c,4,-3,3.8,4.6,'#fff2bf');
      ellipse(c,5,-3,1.8,3.2,'#294740');
      const open=active?Math.sin(Math.PI*unit(age/.19)):0;
      ellipse(c,9,3,5,.65+3*open,'#80504a');
      if(!active)line(c,[[12,3],[17,5],[21,3]],'#db887f',1.6);
      c.restore();
    }
    for(let i=0;i<11;i++){
      const x=11+i*(width-22)/10;
      const recoil=active?rise*Math.max(0,1-Math.abs(x-(hit.x-a))/55):0;
      c.save();c.translate(x,-1);
      if(index%2){
        c.rotate(.23*Math.cos(i*3));
        const h=14+i%3*3+9*recoil;
        patch(c,'#714e69',-8,1,[-7,-6,-2,-h,0,-h],[3,-h,8,-4,8,1]);
        patch(c,'#d58a92',-5,-3,[-5,-8,-2,-h+3,0,-h+3],[2,-h+4,5,-7,5,-3]);
        ellipse(c,0,-h+2,2,2,'#ffe0a6');
      }
      const s=level.pitLeaves?.[index]?.[i];
      const press=s?.press||0,lean=s?.bend||0,side=i%2?1:-1;
      c.translate(0,1);
      const h=index%2?11:17+i%3*1.6;
      const dx=h*(.47*side*(1-press)+.9*lean);
      const dy=-h*(.88-.62*press);
      const midX=dx*.34,midY=dy*.61;
      const w=index%2?4.7:6.5;
      const nx=w*(1-.65*press),ny=w*dx/h;
      patch(c,i%2?'#508262':'#699447',0,1,
        [midX-nx*1.7,midY-ny*1.7,dx-nx,dy-ny,dx,dy],
        [dx+nx,dy+ny,midX+nx*1.7,midY+ny*1.7,0,1]);
      line(c,[[0,0],[midX,midY],[dx*.76,dy*.82]],'#b2c877',1.45);
      c.restore();
    }
    c.restore();
  }
}
function lightOnGrass(c,level,time,bleed){
  const map=level.map;
  c.save();
  // Clip the moving light to the grass strip, including its slopes.
  c.beginPath();
  for(const [x,y] of map.profile)c.lineTo(x,y);
  for(let i=map.profile.length-1;i>=0;i--){
    const [x,y]=map.profile[i];
    c.lineTo(x,y+16);
  }
  c.closePath();
  c.clip();
  c.beginPath();
  c.rect(0,0,map.width,540);
  for(const [a,b] of map.pits||[])c.rect(a-1,0,b-a+2,540);
  if(map.stones?.length){
    const from=map.stones[0][0],to=map.stones[map.stones.length-1][1];
    c.rect(from,0,to-from,540);
  }
  c.clip('evenodd');
  const logs=level.platforms??map.platforms;
  // Project shadows onto the clipped grass strip in the same sheared coordinates.
  for(const [x,y,w] of logs){
    if(x+w+24<level.camera-bleed||x>level.camera+1180+bleed)continue;
    c.save();c.translate(x,y);c.transform(1,0,-.55,1,0,0);
    const shade=c.createLinearGradient(-24,0,w+24,0);
    shade.addColorStop(0,'#17463700');shade.addColorStop(.24,'#17463730');
    shade.addColorStop(.76,'#17463730');shade.addColorStop(1,'#17463700');
    c.fillStyle=shade;c.fillRect(-24,0,w+48,540-y);c.restore();
  }
  leafLight(c,level.camera,time,map,logs,bleed);
  c.restore();
}
function lightOnLog(c,x,y,w,logs,time){
  for(const glade of sunlight(logs.grove)){
    const {center,radius:r}=glade;
    const mid=center+.55*(445-y);
    if(mid+r<x-8||mid-r>x+w+8)continue;
    const wind=gladeWind(glade,time);
    for(const {offset,logW,logY} of glade.dots){
      const u=mid+offset+wind*4;
      const half=Math.min(u-x,x+w-u,logW);
      if(half<3)continue;
      if(logs.some(([a,b,d])=>b<y&&u+.55*(y-b)>a&&u+.55*(y-b)<a+d))continue;
      c.save();c.globalAlpha*=(.73+.1*wind)*unit(half/12);
      fleck(c,u,y+2+logY,half,4.5);c.restore();
    }
  }
}
// Cache local outlines only. The camera, spray and water clock remain live.
const bankRocks=new WeakMap(),falls=new WeakMap();
function bankRock(stone,span,depth){
 let art=bankRocks.get(stone);
 if(!art||art.span!==span||art.depth!==depth){
   art={span,depth,
     base:reusablePatch(0,depth+6,[-2,depth*.7,0,9,10,3],[22,-2,span-17,-2,span-9,3],
      [span+2,10,span,depth-10,span,depth+5],[span-20,depth+10,9,depth+9,0,depth+6]),
     side:reusablePatch(1,depth-7,[4,13,6,4,16,2],[36,-2,span-17,-1,span-9,3],
      [span-3,11,span-13,depth-11,span-31,depth-9],[50,depth-13,27,depth+2,1,depth-7]),
     top:reusablePatch(7,7,[11,-4,span-11,-4,span-7,6],[span-13,13,21,15,7,7]),
   };
   bankRocks.set(stone,art);
 }
 return art;
}
function drawTrail(c,map,width,time,level,bleed=0,left=bleed?-960-bleed:0){
  if(!map.profile){ground(c,0,map.ground,width,110,-left);return;}
  // Extend the first trail through the clearing, keeping every tuft and
  // soil mark anchored to the same world coordinates across the handoff.
  // Only the two lips and the floor belong to the path inside a pit.
  const points=[...map.profile.filter(([x])=>!map.pits?.some(([a,b])=>x>=a&&x<=b)),[width,map.ground]];
  if(left<0)points.unshift([left,map.ground]);
  for(const [a,b,y] of map.pits||[]){
    const lip=terrainY(map,a-1);
    const hollow=c.createLinearGradient(0,lip,0,y);
    hollow.addColorStop(0,'#83a887');hollow.addColorStop(1,'#42695c');
    rounded(c,a-9,lip-5,b-a+18,y-lip+10,9,hollow);
    for(let i=0;i<7;i++){
      const left=a+11+i*(b-a-24)/6;
      ellipse(c,left,lip,17,9+4*Math.sin(i*3),'#83a887');
      line(c,[[left,lip],[left+5,lip+11],[left+4,lip+18+7*Math.sin(i)]],'#719c60',3);
    }
  }
  for(const [a,b,y] of map.pits||[]){
    // The floor closes the soil polygon but breaks both strokes at the banks.
    points.push([a-.01,terrainY(map,a-.01)],[a,y,true],[b,y,true],[b+.01,terrainY(map,b+.01)]);
  }
  points.sort((a,b)=>a[0]-b[0]);
  // The flat section matches the soil and grass beyond the first arena.
  const soil=c.createLinearGradient(0,map.ground,0,map.ground+110);
  soil.addColorStop(0,'#496853');soil.addColorStop(1,'#243f39');
  path(c,[...points,[width,580],[left,580]],soil);
  function turfEdge(offset,color,thickness){
    c.strokeStyle=color;c.lineWidth=thickness;c.lineJoin='round';
    c.lineCap=map.pits?.length?'butt':'round';
    c.beginPath();
    let start=true;
    for(const [x,y,floor] of points){
      if(floor){start=true;continue;}
      if(start)c.moveTo(x,y+offset);
      else c.lineTo(x,y+offset);
      start=false;
    }
    c.stroke();
  }
  turfEdge(8,'#719c60',17);
  turfEdge(2,'#c7da83',5);
  const start=Math.max(left,level.camera-30-bleed);
  const end=Math.min(width,level.camera+990+bleed);
  for(let x=14+28*Math.floor(start/28);x<end;x+=28){
    if(Math.abs(x-map.snailX)<25||map.stones?.some(([a,b])=>x>=a&&x<=b))continue;
    const y=terrainY(map,x);
    const lean=brush(level,x,y);
    c.strokeStyle='#a6c970';c.lineWidth=2;c.lineCap=c.lineJoin='round';
    c.beginPath();c.moveTo(x-5+4*lean,y-3);c.lineTo(x,y+1);c.lineTo(x+5+5*lean,y-6);c.stroke();
    ellipse(c,x,y+34+14*Math.sin(x),5,2.4,'#719c6066');
  }
  if(!map.waterfall)return;
  // Stone lips overhang their collision boxes. Include the extra world visible on wide screens.
  const west=level.camera-bleed,east=level.camera+960+bleed;
  if(east<map.stones[0][0]-12||west>map.stones[map.stones.length-1][1]+12)return;
  const [a,b]=map.waterfall,y=terrainY(map,(a+b)/2),w=b-a;
  for(const stone of map.stones){
    const [left,right,top]=stone;
    if(right+12<west||left-12>east)continue;
    const span=right-left,depth=y-top;
    c.save();c.translate(left,top);
    const rock=bankRock(stone,span,depth);
    rock.base(c,'#466762');
    rock.side(c,'#709086');
    rock.top(c,'#a4b99e');
    line(c,[[19,4],[42,3],[54,4]],'#d2dabb',2);
    line(c,[[span-34,12],[span-42,21],[span-34,24]],'#58766c',2);
    ellipse(c,30,22,6,3,'#8da399');ellipse(c,42,19,3,2,'#8da399');
    c.restore();
  }
  if(b+18<west||a-18>east)return;
  c.save();c.translate(a,y);
  let art=falls.get(c);
  if(!art||art.w!==w){
  const water=c.createLinearGradient(0,-12,0,132);
  water.addColorStop(0,'#def9ef');water.addColorStop(.15,'#96d9d4');
  water.addColorStop(.6,'#509cae');water.addColorStop(1,'#75c6c6');
  const flow=reusablePatch(0,-6,[w*.3,-13,w*.7,-13,w,-6],[w-6,43,w+3,99,w+5,150],
    [w,152,0,152,-5,150],[-2,87,6,40,0,-6]);
    art={w,water,flow};
    falls.set(c,art);
  }
  art.flow(c,art.water);
  for(let i=0;i<11;i++){
    const x=5+(w-10)*i/10;
    const top=5+(time*(88+i%4*24)+i*91)%141;
    c.strokeStyle=i%2?'#f1ffff9c':'#d5f6ec66';c.lineWidth=2+i%3;
    c.lineCap=c.lineJoin='round';c.beginPath();c.moveTo(x,top);c.lineTo(x,top+12+i%3*12);c.stroke();
  }
  ellipse(c,w/2,-7,w*.52,6,'#b5e7db');
  for(let i=0;i<13;i++){
    const x=i*w/12;
    ellipse(c,x,Math.sin(time*4+i)*2-4,7,4+i%3,'#e0f6e8');
    ellipse(c,x,4+Math.sin(time*3+i)*2,6,4,'#a4ddd8');
    const t=(time*.9+i*.38)%1;
    ellipse(c,x+(i%2?1:-1)*t*9,-6-12*Math.sin(t*Math.PI),1.6,2,'#def9ef');
  }
  c.restore();
}
// Offsets are relative to the fork of the first sky tree on each trail.
function squirrelHome(c,tree,stage,t,depth=0){
 const [dx,dy,tilt,size]=[[-4,7,-.09,1.12],[16,22,-.18,.98],[10,22,.06,1.06]][stage-1];
 const small=stage===2;
 const E=(...v)=>ellipse(c,...v),P=(...v)=>patch(c,...v),L=(...v)=>line(c,...v),T=(x,y,r=0,s=1)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s)},R=()=>c.restore();
 const sin=Math.sin,gate=(a,b)=>smooth(unit((a)/b)),pulse=(a,b)=>sin(Math.PI*unit(a/b))**2,blink=(a)=>1-.95*pulse(a%3.82-2.1,.19);
 function nut(x,y,r,z){T(x,y,r,z);E(0,0,4,5,'#c28745');E(-1.6,-1,.87,2,'#efbd76');L([[0,-3],[1,-7]],'#674031',1.3);E(0,-3,5,2.4,'#825133');R()}
 T(tree.fork+dx,dy-tree.height,tilt,size);
 P(tree.bark,-6,-28,[-12,-22,-27,-14,-19,10],[-15,22,-14,28,-13,29],[-14,34,8,22,14,15],[24,3,17,-7,11,-19],[9,-22,5,-27,-6,-28]);
 function grain(x,y,a,b,d,e,u,v,color,width){
   c.beginPath();c.moveTo(x,y);c.bezierCurveTo(a,b,d,e,u,v);
   c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.stroke();
 }
 grain(-7,-38,-5,-23,-24,-10,-16,6,'#a9bc8263',1.45);
 grain(6,-26,14,-12,28,2,2,23,'#244d4266',1.4);
 grain(-12,16,-7,21,-4,24,-10,33,'#a9bc8255',1.7);
 const shade=c.createLinearGradient(-3,-18,4,20);
 shade.addColorStop(0,small?'#345346':'#354f44');
 shade.addColorStop(1,small?'#536c55':'#496457');
 c.beginPath();
 if(small){
   c.moveTo(-5,-16);c.bezierCurveTo(9,-20,16,-11,13,0);c.bezierCurveTo(12,9,4,14,-7,12);c.bezierCurveTo(-17,11,-17,-12,-5,-16)
 }else{
   c.moveTo(2,-20);c.bezierCurveTo(13,-18,18,-2,13,9);c.bezierCurveTo(8,19,-7,23,-13,12);c.bezierCurveTo(-20,-2,-7,-21,2,-20)
 }
 c.fillStyle=shade;c.fill();c.save();c.clip();
  const a=(t+1.3)%11,peek=gate(a,.96)*(1-gate(a-8,1.12))*(1-smooth(depth));
  T(1,11+39*(1-peek)+.6*sin(t*2.4),.15*sin(t*1.6));
  T(4,4,.23*sin(t*2.4));P('#bb5f32',0,2,[20,-1,18,-28,8,-26],[0,-25,-2,-17,5,-15],[12,-12,1,-9,0,2]);E(8,-21,5,4,'#e69b54');R();
  E(-3,-1,9,12,'#ca703a');E(-5,1,6,9,'#f3c68a');
  const snack=q=>gate(q,.34)*(1-gate(q-1.26,.41));
  const lift=snack(a-2.05)+snack(a-5.73);
  const bite=pulse(a-2.42,.23)+pulse(a-2.74,.22)+pulse(a-3.04,.24)+pulse(a-6.12,.25)+pulse(a-6.51,.26);
  const lid=q=>gate(q,.085)*(1-gate(q-.19,.125));
  const closed=lid(a-1.65)+lid(a-3.42)+lid(a-4.97)+lid(a-5.31)+lid(a-6.85);
  const glance=pulse(a-3.93,1.04);
  T(-5+glance-.6*lift,-10-.57*sin(t*2)+.24*lift+2.2*bite,-.15+.27*glance-.11*lift-.13*bite);
  for(let z of [-1,1]){T(z*5,-6,z*.27+.15*z*glance);P('#bb622e',-3,4,[-4,-2,-2,-7,0,-8],[3,-5,4,2,3,4]);E(0,-1,1.5,4,'#edaa76');R()}
  E(0,0,9,8,'#da8244');E(-3,3,7+.43*bite,4.6,'#ffe0ab');E(-6,1,1.6,1.2,'#533a32');
  for(const [x,r] of [[1,2.23],[-7,1.65]]){
    if(closed<.8)eye(c,x,-1,r,(1-closed)*(1-.26*bite));
    else L([[x-r,-1.2],[x,-.55],[x+r,-1.2]],'#533a32',1.14);
  }
  E(-4.3,3.83,1.35,.42+.91*(lift-bite*.8),'#83452d');R();
  T(-5.3-2.8*lift,4.15-5.22*lift-.6*bite+.36*sin(t*3),.25-.35*lift+.1*bite);
  nut(0,0,.12,.92);
  for(const z of [-1,1])E(4.1*z,.6,2.34,2.83,'#e69854');
  R();R();R();
  if(small){
   P('#608467',-16,9,[-7,12,8,12,15,4],[12,16,-8,20,-16,9]);
   L([[-11,10],[-4,12],[4,11]],'#a1b47e',1)
  }
  R();
 }

function forestVisitors(c,level,floor,time,visibility,bleed){
  const home=level.visits?.find(spot=>spot.place==='sky');
  for(const spot of level.visits||[]){
    if(Math.abs(spot.x-level.camera-480)>bleed+(spot.place==='flowers'?610:740))continue;
    // A reduced-motion background still needs each visit's own simulation clock.
    const {age=0,place}=spot;
    const visitor=time===0?{...spot,calm:true}:spot;
    c.save();c.translate(spot.x,level.map?terrainY(level.map,spot.x):floor);
    if(place==='flowers')meadow(c,visitor,age,level.elapsed??time,level);
    if(place==='sky')canopyVisit(c,visitor,age);
    if(spot===home&&level.stage===1){
      squirrelHome(c,roosts[spot.roost??0],level.stage,level.elapsed??time,level.den?.depth);
    }
    if(place==='fern'){
      fernVisit(c,visitor,age,visibility);
      if(spot.x===536){
        const dip=Math.sin(Math.PI*unit((age-3.28)/1.4))**2;
        c.save();c.translate(41,-71);c.rotate(.19*dip);
        line(c,[[0,0],[0,-9],[4,-15],[8,-13]],'#527e45',1.5);
        patch(c,'#b097d3',8,-14,[4,-14,5,-10,2,-7],[6,-8,6,-5,9,-7],[11,-4,11,-8,14,-7],[12,-12,10,-14,8,-14]);c.restore()
      }
    }
    c.restore();
  }
}
export function setSceneWidth(c,width){
  sceneMargins.set(c,Math.max(0,(width-960)/2));
}
export function drawLevel(c,level,config,time,options={}){
  const bleed=options.bleed??sceneMargins.get(c)??0;
  const map=level.map||config.level;
  // Keep tufts rooted just past the last visible column at the camera stop.
  const worldWidth=(options.worldWidth||map.width)+(bleed?bleed+30:0);
  if(!options.terrainOnly)background(c,trailOrigin(level.stage??1,map)+level.camera,time,options.cameraY||0,bleed,540,map.profile?level.platforms:[],level.camera,options.moteTime??(time||level.elapsed));
  c.save();c.translate(-level.camera,-(options.cameraY||0));
  if(!options.sharedGround){
    extras(c,level,time,true,bleed);
    forestVisitors(c,level,config.level.ground,time,options.visitorAlpha??1,bleed);
    extras(c,level,time,false,bleed);
  }
  if(!options.sharedGround&&options.cameraY>0){
    c.fillStyle='#243f39';
    c.fillRect(-bleed-960,map.ground+108,worldWidth+bleed+960,options.cameraY+2);
  }
  if(!options.sharedGround)drawTrail(c,map,worldWidth,time||level.elapsed*.45,level,bleed,options.join?0:undefined);
  if(map.profile)lightOnGrass(c,level,time,bleed);
  // Keep a margin for overhanging art and knockback.
  const visibleLeft=level.camera-100-bleed,visibleRight=level.camera+1060+bleed;
  const logs=level.platforms??config.level.platforms;
  for(let i=0;i<logs.length;i++){
    const [x,y,w]=logs[i];
    if(x+w>=visibleLeft&&x<=visibleRight){
      ground(c,x,y,w,27,0,logStyle(level,i));
      if(map.profile)lightOnLog(c,x,y,w,level.platforms??map.platforms,time);
    }
  }
  for(const x of map.sprigs){
    if(x<visibleLeft||x>visibleRight)continue;
    if(map.pits?.some(([a,b])=>x>=a&&x<=b))continue;
    if(map.stones&&x>=map.stones[0][0]-35&&x<=map.stones[1][1]+15)continue;
    const y=terrainY(map,x);
    c.save();c.translate(x,y);
    for(let i=-1;i<=1;i++){
      c.save();c.rotate(i*.62+.22*Math.sin(x)+brush(level,x,y));
      patch(c,i?'#619a70':'#719c60',0,0,[-9,-8,-6,-19,-2,-24],[4,-17,6,-10,0,0]);c.restore();
    }
    c.restore();
    if(Math.cos(x)>0&&x!==50){
      rounded(c,x+18,y-14,8,15,4,'#ebd3a3');
      patch(c,'#cd7958',x+9,y-9,[x+12,y-27,x+32,y-27,x+35,y-9],[x+29,y-6,x+16,y-6,x+9,y-9]);
      for(const d of [-6,0,6])ellipse(c,x+22+d,y-17+Math.abs(d)*.5,2,1.6,'#ffe9bd');
    }
  }
  trailPlants(c,level,time,false,bleed);
  if(level.stage===3&&visibleLeft<1140){
    const patch=level.visits?.find(p=>p.place==='daisies')
    if(patch)drawFive(c,level,patch,time===0?0:level.elapsed)
  }
  const seedClock=level.elapsed+(options.entryTime??0);
  const showSeeds=level.dandelions?.some(p=>p.x>=visibleLeft-110&&p.x<=visibleRight+110);
  if(showSeeds)drawDandelions(c,level,time,seedClock,visibleLeft,visibleRight);
  pitHazards(c,level);
  for(const x of [map.checkpoint,map.second]){
    if(!x||x<visibleLeft-270||x>visibleRight+270)continue;
    const second=x===map.second,active=level.checkpoint===x;
    const flowerId=second?FLOWER_IDS[(FLOWER_IDS.indexOf(level.flowerId)+4)%FLOWER_IDS.length]:level.flowerId;
    checkpointFlower(c,{...level,flowerId,checkpointReached:level.checkpoint>=x,
      flowerStart:active?level.flowerStart:null,flowerTime:active?level.flowerTime:undefined,
      secondLamp:second},x,terrainY(map,x),time)
  }
  for(const b of level.berries)if(!b.taken&&b.x>=visibleLeft&&b.x<=visibleRight){const yy=b.y+Math.sin(time*3+b.x)*3;ellipse(c,b.x,yy,13,13,'#d89597');ellipse(c,b.x-3,yy-3,4,4,'#f5c2ad');path(c,[[b.x-4,yy-11],[b.x-9,yy-20],[b.x+4,yy-16],[b.x+8,yy-20],[b.x+7,yy-10]],'#b2c88b');}
  // Include the full halo and the animated picture on wide screens.
  const goal=map.goal;
  const alternate=level.passage&&level.passage!=='stag';
  const bounds=passageBounds[level.passage];
  const inFrame=alternate
    ?goal+bounds[1]>=level.camera-bleed&&goal-(level.stag.hintShow?560:bounds[0])<=level.camera+960+bleed
    :goal+310>=visibleLeft&&goal-390<=visibleRight;
  const showPassage=inFrame&&typeof Path2D==='function';
  const showPassageHint=showPassage&&level.stag.hintShow>0;
  if(showPassage){
    c.save();c.translate(goal,map.ground);
    // Drop tiles and paths belonging to the previous selection.
    if(paintKind!==level.passage){paintKind=level.passage;paintPassage=null}
    if(alternate){
      paintPassage??=createPassagePainter({ellipse,forestGlow,firekiss,budLeaf,sprig,tree,reusablePatch,unit,smooth,TAU});
      paintPassage(c,level,options.entryTime??0);
    }else drawStag(c,level,options.entryTime??0);
    c.restore();
    // Only the overlapping platform tufts go behind the hint. Actors still pass in front.
    if(showPassageHint){
      if(!options.deferPlants)trailPlants(c,level,time,true,bleed,true);
      c.save();c.translate(goal,map.ground);
      drawStagHint(c,level,level.stag);c.restore();
    }
  }
  for(const snake of level.snakes)if(snake.hp>0||snake.flee>0){
    if(snake.x<visibleLeft-100||snake.x>visibleRight+100)continue;
    const recovering=snake.kind==='red'&&snake.state==='recover';
    const red=snake.kind==='red'&&!recovering;
    const crouch=recovering?0:snake.duck||0;
    c.globalAlpha=snake.hp>0?1:Math.min(1,snake.flee);
    c.save();
    if(snake.onTrail){
      const rise=terrainY(map,snake.x+18)-terrainY(map,snake.x-18);
      c.translate(snake.x,snake.surfaceY);
      c.rotate(Math.atan2(rise,36));
      c.translate(-snake.x,-snake.surfaceY);
    }
    const hop=snake.hp<=0&&!snake.onTrail?Math.abs(Math.sin(time*16))*12:0;
    drawSnake(c,snake.x,snake.y+9-hop,time,red,1,snake.dir,snake.flash>0,
      {level:true,yellow:snake.kind==='yellow',purple:snake.kind==='purple',crouch,state:snake.state,stateTime:snake.stateTime});
    c.restore();
    if(time && snake.flash>0){
      const p=unit(1-snake.flash/.18);
      const y=snake.y-3+crouch*14;
      c.save();c.globalAlpha=1-p;
      forestGlow(c,snake.x,y,53,'#fff5b89c');
      for(let j=0;j<7;j++){
        const a=j*TAU/7+.3,r=18+31*Math.sqrt(p);
        ellipse(c,snake.x+Math.cos(a)*r,y+Math.sin(a)*r*.69,3,3,j%2?'#fff9de':'#ffe6a1');
      }
      c.restore();
    }
    if(snake.hp<=0){c.fillStyle='#ffedb5';c.font='20px system-ui';c.fillText('✦',snake.x-15,snake.y-30);}
    c.globalAlpha=1;
    const maxHp=snake.maxHp||52;
    if(snake.hp>0&&snake.hp<maxHp){
      const barY=snake.y-39+crouch*15;
      rounded(c,snake.x-22,barY,44,5,2,'#23483d');
      rounded(c,snake.x-22,barY,44*Math.max(0,Math.min(1,snake.hp/maxHp)),5,2,red?'#dfa998':recovering?'#c0df9e':'#f2cd88');
    }
  }
  for(const p of level.projectiles){
    if(p.kind!=='water'){
      line(c,[[p.x-p.dir*32,p.y+2],[p.x,p.y]],'#fff9e6aa',3);
      feather(c,p.x,p.y,p.dir,-.25+.15*Math.sin(time*21));
    }
  }
  for(const shot of level.enemyProjectiles||[]){ellipse(c,shot.x,shot.y,8,6,'#ab83c3');ellipse(c,shot.x-shot.dir*8,shot.y-2,5,4,'#d7c6e7');}
  if(level.meadows){
    for(const garden of level.meadows.gardens){
      const pose=garden.flight.pose;
      if(pose&&pose.x>=visibleLeft&&pose.x<=visibleRight)drawMeadowWings(c,level,garden,time===0?0:level.elapsed);
    }
  }else if(level.stage===3&&visibleLeft<1140){
    const patch=level.visits?.find(p=>p.place==='daisies')
    if(patch)drawMeadowWings(c,level,patch,time===0?0:level.elapsed)
  }
  if(!options.hideHero){
  const support=heroSupport(map,level.platforms??map.platforms,level.x+19,level.y+53,level.grounded);
  const heroTime=level.elapsed;
  const landing=level.grounded&&level.motion?.landing;
  const age=landing?heroTime-landing.at:Infinity;
  if(time && age<.26 && support && !level.roll){
    c.save();c.globalAlpha*=.35*(1-age/.26);
    const left=Math.max(landing.x-31,support.left),right=Math.min(landing.x+31,support.right);
    c.beginPath();c.rect(left,landing.y-5,Math.max(0,right-left),12);c.clip();
    ellipse(c,landing.x,landing.y+1,19+11*Math.sin(age/.26*Math.PI),3,'#2d5039');
    c.restore();
  }
  heroShadow(c,support,.82);
  if(level.roll>0){
    c.save();c.translate(level.x+19,level.y+31);c.rotate(heroTime*22*level.facing);
    drawBall(c,0,0,0);drawBurrs(c,level.hero,level.burrs,level.elapsed,true);c.restore();
  }
  else{
    if(level.invincible>0)ellipse(c,level.x+19,level.y+27,36,45,'#fff4bf66');
    const motion=level.motion;
    // Record the camera transform only while the watering can is spraying.
    let nozzle;
    if(level.hero==='bunny' && level.projectiles.length){
      const m=c.getTransform?.();
      if(m)nozzle={a:m.a,b:m.b,c:m.c,d:m.d,e:m.e,f:m.f,det:m.a*m.d-m.b*m.c};
    }
    drawHero(c,level.hero,level.x+19,level.y+53,.82,level.facing,heroTime,false,{
      ...motion,biteAge:heroTime-(level.biteAt??-1),nozzle,burrs:level.burrs,burrTime:level.elapsed,
      flight:level.grounded?0:Math.tanh(level.vy/440)*Math.min(1,(motion?.air||0)*3),
      angle:level.grounded && support?support.slope*level.facing:0,
      air:age<.37?0:motion?.air,
      land:landingDepth(level.hero,age),
      lag:age<.34?Math.sin(age/.34*TAU)*Math.exp(-age*4):0,
      volley:level.hero==='owl'&&level.projectiles.some(p=>p.super),
      attack:level.hero==='owl'?owlStroke(1-level.swing/.28,.17):
        level.swing>0?Math.sin((1-level.swing/.28)*Math.PI):0,
      spin:level.swing>0?1-level.swing/.28:undefined
    });
    if(level.hero==='bunny'){
      for(const shot of level.projectiles){
        if(shot.kind!=='water')continue;
        const span=config.heroes.bunny.range-40;
        const progress=unit(1-shot.life*shot.speed/span);
        const dir=shot.dir, start=shot.x*dir-span*progress;
        const movingAway=level.facing!==dir;
        const advance=movingAway?0:Math.max(0,(nozzle?.x??start*dir)*dir-start);
        const sourceX=start+Math.min(advance,9);
        const sourceY=movingAway?shot.y-2:mix(nozzle?.y??shot.y-2,shot.y-2,smooth(unit(progress*2.7)));
        const free=Math.abs((nozzle?.y??shot.y)-shot.y)>23||movingAway;
        const tip=sourceX+(start+span-sourceX)*progress;
        const width=free?1:Math.max(.32,1-(advance-9)/Math.max(1,span*progress));
        c.save();c.scale(dir,1);
        spray(c,sourceX,sourceY,.27+progress*.24,start+span,tip,Math.min(1,width));
        c.restore();
      }
      for(const snake of level.snakes)if(snake.flash>0 && (snake.hp>0 || snake.flee>0)){
        const p=unit(1-snake.flash/.18);
        c.save();c.globalAlpha=1-p;
        for(let i=0;i<8;i++){
          const a=i*2.4;
          ellipse(c,snake.x+Math.cos(a)*(10+p*25),snake.y+Math.sin(a)*(8+p*21)+12*p*p,3,3.8,i%2?'#e4ffff':'#68c4e0');
        }
        c.restore();
      }
    }
  }
  if(level.swing>0 && level.hero==='hedgehog'){
    const progress=1-level.swing/.28;
    c.save();c.translate(level.x+19,level.y+30);c.scale(level.facing,1);
    c.globalAlpha=Math.sin(progress*Math.PI)**.65;
    c.rotate(progress*TAU+.18);
    patch(c,'#fff6b8aa',0,-57,[-36,-57,-65,-29,-52,17],[-53,-12,-30,-41,0,-42]);
    patch(c,'#fffbe6',0,-55,[-26,-55,-45,-38,-49,-19],[-40,-36,-23,-48,0,-48]);
    c.restore();
  }
  }
  if(!options.deferPlants)trailPlants(c,level,time,true,bleed,showPassageHint?false:null);
  if(showSeeds)drawParachutes(c,level.dandelions,seedClock);
  pitHazards(c,level,true);
  if(!options.terrainOnly&&level.ladybird)paintLadybird(c,level.ladybird);
  for(const e of level.effects){c.globalAlpha=Math.min(1,e.life*2);c.font='bold 17px system-ui';c.textAlign='center';c.fillStyle=e.color;c.fillText(e.text,e.x,e.y);c.globalAlpha=1;}
  c.restore();
  if(!options.terrainOnly)paperWash(c);
  // Foreground leaf silhouettes frame the landscape.
  if(!options.hideForeground)nearLeaves(c,level.camera,time,map.waterfall);
}
const budShape=reusablePatch(0,0,[-9,-10,-3,-16,0,-20],[5,-15,9,-4,0,0]);
function stagLeaf(c,x,y,angle,len,color){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(len/20,len/20);
 budShape(c,color);
 line(c,[[0,-2],[0,-12]],'#eeeda53b',1.25);c.restore();
}
const fireflyHalos=new WeakMap();
function stagFirefly(c,x,y,k,t,wing){
 if(k<.01)return;
 c.save();c.translate(x,y);c.scale(k,k);
 let halos=fireflyHalos.get(c);
 if(!halos){
  halos=[[17,'#ffe45cbf'],[7,'#fff180e6']].map(([r,color])=>{
   const g=c.createRadialGradient(0,0,0,0,0,r);
   g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');return g;
  });
  fireflyHalos.set(c,halos);
 }
 c.fillStyle=halos[0];c.fillRect(-17,-17,34,34);
 c.fillStyle=halos[1];c.fillRect(-7,-7,14,14);
 if(wing){
  c.rotate(.28*Math.sin(t*7));
  for(const s of [-1,1]){
   c.save();c.rotate(s*(.75+.43*Math.sin(t*39)));
   ellipse(c,0,-4,1.3,3.8,'#fffce2cd');c.restore()
  }
  ellipse(c,0,-1.7,1.7,1.7,'#8e5c27')
 }
 ellipse(c,0,.4,2,2.1,'#ffffdd');c.restore()
}

// Only immutable contours and the scratch mask are shared across trails.
const stagPaths=new Map();
function stagPath(d){
 if(stagPaths.has(d))return stagPaths.get(d);
 const path=new Path2D(d);
 if(!/\.\d{5}/.test(d)&&stagPaths.size<64)stagPaths.set(d,path);
 return path;
}
function drawStag(c,level,entryTime){
 const gate=level.stag;
 const t=level.elapsed+entryTime;
 const p=gate.nearby,u=entryTime?Math.min(1,gate.opening+entryTime/2.16):gate.opening;
 const {gather:h,air:deerAir,dispersal:away}=gate;
 const {sin:S,cos:C,PI}=Math, ease=(a,b,x=u)=>smooth(unit((x-a)/(b-a))),E=(x,y,w,h,k)=>ellipse(c,x,y,w,h,k),G=(x,y,r,k)=>forestGlow(c,x,y,r,k);
 const A=(x,y,r,f,s=1,z=s)=>{c.save();c.translate(x,y);if(r!==0)c.rotate(r);if(s!==1||z!==1)c.scale(s,z);f();c.restore()};
 const D=(d,k,l,a=1)=>{let b=stagPath(d);if(k){c.fillStyle=k;c.fill(b)}if(l){c.strokeStyle=l;c.lineWidth=a;c.stroke(b)}};
 function clipped(d,f){c.save();c.clip(stagPath(d));f();c.restore()}
 function petals(x,y,r,k='#ffefbf'){A(x,y,t*.24,()=>{for(let i=0;i<5;i++){c.rotate(PI*.4);E(0,-2.8,2.1,3,k)}E(0,0,2,2,'#daa352')},r)}

 function tuft(x,y,z=1){A(x,y,0,()=>{for(let i=-3;i<=3;i++)stagLeaf(c,i*2,0,i*.36+.09*S(t*1.6+i+x),14+6*C(x+i*5),['#749b62','#85ae66','#508361','#66946a','#94b65f','#5b895d','#85a954'][i+3]);
 for(let i of [-1,1]){let h=-22+5*S(x+i),a=8*i+2*S(t+x);D('M0 0Q0 -17 '+a+' '+h,null,'#638744',1.4);petals(a,h,.6,i<0?'#ffe9b7':'#f9df92')}},z)}

 c.save();c.lineCap=c.lineJoin="round";
 const dim=ease(0,.63,away),bow=ease(.6384,.8134,h)*(1-ease(.02,.27)),lift=ease(0,.32),vanish=ease(.22,.62),forest=h*(1-ease(.44,.94))*(1-ease(0,.85,away));
 const cx=-51,cy=-169+1.6*S(t*1.8),angle=-.41*bow+.14*lift+.022*S(t*1.65);
 const body='M-55 -177C-42 -183 -33 -164 -19 -145Q-7 -131 12 -132C38 -131 69 -146 87 -128C103 -111 91 -85 100 -67L110 -48Q101 -30 105 -4L94 -4Q93 -21 99 -45C87 -60 73 -66 66 -84Q35 -76 3 -85Q-11 -79 -9 -55L-16 -29L-15 -4L-27 -4Q-24 -25 -21 -52Q-24 -73 -40 -91C-60 -118 -44 -149 -61 -163Z';
 const head='M-26 -13C-17 -32 8 -25 17 -13Q29 11 1 17C-12 17 -19 27 -36 24Q-49 22 -46 12Q-29 1 -26 -13Z';
 const far='M-43 -106Q-40 -76 -46 -58L-55 -8L-43 -8Q-45 -27 -36 -50L-15 -89Z M52 -102Q48 -74 72 -50L58 -10L70 -10Q69 -21 83 -49L72 -98Z';
 const horn1='M-12 -17C-30 -58 -82 -55 -78 -100M-51 -55Q-60 -73 -52 -90M-31 -37Q-40 -57 -30 -70M-72 -77Q-88 -77 -96 -92';
 const horn2='M9 -17C20 -61 89 -45 94 -105M34 -48Q22 -68 33 -94M30 -81Q18 -89 17 -103M56 -58Q63 -69 60 -89M85 -80Q106 -83 115 -100';
 const rim='#fff2af';
 if(forest>0){
 const dusk=c.createRadialGradient(0,-144,18,0,-144,269);dusk.addColorStop(0,'#123c3acf');dusk.addColorStop(.63,'#18483fa3');dusk.addColorStop(1,'#18483f00');
 c.save();c.globalAlpha*=forest;c.fillStyle=dusk;c.fillRect(-270,-420,540,545);c.restore()}
 for(let j of [-1,1]){const offset=j===1?36:0;A(j*95+offset,0,0,()=>{
   E(0,0,25,2.2,'#29433135');tuft(-14,0,.73);tuft(12,0,.46);
 },.79);A(j*94+offset,-2,0,()=>{
 D('M0 0Q-25 -65 7 -55Q17 -52 14 -42',null,'#709457',3);
 stagLeaf(c,-6,-17,-1,24,'#81a657');stagLeaf(c,-8,-28,1,18,'#709650');
 A(14,-42,.12*S(2*t+j),()=>{G(0,12,30,'#ffd96585');for(let s of [-1,1,0])A(0,0,s*.65,()=>D('M0 0Q-10 8 0 17Q10 10 0 0',s?'#dda45b':'#ffe99b'));stagFirefly(c,0,17,.83,t,true)})
 },j,1)}
 E(20,-2,93,4,'#40594047');
 // The first points reach the feet at h=.34, the last reach the antlers at .61.
 // Keep the fill just behind the moving line of fireflies.
 // Blades share the same roots before, during and after the visit.
 const rootLight=ease(.235,.415,h)*(1-ease(.25,.62))*(1-ease(.03,.78,away));
 function feetGrass(frontLayer){
 for(const [x,depth,lean] of [[-49,1,2],[-21,0,1],[64,1,5],[99,0,1]]){
 const z=rootLight,base=-.7-depth*1.6;
 const breeze=S(1.65*t+x*.12)+.35*S(3*t+x);
 A(x,base,0,()=>{
 if(!frontLayer){
 E(-1,.1,14,2.4,'#243f324d');
 if(z>0){c.save();c.globalAlpha*=z*(depth?.5:.82);G(0,-8,22,'#ffdb7059');c.restore()}
 }
 function blade(b,dx,ht,w,col,bend){
 c.beginPath();c.moveTo(b-w,0);
 c.bezierCurveTo(b-w*1.2,-ht*.29,dx-w*.82+bend,-ht*.76,dx,-ht);
 c.bezierCurveTo(dx+w*.93+bend,-ht*.83,b+w*1.48,-ht*.24,b+w,0);
 c.quadraticCurveTo(b,-.9,b-w,0);c.fillStyle=col;c.fill()
 }
 if(!frontLayer){
 for(let j of [-2,-1,0,1,2]){
 const n=S(x+j*5);
 blade(j*2.7,j*(7-z*2.4)+breeze*1.7+2*n,(j===0?18:15-Math.abs(j)*2)+n*3+z*(j===0?2:0),2.6,j%2?'#7b9d51':'#587f49',n*2)
 }
 }else{
 for(let j of [1,-1]){
 const idle=j*(7+3*S(x+j))+breeze*1.6;
 const tip=idle*(1-z)+(lean+j*1.7+.35*breeze)*z;
 const ht=12+S(j+x)*3+z*(6+depth*2);
 const tint=c.createLinearGradient(0,0,0,-ht);
 tint.addColorStop(0,depth?'#527448':'#698645');
 tint.addColorStop(.55,depth?'#87a655':'#a3bb60');
 tint.addColorStop(1,'#c4d976');
 blade(j*3,tip,ht,3.55,tint,j*1.6);
 if(z>0){
 c.save();c.globalAlpha*=z*(depth?.63:.9);
 const gold=c.createLinearGradient(0,0,0,-ht);
 gold.addColorStop(0,'#eaa63e22');gold.addColorStop(.42,'#e6c45fbd');gold.addColorStop(1,'#fff2a1');
 blade(j*3,tip,ht,3.55,gold,j*1.6);c.restore()
 }
 }
 for(let j of [-1,1])blade(j*5,j*(12+S(x)*2)+breeze,5+2*C(j+x),1.85,j===1?'#91b655':'#779e51',0)
 }
 },1,1)
 }
 }
 feetGrass(false);
 const rise=unit((h-.32)/.345);
 const front=18-348*rise;
 const fade=.34+.66*ease(0,.94,rise);
 const shape=dim===1?0:Number(rise>0)*(1-vanish);
 let layer=null;
 if((rise<1||away>0)&&shape>.001){
   if(!drawStag.veil){
     const surface=c.canvas?.ownerDocument?.createElement('canvas')??
       (typeof OffscreenCanvas==='function'?new OffscreenCanvas(880,800):null);
     if(surface){
       surface.width=880;surface.height=800;
       drawStag.veil=surface.getContext('2d');
     }
   }
   if(drawStag.veil){
     layer=c;c=drawStag.veil;
     c.setTransform(2,0,0,2,440,760);c.clearRect(-220,-380,440,400);
   }
 }
 c.save();c.globalAlpha*=shape*.89;
 if(shape>.001){
 const coat=c.createLinearGradient(0,-180,26,0);
 ['#fff8c0','#f5d276','#a5be79','#669b8466'].forEach((v,i)=>coat.addColorStop(i/3,v));
 function legLight(farther){
 const g=c.createLinearGradient(0,-62,0,-4);
 g.addColorStop(0,farther?'#fff2ab9e':rim);
 g.addColorStop(.64,farther?'#e7e7aa57':'#fff0b594');
 g.addColorStop(1,farther?'#dce4a51c':'#f6eaaa30');
 return g
 }
 D(far,'#97bc85bf',legLight(true),1.45);
 A(84,-114,.2*S(3*t),()=>D('M0 12Q30 2 28 -21Q9 -19 0 -6Z','#ffeb9e'));
 D(body,coat,legLight(false),1.9);
 clipped(body,()=>{
 D('M-51 -150Q-28 -99 -9 -103Q-18 -62 62 -87Q29 -67 -28 -61L-63 -118Z','#fff3b196');
 D('M62 -83Q77 -102 67 -121C81 -116 81 -99 95 -95L112 -51Z','#b0893540');
 for(let i=0;i<13;i++)E(-1+(i%7)*11+3*S(i),-119+Math.floor(i/7)*11+4*C(i*.79),3.2,2.1,'#fffadaad')
 });
 A(cx,cy,angle,()=>{
 for(let h of [horn1,horn2]){
 D(h,null,'#f3db7644',11);D(h,null,'#ffd971',4.4);D(h,null,'#fff7c5',2);
 }
 for(let [x,y,a] of [[-78,-100,-1],[-52,-90,.4],[-30,-70,.65],[-96,-92,-1.15],[94,-105,.4],[33,-94,.8],[17,-103,-.42],[60,-89,.43],[115,-100,1]]){
 G(x,y,21+4*S(t*2+x),'#ffdf647e');stagLeaf(c,x,y,a+.15*S(t+x),13,'#fff293');E(x,y,2,2,'#fffbe0')
 }
 A(6,-8,.07*S(t*3),()=>{D('M0 0Q22 -24 43 -17Q39 5 0 0Z','#fbd680',rim,1.5);D('M5 -2Q19 -14 37 -14Q25 -2 5 -2','#c78f50')});
 D(head,'#ffde88',rim,1.8);
 D('M-46 12Q-25 16 -9 8Q-13 22 -34 24Q-47 22 -46 12','#fff4bd');
 E(-43,13,5.4,4.2,'#455339');
 const shut=Math.max(Math.pow(Math.max(0,C(1.75*t)),105),.97*S(PI*lift));
 if(shut>.8)D('M-21 -1Q-15 5 -9 -1',null,'#39513b',2.2);else A(-15,-2,0,()=>{E(0,0,5.5,6.6,'#293f36');E(-2,-2.5,1.9,2,'#fffde7');E(1,2.5,.9,.9,'#ffec93')},1,1-shut)
 E(-4,6,6,3,'#e7a25e');D('M-40 20Q-34 21 -31 18',null,'#936446',1.25)
 })
 }
 c.restore();
 if(layer){
 c.save();
 // Apply light and opacity to the assembled figure, so overlapping features fade together.
 const light=c.createLinearGradient(0,front-14,0,front+48);
 light.addColorStop(0,'#fff6b100');light.addColorStop(.4,'#ffe380aa');light.addColorStop(1,'#ffec9e00');
 c.globalCompositeOperation='source-atop';c.fillStyle=light;c.fillRect(-220,front-14,440,62);
 const mask=c.createLinearGradient(0,front-22,0,front+26);
 mask.addColorStop(0,'#ffffff00');mask.addColorStop(.5,'#ffffff80');mask.addColorStop(1,'#ffffff');
 c.globalCompositeOperation='destination-in';c.globalAlpha=fade;c.fillStyle=mask;
 c.fillRect(-220,-380,440,400);c.restore();
 const art=c.canvas;c=layer;c.save();c.globalAlpha*=1-dim;c.drawImage(art,-220,-380,440,400);c.restore()
 }
 feetGrass(true);
 const points=drawStag.stars??=(()=>{
 // Sampled once from this exact artwork. Fall back to the live SVG when editing the stag.
 const outlines=[body,head,far,horn1,horn2],original=["M-55 -177C-42 -183 -33 -164 -19 -145Q-7 -131 12 -132C38 -131 69 -146 87 -128C103 -111 91 -85 100 -67L110 -48Q101 -30 105 -4L94 -4Q93 -21 99 -45C87 -60 73 -66 66 -84Q35 -76 3 -85Q-11 -79 -9 -55L-16 -29L-15 -4L-27 -4Q-24 -25 -21 -52Q-24 -73 -40 -91C-60 -118 -44 -149 -61 -163Z","M-26 -13C-17 -32 8 -25 17 -13Q29 11 1 17C-12 17 -19 27 -36 24Q-49 22 -46 12Q-29 1 -26 -13Z","M-43 -106Q-40 -76 -46 -58L-55 -8L-43 -8Q-45 -27 -36 -50L-15 -89Z M52 -102Q48 -74 72 -50L58 -10L70 -10Q69 -21 83 -49L72 -98Z","M-12 -17C-30 -58 -82 -55 -78 -100M-51 -55Q-60 -73 -52 -90M-31 -37Q-40 -57 -30 -70M-72 -77Q-88 -77 -96 -92","M9 -17C20 -61 89 -45 94 -105M34 -48Q22 -68 33 -94M30 -81Q18 -89 17 -103M56 -58Q63 -69 60 -89M85 -80Q106 -83 115 -100"];
 const pts=[];
 function append(x,y,local){
   const seed=pts.length*2.3999;
   pts.push({x,y,local,seed,rand:.5+.5*S(pts.length*47.7),cos:C(seed),sin:S(seed)});
 }
 if(outlines.every((d,i)=>d===original[i])){
   for(const p of [
   [-55,-177,0],
   [-43.58699035644531,-175.9855194091797,0],
   [-35.056766510009766,-167.5913543701172,0],
   [-28.01078987121582,-157.85614013671875,0],
   [-21.15904426574707,-147.9807891845703,0],
   [-12.978653907775879,-139.25242614746094,0],
   [-2.3884336948394775,-133.69679260253906,0],
   [9.453025817871094,-131.93341064453125,0],
   [21.4631290435791,-132.2401885986328,0],
   [33.39570617675781,-133.6650390625,0],
   [45.27994155883789,-135.4642333984375,0],
   [57.22529983520508,-136.76763916015625,0],
   [69.22040557861328,-136.43359375,0],
   [80.61054992675781,-132.8080596923828,0],
   [89.53784942626953,-124.9169921875,0],
   [94.46466064453125,-114.03144073486328,0],
   [96.01715850830078,-102.13392639160156,0],
   [96.14822387695312,-90.11583709716797,0],
   [96.79308319091797,-78.12183380126953,0],
   [100.18224334716797,-66.65373992919922,0],
   [105.78038024902344,-56.017276763916016,0],
   [108.75016021728516,-45.31744384765625,0],
   [105.17613983154297,-33.8638916015625,0],
   [103.81269073486328,-21.936227798461914,0],
   [104.24615478515625,-9.932998657226562,0],
   [98.96173095703125,-3.999999523162842,0],
   [93.87956237792969,-11.055055618286133,0],
   [94.78514099121094,-23.03539276123047,0],
   [96.7220230102539,-34.89531326293945,0],
   [97.94892120361328,-46.285377502441406,0],
   [89.66554260253906,-54.9854621887207,0],
   [80.85211181640625,-63.15813064575195,0],
   [72.735595703125,-72.00602722167969,0],
   [66.67501831054688,-82.35043334960938,0],
   [55.99113464355469,-81.86454010009766,0],
   [44.057395935058594,-80.4747314453125,0],
   [32.0439567565918,-80.32424926757812,0],
   [20.07731819152832,-81.39746856689453,0],
   [8.271568298339844,-83.63111877441406,0],
   [-2.4647397994995117,-81.41307830810547,0],
   [-8.124444961547852,-70.98991394042969,0],
   [-9.22731876373291,-59.05750274658203,0],
   [-11.06817626953125,-47.31820297241211,0],
   [-14.192975044250488,-35.71180725097656,0],
   [-15.797407150268555,-23.935169219970703,0],
   [-15.317002296447754,-11.925058364868164,0],
   [-19.08831787109375,-3.9999992847442627,0],
   [-26.426748275756836,-8.067848205566406,0],
   [-24.829240798950195,-19.980871200561523,0],
   [-23.333553314208984,-31.907041549682617,0],
   [-21.92206382751465,-43.84357452392578,0],
   [-21.645322799682617,-55.75577163696289,0],
   [-25.053468704223633,-67.26567840576172,0],
   [-30.386417388916016,-78.02229309082031,0],
   [-37.30764389038086,-87.8369369506836,0],
   [-44.19624328613281,-97.64410400390625,0],
   [-48.60436248779297,-108.8005142211914,0],
   [-50.807621002197266,-120.60365295410156,0],
   [-51.65935516357422,-132.5908966064453,0],
   [-52.500301361083984,-144.5782470703125,0],
   [-55.589805603027344,-156.1350555419922,0],
   [-59.734798431396484,-165.95213317871094,0],
   [-26,-13,1],
   [-17.304349899291992,-22.42142105102539,1],
   [-4.632915496826172,-24.63832664489746,1],
   [7.732651710510254,-20.743810653686523,1],
   [17.38797950744629,-12.206838607788086,1],
   [20.591476440429688,0.31904515624046326,1],
   [14.675540924072266,11.430465698242188,1],
   [2.7837648391723633,16.589481353759766,1],
   [-9.930952072143555,19.23260498046875,1],
   [-22.2042236328125,23.634355545043945,1],
   [-35.15754699707031,24.139352798461914,1],
   [-46.08501434326172,18.16672706604004,1],
   [-40.49349594116211,8.069753646850586,1],
   [-31.38256072998047,-1.2163790464401245,1],
   [-43,-106,0],
   [-43.0421257019043,-71.02897644042969,0],
   [-49.839385986328125,-36.670082092285156,0],
   [-49.07904815673828,-8,0],
   [-40.37474060058594,-36.694488525390625,0],
   [-26.026020050048828,-68.52310943603516,0],
   [-25.082252502441406,-95.12136840820312,0],
   [51.784210205078125,-87.95091247558594,0],
   [66.08473205566406,-56.48700714111328,0],
   [63.32188034057617,-25.205371856689453,0],
   [70.50028991699219,-16.90243148803711,0],
   [82.88784790039062,-49.499595642089844,0],
   [75.21015930175781,-83.7001953125,0],
   [-12,-17,1],
   [-16.337017059326172,-25.13338851928711,1],
   [-21.85404396057129,-32.51821517944336,1],
   [-28.332197189331055,-39.079532623291016,1],
   [-35.48347091674805,-44.9044303894043,1],
   [-43.02945327758789,-50.211814880371094,1],
   [-50.7222900390625,-55.30575942993164,1],
   [-58.30742645263672,-60.55715560913086,1],
   [-65.43639373779297,-66.40593719482422,1],
   [-71.5467300415039,-73.29841613769531,1],
   [-75.87916564941406,-81.41447448730469,1],
   [-77.96475219726562,-90.37741088867188,1],
   [-78.03499603271484,-99.58987426757812,1],
   [-54.22959518432617,-63.18861770629883,1],
   [-55.73301696777344,-72.26962280273438,1],
   [-54.937744140625,-81.43636322021484,1],
   [-31.06287384033203,-37.140201568603516,1],
   [-34.13447952270508,-45.82815170288086,1],
   [-35.25728225708008,-54.95850372314453,1],
   [-33.473175048828125,-63.9591178894043,1],
   [-74.23458099365234,-77.07585144042969,1],
   [-83.15583801269531,-79.23310852050781,1],
   [-90.64839172363281,-84.5216064453125,1],
   [9,-17,1],
   [12.319775581359863,-25.7886962890625,1],
   [17.701148986816406,-33.4871826171875,1],
   [24.68927574157715,-39.77655029296875,1],
   [32.619544982910156,-44.84347915649414,1],
   [41.00533676147461,-49.12501907348633,1],
   [49.55733871459961,-53.0679931640625,1],
   [58.07942199707031,-57.07461166381836,1],
   [66.37619018554688,-61.52508544921875,1],
   [74.18090057373047,-66.78394317626953,1],
   [81.11038970947266,-73.14376831054688,1],
   [86.72157287597656,-80.6871566772461,1],
   [90.72085571289062,-89.19659423828125,1],
   [93.12512969970703,-98.29080963134766,1],
   [32.70206832885742,-50.30853271484375,1],
   [29.247528076171875,-59.04935073852539,1],
   [27.79039192199707,-68.3341293334961,1],
   [28.278034210205078,-77.72415924072266,1],
   [30.38783836364746,-86.8923568725586,1],
   [28.493980407714844,-82.05982208251953,1],
   [21.897809982299805,-88.72525024414062,1],
   [17.948530197143555,-97.21965789794922,1],
   [57.69894790649414,-61.1151237487793,1],
   [60.339439392089844,-70.12281036376953,1],
   [60.876319885253906,-79.51179504394531,1],
   [60.017181396484375,-88.8841552734375,1],
   [94.04006958007812,-82.12567901611328,1],
   [102.51358795166016,-86.18147277832031,1],
   [109.65847778320312,-92.27244567871094,1]
   ])append(p[0],p[1],p[2]);
 }else{
   for(let [d,num,local] of [[body,62,0],[head,14,1],[far,13,0],[horn1,23,1],[horn2,29,1]]){
     const path=document.createElementNS('http://www.w3.org/2000/svg','path');
     path.setAttribute('d',d);
     const len=path.getTotalLength();
     for(let i=0;i<num;i++){
       const {x,y}=path.getPointAtLength(i*len/num);append(x,y,local);
     }
   }
 }
 return pts})();
 const ca=C(angle),sa=S(angle);
 for(let i=0;i<points.length;i++){
 const {x:px,y:py,local,seed,rand,cos,sin}=points[i],x=local?cx+px*ca-py*sa:px,y=local?cy+px*sa+py*ca:py;
 const osc=t*.75+seed;
 const f=ease(.16+.27*rand,.76+.24*rand),spark=S(PI*f);
 const phase=f?(i*.618+t*(.29+.045*cos))%1:0;
 const forming=h<1||deerAir<1.2||away;
 let tx=0,ty=0,flare=0,dot=0,homeX,homeY;
 if(forming){
 let startX=C(osc)*(58+83*rand),startY=-140+(88+42*rand)*S(osc*1.3);
 if(h<.26||away){
 // Two feeding sites, flights between the bells, and scouts drifting up into the trees.
 const side=i%2?1:-1, home=side*81+(side>0?32:0), a=seed+t*(.49+.32*rand);
 const j=seed*3.71,wind=14*S(.61*t+.013*home)+6*C(.91*t+j);
 const lift=.5+.5*S(a*.69+j),sway=7*S(a*2.9+j);
 if(i%11<5){
 const reach=(.22+.78*lift)*(24+40*rand);
 startX=home+reach*C(a*1.63)+wind*lift;
 startY=-31-lift*(28+68*rand)+S(a*2.12)*reach*.44+sway;
 }else if(i%11<9){
 const lane=S(a*.62),arch=C(a*.62)**2;
 startX=lane*(78+21*C(j))+wind+11*C(a*2.42);
 startY=-44-(30+86*rand)*arch-26*lift+15*S(2*a+j)+sway;
 }else{
 const up=.5+.5*S(a*.51);
 startX=home+up*(wind-52+80*C(a*.84+j))+28*C(a*1.7);
 startY=-48-(95+166*rand)*up+14*S(a*1.76)+sway;
 }
 }
 homeX=startX;homeY=startY;
 const endX=x+3*C(osc*3),endY=y+3*S(osc*2);
 const blend=(a,b,k)=>a+(b-a)*k;
 let ax=startX,ay=startY,k=0,r=0;
 const z=unit(-y/305),a=osc+16*h+2.2*z;
 r=ease(.015,.205+.04*rand,h);
 k=ease(.16+.245*z+.04*rand,.34+.235*z+.035*rand,h);
 ax=-17+(117-55*z)*C(a);
 ay=-37-245*ease(.115,.551,h)+28*S(a)+52*(rand-.5)
 dot=ease(.66,.99,k)*(1-f);
 flare=S(PI*k);
 tx=blend(blend(startX,ax,r),endX,k)+flare*12*S(seed+h*8);
 ty=blend(blend(startY,ay,r),endY,k)-flare*13*C(seed+h*6);
 if(dot>0){tx=blend(tx,x+.42*C(osc*3),dot);ty=blend(ty,y+.42*S(osc*2),dot)}
 }
 let glow=0;
 if(deerAir>0&&f<1){
 const age=Math.max(0,deerAir-.17*rand-.07*(1+y/305));
 const air=ease(0,.62+.24*rand,age)*ease(.665,.80,h);
 const dir=i%5===0?-1:1, drift=age*(.28+.28*rand)*dir;
 const a=Math.atan2((y+148)*.85,x+6)+drift+.28*S(seed*3+age*1.35);
 const spread=12*S(seed*6+age*1.21)+24*C(seed*2.7+.55*age);
 const dx=-3+(125+spread)*C(a)+9*C(seed+age*2.15);
 const rawY=-163+(135+spread)*S(a)+11*S(seed+age*1.54);
 const dy=rawY>-58?-58+36*Math.tanh((rawY+58)/36):rawY;
 const arc=S(PI*air);
 const clearHint=ease(-222,-184,dy)*(1-ease(-116,-79,dy));
 const side=dx<-112?-112+19*Math.tanh((dx+112)/19):dx;
 tx+=(dx+(side-dx)*clearHint-tx)*air+arc*19*cos;
 ty+=(dy-ty)*air-arc*(32+24*rand);
 dot*=1-ease(0,.33,air);
 glow=(.12*air+.31*arc)*(1-f);
 }
 if(away){
 const release=ease(.13*rand,.73+.27*rand,away),arc=S(PI*release);
 if(i%3===0&&h>.34&&-y<348*rise){
 const dust=ease(0,.18,away)*(1-ease(.28,.92,away));
 if(dust>0)stagFirefly(c,x+away*(54*cos+24),y-away*(36+66*rand),dust*(.41+.36*rand),t+seed,false)
 }
 tx+=(homeX-tx)*release+arc*38*cos;
 ty+=(homeY-ty)*release-arc*(22+40*rand);
 dot*=1-release;glow=glow*(1-release)+.13*arc;flare*=1-release
 }
 const X=f?tx*(1-f)+f*(-95+240*phase)+spark*75*C(seed+t):tx;
 const Y=f?ty*(1-f)+f*(-14-(19+29*rand)*S(PI*phase))-spark*(58+55*sin):ty;
 const size=(.26+.32*(.5+.5*C(seed+3*t))+.24*rand+.24*spark)*((1-f)+f*S(PI*phase))*(1-.55*f);
 if(dot>0){
 const r=1.75+.42*C(seed+t*3);
 c.save();c.globalAlpha*=dot;
 G(X,Y,6.2,'#ffd957bd');E(X,Y,r,r,'#fff6b8');c.restore()
 if(dot===1)continue;
 c.save();c.globalAlpha*=1-dot
 }
 if(i%3===0||i%4===0||spark>.03)stagFirefly(c,X,Y,size+flare*.32+glow,t+seed,i%9===0);
 else E(X,Y,1.8*size,1.8*size,'#fff4a8cc');if(dot>0)c.restore()
 }
 for(let i=0;i<10;i++){
 const q=(t*.47+i*.1)%1;
 stagFirefly(c,-95-97*q,-135+15*S(q*4)+8*S(i+t),ease(.6034,.8034,h)*p*(1-dim)*(1-lift)*S(PI*q)*.8,t+i,i%3===0)
 }
 c.restore();
}
function drawStagHint(c,l,{hintShow,hintAge}){
 const t=Math.max(0,hintAge),k=smooth(hintShow),S=Math.sin;
 const height=l.map.ground-l.y-53;
 const x=l.passage==='mavka'?-202:l.passage==='oak'?-223:l.passage==='stones'?-265:
   l.passage==='snail'?-265-91*smooth(unit(height/68)):l.passage==='mushrooms'?-259:-256;
 const y=l.passage==='stones'?-228-97*smooth(unit(height/85)):l.passage==='snail'?-170-51*smooth(unit(height/75)):
   l.passage==='oak'?-144:l.passage==='mushrooms'?-184:-150;
 c.save();c.translate(x,y+13*(1-k)+1.2*S(2*t));c.globalAlpha*=k;
 const z=.89+.11*k+.026*S(Math.PI*unit((t-.12)/.36));
 c.scale(z,z);c.lineJoin=c.lineCap='round';
 const bunny=l.hero==='bunny';
 const cloud=stagPath((bunny
   ?'M-97 0C-98 -34 -73 -47 -43 -48C-16 -50 12 -69 51 -68C87 -68 100 -39 97 -3'
   :'M-97 0C-98 -33 -73 -43 -43 -42C-16 -51 24 -45 42 -43C83 -45 100 -29 97 -3')+'Q96 4 94 9Q103 18 115 18Q102 27 82 24C67 42 39 40 14 42C-5 45 -33 42 -44 40C-80 42 -97 26 -97 0Z');
 c.shadowColor='#1a3e343f';c.shadowBlur=8;c.shadowOffsetY=4;c.fillStyle='#fdf2d1';c.fill(cloud);c.shadowColor='transparent';
 c.lineWidth=2;c.strokeStyle='#57765a';c.stroke(cloud);
 c.save();c.clip(cloud);
 c.fillStyle='#e2d29766';c.fill(stagPath('M-102 5C-82 56 94 45 97 1L110 70H-101Z'));
 const single=l.passage==='stag',q=single?t:t%STAG_HINT_DURATION;
 const move=smooth(unit((q-.43)/.94)),restore=single?0:smooth(unit((q-2.13)/.46)),go=move*(1-restore),stride=smooth(unit(q/.25))*(1-smooth(unit((q-1.09)/.34)));
 const run=smooth(unit((q-.88)/.71));
 ellipse(c,5,21,75,3.8,'#b5ba7942');
 for(let i of [-1,1]){sprig(c,72*i,22,i>0?-1.03:-2.28,.54,'#95ae71');sprig(c,72*i,22,i>0?-.3:-2.72,.46,'#b3c781')}
 let heroX=49-go*20;
 drawHero(c,l.hero,heroX,21,.78,-1,t,false,{walk:stride,step:(t*2.15)%1,spin:smooth(unit((q-.47)/.59))});
 c.save();c.globalAlpha*=1-run+restore;
 drawSnake(c,-28-52*move*(1-restore),10-6*S(Math.PI*move),t,false,.69,-1,false,{level:true});c.restore();
 if(q>1.08&&q<2.32){
 c.save();c.globalAlpha*=S(Math.PI*(q-1.08)/1.24);
 for(let i=0;i<3;i++){c.save();c.translate(-45+21*i-14*run,5+S(i*2)*9);c.scale(1.2,.98);c.fillStyle='#e8a84a';c.fill(stagPath('M0 -9Q1 -1 7 0Q1 1 0 9Q-1 1 -7 0Q-1 -1 0 -9'));c.restore()}
 c.restore()}
 let ax=-45-5*S(t*4);
 line(c,[[ax+17,-20],[ax-15,-20]],'#4e795b',4);line(c,[[ax-6,-28],[ax-16,-20],[ax-6,-12]],'#4e795b',4)
 c.restore();
 const leafY=bunny?-63:-39;
 sprig(c,61,leafY,-.88,.75,'#73965c');sprig(c,60,leafY,.16,.82,'#a0b76b')
 c.restore();
}

// Quick outward flick, then a soft return. A volley holds the wings open.
function owlStroke(p,peak,hold=peak){
  return smooth(unit(p/peak))*(1-smooth(unit((p-hold)/(1-hold))));
}
function feather(c,x,y,face=1,angle=-.25){
  c.save();c.translate(x,y);c.scale(face,1);c.rotate(angle);
  patch(c,'#f5edff',-10,1,[-9,-5,2,-8,15,-3],[10,3,7,5,2,5],
    [3,4,4,3,4,2],[-1,6,-6,5,-10,1]);
  patch(c,'#c7b5ee',-10,1,[-3,-1,7,-2,15,-3],[7,2,1,4,-10,1]);
  line(c,[[-15,3],[-7,1],[9,-2]],'#8476ac',1.4);c.restore();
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
// Only one friend gestures at a time. Each gets both poses over two rounds.
export function battleIdlePose(wait,index,delay=5){
  const age=wait-delay;
  const slot=Math.floor(age/3.75);
  const local=age-slot*3.75;
  if(age<0 || slot%3!==index || local>=1.72)return {};
  return {gesture:Math.sin(Math.PI*local/1.72)**2,second:Math.floor(slot/3)%2===1,blink:1};
}
export function drawBoss(c,boss,time,focus,flash,animation=null,entrance=null,scene=null){
  const p=animation?.progress||0,actor=animation?.actor,action=animation?.action;
  const attacking=actor&&actor!=='boss'&&(action==='attack'||action==='super'&&actor!=='bunny');
  const beat=Math.sin(Math.PI*p),impact=unit((p-.55)/.4);
  const bunnyAdvance=actor==='bunny'&&action==='attack'?410*Math.min(unit(p/.3),1-unit((p-.68)/.32)):0;
  const heavy=actor==='boss'?animation.heavy:boss.heavy;
  const guarded=boss.guard||actor==='boss'&&animation.guarded;
  const bossStrike=actor==='boss'&&action==='attack'?Math.sin(unit((p-.28)/.56)*Math.PI):0;
  const fleeing=actor==='boss'&&action==='flee';
  const retreat=fleeing?400*unit((p-.45)/.55)**1.6:attacking&&p>.5?Math.sin(impact*Math.PI)*16:0;
  let pathView=null;
  if(scene){
    pathView=bossPathView(entrance||{progress:1,hero:scene.level.hero},scene.level,scene.level.map);
    drawLevel(c,{...scene.level,camera:pathView.cameraX},scene.config,time,{moteTime:scene.moteTime??scene.actorTime,hideHero:true,hideForeground:true,entryTime:entrance?.elapsed??3.6,visitorAlpha:entrance?Math.max(0,1-entrance.progress*5):0,cameraY:pathView.cameraY,worldWidth:pathView.worldWidth});
  }else{background(c,900,time);ground(c,0,arenaGround,960,220);}
  c.save();if(pathView)c.translate(pathView.bossOffsetX,pathView.bossOffsetY);
  tree(c,740,325,1.55,'#7b7860','#78a082');
  const actorTime=scene?.actorTime??time;
  drawKing(c,scene?.level?.stage??1,heavy,actorTime,retreat-bossStrike*125,
    actor==='boss'&&action==='attack'?beat*20:0,fleeing?p:0,flash>0);
  c.restore();
  const ids=['bunny','hedgehog','owl'];
  ids.forEach((hero,i)=>{
    let x=150+i*135+(hero==='bunny'?bunnyAdvance:0),y=arenaGround;const used=boss.used.includes(hero),acting=actor===hero;
    if(entrance&&pathView){const pose=pathView.heroes[hero];x=pose.x;y=pose.y;}
    if(acting&&hero==='hedgehog'&&attacking)x+=Math.sin(Math.PI*p)*355;
    if(fleeing)y-=Math.max(0,Math.sin(p*Math.PI*4+i))*12*unit((1-p)*6);
    if(actor==='boss'&&action==='attack'&&!guarded&&p>.5)x-=Math.sin(impact*Math.PI)*15;
    c.globalAlpha=entrance&&pathView?pathView.heroes[hero].alpha:acting||fleeing?1:used?.7:1;
    const base=entrance&&pathView?arenaGround+pathView.bossOffsetY:arenaGround;
    heroShadow(c,{x,y:base,left:-Infinity,right:Infinity,slope:0,height:Math.max(0,base-y)},entrance&&pathView?pathView.heroes[hero].scale:hero==='owl'?1.1:1);
    if(acting&&hero==='hedgehog'&&action==='super')drawBall(c,x,y-25,p*TAU*5);
    else {
      const joining=entrance&&pathView;
      const scale=joining?pathView.heroes[hero].scale:hero==='owl'?1.1:1;
      const height=Math.max(0,base-y);
      const walking=joining && (hero===entrance.hero || hero==='hedgehog');
      const walk=walking?unit((1-entrance.progress)*7):0;
      const air=joining && hero!==entrance.hero?unit(height/42):0;
      const idle=!animation&&!entrance?battleIdlePose(scene?.idleTime??0,i):{};
      drawHero(c,hero,x,y,scale,1,actorTime+i*.83,acting||Boolean(entrance),{
        ...idle,
        walk,air,hop:scene?.level?.motion?.hop,
        step:walking&&hero==='bunny'
          ?(scene.level.motion?.step??0)+(pathView.heroes.bunny.worldX-scene.level.x-19)/bunnyStride(scene.level.motion?.hop)
          :joining?entrance.progress*6:0,
        volley:acting&&action==='super',
        attack:acting&&hero==='owl'?owlStroke(p,.13,action==='super'?.3:.16):acting?beat:0,
        spin:acting&&hero==='hedgehog'&&action==='attack'?p:undefined
      });
    }
    c.globalAlpha=1;
    if(used&&!fleeing){c.fillStyle='#4c6a50';c.textAlign='center';c.font='14px system-ui';c.fillText('✓',150+i*135,345);}
  });
  if(entrance&&entrance.hero!=='hedgehog'){
    const scatter=unit((entrance.progress-.35)/.6),leafOffset=pathView?pathView.bossOffsetX:0,leafY=pathView?pathView.bossOffsetY:0;
    for(let i=0;i<9;i++){c.save();c.globalAlpha=1-scatter;c.translate(leafOffset+200+scatter*40+i*8,leafY+317-Math.sin(scatter*Math.PI)*40-i%3*8);c.rotate(scatter*5+i);ellipse(c,0,0,12,5,'#91ac73');c.restore();}
  }
  if(guarded&&!fleeing)shield(c);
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
      feather(c,mix(470,695,t),mix(285,240,t)+Math.sin(t*Math.PI)*(i%2?18:-20)+(i-(count-1)/2)*5*t,1);
    }
    splash(c,695,248,impact,'#efe0ff');
  }
  if(actor==='hedgehog'&&attacking&&p>.48)splash(c,660,275,unit((p-.48)/.45),'#f4dfa5');
  if(actor==='boss'&&action==='attack'&&p>.4){
    c.save();c.globalAlpha=Math.sin(unit((p-.4)/.6)*Math.PI);c.strokeStyle=guarded?'#d8efbc':'#efd4ab';c.lineWidth=6;c.beginPath();c.ellipse(500-(p-.4)*450,315,38,12,0,Math.PI,TAU);c.stroke();c.restore();
    if(guarded&&p>.5){shield(c);splash(c,510,266,impact,'#e3f2c7');}
  }
  if(pathView)nearLeaves(c,pathView.cameraX,time);
  if(fleeing)for(let i=0;i<5;i++){c.save();c.globalAlpha=unit((1-p)*6);c.fillStyle='#fff0bf';c.font='24px system-ui';c.fillText('✦',640+i*35+p*50,200+Math.sin(p*TAU+i)*24);c.restore();}
}
function smooth(p){return p*p*(3-2*p);}
function farewell(c,view,time){
  const {ground,friends,pan}=view;
  for(const [id,pose] of Object.entries(friends)){
    const {x,y,scale,hide=0}=pose;
    if(x<-100||y<-110||hide===1)continue;
    c.save();
    if(hide){
      c.beginPath();c.rect(x-95,ground-130,190,130);c.clip();
    }
    heroShadow(c,{x,y:ground,height:Math.max(0,ground-y),left:-Infinity,right:Infinity,slope:0},scale);
    drawHero(c,id,x,y,scale,pose.face??1,time,true,pose);
    c.restore();
  }
  if(!friends.hedgehog||pan>420)return;
  const hide=friends.hedgehog.hide;
  const unfurl=smooth(unit(hide*4));
  if(!unfurl)return;
  // Leaves stay rooted in the clearing as the camera moves away.
  c.save();c.translate(302-pan,ground+2);c.scale(1,unfurl);
  for(let i=-6;i<=6;i++){
    c.save();c.translate(i*6,0);
    c.rotate(i*.14+.18*Math.sin(i+time*11)*Math.sin(Math.PI*hide));
    const h=35+13*Math.cos(i*2)+25*Math.sin(Math.PI*hide);
    patch(c,i%2?'#47785b':'#659957',0,0,[-17,-10,-20,-h+6,0,-h],[18,-h+9,13,-8,0,0]);
    line(c,[[0,-2],[0,-h*.72]],'#9cbc74',1.8);c.restore();
  }
  c.restore();
}

export function drawDeparture(c,scene,next,transition,clock,calm,trailLift=0){
  const view=departureView(transition.progress,next,trailLift);
  const {pan,ground,travel}=view;
  const cameraY=next.map.ground-ground;
  const previous=scene.level,arenaX=previous.map.goal+360;
  const time=calm?0:clock;
  const bleed=sceneMargins.get(c)??0;
  // One background, one camera. Only the terrain on the two sides of the join differs.
  background(c,trailOrigin(previous.stage,previous.map)+arenaX+pan,time,cameraY,bleed,540,next.platforms,pan-960,clock);
  if(pan<960+bleed){
    c.save();c.beginPath();c.rect(-bleed,0,962-pan+bleed,540);c.clip();
    drawLevel(c,{...previous,camera:arenaX+pan},scene.config,time,{
      cameraY,worldWidth:arenaX+1100,hideHero:true,hideForeground:true,
      terrainOnly:true,visitorAlpha:0
    });
    c.restore();
    c.save();c.translate(-pan,ground-arenaGround);
    tree(c,740,325,1.55,'#7b7860','#78a082');
    drawKing(c,previous.stage,scene.red,clock,400,0,1,false);
    c.restore();
  }
  const camera=pan-960;
  drawLevel(c,{...next,camera},scene.config,time,{
    cameraY,terrainOnly:true,join:true,hideHero:true,hideForeground:true
  });
  farewell(c,view,clock);
  heroShadow(c,{x:view.x,y:ground,height:0,slope:0,left:-Infinity,right:Infinity},view.scale);
  const hop=next.motion?.hop;
  const step=next.hero==='bunny'?(view.worldX-150)/bunnyStride(hop):view.step;
  drawHero(c,next.hero,view.x,ground,view.scale,1,next.elapsed,true,{walk:view.walk,step,hop});
  paperWash(c);
  c.save();c.translate(0,(1-travel)*85);
  nearLeaves(c,camera,time,next.map.waterfall);c.restore();
}

export function drawBossEntry(c,level,boss,config,time,entry,moteTime=time){
  drawBoss(c,boss,time,'',0,null,entry,{level,config,moteTime});
}
export function drawMenu(c,time,calm=false){
  const turf=446,flowers=432,flight=4.5,rest=6,cycle=flight+rest;
  const bleed=sceneMargins.get(c)??0;
  background(c,0,calm?0:time,0,bleed);
  ground(c,-bleed,turf,960+2*bleed,110);
  const side=Math.floor(time/cycle)%2?-1:1;
  const travel=Math.min(time%cycle,flight);
  c.save();c.translate(139,flowers);
  meadow(c,{calm,guest:'butterfly',side,duration:flight,height:152,rootY:turf-flowers+1},travel,time);
  c.restore();paperWash(c);
}

function spray(c,x,y,t,target,tip,width){
  const L=target-x;
  const point=(u,h)=>[tip+(x+L*u-tip)*width,y-4*h*u*(1-u)*width+u*u*2];
  // A compact pulse opens into a mist. Each drop has its own takeoff time.
  c.save();
  for(let j=0;j<27;j++){
    const delay=j===0?0:.012+.108*((j*13)%27)/27;
    const u=(t-.27-delay)/.24;
    if(u<0||u>1.00001)continue;
    const spread=j===0?0:Math.sin(j*8.46)*(.4+.6*(j%5)/4);
    const [a,b]=point(u,9);
    const r=j===0?4.1:1+(j%4)*.52;
    const taper=1-.6*u;
    c.save();c.translate(a,b+spread*17*u*Math.sqrt(width));c.rotate(Math.atan2(74*u-36+spread*17,L));
    c.globalAlpha=j%3===0?.94:.72;
    ellipse(c,0,0,r*(1+1.6*taper),r,'#3596b6');
    ellipse(c,.3,-.25,r*(.83+1.5*taper),r*.81,'#86e0ec');
    ellipse(c,r*.3,-r*.42,r*.7,r*.24,'#f5ffff');
    c.restore();
  }
  c.restore();
}

function sprig(c,x,y,theta,size,col){
 c.save();c.translate(x,y);c.rotate(theta);c.scale(size,size);
 patch(c,col,0,0,[4,-7,14,-10,21,-4],[17,3,7,5,0,0]);line(c,[[0,0],[12,-3]],'#fff9cd70',1.2);c.restore();
}
// Each friend leaves the clearing in pedestal coordinates. The camera moves
// the whole group, but the friends stay opaque until they are out of sight.
// A cast shadow can fade on the wood or on the grass, never between them.
function stumpShadow(c,x,y,shadow,scale,fade){
  if(fade>=1)return;
  c.save();
  c.globalAlpha*=1-smooth(fade);
  ellipse(c,x,y,shadow.rx*scale,shadow.ry*scale,'#29433167');
  c.restore();
}

function leaveGlade(c,id,x,size,t,p,view,shadow){
  c.save();
  c.globalAlpha=1;
  c.translate(x,374);
  if(id==='owl'){
    const u=unit((p-.025)/.42),fly=smooth(unit(u/.22));
    const rise=u*u*(view.height*.8+220);
    const flap=fly*(1.12-.87*Math.cos(u*TAU*3.4));
    ellipse(c,0,0,shadow.rx*(1-fly),shadow.ry*(1-fly),'#29433167');
    drawHero(c,id,185*smooth(u),5*Math.sin(Math.PI*unit(u/.15))-rise,
      size*(1-.23*smooth(u)),1,t,false,{wing:flap,gesture:-.28*fly});
  }else if(id==='bunny'){
    const u=unit((p-.055)/.46),turn=smooth(unit(u/.14));
    const stride=unit((u-.1)/.9);
    const hop=Math.abs(Math.sin(stride*2*Math.PI));
    const dx=-(view.width*.6+60)*stride;
    const floor=35*smooth(unit(stride*2));
    stumpShadow(c,0,0,shadow,1,unit(stride/.13));
    if(stride>.14){
      c.save();c.globalAlpha*=smooth(unit((stride-.14)/.28))*(1-.55*hop);
      ellipse(c,dx,35,shadow.rx*(1-.38*hop),shadow.ry*(1-.4*hop),'#29433167');
      c.restore();
    }
    c.translate(dx,floor-84*hop);
    c.scale(1-.42*Math.sin(turn*Math.PI),1);
    drawHero(c,id,-17+34*turn,0,size,turn<.5?1:-1,t,false,{air:hop,flight:-Math.sin(stride*4*Math.PI)});
  }else{
    const u=unit((p-.06)/.32),hide=smooth(unit((u-.24)/.76));
    const rustle=Math.sin(Math.PI*u);
    ellipse(c,0,0,shadow.rx*(1-hide),shadow.ry*(1-hide),'#29433167');
    c.save();c.beginPath();c.rect(-150,-210,300,215);c.clip();
    drawHero(c,id,-21-30*hide,161*hide-7*rustle,size,1,t,false,{gesture:rustle*.5,second:true});
    c.restore();
    // Leaves open first, then close over the stick and settle on the stump.
    const growth=smooth(unit(u/.34));
    c.globalAlpha=1-smooth(unit((p-.42)/.17));
    for(let n=-5;n<=5&&growth>0;n++){
      c.save();c.translate(n*14,4);c.rotate(n*.15+.12*rustle*Math.sin(t*12+n));
      const h=growth*(43+12*Math.cos(n*4)+48*rustle);
      patch(c,n%2?'#47785b':'#659957',0,0,[-23,-8,-21,-h,0,-h],[24,-h,20,-7,0,0]);
      line(c,[[0,0],[0,-h*.7]],'#a7c77f',1.8);c.restore();
    }
  }
  c.restore();
}

function gladeDecor(c,t,light,decor,width,height,floor){
 c.save();c.globalAlpha=decor;
 const forestWidth=width<height?height*960/540:width;
 c.save();c.translate((width-forestWidth)/2,0);c.scale(forestWidth/960,height/540);
 const dusk=false;
 for(let i=0;i<32;i++){
   const x=(i*174.73)%946+10*Math.cos(t+i),y=100+i*31%265+6*Math.sin(t+i),r=1.6+Math.sin(t*1.6+i);
   c.save();c.globalAlpha*=light;forestGlow(c,x,y,r*6,'#ffe08566');c.restore();ellipse(c,x,y,r,r,'#fff5b7bd')
 }
 for(const side of [0,1]){
  c.save();c.translate(side?960:0,0);c.scale(side?-1:1,1);
  c.scale(1,floor/height*540/379);
  patch(c,dusk?'#152f40':'#275a4d',0,379,[70,414,68,335,54,252],[31,93,164,45,208,-8],[147,-33,34,13,0,0]);
  for(let i=0;i<7;i++){
    const x=i*56-16,y=100-i*15+14*Math.sin(i*7.7);
    ellipse(c,x,y-80,88,74,dusk?'#214051':'#3e795c');
    ellipse(c,x,y-98,87,74,dusk?'#152f40':'#2c614e');
    for(let n=0;n<3;n++)sprig(c,x+n*11,y-20,n+.09*Math.sin(t+i),1.2,dusk?'#42625d':'#7ba25f')
  }
  for(let i=0;i<15;i++)sprig(c,8+i*7,359+18*Math.sin(i),-1.42+.45*Math.sin(i*4+t*.6),2.6+Math.sin(i),dusk?'#2a5655':'#528264');
  c.restore()
 }

 c.restore();
 const shade=c.createLinearGradient(0,0,0,height);
 const edge=floor/height;
 for(const [p,col] of [[0,'#092a2cf2'],[.26,'#123932bf'],[.43,'#0f3f3433'],
   [edge,'#133b3005'],[edge+.015,'#10333666'],[edge+.05,'#102e36ed'],[1,'#102e36']]){
   shade.addColorStop(p,col);
 }
 c.fillStyle=shade;c.fillRect(0,0,width,height);
 c.restore();
}

const clearingMap={ground:446,profile:[[0,446]]};
// The six leaves share their silhouettes between both sides of the wreath.
// Bake the soft light alone. Keep the animated leaf and its vein as vectors.
const wreathLights=new Map();
function wreathLeaf(c,x,y,theta,size,col,index,light){
 const matrix=light>0&&c.getTransform?.();
 if(matrix&&c.canvas?.ownerDocument){
   const density=Math.hypot(matrix.a,matrix.b);
   const full=.9-index*.06;
   let tile=wreathLights.get(index);
   if(!tile||tile.density!==density){
     const surface=c.canvas.ownerDocument.createElement('canvas');
     const pad=30;
     surface.width=Math.ceil(22*density)+pad*2;
     surface.height=Math.ceil(20*density)+pad*2;
     const g=surface.getContext('2d');
     const ox=pad,oy=surface.height/2;
     g.translate(ox+surface.width*2,oy);
     g.scale(density,density);
     g.shadowOffsetX=-surface.width*2;
     g.shadowColor='#ffd473';g.shadowBlur=14;
     sprig(g,0,0,0,full,col);
     tile={surface,density,ox,oy};
     wreathLights.set(index,tile);
   }
   const {surface,ox,oy}=tile;
   c.save();c.translate(x,y);c.rotate(theta);
   const scale=size/(full*density);
   c.scale(scale,scale);
   c.globalAlpha*=light;
   c.drawImage(surface,-ox,-oy);
   c.restore();
 }
 sprig(c,x,y,theta,size,col);
}
const woodShapes=new Map();
function seat(c,x,i,lit){
 const P=(d,k,w=0)=>{
   let p=woodShapes.get(d);
   if(!p){p=new Path2D(d);woodShapes.set(d,p)}
   if(w){c.lineWidth=w;c.strokeStyle=k;c.stroke(p)}
   else{c.fillStyle=k;c.fill(p)}
 };
 const E=(a,b,u,v,k)=>ellipse(c,a,b,u,v,k);
 c.save();c.translate(x,374);c.lineJoin=c.lineCap='round';
 for(let j=0;j<4;j++){
   const side=i===2?-1:1;
   sprig(c,side*(87+j*3),34,side===1?-1.35+.32*j:-1.55-.31*j,.78+.33*Math.sin(j+1),['#5b8047','#75964d','#94ac54','#b3c661'][j]);
 }
 if(i===0){
   c.save();c.translate(-100,35);c.scale(.74,.74);P('M-3 0Q0 -7 -3 -12L2 -12L4 0','#f4ddb0');P('M-10 -10Q-2 -26 9 -13Q14 -9 5 -9Q-14 -6 -10 -10','#d77f48');E(-3,-14,2,1.4,'#ffe7ac');c.restore()
 }
 E(0,36,102,4.2,'#42633922');E(0,35,94,3.8,'#46573130');
 // A single continuous contact line. Side roots spread along the trail.
 c.save();if(i===0)c.scale(-1,1);
 if(i===0){
   c.save();c.beginPath();c.moveTo(-110,-12);c.lineTo(110,-12);c.lineTo(110,31);
   c.lineTo(26,32);c.lineTo(13,34);c.lineTo(10,38);c.lineTo(-110,38);c.closePath();c.clip()
 }
 P('M-71 0C-72 13 -78 24 -94 31Q-101 35 -93 35Q-70 34 -58 36C-39 38 -32 34 -13 35Q4 37 25 36Q52 35 64 36Q82 35 95 35Q99 34 92 31C75 23 73 13 71 0Z','#a36540');
 P('M-71 1Q-71 21 -94 32Q-75 31 -65 23Q-67 29 -77 34Q-54 32 -50 4M-39 4C-39 17 -38 23 -56 35C-30 33 -24 20 -25 4M-6 4Q-4 22 -12 35Q-2 34 8 36Q5 17 10 5M34 4Q37 27 52 35L69 35Q48 23 50 4M62 2Q63 25 93 33C77 22 73 12 71 1','#c38450');
 P('M-49 6Q-47 20 -56 28Q-48 24 -45 15L-44 20L-41 6M-23 6L-25 21L-20 16Q-20 27 -29 34Q-13 30 -15 7M14 5Q10 19 14 29L17 23Q18 32 27 35Q21 20 24 6M53 3Q52 20 64 26L61 19Q69 30 82 32Q61 20 61 2','#885237');
 P('M-64 12Q-67 22 -76 27M-34 16Q-35 24 -43 29M0 13Q1 19 -2 27M42 19Q44 25 50 29','#e6a967aa',2.2);
 c.save();c.translate(i===1?-31:16,19);c.rotate(-.16);
 P('M-5 8C-5 4 -9 -6 -1 -7C6 -8 6 -1 5 4L8 9Q3 5 -5 8','#925633');
 E(-1,0,4.2,5,'#ce8c54');E(-1,0,2.2,2.9,'#895135');c.restore();
 P('M-72 0Q-68 -6 -10 -6Q43 -7 71 -2Q76 4 66 5Q40 9 -5 8Q-66 8 -72 3Z','#c98a50');
 P('M-72 0C-71 -7 -28 -5 -8 -6C25 -7 69 -6 72 0C69 5 23 5 3 6C-24 6 -70 4 -72 0','#eab46e');
 P('M-55 0C-45 -4 47 -5 55 0C47 4 -30 4 -41 2M-22 0Q0 -3 25 0Q16 2 -12 1M-62 3L-51 2','#b879434f',1.25);
 c.save();c.globalAlpha*=lit*.46;E(0,0,58,4.6,'#ffe993');c.restore();
 if(i===0)c.restore();
 if(i===0){
  // The rabbit's seat is mirrored. The moss follows its left-hand root.
  // Far root, narrow bark cleft, then the nearer buttress.
  P('M42 2Q44 -1 49 0Q52 -3 57 -3Q64 -6 70 -3Q76 -2 75 4L77 10L73 13L67 12L64 15L56 14L52 17L54 11L51 10L53 7Q48 8 47 5Q43 5 42 2Z','#667f40');
  P('M45 2L53 -1L63 -3Q73 -4 75 2L74 5L77 10L73 9L70 12L68 6L65 8L62 6L59 10L55 11L56 6L51 6L50 4Z','#83994a');
  P('M42 2Q45 0 49 0Q51 -3 57 -2Q64 -6 70 -3L74 0L70 2L66 1L62 3L60 2L54 4L50 3L47 4Z','#a0b45a');
  P('M46 1L50 0L53 1L48 2ZM55 -1Q60 -4 65 -3L61 -1L58 0ZM70 3L73 4L72 7Z','#b7c56a');
  P('M9 35Q13 32 21 32Q24 29 30 30Q31 26 36 27L36 24Q42 24 41 20Q44 19 46 21Q45 17 49 16L48 14Q51 11 56 13Q58 9 62 11Q65 7 70 9L72 6Q77 6 77 12Q81 13 80 17Q85 18 84 22Q89 22 91 27Q97 27 99 34Q90 36 77 35Q63 36 51 35Q39 35 31 35Z','#667f40');
  P('M27 33Q31 29 37 30L42 26Q47 27 49 22Q53 23 54 18L60 16Q59 21 54 23Q53 29 43 31L38 34ZM53 34Q63 31 65 26Q70 24 68 19Q72 16 70 12L74 9L78 15L77 17Q85 20 85 25Q91 24 93 29L98 33Q90 31 85 33L77 30Q72 29 68 32Z','#758e45');
  P('M41 24Q40 20 45 21Q48 18 48 15L54 13Q59 11 61 12Q65 8 68 10L73 7Q76 8 76 12Q71 11 70 15L66 14L64 18Q62 14 57 16L53 15L51 19L48 20L47 23ZM14 34Q18 32 23 33L28 30L33 31Q39 27 42 29L36 33L30 32L27 34Z','#819a4b');
  P('M54 30Q57 26 60 26L62 23L64 24Q62 28 54 30ZM74 14Q79 13 79 18Q83 19 84 24L81 23L80 26Q76 21 72 22L75 18L72 17ZM83 27Q89 24 92 29L96 32L89 30L87 31Z','#99ac55');
  P('M51 15Q53 11 58 13L55 15ZM62 12Q65 8 69 10L67 12L65 11ZM72 9L74 7L76 10ZM77 17L80 19L77 20ZM84 27L88 26L86 28ZM40 26L44 24L44 26Z','#adbc64');
  E(45,16,1.3,1.1,'#91a454');E(54,10,1.6,1,'#839549');E(39,20,1,1,'#91a454');E(34,26,1.4,.9,'#94a652');
  P('M61 -3Q50 -6 50 -15Q60 -14 61 -3M62 -3Q61 -15 75 -18Q74 -7 62 -3','#769444');
  P('M63 -3Q70 -12 82 -8Q76 0 63 -3','#9eb758');
  P('M-78 35Q-72 29 -66 31Q-61 25 -54 31L-49 35Z','#9cb554');
  P('M-69 32Q-64 28 -59 30Q-63 33 -69 32','#c0d075');
 }else if(i===2){
  P('M-87 35Q-78 32 -75 28Q-71 21 -63 24Q-58 18 -53 24Q-51 29 -44 30Q-40 30 -38 35Z','#859d4d');
  P('M-80 33Q-73 21 -63 25Q-57 18 -54 26Q-49 31 -44 32Q-54 32 -59 29Q-66 32 -70 30Z','#afc363');
  // Three stems turn upward out of the same bark fissure.
  P('M56 26Q60 17 68 17L73 20L65 25Z','#7c492e');
  const cap=(u,v,r,z)=>{
   c.save();c.translate(u,v);c.rotate(r);c.scale(z,z);
   E(0,0,10,2.7,'#ad693e');
   E(0,.6,8.6,1.5,'#ffdea4');
   P('M-10 0C-10 -10 7 -13 10 -2Q11 1 7 0Q0 -2 -10 0','#c27a42');
   P('M-10 0C-10 -8 3 -12 8 -5Q10 -3 8 -2Q0 -4 -10 0','#e8a962');
   E(-3,-6,1,.75,'#b87641');E(.5,-5,.8,.65,'#bf7943');E(3,-6,.65,.55,'#c48146');
   c.restore()
  };
  P('M65 20Q80 13 81 -5','#b97c4b',6);
  P('M66 19Q78 12 80 -5','#f0c283',3.6);
  P('M76 -1L84 0L85 3L79 2L75 3Z','#ffe0ac');
  cap(81,-6,.08,1.06);
  P('M66 22Q89 22 96 7','#ba7944',5);
  P('M69 21Q89 20 96 7','#efbe82',3);
  P('M91 9L98 12L96 14L90 12Z','#f9d998');
  cap(96,7,.28,.84);
  P('M64 22Q68 19 67 11','#f1c58b',4);
  cap(67,11,-.18,.72);
 }else
 for(const side of [-1,1]){
  c.save();c.scale(side,1);
  c.translate(0,0);
  if(side===1||i===2){
   P('M44 35Q51 32 51 27Q52 23 56 24Q57 15 62 16Q65 16 66 22Q68 25 72 26Q79 28 76 31Q81 31 85 35Q61 37 44 35','#879e50');
   P('M50 33Q55 31 54 28Q58 27 59 20Q62 14 64 22Q62 27 70 28Q74 29 70 32Q60 30 50 33','#acbd5f');
   P('M56 30Q57 26 63 26Q64 29 56 30M59 22Q60 17 63 20Q63 23 59 22','#c7d477');
  }else{
   P('M49 35Q52 31 58 31Q60 23 67 26Q74 23 77 30Q81 29 89 35Z','#93aa52');
   P('M57 33Q61 25 68 28Q74 26 75 31Q64 30 57 33','#bccb6d');
  }
  c.translate(67,1);c.rotate((i-side)*.055);
  P('M1 0Q-8 -10 0 -19Q9 -12 1 0','#98b454');
  P('M1 0Q-11 0 -14 -12Q-2 -13 1 0','#76944a');
  P('M0 0Q4 -11 14 -11Q13 1 0 0','#89a64d');
  P('M-13 1Q-10 -4 -4 -3Q1 -6 6 -1Q13 0 9 5Q4 10 -2 6Q-12 6 -13 1','#859b48');
  P('M-13 1Q-10 -4 -4 -3Q1 -6 6 -1Q10 -1 10 3Q4 1 0 4Q-5 1 -13 1','#b2c562');
  P('M-9 0Q-7 -3 -2 -1Q-5 1 -9 0','#d3da81');
  c.restore()
 }
 c.restore();
 // Edge of the turf runs in front of the roots, with bark visible in the gaps.
 const bank=[
 'M-109 36Q-102 33 -94 34Q-88 30 -76 32Q-70 34 -63 33Q-56 30 -48 33Q-40 36 -29 34Q-18 31 -9 35Q3 37 15 34Q23 33 32 35Q43 34 52 31Q59 30 68 33Q73 35 81 33Q97 30 111 36Q96 40 77 38Q60 41 39 38Q27 39 15 38Q-17 40 -32 38Q-49 39 -66 38Q-91 40 -109 36',
 'M-111 36Q-101 33 -94 33Q-87 29 -77 32Q-67 35 -57 34Q-46 31 -39 33Q-32 36 -23 35Q-9 32 2 35Q15 35 25 32Q31 31 39 34Q54 36 65 34Q76 30 82 32Q96 31 110 36Q94 39 73 38Q54 40 41 38Q29 40 6 38Q-21 39 -42 38Q-58 40 -75 38Q-98 40 -111 36',
 'M-112 36Q-103 32 -88 33Q-78 30 -68 34Q-50 36 -42 33Q-36 29 -24 33Q-12 36 0 34Q10 32 16 34Q30 36 41 33Q54 30 63 34Q77 36 86 33Q98 31 106 36Q90 39 74 38Q61 40 44 38Q31 39 11 38Q-11 40 -29 38Q-47 41 -65 38Q-93 40 -112 36'
 ];
 const turf=c.createLinearGradient(0,32,0,39);turf.addColorStop(0,'#98b35a');turf.addColorStop(.51,'#a5bf61');turf.addColorStop(1,'#acc36500');P(bank[i],turf);
 const light=[
 'M34 35Q53 28 64 33L74 36Q59 33 50 36ZM80 34Q93 30 106 36L94 35L87 36Z',
 'M-107 36Q-90 30 -82 32L-72 35Q-89 33 -93 36ZM-56 34Q-44 30 -35 34L-45 35ZM12 35Q31 28 43 35L27 34L23 36ZM63 35Q73 30 83 33Q92 31 106 36L89 35L80 36Z',
 'M-110 36Q-91 31 -79 33L-65 36L-83 35L-95 37ZM-47 34Q-35 28 -21 34L-30 34L-40 36ZM31 35Q48 29 62 34L51 34L44 36ZM77 35Q92 31 104 36L91 35Z'
 ];
 P(light[i],'#bcd16e');
 const stone=(x,y,k)=>{
   c.save();c.translate(x,y);c.scale(k,k);
   P('M-10 1Q-9 -4 -3 -5L4 -5Q8 -4 10 1Q7 5 -4 4Q-9 4 -10 1','#6b825d');
   P('M-9 0Q-7 -6 3 -5L7 -2L3 0L-4 1Z','#aeb98a');c.restore()
 };
 const tuft=(x,y,k,d)=>{
   c.save();c.translate(x,y);c.scale(d*k,k);
   P('M0 0Q-4 -1 -9 -10Q-3 -8 0 -3Q-1 -12 3 -16Q5 -9 2 0','#759747');
   P('M1 0Q4 -8 12 -9Q8 -2 1 0M-1 0Q-8 -1 -12 -6Q-5 -6 -1 0','#abc45c');c.restore()
 };
 if(i===0){const foot=c.createLinearGradient(0,25,0,38);
 foot.addColorStop(0,'#82974300');foot.addColorStop(.55,'#8fa74e');foot.addColorStop(.82,'#a8bf60');foot.addColorStop(1,'#b4cb6800');
 P('M-108 36Q-100 35 -93 31Q-80 22 -71 25Q-57 23 -48 27Q-36 27 -30 32L-12 36Q-54 39 -108 36',foot);

 P('M-108 36Q-104 32 -95 33Q-90 31 -85 34L-80 36Z M-68 36Q-52 28 -41 31Q-32 30 -24 35Q-39 38 -68 36','#a7bd5e');
 E(-64,36,19,2.1,'#546e423d');
 sprig(c,-57,35,-2.36,.63,'#7c994a');
 sprig(c,-57,35,-1.05,.72,'#a0ba54');
 sprig(c,-56,35,-.18,.56,'#b7cb69');
 stone(-68,35,.76);
 P('M-77 36Q-85 36 -88 30Q-80 30 -77 36M-77 36Q-80 29 -77 26Q-74 31 -77 36M-51 36Q-44 32 -35 34L-42 36Z','#b7cc68');   tuft(77,36,1.05,1);stone(66,36,.94);stone(52,36,.43)}
 if(i===1){tuft(-82,36,.95,-1);stone(-70,36,.78);tuft(28,35,.5,1);tuft(88,36,.73,1)}
 if(i===2){tuft(-89,36,.8,-1);tuft(-38,35,.66,1);stone(-29,36,.67);stone(54,36,.73);tuft(87,36,.64,1)}
 c.restore();

}

function drawGlade(c,t,light,state,view){
 const {glows,sizes,arcs,ages,flowerX,flowerSpin,flightLift}=state;
 const ids=['bunny','hedgehog','owl'];
 const xs=[220,480,740];
 const {left,top,width,height}=view;
 const departure=view.entry?.progress??0;
 // Give the companions a head start before tracking the player.
 const progress=unit((departure-.2)/.8);
 const {pan,travel,flight,decor}=trailWalk(progress);
 const fit=Math.min(width/960,height/540);
 const startScale=width<height?height/540:fit;
 const scale=mix(startScale,fit,pan);
 // The portrait camera zooms out. Convert the screen pan into world units
 // at the current zoom so each stump stays above the same marks in the soil.
 const zoom=scale/startScale;
 const shift=960*fit*pan;
 const camera=shift/scale-960;
 const dx=(width-960*scale)/2,dy=(height-540*scale)/2;
 const floor=mix(374-top+35*.85,height/2+(176-(view.lift??0))*fit,pan);
 const cameraY=446-(floor-dy)/scale;
 const bleed=Math.max(0,dx/scale);
 // Match the trail's scenery clock from the first menu frame.
 const moteTime=state.still?t:(view.worldTime??t);
 const clock=view.reduceMotion?0:moteTime;
 c.save();
 c.fillStyle='#153b36';c.fillRect(0,0,width,height);
 c.translate(dx,dy);c.scale(scale,scale);
 // The opaque soil covers the lower part of the sky and its shading.
 background(c,camera,clock,cameraY,bleed,Math.min(540,(view.level?482:448)-cameraY),view.level?.platforms??[],camera,moteTime);
 const movingLevel=view.entry?{...view.level,camera}:null;
 if(movingLevel){
   c.save();c.beginPath();c.rect(-bleed,0,960+2*bleed,540);c.clip();
   c.translate(-camera,-cameraY);
   extras(c,movingLevel,clock,true,bleed);
   forestVisitors(c,movingLevel,446,clock,1,bleed);
   extras(c,movingLevel,clock,false,bleed);
   c.restore();
 }
 const grass=446-cameraY;
 // While the framing settles, the window can extend below the 540px playfield.
 // Cover the full visible depth in camera coordinates, including portrait views.
 const bottom=(height-dy)/scale;
 c.fillStyle='#243f39';c.fillRect(-bleed,grass+108,960+2*bleed,Math.max(0,bottom-grass-108));
 const trail=movingLevel??{camera};
 const map=trail.map??clearingMap;
 c.save();c.translate(-camera,-cameraY);
 drawTrail(c,map,map.width??(960+bleed+20),clock,trail,bleed+20);
 c.restore();
 if(view.entry&&pan>0){
   c.save();c.beginPath();c.rect(-bleed,0,960+2*bleed,540);c.clip();
   drawLevel(c,movingLevel,view.config,clock,{
     cameraY,bleed,terrainOnly:true,sharedGround:true,hideHero:true,hideForeground:true,deferPlants:true
   });
   c.restore();
 }
 c.restore();
 if(decor>0)gladeDecor(c,t,light,decor,width,height,floor);
 const baseY=floor-35*.85*zoom;
 let launchShadow;
 c.save();c.translate(width/2-shift,floor);
 c.scale(zoom,zoom);c.translate(-width/2,-(374-top+35*.85));
 c.save();c.translate(-left,-top);
 for(let i=0;i<3;i++){
  c.save();
  // The logs stay anchored to the grass as the camera passes them.
  // Scale around each pedestal, keeping the flower, wreath and hands together.
  c.translate(xs[i],374);c.scale(.85,.85);c.translate(-xs[i],-374);
  const x=xs[i],v=glows[i],s=sizes[i],a=arcs[i],phase=ages[i]%7.6;
  if(decor>0&&v*light>.001){
    c.save();c.globalAlpha*=decor*v*light*(.95+.05*Math.sin(t*2.35));
    forestGlow(c,x,300,115+100*v,'#fff3b9ed');
    forestGlow(c,x,312,80+42*v,'#ffec9eaf');
    for(let j=0;j<9;j++){
     const u=(t*.39+j*.113)%1;
     const xx=x+Math.sin(j*12.23)*91+Math.cos(u*6+j)*6,yy=370-181*u;
     const r=Math.sin(u*Math.PI)*2.1;
     forestGlow(c,xx,yy,5*r+.1,'#ffee99be');ellipse(c,xx,yy,r,r,'#fffddf');
    }
    c.restore()
  }
  if(typeof Path2D==='function')seat(c,x,i,v*decor);
  else{
    ellipse(c,x,395,102,18,'#0e323b50');
    rounded(c,x-93,371,186,38,19,'#73503a');
    rounded(c,x-90,372,180,28,14,'#b48150');
    for(let j=0;j<5;j++)line(c,[[x-74+30*j,395],[x-57+30*j,391]],'#653e3466',2);
    ellipse(c,x,376,96,16,'#93ab5d');ellipse(c,x,373,90,12,'#aec479');
    c.save();c.globalAlpha*=v*decor;ellipse(c,x,376,96,16,'#b7cb69');ellipse(c,x,373,90,12,'#ebdf87');c.restore();
  }
  if(decor>0&&a>.001){
    c.save();c.translate(x,278);c.globalAlpha*=decor*smooth(unit(a*1.6));
    for(let k=0;k<2;k++){
      c.save();c.scale(k?1:-1,1);
      const tint='#fff9c6',rr=108+6*a+Math.sin(t*1.85)*1.5;
      if(light){c.shadowColor='#ffd473';c.shadowBlur=14*light*v}
      const angle=.69-1.92*a;
      c.strokeStyle=tint;c.lineWidth=2.7;c.lineCap='round';c.beginPath();c.arc(0,0,rr,angle,.69);c.stroke();
      c.shadowColor="transparent";c.shadowBlur=0;
      for(let j=0;j<6;j++){
       const q=.63-.19*j,n=smooth(unit((q-angle+.08)/.31));
       if(n>0)wreathLeaf(c,rr*Math.cos(q),rr*Math.sin(q),-1.17-.5*(j%2)+.052*Math.sin(t*2+j),(.9-j*.06)*n,j%2?'#f8cb70':tint,j,light*v);
      }
      if(a<1&&light){c.globalAlpha*=light*smooth(unit((1-a)*5));forestGlow(c,rr*Math.cos(angle),rr*Math.sin(angle),14,'#fff9b6ce')}
      c.restore()
    }
    c.restore()
  }
  if(view.entry&&departure>=.6&&view.entry.hero!==ids[i]){c.restore();continue;}
  const motion=(start,len)=>Math.sin(Math.PI*unit((phase-start)/len))**2*s;
  const greet=motion(.28,.92),listen=motion(1.48,1.52),second=motion(4.49,1.69);
  const tilt=listen-.74*motion(2.82,.81);
  const flutter=second*(.72+.28*Math.sin((phase-4.5)*10));
  const ear=motion(1.42,.65)+.7*motion(2.09,.55);
  const blink=1-.94*Math.max(motion(3.21,.17),motion(6.48,.21),.88*motion(6.79,.15));
  const bob=i===2?greet*9+second*6:0;
  const shadow={rx:36+4*s-bob*.6,ry:2.6+s*.4};
  if(view.entry?.hero===ids[i]){
    launchShadow=shadow;
    c.restore();continue;
  }
  const scale=[1.49,1.71,1.84][i]*(1+.113*s+.003*s*Math.sin(t*2.2));
  if(view.entry){
    leaveGlade(c,ids[i],x,scale,t+i*.7,departure,view,shadow);
    c.restore();continue;
  }
  ellipse(c,x,374,shadow.rx,shadow.ry,'#29433167');
  drawHero(c,ids[i],x-[17,21,0][i],374-bob,scale,1,t+i*.7,false,{
    air:i===2?.29*greet:0,wing:1.04*flutter,gesture:[.40*greet+.47*ear,.5*greet+.88*listen,.43*greet+.81*tilt][i],
    second:i===1,land:i===1?1.7*motion(.23,.46)+.9*second:0,can:second,leaf:second,blink
  });
  c.restore();
 }
 c.save();c.translate(flowerX,374+.85*(-215+Math.sin(t*2)*3)-flightLift);
 c.scale(.85,.85);
 c.rotate(flowerSpin);c.globalAlpha=decor*smooth(unit(glows.reduce((p,q)=>p+q,0)));
 if(light){c.save();c.globalAlpha*=light;forestGlow(c,0,0,48,'#ffec92c9');c.restore()}
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);ellipse(c,0,-8,5.3,8.4,'#fff7c0')}
 ellipse(c,0,0,7,7,'#ebac50');c.restore();
 c.restore();
 c.restore();

 if(!view.entry)return;
 // The actor leaves its pedestal once and travels in the same world as the logs.
 const hero=view.entry.hero,i=ids.indexOf(hero),owl=hero==='owl';
 const offset=[17,21,0][i]*.85;
 const startX=xs[i]-left-offset;
 const distance=width/2+(960+view.level.x+19-480)*fit-startX;
 const x=startX+distance*travel-shift;
 // Touch down halfway to the neighbouring stump, then run in front of it.
 const landing=(xs[1]-xs[0])/2+offset;
 const jump=unit(Math.sqrt(travel*distance/landing));
 const air=owl?flight:jump;
 const lift=Math.sin(Math.PI*air);
 const afterLanding=Math.max(0,travel*distance-landing);
 const run=owl?0:smooth(unit(afterLanding/38))*(1-smooth(unit((progress-.86)/.13)));
 // Changing apparent depth takes the whole camera move, independently of
 // how quickly the hero lands. Interpolate the scale ratio in log space.
 const depth=smooth(unit((progress-.035)/.925));
 const initial=[1.49,1.71,1.84][i]*.85*(1+.113*sizes[i]);
 const size=initial*Math.pow(.82*fit/initial,depth);
 const y=owl?floor-35*.85*zoom*(1-smooth(air))-lift*104*fit:
   baseY+35*.85*zoom*jump*jump-4*jump*(1-jump)*Math.min(62*fit,68);
 // The stump moves with the camera. Only the shadow on the grass follows the hero.
 const stumpX=width/2-shift+(xs[i]-480)*zoom;
 stumpShadow(c,stumpX,baseY,launchShadow,.85*zoom,unit(air/(owl?.13:.32)));
 const groundFade=smooth(unit((travel*distance-offset-55)/55));
 if(groundFade>0){
   c.save();c.globalAlpha*=groundFade;
   c.translate(x,floor);c.scale(fit,fit);
   heroShadow(c,{x:0,y:0,left:-40,right:40,slope:0,height:Math.max(0,(floor-y)/fit)},size/fit);
   c.restore();
 }
 drawHero(c,hero,x,y,size,1,mix(t+i*.7,0,smooth(air)),false,{
   air:lift,flight:-Math.sin(TAU*air),walk:run,
   step:afterLanding/fit/(i===0?bunnyStride(true):140),
   wing:owl?lift*.55*Math.sin(progress*35):0,
   land:owl?0:2*Math.sin(Math.PI*unit(afterLanding/50))
 });
 c.save();c.translate(dx,dy);c.scale(scale,scale);
 c.beginPath();c.rect(-bleed,0,960+2*bleed,540);c.clip();
 if(pan>0){
   c.save();c.translate(-camera,-cameraY);
   trailPlants(c,movingLevel,clock,true,bleed);
   if(movingLevel.ladybird)paintLadybird(c,movingLevel.ladybird);
   c.restore();
 }
 c.globalAlpha=pan;
 paperWash(c,bleed);
 nearLeaves(c,camera,clock,view.level.map.waterfall,bleed);
 c.restore();
 // Let the framing converge on the playfield before handing over to #scene.
 c.save();c.globalAlpha=smooth(unit((progress-.58)/.4));c.fillStyle='#153b36';
 const barY=(height-540*fit)/2;
 if(barY>.01){c.fillRect(0,0,width,barY);c.fillRect(0,height-barY,width,barY);}
 c.restore();
}

// Each menu visit owns its animation clock. Retarget from the current pose.
export function createGlade(still=false){
 let chosen=-1,elapsed=0,from,clock=0;
 const glows=[0,0,0],sizes=[0,0,0],arcs=[0,0,0],ages=[0,0,0];
 let flowerX=480,flowerSpin=0,flightLift=0;
 function tween(a,b,t){return mix(a,b,smooth(unit(t)))}
function advance(dt){
 elapsed+=dt;
 for(let i=0;i<3;i++){
   const on=i===chosen;
   ages[i]+=dt;
   glows[i]=tween(from.glows[i],+on,elapsed/(on?.82:.61));
   sizes[i]=tween(from.sizes[i],+on,(elapsed-(on?.08:0))/(on?.75:.54));
   arcs[i]=tween(from.arcs[i],+on,(elapsed-(on?.10:0))/(on?.88:.51));
 }
 const u=unit(elapsed/.68);
 flowerX=tween(from.x,220+chosen*260,u);
 flowerSpin=tween(from.spin,chosen*Math.PI*.5,u);
 flightLift=from.lift*(1-smooth(u))+Math.sin(u*Math.PI)**2*unit(Math.abs(from.x-220-chosen*260)/180)*32;

}

 function pick(index){
   if(chosen===index)return;
   chosen=index;elapsed=0;
   from={glows:[...glows],sizes:[...sizes],arcs:[...arcs],x:flowerX,spin:flowerSpin,lift:flightLift};
   ages[chosen]=0;
   if(still)advance(1.1);
 }
 pick(1);
 return {
   pick,
   get selected(){return chosen},
   get still(){return still},
   setStill(value){
     still=value;
     if(still)advance(1.1);
     else ages[chosen]=0;
   },
   draw(c,dt,view={left:0,top:0,width:960,height:540}){
     if(!still){clock+=dt;advance(dt)}
     drawGlade(c,clock,1,{still,glows,sizes,arcs,ages,flowerX,flowerSpin,flightLift},view);
   }
 };
}

function drawDandelions(c,l,time,clock,left=-Infinity,right=Infinity){
  for(const p of l.dandelions){
    if(p.x<left||p.x>right)continue;
    const age=p.release?clock-p.release.at:3;
    c.save();c.translate(p.x,terrainY(l.map,p.x)+1);
    for(let j=-1;j<=1;j++)budLeaf(c,0,0,j*.84,13,['#468354','#80ac4b','#5b9546'][j+1]);
    c.rotate(p.bend+.08*Math.sin(2*time+p.x*.15));
    line(c,[[0,0],[1,-p.h*.55],[0,-p.h]],'#588645',1.8);
    c.translate(0,-p.h);c.rotate(.19*Math.sin(time+p.x));
    ellipse(c,0,0,3,3,'#ac833d');
    c.globalAlpha*=unit(1-Math.max(0,3-age)*.32);
    for(let j=0;j<15;j++){
      c.rotate(TAU/15);line(c,[[0,0],[0,-7]],'#fffbe0',.85);
      ellipse(c,0,-7,2.5,2.6,'#fffdf1cf');
    }
    c.restore();
  }
}
function drawParachutes(c,plants,clock){
  for(const {release} of plants){
    if(!release)continue;
    const a=clock-release.at;
    if(a>=2.3)continue;
    for(let i=0;i<4;i++){
      c.save();c.globalAlpha*=unit((2.3-a)*2);
      c.translate(release.x+release.face*(13+10*i)*a+7*Math.sin(5*a+i),
        release.y-(32+13*i)*a+15*a*a);
      c.rotate(.65*Math.sin(4*a+i));
      line(c,[[0,0],[0,6]],'#98764f',.9);
      for(let j=-2;j<=2;j++)line(c,[[0,0],[j*2,-4+Math.abs(j)]],'#fffef0',1.2);
      c.restore();
    }
  }
}

function paintLadybird(c,b){
  const T=(x,y,r,s=1)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s)},R=()=>c.restore(),sin=Math.sin;
  const E=(...v)=>ellipse(c,...v),P=(...v)=>patch(c,...v),L=(...v)=>line(c,...v);
  T(b.x,b.y,b.tilt,.88);c.scale(b.dir<0?-1:1,1);
  const ink='#293d37',yaw=Math.abs(b.dir),flap=sin(b.beat);
  if(b.open>.01){
    T(4*yaw,-2,1.56*b.open);E(-4,-2,7.6,4.2,'#b93f38');E(-7,-3,1.3,1.3,ink);R();
  }
  E(0,-1,7.4,5.1,'#263831');
  for(let j=-1;j<2;j++){
    const step=b.mode==='walk'?sin(b.steps+j*3)*1.2:0;
    L([[j*4,1],[j*4-1+step,4],[j*4-2+step,5.5-b.wing*3]],ink,1.2)
  }
  if(b.wing>.01)for(const side of [-1,1]){
    T(3*yaw,-2,.42+.78*flap+side*.34,b.wing);c.scale(side===1?1:2*yaw-1,1);
    P('#fff9dcce',0,0,[-6,-4,-20,-6,-20,-1],[-19,4,-8,2,0,0]);
    L([[0,0],[-13,-1],[-19,-1]],'#9ac4b7',.75);R()
  }
  T(4,-1,b.open*.97);E(-4,-2,7.8,5.6,'#dc5747');for(let [x,y] of [[-9,-3],[-5,0],[-3,-5],[0,-2]])E(x,y,1.35,1.35,'#513736');E(-7,-6,1.6,.8,'#ffb498');R();
  for(const s of [-1,1]){
    const feel=s*(1.9+.7*sin(b.steps*.41+s));
    L([[7*yaw,-3],[10*yaw+feel,-6],[11*yaw+feel*1.6,-7.2]],ink,.87);
  }
  E(7*yaw,-1,3.8,4,ink);E(7*yaw+1,-2,1,1,'#fffad4');R();
}
function wild(c,l,t,back,zone,off,bleed){
 const west=l.camera-bleed-off,east=l.camera+960+bleed-off;
 const E=(...v)=>ellipse(c,...v),P=(...v)=>patch(c,...v),L=(...v)=>line(c,...v),T=(x,y,r=0,s=1)=>{c.save();c.translate(x,y);c.rotate(r);c.scale(s,s)},R=()=>c.restore();
 const sin=Math.sin,cos=Math.cos,gate=(a,b)=>smooth(unit((a)/b)),pulse=(a,b)=>sin(Math.PI*unit(a/b))**2,blink=(a)=>1-.95*pulse(a%3.82-2.1,.19);
 function nut(x,y,r,z){T(x,y,r,z);E(0,0,4,5,'#c28745');E(-1.6,-1,.87,2,'#efbd76');L([[0,-3],[1,-7]],'#674031',1.3);E(0,-3,5,2.4,'#825133');R()}
 function seedling(x,y,r,s,col){T(x,y,r,s);P(col,0,0,[-9,-9,-8,-18,0,-24],[7,-14,8,-6,0,0]);L([[0,0],[-1,-13]],'#cee49c88',1);R()}
 function bell(x,y,s){
  T(x,y,flowerTouch(l,x+off,y),s);for(let z=-1;z<=1;z++)seedling(0,0,z*.8,.74,'#508756');
  for(const z of [-1,1]){
   T(z*2,0,z*.12+.046*sin(t*1.6+x));const h=z<0?34:46;
   c.beginPath();c.moveTo(0,0);c.bezierCurveTo(2,-h,9*z,-h-9,15*z,-h);c.strokeStyle='#50825b';c.lineWidth=1.6;c.stroke();
   T(15*z,-h,.18*sin(t*1.8+x+z));P(z<0?'#968abe':'#b09bc9',0,-2,[-7,-1,-4,6,-8,9],[-6,11,-4,8,-2,10],[0,13,2,9,4,10],[8,11,8,9,6,7],[5,4,5,-2,0,-2]);E(-2,3,1.3,3,'#d0bee0');R();R()
  }R()
 }
 function tuft(x,y,z){T(x,y,brush(l,x+off,y),z);for(let j=-4;j<=4;j++){T(0,0,j*.22+.055*sin(t*2+j*.45));const h=28+10*cos(j*2.7);P(j%2?'#67954f':'#88ae5a',-3,0,[-4,-h*.5,0,-h,6,-h],[1,-h*.72,3,-4,2,0]);R()}R()}
 function stones(x,y){for(let i=0;i<4;i++){const a=i*11,h=2+2*(i%2),base=terrainY(l.map,off+x+a);E(x+a,base-h+1,h+3,h,'#8e9079');E(x+a-1,base-h-1,h+1,h*.5,'#c1bba0')}}
 if(zone===1){
  if(!back&&l.bellStart!=null&&west<720&&east>540){
   const elapsed=(l.elapsed-l.bellStart)*2.65;
   for(const [j,x] of [578,599,622,658,680].entries()){
    const k=gate(elapsed-3.78-j*.22,.68);
    if(k>0)bell(x,terrainY(l.map,x+off),(.46+.25*sin(j*5)**2)*k)
   }
  }
  if(back||west>380)return;
  T(40,446);seedling(-7,0,-1.2,1.6,'#52904c');seedling(-5,0,-.52,1.1,'#699f57');
  T(-7,-3,.03*sin(t*2));P('#498043',0,0,[10,-22,35,-23,54,-8],[41,5,18,6,0,0]);L([[3,0],[24,-8],[47,-8]],'#97b658',1.4);
  R();
  R();
  bell(33,446,.86);nut(299,444,.54,1.07);nut(310,445,-.82,.74);tuft(327,446,.47)
 }else if(zone===2){
  if(back){
   T(l.map.woodpeckerX,446);P('#547964',-17,1,[-9,-101,-28,-290,-6,-380],[7,-389,16,-383,11,-344],[4,-188,9,-66,18,1]);L([[-7,-316],[-58,-357],[-80,-416]],'#547964',10);
   roostLeaves(c,{green:'#608c68',clusters:[[-56,-363,68,45],[8,-382,72,48],[55,-366,51,36]]});
   for(let i=0;i<3;i++){T(5,-186+i*10,(i-1)*.12);E(3,0,8-i,3.7,'#fae2ad');E(3,-1.8,8-i,3,'#c18552');R()}
   const clock=l.elapsed??t, rise=l.birdRise||0;
   const hop=smooth(unit(rise/.48))*.52+smooth(unit((rise-.57)/.43))*.48;
   const leap=sin(Math.PI*unit(rise/.48))+sin(Math.PI*unit((rise-.57)/.43));
   const a=clock%5.8;
   const strike=(start,d)=>gate(a-start,d*.34)*(1-gate(a-start-d*.4,d*.6));
   const brace=(gate(a-.28,.24)-gate(a-1.21,.2)+gate(a-3.18,.27)-gate(a-3.96,.21))*(1-unit(leap*4));
   const hit=brace*(strike(.55,.17)+strike(.73,.16)+strike(.9,.15)+strike(1.06,.15)+strike(3.5,.21)+strike(3.78,.18));
   const look=gate(a-1.28,.19)-gate(a-2.5,.39)+.74*(gate(a-4.1,.2)-gate(a-5.22,.33));
   const cock=pulse(a-.16,.36)+pulse(a-3.06,.42);
   const shift=leap*6;
   const ink='#385f58',wing='#52796b';
   T(23+shift,-208-44*hop,0,.81);
   P(ink,-6,-2,[-10,9,-14,19,-22,27],[-9,24,4,10,7,-1]);
   for(const y of [-6,0])L([[-3,y-2],[-13,y+1],[-20,y-1]],ink,2.1);
   T(0,0,-.045*hit+.015*sin(clock*3));
   E(-1,-6,12,16,ink);
   T(4,-11,-.16-.74*leap-.13*pulse(a-2.27,.64)+.025*sin(clock*4));
   P(wing,-7,-3,[-1,-13,10,-8,10,5],[10,13,6,21,2,24],[-1,16,-10,7,-7,-3]);R();
   const hx=6.2+1.7*cock-1.4*brace-5.3*hit-2.4*look;
   const hy=-21.8-2.1*look+.45*sin(clock*3)+.85*hit;
   L([[1,-13],[hx,hy]],ink,14);
   T(hx,hy,.14+.43*look-.18*brace-.08*hit-.2*cock);
   path(c,[[-7,-2.5],[-18,0],[-7,2.5]],'#42645a');
   E(0,0,10.4,9.7,ink);
   P(ink,-5,-8,[0,-12,8,-9,12,-4],[7,-5,2,-3,-5,-8]);
   const open=1-.96*(pulse(a-1.52,.19)+pulse(a-4.87,.21));
   E(-3.5,0,1.52,1.62*open,'#eee8c2');
   R();R();R();R();return
  }
  T(l.map.snailX,terrainY(l.map,l.map.snailX),0);
  E(0,-4,25,6,'#7c8975');E(-1,-6,22,4,'#a5ad92');E(-6,-8,10,1.6,'#ccd2ad');
  const s=l.snail||{x:5,dir:-1,hide:0,age:0,turn:0};
  const turn=sin(Math.PI*s.turn)**2,hide=Math.max(s.hide,turn);
  const retreat=gate(hide-.31,.65);
  const wave=sin(s.age*1.6);
  T(s.x,-14.5);c.scale(s.dir*(s.turn>.5?-1:1),1);
  E(0,7,19-7*turn,2,'#44544350');
  const stretch=1-.55*turn;
  T(0,0);c.scale(stretch,1);
  const headX=12.4-3.1*retreat+.65*wave,headY=-10+5.4*retreat+.33*wave;
  P('#ca8958',-20,5,[-14,2,-13,1,-9,0],[4,0,6,-3,headX-4,headY],[headX+1,headY-3,headX+5,headY+1,headX+4,3],[13,9,-14,8,-20,5]);
  P('#f1c885',-19,5,[-9,5,6,5,16-4*retreat,2],[16,8,-12,9,-19,5]);
  for(const z of [-1,1]){
    const up=1-gate(hide-(z<0?.08:.26),.64);
    if(up<.02)continue;
    const ax=headX+z*2.35,bx=ax+(z*2.7+.8*sin(s.age*1.22+z))*up;
    const by=headY-2-up*(11.7+z+.6*sin(s.age*1.8+z));
    L([[ax,headY],[ax+(bx-ax)*.35,(headY+by)*.5],[bx,by]],'#995936',2.1);
    const r=2.92*gate(up,.29);
    E(bx,by,r,r*1.08,'#fff2ce');E(bx+.5,by,r*.7,r*.78,'#273f37');
    if(r>2)E(bx+.96,by-.88,.64,.64,'#fffde8');
  }
  E(headX,headY,5.7,5.1,'#e1a46b');
  if(retreat<.62)L([[headX+1,headY+1],[headX+2.6,headY+1.9],[headX+4.4,headY+1]],'#9c593c',.85);
  R();
  T((-3+.38*wave)*(1-turn),-7+.35*sin(s.age*1.6-.6),.04*wave);
  E(0,0,11.8,11.8,'#a85e3b');E(.3,-.6,10.8,10.6,'#e4a462');
  const spiral=[];for(let i=0;i<=42;i++){const a=i*.303;spiral.push([cos(a)*i*.212,sin(a)*i*.212])}L(spiral,'#ad623a',1.72);
  L([[-6,-7.2],[-4,-8.5],[-2,-8.9]],'#f7ce89',1.5);
  R();R();R();
  T(809,terrainY(l.map,809),brush(l,809,terrainY(l.map,809))*.62);for(let j=-1;j<2;j++){
   T(j*6,0,j*.47+.08*sin(t*1.8+j),j?.74:1);L([[0,0],[-2,-16],[0,-31]],'#6c9846',3);
   const f=[];for(let i=0;i<41;i++){const a=Math.PI+i*.29;f.push([9+cos(a)*(9-.2*i),-31+sin(a)*(9-.2*i)])}L(f,'#80a04a',3);R()
  }R();stones(825,terrainY(l.map,825));tuft(1388,446,.68)
 }else{
  if(back){
   if(east<1900||west>2370)return;
   T(2160,47);
   const bark='#497464',shade='#315c5459';
   // The upper limb bends out over the falling water. Both perches are on its lit side.
   P(bark,20,440,[56,322,27,222,39,158],[49,85,11,45,-53,31],[-28,8,35,38,53,75],[81,133,57,225,75,325],[78,380,95,404,103,440]);
   P(shade,29,440,[65,301,19,218,49,133],[37,232,82,349,57,440]);
   P(bark,56,162,[35,115,-9,109,-66,120],[-122,131,-183,131,-220,103],[-225,98,-223,96,-218,99],[-162,131,-90,105,-46,93],[6,79,20,89,29,80]);
   P(bark,-7,100,[-39,90,-58,65,-67,39],[-50,43,-35,76,15,99]);
   P(shade,-133,126,[-39,119,35,76,45,158],[35,119,2,112,-33,116],[-70,121,-104,128,-133,126]);
   P(bark,52,219,[33,184,-28,198,-78,165],[-81,162,-80,159,-75,162],[-43,181,9,175,38,184]);
   P('#8baa7180',-213,103,[-195,111,-180,115,-155,115],[-175,119,-194,115,-213,103]);
   P('#8baa7180',-69,165,[-49,175,-28,176,-16,177],[-31,179,-56,175,-69,165]);
   P('#83a77b54',46,171,[58,128,44,92,18,65],[51,85,61,120,46,171]);
   for(const [x,y,a,z] of [[-216,103,-2.62,.8],[-207,106,-1.92,.75],[-202,109,2.38,.8],[-200,110,1.43,.57],[-76,164,2.96,.6],[-71,167,2.1,.69],[-64,170,1.46,.56],[-99,121,2.24,.82],[-95,121,1.38,.88],[-89,120,.72,.69],[23,183,-1.96,.86],[26,182,-1.15,.62]])
    sprig(c,x,y,a+.045*sin(t*1.6+x),z,y>115?'#527d56':'#749353');
   roostLeaves(c,{green:'#527f60',clusters:[[55,14,109,56],[-96,16,85,41]]});
   roostLeaves(c,{green:'#648e60',clusters:[[-22,25,76,43]]});
   const clock=l.elapsed??t,a=clock%12;
   const out=gate(a-2.1,1.05),home=gate(a-6.7,1.37),q=out-home;
   const turn=gate(a-1.42,.51)-gate(a-5.31,.53);
   const face=-cos(Math.PI*turn),side=Math.abs(face),front=1-side;
   const active=a<5?out:home,air=sin(Math.PI*active);
   const lift=gate(active,.15)*(1-gate(active-.83,.17));
   const lean=pulse(a-1.91,.22)+pulse(a-6.5,.23);
   const settle=pulse(a-3.13,.24)+pulse(a-8.05,.26);
   const x=-166+124*q, y=115+60*q+(a<5?-37:41+28*cos(Math.PI*active))*air-11*pulse(home-.62,.38);
   const slope=(a<5?-.23+.72*gate(out-.2,.38):.28-.78*gate(home-.14,.39))*lift-.22*pulse(out-.68,.32);
   const wing=lift*(.27+1.19*sin(2*Math.PI*(a<5?(a-2.1)*5.7:(a-6.7)*5.2)))+.18*settle;
   const ink='#3c665f',backWing=ink,teal='#5b8476';
   T(x,y,0,.86);
   T(0,-10+2.6*lean+2*settle+1.35*front,face*slope);
   const dir=face>=0?1:-1;
   function featherWing(far){
    T(-2*face,far?-3:-1);c.scale(dir*(.4+.6*side),1);
    c.rotate((far?-.24:.12)+wing+.44*lift);
    P(far?backWing:teal,4,0,[-3,-9,-11,-1,-15-6*lift,7],[-10,9,-2,7,4,0]);R();
   }
   if(lift>.001)featherWing(true);
   const tail=-face*(19+3*lift);
   P(ink,-3*face,0,[tail*.72,1,tail*.68,5,tail,6+3*lift],[tail*.9,10,tail*.43,9,0,6]);
   E(0,0,10.6+lift*2,9.9-lift*2,ink);
   T(4.5*(-cos(Math.PI*(gate(a-1.36,.51)-gate(a-5.25,.53)))),-9+.42*sin(clock*2)+1.5*lean,face*(.09+.38*(pulse(a-.23,1.08)+pulse(a-3.6,1.38)+pulse(a-9,1.7))-.17*lift));
   E(0,0,10.8,8.6,ink);
   path(c,[[-3*face,-8],[-14*face,-3],[-7*face,-2]],ink);
   path(c,[[6*face-2*front,-1],[29*face,1.4+5*front],[6*face+2*front,3]],ink);
   for(const z of [-1,1])if(z*face>-.6){
    const size=unit((z*face+.6)*2);
    E(z*(4+front*2),-1,1.46*size,1.48*size*blink(clock+1),'#eee8c2');
   }
   R();featherWing(false);R();
   if(lift<.95)for(const z of [-1,1]){const k=z*2.35;L([[k,-4],[k-2*lift*face,-lift*4],[k+3*face,-lift*4]],ink,1.45)}
   R();R();return
  }
  // Continue contact simulation offscreen, so moving back never resets a bend.
  const sees=(x,extent)=>x+extent>=west&&x-extent<=east;
  const by=terrainY(l.map,off+1747);
  if(sees(1747,80))bell(1747,by,.96);else flowerTouch(l,off+1747,by);
  for(const x of [1761,2133]){
    const y=terrainY(l.map,off+x);
    if(sees(x,55))tuft(x,y,x===1761?.85:1.04);else brush(l,off+x,y);
  }
  if(sees(2165,32))stones(2148);
  const clock=l.elapsed??t;
  function reeds(x,side){
   const y=terrainY(l.map,off+x),bend=brush(l,off+x,y,false)*.42;
   const visible=sees(x,124);
   if(!visible&&!(l.dragon&&l.dragon.side===side&&['land','launch','rest'].includes(l.dragon.mode)))return null;
   let perch;
   for(let j=-1;j<=1;j++){
    if(!visible&&j!==0)continue;
    const h=(side===1?[65,82,69]:[62,73,58])[j+1];
    const root=x+j*8,tap=l.reedStems?.[side<0?0:1][j+1]?.angle??0;
    const wind=(j*6+side*5+2.4*sin(clock*1.8+j+x))/h;
    const angle=wind+tap;
    const tip=root+h*sin(angle),top=y-h*cos(angle);
    if(j===0)perch=[tip+15*sin(angle),top-15*cos(angle)-4];
    if(!visible)continue;
    c.beginPath();c.moveTo(root,y);
    c.quadraticCurveTo(root+(tip-root)*.32,y-(y-top)*.58,tip,top);
    c.strokeStyle='#527946';c.lineWidth=2;c.stroke();
    T(tip,top,angle);
    for(let i=0;i<5;i++){
     E(0,-i*3,3.8-i*.25,4.6,i<3?'#996038':'#af7944');
     E(-1.3,-i*3,1,1.3,'#daac69')
    }
    R();
   }
   if(visible)for(let j=-4;j<=4;j++){
    const press=l.reeds?.[side<0?0:1][Math.round((j+4)/4)]??0;
    const h=(32+16*cos(j*4+x))*(1-.64*press),w=7*j+2.7*sin(clock*2+j)+bend*h-side*press*15;
    T(x+j*2,y);P(['#5a8746','#86ae50','#467a50'][(j+6)%3],-3,1,[-4,-h*.5,w*.7,-h,w,-h],[w*.62,-h*.72,5,-12,3,1]);R()
   }
   const leaf=x-side*8+2*sin(clock*1.7)+bend*51-side*34*(l.reeds?.[side<0?0:1][1]??0);
   if(visible)P('#639249',x+side*9,y,[x+side*14,y-24,leaf+side*14,y-53,leaf,y-51],[leaf+side*8,y-44,x+side*5,y-21,x+side*5,y]);
   if(visible)L([[leaf,y-51],[leaf+side*8,y-40]],'#b2c878',1.25);
   return [perch,[leaf,y-57]]
  }
  const leftBank=reeds(reedBanks[0],-1),rightBank=reeds(reedBanks[1],1);
  const f=l.dragon;
  if(!f)return;
  const bank=f.side>0?rightBank:leftBank;
  const [px,py]=f.kind==='stone'?[f.toX,363]:bank?bank[f.kind==='leaf'?1:0]:[f.x,f.y];
  const launch=f.mode==='launch',lift=launch?gate(f.age/f.duration-.25,.75):0;
  const land=f.mode==='rest'?1:launch?1-lift:f.mode==='land'?gate(f.age-f.duration+.24,.24):0;
  const air=launch?gate(f.age/f.duration,.27):1-land;
  const phase=clock*3.4;
  const drift=f.mode==='hover'?sin(Math.PI*unit(f.age/f.duration))*2.2:0;

  const x=f.x+(px-f.x)*land+drift*sin(phase);
  const y=f.y+(py-f.y)*land-39*lift+drift*cos(phase);
  if(!sees(x,80))return;
  const yaw=Math.PI*.5*f.dir;
  const dir=sin(yaw),front=cos(yaw);
  T(x,y,(-.08+(f.kind==='stone'?.17*land:0)-.24*sin(lift*Math.PI))*dir+.06*sin(phase)*air,1.17);
  if(land>.75)for(const z of [-1,1])L([[z,2],[z*3,5],[z*1.6,5.5]],"#32565a",.85);
  L([[0,0],[-14*dir,3.5*front+1.12],[-28*dir,front*7+2.9]],"#367789",2.05);
  for(let n=9;n>=1;n--){
    const f=n/9;
    E(-dir*28*f,(front*7+1.6)*f+1.3*f*f,2.4-.94*f,2.05-.83*f,n%2?'#367789':'#64b6bd');
  }
  function wing(side,pair){
    const beat=sin(clock*31-pair*1.14);
    const reach=pair?22:26;
    const spread=reach*(.91-.12*beat*beat*air);
    const sx=(1-pair*4)*dir+side*front*1.6;
    const ex=side*front*spread-dir*(pair?18:6)+(pair?-5:4)*dir*front;
    const ey=land*(pair?4:6)+land*.85*sin(clock*4+pair)-(pair?6:14)+air*beat*(pair?6:8)-side*dir*4+front*6;
    const len=Math.hypot(ex,ey);
    T(sx,-1,Math.atan2(ey,ex));
    const r=pair?3.5:3;
    P(side*dir>0?'#d7f8f6ac':'#f1ffffdb',0,0,[len*.28,-r,len,-r*1.6,len,0],[len,r*1.4,len*.38,r,0,0]);
    L([[0,0],[len*.6,-.6],[len*.93,0]],'#71adb8',.72);R()
  }
  const far=dir>0?1:-1;
  wing(far,1);wing(far,0);
  E(0,0,5,3.8,'#276d7b');E(0,-1,3.7,2.3,'#60c2c3');
  wing(-far,1);wing(-far,0);
  T(6*dir,front*1.4);
  E(0,0,5+1.6*front,4.7,'#348c96');
  E(dir*1.2,1.7,3.2+front,2.3,'#b4e7d7');
  for(const z of [-1,1]){
    const r=2.7*(1+Math.min(0,z*dir));
    if(r<.1)continue;
    const u=z*3.65*front+dir*1.9;
    E(u,-1,r,r*1.1,'#184957');E(u-.6,-1.9,r*.36,r*.36,'#fffce7')
  }
  R();R()

 }
}

function grow(k,m,seed){
 return Array.from({length:k?9:21},(_,j)=>{
  const flower=k&&m&&[1,3].includes(j),grain=!k&&m===2&&j%5===1;
  const h=k?(flower?(m===2?29:25)+j*1.5:8+rand(j*6+seed)*10):(m===0?19:m===1?25:20)*(.47+.57*rand(j*7+seed))+(grain?8:0);
  const a=(rand(j+seed)-.5)*(k?.74:1.55),root=k?(j*11%9-4)*5:(j-10)*2.25;
  return {j,h,root,a,flower,grain,front:!grain&&!flower&&h<21&&j%2===0,
   dir:0,bend:0,weight:(flower?.39:grain?.47:k?.53:m===1?.59:.77)*(.77+.21*rand(j*5+seed)),phase:rand(j+seed)*6};
 })
}
// The nine samples keep the same spacing and taper on every frame.
const grassTints=[['#729d42','#9fbc49','#b3cf63','#649640'],['#337354','#548d55','#71a960','#87b96a'],['#91a340','#a5b958','#75a34b','#69954f']];
const cloverTints=['#347953','#51944e','#689e48','#4d8c50'];
const cloverLeaf=reusablePatch(0,0,[-11,-5,-5,-13,0,-9],[5,-13,11,-5,0,0]);
const stemSamples=Array.from({length:9},(_,i)=>{
 const f=i/8,taper=.81+.3*Math.sin(f*Math.PI);
 return {lean:.52+.58*f,bend:.22+1.05*f,thin:1.85*(1-f*f)*taper,wide:3.4*(1-f*f)*taper};
});
const blossomDots=Array.from({length:14},(_,u)=>{
 const a=u*2.4,r=Math.sqrt(u)*1.32,tint=Math.sin(a)>.28?0:u%2+1;
 return {x:r*Math.cos(a),y:r*Math.sin(a),white:['#ded9ad','#fff9df','#fffef2'][tint],pink:['#c86d80','#e88d9b','#ffc4b5'][tint]};
});
// Only a blade needs a return edge. Reuse its scratch space across plants.
const bladeEdge=new Float64Array(18);
function drawStems(g,k,m,stems,layer,t){
 for(const s of stems){
  if(layer!==null&&s.front!==layer)continue;
  const {h,a,j,flower,grain}=s;
  const beta=s.bend+(layer===null?0:.036*Math.sin(t*1.85+s.phase*.33));
  const single=k||grain;
  let dx=0,dy=0,angle=0;
  g.save();g.translate(s.root,(s.offset||0)+.7);
  g.beginPath();
  for(let i=0;i<9;i++){
   const sample=stemSamples[i];
   angle=a*sample.lean+beta*sample.bend;
   const sn=Math.sin(angle),cs=Math.cos(angle);
   if(i){dx+=sn*h/8;dy-=cs*h/8}
   if(single){
    if(i)g.lineTo(dx,dy);else g.moveTo(dx,dy);
   }else{
    const r=m===1?sample.wide:sample.thin;
    if(i)g.lineTo(dx-r*cs,dy-r*sn);else g.moveTo(dx-r*cs,dy-r*sn);
    bladeEdge[2*i]=dx+r*cs;bladeEdge[2*i+1]=dy+r*sn;
   }
  }
  if(!single){
   for(let i=16;i>=0;i-=2)g.lineTo(bladeEdge[i],bladeEdge[i+1]);
   g.closePath();g.fillStyle=grassTints[m][j%4];g.fill();
   g.restore();continue;
  }
  g.strokeStyle=k?'#487f42':'#819047';g.lineWidth=k?1.35:1;g.lineCap='round';g.lineJoin='round';g.stroke();
  g.translate(dx,dy);g.rotate(angle*.78);
  if(grain){
   for(let n=0;n<5;n++)ellipse(g,n%2?1:-1,-n*1.65,1.3,2.1,n%2?'#e4b85e':'#f6d586');
  }else if(flower){
   for(const p of blossomDots)ellipse(g,p.x,p.y-(m===2?1:0),2.15,m===2?3.6:2.3,m===1?p.white:p.pink);
  }else for(let u=0;u<3;u++){
   g.rotate(TAU/3);g.save();g.scale(.73,.76);
   cloverLeaf(g,cloverTints[(j+u)%4]);
   line(g,[[-3,-6],[0,-4],[3,-6]],'#b8d880',1);g.restore();
  }
  g.restore();
 }
}

function sway(dt,dx,hit,vines,l,top,t){
 const x=l.x+19,face=l.facing,hero=l.hero,y=top-(l.y+53),lower=y<0,held=null;
 function contacts(){
   if(y>-25)return [];
   const foot=200-y;
   const balls=[[x,foot-38,hero==='owl'?21:18]];
   if(hero==='bunny')for(const s of [-1,1])for(let i=0;i<4;i++)balls.push([x+(s*(6+i)-3-i*2)*face,foot-52-i*7,6]);
   else if(hero==='hedgehog'){
     balls.length=0;
     balls.push([x-9*face,foot-27,24],[x+13*face,foot-24,17]);
     if(!l.roll)for(const [a,b] of twig(l))balls.push([a,b+200-top,6]);
   }
   return balls;
 }
 const balls=Math.abs(x-vines[0].root)<450?contacts():[];
 for(const n of l.snakes||[]){
   if(!(n.hp>0||n.flee>0)||n.surfaceY<=top+25||n.surfaceY>top+155||
      n.x<vines[0].root-130||n.x>vines[vines.length-1].root+130)continue;
   const squat=1-.62*(n.duck||0),base=200+n.surfaceY-top;
   balls.push([n.x+18*n.dir,base-34*squat,12*squat],[n.x,base-10*squat,10*squat],[n.x-21*n.dir,base-8*squat,9*squat]);
 }
 for(const v of vines){
  const {root,pts:q,n,seg}=v;
  const impulse=hit?(Math.sign(root-x)||face)*unit(1-Math.abs(root-x)/90)*({bunny:68,owl:45,hedgehog:89}[hero]):0;
  for(let i=1;i<=n;i++){
   const p=q[i],f=i/n;
   const vx=(p.x-p.u)*.979,vy=(p.y-p.v)*.979;
   p.u=p.x;p.v=p.y;
   p.x+=vx+dt*f*impulse+dt*dt*(32*Math.sin(t*1.7+root+f)+13*v.lean);
   p.y+=vy+dt*dt*830;
   if(!lower&&dx&&!y&&Math.abs(root-x)<36)p.x+=dt*dt*dx*135*(1-f);
  }
  for(let iter=0;iter<10;iter++){
   for(let i=1;i<n;i++){
    const a=q[i-1],p=q[i],b=q[i+1];
    const k=.054,ox=k*((a.x+b.x)*.5-p.x),oy=k*((a.y+b.y)*.5-p.y);
    p.x+=ox;p.y+=oy;if(i>1){a.x-=ox*.5;a.y-=oy*.5}b.x-=ox*.5;b.y-=oy*.5;
   }
   for(let i=1;i<=n;i++){
    const p=q[i];
    if(held?.p===p){p.x+=(held.x-p.x)*.26;p.y+=(held.y-p.y)*.26}
    else if(balls.length){
     let overlap=0,nx=0,ny=0;
     for(const [cx,cy,r] of balls){
      const a=p.x-cx,b=p.y-cy,rr=r+(i%2?2.8:1.2),d2=a*a+b*b;
      if(d2>=rr*rr)continue;
      const d=Math.sqrt(d2)||.001;
      if(rr-d>overlap){overlap=rr-d;nx=a/d;ny=b/d}
     }
     if(overlap&&p.y>232){const push=Math.min(.45,overlap*.25);p.x+=nx*push;p.y+=ny*push}
    }
    p.y=Math.max(227,p.y)
   }
   for(let j=1;j<=n;j++){
    const i=iter%2?j:n+1-j;
    const a=q[i-1],p=q[i],xx=p.x-a.x,yy=p.y-a.y;
    const k=(1-seg/(Math.hypot(xx,yy)||.01))*(i===1?1:.5);
    p.x-=k*xx;p.y-=k*yy;
    if(i>1){a.x+=k*xx;a.y+=k*yy}
   }
  }
  for(let i=1;i<=n;i++){
   const p=q[i],a=q[i-1],b=q[Math.min(i+1,n)];
   const aim=Math.atan2(a.x-b.x,b.y-a.y)*.65;
   p.av+=dt*(180*(aim-p.tilt)-15*p.av);p.tilt+=dt*p.av;
  }
 }
}
function tendrils(c,vines){
 for(const {pts:q,n,lean} of vines){
  c.save();c.lineWidth=1.65;c.lineCap='round';c.strokeStyle='#467049';
  c.beginPath();c.moveTo(q[0].x,223);
  for(let i=1;i<n;i++)c.quadraticCurveTo(q[i].x,q[i].y,(q[i].x+q[i+1].x)/2,(q[i].y+q[i+1].y)/2);
  c.lineTo(q[n].x,q[n].y);c.stroke();
  for(let i=n;i>=2;i-=2){
   const p=q[i],s=((n-i)%4?1:-1)*lean,k=(.66+.36*Math.sin(Math.PI*i/n))*(1+.1*Math.sin(i+q[0].x));
   c.save();c.translate(p.x,p.y);c.rotate(p.tilt);c.scale(k*s,k);c.rotate(.3*Math.sin(i*12+lean)+(i===n?.72:.15));
   patch(c,s>0?'#638f46':'#397b50',0,0,[4,-7,11,-4,13,6],[9,9,2,8,0,0]);
   patch(c,s>0?'#8aaf57':'#59985e',0,0,[4,-7,11,-4,13,6],[9,3,5,1,0,0]);
   c.restore()
  }
  c.restore()
 }
}

function extras(c,l,t,back,bleed){
 c.save();wild(c,l,t,back,l.stage,0,bleed);c.restore();
}
const plantState=new WeakMap();
function gardens(l){
 const plants=l.map.beds.slice();
 for(const index of l.map.shoots){
   if(logStyle(l,index)||(l.stage===3&&index===0))continue;
   const [x,y,w]=l.platforms[index];
   plants.push([x+w-31,0,0,y]);
 }
 const beds=plants.map(([x,k,m,y])=>{
   const base=y??terrainY(l.map,x),stems=grow(k,m,x); if(l.stage===3&&x===928)for(const blade of stems)blade.h*=.68;
   for(const s of stems)s.offset=y==null?terrainY(l.map,x+s.root)-base:0;
   return {x,k,m,y:base,stems,nearHint:y!=null&&Math.abs(x-(l.map.goal-256))<160&&Math.abs(base-(l.map.ground-150))<110}
 });
 const logs=l.platforms.map(([x,top,w],i)=>{
 if(!l.map.shoots.includes(i)||logStyle(l,i))return null;
 const length=Math.min(68,Math.max(20,terrainY(l.map,x+w*.25)-top-40));
 const vines=[[.18,length,1],[.28,length*.69,-1]].map(([f,len,lean])=>{
  const root=x+f*w,n=Math.round(len/6);
  return {root,len,lean,n,seg:len/n,pts:Array.from({length:n+1},(_,i)=>({x:root,y:226+i*len/n,u:root,v:226+i*len/n,tilt:0,av:0}))}
 });return {x,w,top,vines,bank:0};
 });
 return {beds,logs:logs.filter(Boolean),clock:l.elapsed}
}
function trailPlants(c,l,t,front,bleed,hintPlants=null){
 // Retain the overhang of stems and swaying vines beyond both viewport edges.
 const west=l.camera-bleed,east=l.camera+960+bleed;
 let g=plantState.get(l.map);if(!g){g=gardens(l);plantState.set(l.map,g)}
 const dt=Math.min(.045,Math.max(0,l.elapsed-g.clock));
 if(!front)g.clock=l.elapsed;
 for(const p of g.beds){
  if(hintPlants!==null&&p.nearHint!==hintPlants)continue;
  if(p.x<west-65||p.x>east+65)continue;
  c.save();c.translate(p.x,p.y+(front?2:0));
  const y=p.y-l.y-53;
  if(!front)touch(p,dt,l,p.y);
  drawStems(c,p.k,p.m,p.stems,front,t);c.restore()
 }
 if(front)return;
 for(const log of g.logs){
  if(log.x>east+80||log.x+log.w<west-80)continue;
  log.bank+=dt;
  const at=l.motion?.landing;
  if(at&&at.y===log.top&&at.x>=log.x&&at.x<=log.x+log.w&&at.at!==log.last){log.last=at.at;log.hit=true}
  while(log.bank>=1/120){sway(1/120,l.vx/120,log.hit,log.vines,l,log.top,t);log.hit=false;log.bank-=1/120}
  c.save();c.translate(0,log.top-200);tendrils(c,log.vines);c.restore()
 }
}

function budLeaf(c,x,y,angle,len,color){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(len/20,len/20);
 patch(c,color,0,0,[-9,-10,-3,-16,0,-20],[5,-15,9,-4,0,0]);
 line(c,[[0,-2],[0,-12]],'#eeeda53b',1.25);c.restore();
}
function firekiss(c,x,y,k,t,wing){
 if(k<.01)return;
 c.save();c.translate(x,y);c.scale(k,k);
 forestGlow(c,0,0,17,'#ffe45cbf');forestGlow(c,0,0,7,'#fff180e6');
 if(wing){
  c.rotate(.28*Math.sin(t*7));
  for(const s of [-1,1]){
   c.save();c.rotate(s*(.75+.43*Math.sin(t*39)));
   ellipse(c,0,-4,1.3,3.8,'#fffce2cd');c.restore()
  }
  ellipse(c,0,-1.7,1.7,1.7,'#8e5c27')
 }
 ellipse(c,0,.4,2,2.1,'#ffffdd');c.restore()
}
// Only one checkpoint is visible. Reuse its work surfaces across all flowers.
const lampSurfaces=[];
function lampContext(c,w,h,read=false){
 const options=read?{willReadFrequently:true}:undefined;
 if(typeof OffscreenCanvas==='function'){
   try{
     const ctx=new OffscreenCanvas(w,h).getContext('2d',options);
     if(ctx)return ctx;
   }catch{} // Some browsers expose the constructor without 2D support.
 }
 const canvas=c.canvas?.ownerDocument?.createElement?.('canvas');
 if(!canvas)return null;
 canvas.width=w;canvas.height=h;
 return canvas.getContext('2d',options);
}
function lampBuffers(c,index){
 if(lampSurfaces[index])return lampSurfaces[index];
 if(typeof Path2D!=='function')return null;
 const maskCtx=lampContext(c,320,240,true);
 if(!maskCtx)return null;
 const bounce=lampContext(c,480,360),field=lampContext(c,480,480);
 const pen=lampContext(c,240,240),soft=lampContext(c,240,240);
 if(!bounce||!field||!pen||!soft)return null;
 return lampSurfaces[index]={maskCtx,bounce,field,pen,soft,key:null};
}
// Blur the combined shadow once, never the moving light. Browsers without
// a canvas filter use two weighted passes and the field as temporary storage.
function softenLampMask({pen,soft,field}){
 soft.clearRect(0,0,240,240);
 if('filter' in soft){
   soft.save();
   try{
     soft.filter='blur(3px)';
     if(soft.filter==='blur(3px)'){
       soft.drawImage(pen.canvas,0,0);
       return;
     }
   }catch{}finally{soft.restore()}
 }
 field.clearRect(0,0,480,480);
 for(const ctx of [field,soft]){
   ctx.save();ctx.globalCompositeOperation='lighter';
   for(let i=-4;i<=4;i++){
     ctx.globalAlpha=lampWeights[Math.abs(i)]/256;
     if(ctx===field)ctx.drawImage(pen.canvas,2*i,0);
     else ctx.drawImage(field.canvas,0,2*i);
   }
   ctx.restore();
 }
}
const lampWeights=[70,56,28,8,1];

// The mask moves with the lamp, so the same nine sets of pixel addresses
// work for every flower. Prepare a few directions per frame on approach.
const raySteps=128,rayCount=9*360;
let rayOffsets,preparedRays=0;
const rayX=new Float64Array(360),rayY=new Float64Array(360);
for(let i=0;i<360;i++){
  const a=i*Math.PI/180;
  rayX[i]=Math.cos(a);rayY[i]=Math.sin(a);
}
const rayEnds=new Uint32Array(rayCount);
function prepareLampRays(){
  rayOffsets??=new Uint32Array(rayCount*raySteps);
  const end=Math.min(rayCount,preparedRays+72);
  for(;preparedRays<end;preparedRays++){
    const j=Math.floor(preparedRays/360)-4,i=preparedRays%360;
    const sx=2.8*Math.sin(j*2.35),sy=1.5+j*1.75,dx=rayX[i],dy=rayY[i];
    let at=preparedRays*raySteps;
    for(let r=1;r<84;r+=.65){
      const u=Math.floor(160+2*(sx+r*dx)),v=Math.floor(150+2*(sy+r*dy));
      if(u<0||u>=320||v<0||v>=240)break;
      rayOffsets[at++]=(v*320+u)*4+3;
    }
    rayEnds[preparedRays]=at;
  }
}
function petalDistance(pixels,index,sx,sy,dx,dy,bottom){
  // A horizontal or descending ray below the last opaque row cannot hit a petal.
  if(dy>=0 && sy+dy>=bottom)return 320;
  if(index<preparedRays){
    const base=index*raySteps,end=rayEnds[index];
    for(let k=base;k<end;k++){
      if(pixels[rayOffsets[k]]>95)return 1+.65*(k-base);
    }
  }else{
    // A resumed lamp needs a single mask. Don't build a whole lookup table on load.
    for(let r=1;r<84;r+=.65){
      const u=Math.floor(160+2*(sx+r*dx)),v=Math.floor(150+2*(sy+r*dy));
      if(u<0||u>=320||v<0||v>=240)break;
      if(pixels[(v*320+u)*4+3]>95)return r;
    }
  }
  return 320;
}
function lampLight(c,paint,x,y,n,lit,clock,key,buffers,groundAt){
 const phase=clock+n*.71;
 const flicker=.35*Math.sin(phase*3.65)+.145*Math.sin(phase*6.4+.7)+.057*Math.sin(phase*10.2)+.018*Math.sin(phase*14.5+1);
 const power=lit*(.91+.32*flicker);
 const drift=.76*Math.sin(phase*2.9)+.18*Math.cos(phase*5.7);
 const tint='#ffda64';
 const field=215*(.97+.095*flicker);
 if(power>.001&&buffers){
  // Sample the painted front petals, then cast rays from across the luminous flower.
  // Once the blossom settles its silhouette is invariant. Only the light keeps moving.
  if(buffers.flower!==n||buffers.key!==key){
   const b=buffers.maskCtx;
   b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,320,240);
   b.setTransform(2,0,0,2,160-2*x,150-2*y);
   paint(true,b,true);
   const pixels=b.getImageData(0,0,320,240).data;
   let last=pixels.length-1;
   while(last>=0 && pixels[last]<=95)last-=4;
   const bottom=(Math.floor(last/1280)+1-150)/2;
   const m=buffers.pen;
   m.setTransform(.5,0,0,.5,120,120);m.clearRect(-240,-240,480,480);
   m.globalCompositeOperation='lighter';m.globalAlpha=1/9;
   for(let j=-4;j<=4;j++){
    const sx=2.8*Math.sin(j*2.35),sy=1.5+j*1.75;
    const fan=new Path2D();
    // Unoccluded arcs at radius 320 lie outside the 220px glow. Keep
    // both endpoints of every shadow edge and bound each chord to 15°.
    let far=-1;
    for(let i=0;i<360;i++){
     const dx=rayX[i],dy=rayY[i];
     const d=petalDistance(pixels,(j+4)*360+i,sx,sy,dx,dy,bottom);
     if(d===320){
       if(far>=0&&i-far<15&&i<359)continue;
       far=i;
     }else{
       if(far>=0&&far<i-1)fan.lineTo(sx+320*rayX[i-1],sy+320*rayY[i-1]);
       far=-1;
     }
     fan.lineTo(sx+d*dx,sy+d*dy)
    }
    fan.closePath();m.fill(fan);
   }
   softenLampMask(buffers);
   buffers.flower=n;buffers.key=key;
  }
  c.save();c.translate(x,y);
  const grad=c.createRadialGradient(drift,1,2,drift,1,field);
  grad.addColorStop(0,'#fffbd1');grad.addColorStop(.21,tint+'df');grad.addColorStop(.52,tint+'72');grad.addColorStop(.8,tint+'21');grad.addColorStop(1,tint+'00');
  const g=buffers.field;
  g.save();g.translate(240,240);g.clearRect(-240,-240,480,480);
  g.fillStyle=grad;g.fillRect(-240,-240,480,480);
  // Local coordinates in the lantern field, projected onto the path.
  g.save()
  const r=field*.86
  const bank=[]
  for(let u=-240;u<=240;u+=6)bank.push([u,groundAt(x+u)-y])
  const strip=(offset,depth)=>{
    g.beginPath()
    g.moveTo(bank[0][0],bank[0][1]+offset);for(const [u,v] of bank)g.lineTo(u,v+offset)
    for(let i=bank.length-1;i>=0;i--)g.lineTo(bank[i][0],bank[i][1]+offset+depth)
    g.closePath();g.fill()
  }
  const pool=g.createLinearGradient(-r,0,r,0)
  pool.addColorStop(0,'#ffe77400');pool.addColorStop(.5,'#ffe774ff');pool.addColorStop(1,'#ffe77400')
  g.fillStyle=pool;g.globalAlpha=.085
  for(let i=1;i<=12;i++)strip(-5-i*2.7,i*3.6)
  g.restore()
  g.globalCompositeOperation='destination-in';
  g.drawImage(buffers.soft.canvas,-240,-240,480,480);g.restore();
  c.beginPath();c.moveTo(-240,-240)
  for(const [u,v] of bank)c.lineTo(u,v+6)
  c.lineTo(240,-240);c.closePath();c.clip()
  c.globalAlpha*=Math.min(1,power*.89);c.drawImage(g.canvas,-240,-240);
  c.restore()
 }
 return {power,drift,flicker}
}
const bellWidths=[17,15,17,16,18,15,17,18,19,17];
function glassBell(c,fire,down,n,shade,outer,rim){
 const {power,drift,flicker}=fire,wide=bellWidths[n],h=14;
 const neck=down-4,hip=wide*.71;

 c.save();c.beginPath();c.moveTo(-2,-neck);
 c.bezierCurveTo(-3,-neck*.59,-hip*.74,-21,-hip,-14);
 c.bezierCurveTo(-wide*.89,-7,-wide*1.17,4,-wide*1.05,10);
 c.bezierCurveTo(-wide*.96,15,-wide*.68,12,-wide*.48,13.4);
 c.bezierCurveTo(-wide*.26,16.3,wide*.26,16.3,wide*.48,13.4);
 c.bezierCurveTo(wide*.68,12,wide*.96,15,wide*1.05,10);
 c.bezierCurveTo(wide*1.17,4,wide*.89,-7,hip,-14);
 c.bezierCurveTo(hip*.74,-21,3,-neck*.59,2,-neck);
 c.closePath();c.clip();
 const stem=c.createLinearGradient(0,-neck,0,h), stop=p=>(neck-h+2*h*p)/(neck+h);
 stem.addColorStop(0,'#ffe7a900');stem.addColorStop(stop(0),'#ffd57b68');
 stem.addColorStop(stop(.33),'#f8cb78eb');stem.addColorStop(stop(.7),'#ffb143');stem.addColorStop(1,'#a85e26');
 c.fillStyle=stem;c.fillRect(-24,-neck,48,neck+18);
 c.save();c.globalAlpha*=Math.min(1,power);
 forestGlow(c,drift,2,23+flicker*4,'#ffffb6ff');
 c.translate(drift*.56,1-flicker*1.25);
 c.scale(1+.025*flicker,1+.07*flicker);
 for(let i=0;i<4;i++){c.rotate(Math.PI/2);ellipse(c,0,-5,3.8,5.75,'#fffef1')}
 ellipse(c,0,0,3.85,3.85,'#ec9428');ellipse(c,-1,-1,1.3,1.3,'#ffde72');c.restore();
 ellipse(c,-wide*.52,-h*.5,1.35,2.1,'#fffcd2bb');
 for(const s of [-1,1]){
  c.save();c.scale(s,1);patch(c,'#fff9d796',wide*.49,-18,[wide*.73,-11,wide*1.14,3,wide*.71,h*.64],[wide*.92,3,wide*.66,-10,wide*.49,-18]);c.restore()
 }

 c.save();c.scale(wide/17,1);
  patch(c,'#fff9cfb0',-18,9,[-14,14,-9,10,0,13],[9,10,14,14,18,9],[15,16,8,12,0,15],[-8,12,-15,16,-18,9]);
 c.restore();
 c.restore();
 c.save();c.translate(0,-neck);c.scale(1,(neck-17)/25);
  for(const sign of [-1,1]){
   c.save();c.scale(sign,1);
   const vein=c.createLinearGradient(0,0,0,22);vein.addColorStop(0,outer);vein.addColorStop(.55,shade);vein.addColorStop(1,rim);
   patch(c,vein,0,-1,[7,1,6,14,11,22],[6,21,1,16,0,9],[-1,4,0,1,0,-1]);c.restore()
  }
  patch(c,rim,0,3,[-5,9,-3,15,0,18],[3,15,5,9,0,3]);c.restore()
}
function checkpointFlower(c,l,x,y,t){
 const n=(l.flowerId??1)-1;
 // Reduced motion freezes scenery at t=0. Level time still advances until paused.
 const liveClock=t||l.elapsed||0;
 // A restored checkpoint is already in bloom. No simulation or random choices during drawing.
 const restored=l.checkpointReached&&l.flowerStart==null;
 const seconds=l.flowerTime??(restored?7:l.checkpointReached?1+l.elapsed-l.flowerStart:0);
 const A=seconds-1;
 t=seconds+.1;
 const ease=(a,d)=>smooth(unit((A-a)/d));
 const soft=(a,len)=>{const u=unit((A-a)/len);return u*u*u*(10+u*(6*u-15))};
 const calm=[1,3,7].includes(n);

 const tempo=[1,1.09,1,.96,.91,1.11,1.02,.92,1,1.04][n];
 const delay=[.31,.41,0,.24,.14,.36,.38,.16,0,.26][n];
 const pulse=(a,len)=>Math.sin(Math.PI*ease(a,len));

 const rise=soft(-.94,2.67),open=soft(.06,2.48*tempo),light=ease(.78,1.7);
 const [root,tipX,height,bendSize,outer,shade,rim,width,drop,kind]=[
 [-66,18,161,22,'#bb5d39','#ee9662','#ffe0a2',48,42,0],
 [-47,6,169,46,'#598785','#91b795','#fff8d8',39,57,1],
 [-82,32,156,7,'#ad534a','#e98775','#ffc098',62,28,2],
 [-48,15,175,28,'#57658b','#8b93bf','#d7d4ee',45,47,3],
 [-76,23,151,35,'#527951','#90ac52','#e5d678',57,31,4],
 [-59,12,168,12,'#b55a36','#e17d37','#ffd577',36,54,5],
 [-94,36,172,8,'#875076','#bd7395','#ffceba',49,44,6],
 [-55,13,157,49,'#477769','#6faba1','#c4e1b5',51,38,7],
 [-74,26,174,16,'#93754c','#e4bc75','#fff3c2',57,36,8],
 [-68,23,162,28,'#8e423a','#cf5647','#ffa974',54,41,9]
 ][n];
 const base=calm?root:[-53,0,0,0,-58,-49,-60,0,-56,-54][n];
 const reach=calm?tipX:[14,0,0,0,10,9,16,0,12,16][n];
 const curve=calm?bendSize:[34,0,0,0,38,32,31,0,36,35][n];
 const start=.26+.38*delay;
 const bow=soft(start,3.21);
 const swing=Math.sin(t*1.72+n);
 const breeze=.4+.6*soft(2.6,2.15);
 const X=base+36+(reach-base-36)*bow+3*swing*breeze;
 const top=-height+51*(1-rise)+14*soft(.94,2.89)+2*swing*breeze;
 const Y=top+36;
 c.save();c.translate(x,y);
 function glow(u,v,r,alpha){if(alpha===0)return;c.save();c.globalAlpha*=alpha;forestGlow(c,u,v,r,'#ffdc62d9');c.restore()}
 forestGlow(c,0,-98,204,'#16463f82');
 const soil=terrainY(l.map,x+base)-y+3;
 function stem(q){
  let a=1-q;
  if(!calm){
   const bend=curve*(.84+.16*bow);
   return [base-3*a*a*q*bend-3*a*q*q*(bend*.72)+q*q*q*(X-base),
    soil*a*a*a+3*a*a*q*(top*.72)+3*a*q*q*(top-76-18*bow)+q*q*q*top]
  }
  return [a**3*base+3*a*a*q*(base-curve)+3*a*q*q*(base-curve*.7)+q**3*X+Math.sin(q*Math.PI*2)*[0,2,6,-6,3,7,-4,1,-7,4][n]*a,
   a**3*soil+3*a*a*q*(top*.72)+3*a*q*q*(top-76-18*bow)+q**3*top]
 }
 const dark=['#416944','#487563','#74583d','#466059','#4a743e','#617048','#486345','#38665d','#706043','#456541'][n];
 const green=['#81a04e','#8aae78','#a58353','#75a087','#96b44c','#9bb04a','#99aa52','#76a886','#af9861','#7d9a43'][n];
 function stroke(pts,col,w){c.beginPath();for(let z of pts)c.lineTo(...z);c.strokeStyle=col;c.lineWidth=w;c.lineJoin=c.lineCap='round';c.stroke()}
 function leaf(u,v,a,h,w,color,tip=0){
  c.save();c.translate(u,v);c.rotate(a);
  patch(c,color,0,0,[-w,-h*.23,-w*.58,-h*.87,tip,-h],[w*.73,-h*.74,w,-h*.23,0,0]);
  patch(c,'#f1e88440',0,0,[w*.22,-h*.4,-w*.08,-h*.64,tip,-h],[w*.69,-h*.74,w,-h*.23,0,0]);c.restore()
 }
 for(let i=0;i<2;i++){
  const pts=[],tail=[];
  for(let j=0;j<=54;j++){
   const q=j/54,[u,v]=stem(q),[p,r]=stem(q+.002),a=Math.atan2(r-v,p-u),w=([5,3,6,3,4,3.8,5,4,6,5][n])*(1-q*.59);
   for(let s of [-1,1]){
    let z=w*(i?.46+s*.32:s);
    (s<0?pts:tail).push([u+Math.sin(a)*z,v-Math.cos(a)*z])
   }
  }
  c.beginPath();for(let point of pts.concat(tail.reverse()))c.lineTo(...point);c.fillStyle=i?green:dark;c.fill()
 }
 const sprig=(q,s,a,h,w,col)=>leaf(...stem(q),s*a+swing*.04,h,w,col,s*w*.31);
 switch(n){
 case 0:for(let j=0;j<5;j++)sprig(.045+j*.054,j%2?-1:1,1.4-j*.15,31+j*4,11,j%2?dark:green);break;
 case 1:for(let j=-2;j<=2;j++)leaf(base,soil,j*.27,75+17*Math.cos(j*2),7,j%2?green:dark,j*7);break;
 case 2:case 8:for(let s of [-1,1]){
  const [u,v]=stem(s<0?.29:.46);stroke([[u,v],[u+s*18,v-15],[u+s*26,v-40]],dark,3);
  for(let j=0;j<3;j++)leaf(u+s*(14+j*5),v-12-j*10,s*(1.55-j*.5),24,12,j===1?dark:green)
 }break;
 case 3:case 7:for(let j=0;j<12;j++)sprig(.03+j*.034,j%2?1:-1,1.08-j*.022,38-j*2,8-j*.25,j%2?green:dark);break;
 case 4:for(let j=0;j<3;j++)sprig(.08+j*.13,j===1?-1:1,.95,49-j*5,25,j===1?dark:green);break;
 case 5:for(let j=-2;j<=2;j++)leaf(base,soil,j*.49,53+14*Math.sin(j),9,j%2?dark:green,-18*j);break;
 case 6:for(let j=0;j<6;j++){const [u,v]=stem(.1+j*.077);leaf(u,v,j%2?1.26:-1.22,26,16,j%2?green:dark)}break;
 case 9:for(let j=0;j<3;j++)for(let k=-1;k<=1;k++)sprig(.05+j*.11,j===1?1:-1,1+k*.59,30-j*4,11,k?green:dark)
 }
 for(let i=-2;i<=2;i++)leaf(base,soil,i*.67,17+4*Math.sin(i*2),6,i%2?green:dark);
 sprig(.84,-1,.27,20,7,green);
 const turn=.18*(1-bow)+swing*.045*breeze;
 const hang=!t?0:.027*swing*breeze+.082*pulse(.62,1.86)-.046*pulse(2.34,1.68);
 const down=[46,52,40,47,38,46,54,42,45,46][n];
 const lx=X+Math.sin(turn)*(36-28*open)-Math.sin(hang)*down*open,ly=top+30+(down-30)*open;
 const destination=c;
 if(preparedRays<rayCount&&seconds<7&&typeof Path2D==='function')prepareLampRays();
 const buffers=light>0?lampBuffers(c,+!!l.secondLamp):null;
 const fire=lampLight(c,canopy,lx,ly,n,light,liveClock,seconds,buffers,u=>terrainY(l.map,x+u)-y);
 function canopy(front,ctx2,mask=false){
  const c=ctx2||destination;
  c.save();c.translate(X,top);c.rotate(-turn);
  const p=soft(.28+delay,2.48*tempo);
  if(!front){
    ellipse(c,0,drop*.56,13+(width*.81-13)*p,drop*.53,outer);
    ellipse(c,0,drop*.68,10+(width*.74-10)*p,drop*.36,shade);
  }
  for(const s of [-1,1]){
   c.save();c.scale(s,1);
   const at=.08+(s===(n%2?1:-1)?delay:0)+(front?.42:0);
   const v=soft(at-.16,2.55*tempo);
   const curl=.46*Math.sin(Math.PI*v);
   const recoil=0;
   c.rotate(.042*curl);
   const w=16+(width-16)*v,h=57+(drop-57)*v+3*curl-2*recoil;
   const tip=[0,5,-6,8,-2,7,3,-4,-7,0][n]*v+7*curl-3*recoil;
   const cut=(front?1:.4)*(v+.115*curl);
   const color=c.createLinearGradient(0,0,0,h);color.addColorStop(0,outer);color.addColorStop(.65,shade);color.addColorStop(1,rim);
   if(front){
    c.beginPath();c.moveTo(-1,0);c.bezierCurveTo(w*.8,2,w*.66+7*curl,h*.72-9*curl,w,h+tip);
    c.bezierCurveTo(w*.8-6*curl,h+9+4*curl,w*.52,h+4-8*curl,w*.41*cut-6*(1-v),h*(1-.5*cut));
    c.quadraticCurveTo(-10+7*v,h*(1-.64*cut),-1,0);c.fillStyle=color;c.fill();
    patch(c,'#fff6ca40',0,1,[w*.45,3,w*.55,h*.68,w*.86,h],[w*.41,h*.75,w*.31,h*.28,0,1]);
    if(n===1||n===6){
     patch(c,n===1?'#fffce0':'#ed99a0',0,1,[w*.98,3,w*.5,h*.89,w*(1+.21*v),h+6*v],[w*.32,h*.89,w*.65,5,0,1])
    }
    if(n===4||n===8){
     for(let j=0;j<3;j++){
      const len=(.54+j*.2)*w;
      patch(c,j===1?rim:shade,0,1,[len*.91,3,len*.68,h*.55,len*1.17,h*(.78+j*.14)],[len*.27,h*.8,len*.43,h*.17,0,1])
     }
    }
    if(n===2){
     for(let j=0;j<3;j++){
      c.save();c.translate(0,3);c.rotate(-v*(.65+j*.37));ellipse(c,0,h*.53,7+5*v,h*.53,[rim,shade,outer][j]);c.restore()
     }
    }
    if(n===7){
     c.save();c.rotate(-v*.69);patch(c,'#90c7aa',0,1,[26,2,27,26,10,37],[-2,33,-5,18,0,1]);c.restore()
    }
    if(n===9){
     for(let j=0;j<3;j++){
      c.save();c.rotate(-v*(.65+j*.31));ellipse(c,0,h*.57,6+5*v,h*.61,j===1?'#df7051':shade);ellipse(c,0,h*.91,2,2,rim);c.restore()
     }
    }
    if(n===5){
      patch(c,'#ffe59688',0,1,[w*.35,5,w*.8,h*.6,w,h],[w*.58,h*.77,w*.5,12,0,1])
    }
    if([1,3,9].includes(n))for(let j=0;j<3;j++)ellipse(c,w*(.43+.09*j),h*(.54+.12*j),2.3,1.9,rim)
   }else{
    patch(c,outer,0,0,[w*.86,0,w*.7,h*.52,w,h+tip],[w*.55,h+8,w*.24,h,0,0])
   }
   c.restore()
  }
  if(front&&!mask){
   for(let j=-1;j<=1;j++)leaf(0,-3,Math.PI+j*(.38+.52*open),j?18:13,7,j?dark:green);
   ellipse(c,0,-2,6,4,green)
  }
  c.restore()
 }
 if(buffers&&fire.power>.001){
  // Light only the inside surface, clipped to the original painted petals.
  const b=buffers.bounce;
  b.setTransform(1,0,0,1,0,0);b.clearRect(0,0,480,360);
  b.setTransform(3,0,0,3,240-3*lx,210-3*ly);
  canopy(false,b);
  b.save();b.globalCompositeOperation='source-atop';
  const u=lx+fire.drift*1.6,v=ly-9-fire.flicker*2;
  const wash=b.createRadialGradient(u,v,1,u,v,39+fire.flicker*3);
  wash.addColorStop(0,'#ffffcb');wash.addColorStop(.4,'#ffe898');
  wash.addColorStop(.74,'#ffb35491');wash.addColorStop(1,'#ff993400');
  b.globalAlpha=Math.min(.96,fire.power*.98);b.fillStyle=wash;b.fillRect(lx-70,ly-70,140,120);b.restore();
  c.drawImage(b.canvas,lx-80,ly-70,160,120)
 }else canopy(false);
 c.save();c.translate(lx,ly);c.rotate(hang*open-turn*(1-open));c.scale(.54+.46*open,.65+.35*open);
 glassBell(c,fire,down,n,shade,outer,rim);
 c.restore();
 if(fire.power>.001){
  // The halo lies in front of the glass, behind the outer petals.
  c.save();c.globalCompositeOperation='screen';
  const u=lx+.9*fire.drift,v=ly+1-fire.flicker;
  const r=62+fire.flicker*6;
  const halo=c.createRadialGradient(u,v,0,u,v,r);
  halo.addColorStop(0,'#ffffd92a');halo.addColorStop(.24,'#ffdc726a');
  halo.addColorStop(.43,'#ffb04156');halo.addColorStop(.72,'#ffb54125');halo.addColorStop(1,'#ffb54100');
  c.globalAlpha*=Math.min(1,fire.power);c.fillStyle=halo;c.fillRect(u-r,v-r,r*2,r*2);c.restore();
 }
 canopy(true);
 const spots=[-106,-78,-49,81,108,136];
 for(let i=0;i<6;i++){
  const u=spots[i],v=terrainY(l.map,x+u)-y;
  const land=2.65+[0,3,5,4,2,1][i]*.24;
  const f=ease(land,.84),bend=Math.sin(f*Math.PI);
  const turn=flowerTouch(l,x+u,terrainY(l.map,x+u));
  const dx=5*Math.sin(i*4+t*1.8)+4*bend,h=19+9*f+6*Math.cos(i*4);
  const tx=u+dx*Math.cos(turn)+h*Math.sin(turn),ty=v-h*Math.cos(turn)+dx*Math.sin(turn);
  c.save();c.translate(u,v);c.rotate(Math.atan2(tx-u,v-ty));c.fillStyle='#547842';c.fillRect(-1.6,-Math.hypot(tx-u,v-ty),3.2,Math.hypot(tx-u,v-ty));budLeaf(c,0,0,.47+.41*f,17,'#719644');budLeaf(c,0,0,-.55-.42*f,13,'#46754a');c.restore();
  c.save();c.translate(tx,ty);c.rotate(.17*Math.sin(i+t*2)+.32*bend+turn);
  for(let j=0;j<5;j++){
   const k=ease(land+j*.054,.57);
   c.save();c.rotate((j-2)*1.256*k);ellipse(c,0,-4-k*2,2.3+1.6*k,5.7,i%2?'#fff9d6':'#ffcf83');c.restore()
  }
  ellipse(c,0,0,4*f,4*f,'#d77b32');c.restore();
  const q=ease(land-1.9,1.9),fly=Math.sin(Math.PI*q);
  const swirl=(t?88:0)*Math.sin(q*Math.PI*3+i)*fly;
  const px=X+(tx-X)*q+swirl+Math.cos(i+t*1.6)*11*(1-q);
  const py=Y+(ty-Y)*q-fly*(t?108:0)+Math.sin(t*2+i)*13*(1-q);
  const k=(!t?f: ease(land-1.9,.4))*(.8+.18*Math.sin(t*4+i))*(1-f);
  glow(t?px:tx,t?py:ty,34*k+1,k);firekiss(c,t?px:tx,t?py:ty,2.1*k,t,false);
  glow(tx,ty,33,bend*.9+.2*f);
 }
 c.restore()
}

// Trail HUD. Keep canvas feedback tied to accepted actions on the game clock.
export function createTrailHud({$,phone=false,input,names,reduceMotion,actionTimes,readHudChoice,saveHudChoice}){
let level,lives,time;
const presses=new Map();
function showPress(btn,key){
 if(key==='jump')return;

 const at=level[key+'At'];
 // Keep a short tap visible. Only an action accepted during this hold can latch.
 const held=level.difficulty==='easy' && key in input.heldSince && at!==input.heldSince[key];
 if(at==null){presses.delete(key);btn.toggleAttribute('data-down',false);return}
 const now=performance.now();
 if(presses.get(key)?.at!==at)presses.set(key,{at,until:now+105});
 btn.toggleAttribute('data-down',now<presses.get(key).until || held);
}
const modes=new Map([[2,'Корал'],[3,'Серця'],[5,'Листя'],[6,'Віночок'],[7,'Корал з віночком'],[8,'Серця з віночком']]);
let wreath=false,mode=2,nowHP=1,nowQ=.4,hitAt=-10,litAt=-10,lastHP=1,lit=false,lifeAt=-10,oldLives=3;
const vital=$('#vital'),power=$('#power'),sp=$('#super-button');
const choices=$('#choices');
modes.forEach((name,n)=>{
 const b=document.createElement('button');
 b.textContent=n;b.title=name;b.setAttribute('aria-label',n+' · '+name);
 b.onclick=()=>{chooseMode(n);saveHudChoice(n);b.blur()};
 choices.append(b);
});
function chooseMode(n){if(!modes.has(n))return;wreath=n>=6;mode=n===7?2:n===8?3:n;$("#game").dataset.design=n;Array.from(choices.children).forEach((b,i)=>b.setAttribute('aria-pressed',[...modes.keys()][i]===n));}
const saved=readHudChoice();
chooseMode(modes.has(saved)?saved:7);
function huHUD(n,h){
 const {hp,max,hpPart,lives,lifeFlower,heart,bar,text}=h;
 const value=hp+' / '+max;
 if(wreath){
  for(let i=0;i<3;i++)lifeFlower(34+(i-1)*23,10+6*(i-1)**2,4.5,i<lives);
  if(n===2){
   text(value,166.5,33,15,600,hudCream,'center');
   bar(81,51,171,10,hpPart,'#ffa092');
  }else{
   text(value,150,33,14,600,hudCream,'center');
   for(let i=0;i<6;i++)heart(90+24*i,56,20,unit(hpPart*6-i));
  }
 }else if(n===2){
  for(let i=0;i<3;i++)lifeFlower(89+i*21,24,4.7,i<lives);
  text(value,252,24,15,600,'#fff9e6','right');
  bar(81,43,171,10,hpPart,'#ffa092');
 }else{
  for(let i=0;i<6;i++)heart(90+24*i,24,20,unit(hpPart*6-i));
  for(let i=0;i<3;i++)lifeFlower(89+21*i,51,4.5,i<lives);
  text(value,219,51,14,600,hudCream,'right');
 }
}
function chengHUD(n,h){
 const {g,hp,max,hpPart,lives,text,lifeFlower,bar}=h;
 if(n===6){

  for(let i=0;i<3;i++)lifeFlower(34+(i-1)*23,10+6*(i-1)**2,4.5,i<lives);
  text(hp+' / '+max,155,33,14,600,hudCream,'center');
  }else{
  for(let i=0;i<3;i++)lifeFlower(88+i*21,22,4.5,i<lives);
  text(hp+' / '+max,231,22,14,600,hudCream,'right');
 }
 if(n>=5){
  for(let i=0;i<6;i++){
   g.save();g.translate(80+i*26,n===6?56:48);g.scale(1.05,1);
   g.beginPath();g.moveTo(0,6);g.bezierCurveTo(0,-5,9,-7,20,-7);g.bezierCurveTo(19,3,11,8,0,6);g.closePath();
   g.fillStyle='#193e36';g.fill();g.clip();g.fillStyle='#c2e795';g.fillRect(0,-8,20*unit(hpPart*6-i),16);g.restore()
  }
 }
}
const hudCream='#fff8e4',hudMint='#b9da98',hudGold='#ffe29e';
function makePens(g){
 function text(str,x,y,size,weight=600,color=hudCream,align='left'){
  g.font=weight+' '+size+'px ui-rounded,system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.fillStyle=color;
  g.fillText(str,x,y);return g.measureText(str).width
 }
 function portrait(x,y,h){drawHero(g,level.hero,x-(level.hero==='hedgehog'?3:0),y+h*.41,h/(level.hero==='bunny'?98:level.hero==='owl'?77:92),1,0)}
 let slot=0;
 function lifeFlower(x,y,r,active){
  const index=slot++;
  const fading=!active&&!reduceMotion&&time-lifeAt<.5&&index===lives;
  const u=fading?smooth(unit((time-lifeAt)/.5)):active?0:1;
  g.save();g.translate(x,y);if(wreath)g.rotate((x-34)*.018);
  const k=(r/9)*(1-.16*u);
  g.scale(k,k);g.globalAlpha=1-.74*u;
  for(let i=0;i<4;i++){g.rotate(Math.PI/2);ellipse(g,0,-8,5.3,8.4,'#fff7c0')}
  ellipse(g,0,0,7,7,u===1?'#28473f':'#ebac50');g.restore()
 }
 function heart(x,y,w,amount=1){
  g.save();g.translate(x,y);g.scale(w/20,w/20);
  g.beginPath();g.moveTo(0,9);g.bezierCurveTo(-20,-4,-5,-13,0,-6);g.bezierCurveTo(5,-13,20,-4,0,9);
  g.fillStyle='#426055';g.fill();g.clip();g.fillStyle='#ff9f91';g.fillRect(-10,9-19*unit(amount),20,20);g.restore()
 }
 function bar(x,y,w,h,q,col=hudMint){
  g.save();g.beginPath();g.roundRect(x,y,w,h,h/2);g.fillStyle='#0c332fe6';g.fill();g.clip();g.fillStyle=col;g.fillRect(x,y,w*unit(q),h);g.restore()
 }
 return {g,portrait,lifeFlower,heart,bar,text}
}
function heroCaption(h){
 const {g,name,text}=h;
 const bust=mode===2||mode>=5;
 const x=34, y=mode===3?61:64;
 const size=mode===2?14:15;
 const hero=level.hero;
 g.save();
 if(bust){
   const zoom=mode>=5?1:.91;
   const scale=zoom*({hedgehog:.77,bunny:.61,owl:.84}[hero]);
   g.beginPath();g.ellipse(x,10,37,40,0,0,Math.PI*2);g.clip();
   drawHero(g,hero,x+(hero==='hedgehog'?1:0),49+({hedgehog:6,bunny:16,owl:14}[hero])*zoom,scale,1,0,false,{hudBust:true})
 }else{
   const height=43;
   const scale=height/({hedgehog:74,bunny:100,owl:73}[hero]);
   drawHero(g,hero,x-(hero==='hedgehog'?4:hero==='bunny'?3:0),y-13,scale,1,0);
 }
 g.restore();
 text(name,x,y,size,mode===2?600:700,hudCream,'center')
}
// These fixed-size canvases retain the last painted frame. Always paint the
// settled frame once after a fade, pulse, cooldown or count animation.
let vitalsFrame,powerFrame;
function drawVitals(dt,t,current,remaining,only){
 if(level!==current){presses.clear();nowHP=lastHP=current.hp/current.maxHp;nowQ=current.charge/100;lit=false}
 level=current;lives=remaining;time=t;
 if(only==='jump'||only==='attack'){drawActions(only);return}

 const hp=level.hp/level.maxHp,q=level.charge/100,held=level.hero==='bunny'&&hp===1&&q===1;
 const ready=q===1&&!level.roll&&!held;
 if(lastHP>hp)hitAt=t;if(lives<oldLives)lifeAt=t;if(ready&&!lit)litAt=t;
 lastHP=hp;oldLives=lives;lit=ready;
 nowHP+=(hp-nowHP)*(1-Math.exp(-dt*13));nowQ+=(q-nowQ)*(1-Math.exp(-dt*14));
 if(Math.abs(nowHP-hp)<.002||reduceMotion)nowHP=hp;
 if(Math.abs(nowQ-q)<.002||reduceMotion)nowQ=q;
 const title=level.map.name.toUpperCase();if($('#trail').textContent!==title)$('#trail').textContent=title;
 const fading=!reduceMotion&&t-lifeAt<.5;
 const prev=vitalsFrame;
 if(!prev||prev.hero!==level.hero||prev.mode!==mode||prev.wreath!==wreath||
    prev.hp!==level.hp||prev.max!==level.maxHp||prev.part!==nowHP||prev.lives!==lives||fading||prev.fading){
   vitalsFrame={hero:level.hero,mode,wreath,hp:level.hp,max:level.maxHp,part:nowHP,lives,fading};
   paintVitals();
 }
 drawPower(ready,held,t);drawActions()
}
function paintVitals(){
 const g=vital.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,310,98);g.save();
 const h={...makePens(g),hp:level.hp,max:level.maxHp,hpPart:nowHP,lives,name:names[level.hero]};
 g.save();if(wreath)g.translate(0,16);heroCaption(h);g.restore();
 if(mode<=3)huHUD(mode,h);else chengHUD(mode,h);
 g.restore()
}
// Hero art is painted once per skill. The charge, highlights and status are separate.
function movementRim(g){
 const gradient=g.createLinearGradient(0,-36,0,36);
 gradient.addColorStop(0,'#ebefbc');
 gradient.addColorStop(.5,'#b3cc8f');
 gradient.addColorStop(1,'#83ab80');
 return gradient;
}
const skillImages=new Map();
function skillIcon(hero){
 if(skillImages.has(hero))return skillImages.get(hero);
 const a=document.createElement('canvas');a.width=a.height=384;
 const c=a.getContext('2d');c.translate(192,192);c.scale(6,6);
 const wash=(x,y,r,...stops)=>{const v=c.createRadialGradient(x,y,0,x,y,r);stops.forEach((s,i)=>v.addColorStop(i/(stops.length-1),s));return v};
 const fade=(x,y,u,v,...stops)=>{const k=c.createLinearGradient(x,y,u,v);stops.forEach((s,i)=>k.addColorStop(i/(stops.length-1),s));return k};
 function p(d,col,edge,w=1){let s=new Path2D(d);if(col){c.fillStyle=col;c.fill(s)}if(edge){c.strokeStyle=edge;c.lineWidth=w;c.lineCap=c.lineJoin='round';c.stroke(s)}}
 function gleam(x,y,r,col='#fff7bd'){c.save();c.translate(x,y);c.scale(r,r);p('M0 -1Q.1 -.13 .78 0Q.1 .12 0 1Q-.12 .1 -.78 0Q-.12 -.1 0 -1',col);c.restore()}
 function disc(x,y,r,col){
 ellipse(c,x,y,r,r,col);
 if(r===33){
 c.save();c.fillStyle='#153d3526';
 for(const [x,y,a,w] of [[-25,17,.8,11],[-18,25,.35,9],[26,12,-.9,10],[22,23,-.5,12],[-22,-21,-.4,10]]){
 c.save();c.translate(x,y);c.rotate(a);c.beginPath();c.ellipse(0,0,w,4,0,0,Math.PI*2);c.fill();c.restore()}
 c.restore();
 }
 }
 c.beginPath();c.arc(0,0,32,0,Math.PI*2);c.clip();
 if(hero==='stride'){
  disc(0,0,33,wash(6,-8,43,'#c7e4c9','#80b5a3','#487d7d','#345969'));
  p('M-34 -11Q-19 -5 -1 -9L-4 9Q-19 4 -34 11L-22 4L-32 1L-14 -1Z','#a7d5be');
  p('M-22 -13L-9 -13M-24 13H-11',null,'#e4ead0',1.8);
  p('M-15 -6L1 -6L-2 -18L22 0L-2 18L1 6L-15 6L-11 0Z',fade(0,-16,0,16,'#fffbe1','#fff4de','#f5c793'),'#335266',1.7);
  gleam(-12,-19,3.8);gleam(11,17,2.7);
 }else if(hero==='jump'){
  disc(0,0,33,wash(6,-8,43,'#ffd7b1','#c58e95','#716986','#454f70'));
  p('M-34 25Q-31 13 -21 16Q-15 7 -8 19Q2 14 8 21Q12 11 20 14Q26 8 33 12L33 33H-34Z','#dfaf99');
  p('M-30 20Q-21 13 -14 22Q-5 17 2 28Q10 19 16 21Q19 11 31 16L26 34H-30Z','#ffe0bd');
  p('M-18 1L0 -23L18 1L7 -3L5 12L0 19L-5 12L-7 -3Z',fade(0,-20,0,18,'#fffbe1','#fff4de','#f5c793'),'#524059',1.8);
  p('M-14 3L-12 13M14 4L12 12M0 22V26',null,'#ffe5c9',2);
  gleam(-18,-10,3);gleam(17,-15,4);
 }else if(hero==='stick'){
  disc(0,0,33,wash(6,-8,43,'#f4cba3','#cb8b65','#956056','#60454d'));
  p('M-25 9Q-14 -31 21 -20Q-10 -23 -25 9M-21 11Q-8 -21 24 -14Q-2 -15 -21 11','#f5eaaf');
  p('M-22 17L10 -11L10 -21L14 -23L16 -15L21 -19L25 -15L-15 23Z',fade(-5,-4,4,5,'#f3d9a9','#d19b68','#996147'),'#624134',1.8);
  p('M-18 17L9 -7M15 -12L21 -17',null,'#f6e7b4',1.6);
  p('M-15 11L-8 18M-12 8L-5 15M-9 5L-2 12',null,'#7a5139',2);
  p('M12 -18Q1 -13 -3 -24Q8 -28 12 -18', '#bad77d','#595e3b',1.2);
  p('M12 -18L2 -22',null,'#7d9255',1.2);gleam(18,6,5);gleam(9,14,2.7)
 }else if(hero==='plume'){
  disc(0,0,33,wash(6,-8,43,'#e0d1db','#a29ec6','#666397','#42476a'));
  p('M-32 17L9 -14L-25 22M-15 30L15 0L-8 29','#b5a1e3');
  c.save();c.rotate(.77);c.translate(0,18);
  p('M0 1Q-13 -6 -11 -17L-5 -14L-11 -22Q-11 -34 4 -46Q13 -34 10 -24L5 -18L10 -20Q8 -6 0 1Z',fade(-10,-19,10,-19,'#bad2e9','#faf5dc','#b79cd5'),'#4d3e63',1.5);
  p('M0 0Q-1 -22 4 -45Q12 -34 9 -24L4 -17L9 -18Q7 -6 0 0',fade(0,-42,0,-1,'#f8edcd','#c6b6e4','#8e7cb8'));
  p('M-2 9Q1 -22 4 -38',null,'#f8eecc',2.3);
  p('M-6 -11L0 -5M2 -11L7 -18M-7 -25L1 -17',null,'#806c9e',1.4);c.restore();
  gleam(-14,-14,4);gleam(15,9,3)
 }else if(hero==='water'){
  disc(0,0,33,wash(6,-8,43,'#d5ede0','#87bcb9','#527d94','#304c68'));
  c.save();c.translate(-6,2);c.rotate(.36);
  p('M-9 -6C-25 -14 -23 10 -10 8',null,'#324b51',6);p('M-9 -6C-25 -14 -23 10 -10 8',null,'#ace2e9',3);
  p('M-12 -9H10V-2L23 -14L26 -10L10 9V12Q0 16 -12 12Z',fade(-11,0,10,0,'#76b9c5','#caeee9','#639baf'),'#365462',1.6);
  p('M-12 -9H10M21 -16L28 -9',null,'#f6f6e2',3);
  p('M-3 7Q-12 0 -2 -5Q4 5 -3 7','#4f90b0');c.restore();
  p('M22 5Q15 12 22 13Q28 12 22 5M16 12Q10 20 16 20Q22 19 16 12','#d7f4ef');
  gleam(-5,-18,4);gleam(6,-12,2.8)
 }else if(hero==='hedgehog'){
  disc(0,0,33,wash(6,-8,43,'#ffd886','#e99767','#9c5e65','#523e53'));
  p('M-34 -21Q-13 -6 15 -14L3 15Q-22 14 -33 6L-14 3L-32 0L-9 -2Z',fade(-32,0,0,0,'#ff934400','#ebbb5f','#f7f2b9'));
  p('M-33 10Q-4 26 25 6Q15 23 -6 22L2 25Q-21 24 -33 10', '#eab85c');
  p('M-28 9Q-14 17 10 14M-23 -13L-8 -10M-27 -5L-9 -4',null,'#f5e8ab',1.8);
  c.save();c.translate(6,-1);c.rotate(-.16);
  const quill=new Path2D();
  for(let i=0;i<11;i++){const a=i*2*Math.PI/11;quill.lineTo(17*Math.cos(a),17*Math.sin(a));quill.lineTo(23*Math.cos(a+.44),23*Math.sin(a+.44))}
  quill.closePath();c.lineWidth=2;c.strokeStyle='#f0d585';c.stroke(quill);c.fillStyle=wash(-4,-7,31,'#d8a978','#966249','#583b3b');c.fill(quill);
  for(let i=0;i<11;i++){c.rotate(2*Math.PI/11);p('M15 0L20.6 9.5L13 5Q17 5 15 0',i<6?'#72463e':'#e1af77')}
  disc(0,0,15,'#64433e');
  p('M-11 9C-24 -7 -4 -24 11 -12C26 1 5 19 -6 9C-15 1 -4 -10 3 -5C10 0 3 6 -1 3C4 3 4 -2 0 -2C-6 -2 -5 7 3 6C15 4 11 -11 0 -10C-11 -9 -15 1 -11 9',fade(0,-16,0,13,'#f6ecb2','#e2b67b','#c88852'));
  p('M-9 -12Q-1 -18 8 -13',null,'#f8f0c9',1.6);c.restore();
  gleam(-18,17,3);gleam(-12,-19,3.8);
 }else if(hero==='owl'){
  disc(0,0,33,wash(6,-8,43,'#e9d8db','#b29cc7','#75699f','#414468'));
  for(let i=0;i<12;i++){c.save();c.rotate(i*.53);p('M0 5L-3 -33L2 -33Z','#c9deff1e');c.restore()}
  for(const s of [-1,1,0]){
   c.save();c.translate(-8,18);c.rotate(.52+s*.63);c.scale(s?.75:1,s?.79:1);
   p('M-2 14L-2 -24H3Z', '#c4faff97');
   p('M0 1Q-10 -4 -8 -17L-4 -14L-8 -22Q-7 -32 4 -44Q12 -28 9 -21L5 -17L9 -18Q8 -6 0 1Z',fade(-8,-15,9,-15,'#becee9','#f9f8f2','#a293ca'),'#453d5c',1.4);
   p('M0 0Q-1 -22 4 -42Q11 -30 8 -22L4 -17L8 -18Q8 -7 0 0',fade(0,-42,0,-1,'#f9f0d3','#c5c0e9','#917db8'));
   p('M-2 7Q1 -22 4 -38',null,'#faf4da',1.7);
   p('M-4 -10L0 -6M2 -13L6 -18M-4 -24L1 -18',null,'#7a7297',1);c.restore()
  }
  gleam(-19,-9,4.6);gleam(5,15,3.4);gleam(21,-13,2.7);
 }else{
  disc(0,0,33,wash(6,-8,43,'#ffe9ba','#9cc8b6','#628c85','#3a5a68'));
  p('M0 25Q-22 22 -26 4Q-7 5 0 25M0 25Q21 23 25 2Q5 7 0 25',fade(0,3,0,26,'#e4ec9c','#73af5b','#427965'),'#38685c',1.1);
  p('M-20 11L-6 22M6 22L19 10',null,'#d6e6a2',1.3);
  p('M0 -26C-3 -19 -18 -6 -16 5C-14 23 14 24 16 6C18 -6 5 -16 0 -26Z',fade(0,-23,0,19,'#edf7f1','#8bdbd0','#47b0b8','#39808f'),'#e7f5e1',1.65);
  p('M-12 2Q-11 -6 -4 -12',null,'#fcf8f2',2.4);
  p('M-3 -7H3V-1H9V5H3V11H-3V5H-9V-1H-3Z','#f9f1d1','#578b82',1);
  gleam(16,-12,5);gleam(-19,-6,3);gleam(21,-19,2)
 }
 skillImages.set(hero,a);return a;
}
function drawPower(ready,held,t){
 showPress(sp,'super');
 if(sp.disabled!==!ready)sp.disabled=!ready;
 const pulse=ready&&!reduceMotion?Math.sin(unit((t-litAt)/.5)*Math.PI):0;
 const prev=powerFrame;
 if(prev&&prev.hero===level.hero&&prev.charge===level.charge&&prev.part===nowQ&&
    prev.ready===ready&&prev.held===held&&prev.pulse===pulse)return;
 powerFrame={hero:level.hero,charge:level.charge,part:nowQ,ready,held,pulse};
 const g=power.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,128,124);
 const title={hedgehog:'Колючий клубок',owl:'Залп пір’я',bunny:'Повне лікування'}[level.hero];
 const alt=title+' · '+(held?'здоров’я повне':ready?'готово':level.charge+'%')+(phone?'':' · K');
 if(sp.getAttribute('aria-label')!==alt){sp.setAttribute('aria-label',alt);sp.title=alt}
 g.save();g.translate(64,74);const k=1+(ready?pulse*.06:0);g.scale(k,k);
 function circle(r,fill){ellipse(g,0,0,r,r,fill)}
 function arc(r,amount,col,w){if(amount<=0)return;g.beginPath();g.arc(0,0,r,-Math.PI/2,Math.PI*(2*amount-.5));g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.stroke()}
 if(ready){g.shadowColor='#ffda65';g.shadowBlur=27+20*pulse}
 circle(38,'#284439');g.shadowBlur=0;
 arc(34,1,'#45655d',4);
 g.drawImage(skillIcon(level.hero),-30,-30,60,60);
 if(!ready)circle(30,held?'#173f43a0':'#14283d4d');
 const amount=ready||held?1:level.charge===0?0:Math.min(nowQ,.99);
 arc(34,amount,held?'#99c6b8':ready?'#ffe584':'#ffc858',4);
 if(ready){
  arc(30.7,1,'#fff8bf',1.3);
  for(const s of [-1,1]){
   g.save();g.translate(29*s,-19);g.scale(1+pulse*.35,1+pulse*.35);g.fillStyle='#fffcde';g.fill(new Path2D('M0 -7 Q1 -1 6 0 Q1 1 0 7 Q-1 1 -6 0 Q-1 -1 0 -7'));g.restore()
  }
 }else if(!held&&amount>.015){const a=Math.PI*(2*amount-.5);ellipse(g,34*Math.cos(a),34*Math.sin(a),2.3,2.3,'#fff8bd')}
 if(held||!phone){
 g.translate(33,32);circle(10.5,'#183b34');circle(8.7,ready?'#ffe391':'#36594d');
 if(held)line(g,[[-4,0],[-1,3],[5,-4]],'#deffdc',2);
 else makePens(g).text('K',0,.4,11.5,750,ready?'#18382d':'#fff4d5','center');
 }
 g.restore()
}
const actionPads=['jump','attack'].map(key=>{
 const btn=document.querySelector('[data-control="'+key+'"]'),pad=document.createElement('canvas');
 pad.width=384;pad.height=372;pad.setAttribute('aria-hidden','true');btn.replaceChildren(pad);
 return {key,btn,pad}
});
function drawActions(only){
 const medium=level.difficulty==='medium';

 for(const action of actionPads){
  const {key,btn,pad}=action;
  if(only&&only!==key)continue;
  const jump=key==='jump',wait=medium?(jump?level.jumpWait||0:level.cooldown):0;
  showPress(btn,key);
  if(action.hero===level.hero&&action.wait===wait&&action.medium===medium)continue;
  action.hero=level.hero;action.wait=wait;action.medium=medium;
  const icon=jump?'jump':{hedgehog:'stick',bunny:'water',owl:'plume'}[level.hero];
  const label=jump?'Стрибок · Space':{hedgehog:'Удар палицею · J',bunny:'Струмінь води · J',owl:'Перо · J'}[level.hero];
  const title=phone?label.split(' · ')[0]:label;
  if(btn.title!==title){btn.title=title;btn.setAttribute('aria-label',title)}
  const g=pad.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,128,124);g.translate(64,74);
  const circle=(r,col)=>ellipse(g,0,0,r,r,col);
  btn.toggleAttribute('data-waiting',wait>0);
  circle(38,'#284439');
  g.drawImage(skillIcon(icon),-30,-30,60,60);
  const fraction=medium?unit(1-wait/actionTimes(level.hero)[key]):1;
  g.lineWidth=4;g.lineCap='round';
  g.strokeStyle='#45655d';g.beginPath();g.arc(0,0,34,0,Math.PI*2);g.stroke();
  if(fraction>0){
   g.strokeStyle=movementRim(g);g.beginPath();g.arc(0,0,34,-Math.PI/2,Math.PI*(2*fraction-.5));g.stroke();
  }
  if(wait>0){
   circle(30,'#0a1a304f');
   g.beginPath();g.roundRect(-14,9,28,17,8.5);g.fillStyle='#102532e3';g.fill();
   makePens(g).text(Math.ceil(wait)+' с',0,17.5,12,750,'#fff9e6','center');
  }
  if(phone)continue;
  g.translate(jump?25:33,32);
  g.beginPath();g.roundRect(jump?-20:-10,-10,jump?40:20,20,10);g.fillStyle='#183b34';g.fill();
  g.beginPath();g.roundRect(jump?-18:-8,-8,jump?36:16,16,8);g.fillStyle='#36594d';g.fill();
  makePens(g).text(jump?'Space':'J',0,0,jump?10:11.5,750,'#fff4d5','center')
 }
}

for(const id of ['left','right']){
 const left=id==='left',btn=document.querySelector('[data-control="'+id+'"]');
 const pad=document.createElement('canvas');pad.width=384;pad.height=372;pad.setAttribute('aria-hidden','true');
 btn.replaceChildren(pad);
 const g=pad.getContext('2d');g.setTransform(3,0,0,3,0,0);g.translate(64,74);
 ellipse(g,0,0,38,38,'#284439');ellipse(g,0,0,36,36,movementRim(g));
 ellipse(g,0,0,32,32,'#284439');
 g.save();if(left)g.scale(-1,1);g.drawImage(skillIcon('stride'),-30,-30,60,60);g.restore();
 if(phone)continue;
 g.translate(33,32);ellipse(g,0,0,10,10,'#183b34');ellipse(g,0,0,8,8,'#36594d');
 makePens(g).text(left?'A':'D',0,0,11.5,750,'#fff4d5','center')
}
let outgoing=0,previousCount,stamp=-1,previousScene,countSettled=false;
function paintCounts(){
 const n=level.snakes.reduce((total,s)=>total+Number(s.hp>0),0);

 if(previousScene!==level){previousScene=level;stamp=-1;previousCount=n;countSettled=false}
 if(n!==previousCount){countSettled=false;outgoing=level.elapsed-stamp<.34?outgoing:previousCount;stamp=n<previousCount?level.elapsed:-1;previousCount=n}
 if(countSettled)return;
 const age=level.elapsed-stamp;
 countSettled=age>=.92;

 const ramp=(a,b)=>Math.max(0,Math.min(1,(age-a)/(b-a)));
 const smoothAt=(a,b)=>{const t=ramp(a,b);return t*t*(3-2*t)};
 const pulse=(a,b,c)=>smoothAt(a,b)-smoothAt(b,c);

 const wind=pulse(0,.14,.25);
 const reach=pulse(.13,.25,.49);
 const flick=pulse(.16,.25,.37);
 const recoil=pulse(.30,.49,.79);
 const blink=pulse(.4,.47,.54);
 const contact=.24,apex=.58; const spring=pulse(.43,apex,.87);

 const leave=ramp(contact,.54);
 const arrive=ramp(.32,.68);
 const art=$('#countArt'),label=n?'Залишилося змій — '+n:'Стежка вільна';
 if(art.getAttribute('aria-label')!==label)art.setAttribute('aria-label',label);
 function paint(canvas){
  const w=92;
  if(canvas.width!==3*w){canvas.width=w*3;canvas.height=144;}
  const g=canvas.getContext('2d');g.setTransform(3,0,0,3,0,0);g.clearRect(0,0,w,48);
  const cream='#fff7dd',mint='#bde79c',ink='#153b33';
  function dot(x,y,r,c){ellipse(g,x,y,r,r,c)}
  function number(x,y,value,size=23,col=cream){
   g.save();g.translate(x,y);
   g.font='750 '+size+'px ui-rounded,system-ui';g.textAlign='center';g.textBaseline='middle';
   if(leave<1){
    g.save();g.translate(6*leave,-31*leave*leave);g.rotate(.52*leave);
    g.globalAlpha=1-leave*leave;g.fillStyle=leave>0?'#ffe196':cream;
    g.fillText(outgoing,0,0);g.restore()
   }
   if(arrive>0){
    g.save();
    const jump=1-arrive,settle=pulse(.65,.73,.92);
    g.translate(0,26*jump*jump-8*spring+2*settle);
    g.globalAlpha=Math.min(1,arrive*2.7);
    g.scale(1+.15*spring+.12*settle,1+.25*spring-.14*settle);
    if(value===0)tick(0,0);
    else{g.fillStyle=age<.76?'#ffe296':col;g.fillText(value,0,0)}
    g.restore()
   }
   if(age>contact&&age<.87){
    const t=ramp(contact,.87),glint=(.32+.68*smoothAt(contact,apex))*(1-smoothAt(apex,.87));
    for(const [a,r] of [[-.83,4.6],[.81,3.4],[-2.42,3.7]]){
     const d=14+9*(1-(1-t)**3);
     g.save();g.translate(d*Math.cos(a),d*Math.sin(a)-3*t);g.scale(r*glint,r*glint);
     g.fillStyle='#ffe39c';g.fill(new Path2D('M0 -1.35 Q.12 -.15 1 0 Q.12 .15 0 1.35 Q-.12 -.15 -1 0 Q-.12 -.15 0 -1.35'));g.restore()
    }
   }
   g.restore()
  }
  function snake(x,y,scale){
   g.save();g.translate(x,y);g.scale(scale,scale);g.lineCap='round';
   const dx=-6*wind+7*reach-5*recoil,dy=7*wind+4*reach-3*recoil;
   const body=mint;
   g.beginPath();g.moveTo(-18+3*wind,10-5*reach);
   g.bezierCurveTo(-10,14-6*reach,-6,3+6*wind,2,9);
   g.bezierCurveTo(13,15,14+dx*.7,4+dy*.5,9+dx*.7,dy*.6);
   g.quadraticCurveTo(5+dx,-3+dy,8+dx,-8+dy);
   g.lineWidth=9;g.strokeStyle=body;g.stroke();
   g.strokeStyle='#ffecac';g.lineWidth=2;g.beginPath();g.moveTo(0,12);g.quadraticCurveTo(14,19,15+dx*.45,7+dy*.3);g.stroke();
   g.translate(dx,dy);
   const target=71-x-(outgoing>=10?15:8);
   const tip=25+flick*(target/scale-dx-25);
   g.strokeStyle='#ff9986';g.lineWidth=2.3;g.beginPath();g.moveTo(16,-6);
   g.quadraticCurveTo(21,-3+5*flick,tip,-7+5*flick);g.stroke();
   ellipse(g,8,-9,11,8.6,body);ellipse(g,12,-5,6.6,3,'#ffecb3');
   if(blink>.86)line(g,[[6,-11],[9,-10],[12,-11]],ink,1.7);
   else{
    ellipse(g,9,-11,3.8,4.6*(1-blink),'#fff7dd');ellipse(g,10,-11,2.4,3.5*(1-blink),ink);dot(10.6,-12.3,.85,'white')
   }
   dot(16,-9,.82,ink);g.restore()
  }
  function tick(x,y){g.save();g.translate(x,y);g.scale(1+.12*spring,1+.12*spring);line(g,[[-7,0],[-2,5],[8,-6]],mint,3.4);g.restore()}
  snake(22,25,.95);number(71,25,n,25)
 }
 paint(art)
}
return (dt,t,current,remaining,only)=>{
 drawVitals(dt,t,current,remaining,only);
 if(!only||only==='status')paintCounts();
};
}
