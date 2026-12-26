import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {trailWalk} from '../public/src/entrance.js';
import {createLevel,visitLadybird} from '../public/src/platform.js';
import {createGlade,drawLevel,drawMenu,setSceneWidth} from '../public/src/renderer.js';

const main=readFileSync(new URL('../public/src/main.js',import.meta.url),'utf8');
const menu=main.slice(main.indexOf('function victoryCount('),main.indexOf('function startLevel('));
const drawSelection=main.slice(main.indexOf('function drawSelection('),main.indexOf('function redrawPortraits('));
function openMenu(checkpoint,calm=false){
  const button=()=>({addEventListener(key,fn){this[key]=fn},remove(){},setAttribute(key,v){this[key]=v},focus(){}});
  const heroes=[button(),button(),button()],nodes={};
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},
    {get:(o,k)=>o[k]??((...args)=>{for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n))})});
  const data={config:JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url))),level:null,canvas:{width:960,height:540},walkIn:null,save:{progress:{checkpoint}},heroIds:['bunny','hedgehog','owl'],runToken:0,hud:{},controls:{},bossPanel:{},
    wakeMenu(){},setPhase(){},showOverlay(html){data.html=html},overlay:{querySelectorAll:()=>heroes},createGlade,reduceMotion:calm,
    sharpContext:()=>ctx,$:key=>nodes[key]??=button(),startLevel(...args){data.started=args},startBoss(...args){data.bossStart=args}};
  nodes['#grove']={getBoundingClientRect:()=>({width:1716,height:920,top:0})};
  nodes['.glade .heroes']={getBoundingClientRect:()=>({width:900,top:193.2})};
  runInNewContext(drawSelection+menu+'\nmenu()',data);
  return {data,nodes,heroes,ctx};
}
test('returning to the menu releases the trail canvas and fitScene restores it at DPR 2',()=>{
  const {data,ctx}=openMenu(null);
  const {canvas}=data;
  assert.deepEqual([canvas.width,canvas.height],[960,540]);
  data.level={hero:'bunny'};
  Object.assign(canvas,{width:3456,height:1836,getContext:()=>ctx,
    getBoundingClientRect:()=>({width:1728,height:918})});
  data.menu();
  assert.deepEqual([canvas.width,canvas.height],[1,1]);
  const fit=main.slice(main.indexOf('function sharpContext('),main.indexOf('let glade='));
  runInNewContext(fit+'\nfitScene()', {ctx,canvas,setSceneWidth,devicePixelRatio:2});
  assert.deepEqual([canvas.width,canvas.height],[3456,1836]);
});

for(const calm of [false,true])test('day glade separates selection, difficulty and play, calm='+calm,()=>{
  const {data,nodes,heroes,ctx}=openMenu(null,calm);
  assert.doesNotMatch(data.html,/id="(continue|sky)"/);
  assert.equal(heroes[1]['aria-pressed'],'true');
  for(const i of [2,0,1,0]){
    heroes[i].click();
    data.glade.animation.draw(ctx,.2);
    assert.equal(heroes[i]['aria-pressed'],'true');
  }
  nodes['#medium'].click();
  assert.equal(data.started,undefined);
  nodes['#play'].click();
  assert.deepEqual(data.started,['bunny',false,'medium',1,'stag']);
});
test('each trail starts independently of progress, hero and difficulty selection',()=>{
  for(const trail of [3,2,1]){
    const {data,nodes,heroes}=openMenu(null);
    nodes['#trail-3'].click();
    nodes['#trail-'+trail].click();
    heroes[2].click();
    nodes['#medium'].click();
    assert.equal(data.started,undefined);
    assert.equal(data.save.progress.checkpoint,null);
    assert.equal(nodes['#trail-name'].textContent,[data.config.level,...data.config.trails][trail-1].name);
    for(const n of [1,2,3])assert.equal(nodes['#trail-'+n]['aria-pressed'],String(n===trail));
    nodes['#play'].click();
    assert.deepEqual(data.started,['owl',false,'medium',trail,'stag']);
  }
});
test('glade continues the saved journey independently of the highlighted hero',()=>{
  for(const stage of ['boss','level']){
    const {data,nodes}=openMenu({stage,hero:'owl',levelCleared:true});
    assert.match(data.html,/id="continue"/);
    nodes['#trail-3'].click();
    nodes['#continue'].click();
    assert.deepEqual(stage==='boss'?data.bossStart:data.started,['owl',true]);
  }
});
test('flower follows a 680 ms arc, reselecting does not restart and retargeting is continuous',()=>{
  const {data,heroes,ctx}=openMenu(null);
  const a=data.glade.animation;
  let x;
  function flower(dt){a.draw(ctx,dt);return x}
  // The gold centre identifies the flower independently of viewport scale.
  let last;
  ctx.translate=(u,v)=>{last=[u,v]};
  ctx.fill=()=>{if(ctx.fillStyle==='#ebac50')x=last[0]};
  assert.equal(flower(1),480);
  heroes[0].click();
  assert.equal(flower(.34),350);
  heroes[0].click();
  assert.equal(flower(.34),220);
  heroes[2].click();
  assert.equal(flower(.34),480);
  heroes[0].click();
  assert.equal(flower(0),480);
  assert.equal(flower(.68),220);
});
for(const calm of [false,true])test('menu motion starts enabled and can be toggled, system reduced motion='+calm,()=>{
  const {nodes,data,heroes,ctx}=openMenu(null,calm);
  const a=data.glade.animation;
  const toggle=nodes['#glade-motion'];
  assert.match(data.html,/id="glade-motion" aria-pressed="true"/);
  assert.equal(a.still,false);
  toggle.click();
  assert.equal(a.still,true);
  assert.equal(toggle['aria-pressed'],'false');
  heroes[2].click();a.draw(ctx,.2);
  toggle.click();
  assert.equal(a.still,false);
  assert.equal(toggle['aria-pressed'],'true');
  assert.equal(a.selected,2);
  assert.equal(data.started,undefined);
});

