import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,jump,stepLevel,PLAYER_HEIGHT,PLAYER_WIDTH,terrainY} from '../public/src/platform.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const hero of Object.keys(config.heroes)) for(const difficulty of ['easy','medium']){
  test(hero+' '+difficulty+' landing on a log leaves seed heads below still',()=>{
    const l=createLevel(hero,config,difficulty);
    l.snakes=[];
    const [x,top,w]=l.platforms.at(-2);
    const center=x+w-35;
    l.x=center-PLAYER_WIDTH/2;
    l.y=top-PLAYER_HEIGHT;
    for(const [i,p] of l.dandelions.entries())p.x=center+(i?26:-12);
    jump(l);
    let peak=0;
    for(let i=0;i<120;i++){
      stepLevel(l,{},1/60,config);
      for(const p of l.dandelions){
        peak=Math.max(peak,Math.abs(p.bend));
        assert.equal(p.release,null);
      }
    }
    assert.equal(l.motion.landing.y,top);
    assert.equal(peak,0);
    // Drop beside a seed head, within the landing puff but outside touch range.
    l.x=l.dandelions[0].x-46-PLAYER_WIDTH/2;
    l.y=terrainY(l.map,l.x+PLAYER_WIDTH/2)-PLAYER_HEIGHT-24;
    l.grounded=false;
    for(let i=0;i<20;i++)stepLevel(l,{},1/60,config);
    assert.ok(Math.abs(l.dandelions[0].bend)>.01);
    assert.equal(l.dandelions[0].release,null);
  });
}
