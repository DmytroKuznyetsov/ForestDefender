import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel,stepLevel,terrainY,meadowLayout} from '../public/src/platform.js';
import {levelProgressSnapshot,restoreLevelProgress,loseLife} from '../public/src/progress.js';
import {saveProgress,loadSave} from '../public/src/storage.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const mode of ['easy','medium']){
  test('both lamps survive a reload and life loss on '+mode,()=>{
    const spawn=()=>createLevel('owl',config,mode,3,7,'oak');
    const l=spawn();
    l.snakes[1].hp=0;l.berries[4].taken=true;
    for(const x of [1450,2590]){
      l.x=x-19;l.y=terrainY(l.map,x)-53;
      stepLevel(l,{},1/60,config);
      assert.equal(l.checkpoint,x);
      let raw;
      const store={setItem:(_,s)=>raw=s,getItem:()=>raw};
      saveProgress({progress:{checkpoint:levelProgressSnapshot(l,3)}},store);
      const cp=loseLife(loadSave(store).progress.checkpoint);
      const next=spawn();
      restoreLevelProgress(next,cp,next.map);
      assert.deepEqual([next.x,next.camera,next.y+53,cp.lives],[x,x-280,terrainY(next.map,x+19),2]);
      assert.equal(next.snakes[1].hp,0);
      assert.ok(next.snakes[0].hp>0&&next.berries[4].taken);
      assert.equal(next.flowerId,7);
    }
  });
  test('third trail meadow, missing first ground snake and landing log on '+mode,()=>{
    const l=createLevel('bunny',config,mode,3);
    const patch=l.visits.filter(v=>v.place==='daisies');
    assert.equal(patch.length,1);
    stepLevel(l,{},1/60,config);
    assert.equal(patch[0].flight.to,2);
    const layout=meadowLayout(l);
    assert.equal(layout.length,6);
    assert.equal(layout[5][0],275);
    assert.equal(l.platforms.at(-1)[1],316);
    assert.ok(l.snakes.every(s=>!s.onTrail||s.x>500));
  });
}
test('legacy saves map each shifted snake to only its counterpart',()=>{
  for(const [stage,oldId,id] of [[1,'yellow:ground:790','yellow:ground:1000'],[2,'purple:ground:2510','purple:ground:3340'],[3,'purple:ground:2540','purple:ground:3540'],[3,'green:6:2247','green:ground:2370']]){
    const l=createLevel('owl',config,'easy',stage);
    restoreLevelProgress(l,{atCheckpoint:true,defeatedIds:[oldId]},l.map);
    assert.deepEqual(levelProgressSnapshot(l,2).defeatedIds,[id]);
  }
});

test('both grass strokes end at each bank and skip the pit floor',async()=>{
  const {drawLevel}=await import('../public/src/renderer.js');
  for(const stage of [2,3]){
    const level=createLevel('owl',config,'easy',stage);
    const gradient=()=>({addColorStop(){}});
    const strokes=new Map();
    let runs;
    const c=new Proxy({
      createLinearGradient:gradient,createRadialGradient:gradient,
      beginPath(){runs=[];},
      moveTo(x){runs.push([x]);},
      lineTo(x){runs.at(-1)?.push(x);},
      stroke(){
        if(this.strokeStyle==='#719c60'&&this.lineWidth===17||
           this.strokeStyle==='#c7da83'&&this.lineWidth===5)strokes.set(this.lineWidth,runs);
      }
    },{get:(target,key)=>target[key]??(()=>{})});
    drawLevel(c,level,config,1);
    for(const thickness of [17,5]){
      const segments=strokes.get(thickness);
      assert.equal(segments.length,level.map.pits.length+1);
      for(const [i,[a,b]] of level.map.pits.entries()){
        assert.equal(segments[i].at(-1),a-.01);
        assert.equal(segments[i+1][0],b+.01);
      }
    }
  }
});

