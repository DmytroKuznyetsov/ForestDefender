import {velvet} from './moss.js';
// Only the selected passage allocates its local artwork. Shared geometry
// is independent of the hero, checkpoint, and lifetime of the current level.
export function createPassagePainter({ellipse,forestGlow,firekiss,budLeaf,sprig,tree,reusablePatch,unit,smooth,TAU}){
const contours=new Map();
function outline(d){
 const cached=contours.get(d);if(cached)return cached;
 const shape=new Path2D(d);
 if(contours.size<480 && typeof d==='string' && !/\.\d{5}/.test(d))contours.set(d,shape);
 return shape;
}
const shells=new Map();
function shellBand(a,b){
 const key='band'+a+','+b;
 if(shells.has(key))return shells.get(key);
 const shape=new Path2D();
 for(const f of [a,b])for(let i=0;i<=202;i++){
   const q=(f===a?i:202-i)/202,angle=q*14.15-2.99,radius=3.0*Math.exp(3.43*q);
   const k=radius*(1+f)+3.5*f;
   shape.lineTo(57+Math.cos(angle)*k-16*q*q,4+Math.sin(angle)*k*1.03-1.7*q);
 }
 shape.closePath();shells.set(key,shape);return shape;
}
function shellLine(r,shift){
 const key=r+','+shift;
 if(shells.has(key))return shells.get(key);
 const shape=new Path2D();
 for(let i=0;i<115;i++){
   const h=i/114,q=.9+h*14.75,R=r*(.034+.77*h**1.26);
   shape.lineTo(R*Math.cos(q),-.078*r+.93*R*Math.sin(q)+shift);
 }
 shells.set(key,shape);return shape;
}
// Shared oak geometry. Each twig still follows the live wind.
function oakArt(){
 if(oakArt.data)return oakArt.data;
 const leaf0=reusablePatch(-99,2,[-103,-41,-59,-70,-18,-61],[39,-86,99,-48,98,-2],
      [110,38,53,61,17,59],[-41,77,-102,50,-99,2]);
 const leaf1=reusablePatch(-88,3,[-76,-44,-31,-54,4,-43],[43,-60,81,-29,84,-10],
      [32,-28,17,11,-22,-1],[-45,-8,-64,6,-88,3]);
 const leaf2=reusablePatch(-91,23,[-24,26,10,55,94,9],[76,68,-58,81,-91,23]);
 const spray=reusablePatch(0,0,[4,-7,14,-10,21,-4],[17,3,7,5,0,0]);
 const vein=new Path2D('M0 0L12 -3');
 const clusters=[[-40,0,57,29],[27,2,69,32],[0,-19,69,32],[-56,-7,46,22],[55,-12,42,23]].map(([x,y,w,h],j)=>({
   x,y,sx:w/100,sy:h/70,tint:j<2?'#497662':'#70965d',
   dots:Array.from({length:4},(_,i)=>[x+w*(i*.15-.36),y+h*(.12+.09*Math.sin(i*3+x)),.53*Math.cos(i*3)])
 }));
 const branch=Array.from({length:45},(_,j)=>{
   const q=j/43,f=j/44;
   return {q,base:2.03+.74*Math.cos(Math.PI*q)+.19*Math.sin(q*Math.PI*3),lift:.97-.55*Math.cos(q*Math.PI),
     radius:19*(1-f)**.85+2+1.5*Math.sin(17*f)};
 });
 const grain=Array.from({length:15},(_,i)=>{
   const j=i-7,y=-178+60*Math.cos(j*1.6);
   return [13*j,new Path2D('M'+(j*5)+' 0C-12 -55 10 -91 '+(8*Math.sin(j))+' '+y+'Q-9 -105 '+(j*5)+' 0'),
     new Path2D('M0 '+(y+12)+'q7 25 0 43'),j%2?'#ecd3942b':'#392f242b'];
 });
 const points=Array.from({length:45},()=>[0,0]);points[0]=[-61,-180];
 return oakArt.data={leaf0,leaf1,leaf2,spray,vein,clusters,branch,grain,points,angles:new Float64Array(45),
   sn:new Float64Array(45),cs:new Float64Array(45),sways:new Float64Array(3)};
}
// A single canopy and three tiny blooms. Leaves on the twigs stay live.
function detailTile(c,w,h,scale,paint){
 const tile=c.canvas.ownerDocument.createElement('canvas');
 tile.width=w*scale;tile.height=h*scale;
 const g=tile.getContext('2d');
 g.setTransform(scale,0,0,scale,tile.width/2,tile.height/2);
 g.lineCap=g.lineJoin='round';paint(g);
 return tile;
}
function fixedCrown(c,art){
 for(const b of art.clusters){
   c.save();c.translate(b.x,b.y);c.scale(b.sx,b.sy);
   art.leaf0(c,b.tint);art.leaf1(c,'#e6e89132');art.leaf2(c,'#294f4324');c.restore();
   c.fillStyle='#d3df8a96';
   for(const v of b.dots){
     c.save();c.translate(v[0],v[1]);c.rotate(v[2]);c.beginPath();c.ellipse(0,0,5,2.4,0,0,TAU);c.fill();c.restore();
   }
 }
 }
function oakCrown(c,art){
 if(c.canvas.ownerDocument&&c.globalAlpha===1){
   const tile=art.tile??=detailTile(c,216,116,4,g=>fixedCrown(g,art));
   c.drawImage(tile,-108,-58,216,116);
 }else fixedCrown(c,art);
 c.strokeStyle='#fff9cd70';c.lineWidth=1.2;
 for(let j=-1;j<=1;j+=2)for(let i=0;i<3;i++){
   c.save();c.translate(j*(35+i*12),17-4*i);c.rotate((j<0?2.45:.9)+art.sways[i]);
   const scale=.7-i*.08;c.scale(scale,scale);
   art.spray(c,'#9abd72');c.stroke(art.vein);c.restore();
 }
}
function fixedFlower(c,garden,cols){
   ellipse(c,0,5,21,10,'#29453551');
   for(let j=0;j<3;j++){
     const angles=garden.rings[j],z=1-j*.28;
     for(let i=0;i<angles.length;i++){
       c.save();c.rotate(angles[i]);if(j)c.scale(z,z);
       c.fillStyle=cols[j];c.fill(garden.body);
       c.fillStyle=cols[j+1];c.fill(garden.tip);
       c.fillStyle='#edeeae6b';c.fill(garden.shine);c.restore();
     }
   }
   ellipse(c,0,0,3.3,3,'#e1dd92');
}
function snailGarden(){
 if(snailGarden.data)return snailGarden.data;
 const palette=[['#2c5948','#487d63','#71a984','#aad493'],['#355850','#517e77','#80b4a1','#b0d6b1'],['#55673c','#859c54','#aec26b','#dbdb8a']];
 const rings=Array.from({length:3},(_,j)=>Array.from({length:9-j*2},(_,i)=>6.28*i/(9-j*2)+j*.49));
 const steps=Array.from({length:11},(_,i)=>{
   const q=.05+i*.09;
   return [-96*q*(1-q)**2-4*q**3,219*q*(1-q)**2+348*q*q*(1-q)+153*q**3,.055*Math.sin(i*4)];
 });
 return snailGarden.data={palette,rings,steps,
   body:new Path2D('M0 4Q-11 -7 -3 -20L2 -26Q12 -3 0 4'),
   tip:new Path2D('M0 0Q-5 -14 2 -26Q10 -17 0 0'),
   shine:new Path2D('M0 -3Q2 -9 2 -23Q3 -7 0 -3')};
}
function paintFrond(c,light){
 c.strokeStyle='#58774a';c.lineWidth=1.8;c.stroke(outline('M0 0Q24 1 43 23'));
 for(let j=0;j<4;j++)for(let k of [-1,1]){
 const q=(j+.3)/4;
 budLeaf(c,46*q-3*q*q,2*q+21*q*q,1.56+k*.95+q*.69,19+3*Math.cos(j*3),light?['#78984f','#9cb85e','#b3c675'][j%3]:['#487b53','#659454','#759d56'][j%3])
 }
 budLeaf(c,42,22,2.38,20,light?'#a1bb61':'#679150')
}
function wisteriaLeaves(c,light){
 if(!c.canvas.ownerDocument||c.globalAlpha!==1)return paintFrond(c,light);
 const tiles=wisteriaLeaves.tiles??=[];
 const key=light?1:0;
 const surface=tiles[key]??=detailTile(c,92,76,5,g=>{
   g.translate(-24,-12);paintFrond(g,key);
 });
 c.drawImage(surface,-22,-26,92,76);
}
function raceme(c,t,len,tone,phase){
 if(!(len>0))return;
 const S=Math.sin,C=Math.cos;
 // Dimensions below are for a 100 px pendant. A petal's pivot sits at its calyx.
 const art=raceme.art??=(()=>{
   const pal=[];
   for(let j=0;j<=12;j++){
     const a=[0x675a7a,0x806794,0x967bad,0xab91ba,0xb9a6cc,0xd3c0d8,0xeccba3];
     const b=[0x8870a5,0xa183bb,0xb798d1,0xcab1e0,0xdbc4eb,0xf5e4f2,0xffe6af];
     pal.push(a.map((x,i)=>'rgb('+[16,8,0].map(k=>Math.round(((x>>k)&255)*(1-j/12)+((b[i]>>k)&255)*j/12)).join(',')+')'));
   }
   const shape=s=>outline(s);
   return {pal,
     stalk:shape('M-.86 0Q-1.6 20 -.55 45T-.25 99Q1.5 77 .69 44Q-.4 19 .86 0Z'),
     bud:shape('M0 0C-2 2 -3.2 7 -.65 9.5Q0 10.1 1 9C3.2 5.5 1.7 2 0 0'),
     budLight:shape('M.25 1Q3 5.2 .22 8.6Q1.1 5 .25 1'),
     keel:shape('M-.4 1C-5 2 -3.8 7 -.6 8.5Q4 7 3.5 3.3Q3 1 0 1'),
     wing:shape('M-3.8 2.8Q-4.9 6 .15 7Q-1.2 6 0 3Z'),
     banner:shape('M.2 4.5C-3.6 6.7 -7 2.3 -4.4 .3Q-2.7 -1.1 -.2 .52Q2.7 -1.6 4.6 .1C7.2 3.6 3.5 5.9 .2 4.5'),
     throat:shape('M-2.9 1Q-.4 1.2 .1 3Q1 1 3.1 1.4Q1.3 2.7 0 4.6Z'),
     spot:shape('M-1 3Q0 2 1 3L0 4.3Z')
   };
 })();
 // Each hanging cluster has a fixed layout. Its rotations still update every frame.
 const layouts=art.layouts??=new Map();
 let rows=layouts.get(phase);
 if(!rows){
   rows=[];
   for(let row=11;row>=0;row--){
     const q=row/11,y=4+row*6.51,phi=phase+row*2.39;
     const width=6.9+1.25*S(q*4.8+.28)-3.4*q*q,z=.97+.1*S(3.9*q)-.46*q*q;
     const sides=[-1,1].map(j=>[j*(width+.68*S(phi+j))*.54-.54*S(phi),y+j*1.75*C(phi)+1.2,-j*(.74-.53*q+.17*S(phi+j)),z*(1+.09*C(phi+j)),z*1.16,1+(S(phi+j)>0?1:0)]);
     rows.push({phi,sides,x:-.6+width*.43*S(phi),y:y+1.5*C(phi*.78),r:.57*C(phi),z,k:3+(C(phi*2)>.15?1:0)});
   }
   if(layouts.size<48)layouts.set(phase,rows);
 }
 const toneIndex=Math.round(12*Math.max(0,Math.min(1,tone)));
 c.save();c.scale(len/100,len/100);
 const transform=c.getTransform();
 const clippedRow=(y,r)=>{
   const m=transform;
   const px=m.c*y+m.e,py=m.d*y+m.f;
   const dx=(Math.abs(m.a)+Math.abs(m.c))*r+2,dy=(Math.abs(m.b)+Math.abs(m.d))*r+2;
   return px+dx<0||py+dy<0||px-dx>c.canvas.width||py-dy>c.canvas.height;
 };
 if(transform&&clippedRow(50,56)){c.restore();return}
 c.fillStyle=tone>.55?'#8a8864':'#65765d';c.fill(art.stalk);
 const colors=art.pal[toneIndex];
 const {a,b,c:xy,d,e,f}=transform;
 const paint=(shape,key)=>{c.fillStyle=colors[key];c.fill(shape)};
 function bloom(x,y,angle,sx,sy,index){
   const co=C(angle),si=S(angle);
   c.setTransform((a*co+xy*si)*sx,(b*co+d*si)*sx,(xy*co-a*si)*sy,(d*co-b*si)*sy,
     e+a*x+xy*y,f+b*x+d*y);
   if(index<2){
     paint(art.bud,index+1);paint(art.budLight,3);
   }else if(index<4){
     paint(art.keel,0);paint(art.banner,index-1);paint(art.wing,2);
   }else{
     paint(art.keel,1);paint(art.wing,3);paint(art.banner,index-1);
     paint(art.throat,5);paint(art.spot,6);
   }
 }
 if(!clippedRow(88,17))for(let i=0;i<9;i++){
   const j=i?i%2?1:-1:0,v=i/8;
   bloom(j*(.25+v*1.1),94-i*2.35,-j*(.22+.43*v)+.075*S(phase+t*2.8-i*.44),
     .56+.19*v,.6+.23*v,i%3?0:1);
 }
 for(const row of rows){
   if(clippedRow(row.y,22))continue;
   const sway=.105*S(2.4*t+row.phi*.28)+.045*S(4*t+row.phi);
   for(const v of row.sides)bloom(v[0],v[1],v[2]+sway,v[3],v[4],v[5]+1);
   bloom(row.x,row.y,row.r+sway,row.z,row.z*1.1,row.k+1);
 }
 c.restore();
}
const wreathPaths=new Map();
function starBloom(c,x,y,angle,z,tint){
 let flower=wreathPaths.get(z);
 if(!flower){
   flower=new Path2D();
   for(let i=1;i<=5;i++){const a=i*TAU/5;flower.moveTo(2.8*Math.sin(a)*z+2.1*z*Math.cos(a),-2.8*Math.cos(a)*z+2.1*z*Math.sin(a));flower.ellipse(2.8*Math.sin(a)*z,-2.8*Math.cos(a)*z,2.1*z,3*z,a,0,TAU)}
   wreathPaths.set(z,flower)
 }
 c.save();c.translate(x,y);c.rotate(angle);c.fillStyle=tint;c.fill(flower);ellipse(c,0,0,2*z,2*z,'#daa352');c.restore()
}
function drawMavka(c,l,entryTime=0){
 const {nearby:p,opening:u,armLead,armFollow,armHand}=l.stag;
 const t=l.elapsed+entryTime;
 c.save();c.lineCap=c.lineJoin='round';
 const {sin:S,cos:C,PI}=Math, ease=(a,b,x=u)=>smooth(unit((x-a)/(b-a))),E=(x,y,w,h,k)=>ellipse(c,x,y,w,h,k),G=(x,y,r,k)=>forestGlow(c,x,y,r,k);
 const A=(x,y,r,f,s=1,z=s)=>{c.save();c.translate(x,y);if(r!==0)c.rotate(r);if(s!==1||z!==1)c.scale(s,z);f();c.restore()};
 const D=(d,k,l,a=1)=>{let b=outline(d);if(k){c.fillStyle=k;c.fill(b)}if(l){c.strokeStyle=l;c.lineWidth=a;c.stroke(b)}};
 function clipped(d,f){c.save();c.clip(outline(d));f();c.restore()}
 function petals(x,y,r,k='#ffefbf'){A(x,y,t*.24,()=>{for(let i=0;i<5;i++){c.rotate(PI*.4);E(0,-2.8,2.1,3,k)}E(0,0,2,2,'#daa352')},r)}
 function moss(x,y,len,sz=1){A(x,y,0,()=>{for(let i=0;i<len;i+=5){let v=S(i*4+x),b=2*C(i*.2);E(i,b,6,4+v,'#517852');E(i,b-2,5,3+v,'#8baa62');if(i%15===0)E(i-1,b-4,2.8,1.3,'#c7d986')}},sz)}
 function tuft(x,y,z=1){A(x,y,0,()=>{for(let i=-3;i<=3;i++)budLeaf(c,i*2,0,i*.36+.09*S(t*1.6+i+x),14+6*C(x+i*5),['#749b62','#85ae66','#508361','#66946a','#94b65f','#5b895d','#85a954'][i+3]);
 for(let i of [-1,1]){let h=-22+5*S(x+i),a=8*i+2*S(t+x);D('M0 0Q0 -17 '+a+' '+h,null,'#638744',1.4);petals(a,h,.6,i<0?'#ffe9b7':'#f9df92')}},z)}
 function bed(x,y,size){A(x,y,0,()=>{E(0,0,35,3,'#354f483d');E(0,-4,20,7,'#738e79');E(-3,-7,14,4,'#a4b593');moss(-11,-9,20,.75);tuft(-19,0,.85);tuft(18,0,.52)},size)}
const wood=(d,col,width)=>D(d,null,col,width);
const gateMatrix=c.getTransform(),rightEdge=(c.canvas.width-gateMatrix.e)/gateMatrix.a;
let parent=gateMatrix;
function frond(x,y,angle,size,light=0){
 const fx=parent.a*x+parent.c*y+parent.e,fy=parent.b*x+parent.d*y+parent.f;
 const r=(Math.abs(parent.a)+Math.abs(parent.c))*77*size+2;
 if(fx+r<0||fy+r<0||fx-r>c.canvas.width||fy-r>c.canvas.height)return;
 const r0=angle+.05*S(t*1.6+x*.04),a=C(r0)*size,b=S(r0)*size;
 c.save();c.setTransform(parent.a*a+parent.c*b,parent.b*a+parent.d*b,parent.c*a-parent.a*b,parent.d*a-parent.b*b,fx,fy);
 wisteriaLeaves(c,light);c.restore();
}
const sprays=drawMavka.sprays??={tiles:[],tick:0,time:-1};
if(t!==sprays.time){sprays.time=t;sprays.tick++}
// Draw sway at full speed. Spread the tiny petal rotations over consecutive frames.
let branch=0,created=0;
const density=Math.hypot(gateMatrix.a,gateMatrix.b);
function chain(x,y,h,tone,i,extra=0){
 const index=branch++;
 const angle=.036*S(t*1.65+x*.015+y*.01)+.023*S(t*2.15+i)+extra;
 const a=C(angle),b=S(angle),p=parent,z=h/100;
 const m={a:p.a*a+p.c*b,b:p.b*a+p.d*b,c:p.c*a-p.a*b,d:p.d*a-p.b*b,
   e:p.a*x+p.c*y+p.e,f:p.b*x+p.d*y+p.f};
 // The entire pendant fits in this rectangle, even at maximum petal swing.
 const X=m.e+49*z*m.c,Y=m.f+49*z*m.d;
 const rx=(17*Math.abs(m.a)+56*Math.abs(m.c))*z+2;
 const ry=(17*Math.abs(m.b)+56*Math.abs(m.d))*z+2;
 if(X+rx<0||Y+ry<0||X-rx>c.canvas.width||Y-ry>c.canvas.height)return;
 c.save();c.setTransform(m.a,m.b,m.c,m.d,m.e,m.f);
 const scale=Math.min(5,Math.max(3,Math.ceil(z*density*1.35)));
 let cell=sprays.tiles[index];
 if(cell&&cell.scale<scale)cell=null;
 if(!cell&&c.canvas.ownerDocument&&created<2){
   const tile=c.canvas.ownerDocument.createElement('canvas');

   tile.width=34*scale;tile.height=112*scale;
   const g=tile.getContext('2d');
   if(g){g.setTransform(scale,0,0,scale,17*scale,6*scale);
     cell=sprays.tiles[index]={tile,g,scale,stamp:-1};created++}
 }
 if(!cell)raceme(c,t,h,tone,i);
 else{
   if(cell.stamp<0||(index%8===sprays.tick%8&&cell.stamp!==t)){
     cell.g.clearRect(-17,-6,34,112);
     raceme(cell.g,t,100,tone,i);
     cell.stamp=t;
   }
   c.drawImage(cell.tile,-17*z,-6*z,34*z,112*z);
 }
 c.restore();
}
E(53,0,131,6,'#35583955');

D('M-235 -490H280L254 -269Q176 -214 140 -265C78 -259 33 -323 5 -329C-48 -342 -53 -387 -124 -366Q-191 -352 -235 -400Z','#245348');
D('M212 -460Q174 -418 115 -417C74 -415 41 -391 34 -367Q8 -375 -19 -350Q-42 -329 -31 -304C-11 -306 28 -294 56 -276Q151 -264 231 -309Z','#38644c');
D('M-265 -346C-239 -379 -205 -362 -187 -378C-164 -408 -116 -397 -97 -384Q-52 -394 -25 -373C-72 -374 -63 -346 -110 -352Q-121 -320 -162 -317Q-243 -305 -265 -346Z','#497751');
D('M-248 -341Q-230 -369 -185 -362Q-160 -392 -127 -379Q-155 -371 -153 -362Q-172 -349 -199 -349Q-218 -337 -248 -341Z','#779751');
D('M-177 -306Q-138 -329 -84 -323Q-47 -310 -13 -323Q-32 -286 -116 -287Z','#365e47');
for(let [x,y,h] of [[-196,-333,75],[-167,-325,108],[-143,-323,89],[-82,-306,68],[-55,-306,105],[-33,-308,124],[30,-315,95],[78,-284,113]])chain(x,y,h,.04,x);
const trunk='M-14 1C80 -26 81 -93 66 -148Q52 -202 89 -254Q117 -304 92 -395L198 -429C148 -314 174 -281 133 -215Q107 -174 139 -114C167 -56 124 -31 191 1L110 -5Q66 -15 29 1Z';
if(rightEdge>=-18){
D(trunk,'#68523f');
clipped(trunk,()=>{
 D('M16 -1Q130 -41 98 -146T128 -298L151 -422H6Z','#846449');
 D('M24 -5C117 -57 54 -106 80 -177L110 -269L50 -395H-30V0Z','#997853');
 for(let i=0;i<7;i++)A(i*12,0,0,()=>wood('M-16 0C48 -59 -33 -143 17 -213Q66 -300 36 -389',i%2?'#533d3344':'#dcab6e38',3+i%3));
 D('M60 -200Q86 -218 155 -190V-394H36Z','#32473355')
});
}
D('M51 -246C53 -312 5 -376 -62 -380Q22 -397 74 -328Q106 -369 139 -470H236Q164 -409 139 -329Q116 -278 123 -241Z','#504b37');
D('M205 -480H-62Q-28 -434 16 -424Q25 -386 75 -391Q138 -340 192 -376Z','#295244');
D('M144 -437Q113 -430 89 -392C119 -406 157 -376 202 -409V-446Z','#3c694a');

D('M101 -158C82 -247 -21 -263 -102 -277Q-174 -287 -251 -341C-146 -297 -131 -297 -60 -299Q47 -309 111 -261Z','#68543e');
wood('M105 -217Q72 -286 -46 -284T-218 -325','#98754d',8);
wood('M-223 -315Q-134 -256 -121 -212T-53 -171Q-15 -168 13 -202','#516943',3);
for(let i=0;i<7;i++)frond(-135+i*10,-240+69*Math.sin(i*.26),1.35-i*.3,.56);
for(let [x,y,h] of [[-121,-211,80],[-96,-181,47],[-69,-173,56]])chain(x,y,h,.48,x);
for(let [d,r] of [['M19 0Q83 -16 123 -73C169 -135 52 -126 69 -182Q84 -221 111 -242',14],['M166 1C106 -19 58 -71 81 -109Q101 -135 126 -166T82 -263Q30 -306 -48 -288C-101 -274 -121 -319 -162 -305',11],['M57 -1C66 -46 151 -43 136 -102Q128 -133 96 -148C32 -178 106 -211 80 -258Q48 -303 -54 -300',5]]){
 wood(d,r>12?'#737f49':r>7?'#839153':'#93a25d',r)
}
if(rightEdge>=-20){
clipped(trunk,()=>{
 D('M72 -103Q102 -133 137 -142L123 -114Q90 -110 72 -78Z','#755c44');
 D('M105 -65Q138 -94 163 -75L158 -42Q126 -46 105 -65','#644f3d');
 D('M66 -171Q100 -174 117 -211L87 -216L55 -196Z','#514c38');
});
}
for(const [x,y,ang,z] of [[85,-107,2.7,.74],[82,-103,1.3,.77],[99,-123,.36,.78],[118,-50,.15,.84],[124,-44,1.8,.72],[80,-174,2.9,.75],[95,-188,1.7,.86],[128,-190,.44,.8]])frond(x,y,ang,z);
for(let j=0;j<9;j++)frond(93+35*S(j*2.4),-12-j*25,j%2?2.45:.61,.62+.25*C(j),j%3===0);
for(let j of [-3,30,78,111,139]){if(j>rightEdge+46)continue;bed(j,0,.84+.33*S(j));for(let i=-2;i<3;i++)budLeaf(c,j,-2,i*.54,25+14*C(i+j),i%2?'#628a4f':'#88a85b')}
const rise=ease(.16,.94),lag=ease(.18,1),theta= .82*rise+.015*S(t*1.3);
G(-14,-91,133,'#ffec9c42');
A(89,-252,theta,()=>{
 parent=c.getTransform();
 const rope='M0 0C-80 17 -18 109 -107 127Q-143 134 -168 110';
 wood(rope,'#73884a',10);
 wood('M-47 60Q-41 89 -25 96','#637a43',3);
 wood('M-50 74C-75 145 -133 91 -146 159Q-151 179 -136 173','#6f904d',3);
 for(let [x,y,h,k] of [[-46,43,64,.22],[-47,73,141,.36],[-69,107,111,.15],[-143,127,69,.36],[-166,111,85,.68],[-117,128,112,.78],[-83,118,97,.95],[-27,93,105,.85],[-147,157,86,.95]]){
 chain(x,y,h,k,x,-theta-.32*S(PI*rise)+.1*S(2*PI*lag))
 }
 for(let [x,y,r] of [[-45,50,.6],[-46,88,2.2],[-75,110,.21],[-105,124,2.96],[-111,118,.13],[-165,110,2.56],[-145,153,.3]])frond(x,y,r,.65+.12*S(x),x%2===0)
});

parent=gateMatrix;
D('M-249 -338C-212 -346 -209 -334 -188 -345Q-160 -361 -125 -339C-110 -337 -83 -351 -66 -324Q-49 -322 -34 -304Q-79 -296 -97 -300Q-139 -276 -166 -305Q-208 -296 -249 -338Z','#4f7b48');
D('M-222 -331Q-202 -325 -171 -344Q-153 -353 -128 -334Q-174 -316 -222 -331Z','#87a45b');
D('M-125 -299Q-73 -336 -43 -302C-22 -335 24 -360 57 -332Q75 -375 125 -367Q161 -393 230 -371L232 -269Q202 -255 152 -266Q119 -241 82 -277Q50 -257 21 -281C-33 -284 -66 -275 -125 -299Z','#3c7048');
D('M-71 -294Q-31 -313 -18 -311Q7 -351 49 -327Q53 -306 83 -309Q107 -342 146 -330Q169 -313 191 -317Q164 -278 120 -287Q87 -267 66 -294Q35 -287 7 -301Q-31 -283 -71 -294Z','#638d4c');
D('M-24 -312Q9 -350 39 -327Q24 -331 13 -322Q0 -311 -24 -312M78 -340Q110 -378 144 -353Q124 -355 114 -341Q93 -345 78 -340Z','#90a857');
for(let [x,y,r,k] of [[-217,-341,2.4,.84],[-189,-358,.36,.83],[-124,-347,2.1,1],[-99,-330,.27,.87],[-32,-369,2.46,.67],[22,-388,1.52,.63],[34,-332,2.44,.78],[95,-347,.55,.92],[121,-356,1.8,.78],[153,-336,1,.97]])frond(x,y,r,k,1);

for(let [x,y,h,k] of [[-222,-321,67,.7],[-180,-310,93,.83],[-87,-295,62,.6],[-10,-303,89,.63],[21,-292,116,.38],[42,-290,85,.68],[107,-282,76,.42],[132,-285,126,.3]])chain(x,y,h,k,y);
for(let [x,y] of [[-222,-321],[-180,-310],[-87,-295],[-10,-303],[21,-292],[42,-290],[107,-282],[132,-285]]){
 frond(x+7,y-8,2.72,.54);frond(x-5,y-7,.21,.56,1)
}
for(let i=0;i<16;i++)frond(151-i*25,-305+13*S(i*1.1),i%3===0?2.32:.55+.36*S(i),.66+.23*C(i),i%4===0);
{
const sx=36,sy=-79;
function vineLeaf(x,y,r,z,k){
 A(x,y,r,()=>{D('M0 0C4 -7 14 -10 21 -4C17 3 7 5 0 0',k);D('M0 0L12 -3',null,'#fff9cd70',1.2)},z)
}
{
 const stoneBase=()=>{
 E(47,-1,96,7,'#2444384f');
 D('M-39 -4Q-48 -8 -40 -32L-27 -57Q-23 -72 -2 -78Q28 -83 65 -81Q88 -82 97 -65L118 -31L124 -9Q104 4 54 -1Z','#526d64');
 D('M-40 -8Q-37 -56 -10 -67Q49 -83 75 -68L92 -38L78 -20L53 -9L-8 -4Z','#738c78');
 D('M-27 -49Q-16 -75 3 -77Q62 -86 87 -74Q96 -65 70 -61L32 -59Q-6 -62 -27 -49','#a5b594');
 D('M-34 -21L-20 -47L-5 -54Q30 -58 50 -54L4 -48Q-12 -42 -34 -21','#889e80');
 D('M70 -60L56 -46L60 -39L42 -22L55 -40L53 -47Z','#48675988');
 D('M-36 -16Q-48 -27 -60 -19L-74 -5Q-69 1 -47 0L-25 -3Z','#718772');
 D('M-67 -11Q-54 -27 -36 -15L-47 -12Z','#acc19a');
 D('M-21 -61Q-16 -77 12 -80Q49 -86 85 -79Q112 -74 110 -44Q106 -35 98 -54Q90 -49 88 -58Q81 -53 75 -62Q52 -68 12 -65Q-4 -70 -21 -61','#577946');
 moss(-12,-72,104,.94);moss(74,-72,31,.85);moss(-61,-19,20,.75);
 E(40,-74,33,5,'#213d3359');
 for(const [x,y,z] of [[-60,0,.68],[-29,0,.8],[50,0,.56],[91,0,.94],[126,0,1.1]])tuft(x,y,z);
 for(let j=0;j<7;j++)vineLeaf(97,-9,j*.39-2.7,1+.44*C(j*3),j%2?'#68934c':'#91ad53');
 for(let j=0;j<6;j++)starBloom(c,94+19*C(3.2*j),-13-j*6,j,.65+.12*S(j),j%2?'#ffde8a':'#fff0cc')
 };
 if(!c.canvas.ownerDocument)stoneBase();
 else{
  if(!drawMavka.stone){
    const target=c;
    drawMavka.stone=detailTile(c,260,116,2,g=>{
      g.translate(-40,42);c=g;
      try{stoneBase()}finally{c=target}
    })
  }
  c.drawImage(drawMavka.stone,-90,-100,260,116)
 }
}
const wake=smooth(unit(p*1.35)),free=ease(.01,.58),wave=S(PI*ease(.08,.84));
const breath=.9*S(t*2.35),wind=S(t*1.82)+wave*2.2;
const ink='#193f3c',pine='#285749',sheen='#43765a',skin='#ffdaac',shadow='#e6ac81',cream='#fff0bb';
A(sx,sy,0,()=>{
 G(0,-62,86,'#fff09a52');
 E(0,1,24,5,'#233c354f');
 // Flowing hair
 A(2,-61,-.045*wind,()=>{
  D('M-28 4C-36 -18 -21 -34 -3 -34C20 -36 32 -21 33 -2C34 31 54 40 65 30Q65 44 49 48C72 57 53 89 74 84Q48 100 33 73Q25 88 8 85Q16 76 1 61C-44 66 -21 35 -38 30Q-27 21 -28 4Z',ink);
  D('M6 -30Q28 -26 28 1C28 33 42 46 58 38Q48 52 33 46C52 53 46 78 64 85C36 86 43 57 23 54Q31 72 18 76C27 59 6 46 6 25Z',pine);
  D('M16 -23C38 5 16 24 48 39Q24 35 23 9Q22 -11 16 -23M31 49Q47 52 48 70Q43 57 31 49',sheen);
  D('M-21 -10Q-28 29 -15 44Q-32 40 -28 18Z',pine);
 });
 const hem='M-13 -16C-31 -26 -44 -15 -44 1L-53 11Q-36 11 -29 17Q-20 13 -9 16Q4 14 18 0Q12 -7 10 -16Z',cuff='M-8 9C-6 4 -8 -5 0 -6C7 -6 6 3 8 9Q0 12 -8 9Z',lean=.10*wake-.09*free;
 function limb(shape,x,y,r,edge){
  D(shape,skin);
  c.save();c.clip(outline(shape));c.translate(x,y);c.rotate(r);
  c.translate(0,2.7);D(edge,'#ae60401a');
  c.translate(0,-1.3);D(edge,'#ae604016');
  c.restore();
 }
 // Feet swing independently under the hem.
 for(let j=0;j<2;j++){
  const x=j?-12:-32.5,y=j?3:0,r=.08*S(t*2.1+j*.9)-.13*wave;
  A(x,y,r,()=>{
   const leg=j?'M-5 -3Q-7 12 -13 22Q-23 23 -21 27Q-20 30 -9 29Q-4 28 -3 23L6 0Z':'M-5 -3Q-7 12 -12 22Q-21 23 -20 26.5Q-19 29.5 -9 28.5Q-4 28 -3 23L5.5 0Z';
   limb(leg,-x*Math.cos(r)-(y+1)*S(r),x*S(r)-(y+1)*Math.cos(r),lean-r,hem)
  });
 }
 A(0,-1,lean,()=>{
  // The farther arm rests behind her on the vine.
  limb('M9 -37Q21 -38 22 -21Q24 -10 26 -4Q28 -2 32 -2Q36 -1 37 1Q38 3 35 2Q34 3 31 2Q27 1 24 2Q20 4 18 2Q17 1 21 -1L15 -18Z',15,-34,-.31,cuff);
  D('M-6 -54L6 -54L6 -41Q10 -38 9 -29L7 -11L17 2L-11 2L-12 -32Z',skin);
  // The neckline, shoulder seams and both sleeves share one silhouette.
  const cloth='#a9ce79';
  D('M-14 -39Q-8 -36 2 -38Q14 -43 18 -34L15 -22L11 -14Q1 -10 -13 -15L-18 -32Z',cloth);
  D('M-10 -37Q0 -32 9 -38Q6 -29 3 -14L-9 -14Q-7 -26 -10 -37Z','#bddc83');
  const sleeve=()=>D(cuff,cloth);
  A(15,-34,-.31,sleeve);
  D(hem,'#629858');
  D('M-12 -14Q-41 -25 -48 9Q-36 5 -30 11Q-24 0 -12 -14M-10 -13Q-18 6 -29 16Q-15 9 -9 13Q1 8 10 -13Z','#a7cd71');
  D('M0 -13Q-7 6 -18 9Q-21 -8 -9 -14M-20 -14Q-39 -15 -43 4Q-33 0 -20 -14','#cee38b');
  D('M-13 -17Q-4 -13 11 -18L11 -13Q0 -9 -13 -13Z','#568957');
  starBloom(c,-9,-14,t*.24,.85,cream);
  // The sleeve leads, the palm turns last. Joint angles are in body space.
  const sh=armLead,el=armFollow,hand=armHand;
  const invite=ease(.03,.61),carry=S(PI*ease(.08,.81));
  const arm=.32+.9*sh+.23*invite+.28*carry;
  const fore=.91+1.10*el+.45*invite+.18*carry;
  const palm=.61+.73*el+1.61*hand-.55*invite+.22*carry;
  const spread=hand*(1-.38*invite);
  A(-15,-33,arm,()=>{
   limb('M-4 0Q-1 -5 4 0Q5 8 4 19Q0 25 -4 19Z',0,0,0,cuff);
   sleeve();
   A(0,19,fore-arm,()=>{
    E(0,0,4.27,4.27,skin);
    D('M-4 0Q-5 7 -2.7 20L2.65 20Q4.5 9 4.1 0Z',skin);
    A(0,19,palm-fore,()=>{
     E(0,0,2.85,2.85,skin);
     A(0,0,0,()=>{
      const roll=2*hand-1;
      A(0,0,0,()=>{
       D('M-2.7 -1C-4 3 -4 9 -2.7 12Q-2 13.5 -.8 12.8Q.5 14.3 1.7 12.7Q3.5 13 3.8 9Q4 5 2.7 -1Z',skin);
       A(2.2*roll,2,-roll*(.34+.42*spread),()=>D('M-1.6 -1Q-2 3 -1.3 6Q.3 8 1.5 5Q2.6 1 1 -1Z',skin));
      },.61+.39*roll*roll,1);
     },.85+.22*spread,.88+.13*spread);
     if(hand>.05){c.save();c.globalAlpha*=smooth(unit((hand-.38)*1.7));G(0,17,14+carry*13,'#ffe37899');E(0,17,1.8,1.8,cream);c.restore()}
    })
   })
  });
  // Small head tilt toward the path and a nod as the curtain rises.
  A(-4,-63+breath,-.04-.18*wake+.18*free-.15*S(PI*ease(.36,.8)),()=>{
   E(-1,0,27,25,ink);E(22,4,5.4,6,shadow);
   D('M-25 -5Q-20 -23 2 -19Q19 -17 21 -4L19 9C16 26 -6 29 -18 19Q-29 12 -25 -5',skin);
   D('M-26 3Q-37 -24 -8 -29Q24 -35 27 -3L19 9Q17 -2 6 -10Q0 -3 -17 -1Q-9 -5 -7 -12Q-15 -4 -26 3',ink);
   D('M-26 -5Q-22 -23 -4 -24Q-17 -20 -26 -5M-17 -6Q-8 -15 2 -20Q-2 -10 -17 -6M3 -22Q20 -25 24 -5Q14 -17 3 -22',sheen);
   for(const [x,y] of [[-19,7],[6,7]]){
    const blink=1-.96*Math.pow(Math.max(0,C((t+.6)*1.71)),115);
    E(x+1,y+6,5.3,2.7,'#eb997f99');
    A(x,y,.04,()=>{E(-1,0,3.8,5,ink);E(-1,1.7,2.65,2.4,'#466e50');E(-2,-2,1.15,1.2,'#fffce2')},1,blink);
   }
   D('M-12 15Q-8 18 -5 15',null,'#9b5b49',1.45);
   A(0,-1,0,()=>{for(let j=0;j<7;j++){
    const a=-2.84+j*.405,x=C(a)*28,y=S(a)*24-2;
    A(x,y,a+.35,()=>{D('M0 0Q-5 -8 2 -13Q7 -7 0 0',j%2?'#80ad56':'#a5c865')},.73);
    if(j%2===0)starBloom(c,x,y,t*.24,.88,j===4?cream:'#e2cff5');
    const k=.48+.35*S(t*3+j*2)+.55*wake;
    G(x,y,9+6*k,'#ffec758f');E(x,y,1.5+.54*k,1.5+.54*k,'#fffbd5')
   }});
   starBloom(c,21,3,t*.24,1.05,'#c7ade5');starBloom(c,23,11,t*.24,.62,cream);
  })
 });
},1.04);
for(let j=0;j<6;j++){
 const q=unit((u-.04-j*.047)*2.1);
 if(q<=0||q>=1)continue;
 const x=sx-44-78*S(q*PI)+j*9,y=sy-68+q*140;
 G(x,y,17,'#ffe36782');E(x,y,2.6*S(PI*q),2.6*S(PI*q),cream)
}

 // The flower curtain slides past her shoulder. Leave light over the eyes.
 D('M112 -245Q102 -197 83 -179Q76 -164 73 -146',null,'#648047',3);
 for(let j=0;j<4;j++)vineLeaf(86+4*j,-184-6*j,j%2?-2.8:.35,.87,j%2?'#648946':'#89a94e');
 chain(80,-183,79,.64,140,.115-.33*rise);
 chain(99,-206,113,.38,141,.01-.16*rise);
 chain(70,-164,63,.75,142,.045-.27*rise);
 for(let j=0;j<3;j++)vineLeaf(74+5*j,-168-5*j,j%2?.3:2.76,.66,'#769e52');
 vineLeaf(68,-71,.75,.9,'#68904e');vineLeaf(68,-71,1.7,.76,'#8eb353');
 starBloom(c,70,-70,.4,.92,'#ffecbd');starBloom(c,77,-64,.1,.76,'#d7c6ec')
}
for(let i=0;i<15;i++){
 const f=(t*.154+i*.618)%1,x=-182+289*(.5+.5*S(i*23));if(x>rightEdge+20)continue;
 A(x+14*S(f*7+i),-258+257*f,9*f+i,()=>E(0,0,2.7*S(PI*f),4*S(PI*f),'#e7d4eead'))
}
for(let i=0;i<22;i++){
 const x=-136+207*(.5+.5*S(i*22.4));
 if(x>rightEdge+6)continue;
 c.fillStyle=i%2?'#b8a1be':'#d5bbdc';c.beginPath();c.ellipse(x,-2-6*C(i)**2,3.8,1.7,.66*S(i),0,TAU);c.fill();
}
 c.restore();
}
function drawStones(c,t,u,runeValue){
  c.save();
  const S=Math.sin,C=Math.cos,T=2*Math.PI,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>cl(x)**2*(3-2*cl(x));
  c.lineCap=c.lineJoin='round';
  function paint(fill,edge,w=1){if(fill){c.fillStyle=fill;c.fill()}if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke()}}
  function oval(x,y,r,h,a,rot=0){c.beginPath();c.ellipse(x,y,r,h,rot,0,T);paint(a)}
  function box(x,y,w,h,r,a){c.beginPath();c.roundRect(x,y,w,h,r);paint(a)}
  function poly(coords,a,b,w){c.beginPath();for(let i=0;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);paint(a,b,w)}
  function stroke(coords,b,w){poly(coords,null,b,w)}
  function glow(x,y,r,k){if(k<=0)return;c.save();c.globalAlpha*=cl(k);const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff5b4');g.addColorStop(1,'#ffee9500');oval(x,y,r,r,g);c.restore()}
  oval(-6,0,112,5,'#294c452c');
  function rock(x,y,w,h,ang,lit,seed){
    c.save();c.translate(x,y);c.rotate(ang);
    c.scale(w/50,h/60);
    poly([-26,5,-18,-22,-9,-30,18,-28,26,-11,23,21,15,29,-18,29],'#414c56');
    poly([-26,5,-18,-22,-9,-30,18,-28,12,-20,-13,-13,-17,16,-18,29],'#91a6a0');
    poly([-26,5,-18,-22,-9,-30,18,-28,13,-21,-14,-18],'#bdc4aa');
    poly([-17,9,-14,-18,13,-21,23,-12,16,19,0,24,-17,16],'#64787b');
    poly([-14,-18,13,-21,4,-13,-16,0],'#819698');
    stroke([21,2,14,9,16,16],'#475863',1.8);
    velvet(c,1,-29,seed===0?-33:34,seed===1?.59:.71,seed>=0?seed:1,2,.065);
    if(seed>=0){
      const shape=[[-9,9,0,-12,9,9,0,4,-9,9],[-10,0,0,-13,10,0,0,13,-10,0],[-8,-7,8,-7,0,10,-8,-7]][seed];
      stroke(shape,'#384657',6);stroke(shape,'#96ac99',2);
      if(lit>0){
        const full=ease((lit-.91)/.09), pulse=1+.045*S(t*2.7+seed);
        const strength=.57*lit+.27*lit*lit+.16*full;
        glow(0,-1,12+16*lit+9*full,(.45*lit+.36*full)*pulse);
        c.save();
        c.globalAlpha*=Math.min(1,1.55*lit);
        stroke(shape,'#ffb541',2.2+2.55*strength);
        c.globalAlpha*=strength;
        stroke(shape,'#fffed4',1.55+1.55*strength);
        c.restore();
      }else if(lit>0){
        const bottom=[11,15,12][seed],top=[-14,-15,-9][seed],y=bottom+(top-bottom)*lit;
        glow(0,(y+bottom)*.32,27,lit*(.69+.07*S(t*3)));
        c.save();c.beginPath();c.rect(-18,y,36,32);c.clip();
        stroke(shape,'#ffb93e',4.6);stroke(shape,'#fffac1',2.8);
        c.restore();
      }
    }
    c.restore()
  }
  const inset=10,a=ease(u),wind=S(Math.PI*a);
    const draw=(d,k,l,r)=>{const b=outline(d);if(k){c.fillStyle=k;c.fill(b)}if(l){c.strokeStyle=l;c.lineWidth=r;c.stroke(b)}};
    function crag(x,y,w,h,ang,i,side){
      c.save();c.translate(x,y);c.rotate(ang);
      const flip=i===2?-1:1;
      c.save();c.scale(w/60*flip,h/200);
      const shape='M-26 -4L-30 -81L-24 -106L-28 -159L-14 -186L5 -200L23 -184L29 -137L23 -68L29 -25L20 0Z';
      draw(shape,side?'#3e5a56':'#424e57');
      c.save();c.clip(outline(shape));
      draw('M-34 -200H8L17 -150L12 -96L19 -65L9 -10L-40 4Z',side?'#658078':'#718787');
      draw('M-33 -181L5 -200L-10 -149L-14 -107L-8 -90L-16 -57L-19 -18L-35 -1Z',side?'#88a08a':'#9dab99');
      draw('M-32 -154L-17 -203L9 -205L23 -183L6 -188L-5 -181Z',side?'#a7b490':'#bdc5aa');
      draw('M-35 -55L-11 -65L9 -48L22 -72L33 -65L32 5L-33 10Z','#27464040');
      draw('M-31 -103L-12 -96L-16 -88M26 -158L13 -146L16 -133L9 -128',null,'#3e58576b',1.8);
      draw('M-23 -168L-10 -175L-14 -160Z','#ffedb833');
      c.restore();c.restore();
      if(side||i!==1){
        c.save();c.scale(w/60*flip,h/200);
 draw('M-20 -173Q-20 -183 -14 -188Q-10 -195 -4 -195Q1 -198 8 -194Q14 -192 14 -189Q8 -191 6 -187Q4 -182 1 -185Q-5 -191 -9 -184Q-11 -177 -15 -178Z','#587948');
 draw('M-20 -176Q-20 -183 -14 -188Q-11 -194 -5 -196Q0 -199 5 -196Q10 -195 14 -189Q9 -193 5 -189Q1 -186 -2 -190Q-7 -191 -11 -185Q-15 -182 -17 -183Z','#8fa74e');
 draw('M-16 -187Q-13 -192 -8 -193Q-5 -199 1 -196Q5 -197 9 -193Q4 -195 1 -193Q-3 -191 -5 -193Q-10 -193 -16 -187Z','#bdca6f');
 draw('M-13 -189Q-10 -195 -6 -192Q-8 -189 -13 -189M-2 -196Q0 -199 3 -196Q1 -195 -2 -196','#ced988');
 draw('M-19 -181Q-19 -185 -15 -184Q-13 -180 -19 -181M4 -190Q6 -194 10 -191Q8 -189 4 -190','#adbf60');
        c.restore();
        if(side&&i===2){
          c.save();c.translate(5,-h*.963);c.rotate(-.08+.06*S(1.7*t+.4));
          draw('M-1 0Q0 -10 8 -16Q2 -9 1 0Z','#507b43');
          c.translate(8,-16);c.rotate(.55+.045*S(1.7*t));
          for(let petal=0;petal<4;petal++){
            c.rotate(Math.PI/2);
            draw('M0 .4C-1.6 -2 -7.3 -5 -5.3 -9.1Q-3.1 -12.7 0 -9.4Q3.4 -12.7 5.3 -9.1C7.2 -5 1.8 -2 0 .4',petal===2?'#88b353':petal===3?'#73a54e':petal===1?'#508545':'#619647');
            draw('M-4.9 -7.1Q-3.2 -7.7 0 -5.7Q2.7 -7.7 4.8 -7.2Q2 -6 0 -4.1Q-2.6 -6.4 -4.9 -7.1','#d8e99299');
          }
          c.restore();
        }
      }
      if(!side){
        const lit=cl(runeValue-i);
        c.translate(0,-h*.54);c.scale(1.37,1.58);
        const seed=i;
        const shape=[[-9,9,0,-12,9,9,0,4,-9,9],[-10,0,0,-13,10,0,0,13,-10,0],[-8,-7,8,-7,0,10,-8,-7]][seed];
      stroke(shape,'#384657',6);stroke(shape,'#96ac99',2);
      if(lit>0){
        const full=ease((lit-.91)/.09), pulse=1+.045*S(t*2.7+seed);
        const strength=.57*lit+.27*lit*lit+.16*full;
        glow(0,-1,12+16*lit+9*full,(.45*lit+.36*full)*pulse);
        c.save();
        c.globalAlpha*=Math.min(1,1.55*lit);
        stroke(shape,'#ffb541',2.2+2.55*strength);
        c.globalAlpha*=strength;
        stroke(shape,'#fffed4',1.55+1.55*strength);
        c.restore();
      }
      }
      c.restore()
    }
    function shard(x,y,size,theta,phase){
      c.save();c.translate(x,y);c.rotate(theta);c.scale(size,size);
      poly([-8,-2,-4,-11,4,-9,8,2,2,10,-6,6],'#475e61');
      poly([-8,-2,-4,-11,4,-9,1,1,-6,6],'#829691');
      poly([-8,-2,-4,-11,4,-9,-3,-6],'#c4c6a5');
      if(phase%3===0){glow(0,0,15,.22+.38*a);stroke([-3,-4,2,-1,-1,3],'#f4df96',1.5)}
      c.restore()
    }
    for(const s of [-1,1]){
      const H=s<0?245:268;
      crag(s*(103-inset),0,55,H,s*.06,s<0?0:2,true);
      for(let j=0;j<3;j++){
        const th=t*.85+j*2+s;
        shard(s*((110-inset)+15*C(th)+a*8),-H-14-j*22+6*S(th)-a*14,1.03-j*.24,.44*S(th)+t*.19*s,j)
      }
    }
    glow(0,-95,148,.1+.48*a);
  for(let i=0;i<3;i++){
    const a=ease(u),s=i-1;
    const h=78+29*(i===1),z=5*(1+a)*S(t*1.6+i*1.79);
    const y=-h/2-9-(112+8*(i===1))*a+z;
    oval(s*39,-2,21-13*a,3,'#33494c55');
    rock(s*(41+7*a),y,40,h,s*(.045+.23*a)+.035*C(t+i),cl(runeValue-i),i)
  }
    for(let j=0;j<7;j++){
      const f=j/6,r=t*.86+j*1.73;
      const x=(f-.5)*172+5*S(r);
      const y=-283-40*S(f*Math.PI)+5*C(r)-a*117;
      shard(x,y,(j%2?.54:.86)+.15*C(j*3),r*.45,j)
    }
    for(let s of [-1,1]){
      rock((106-inset)*s,-17,48,37,-.13*s,0,-1);
      for(let j=0;j<6;j++)budLeaf(c,(102-inset)*s,-1,s*(j*.44-.9),15+9*S(j*4),j%2?'#799759':'#547758');
    }
    for(let i=0;i<22;i++){
      let f=(t*.22+i*.41)%1,x=77*S(i*45+t*.28)+13*wind*C(i),y=-f*(244+100*a);
      c.save();c.globalAlpha*=S(f*Math.PI)*(.42+.46*a);glow(x,y,10,.64);oval(x,y,1.75,1.75,'#fff9b7');c.restore()
    }
    c.restore();return
}
function outside(c,x,y,r){
 const m=c.getTransform(),px=m.a*x+m.c*y+m.e,py=m.b*x+m.d*y+m.f;
 const rx=Math.hypot(m.a,m.c)*r+2,ry=Math.hypot(m.b,m.d)*r+2;
 return px+rx<0||py+ry<0||px-rx>c.canvas.width||py-ry>c.canvas.height;
}
function drawWoodland(c,t,gate,kind){
 const {nearby:p,opening:u,snailFright}=gate;
 const slugProgress=(t/240)%1;
 const {sin:S,cos:C,PI}=Math, w=smooth(u), ease=(a,b,x=u)=>smooth(unit((x-a)/(b-a))),E=(x,y,w,h,k)=>ellipse(c,x,y,w,h,k),G=(x,y,r,k)=>forestGlow(c,x,y,r,k);
 const A=(x,y,r,f,s=1,z=s)=>{c.save();c.translate(x,y);if(r!==0)c.rotate(r);if(s!==1||z!==1)c.scale(s,z);f();c.restore()};
 const D=(d,k,l,a=1)=>{let b=outline(d);if(k){c.fillStyle=k;c.fill(b)}if(l){c.strokeStyle=l;c.lineWidth=a;c.stroke(b)}};
 function clipped(d,f){c.save();c.clip(outline(d));f();c.restore()}
 function petals(x,y,r,k='#ffefbf'){A(x,y,t*.24,()=>{for(let i=0;i<5;i++){c.rotate(PI*.4);E(0,-2.8,2.1,3,k)}E(0,0,2,2,'#daa352')},r)}
 function moss(x,y,len,sz=1){A(x,y,0,()=>{for(let i=0;i<len;i+=5){let v=S(i*4+x),b=2*C(i*.2);E(i,b,6,4+v,'#517852');E(i,b-2,5,3+v,'#8baa62');if(i%15===0)E(i-1,b-4,2.8,1.3,'#c7d986')}},sz)}
 function tuft(x,y,z=1){A(x,y,0,()=>{for(let i=-3;i<=3;i++)budLeaf(c,i*2,0,i*.36+.09*S(t*1.6+i+x),14+6*C(x+i*5),['#749b62','#85ae66','#508361','#66946a','#94b65f','#5b895d','#85a954'][i+3]);
 for(let i of [-1,1]){let h=-22+5*S(x+i),a=8*i+2*S(t+x);D('M0 0Q0 -17 '+a+' '+h,null,'#638744',1.4);petals(a,h,.6,i<0?'#ffe9b7':'#f9df92')}},z)}
 function bed(x,y,size){A(x,y,0,()=>{E(0,0,35,3,'#354f483d');E(0,-4,20,7,'#738e79');E(-3,-7,14,4,'#a4b593');velvet(c,-5,-9,-19.5,.5925,2,1);tuft(-19,0,.85);tuft(18,0,.52)},size)}
 const oak=kind==='oak'?oakArt():null;
 if(oak)for(let i=0;i<3;i++)oak.sways[i]=.09*S(t+i);
 function foliage(x,y,z=1,r=0){
   if(outside(c,x,y,122*z))return;
   c.save();c.translate(x,y);c.rotate(r);c.scale(z,z);oakCrown(c,oak);c.restore();
 }
 function bark(d,k='#74614c'){D(d,k);clipped(d,()=>{
 D('M-80 8Q-29 -32 -50 -241H-110Z','#354f4947');D('M70 18Q38 -85 53 -240H114V0Z','#244f4c51');
 for(let i=-6;i<=6;i++){let x=i*12;A(x,-4,0,()=>{let b=S(i*47)*11;D('M'+(x*.42)+' 0C-12 -41 11 -69 '+b+' -111S-4 -163 3 -230',null,i%2?'#e6c48033':'#37483a44',i%3?3:6);
 E(b,-108,2.6,6,'#37483a36');E(b,-107,1.4,4,'#ffecb33d')})}
 D('M-103 -157Q-43 -106 87 -149V-236H-105','#24453f55');
 for(let i=0;i<33;i++)A(65*S(7*i),-10-(i*79)%157,.3,()=>E(0,0,1.4,3.8,'#ffedab29'))})}
 function tunnel(shape){D(shape,'#354c41','#51483d',6);if(!w)return;clipped(shape,()=>{
 c.globalAlpha=w;const g=c.createLinearGradient(0,-86,0,0);['#628874','#b4c883','#ffefae','#c5d776'].forEach((k,i)=>g.addColorStop(i/3,k));c.fillStyle=g;c.fillRect(-60,-110,120,110);
 for(let i of [-1,1])A(0,0,0,()=>{tree(c,31,-13,.24,'#53735a','#5a8b61',3,false);E(35,-7,36,13,'#85a860')},i,1);
 D('M-29 1C-11 -7 33 -13 -3 -20C51 -11 8 -8 19 1','#fff1ab');G(0,-37,48,'#fff6b6a1')})}
 function eyeAt(x,y,rx,dir,open){A(x,y,0,()=>{E(0,0,rx,rx*1.15,'#2d443d');E(-rx*.28+dir, -rx*.3,rx*.26,rx*.3,'#fff9d6');E(rx*.24,rx*.36,rx*.14,rx*.14,'#efe5ac')},1,open)}
 const blink=.08+.92*Math.min(1,Math.abs(S(t*.93))*12);
 c.save();c.lineCap=c.lineJoin='round';
 if(kind==='oak'){
 E(-12,0,178,7,'#27443742');
 const wood='#675746',lit='#bda06b60',shade='#38473e65';
 for(let [x,y,z,r] of [[-295,-387,1.4,-.17],[-119,-441,2,.07],[96,-409,1.7,-.14],[-360,-315,.93,-.2]])foliage(x,y,z,r);
 function limb(s){D(s,wood);clipped(s,()=>{D('M-448 -323C-270 -160 -120 -307 -50 -171M-85 -515Q-21 -437 -40 -198M-107 -162C-121 -265 -219 -289 -232 -388M61 -125Q36 -239 248 -299',null,shade,16);D('M-394 -322Q-317 -221 -216 -248T-64 -195M-112 -214Q-212 -311 -192 -429M-26 -197Q-12 -398 -44 -522M78 -184Q101 -258 220 -293',null,lit,6)})}
 limb('M-54 -128Q-118 -217 -162 -211C-264 -202 -294 -228 -331 -264Q-367 -292 -434 -283Q-425 -297 -368 -297Q-395 -346 -389 -375Q-361 -301 -327 -283Q-268 -231 -203 -259Q-223 -315 -291 -351C-252 -350 -234 -324 -210 -320L-237 -429L-200 -481C-222 -367 -199 -353 -174 -308Q-124 -232 -63 -228Z');
 limb('M-21 -207C-93 -246 -106 -291 -94 -356Q-77 -405 -135 -483H-3Q-48 -420 -32 -372C7 -387 37 -420 59 -488L103 -468C63 -331 -17 -354 42 -266Q51 -219 13 -150Z');
 limb('M42 -115Q105 -192 138 -206T306 -275Q235 -255 183 -252Q198 -316 245 -382Q180 -344 153 -284Q115 -236 92 -252Q89 -323 160 -385C74 -350 77 -310 45 -298Q33 -292 9 -228Z');
 function cushion(){
  D('M-25 1Q-22 -4 -16 -3Q-12 -9 -6 -6Q0 -11 8 -6Q14 -7 17 -2Q24 -2 26 2Q21 5 15 4Q10 10 5 6Q2 4 -3 6Q-10 12 -14 5Q-23 6 -25 1','#496a48');
  D('M-25 1Q-23 -4 -16 -4Q-12 -9 -6 -6Q1 -12 8 -6Q15 -7 17 -2Q23 -2 26 2Q18 0 15 2Q10 6 6 3Q-1 1 -6 5Q-12 8 -14 2Q-22 4 -25 1','#78994e');
  D('M-24 0Q-21 -5 -16 -4Q-13 -9 -6 -6Q0 -12 8 -6Q15 -7 17 -2Q11 -4 9 -2Q6 0 2 -3Q-4 -5 -7 -1Q-13 2 -15 -2Q-20 1 -24 0','#a4bb60');
  D('M-15 -4Q-12 -8 -7 -6Q-10 -3 -15 -4M-4 -6Q0 -11 5 -7Q1 -7 -4 -6M12 -4Q15 -5 16 -2Z','#c7d777')
 }
 function fleck(){
  D('M-11 0Q-10 -4 -6 -3Q-1 -8 3 -4Q8 -5 12 1Q9 4 4 2Q1 7 -3 4Q-7 1 -11 0','#64844b');
  D('M-11 0Q-10 -4 -6 -3Q-1 -8 3 -4Q8 -5 12 1Q7 -1 4 0Q1 2 -2 0Q-6 -2 -11 0','#9eb758')
 }
 A(-189,-251,.055,cushion,1.14,1.07);
 A(-176,-249,.18,fleck,.72,.68);
 D('M-209 -253Q-208 -259 -202 -257Q-203 -254 -209 -253M-193 -248Q-191 -252 -187 -251Q-187 -248 -193 -248M-180 -255Q-178 -258 -175 -256Q-176 -253 -180 -255','#b8ce73');
 D('M-198 -253Q-201 -257 -204 -260M-196 -254Q-196 -260 -193 -263',null,'#849b4c',1);
 E(-204,-260,1.65,1.2,'#d7c772');E(-193,-263,1.4,1.9,'#e1cf79');
 A(-153,-249,.17,fleck,.63);
 A(-310,-262,.48,fleck,1.21,.95);
 A(-287,-251,.32,cushion,.58,.67);
 A(121,-249,-.18,cushion,-1.03,.86);
 A(149,-258,-.62,fleck,.72);
 A(-85,-239,-.22,fleck,1.15,.84);
 const trunk='M-185 0C-128 -19 -98 -41 -101 -111Q-105 -136 -93 -161Q-89 -183 -143 -241C-98 -219 -65 -237 -82 -302Q-31 -285 -12 -245Q19 -230 68 -310Q43 -192 117 -238C90 -164 110 -155 98 -102Q94 -25 169 -3L100 -1Q63 -8 42 -2H-60Z';
 D(trunk,'#79624b');
 clipped(trunk,()=>{
 for(const g of oak.grain){
   c.save();c.translate(g[0],0);c.fillStyle=g[3];c.fill(g[1]);
   c.strokeStyle='#3b3d3729';c.lineWidth=2.2;c.stroke(g[2]);c.restore();
 }
 });
 clipped(trunk,()=>{
 D('M-110 0Q-43 -57 -80 -139Q-96 -182 -76 -203Q-51 -214 -71 -303Q-27 -247 -49 -205Q-68 -165 -57 -119C-31 -68 -56 -28 -74 0','#b79a6c58');
 D('M-100 -61Q-107 -154 -168 -238L-80 -278Q-27 -220 37 -272C11 -206 -73 -197 -100 -61M98 -20Q24 -143 84 -242L122 -245Z','#233e3854');
 D('M-72 -15Q-40 -72 -66 -128T-69 -246M62 -10Q88 -58 66 -136Q57 -164 79 -230M-19 -184Q13 -236 -51 -335',null,shade,8);
 D('M-59 -43Q-49 -71 -67 -109M-78 -140Q-85 -182 -65 -209M42 -171Q38 -212 68 -249M79 -12Q96 -65 78 -99',null,lit,4);
 D('M19 -245Q-3 -220 10 -206Q6 -219 19 -245M68 -91Q51 -74 61 -58Q60 -74 68 -91','#453e3238');
 });
 for(let s of [-1,1])A(0,0,0,()=>{
 D('M49 -1C70 -59 63 -50 92 -87C86 -10 147 -30 184 0Q149 -10 123 -2L89 -5L76 0Z','#69573f');
 D('M60 -3C78 -27 73 -48 88 -63Q79 -22 127 -10Q88 -11 86 -23Q82 -5 60 -3','#a58b5e');
 D('M81 -3Q95 -17 110 -4Q97 -10 86 -2','#3f4736');
 A(111,-18,.26,cushion,.94,.87);tuft(134,-4,.71);
 },s,1);
 D('M-292 -245Q-361 -262 -390 -319L-382 -314Q-354 -268 -292 -261Z','#716049');
 for(let [x,y,z,r] of [[-368,-318,.85,-.13],[-257,-357,1.16,.16],[-115,-389,.96,-.21],[44,-386,1.48,-.1],[167,-334,1.11,.25],[-445,-271,.66,.16],[-284,-244,.63,.1],[129,-214,.58,-.34]])foliage(x,y,z,r);
 for(let [x,y] of [[-236,-238],[-262,-235],[104,-208],[-356,-305]]){
 A(x,y,.06*S(t+x),()=>{let h=26+13*C(x);D('M0 0Q-8 22 0 '+h,null,'#54744d',2);for(let i=0;i<4;i++)sprig(c,-3,i*h/4,i%2?2.54:1.04,.76-i*.1,'#789b59');E(0,h+4,4,6,'#d7a663');E(0,h+1,5,3,'#76503a')})}
 // Old root, furrows and an opening in the shade on the trail.
 D('M-87 -2Q-34 -11 -51 -103Q-19 -58 -31 -20Q-11 -7 33 -3Q10 1 -87 -2','#69553f');
 D('M-56 -2Q-28 -21 -48 -91Q-17 -32 -44 -7Q-34 -10 -27 -14Q-31 -5 -56 -2M24 -5Q62 -16 52 -98Q69 -66 54 -38Q38 -10 61 -6Q48 -3 24 -5','#b193608c');
 D('M6 -29Q-3 -56 -26 -74M38 -36Q49 -56 37 -81M-5 -100Q12 -86 9 -67',null,'#5141346b',3);
 for(let j of [-1,1])bed(j*87,0,.98);
 A(-29,-8,-.12,cushion,.78,.73);tuft(-25,0,.79);tuft(48,-2,.69);
 for(let i=0;i<9;i++){let x=i*21-126;E(x,-3+1.6*C(i),5+3*S(i),2,'#d7c58554')}
 if(w>0){c.save();c.globalAlpha=w;for(let i=0;i<7;i++){const f=(i/7+t*.29)%1; firekiss(c,-149+245*f,-7-12*S(PI*f)-4*S(t*3+i),.64*S(PI*f),t+i,false)}c.restore()}
 // Bend the branch along its length, letting the twigs follow.
 const {points:pts,angles,sn,cs,branch}=oak,taps=44;
 const ripple=.026*S(PI*unit((u-.86)/.14)),start=.052*S(PI*unit(u/.22));
 for(let j=0;j<taps;j++){
   const b=branch[j],q=b.q;
   const lift=ease(.09+.11*q,.77+.15*q),settle=.068*S(PI*unit((u-.56-.08*q)/.34))-ripple;
   const a=angles[j]=b.base+lift*b.lift+settle+.012*S(t*1.7+q*4)-start;
   sn[j]=S(a);cs[j]=C(a);
   pts[j+1][0]=pts[j][0]+4.49*cs[j];pts[j+1][1]=pts[j][1]+4.49*sn[j];
 }
 sn[44]=sn[43];cs[44]=cs[43];angles[44]=angles[43];
 const rx=(j,h)=>pts[j][0]-h*branch[j].radius*sn[j],ry=(j,h)=>pts[j][1]+h*branch[j].radius*cs[j];
 const rib=(j,h)=>[rx(j,h),ry(j,h)];

 const sway=.11*S(t*2.7)+.25*S(PI*3*u)*S(PI*u);
 function foliageTip(j,side,sz){
 const [x,y]=pts[j];A(x,y,angles[j]+side*.78+sway,()=>{
 D('M-3 -2Q12 -3 32 6Q15 1 -3 3','#67543e');
 for(let i=0;i<5;i++){
 let k=i%2?1:-1;A(9+i*5,i*.84,k*.77+.16*S(t*2+i+j),()=>{
 D('M0 0C9 -1 4 -8 12 -5C18 -10 18 -5 22 -6Q36 -1 20 3C14 9 14 4 9 5Q5 2 0 0', ['#597c48','#809b55','#8cac61','#648e50','#9ab561'][i]);
 D('M0 0Q7 1 19 -1',null,'#e1e9a25c',1.25)
 },.76+.14*C(i))}
 },sz)}
 foliageTip(16,-1,.86);foliageTip(35,1,.75);
 const core=c.createLinearGradient(-114,0,-43,0);
 core.addColorStop(0,'#705e49');core.addColorStop(.33,'#6d5b48');core.addColorStop(.77,'#77624c9a');core.addColorStop(1,'#79624b00');
 c.beginPath();c.moveTo(-44,-233);
 c.quadraticCurveTo(-59,-207,rx(5,1.04),ry(5,1.04));
 for(let i=5;i<=44;i++)c.lineTo(rx(i,1.04),ry(i,1.04));
 for(let i=44;i>=5;i--)c.lineTo(rx(i,-1.05),ry(i,-1.05));
 c.quadraticCurveTo(-58,-154,-43,-143);c.closePath();c.fillStyle=core;c.fill();
 function fibre(offset,thickness,color,first,last){
  const profile=branch[first].profile??=Array.from({length:last-first+1},(_,j)=>{
    const f=j/(last-first),d=thickness*S(PI*f)**.8,m=offset+.095*S(6*f);
    return [m+d,m-d];
  });
  c.beginPath();
  for(let i=first;i<=last;i++){const h=profile[i-first][0];c.lineTo(rx(i,h),ry(i,h))}
  for(let i=last;i>=first;i--){const h=profile[i-first][1];c.lineTo(rx(i,h),ry(i,h))}
  c.closePath();c.fillStyle=color;c.fill();
 }
 fibre(-.65,.27,'#34443a3b',4,44);
 fibre(.53,.19,'#cfb37a3c',3,38);
 fibre(-.03,.095,'#403d322f',8,27);
 fibre(.21,.105,'#d7bd8430',23,43);
 A(rx(12,.89),ry(12,.89),angles[12]+PI,cushion,.76,.74);
 foliageTip(9,1,.81);foliageTip(24,1,.74);foliageTip(31,-1,.85);foliageTip(42,-.45,.62);foliageTip(41,.47,.6);
 for(let j of [13,27,34]){
 let [x,y]=rib(j,.7);A(x,y,.23*S(t*1.9+j)+.75*S(PI*u)*S(PI*u*3),()=>{
 D('M0 0Q-5 7 -2 14',null,'#5f6e3d',1.8);E(-2,17,4.7,6.6,'#cb8e4d');E(-3.8,17,1,3.2,'#ffde87');E(-2,13,5.6,3.1,'#694633')})}
 A(-5,-144-3*w,0,()=>{for(let j of [-1,1]){
 let x=j*31;E(x+j*7,9,6.8,3.4,'#d681585e');eyeAt(x-2*p+4*w,0,7.3,0,.13+.87*Math.min(1,p+w)*blink);A(x,-13-w*3,-.13*j,()=>D('M-11 0Q-5 -9 13 -2Q8 1 -11 0','#b8ba76'))}
 E(0,5,7,5,'#574735');E(-1,3,5,3,'#b3905e');D('M-6 16Q0 '+(16+6*w)+' 6 16',null,'#4e4236',2)});
 for(let i of [-1,1])A(-5,-132,0,()=>{
 D('M0 0Q11 -5 22 -1Q31 3 35 -2Q29 10 16 6Q7 7 0 0','#98a768');
 D('M5 0Q17 4 25 3',null,'#d7cf835a',1.6)},1.32*i,1.35);

 }else if(kind==='snail'){
 const joy=ease(0,.12), nod=0, fear=snailFright*(1-joy),lean=(1-w)*p;
 const step=t*4.6,ride=0, breathe=1.5*S(t*1.9);
 const sky='#f6efc8',ink='#29493e',ochre='#a86245';
 function curl(r,light,dark){
 E(0,0,r,r*.959,'#884e3c');E(0,-r*.04,r*.969,r*.92,dark);
 E(-r*.035,-r*.068,r*.91,r*.854,light);
 const swirl=(shift,fill,width)=>{
   c.lineWidth=width;c.strokeStyle=fill;c.lineCap=c.lineJoin='round';
   c.stroke(shellLine(r,shift));
 };
 swirl(r*.035,'#f9d496',r*.137);swirl(0,dark,r*.12);
 for(let i=0;i<20;i++){let q=i*.314-.8;A(.9*r*C(q),.865*r*S(q)-r*.04,q,()=>E(0,0,.052*r,.019*r,'#ffecb456'))}
 }
 function little(x,y,scale,phase,col,bow){
 const pop=1-.94*ease(.05,.46,fear)+.1*S(t*3+phase);
 const peek=unit((1-lean)*.8+lean*(.54+.15*S(t*2+phase))+joy*.95);
 A(x,y,.06*S(2*t+phase),()=>{
 E(1,0,17,3,'#48523960');
 E(0,-3,20,5,'#e1ac6d');
 A(4,-11,0,()=>curl(12,col,'#a56549'));
 A(-13,-3-10*pop*peek,-.14+.15*S(2*t+phase),()=>{
 for(let j of [-1,1]){let h=-5-9*peek*pop+S(t*4+phase+j);D('M'+2*j+' 0Q'+4*j+' -8 '+6*j+' '+h,null,'#95623f',2);E(6*j,h,3.8,4,sky);eyeAt(6*j-1,h,2.4,0,1)}
 E(0,1,7,6,'#ebb577');E(0,2,2.1,1.3,'#d98962');
 D('M-6 2Q-4 5 -2 2',null,'#895741',1.15)
 });if(bow)petals(6,-21,.64,'#fff5cd')
 },scale)
 }
 E(2,-1,125,6,"#294a4240");
 A(0,0,0,()=>{
 const hx=-96+fear*17+S(2*t)*2-4*nod,hy=-60+fear*21+13*nod+breathe;
 const foot=133+ride*4*C(step),tip=-119+31*fear;
 D('M'+foot+' -3C81 -17 46 -33 5 -36C-42 -34 -35 '+(hy+20)+' '+(hx+14)+' '+hy+'Q'+(hx-22)+' '+(hy-12)+' '+tip+' -20Q'+(tip-5)+' -1 -48 -2Q29 2 '+foot+' -3','#be905b');
 D('M'+tip+' -17Q-88 -10 12 -11Q52 -11 '+foot+' -3Q38 3 -48 0Q'+tip+' -2 '+tip+' -17','#dec18a');
 for(let i=0;i<21;i++){let x=tip+10+i*(foot-tip-23)/21;E(x,-5,7,3.6+S(i*.9+step)*(.35+ride),'#dec18a')}
 A(3,-127+.53*breathe-1.6*nod+1.6*ride*S(step),-.013+.008*S(t*1.6)+.02*nod,()=>{
 const stroke=(s,k,r)=>D(s,null,k,r);
 function grad(x,y,a,b,...colors){let g=c.createLinearGradient(x,y,a,b);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
 function ball(x,y,r,...cols){const g=c.createRadialGradient(x,y,0,x,y,r);cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
 const walnut='#694437',shadow='#513e35',sun='#ffe8a6';
 const belly='M-81 67C-111 24 -95 -71 -49 -103C-6 -133 71 -122 100 -71C122 -32 123 31 94 67C52 118 -16 121 -81 67Z';
 E(13,93,76,15,'#51422f40');
 D(belly,grad(-50,-100,24,111,'#b19670','#977658','#705442'));
 clipped(belly,()=>{
 D('M-28 -112C-107 -58 -92 39 -56 91C-76 21 -94 -39 -10 -113Z','#f1cb8d33');
 D('M-7 -103C-85 -49 -76 42 -35 105C-57 43 -85 -27 13 -103Z','#5338273b');

 D('M-100 -4Q-81 -68 -5 -96Q-82 -39 -57 87L-99 62Z','#dabe9045');
 D('M-105 27Q-56 79 66 44L54 116H-97Z','#414b362d')
 });
 const bowl='M-34 71C-82 16 -45 -83 16 -96C74 -110 127 -72 133 -9C142 67 83 117 21 102Q-14 97 -34 71Z';
 D(bowl,grad(0,-95,48,103,'#bda077','#a4815e','#785a47'));
 clipped(bowl,()=>{
 // Broad curved growth bands taper towards the inner whorl.
 for(const [angle,width,start] of [[-2.95,.72,38],[-2.28,1,34],[-1.71,.6,28],[-1.09,.86,23],[-.49,1.08,24],[.24,.8,26],[.88,1.1,29],[1.55,.65,33],[2.12,1,36],[2.61,.64,40]]){
 A(53,3,angle,()=>{
 D('M'+start+' 0C52 -6 65 -25 118 -19L118 3C74 -15 58 -1 '+start+' 0Z','#5a382a39');
 D('M'+(start+7)+' 4C68 4 73 -11 116 6L116 17Q87 -3 '+(start+7)+' 4Z','#f8d4942b')
 },1,width)
 }
 D('M-56 -19C-14 -81 5 -33 84 -84L99 -108H-42Z','#ddc5993c');
 D('M-56 36C-2 88 99 54 133 -17L148 111H-45Z','#55483840');
 D('M-47 60Q21 129 145 22V125H-51Z','#3c513c36');
 });
 function spiralBand(a,b,color){
   c.fillStyle=color;c.fill(shellBand(a,b));
 }
 clipped(bowl,()=>{
 spiralBand(-.38,.05,'#543e332b');
 spiralBand(-.12,.025,'#704d38');
 spiralBand(.025,.25,'#d5b27f58');
 });
 clipped(belly,()=>{D('M-105 -79L28 -112L63 -100Q6 -69 -6 -55L-85 -47Z','#4534284d')});
 clipped(bowl,()=>{D('M-105 -79L44 -112L53 -101Q9 -69 -7 -61L-85 -48Z','#4534284d')});
 // Hand-built gallery under a bent shingle roof.
 function ivy(x,y,h,drift){
 A(x,y,.035*S(t*1.4+x)+ride*.06,()=>{
 stroke('M0 0q'+drift+' '+h*.55+' '+drift*.52+' '+h,'#476247',1.9);
 for(let i=0;i<h/7;i++){let q=i*7/h,X=drift*(2*q-1.48*q*q);
 A(X,q*h,(i%2?-.76:.73)+.1*S(i+t),()=>{D('M0 1C-6 -6 -11 2 -6 8L1 15Q13 4 7 0Q4 -2 0 1',i%3?'#507e57':'#89ac67');stroke('M0 1L1 9','#c9dd965e',1)},.92-.51*q)}
 })}
 const garden=snailGarden();
 function lotus(x,y,r,idx){
   const cols=garden.palette[idx];
   c.save();c.translate(x,y);c.rotate(.032*S(t+x));c.scale(r,r*.79);
   if(c.canvas.ownerDocument&&c.globalAlpha===1){
     const tiles=garden.tiles??=[];
     const tile=tiles[idx]??=detailTile(c,60,60,5,g=>fixedFlower(g,garden,cols));
     c.drawImage(tile,-30,-30,60,60);
   }else fixedFlower(c,garden,cols);
   c.restore();
 }
 function stalk(x,y,len,tilt){
 A(x,y,tilt+.046*S(t*1.6+x),()=>{
 stroke('M0 0Q-9 '+(-len*.48)+' -1 '+(-len+12)+'Q5 '+(-len-4)+' 16 '+(-len+6),'#755745',2.8);
 for(let j of [0,1,2]){A(-4+j*9,-len+10-Math.sin(j*1.57)*6,.4-j*.26,()=>{
 D('M0 0Q-8 -1 -6 9L-8 15L-3 13L0 17L4 13L7 15Q7 1 0 0','#d47853');
 D('M-3 1L-4 12L0 9L3 13L1 0','#f8b96c');E(0,-1,4,3,'#75954b')},.73+j*.095)}
 sprig(c,-4,-len*.66,-.48,.67,'#719770');sprig(c,-4,-len*.43,3.8,.7,'#79a071')
 })}
 for(let i=0;i<5;i++){let q=(i*.2+t*.14)%1;E(9+q*29+6*S(7*q),-203-q*63,5+11*q,6+8*q,'rgba(255,244,206,'+(.34*(1-q))+')')}
 D('M-4 -155L-3 -199L15 -202L20 -141Z','#8a5843');D('M-9 -194L-10 -204L17 -207L20 -197Z','#754336');stroke('M-7 -202L14 -205M2 -188L13 -190','#ce8964',3);
 D('M-91 -69L-81 -145L-45 -187L37 -149L38 -97L-16 -72Z','#694634');
 D('M-23 -137L33 -141L30 -98L-18 -81Z','#ae7650');
 D('M-87 -77L-80 -141L-45 -182L-15 -134L-12 -78Z','#e7ba77');
 for(let j=0;j<5;j++)stroke('M-80 '+(-132+j*10)+'l62 3','#bc834d88',2);
 D('M-80 -86L-78 -114C-77 -144 -28 -147 -22 -117L-20 -85Z','#603f30','#9e643b',4);
 D('M-76 -85V-108Q-74 -133 -47 -132Q-26 -130 -25 -106V-86Z',grad(0,-137,0,-94,'#794633','#d9874b','#ffe4a0'));
 D('M-71 -88V-109Q-69 -122 -53 -120V-88Z','#ffe296');
 stroke('M-61 -120V-90M-70 -107H-53','#996445',2);
 for(let j=0;j<3;j++){E(-34+j*4,-111,2,4,j%2?'#f2cd84':'#986141')}
 stroke('M-45 -106h20','#86503b',3);
 E(6,-117,14,15,'#6f4533');G(6,-116,28+S(t*2),'#ffb342b3');E(6,-117,11,12,'#ffe793');stroke('M6 -129V-106M-5 -117H17','#895137',2.5);
 D('M-108 -126Q-78 -141 -55 -185L-38 -195Q1 -174 48 -154L61 -136L-15 -132L-45 -168Q-66 -126 -108 -126','#503e31');
 D('M-48 -189Q-16 -172 36 -168L57 -138Q5 -128 -19 -138Z','#633f32');
 for(let j=0;j<3;j++)for(let i=0;i<6;i++)A(-16+i*12-j*10,-145-j*16+i*1.2,.11,()=>D('M-10 -11H4L12 4Q5 10 -4 5Z',['#a95b42','#c6744b','#b16548','#ce8255'][(i+j*3)%4]),1-j*.07);
 D('M-109 -127Q-85 -136 -55 -191L-43 -196Q-28 -152 -10 -134Q-33 -144 -46 -176Q-71 -128 -109 -127','#824935');
 stroke('M-101 -130Q-82 -140 -55 -188L-46 -192Q-30 -150 -17 -140','#e2a966',3);
 E(-49,-151,8,9,'#744937');E(-49,-151,5,6,'#ffe097');G(-49,-151,17,'#ffd76872');
 for(let j of [-1,1]){
 const k=ease(j===1?.24:.08,j===1?.48:.35),h=-93+10*fear+.45*C(t*2+j);
 c.save();c.beginPath();c.rect(-91,-132,78,43);c.clip();little(j*18-47,h,.94,j*1.6,j===1?'#efba66':'#e79571',j===1);c.restore();
 }
 stroke('M-84 -95Q-58 -92 -29 -95','#a16e48',2.4);
 for(let a of [-74,-60,-46,-32])stroke('M'+a+' -95v8','#a16e48',2);
 D('M-105 -90L-13 -87L35 -106L35 -95L-12 -75L-103 -80Z','#664431');
 stroke('M-102 -88L-12 -84L29 -101','#c7985f',4);
 for(let j of [-98,-81,-27,-12])stroke('M'+j+' -87v-13','#855736',3);
 stroke('M-101 -100L-80 -99M-31 -99H-11','#855736',3);
 D('M-94 -79L-77 -60L-68 -79M-22 -76L-14 -62L3 -85','#73503c');
 // A rope ladder runs down the outer lip.
 A(-56,-80,.038*S(t*1.9)+.055*nod,()=>{
 for(let j of [-1,1]){A(j*11,0,0,()=>{stroke('M0 0C-32 73 4 116 -4 153','#624533',4);stroke('M0 0C-32 73 4 116 -4 153','#c49358',1.8)})}
 for(const [x,y,a] of garden.steps){A(x,y,a,()=>{stroke('M-14 0L14 0','#654534',5.5);stroke('M-14 -1L14 -1','#e4b574',2.7);for(let j of [-11,11])E(j,0,1.7,2.4,'#965e3b')})}
 });
 A(-101,-129,.1*S(t*2.7)+ride*.21,()=>{
 stroke('M0 0V22','#584732',2);G(0,31,34+S(t*3)*3,'#ffde72cc');E(0,30,7,9,'#ffd36a');E(0,30,4,7,'#fff9b2');E(0,21,8,3,'#536447');E(0,39,6,2,'#865136')});
 stalk(69,-91,100,-.19);stalk(85,-83,67,.29);
 for(let i=0;i<7;i++)budLeaf(c,77,-92,-1.62+i*.54,35+18*S(i*2),'#55885e');
 ivy(87,-93,64,21);ivy(109,-66,46,16);ivy(37,-85,63,-18);ivy(28,-86,39,-17);
 lotus(45,-108,1.07,0);lotus(75,-110,1.12,1);lotus(95,-87,.88,2);lotus(61,-86,.8,0);lotus(29,-91,.62,2);lotus(110,-68,.56,1);
 lotus(-86,-78,.54,0);ivy(-86,-72,35,-9);lotus(-12,-79,.59,0);lotus(7,-91,.61,1);
 for(let j=0;j<5;j++)petals(-31+6*j,-87+2*S(j),.55,j%2?'#ed9a76':'#ffe6b4');
 });
 // A slow retreat reaches the feelers before the neck.
 A(hx,hy,.08*S(t*1.8)+.26*nod,()=>{
 for(let j of [-1,1]){
 const length=(1-.83*fear)*(34+6*S(t*1.8+j)),x=j*(13)+S(t*2+j)*4-9*lean+4*nod,y=-9-length+4*j;
 D('M'+j*8+' -6Q'+(j*12)+' '+(y*.72)+' '+x+' '+y,null,'#bb905b',5.1);
 E(x,y,9.7,10,'#eee3b6');eyeAt(x-2.6+joy,y+1,6.25,0,Math.max(.06,blink*(1-nod)));
 }
 E(0,1,22,17,'#d7a86c');E(-5,5,17,10,'#e6bc81');
 E(6,2,5.3,2.8,'#da8560');E(-18,1,2.7,1.9,'#d4855a');
 D('M-15 5Q-9 '+(2+joy*12+3*(1-p)*(1-joy))+' '+(-5+joy*5)+' '+(5-joy*2),null,'#785338',2.2);
 E(-13,-4,1.2,1.2,'#98613f');E(-8,-4,1.2,1.2,'#98613f')
 },1.18);
 });
 tuft(98,0,1.14);tuft(-82,0,.52);
 }else if(kind==='mushrooms'){
const ink='#304639',milk='#fff2ca';
function wash(x,y,a,b,...colors){let g=c.createLinearGradient(x,y,a,b);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function face(x,y,size,phase){
 A(x,y,.025*S(t+phase),()=>{
 const shut=Math.pow(Math.max(0,C(1.63*t+phase)),100);
 for(let j of [-1,1]){
 E(j*16,6,6,3,'#da856681');
 eyeAt(j*11-1.6*p,0,4.2,-.4,1-.94*shut);
 }
 D('M-4 8Q0 '+(9+6*w)+' 5 7',null,'#8b5740',1.8)
 },size)
}
E(-3,0,145,7,'#28453749');
A(3,-2,.005*S(t),()=>{
 const base='M-50 -208C-40 -155 -63 -114 -72 -65C-85 -10 -54 1 -11 2C48 5 86 -2 75 -58C67 -115 39 -144 53 -209Z';
 D(base,wash(-73,-100,72,-118,'#a79870','#d4bc88','#d7c89b','#c7b889','#968e69'));
 clipped(base,()=>{
 D('M-88 -93Q-60 -12 7 -28Q76 -43 64 -137L93 4H-92Z','#395f4735');
 E(0,-195,90,44,'#45553945');
 D('M-80 -169Q-25 -189 11 -168T72 -161V-211H-80Z','#35493326');
 D('M-12 5Q60 -30 29 -147Q77 -129 87 1Z','#5d6a4431');
 D('M-96 6V-67Q-53 -39 -16 -49T79 -53V5Z',wash(0,-54,0,0,'#42624300','#4666467a'));
 for(let i=0;i<16;i++){
 const x=-62+i*8+4*S(i*3),y=-8-13*C(i*7);
 A(x,y,.16*S(i),()=>D('M0 0Q-5 -14 1 -32',null,i%2?'#735e4320':'#fffad921',1.6),1,.55+.32*C(i*4))
 }
 });
 A(-9,-119+4*p-5*w+1.4*S(t*1.7),-.06+.055*w,()=>{
 for(let j of [-1,1]){
 E(j*34,10,12,5,'#c8735455');
 eyeAt(j*24-3*p,0,6.6,-.6,1-.96*Math.pow(Math.max(0,C(1.37*t)),155));
 A(24*j,-17-4*w+2*p,j*.12,()=>D('M-17 2Q-8 -11 9 -5L18 1L11 1Q10 6 -4 3L-9 5L-9 2Z','#e2dbacd9'),.91,.73);
 D('M'+j*30+' 3l'+j*6+' 1',null,'#9b69443d',2)
 }
 D('M-11 30Q0 '+(31+10*w)+' 11 28',null,'#87553c',3)
 for(let j of [-1,1])A(0,14+S(t*1.8),-j*(.04+.19*w),()=>{
 c.scale(j,1);
 D('M0 -3C16 -8 26 15 49 1Q43 18 30 17L35 20Q15 23 0 8Z','#927952');
 D('M0 -4C14 -12 29 13 51 -2Q46 10 33 12L39 13Q20 21 0 5Z','#e9dfb9');
 D('M7 1Q26 13 40 7',null,'#ccc293',2)
 });
 E(-1,9,12,8,'#996346');E(-2,7,11,7,'#c68961');E(-5,5,4,2,'#deb67b');
 });
 A(0,-198+1.2*S(t*1.4)+3*p-5*w,-.042+.013*S(t)+.046*w,()=>{
 E(0,-2,138,24,'#756046');E(-2,-4,135,22,'#b7a36f');
 for(let j=0;j<90;j++)E(120*S(j*13),7+6*C(j*27),1.6,1.1,'#77483330');
 const cap='M-140 0C-146 -19 -122 -40 -107 -45C-83 -55 -78 -82 -31 -84C17 -91 61 -80 85 -62C107 -47 111 -52 127 -34Q153 -4 136 4C119 12 96 1 77 4C38 11 -13 -3 -48 3Q-133 19 -140 0Z';
 D(cap,wash(-30,-88,-4,8,'#c19560','#976d4d','#845c44','#694c3b'));
 clipped(cap,()=>{
 D('M-145 -9Q-57 -24 -2 -15T148 -29V17H-147Z','#463c3231');
 D('M-116 -39C-71 -56 -86 -89 2 -82C-70 -75 -41 -45 -116 -39','#e9c78446');
 D('M-143 -8C-86 12 -52 -12 8 -4Q113 5 145 -5V24H-146Z','#cba66d');
 D('M-87 -91Q-124 -43 -93 -36Q-69 -20 -6 -37T81 -83L150 -60V11H-155V-91Z','#374c3822');
 for(let i=0;i<35;i++)E(132*S(i*45),-33+38*S(i*14),2+S(i),1.25,i%2?'#ffc67638':'#623b342e')
 });
 A(-40,-80,-.21,()=>{velvet(c,-3,-1,46,.86,0,0,-.08);tuft(3,-2,.66)});
 // Arc-length samples keep the foot attached across both bends of the cap.
 const path=drawWoodland.slugLine??=(()=>{
 const curves=[[-4,-87,-18,-86,-31,-84],[-78,-82,-83,-55,-107,-45],[-122,-40,-145,-19,-140,-2],[-136,12,-90,16,-62,19],[-47,20,-52,42,-30,42],[-10,42,-4,23,23,22],[64,20,119,17,135,6],[148,-1,144,-14,127,-34],[111,-52,107,-47,85,-62],[66,-76,38,-85,12,-86]];
 let x0=12,y0=-86,length=0,px=x0,py=y0;
 const pts=[[x0,y0,0]];
 for(const [x1,y1,x2,y2,x3,y3] of curves){
 for(let j=1;j<=32;j++){
 const u=j/32,v=1-u,a=v*v*v,b=3*v*v*u,d=3*v*u*u,e=u*u*u;
 const x=a*x0+b*x1+d*x2+e*x3,y=a*y0+b*y1+d*y2+e*y3;
 length+=Math.hypot(x-px,y-py);pts.push([x,y,length]);px=x;py=y
 }
 x0=x3;y0=y3
 }
 const n=Math.ceil(length),xs=new Float32Array(n),ys=new Float32Array(n);
 for(let i=0,k=1;i<n;i++){
 const at=i*length/n;while(pts[k][2]<at)k++;
 const l=pts[k-1],r=pts[k],f=(at-l[2])/(r[2]-l[2]);
 xs[i]=l[0]+f*(r[0]-l[0]);ys[i]=l[1]+f*(r[1]-l[1])
 }
 return {n,xs,ys}
 })();
 const {n:total,xs,ys}=path;
 const distance=slugProgress*total;
 function along(a,at){
 const v=(at+total)%total,i=v|0;
 return a[i]+(a[(i+1)%total]-a[i])*(v-i)
 }
 const motion=slugProgress*PI*2*46;
 const head=distance+1.05*S(motion),span=36+1.3*S(motion-.36);
 const ax=along(xs,head),ay=along(ys,head);
 const angle=Math.atan2(along(ys,head-3)-along(ys,head+3),along(xs,head-3)-along(xs,head+3));
 function skin(offset,thick,col){
 c.beginPath();
 for(let side of [1,-1])for(let i=0;i<=18;i++){
 const u=side===1?i/18:1-i/18,at=head-span*u;
 const dx=along(xs,at+1)-along(xs,at-1),dy=along(ys,at+1)-along(ys,at-1);
 const height=(offset+(side>0?thick*(1-u)*(.87+.25*S(PI*u*2+.4)):0))*(1-u*u);
 const scale=height/Math.max(.1,Math.hypot(dx,dy));
 c.lineTo(along(xs,at)-dy*scale,along(ys,at)+dx*scale)
 }
 c.closePath();c.fillStyle=col;c.fill()
 }
 skin(-1.7,3.8,'#56372654');skin(-.7,10.7,'#759356');skin(.4,2.4,'#bed877');
 A(ax,ay,angle,()=>{
 c.translate(12,0);
 E(-12,-10,9,8,'#a8c86a');E(-12,-4,7,3.8,'#a8c86a');
 for(let j of [-1,1]){let x=-14+j*6+2*S(t*2+j),y=-21+2*C(t*2+j);
 D('M-13 -10L'+x+' '+y,null,'#789450',2.6);E(x,y,3.8,4,'#dbe799');E(x-1,y,2.25,2.6,ink);E(x-1.6,y-1,.75,.75,'white')}
 D('M-18 -10Q-16 -6 -13 -10',null,ink,1.2);E(-10,-10,2,1.5,'#e59468')
 })

 });
});
featherGrass(-76,1.26,1);
A(-91,0,-.082+.017*S(t*1.6)-.065*w,()=>{
 D('M-22 0C-8 -22 -12 -48 -14 -69L17 -76Q10 -38 21 0Z',wash(-22,-45,20,-45,'#d78d38','#ffe197','#e39745'));
 D('M-47 -96Q-36 -141 -3 -112C18 -101 31 -136 42 -113C59 -88 14 -75 13 -57L-13 -53Q-14 -73 -47 -96','#df8739');
 D('M-46 -97C-39 -123 -25 -101 -8 -106Q2 -123 13 -114Q35 -134 43 -111Q33 -103 25 -104Q12 -91 -6 -96C-20 -85 -30 -105 -46 -97','#ffcc65');
 D('M-46 -97C-28 -111 -18 -83 -4 -97Q11 -91 24 -104Q41 -105 43 -113',null,'#ffe7a4',5);
 for(let i=-4;i<=4;i++)D('M'+i*2.7+' -64Q'+i*3+' -85 '+i*9+' '+(-96-i*2),null,'#f9b555',2.4);
 face(0,-48,.78,2)
});
featherGrass(74,1.05,1);
A(92,0,.098+.015*S(t*2)+.066*w,()=>{
 D('M-21 -1Q-10 -52 -19 -106L17 -110Q11 -67 24 0Z',wash(-20,-49,21,-49,'#ccac7e','#fff3ce','#e6ce9f'));
 D('M-16 -46Q-18 -37 -26 -32L-9 -34Q0 -29 12 -34L23 -33L16 -45Q-1 -40 -16 -46','#fcf0cf');
 E(0,-99,49,10,'#edc3a0');
 const cap='M-51 -99C-48 -117 -28 -154 -8 -155Q24 -163 51 -100Q50 -94 30 -96Q-22 -100 -51 -99Z';
 D(cap,wash(-20,-157,4,-94,'#f58e54','#dc5a3f','#b83e35'));
 clipped(cap,()=>{for(const [x,y,r] of [[-8,-151,5],[-23,-136,7],[9,-134,4],[25,-125,5],[-40,-112,4],[-14,-111,5],[6,-117,6],[36,-105,6],[15,-100,3]])E(x,y,r,r*.7,milk)});
 face(-2,-69,.96,4)
});
// Low woodland plants, rooted just in front of the mushroom stems.
function featherGrass(x,scale,side,small){
 const cache=drawWoodland.feathers??=new Map();
 let layers=cache.get(x===74?-76:x);
 if(!layers){
 layers=[];
 for(let j=0;j<(small?2:3);j++){
 const leaf=new Path2D(),silk=new Path2D(),n=small?8:16;
 for(let i=0;i<n;i++){
 const a=x*1.23+i*2.39+j*4.8, f=(i+.45+.27*S(a))/n*2-1;
 const base=6*f+2*S(a),h=(52-20*f*f)*(1-.18*j+.11*C(a*2.1));
 const tip=f*24-8+4*S(a*2), yy=-h, bend=tip*.48+4,wide=(small?1.26:.85)+.24*C(a);
 leaf.moveTo(base-wide,1);
 leaf.bezierCurveTo(base-wide,-.52*h,bend-wide,-h*(.86+.25*f*f),tip,yy);
 leaf.bezierCurveTo(bend+wide,-h*(.84+.25*f*f),base+wide,-.51*h,base+wide,1);
 if(!small&&j<2){
 const px=.48*tip+.52*bend,py=-h*(.73+.095*f*f);
 silk.moveTo(px,py);
 silk.quadraticCurveTo(.8*tip+.2*bend-1.6,yy-1,tip-3,yy-3);
 silk.quadraticCurveTo(.8*tip+.2*bend+1.35,yy+.5,px,py);
 }
 }
 const grad=c.createLinearGradient(0,0,0,-52+j*8);
 grad.addColorStop(0,['#38694d','#52813d','#769449'][j]);grad.addColorStop(.52,['#72964c','#91ad51','#a4bc58'][j]);grad.addColorStop(1,small?'#bdcc70':'#e7de91');
 let tile=null;
 if(!small){
 tile=document.createElement('canvas');tile.width=168;tile.height=142;
 const g=tile.getContext('2d');g.setTransform(2,0,0,2,94,136);
 g.fillStyle=grad;g.fill(leaf);
 if(j<2){g.fillStyle=j?'#f4e79693':'#fff0b69e';g.fill(silk)}
 }
 layers.push({leaf,silk,grad,tile});
 }
 cache.set(x,layers)
 }
 const phase=t*1.45+x*.019,wind=.064*S(phase)+.032*S(phase*1.67);
 c.save();c.translate(x,0);c.scale(scale,scale);
 for(let j=0;j<layers.length;j++){
 const l=layers[j];
 c.save();c.transform(1,0,wind*(1.4-.31*j)+.033*S(phase*1.9+j*1.75),1,0,0);
 if(l.tile)c.drawImage(l.tile,-47,-68,84,71);else{c.fillStyle=l.grad;c.fill(l.leaf);
 if(!small&&j<2){c.fillStyle=j?'#f4e79693':'#fff0b69e';c.fill(l.silk)}}
 c.restore()
 }
 c.restore()
}
function grassFan(x,k,tilt){featherGrass(x,k*.54,tilt<0?-1:1,true)}
function fern(x,k,side){
 A(x,1,.065*S(t*1.39+x),()=>{
 D('M0 0 Q-4 -21 19 -29',null,'#729346',1.45);
 for(let i=0;i<5;i++){
 const h=i*.18+.09,dx=-8*h+27*h*h,dy=-42*h+13*h*h;
 for(let j of [-1,1])budLeaf(c,dx,dy,.17+h+j*.97,11-5*h,j<0?'#84ad5d':'#548650')
 }
 budLeaf(c,14,-27,1.14,8,'#a5bf63')
 },k*side,k)
}
function sorrel(x,k,tilt){
 A(x,1,tilt+.07*S(t*1.57+x),()=>{
 D('M0 0 Q-3 -6 0 -13',null,'#598452',1.35);
 for(let j=-1;j<2;j++)A(0,-12,j*2.08,()=>{
 D('M0 0 C-9 -4 -5 -11 0 -7 C6 -11 8 -4 0 0',j===0?'#97bc65':j<0?'#609857':'#78a95d');
 D('M0 0 L0 -5',null,'#c7d98188',.8)
 })
 },k)
}
function bloom(x,k,tilt){
 A(x,0,tilt+.08*S(1.63*t+x),()=>{
 D('M0 0 Q-3 -10 0 -19',null,'#729548',1.2);
 budLeaf(c,-1,-5,1.13,8,'#8ea94a');petals(0,-19,.89,'#fff0c1')
 },k)
}
featherGrass(-50,.84,1);featherGrass(48,1.04,-1);
for(const [x,z,r] of [[-126,.62,-.13],[-73,.89,-.18],[-28,.54,.2],[31,.72,-.09],[76,.42,.26],[123,1,.19]])grassFan(x,z,r);
fern(-58,.84,1);fern(-60,.57,-1);fern(60,.97,-1);
for(const [x,y,len,z] of [[-115,-1,22,.86],[-88,0,18,.64],[-52,-1,35,.76],[-8,-1,23,.64],[40,-1,31,.91],[97,0,23,.68],[123,0,19,.83]])moss(x,y,len,z);
sorrel(-97,.62,-.25);sorrel(-16,.78,.28);sorrel(14,.56,-.1);sorrel(88,.82,-.34);sorrel(94,.58,.46);
bloom(-33,1.04,-.24);bloom(-30,.72,.44);bloom(72,.85,.31);bloom(111,.63,-.23);
 }
 c.restore();
}

return function paint(c,level,entry){
 const gate=level.stag,t=level.elapsed+entry;
 if(level.passage==='mavka')drawMavka(c,level,entry);
 else if(level.passage==='stones')drawStones(c,t,gate.opening,gate.runeValue);
 else drawWoodland(c,t,gate,level.passage);
};
}
