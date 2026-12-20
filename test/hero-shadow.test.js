import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,jump,stepLevel} from '../public/src/platform.js';
import {heroSupport} from '../public/src/renderer.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const type of ['bunny','owl','hedgehog'])test(type+' shadow stays on the launch surface',()=>{
  for(const log of [false,true]){
    const l=createLevel(type,config);
    const [a,y,w]=log?l.platforms[0]:[100,l.map.ground,38];
    l.x=a+w/2-19;l.y=y-53;l.snakes=[];
    jump(l);
    for(let i=0;i<60;i++){
      stepLevel(l,{},1/60,config);
      const s=heroSupport(l.map,l.platforms,l.x+19,l.y+53,l.grounded);
      assert.equal(s.y,y);
      if(i===24)assert.ok(s.height>80);
    }
  }
});
test('clip at logs, ignore overhead logs and water, follow slopes',()=>{
 const {map,platforms}=createLevel('bunny',config,'easy',2);
 const [x,y,w]=platforms[0];
 assert.equal(heroSupport(map,platforms,x+w+4,y,true).right,x+w);
 assert.ok(heroSupport(map,platforms,x+10,y+20,false).y>y);
 assert.equal(heroSupport(map,platforms,1945,250,false),null);
 assert.ok(heroSupport(map,platforms,275,350,false).slope<0);
});
