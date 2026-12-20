import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel} from '../public/src/platform.js';
import {createBoss} from '../public/src/combat.js';
import {drawBoss} from '../public/src/renderer.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const [stage,color,crown] of [[1,'#6a9c62',.06],[2,'#768abd',.15],[3,'#479487',-.04]]){
  test('Trail '+stage+' keeps its king and drops its own crown',()=>{
    const level=createLevel('bunny',config,'easy',stage);
    level.camera=level.map.width-960;level.snakes=[];
    const boss=createBoss(config.boss);
    for(const heavy of [false,true])for(const progress of [null,.27,.87]){
      const colors=new Set(),positions=[],angles=[];
      let depth=0;
      const ctx=new Proxy({
        createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),
        save(){depth++},restore(){depth--},
        translate(x,y){positions.push([x,y])},rotate(angle){angles.push(angle)},
        fill(){colors.add(this.fillStyle)}
      },{get:(target,key)=>target[key]??(()=>{})});
      boss.heavy=heavy;
      const animation=progress===null?null:{actor:'boss',action:'flee',progress,heavy};
      drawBoss(ctx,boss,0,'',0,animation,null,{level,config});
      assert.equal(depth,0);
      assert.ok(colors.has(heavy?'#cc6663':color));
      assert.ok(colors.has('#efbb58'));
      if(progress===null)assert.ok(angles.includes(crown+(heavy?-.1:0)));
      if(progress===.87)assert.ok(positions.some(([x,y])=>x===565&&Math.abs(y-321)<.01));
    }
  });
}
