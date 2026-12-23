import {terrainY,bunnyStride} from './platform.js';
import {bossPathView,arenaGround,departureView,trailOrigin,trailWalk} from './entrance.js';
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
    const a=Math.max(left,x-1),b=Math.min(right,x+1);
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
  const blink=pose.blink??(active?1:Math.max(.06,Math.min(1,Math.abs((time+1)%4.8-4.6)*13)));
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
  if(type==='owl'){foot(-1,-9,0,'#d8a254');foot(1,9,0,'#d8a254')}
  else for(const side of [-1,1])foot(side,side*(type==='bunny'?11:13),type==='bunny'?11:9,type==='bunny'?'#eff0d9':'#c89f75');
  c.rotate(Math.atan(angle)*.53+walk*(bunny?(hop?.078+.018*Math.sin(cycle):.06):.065)+flight*.105+(pose.attack||0)*.055);
  c.scale(1+land*.008-stretch*.6,1-land*.018+stretch);
  c.translate(0,bob);
  if(type==='bunny'){
    const sway=Math.sin(time*2.7)*.035;
    for(const side of [-1,1]){
      c.save();c.translate(-4+side*8,-60);c.rotate(side*.23-.1+sway-.43*air+.35*flight-.27*(pose.lag||0)*(.9-side*.21)+walk*((hop?.063:.03)*Math.sin(cycle-.8-side*.23)-(hop?.28:.22))+(second?0:gesture*(side<0?-.75:.34)));
      patch(c,side<0?'#d7e5d6':'#f5f2df',-6,2,[-14,-39,8,-47,7,-24],[7,-14,5,-4,4,0]);
      patch(c,'#e5a59e',-3,-2,[-7,-31,5,-38,3,-16],[2,-9,2,-5,1,-1]);c.restore();
    }
    ellipse(c,-21,-17+walk*Math.sin(cycle-.58)*.8+flight*4,10,10,'#fff8e4');
    patch(c,'#d7e5d6',-10,-41,[-33,-12,-23,1,-2,1],[24,2,21,-24,14,-38]);

    patch(c,'#f5f2df',-23,-47,[-23,-73,12,-77,20,-55],[24,-48,32,-45,23,-37],[10,-25,-25,-28,-23,-47]);
    patch(c,'#fff8e4',-6,-32,[1,-43,12,-47,25,-45],[32,-38,17,-29,-6,-32]);
    ellipse(c,3,-42,5.6,3.4,'#efc1ad');
    eye(c,11,-52,4.7,blink);
    patch(c,'#cc8c86',21,-45,[21,-48,31,-47,27,-43],[25,-41,24,-41,21,-45]);
    c.beginPath();c.moveTo(24,-42);c.quadraticCurveTo(21,-37,17,-40);c.lineWidth=1.2;c.strokeStyle='#805e51';c.stroke();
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

    c.save();c.translate(2,-24);c.rotate((second?-.32*gesture:0)-.12*flight-.05*strideWave);c.translate(-2,24);patch(c,'#dfba85',-9,-27,[-8,-46,13,-51,22,-37],[27,-30,37,-31,33,-23],[23,-7,-13,-5,-9,-27]);
    ellipse(c,-6,-36,6,6,'#dfba85');ellipse(c,-6,-36,3.4,3.6,'#bd8663');
    patch(c,'#e7c793',6,-14,[9,-24,20,-27,33,-26],[35,-19,21,-12,6,-14]);
    ellipse(c,4,-26,5,3,'#da9674');eye(c,13,-34,4.4,blink);
    ellipse(c,33,-28,4.4,4,'#243b32');ellipse(c,32,-30,1.3,1,'#f5e5bb');
    c.beginPath();c.moveTo(18,-21);c.quadraticCurveTo(21,-18,26,-22);c.strokeStyle='#805e51';c.lineWidth=1.2;c.stroke();
    c.restore();path(c,[[-23,-24],[-5,-29],[2,-16],[-6,0],[-22,-7]],'#77a98b');
    line(c,[[-15,-21],[-9,-9]],'#d6dfad',3);line(c,[[-18,-14],[-7,-17]],'#d6dfad',3);
    // A real wooden branch, held in the front paw, with a readable swing.
    const spin=pose.spin===undefined?0:pose.spin*TAU;
    const turn=(1-Math.cos(spin))*.5;
    const gripX=40-48*turn+18*Math.sin(spin),gripY=-24-gesture*4+9*turn;
    line(c,[[17-31*turn,-11],[gripX,gripY+8*Math.cos(spin)]],'#c89f75',9);
    c.save();c.translate(gripX,gripY);c.rotate(.18-.21*(pose.leaf||0)+air*.35+breath*.03+(second?0:gesture*.65)+(pose.spin!==undefined?spin:(pose.attack||0)*1.5));
    line(c,[[0,24],[0,-39]],'#705543',8);line(c,[[-1,22],[-1,-37]],'#c79968',4);
    line(c,[[0,-22],[12,-34]],'#9e754e',5);ellipse(c,12,-35,7,4,'#a8c58a');
    ellipse(c,0,8,7,6,'#e7c793');c.restore();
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
      const flap=(pose.wing||0)+(pose.lag||0)*.32+air*(1.15+.42*Math.sin(time*16))+.22*walk+.14*strideWave+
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
    c.save();c.translate(0,.35*slowStep);c.translate(0,-44);c.rotate(-Math.atan(angle)*.53);c.rotate(second?0:gesture*.36);c.translate(0,44);patch(c,'#8277ac',-27,-43,[-27,-55,-34,-72,-23,-64],[-10,-55,10,-61,24,-65],[31,-67,27,-56,28,-45],[31,-21,-26,-20,-27,-43]);
    patch(c,'#eee9d6',2,-50,[-16,-70,-32,-43,-17,-34],[-7,-27,0,-30,3,-27],[12,-31,25,-28,25,-45],[25,-59,10,-61,2,-50]);
    for(const x of [-9,14]){
      eye(c,x,-44,6.2,blink);ellipse(c,x+(x<0?-5:5),-36,3.7,1.9,'#efc1ad');
    }
    patch(c,'#e4b85d',-2,-40,[-2,-44,8,-44,8,-40],[6,-36,4,-35,3,-34]);
    for(let i=0;i<3;i++)line(c,[[-4+i*5,-58],[-3+i*5,-55]],'#afa3cb',2);
    c.restore();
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
    path(c,[[tilt*.6-6*side,y+42],[tilt+side*49,y-9],[tilt+side*55,crown-4],[tilt+side*38,y-17],[tilt*.7,y+13]],color);
  }
  if(detail){
    line(c,[[12,-19],[8,-54],[tilt*.55+7,-125]],'#fbe5a733',4);
    line(c,[[-21,-8],[-12,-31],[-10,-61]],'#26494333',4);
    ellipse(c,tilt*.4-3,-110,5,10,'#23494140');
    ellipse(c,tilt*.4-2,-108,3,6,'#ffe9b528');
  }
  c.translate(tilt,crown);
  c.scale(seed%2?-1:1,1+.11*Math.cos(seed));
  patch(c,foliage,-110,3,[-114,-23,-85,-34,-70,-36],[-53,-85,-19,-74,1,-89],
    [36,-103,70,-76,73,-46],[108,-38,129,4,91,19],[68,39,42,30,27,46],
    [5,64,-40,60,-52,39],[-74,32,-103,39,-110,3]);
  if(detail){
    patch(c,'#d4df8c30',-98,-8,[-86,-32,-53,-31,-45,-52],[-31,-80,33,-99,61,-56],
      [82,-13,15,-42,-4,-18],[-28,8,-54,-16,-98,-8]);
    patch(c,'#f9df8733',-32,-61,[-16,-75,29,-98,48,-68],[59,-52,12,-73,-4,-61],[-21,-51,-25,-57,-32,-61]);
    patch(c,'#23494123',-88,24,[-29,19,-16,44,19,17],[53,-2,89,22,106,-3],
      [88,36,49,22,25,42],[-14,66,-42,25,-88,24]);
    for(let i=0;i<6;i++){
      const lx=76*Math.sin(i*7.7+seed),ly=-15+Math.cos(i*3.9+seed)*23;
      c.save();c.translate(lx,ly);c.rotate(Math.sin(i+seed)*.8);
      for(let j=0;j<3;j++){
        c.rotate(.58);patch(c,i%2?'#fff6bd49':'#23494133',0,0,[1,-8,5,-11,6,-11],[7,-5,4,-2,0,0]);
      }
      c.restore();
    }
  }
  c.restore();c.restore();
}
export function parallaxTrees(camera,layer){
  const offset=camera*(.08+layer*.09),first=Math.floor(offset/240)-1;
  return Array.from({length:7},(_,n)=>{const index=first+n;return {index,x:index*240-offset+Math.sin(index*12)*40};});
}
// Reuse a seeded paper grain tile. No frame-to-frame random noise.
let paper;
function paperWash(c){
  if(!paper){
    const tile=c.canvas?.ownerDocument?.createElement('canvas') ??
      (typeof OffscreenCanvas==='function'?new OffscreenCanvas(192,192):null);
    if(!tile)return;
    tile.width=tile.height=192;
    const brush=tile.getContext('2d'),pixels=brush.createImageData(192,192);
    let seed=512;
    for(let i=0;i<pixels.data.length;i+=4){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      pixels.data.fill(seed&65536?255:0,i,i+3);
      pixels.data[i+3]=seed>>>29;
    }
    brush.putImageData(pixels,0,0);paper=c.createPattern(tile,'repeat');
  }
  c.fillStyle=paper;c.fillRect(0,0,960,540);
}
function forestGlow(c,x,y,r,tint){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,tint);light.addColorStop(1,tint.slice(0,7)+'00');
  c.fillStyle=light;c.fillRect(x-r,y-r,2*r,2*r);
}

