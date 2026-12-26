import {terrainY,PLAYER_HEIGHT,FLOWER_IDS} from './platform.js';
export function newCheckpoint(hero) {
  return {stage:'level',hero,lives:3,atCheckpoint:false,collected:0,defeated:0};
}
export function loseLife(checkpoint) {
  const lives=Math.max(0,Math.min(3,Number(checkpoint?.lives)||0)-1);
  return lives>0?{...checkpoint,lives,boss:undefined}:null;
}

export function levelProgressSnapshot(level,lives){
  return {stage:'level',...(level.passage!=='stag'?{passage:level.passage}:{}),trail:level.stage,flowerId:level.flowerId,difficulty:level.difficulty,hero:level.hero,lives,atCheckpoint:level.checkpointReached,second:level.stage===3&&level.checkpoint===level.map.second,
    defeatedIds:level.snakes.filter(snake=>snake.hp<=0).map(snake=>snake.id),
    collectedIds:level.berries.filter(berry=>berry.taken).map(berry=>berry.id??`${berry.x}:${berry.y}`)};
}
export function restoreLevelProgress(level,checkpoint,map){
  const defeated=new Set(Array.isArray(checkpoint?.defeatedIds)?checkpoint.defeatedIds:[]);
  // Old saves only suppress the corresponding moved enemy, never a new neighbour.
  for(const [oldId,id] of Object.entries(map.previousSnakeIds||{})){
    if(defeated.has(oldId))defeated.add(id);
  }
  const collected=new Set(Array.isArray(checkpoint?.collectedIds)?checkpoint.collectedIds:[]);
  for(const snake of level.snakes)if(defeated.has(snake.id))snake.hp=0;
  for(const berry of level.berries)berry.taken=collected.has(berry.id??`${berry.x}:${berry.y}`);
  level.defeated=level.snakes.filter(snake=>snake.hp<=0).length;
  level.collected=level.berries.filter(berry=>berry.taken).length;
  if(FLOWER_IDS.includes(checkpoint?.flowerId))level.flowerId=checkpoint.flowerId;
  level.flowerStart=null;
  level.checkpointReached=Boolean(checkpoint?.atCheckpoint);
  const marker=map.second&&checkpoint.second?map.second:map.checkpoint;
  level.checkpoint=level.checkpointReached?marker:100;
  level.x=level.checkpoint;
  level.y=terrainY(level.map||map,level.x+19)-PLAYER_HEIGHT;
  level.camera=Math.max(0,Math.min(map.width-960,level.x-280));
  return level;
}