for(const hero of ['hedgehog','bunny','owl']){
  test('terrace butterfly completes its escape while '+hero+' stays beside the daisy',()=>{
    for(const hz of [30,60,120]){
      const l=createLevel(hero,config,'easy',3);
      l.snakes=[];
      l.x=840-19;l.y=terrainY(l.map,840)-53;
      const patch=l.visits.find(v=>v.place==='daisies');
      const tick=(attack=false)=>stepLevel(l,{attack},1/hz,config);
      tick(true);
      for(let i=0;i<hz/2;i++)tick();
      const f=patch.flight,target=f.to;
      assert.ok(target===0||target===1);
      for(let i=0;i<3*hz&&f.age<f.len;i++){
        const beat=f.pose.beat;
        tick();
        assert.equal(f.to,target);
        assert.ok(f.pose.beat>beat);
      }
      assert.ok(f.len>0&&f.age>=f.len);
      assert.equal(f.pose.air,0);
      // A new approach must still start another escape.
      l.x=f.pose.x-19;l.y=terrainY(l.map,l.x+19)-53;
      tick();
      assert.notEqual(f.to,target);
    }
  });
}

for(const stage of [1,2,3]){
  test('each butterfly lands on every free daisy on trail '+stage,()=>{
    const l=createLevel('hedgehog',config,'easy',stage);
    l.snakes=[];
    const total=[0,5,4,6][stage];
    const birds=l.visits.filter(v=>v.place==='flowers'||v.place==='daisies');
    const seen=birds.map(()=>new Set());
    l.x=stage===3?1100:1200;
    l.y=terrainY(l.map,l.x+19)-53;
    for(let i=0;i<30*180;i++){
      stepLevel(l,{},1/30,config);
      if(!birds.every(v=>v.flight))continue;
      assert.equal(new Set(birds.map(v=>v.flight.to)).size,birds.length);
      birds.forEach(({flight:f},j)=>{
        if(f.len&&f.age>=f.len){
          const layout=stage===3?meadowLayout(l):l.meadows.perches;
          assert.ok(Math.abs(layout[f.to][0]-f.pose.x)<8);
          seen[j].add(f.to);
        }
      });
      if(seen.every(set=>set.size===total))break;
    }
    assert.equal(birds.length,stage===3?1:2);
    for(const set of seen)assert.equal(set.size,total);
  });
}

for(const stage of [1,2,3]){
  test('purple snake pursues past its patrol and lands a spit on trail '+stage,()=>{
    for(const mode of ['easy','medium'])for(const hero of Object.keys(config.heroes)){
      const l=createLevel(hero,config,mode,stage);
      const n=l.snakes.find(s=>s.kind==='purple');
      l.snakes=[n];
      const center=n.x-250;
      l.x=center-19;l.y=terrainY(l.map,center)-53;
      let fired=false;
      for(let i=0;i<240&&l.hp===l.maxHp;i++){
        stepLevel(l,{},1/60,config);
        if(l.enemyProjectiles.length)fired=true;
        assert.ok(n.x>=n.surfaceLeft+26&&n.x<=n.surfaceRight-26);
      }
      assert.ok(fired&&l.hp<l.maxHp);
      const gap=n.x-center;
      if(stage===2)assert.ok(gap>=65&&gap<123);
      else assert.equal(gap,123);
    }
  });
}

for(const [stage,spawn,center] of [[1,1000,1130],[1,1680,1920],[1,2280,2020],[1,2280,2460],[3,760,920]]){
  test('yellow snake '+spawn+' pursues to '+center+' and returns to patrol',()=>{
    for(const mode of ['easy','medium'])for(const hero of Object.keys(config.heroes)){
      const l=createLevel(hero,config,mode,stage);
      const n=l.snakes.find(s=>s.id==='yellow:ground:'+spawn);
      l.snakes=[n];l.berries=[];
      l.x=center-19;l.y=terrainY(l.map,center)-53;
      for(let i=0;i<300&&l.hp===l.maxHp;i++)stepLevel(l,{},1/60,config);
      assert.ok(l.hp<l.maxHp);
      assert.equal(n.state,'chase');
      l.x=100;l.y=terrainY(l.map,119)-53;
      for(let i=0;i<600;i++){
        const prev=n.x;
        stepLevel(l,{},1/60,config);
        assert.ok(Math.abs(n.x-prev)<=n.stats.speed/60+1e-6);
        assert.ok(n.x>=n.surfaceLeft+26&&n.x<=n.surfaceRight-26);
      }
      assert.equal(n.state,'patrol');
      assert.ok(n.x>=(n.patrolLeft??n.surfaceLeft)+26&&n.x<=(n.patrolRight??n.surfaceRight)-26);
    }
  });
}
