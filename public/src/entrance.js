export const arenaGround=323;
const entryHeroes = ['bunny', 'hedgehog', 'owl'];

// A transition contains no combat state: reloading can replay the entrance
// without resetting HP, spent turns, super charge or the next boss response.
export function createBossEntry(hero, duration = 3.6) {
  if (!entryHeroes.includes(hero)) throw new RangeError('Unknown entrance hero');
  if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Invalid entrance duration');
  return {hero, progress:0, elapsed:0, duration, completed:false};
}

export function advanceBossEntry(entry, dt, paused = false) {
  if (!entry || entry.completed || paused || !Number.isFinite(dt) || dt <= 0) {
    return {entry, done:false};
  }
  const elapsed = Math.min(entry.duration, entry.elapsed + dt);
  const progress = elapsed / entry.duration;
  const done = progress >= 1;
  return {entry:{...entry, elapsed, progress, completed:done}, done};
}

const entranceUnit=v=>Math.max(0,Math.min(1,v));
const entranceEase=v=>{const p=entranceUnit(v);return p*p*(3-2*p);};
const entranceMix=(a,b,p)=>a+(b-a)*p;

// The encounter is physically further along the same path. Rendering and tests
// share these world positions, so no frame can teleport to another backdrop.
export function bossPathView(entry,level,map){
  const p=entranceUnit(entry?.progress??1),travel=entranceEase(p);
  const finalCamera=map.goal+360;
  const cameraX=entranceMix(level.camera,finalCamera,travel),cameraY=(map.ground-arenaGround)*travel;
  const ground=map.ground,heroes={};
  for(const [index,hero] of ['bunny','hedgehog','owl'].entries()){
    const targetX=finalCamera+150+index*135;
    let worldX,worldY=ground,scale=hero==='owl'?1.1:1,alpha=1;
    if(hero===entry?.hero){
      worldX=entranceMix(level.x+19,targetX,travel);
      worldY=entranceMix(level.y+53,ground,travel)-Math.abs(Math.sin(p*Math.PI*8))*3*Math.sin(p*Math.PI);
      scale=entranceMix(.82,scale,travel);
    }else{
      const arrive=entranceEase((p-.12)/.83);
      if(hero==='owl'){
        worldX=entranceMix(finalCamera+1040,targetX,arrive);
        worldY=entranceMix(-80,ground,arrive)-Math.sin(arrive*Math.PI)*45;
      }else if(hero==='hedgehog'){
        const emerge=entranceEase((p-.35)/.6);
        worldX=entranceMix(finalCamera+190,targetX,emerge);alpha=entranceUnit((p-.35)/.2);
      }else{
        worldX=entranceMix(level.camera-100,targetX,arrive);
        worldY-=Math.abs(Math.sin(arrive*Math.PI*4))*65*(1-arrive);
      }
    }
    heroes[hero]={x:worldX-cameraX,y:worldY-cameraY,worldX,worldY,scale,alpha};
  }
  return {cameraX,cameraY,finalCamera,worldWidth:finalCamera+1100,
    bossOffsetX:finalCamera-cameraX,bossOffsetY:ground-cameraY-arenaGround,heroes};
}
