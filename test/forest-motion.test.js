import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel} from '../public/src/platform.js';
import {drawLevel} from '../public/src/renderer.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
function visitorDrawing(place,progress,camera=0){
  const level=createLevel('bunny',config);
  const spot=level.visits.find(s=>s.place===place);
  level.visits=[spot];level.camera=camera;
  if(place==='flowers')Object.assign(spot,{guest:'butterfly',duration:4});
  spot.age=spot.duration*progress;
  // Freeze everything but visit age, as in the reduced-motion render path.
  const calls=[];
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{
    get(target,key){return target[key]??((...args)=>{if(['translate','rotate','scale'].includes(key))calls.push([key,...args]);});}
  });
  drawLevel(ctx,level,config,0);
  return calls;
}
for(const place of ['sky','fern','flowers']){
  test(place+' uses visit age even when the background clock is zero',()=>{
    assert.notDeepEqual(visitorDrawing(place,.4),visitorDrawing(place,.8));
    const a=visitorDrawing(place,.8,0),b=visitorDrawing(place,.8,150);
    const anchor=a.findIndex(([op,x,y])=>op==='translate'&&y===config.level.ground);
    assert.ok(anchor>=0);
    assert.deepEqual(a.slice(anchor),b.slice(anchor));
  });
}
test('both birds pass behind the leaves of each roost on arrival and departure',()=>{
  const level=createLevel('bunny',config);
  const spot=level.visits.find(s=>s.place==='sky');
  level.visits=[spot];
  const fills=[];
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    fill(){fills.push(this.fillStyle)}
  },{get:(target,key)=>target[key]??(()=>{})});
  for(const [roost,green] of ['#628e71','#749775','#548775','#799c72','#6a9572'].entries()){
    for(const [guest,ink] of [['owl','#385e5b'],['bird','#426962']])for(const face of [-1,1])for(const age of [.01,9.99]){
      Object.assign(spot,{roost,guest,face,age,duration:10});
      fills.length=0;
      drawLevel(ctx,level,config,1,{hideHero:true});
      const bird=fills.lastIndexOf(ink);
      assert.ok(bird>=0&&fills.lastIndexOf(green)>bird);
    }
  }
});
