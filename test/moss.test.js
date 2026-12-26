import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createLevel} from '../public/src/platform.js';
import {logStyle} from '../public/src/moss.js';

const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
for(const mode of ['easy','medium'])for(const stage of [1,2,3]){
  test('one partial log of each style on trail '+stage+' '+mode,()=>{
    const l=createLevel('bunny',config,mode,stage);
    const styles=l.platforms.map((_,i)=>logStyle(l,i));
    const selected=[[],[2,5],[6,3],[5,1]][stage];
    assert.deepEqual(styles,l.platforms.map((_,i)=>selected.indexOf(i)+1));
    assert.deepEqual(styles.filter(Boolean).sort(),[1,2]);
  });
}