test('forest covers the viewport while each pedestal follows its own button',()=>{
  const {data,nodes}=openMenu(null);
  for(const [w,h] of [[1716,920],[1440,900],[2560,1080],[390,844]]){
    const b=w<=600 && h>w ? .96*w : Math.min(.82*w,1.02*h,900);
    nodes['#grove'].getBoundingClientRect=()=>({width:w,height:h,top:0});
    nodes['.glade .heroes'].getBoundingClientRect=()=>({width:b,top:.21*h});
    const scale=b/780;
    let bounds;
    data.glade.animation.draw=(_ctx,_dt,view)=>{bounds=view};
    data.drawSelection(.016);
    assert.ok(Math.abs(bounds.width*scale-w)<1e-6);
    assert.ok(Math.abs(bounds.height*scale-h)<1e-6);
    assert.ok(Math.abs((374-bounds.top)*scale-.56*h)<1e-6);
    for(const [i,x] of [220,480,740].entries()){
      assert.ok(Math.abs((x-bounds.left)*scale-((w-b)/2+b*(i+.5)/3))<1e-6);
    }
  }
});

test('camera reaches the exact first trail sun position at the end of the walk',()=>{
  for(const [width,height] of [[1716,920],[1440,900],[2560,1080]]){
    const {ctx,data}=openMenu(null);
    const scale=Math.min(width/960,height/540);
    let tx=0,ty=0,sx=1,sy=1,sun;
    ctx.translate=(x,y)=>{tx+=sx*x;ty+=sy*y};
    ctx.scale=(x,y)=>{sx*=x;sy*=y};
    ctx.ellipse=(x,y,r)=>{
      if(ctx.fillStyle==='#fff8d7'&&r===34)sun=[tx+x*sx,ty+y*sy];
    };
    const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
    const level=createLevel('bunny',config);
    data.glade.animation.draw(ctx,0,{left:0,top:0,width,height,entry:{hero:level.hero,progress:1},level,config});
    assert.ok(Math.abs(sun[0]-(width/2+180*scale))<1e-6);
    assert.ok(Math.abs(sun[1]-(height/2-176*scale))<1e-6);
  }
});

test('walk from clearing advances continuously and lands before control passes to the player',()=>{
  let last=trailWalk(0);
  assert.equal(last.camera,-960);
  assert.equal(last.travel,0);
  for(let i=1;i<=180;i++){
    const pose=trailWalk(i/180);
    assert.ok(pose.camera>=last.camera && pose.camera-last.camera<10);
    assert.ok(pose.travel>=last.travel && pose.travel-last.travel<.01);
    last=pose;
  }
  assert.equal(last.camera,0);
  assert.equal(last.travel,1);
  assert.equal(last.flight,1);
});

