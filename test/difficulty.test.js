import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,jump,PLAYER_HEIGHT} from '../public/src/platform.js';
import {levelProgressSnapshot,loseLife} from '../public/src/progress.js';
import {loadSave,saveProgress} from '../public/src/storage.js';
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const id of Object.keys(config.heroes)){
  test(id+' keeps normal health on easy and jumps higher than medium',()=>{
    const easy=createLevel(id,config),medium=createLevel(id,config,'medium');
    assert.equal(easy.hp,config.heroes[id].health);
    assert.ok(medium.hp<easy.hp);
    medium.snakes.forEach((s,i)=>assert.ok(s.hp>easy.snakes[i].hp&&s.hp===s.maxHp));
    for(const level of [easy,medium]){jump(level);stepLevel(level,{},1/60,config);}
    assert.ok(easy.vy<medium.vy);
    assert.equal(medium.vy,-config.heroes[id].jump+1450/60);
  });
}
test('only easy rescues a landing just short of a platform',()=>{
  const [x,y]=config.level.platforms[0];
  for(const mode of ['easy','medium']){
    const level=createLevel('owl',config,mode);
    Object.assign(level,{x:x-38-8,y:y-PLAYER_HEIGHT-1,vy:180,grounded:false,snakes:[]});
    stepLevel(level,{},1/60,config);
    assert.equal(level.grounded,mode==='easy');
    if(level.grounded)assert.ok(level.x+38>x);
  }
});
test('medium survives a lost life and save reload on the trail and at the boss',()=>{
  let raw;
  const storage={getItem:()=>raw,setItem:(_,s)=>{raw=s}};
  for(const stage of ['level','boss']){
    const checkpoint=loseLife({...levelProgressSnapshot(createLevel('owl',config,'medium'),3),stage});
    saveProgress({version:1,progress:{checkpoint}},storage);
    assert.equal(loadSave(storage).progress.checkpoint.difficulty,'medium');
  }
});
test('Easy logs leave the designed variable gaps while medium keeps the original map',()=>{
  const base=structuredClone(config.level.platforms);
  const easy=createLevel('bunny',config);
  assert.deepEqual(createLevel('bunny',config,'medium').platforms,base);
  easy.platforms.forEach(([x,y,w],i)=>{
    assert.equal(y,base[i][1]);
    if(i+1<base.length)assert.ok(easy.platforms[i+1][0]-x-w===[79,55,47,61,74,47,65][i]);
  });
});
for(const hero of Object.keys(config.heroes)){
  test(hero+' can jump both ways across every easy gap',()=>{
    for(const dir of [-1,1])for(let i=0;i<config.level.platforms.length;i++){
      const level=createLevel(hero,config);
      const dest=level.platforms[i+dir];
      if(!dest)continue;
      const [x,y,w]=level.platforms[i];
      Object.assign(level,{snakes:[],x:(dir>0?x+w-45:x+45)-19,y:y-PLAYER_HEIGHT});
      jump(level);
      for(let f=0;f<120;f++){
        stepLevel(level,{left:dir<0,right:dir>0},1/60,config);
        if(level.grounded)break;
      }
      assert.equal(level.y+PLAYER_HEIGHT,dest[1]);
      assert.ok(level.x+19>=dest[0]&&level.x+19<=dest[0]+dest[2]);
    }
  });
}