// A soft edge on each shaft keeps the path and the actors in focus.
function skylight(c,x,y,t){
  c.save();c.translate(x,y);
  for(const [offset,width,angle] of [[-94,26,.59],[-44,8,.53],[0,59,.46],[69,15,.34],[106,6,.29]]){
    c.save();c.rotate(angle+.012*Math.sin(t*.49+offset));c.translate(offset,0);
    const beam=c.createLinearGradient(-width,0,width,0);
    beam.addColorStop(0,'#fff6bd00');beam.addColorStop(.52,'#fff7c337');beam.addColorStop(1,'#fff6bd00');
    c.fillStyle=beam;c.fillRect(-width,-180,width*2,720);c.restore();
  }
  c.restore();
  forestGlow(c,x,y,205,'#fff4bfaa');
  forestGlow(c,x-133,y+223,240,'#fff3b76a');
}

function boughs(c,camera,t){
  const shift=camera*.49;
  for(let i=Math.floor(shift/355)-1;i<=Math.floor(shift/355)+3;i++){
    const x=i*355-shift+63, y=12+19*Math.sin(i*12.7);
    c.save();c.translate(x,y);
    for(let n=-2;n<=2;n++){
      const h=35+18*Math.cos(n*4+i);
      ellipse(c,n*47,-13-Math.abs(n)*11,69,h,'#376d61');
      ellipse(c,n*47-8,-21-Math.abs(n)*11,65,h,'#28584f');
    }
    for(let n=0;n<3;n++){
      c.save();c.translate(-86+n*72,3);c.rotate(.066*Math.sin(t*.95+i+n*.5));
      const length=41+26*Math.sin(i+n*4);
      c.beginPath();c.moveTo(0,-12);c.bezierCurveTo(-12,10,8,24,0,length);
      c.strokeStyle='#376d61';c.lineWidth=2;c.stroke();
      for(let j=0;j<length/10;j++){
        c.save();c.translate(0,length-j*10);c.scale(j%2?-1:1,1);
        patch(c,j%3?'#427868':'#62956f',0,0,[4,-5,13,0,14,9],[7,10,2,7,0,0]);c.restore();
      }
      c.restore();
    }
    c.restore();
  }
}

