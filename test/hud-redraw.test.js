import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrailHud} from '../public/src/renderer.js';
import {actionTimes} from '../public/src/platform.js';

test('trail HUD redraws changing canvases through the final animation frame, then rests',t=>{
  const elements=new Map();
  function element(){
    const node={
      dataset:{},children:[],clears:0,attributes:new Map(),
      append(child){this.children.push(child)},replaceChildren(child){this.children=[child]},
      setAttribute(k,v){this.attributes.set(k,v)},getAttribute(k){return this.attributes.get(k)},
      toggleAttribute(k,v){this.attributes.set(k,v)},blur(){}
    };
    const ctx=new Proxy({
      clearRect(){node.clears++},measureText(){return {width:12}},
      createLinearGradient(){return {addColorStop(){}}},createRadialGradient(){return {addColorStop(){}}}
    },{get:(obj,key)=>obj[key]??(()=>{})});
    node.getContext=()=>ctx;
    return node;
  }
  const $=key=>{
    if(!elements.has(key))elements.set(key,element());
    return elements.get(key);
  };
  globalThis.document={createElement:element,querySelector:$};
  globalThis.Path2D=class {};
  t.after(()=>{delete globalThis.document;delete globalThis.Path2D});
  const draw=createTrailHud({$,input:{heldSince:{}},names:{owl:'Сова'},reduceMotion:false,
    actionTimes,readHudChoice:()=>7,saveHudChoice(){}});
  const level={hero:'owl',difficulty:'medium',map:{name:'Ліс'},hp:80,maxHp:80,
    charge:0,snakes:[{hp:30}],cooldown:0,elapsed:0};
  const attack=$('[data-control="attack"]'),jump=$('[data-control="jump"]');
  const canvases=[$('#vital'),$('#power'),$('#countArt'),attack.children[0],jump.children[0]];
  const counts=()=>canvases.map(c=>c.clears);
  const tick=()=>{level.elapsed+=1/60;draw(1/60,level.elapsed,level,3)};
  // The walk-in prepares one part per frame without advancing simulation.
  draw(0,.08,level,3,'jump');
  assert.deepEqual(counts(),[0,0,0,0,1]);
  draw(0,.16,level,3,'attack');
  assert.deepEqual(counts(),[0,0,0,1,1]);
  draw(0,.24,level,3,'status');
  assert.deepEqual(counts(),[1,1,1,1,1]);
  tick();tick();
  assert.deepEqual(counts(),[1,1,1,1,1]);
  level.attackAt=level.elapsed;
  tick();
  assert.equal(attack.getAttribute('data-down'),true);
  assert.deepEqual(counts(),[1,1,1,1,1]);
  level.snakes[0].hp=0;
  Object.assign(level,{cooldown:1,jumpWait:1,hp:70,charge:100});
  tick();
  assert.deepEqual(counts(),[2,2,2,2,2]);
  level.cooldown=level.jumpWait=0;
  for(let i=0;i<90;i++)tick();
  const settled=counts();
  assert.ok(settled.slice(0,3).every(n=>n>20));
  assert.deepEqual(settled.slice(3),[3,3]);
  assert.equal($('#countArt').getAttribute('aria-label'),'Стежка вільна');
  tick();
  assert.deepEqual(counts(),settled);
  $('#choices').children[0].onclick();
  tick();
  assert.equal($('#vital').clears,settled[0]+1);
});