test('hedgehog walk-in respects the menu toggle and a saved checkpoint',()=>{
  const start=main.slice(main.indexOf('function startLevel('),main.indexOf('function finishWalkIn('));
  for(const [resume,atCheckpoint,still,expected] of [
    [false,false,false,true],[true,false,false,true],[true,true,false,false],[false,false,true,false]
  ]){
    const glade={animation:createGlade(still)};
    const scope={glade,phase:'menu',heroIds:['bunny','hedgehog','owl'],reduceMotion:true,
      save:{progress:{checkpoint:{trail:1,atCheckpoint}}},walkIn:null,runToken:0,visitLadybird,
      config:JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url))),
      createLevel,restoreLevelProgress:l=>{l.checkpointReached=atCheckpoint},
      store(){},resetInput(){},levelProgressSnapshot(){},overlay:{classList:{add(){}}},
      createBossEntry:hero=>({hero}),showTrail(){scope.phase='level'}};
    runInNewContext(start+'\nstartLevel("hedgehog",'+resume+')',scope);
    assert.equal(scope.phase,expected?'walk-in':'level');
    assert.equal(Boolean(scope.level.ladybird),expected);
    if(expected)assert.equal(scope.level.ladybird.age,0);
  }
});

test('all three clearing logs stay opaque as the player steps onto the trail',()=>{
  const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
  for(const hero of ['bunny','hedgehog','owl']){
    const {ctx,data}=openMenu(null);
    const level=createLevel(hero,config);
    const stack=[],logs=[];
    ctx.globalAlpha=1;
    ctx.save=()=>stack.push(ctx.globalAlpha);
    ctx.restore=()=>{ctx.globalAlpha=stack.pop()};
    ctx.roundRect=(_x,y,w,h)=>{
      if(y===371&&w===186&&h===38)logs.push(ctx.globalAlpha);
    };
    data.glade.animation.draw(ctx,0,{left:0,top:0,width:960,height:540,
      entry:{hero,progress:.62},level,config});
    assert.deepEqual(logs,[1,1,1]);
  }
});

test('still menu skips redundant draws and repaints on selection, density or motion changes',()=>{
  const {data,nodes,heroes}=openMenu(null);
  let draws=0;
  data.glade.animation.draw=()=>draws++;
  nodes['#glade-motion'].click();
  data.drawSelection(.016);
  data.drawSelection(.016);
  assert.equal(draws,1);
  heroes[0].click();
  data.drawSelection(.016);
  assert.equal(draws,2);
  data.devicePixelRatio=2;
  data.drawSelection(.016);
  assert.equal(draws,3);
  nodes['#glade-motion'].click();
  data.drawSelection(.016);
  data.drawSelection(.016);
  assert.equal(draws,5);
});

test('soil marks travel with the clearing and stay in place when control begins',()=>{
  const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
  const {ctx,data}=openMenu(null);
  const level=createLevel('hedgehog',config);
  const marks=[];
  ctx.ellipse=(x,y,rx,ry)=>{
    if(ctx.fillStyle==='#719c6066'&&rx===5&&ry===2.4)marks.push([x,y]);
  };
  const view={left:0,top:0,width:960,height:540};
  const frame=progress=>{
    marks.length=0;
    const entry=progress==null?null:{hero:level.hero,progress};
    data.glade.animation.draw(ctx,0,entry?{...view,entry,level,config}:view);
    return marks.slice();
  };
  const clearing=frame(null);
  assert.ok(clearing.some(([x])=>x<0));
  assert.deepEqual(frame(0),clearing);
  const moving=frame(.66);
  assert.ok(moving.some(([x])=>x<0)&&moving.some(([x])=>x>0));
  const visible=points=>points.filter(([x])=>x>=0&&x<960);
  const last=visible(frame(1));
  assert.ok(last.length>30);
  marks.length=0;
  drawLevel(ctx,level,config,0);
  assert.deepEqual(visible(marks),last);
});

