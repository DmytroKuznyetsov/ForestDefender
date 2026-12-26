import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../public/src/main.js',import.meta.url),'utf8');
const config=JSON.parse(readFileSync(new URL('../public/data/game.json',import.meta.url)));
// Exercise the actual menu sink with a hostile in-memory save, independently
// of storage normalization, so both boundaries must remain safe.
const counter=source.slice(source.indexOf('function victoryCount()'),source.indexOf('function panel('));
const menu=source.slice(source.indexOf('function menu()'),source.indexOf('function startLevel('));
function renderMenu(wins){
  let html='';
  const context={level:null,save:{progress:{wins}},config,heroIds:['bunny','hedgehog','owl'],
    names:{bunny:'Зайчик',hedgehog:'Їжачок',owl:'Сова'},runToken:0,hud:{},controls:{},bossPanel:{},
    createGlade:()=>({selected:1,pick(){},draw(){}}),reduceMotion:false,drawSelection(){},wakeMenu(){},setPhase(){},showOverlay:value=>{html=value;},panel:value=>value,
    overlay:{querySelectorAll:()=>[]},
    $:()=>({remove(){},addEventListener(){},setAttribute(){}})};
  runInNewContext(counter+'\n'+menu+'\nmenu();',context);
  return html;
}
test('menu never converts malformed victory counters into executable HTML',()=>{
  const payload='<img src=x onerror="window.__auditMarker=1">';
  for(const wins of [payload,[payload],{toString(){return payload;}},Infinity,-1,1.5]){
    const html=renderMenu(wins);
    assert.equal(html.includes(payload),false);assert.equal(html.includes('onerror='),false);
  }
  assert.ok(renderMenu(4).includes('Ліс уже врятовано 4'));
});
