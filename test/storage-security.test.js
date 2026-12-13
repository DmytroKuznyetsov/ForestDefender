import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadSave, saveProgress} from '../public/src/storage.js';
import {createBoss} from '../public/src/combat.js';
import {restoreBossSnapshot, nextBattleStep} from '../public/src/battle-animation.js';
const config = JSON.parse(readFileSync(new URL('../public/data/game.json', import.meta.url))).boss;
const KEY = 'forestdefender.save.v1';
const read = value => loadSave({getItem:() => JSON.stringify(value)});
const saved = progress => ({version:1, progress});
const checkpoint = changes => ({stage:'level', hero:'bunny', lives:3, atCheckpoint:true, ...changes});
const memory = () => {
  const data = new Map();
  return {data, getItem:key => data.get(key) ?? null, setItem:(key, value) => data.set(key, value)};
};

test('HTML payloads and object values in wins cannot enter menu interpolation', () => {
  const payload = '<img src=x onerror="window.__auditMarker=1">';
  for (const wins of [payload, [payload], {toString:'bad', valueOf:'bad'}, '4', -1, 1.5, 1e100]) {
    const result = read(saved({wins}));
    assert.equal(result.progress.wins, 0);
    assert.equal(`${result.progress.wins}`, '0');
    assert.equal(JSON.stringify(result).includes('<img'), false);
  }
  assert.equal(read(saved({wins:8})).progress.wins, 8);
});
test('array, null and non-object progress produce a clean usable schema', () => {
  for (const progress of [[], null, true, 'broken', 42]) {
    const result = read(saved(progress));
    assert.equal(Array.isArray(result.progress), false);
    assert.equal(result.progress.wins, 0);
    assert.equal(result.progress.checkpoint, null);
  }
});
test('invalid checkpoint lives, hero or stage drop the checkpoint', () => {
  for (const lives of [-1, 0, 1.5, 4, '3', null]) {
    assert.equal(read(saved({checkpoint:checkpoint({lives})})).progress.checkpoint, null);
  }
  for (const changes of [{hero:'snake'}, {hero:'<img>'}, {stage:'win'}]) {
    assert.equal(read(saved({checkpoint:checkpoint(changes)})).progress.checkpoint, null);
  }
});
test('booleans, hero enums, IDs and legacy counters are bounded and normalized', () => {
  const result = read(saved({lastHero:'owl', completedHeroes:['owl', 'snake', 'owl', 'bunny'],
    checkpoint:checkpoint({atCheckpoint:'yes', levelCleared:'true', collected:3, defeated:2,
      defeatedIds:['green:ground:480', 'green:ground:480', '<img>', 123, 'x'.repeat(129)],
      collectedIds:['390:310']})}));
  assert.deepEqual(result.progress.completedHeroes, ['owl', 'bunny']);
  assert.equal(result.progress.lastHero, 'owl');
  assert.equal(result.progress.checkpoint.atCheckpoint, false);
  assert.equal(result.progress.checkpoint.levelCleared, false);
  assert.equal(result.progress.checkpoint.collected, 3);
  assert.equal(result.progress.checkpoint.defeated, 2);
  assert.deepEqual(result.progress.checkpoint.defeatedIds, ['green:ground:480']);
  assert.deepEqual(result.progress.checkpoint.collectedIds, ['390:310']);
  const many = read(saved({checkpoint:checkpoint({defeatedIds:Array.from({length:300}, (_, i) => `green:ground:${i}`)})}));
  assert.equal(many.progress.checkpoint.defeatedIds.length, 256);
});
test('unknown and prototype-shaped fields are never copied into the normalized save', () => {
  const input = JSON.parse('{"version":1,"__proto__":{"polluted":true},"unknown":"value","settings":{"sound":false,"token":"drop"},"progress":{"wins":3,"constructor":"drop","__proto__":{"polluted":true},"token":"drop","checkpoint":{"stage":"level","hero":"bunny","lives":3,"constructor":"drop","arbitrary":"drop"}}}');
  const result = read(input);
  assert.equal(Object.hasOwn(result, '__proto__'), false);
  assert.equal(Object.hasOwn(result.progress, '__proto__'), false);
  assert.equal(Object.hasOwn(result.progress, 'constructor'), false);
  assert.equal(Object.hasOwn(result.progress.checkpoint, 'constructor'), false);
  assert.equal(Object.hasOwn(result.progress.checkpoint, 'arbitrary'), false);
  assert.deepEqual(result.settings, {sound:false});
  assert.equal(result.progress.token, undefined);
  assert.equal({}.polluted, undefined);
});
test('valid boss snapshots including committed win and loss survive normalization', () => {
  for (const outcome of [null, 'win', 'lose']) {
    const boss = createBoss(config);boss.used = ['bunny', 'hedgehog', 'owl'];
    if (outcome === 'win') boss.hp = 0;
    if (outcome === 'lose') boss.partyHp = 0;
    boss.outcome = outcome;boss.animation = {actor:'boss'};
    const result = read(saved({checkpoint:checkpoint({stage:'boss', levelCleared:true, boss})}));
    assert.equal(result.progress.checkpoint.levelCleared, true);
    assert.equal(result.progress.checkpoint.boss.animation, undefined);
    const restored = restoreBossSnapshot(result.progress.checkpoint.boss, config);
    assert.equal(restored.outcome, outcome);
    assert.equal(nextBattleStep(restored), outcome === 'win' ? 'flee' : outcome === 'lose' ? 'respawn' : 'boss');
  }
});
test('malformed boss fields do not survive into the resumed battle', () => {
  for (const changes of [{hp:'220'}, {hp:-1}, {charge:101}, {round:1.5}, {round:1e50},
    {used:['owl', 'owl']}, {used:['snake']}, {guard:'yes'}]) {
    const boss = {...createBoss(config), ...changes};
    const result = read(saved({checkpoint:checkpoint({stage:'boss', boss})}));
    assert.equal(result.progress.checkpoint.boss, undefined);
  }
});
test('oversized, unsupported or inaccessible saves safely use defaults', () => {
  for (const raw of ['x'.repeat(65537), '{broken', JSON.stringify({version:2, progress:{wins:99}})]) {
    const result = loadSave({getItem:() => raw});
    assert.equal(result.progress.wins, 0);assert.equal(result.progress.checkpoint, null);
  }
  assert.equal(loadSave({getItem(){throw Error('disabled');}}).settings.sound, true);
  assert.equal(saveProgress({}, {setItem(){throw Error('quota');}}), false);
});
test('legitimate wins, checkpoint IDs and remaining lives round-trip through storage', () => {
  const storage = memory();
  assert.equal(saveProgress({progress:{wins:12, lastHero:'hedgehog', completedHeroes:['owl', 'hedgehog'],
    checkpoint:checkpoint({lives:2, defeatedIds:['green:ground:480', 'yellow:2:930'], collectedIds:['390:310'], collected:3})}, settings:{sound:false}}, storage), true);
  const result = loadSave(storage);
  assert.equal(result.progress.wins, 12);assert.equal(result.progress.checkpoint.lives, 2);
  assert.equal(result.progress.checkpoint.collected, 3);
  assert.deepEqual(result.progress.checkpoint.defeatedIds, ['green:ground:480', 'yellow:2:930']);
  assert.deepEqual(result.settings, {sound:false});
  assert.equal(storage.data.has(KEY), true);
});
test('saveProgress also excludes injected strings and unknown fields before persisting', () => {
  const storage = memory();
  saveProgress({progress:{wins:'<img onerror=alert(1)>', secret:'drop', checkpoint:null}, extra:'drop'}, storage);
  const result = JSON.parse(storage.getItem(KEY));
  assert.equal(result.progress.wins, 0);assert.equal(result.progress.secret, undefined);
  assert.equal(result.extra, undefined);assert.equal(storage.getItem(KEY).includes('<img'), false);
});
