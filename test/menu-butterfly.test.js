import test from 'node:test';
import assert from 'node:assert/strict';
import {drawMenu} from '../public/src/renderer.js';

function sample(seconds,calm){
  const roots=[];
  let meadow=false,flowerY,baseY,position;
  const ctx=new Proxy({
    createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
    translate(x,y){
      if(x===139 && y===432){meadow=true;baseY=y;}
      else if(meadow && y>=0 && Math.abs(x)===44)flowerY=y;
      else if(meadow && y<0 && !position)position=[Math.round(x),Math.round(y)];
    },
    moveTo(x,y){if(meadow && Math.abs(x)===6)roots.push(baseY+flowerY+y);}
  },{get:(obj,key)=>obj[key]??(()=>{})});
  drawMenu(ctx,seconds,calm);
  assert.deepEqual(roots,[447,447]);
  return position;
}
for(const calm of [false,true])test('menu butterfly rests six seconds at either flower, calm='+calm,()=>{
  assert.deepEqual(sample(0,calm),[-44,-30]);
  assert.ok(sample(.4,calm)[1]<-30);
  for(const t of [4.5,6,9,10.49,10.5])assert.deepEqual(sample(t,calm),[44,-30]);
  assert.ok(sample(10.9,calm)[1]<-30);
  for(const t of [15,18,20.99,21])assert.deepEqual(sample(t,calm),[-44,-30]);
});