test('walk-in soil covers the window below the playfield until the bars close',()=>{
  const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
  const level=createLevel('hedgehog',config);
  for(const [width,height] of [[1716,920],[1440,970],[860,910],[390,844]]){
    const {ctx,data}=openMenu(null);
    const stack=[];
    let y=0,scale=1,bottom;
    ctx.save=()=>stack.push([y,scale]);
    ctx.restore=()=>{[y,scale]=stack.pop()};
    ctx.translate=(_,dy)=>{y+=scale*dy};
    ctx.scale=(_,sy)=>{scale*=sy};
    ctx.fillRect=(_x,top,w,h)=>{
      if(ctx.fillStyle==='#243f39'&&w>=960)bottom=y+(top+h)*scale;
    };
    for(const progress of [0,.45,.6,.77,.94,1]){
      bottom=0;
      data.glade.animation.draw(ctx,0,{width,height,left:480-width/2,top:374-.56*height,
        entry:{hero:level.hero,progress},level,config});
      assert.ok(bottom>=height-1e-6,`${width}×${height} at ${progress}`);
    }
  }
});

test('resizing a wide trail extends sky and ground while preserving player scale',()=>{
  const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
  const level=createLevel('hedgehog',config);
  const {ctx}=openMenu(null);
  const fit=main.slice(main.indexOf('function sharpContext('),main.indexOf('let glade='));
  let rect,offset,scale,sky,ground;
  const canvas={getBoundingClientRect:()=>rect,getContext:()=>ctx};
  ctx.setTransform=(x,b,c,y)=>{scale=x;assert.ok(Math.abs(x-y)<.002)};
  ctx.translate=x=>{if(offset===undefined)offset=x};
  ctx.fillRect=(x,y,w,h)=>{if(y===0&&h===540&&!sky)sky=[x,x+w]};
  ctx.moveTo=(x,y)=>{if(y===level.map.ground)ground=Math.min(ground,x)};
  for(const [width,height] of [[1716,915],[2560,1080],[960,540],[800,900]]){
    rect={width,height};offset=sky=undefined;ground=Infinity;
    runInNewContext(fit+'\nfitScene()', {ctx,canvas,setSceneWidth,devicePixelRatio:2});
    const margin=Math.max(0,270*width/height-480);
    assert.ok(Math.abs(offset-margin)<.001);
    assert.ok(Math.abs(scale-Math.min(width/960,height/540)*2)<.002);
    drawLevel(ctx,level,config,1);
    assert.ok(sky[0]<=-margin&&sky[1]>=960+margin);
    assert.ok(ground<=-margin);
  }
});

test('victory and defeat backgrounds span the entire wide viewport',()=>{
  const {ctx}=openMenu(null);
  for(const width of [2200*540/915,1716*540/915,960]){
    setSceneWidth(ctx,width);
    const left=(960-width)/2;
    const fills=[];
    ctx.fillRect=(...args)=>fills.push(args);
    drawMenu(ctx,1,true);
    for(const y of [0,446]){
      assert.ok(fills.some(([x,top,w,h])=>top===y&&x<=left&&w>=width&&top+h>=540));
    }
  }
});

test('walk-in carries only held movement keys through normal and skipped starts',()=>{
  const section=(from,to)=>main.slice(main.indexOf(from),main.indexOf(to,main.indexOf(from)));
  const source=section('const directionKeys=', 'function store(')+
    section('function finishWalkIn(', 'function showTrail(')+
    section('const keyControls=',"document.querySelectorAll('[data-control]')");
  for(const end of ['normal','Escape','pointerdown','release','blur','hidden']){
    const events={},input={heldSince:{}},pressed=new Set();
    const listen=(k,f)=>{events[k]=f};
    const scope={phone:false,input,level:{difficulty:'easy'},walkIn:{elapsed:1},phase:'walk-in',paused:false,
      overlay:{classList:{remove(){}}},document:{hidden:true,addEventListener:listen},addEventListener:listen,
      feedbackKeys:['left','right','jump'],holdAction:k=>pressed.add(k),pressFeedback:k=>pressed.delete(k),
      showTrail(){scope.phase='level';scope.resetInput()}};
    runInNewContext(source,scope);
    const send=(code,type='keydown')=>events[type]({code,repeat:false,preventDefault(){}});
    for(const key of ['Space','KeyJ','KeyK','ArrowRight'])send(key);
    assert.ok(!input.right);
    if(end==='release')send('ArrowRight','keyup');
    if(end==='blur')events.blur();
    if(end==='hidden')events.visibilitychange();
    if(end==='Escape')send('Escape');
    else if(end==='pointerdown')events.pointerdown();
    else scope.finishWalkIn();
    const moving=['normal','Escape','pointerdown'].includes(end);
    assert.equal(input.right,moving,end);
    assert.equal(pressed.has('right'),moving,end);
    assert.equal(input.attack,false);
    send('ArrowRight','keyup');
    assert.equal(input.right,false);
    send('ArrowLeft');send('KeyA');send('ArrowLeft','keyup');
    assert.equal(input.left,true);
    send('KeyA','keyup');
    assert.equal(input.left,false);
  }
});