function nearLeaves(c,camera,t,waterfall){
  const shift=camera*1.14;
  for(let i=Math.floor(shift/142)-1;i<=Math.floor(shift/142)+8;i++){
    const x=i*142-shift+26*Math.cos(i*13.9);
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

export function background(c,camera=0,time=0,cameraY=0,bleed=0,skyBottom=540){
  const sunX=660-camera*.025,sunY=94-cameraY*.08;
  const g=c.createLinearGradient(0,0,0,540);g.addColorStop(0,'#579698');g.addColorStop(.55,'#d7ebc7');g.addColorStop(1,'#92b29a');c.fillStyle=g;c.fillRect(-bleed,0,960+2*bleed,skyBottom);
  forestGlow(c,sunX,sunY,390,'#fff3b9eb');
  ellipse(c,sunX,sunY,34,34,'#fff8d7');
  for(let layer=0;layer<3;layer++){
    for(const {x,index} of parallaxTrees(camera,layer)){
      const seed=index*13+layer*7;
      const tx=x+[70,-65,0][layer];
      if(tx < -180 || tx > 1140)continue;
      const size=.61+layer*.21+.10*Math.sin(seed*1.9);
      tree(c,tx,448-cameraY,size*(.95+.19*Math.sin(seed*3.1)),['#b7d1bd','#88b5a7','#416f65'][layer],
        layer===2?['#50896f','#609575','#467967'][Math.abs(index)%3]:['#b1c8ad','#95b596'][layer],seed,layer===2);
    }
  }
  skylight(c,sunX,sunY,time);
  boughs(c,camera,time);
  const shade=c.createRadialGradient(485,310,196,485,310,568);
  shade.addColorStop(0,'#174a4900');shade.addColorStop(1,'#123f4299');
  c.fillStyle=shade;c.fillRect(-bleed,0,960+2*bleed,skyBottom);
  const fog=c.createLinearGradient(0,175-cameraY,0,446-cameraY);
  fog.addColorStop(0,'#f5ecc800');fog.addColorStop(.8,'#e7ebc474');fog.addColorStop(1,'#9cc09866');
  c.fillStyle=fog;c.fillRect(-bleed,175-cameraY,960+2*bleed,271);
  for(let i=0;i<22;i++){
    const x=((i*127-camera*.3+time*(i%2?7:-5))%1100+1100)%1100-70;const y=180+(i*53)%240+Math.sin(time+i)*13-cameraY*.25;
    const r=1.5+.85*Math.sin(time*1.6+i*7);
    if(r>1.5){
      c.save();c.globalAlpha*=smooth(unit((r-1.5)/.5));
      forestGlow(c,x,y,r*6,'#fffbb577');c.restore();
    }
    ellipse(c,x,y,r,r,'#fffbd7cd');
  }
}
function ground(c,x,y,w,depth=100,extension=0){
  if(depth===27){
    for(const f of [.16,.24,.79]){
      const root=x+f*w,len=15+11*Math.sin(root);
      line(c,[[root,y+22],[root-3,y+28],[root,y+28+len]],'#466c48',2);
      for(let j=0;j<len/6;j++){
        const side=j%2?1:-1,top=y+26+len-j*6;
        patch(c,j%2?'#729e53':'#528457',root-1,top,[root+side*7,top-5,root+side*10,top,root+side*9,top+6],[root+side*4,top+7,root,top+5,root-1,top]);
      }
    }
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
// Smooth endpoints keep the butterfly on the same flower across state changes.
export function butterflyPoint(spot,progress){
  const u=smooth(unit(progress)),lift=Math.sin(u*Math.PI);
  const phase=spot.phase??1.6,angle=TAU*(spot.turns??1)*u+phase;
  const drift=(spot.sway??30)*(spot.calm?.35:1);
  const x=spot.side*(88*u-44+lift*drift*Math.sin(angle));
  const height=(spot.height??108)*(spot.calm?.7:1);
  const dip=(spot.dip??12)*(spot.calm?.3:1);
  const y=-30-lift*(height+dip*Math.sin(TAU*2*u+(spot.phase??0)));
  return {x,y,lift};
}
function meadow(c,spot,t,clock=t){
  const p=spot.guest==='butterfly'?unit(t/spot.duration):0;
  const {calm}=spot;
  const {x,y,lift}=butterflyPoint(spot,p);
  for(const s of [-1,1]){
    const bend=Math.max(0,1-Math.abs(x-44*s)/12)*(1-lift)*2;
    c.save();c.translate(s*44,bend);
    const rootY=spot.rootY===undefined?1:spot.rootY-bend;
    line(c,[[s*6,rootY],[s*3,-12],[0,-24]],'#57835e',2);
    ellipse(c,s*7,-10,6,2.4,'#86aa61');
    for(let i=0;i<6;i++)ellipse(c,5*Math.cos(i*TAU/6),-24+4*Math.sin(i*TAU/6),3.7,3,'#fff5d5');
    ellipse(c,0,-24,3.8,3,'#e6a957');c.restore();
  }
  c.save();c.translate(x,y);c.rotate(-spot.side*lift*(.23+.14*Math.cos(TAU*p)));
  c.scale(1.18,1.18);
  const wing=.59+(calm?.19:.33)*Math.sin(clock*(calm?10:19))*lift+(spot.phase===undefined?.13*Math.sin(clock*5):.22*Math.sin(clock*4.4+spot.x*.02))*(1-lift);
  for(const s of [-1,1]){
    c.save();c.scale(s*wing,1);
    c.fillStyle='#885371';c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(9,-20,24,-19,16,-4);c.quadraticCurveTo(14,0,10,1);
    c.bezierCurveTo(18,10,6,15,0,4);c.fill();
    c.fillStyle='#ffb15e';c.beginPath();c.moveTo(1,0);c.bezierCurveTo(9,-15,21,-18,13,-5);c.lineTo(5,0);c.fill();
    ellipse(c,7,5,4,4,'#f28a72');ellipse(c,13,-10,2,2,'#fff6bb');ellipse(c,7,5,1.4,1.4,'#fff3c2');c.restore();
  }
  line(c,[[0,-5],[0,6]],'#5a3e4d',2);line(c,[[-3,-9],[0,-4],[3,-9]],'#684838',1);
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
  if(variant===3){
    ellipse(c,115,94,12,21,'#456858');ellipse(c,115,98,8,15,'#395f52');
  }
}
function roostLeaves(c,variant){
  const {green,clusters}=roosts[variant];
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
      ellipse(c,0,-13,13,13,'#345856');ellipse(c,0,-10,9,9,'#719181');
      for(const s of [-1,1])line(c,[[s*4,-3],[s*6,0],[s*3,0]],'#cc924d',2);
      c.translate(0,-23);c.rotate(.19*Math.sin(t*3)*(1-spread));
      ellipse(c,0,0,15,12,'#385e5b');
      path(c,[[-14,-3],[-15,-14],[-4,-9],[6,-9],[15,-14],[14,-3]],'#385e5b');
      for(const s of [-1,1]){
        const eye=s*6;ellipse(c,eye,0,6.6,7,'#fff0cf');
        const blink=Math.abs(t-spot.duration*.5)<.09;
        ellipse(c,eye+Math.cos(t*2),0,3.3,blink?.6:4,'#303749');
        if(!blink)ellipse(c,eye+1,-1.7,1.1,1.1,'#fff');
      }
      path(c,[[-3,4],[3,4],[0,8]],'#df9950');
    }else{
      ellipse(c,0,-7,11,7,'#426962');ellipse(c,7,-13,6,6,'#426962');
      path(c,[[12,-14],[19,-11],[12,-10]],'#efd290');
      line(c,[[0,-8],[-15,-5-flight*(9+beat*12)]],'#628b7b',6);
      ellipse(c,9,-14,1.3,1.3,'#fff6d8');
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
      ellipse(c,-19,-27,5,4,'#e0dbac');
      c.save();c.translate(13,-24);
      c.rotate(.12*Math.sin(stride)+.86*Math.sin(Math.PI*unit((p-.4)/.21))**2);
      path(c,[[-8,2],[4,-23],[11,-22],[6,4]],ink);
      ellipse(c,9,-23,10,8,ink);ellipse(c,17,-20,8,4,ink);
      for(const s of [-1,1]){
        c.save();c.translate(8+s*4,-28);c.rotate(s*.72+.13*Math.sin(5*t));
        ellipse(c,0,-6,3.8,9,ink);c.restore();
      }
      eye(13,-25);c.restore();
      for(const [x,y] of [[-12,-26],[-6,-23],[-1,-27]])ellipse(c,x,y,1.5,1.1,'#a8bd91');
    }else if(guest==='bunny'){
      ellipse(c,-13,-10,5,5,'#ebe5be');ellipse(c,-3,-12,12,14,ink);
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
    c.save();c.translate(88*s,0);c.scale(s,1);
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
function pitHazards(c,level,foreground=false){
  const hit=level.pitHit;
  for(const [index,[a,b,y]] of (level.map?.pits??[]).entries()){
    if(foreground!==(index%2===0))continue;
    const age=hit?.pit===index?level.elapsed-hit.start:Infinity;
    const active=age<.85;
    const rise=active?smooth(unit(age/.14))*(1-smooth(unit((age-.30)/.55))):0;
    c.save();c.translate(a,y);
    const width=b-a;
    if(index%2===0){
      const target=active?hit.x-a:width/2;
      const dir=target>width/2?1:-1;
      const headX=mix(width/2,target-dir*22,rise);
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
      c.rotate((i%2?1:-1)*(.57+.36*recoil));
      ellipse(c,0,-5,7,index%2?6:11+i%3,i%2?'#508262':'#699447');
      line(c,[[0,0],[0,index%2?-6:-12]],'#b2c877',1.6);c.restore();
    }
    c.restore();
  }
}
function drawTrail(c,map,width,time){
  if(!map.profile){ground(c,0,map.ground,width,110);return;}
  const points=[...map.profile,[width,map.ground]];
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
    points.push([a-.01,terrainY(map,a-.01)],[a,y],[b,y],[b+.01,terrainY(map,b+.01)]);
  }
  points.sort((a,b)=>a[0]-b[0]);
  // The flat section matches the soil and grass beyond the first arena.
  const soil=c.createLinearGradient(0,map.ground,0,map.ground+110);
  soil.addColorStop(0,'#496853');soil.addColorStop(1,'#243f39');
  path(c,[...points,[width,580],[0,580]],soil);
  line(c,points.map(([x,y])=>[x,y+8]),'#719c60',17);
  line(c,points.map(([x,y])=>[x,y+2]),'#c7da83',5);
  for(let x=14;x<width;x+=28){
    if(map.stones?.some(([a,b])=>x>=a&&x<=b))continue;
    const y=terrainY(map,x);
    line(c,[[x-5,y-3],[x,y+1],[x+5,y-6]],'#a6c970',2);
    ellipse(c,x,y+34+14*Math.sin(x),5,2.4,'#719c6066');
  }
  if(!map.waterfall)return;
  const [a,b]=map.waterfall,y=terrainY(map,(a+b)/2),w=b-a;
  for(const [left,right,top] of map.stones){
    const span=right-left,depth=y-top;
    c.save();c.translate(left,top);
    patch(c,'#466762',0,depth+6,[-2,depth*.7,0,9,10,3],[22,-2,span-17,-2,span-9,3],
      [span+2,10,span,depth-10,span,depth+5],[span-20,depth+10,9,depth+9,0,depth+6]);
    patch(c,'#709086',1,depth-7,[4,13,6,4,16,2],[36,-2,span-17,-1,span-9,3],
      [span-3,11,span-13,depth-11,span-31,depth-9],[50,depth-13,27,depth+2,1,depth-7]);
    patch(c,'#a4b99e',7,7,[11,-4,span-11,-4,span-7,6],[span-13,13,21,15,7,7]);
    line(c,[[19,4],[42,3],[54,4]],'#d2dabb',2);
    line(c,[[span-34,12],[span-42,21],[span-34,24]],'#58766c',2);
    ellipse(c,30,22,6,3,'#8da399');ellipse(c,42,19,3,2,'#8da399');
    c.restore();
  }
  c.save();c.translate(a,y);
  const water=c.createLinearGradient(0,-12,0,132);
  water.addColorStop(0,'#def9ef');water.addColorStop(.15,'#96d9d4');
  water.addColorStop(.6,'#509cae');water.addColorStop(1,'#75c6c6');
  patch(c,water,0,-6,[w*.3,-13,w*.7,-13,w,-6],[w-6,43,w+3,99,w+5,150],
    [w,152,0,152,-5,150],[-2,87,6,40,0,-6]);
  for(let i=0;i<11;i++){
    const x=5+(w-10)*i/10;
    const top=5+(time*(88+i%4*24)+i*91)%141;
    line(c,[[x,top],[x,top+12+i%3*12]],i%2?'#f1ffff9c':'#d5f6ec66',2+i%3);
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
function squirrelHome(c,tree,stage,t){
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
  const a=(t+1.3)%11,peek=gate(a,.96)*(1-gate(a-8,1.12));
  T(1,11+30*(1-peek)+.6*sin(t*2.4),.15*sin(t*1.6));
  T(4,4,.23*sin(t*2.4));P('#bb5f32',0,2,[20,-1,18,-28,8,-26],[0,-25,-2,-17,5,-15],[12,-12,1,-9,0,2]);E(8,-21,5,4,'#e69b54');R();
  E(-3,-1,9,12,'#ca703a');E(-5,1,6,9,'#f3c68a');
  T(-5,-10-.8*sin(t*2),-.17+.18*pulse(a-3,1));
  for(let z of [-1,1]){T(z*5,-6,z*.27);P('#bb622e',-3,4,[-4,-2,-2,-7,0,-8],[3,-5,4,2,3,4]);E(0,-1,1.5,4,'#edaa76');R()}
  E(0,0,9,8,'#da8244');E(-3,3,7,4.6,'#ffe0ab');E(-6,1,1.6,1.2,'#533a32');
  eye(c,1,-1,1.85,blink(t));eye(c,-7,-1,1.2,blink(t));R();
  T(-6,-1-2*pulse(a%2.1-.22,.82));nut(0,0,.24,.89);for(let s of [-1,1])E(4*s,1,2.4,2.9,'#de914e');R();R();  R();
  if(small){
   P('#608467',-16,9,[-7,12,8,12,15,4],[12,16,-8,20,-16,9]);
   L([[-11,10],[-4,12],[4,11]],'#a1b47e',1)
  }
  R();
 }

function forestVisitors(c,level,floor,time,visibility){
  const home=level.visits?.find(spot=>spot.place==='sky');
  for(const spot of level.visits||[]){
    if(Math.abs(spot.x-level.camera-480)>740)continue;
    // A reduced-motion background still needs each visit's own simulation clock.
    const {age=0,place}=spot;
    const visitor=time===0?{...spot,calm:true}:spot;
    c.save();c.translate(spot.x,level.map?terrainY(level.map,spot.x):floor);
    if(place==='flowers')meadow(c,visitor,age,level.elapsed??time);
    if(place==='sky')canopyVisit(c,visitor,age);
    if(spot===home&&level.stage>=1&&level.stage<=3){
      squirrelHome(c,roosts[spot.roost??0],level.stage,time===0?0:level.elapsed??time);
    }
    if(place==='fern')fernVisit(c,visitor,age,visibility);
    c.restore();
  }
}
export function drawLevel(c,level,config,time,options={}){
  const map=level.map||config.level;
  const worldWidth=options.worldWidth||map.width;
  if(!options.terrainOnly)background(c,trailOrigin(level.stage??1,map)+level.camera,time,options.cameraY||0);
  c.save();c.translate(-level.camera,-(options.cameraY||0));
  if(!options.sharedGround)forestVisitors(c,level,config.level.ground,time,options.visitorAlpha??1);
  if(!options.sharedGround&&options.cameraY>0){
    c.fillStyle='#243f39';
    c.fillRect(0,map.ground+108,worldWidth,options.cameraY+2);
  }
  if(!options.sharedGround)drawTrail(c,map,worldWidth,time||level.elapsed*.45);
  // Cull in world-space blocks with margins for overhanging art and knockback.
  const visibleLeft=Math.floor(level.camera/256)*256-100,visibleRight=visibleLeft+960+256+200;
  for(const [x,y,w]of level.platforms??config.level.platforms){
    if(x+w>=visibleLeft&&x<=visibleRight)ground(c,x,y,w,27);
  }
  for(let x=50;x<worldWidth;x+=190){
    if(x<visibleLeft||x>visibleRight)continue;
    if(map.pits?.some(([a,b])=>x>=a&&x<=b))continue;
    if(map.stones&&x>=map.stones[0][0]-35&&x<=map.stones[1][1]+15)continue;
    const y=terrainY(map,x);
    c.save();c.translate(x,y);
    for(let i=-1;i<=1;i++){
      c.save();c.rotate(i*.62+.22*Math.sin(x));
      patch(c,i?'#619a70':'#719c60',0,0,[-9,-8,-6,-19,-2,-24],[4,-17,6,-10,0,0]);c.restore();
    }
    c.restore();
    if(Math.cos(x)>0){
      rounded(c,x+18,y-14,8,15,4,'#ebd3a3');
      patch(c,'#cd7958',x+9,y-9,[x+12,y-27,x+32,y-27,x+35,y-9],[x+29,y-6,x+16,y-6,x+9,y-9]);
      for(const d of [-6,0,6])ellipse(c,x+22+d,y-17+Math.abs(d)*.5,2,1.6,'#ffe9bd');
    }
  }
  pitHazards(c,level);
  // Midway lantern marks the saved checkpoint.
  const checkpoint=map.checkpoint;
  c.save();c.translate(0,terrainY(map,checkpoint)-446);
  line(c,[[checkpoint,446],[checkpoint,363],[checkpoint+27,363]],'#d6bd84',5);
  if(level.checkpointReached)forestGlow(c,checkpoint+27,382,62,'#ffe37ad9');
  rounded(c,checkpoint+15,367,24,30,6,level.checkpointReached?'#ffde8c':'#9db5a0');c.restore();
  for(const b of level.berries)if(!b.taken&&b.x>=visibleLeft&&b.x<=visibleRight){const yy=b.y+Math.sin(time*3+b.x)*3;ellipse(c,b.x,yy,13,13,'#d89597');ellipse(c,b.x-3,yy-3,4,4,'#f5c2ad');path(c,[[b.x-4,yy-11],[b.x-9,yy-20],[b.x+4,yy-16],[b.x+8,yy-20],[b.x+7,yy-10]],'#b2c88b');}
  // Portal to the boss: a living tree arch with a warm heart.
  const goal=config.level.goal;
  c.save();c.translate(goal,446);
  const glow=c.createRadialGradient(0,-85,8,0,-85,100);glow.addColorStop(0,'#f5dfa56b');glow.addColorStop(1,'#f5dfa500');c.fillStyle=glow;c.fillRect(-120,-200,240,200);
  c.strokeStyle='#654f3f';c.lineWidth=25;c.beginPath();c.ellipse(0,-65,49,74,0,Math.PI,TAU);c.stroke();
  for(let i=0;i<7;i++)ellipse(c,Math.cos(i*.5+3.1)*57,-67+Math.sin(i*.5+3.1)*73,26,17,'#70966c');
  c.font='600 17px system-ui';c.fillStyle='#fff0c4';c.textAlign='center';c.fillText(map.waterfall?'За водоспадом':level.stage===2?'За ярами':'Старий дуб',0,-169);c.fillText(level.snakes.some(snake=>snake.hp>0)?'Змії ще в лісі':'Друзі разом',0,-146);c.restore();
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
  if(level.roll>0){drawBall(c,level.x+19,level.y+31,heroTime*22*level.facing);}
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
      ...motion,nozzle,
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
  pitHazards(c,level,true);
  for(const e of level.effects){c.globalAlpha=Math.min(1,e.life*2);c.font='bold 17px system-ui';c.textAlign='center';c.fillStyle=e.color;c.fillText(e.text,e.x,e.y);c.globalAlpha=1;}
  c.restore();
  if(!options.terrainOnly)paperWash(c);
  // Foreground leaf silhouettes frame the landscape.
  if(!options.hideForeground)nearLeaves(c,level.camera,time,map.waterfall);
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
    pathView=bossPathView(entrance||{progress:1,hero:scene.level.hero},scene.level,scene.config.level);
    drawLevel(c,{...scene.level,camera:pathView.cameraX},scene.config,time,{hideHero:true,hideForeground:true,visitorAlpha:entrance?Math.max(0,1-entrance.progress*5):0,cameraY:pathView.cameraY,worldWidth:pathView.worldWidth});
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

export function drawDeparture(c,scene,next,transition,clock,calm){
  const view=departureView(transition.progress,next);
  const {pan,ground,travel}=view;
  const cameraY=next.map.ground-ground;
  const previous=scene.level,arenaX=previous.map.goal+360;
  const time=calm?0:clock;
  // One background, one camera. Only the terrain on the two sides of the join differs.
  background(c,trailOrigin(previous.stage,previous.map)+arenaX+pan,time,cameraY);
  if(pan<960){
    c.save();c.beginPath();c.rect(0,0,962-pan,540);c.clip();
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
    cameraY,terrainOnly:true,hideHero:true,hideForeground:true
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

export function drawBossEntry(c,level,boss,config,time,entry){
  drawBoss(c,boss,time,'',0,null,entry,{level,config});
}
export function drawMenu(c,time,calm=false){
  const turf=446,flowers=432,flight=4.5,rest=6,cycle=flight+rest;
  background(c,0,calm?0:time);ground(c,0,turf,960,110);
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
function leaveGlade(c,id,x,size,t,p,view){
  c.save();
  c.globalAlpha=1;
  c.translate(x,374);
  if(id==='owl'){
    const u=unit((p-.025)/.42),fly=smooth(unit(u/.22));
    const rise=u*u*(view.height*.8+220);
    const flap=fly*(1.12-.87*Math.cos(u*TAU*3.4));
    ellipse(c,0,0,39*(1-fly),5*(1-fly),'#29433167');
    drawHero(c,id,185*smooth(u),5*Math.sin(Math.PI*unit(u/.15))-rise,
      size*(1-.23*smooth(u)),-1,t,false,{wing:flap,gesture:-.28*fly});
  }else if(id==='bunny'){
    const u=unit((p-.055)/.46),turn=smooth(unit(u/.14));
    const stride=unit((u-.1)/.9);
    const hop=Math.abs(Math.sin(stride*2*Math.PI));
    const dx=-(view.width*.6+60)*stride;
    const floor=35*smooth(unit(stride*2));
    ellipse(c,dx,floor,39-hop*15,5-hop*2,'#29433167');
    c.translate(dx,floor-84*hop);
    c.scale(1-.42*Math.sin(turn*Math.PI),1);
    drawHero(c,id,-17+34*turn,0,size,turn<.5?1:-1,t,false,{air:hop,flight:-Math.sin(stride*4*Math.PI)});
  }else{
    const u=unit((p-.06)/.32),hide=smooth(unit((u-.24)/.76));
    const rustle=Math.sin(Math.PI*u);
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

function drawGlade(c,t,light,state,view){
 const {glows,sizes,arcs,ages,flowerX,flowerSpin,flightLift}=state;
 const ids=['bunny','hedgehog','owl'];
 const xs=[220,480,740];
 const {left,top,width,height}=view;
 const departure=view.entry?.progress??0;
 // Give the companions a head start before tracking the player.
 const progress=unit((departure-.2)/.8);
 const {pan,travel,camera,flight,decor}=trailWalk(progress);
 const fit=Math.min(width/960,height/540);
 const scale=mix(width<height?height/540:fit,fit,pan);
 const dx=(width-960*scale)/2,dy=(height-540*scale)/2;
 const floor=mix(374-top+35*.85,height/2+176*fit,pan);
 const cameraY=446-(floor-dy)/scale;
 const bleed=Math.max(0,dx/scale);
 const clock=state.still?t:(view.worldTime??t);
 c.save();
 c.fillStyle='#153b36';c.fillRect(0,0,width,height);
 c.translate(dx,dy);c.scale(scale,scale);
 // The opaque soil covers the lower part of the sky and its shading.
 background(c,camera,clock,cameraY,bleed,Math.min(540,448-cameraY));
 const movingLevel=view.entry?{...view.level,camera}:null;
 if(movingLevel){
   c.save();c.beginPath();c.rect(0,0,960,540);c.clip();
   c.translate(-camera,-cameraY);
   forestVisitors(c,movingLevel,446,clock,1);
   c.restore();
 }
 const grass=446-cameraY;
 c.fillStyle='#243f39';c.fillRect(-bleed,grass+108,960+2*bleed,Math.max(0,540-grass-108));
 ground(c,-camera,grass,980+bleed,110,980+bleed);
 if(view.entry){
   c.save();c.beginPath();c.rect(0,0,960,540);c.clip();
   drawLevel(c,movingLevel,view.config,clock,{
     cameraY,terrainOnly:true,sharedGround:true,hideHero:true,hideForeground:true
   });
   c.restore();
 }
 c.restore();
 if(decor>0)gladeDecor(c,t,light,decor,width,height,floor);
 const shift=960*fit*pan;
 const baseY=floor-35*.85;
 c.save();c.translate(-shift,baseY-(374-top));
 c.save();c.translate(-left,-top);
 for(let i=0;i<3;i++){
  c.save();
  // The logs stay anchored to the grass as the camera passes them.
  // Scale around each pedestal, keeping the flower, wreath and hands together.
  c.translate(xs[i],374);c.scale(.85,.85);c.translate(-xs[i],-374);
  const x=xs[i],v=glows[i],s=sizes[i],a=arcs[i],phase=ages[i]%7.6;
  if(v*light>.001){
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
  ellipse(c,x,395,102,18,'#0e323b50');
  rounded(c,x-93,371,186,38,19,'#73503a');
  rounded(c,x-90,372,180,28,14,'#b48150');
  for(let j=0;j<5;j++)line(c,[[x-74+30*j,395],[x-57+30*j,391]],'#653e3466',2);
  ellipse(c,x,376,96,16,'#93ab5d');ellipse(c,x,373,90,12,'#aec479');
  c.save();c.globalAlpha*=v*decor;ellipse(c,x,376,96,16,'#b7cb69');ellipse(c,x,373,90,12,'#ebdf87');c.restore();
  if(a>.001){
    c.save();c.translate(x,278);c.globalAlpha*=decor*smooth(unit(a*1.6));
    for(let k=0;k<2;k++){
      c.save();c.scale(k?1:-1,1);
      const tint='#fff9c6',rr=108+6*a+Math.sin(t*1.85)*1.5;
      if(light){c.shadowColor='#ffd473';c.shadowBlur=14*light*v}
      const angle=.69-1.92*a;
      c.strokeStyle=tint;c.lineWidth=2.7;c.lineCap='round';c.beginPath();c.arc(0,0,rr,angle,.69);c.stroke();
      for(let j=0;j<6;j++){
       const q=.63-.19*j,n=smooth(unit((q-angle+.08)/.31));
       if(n>0)sprig(c,rr*Math.cos(q),rr*Math.sin(q),-1.17-.5*(j%2)+.052*Math.sin(t*2+j),(.9-j*.06)*n,j%2?'#f8cb70':tint);
      }
      if(a<1&&light){c.globalAlpha*=light*smooth(unit((1-a)*5));forestGlow(c,rr*Math.cos(angle),rr*Math.sin(angle),14,'#fff9b6ce')}
      c.restore()
    }
    c.restore()
  }
  if(view.entry&&(departure>=.6||view.entry.hero===ids[i])){c.restore();continue;}
  const motion=(start,len)=>Math.sin(Math.PI*unit((phase-start)/len))**2*s;
  const greet=motion(.28,.92),listen=motion(1.48,1.52),second=motion(4.49,1.69);
  const tilt=listen-.74*motion(2.82,.81);
  const flutter=second*(.72+.28*Math.sin((phase-4.5)*10));
  const ear=motion(1.42,.65)+.7*motion(2.09,.55);
  const blink=1-.94*Math.max(motion(3.21,.17),motion(6.48,.21),.88*motion(6.79,.15));
  const bob=i===2?greet*9+second*6:0;
  const scale=[1.49,1.71,1.84][i]*(1+.113*s+.003*s*Math.sin(t*2.2));
  if(view.entry){
    if(departure<.6)leaveGlade(c,ids[i],x,scale,t+i*.7,departure,view);
    c.restore();continue;
  }
  ellipse(c,x,374,39+5*s-bob*.6,5+s,'#29433167');
  drawHero(c,ids[i],x-[17,21,0][i],374-bob,scale,i===2?-1:1,t+i*.7,false,{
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
 const x=startX+distance*travel-960*fit*pan;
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
 const y=owl?floor-35*.85*(1-smooth(air))-lift*104*fit:
   baseY+35*.85*jump*jump-4*jump*(1-jump)*Math.min(62*fit,68);
 ellipse(c,x,mix(baseY,floor,smooth(air)),size*31*(1-.38*lift),size*4,'#29433167');
 drawHero(c,hero,x,y,size,owl?-1:1,mix(t+i*.7,0,smooth(air)),false,{
   air:lift,flight:-Math.sin(TAU*air),walk:run,
   step:afterLanding/fit/(i===0?bunnyStride(true):140),
   wing:owl?lift*.55*Math.sin(progress*35):0,
   land:owl?0:2*Math.sin(Math.PI*unit(afterLanding/50))
 });
 c.save();c.translate(dx,dy);c.scale(scale,scale);
 c.beginPath();c.rect(0,0,960,540);c.clip();
 c.globalAlpha=pan;
 paperWash(c);
 nearLeaves(c,camera,clock,view.level.map.waterfall);
 c.restore();
 // Let the framing converge on the playfield before handing over to #scene.
 c.save();c.globalAlpha=smooth(unit((progress-.58)/.4));c.fillStyle='#153b36';
 const barX=(width-960*fit)/2,barY=(height-540*fit)/2;
 if(barX>.01){c.fillRect(0,0,barX,height);c.fillRect(width-barX,0,barX,height);}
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