test('selection passes reduced motion and keeps the independent firefly clock',()=>{
  for(const calm of [true,false]){
    const {data}=openMenu(null,calm);
    let frame;
    data.glade.animation.draw=(_c,_dt,view)=>{frame=view};
    data.drawSelection(.016,3.75);
    assert.equal(frame.reduceMotion,calm);
    assert.equal(frame.worldTime,3.75);
  }
});

test('both sides of the wreath reuse six leaf lights until pixel density changes',()=>{
  const {ctx,data}=openMenu(null);
  let density=2,created=0,hits=0;
  const tiles=new Set();
  ctx.canvas={ownerDocument:{createElement(){
    const tile={getContext:()=>new Proxy({},{get:()=>()=>{}})};
    tiles.add(tile);created++;
    return tile;
  }}};
  ctx.getTransform=()=>({a:density,b:0});
  ctx.drawImage=tile=>{if(tiles.has(tile)&&tile.width<150)hits++};
  const animation=data.glade.animation;
  animation.draw(ctx,1.1);
  const initial=created;
  hits=0;
  animation.draw(ctx,.016);
  assert.equal(created,initial);
  assert.equal(hits,12);
  density=1.5;
  animation.draw(ctx,.016);
  assert.equal(created,initial+6);
});

test('only an inactive animated menu throttles painting, and input wakes it immediately',()=>{
  const listeners={};
  let now=0,painted=0;
  const addEventListener=(name,fn)=>{listeners[name]=fn};
  const data={phone:false,waitingForLandscape:false,addEventListener,document:{addEventListener},performance:{now:()=>now},
    phase:'menu',glade:{animation:{still:false}},walkIn:null,paused:false,
    lastFrame:0,time:0,drawSelection(){painted++},requestAnimationFrame(){}};
  const loop=main.slice(main.indexOf('let idleSince='),main.indexOf('async function initialize'));
  runInNewContext(loop,data);
  for(const hz of [60,120]){
    const run=frames=>{
      painted=0;
      for(let i=0;i<frames;i++)data.frame(now+=1000/hz);
      return painted;
    };
    data.wakeMenu();
    assert.equal(run(hz*2),hz*2);
    run(hz);
    assert.equal(run(hz),30);
    for(const event of ['pointerdown','pointermove','keydown','resize','visibilitychange','focus']){
      listeners[event]();
      assert.equal(run(hz),hz);
      run(hz*2);
    }
    data.glade.animation.still=true;
    assert.equal(run(hz),hz);
    data.glade.animation.still=false;
  }
});

test('portrait suspends drawing and releases input without changing manual pause',()=>{
  const game={},portrait={matches:true};
  let scheduled=0,resets=0;
  const data={phone:true,portrait,paused:true,phase:'level',glade:null,
    $:()=>game,addEventListener(){},document:{addEventListener(){}},
    performance:{now:()=>123},requestAnimationFrame:()=>scheduled++,resetInput:()=>resets++};
  runInNewContext(main.slice(main.indexOf('let waitingForLandscape='),main.indexOf('async function initialize')),data);
  data.turnPhone();
  data.frame(99);
  assert.equal(game.inert,true);
  assert.equal(scheduled,0);
  assert.equal(resets,1);
  portrait.matches=false;
  data.turnPhone();
  assert.equal(game.inert,false);
  assert.equal(data.paused,true);
  assert.equal(data.lastFrame,123);
  assert.equal(scheduled,1);
  data.turnPhone();
  assert.equal(scheduled,1);
});

test('phone lift settles before the passage and desktop keeps the original floor',()=>{
  const data={level:{map:{goal:2670},x:100},phone:true,innerHeight:390,
    clamp:(n,a,b)=>Math.max(a,Math.min(n,b))};
  runInNewContext(main.slice(main.indexOf('function trailLift('),main.indexOf('function fitScene(')),data);
  assert.equal(data.trailLift(),35);
  data.level.x=1930;
  assert.equal(data.trailLift(),17.5);
  data.level.x=2180;
  assert.equal(data.trailLift(),0);
  assert.equal(data.trailLift({map:{goal:2670},x:100}),35);
  data.phone=false;
  data.level.x=100;
  assert.equal(data.trailLift(),0);
});
