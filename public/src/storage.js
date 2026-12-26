const KEY = 'forestdefender.save.v1';
const SAVE_HEROES = ['bunny', 'hedgehog', 'owl'];
const MAX_SAVE_LENGTH = 64 * 1024;
const MAX_IDS = 256;
const MAX_COUNTER = 999999;
const MAX_BOSS_HP = 10000;

function plainRecord(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}
function integerIn(value, min, max) {
  return Number.isSafeInteger(value) && value >= min && value <= max;
}
function finiteIn(value, min, max) {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}
function boundedIds(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.slice(0, MAX_IDS).filter(id =>
    typeof id === 'string' && /^[A-Za-z0-9:_.-]{1,128}$/.test(id)))];
}
function normalizeBoss(value) {
  if (!plainRecord(value) || !finiteIn(value.hp, 0, MAX_BOSS_HP) ||
      !finiteIn(value.partyHp, 0, MAX_BOSS_HP) || !finiteIn(value.charge, 0, 100) ||
      !integerIn(value.round, 1, MAX_COUNTER) || !Array.isArray(value.used) ||
      value.used.length > SAVE_HEROES.length || new Set(value.used).size !== value.used.length ||
      !value.used.every(hero => SAVE_HEROES.includes(hero)) ||
      typeof value.guard !== 'boolean' || typeof value.heavy !== 'boolean') return null;
  const result = {
    hp:value.hp, partyHp:value.partyHp, charge:value.charge, round:value.round,
    used:[...value.used], guard:value.guard, heavy:value.heavy,
    outcome:['win', 'lose'].includes(value.outcome) ? value.outcome : null
  };
  for (const field of ['maxHp', 'maxPartyHp']) {
    if (finiteIn(value[field], 1, MAX_BOSS_HP)) result[field] = value[field];
  }
  return result;
}
function normalizeCheckpoint(value) {
  if (!plainRecord(value) || !['level', 'boss'].includes(value.stage) ||
      !SAVE_HEROES.includes(value.hero) || !integerIn(value.lives, 1, 3)) return null;
  const result = {
    stage:value.stage, hero:value.hero, lives:value.lives,
    atCheckpoint:value.atCheckpoint === true, levelCleared:value.levelCleared === true,
    defeatedIds:boundedIds(value.defeatedIds), collectedIds:boundedIds(value.collectedIds)
  };
  if(['mavka','oak','snail','mushrooms','stones'].includes(value.passage))result.passage=value.passage;
  if(integerIn(value.flowerId,1,10)&&value.flowerId!==3)result.flowerId=value.flowerId;
  if(integerIn(value.trail,1,3))result.trail=value.trail;
  if(result.trail===3 && result.atCheckpoint && value.second===true)result.second=true;
  if(value.difficulty==='easy'||value.difficulty==='medium')result.difficulty=value.difficulty;
  // Retain numeric counters in older saves; current progress uses exact IDs.
  for (const field of ['collected', 'defeated']) {
    if (integerIn(value[field], 0, MAX_COUNTER)) result[field] = value[field];
  }
  const boss = normalizeBoss(value.boss);
  if (value.stage === 'boss' && boss) result.boss = boss;
  return result;
}
function normalizeSave(data) {
  const value = plainRecord(data?.progress) ? data.progress : {};
  const progress = {
    wins:integerIn(value.wins, 0, MAX_COUNTER) ? value.wins : 0,
    completedHeroes:Array.isArray(value.completedHeroes)
      ? [...new Set(value.completedHeroes.slice(0, MAX_IDS).filter(hero => SAVE_HEROES.includes(hero)))] : [],
    checkpoint:normalizeCheckpoint(value.checkpoint)
  };
  if (SAVE_HEROES.includes(value.lastHero)) progress.lastHero = value.lastHero;
  return {
    version:1, progress,
    settings:{sound:typeof data?.settings?.sound === 'boolean' ? data.settings.sound : true}
  };
}

export function loadSave(storage) {
  try {
    storage ??= globalThis.localStorage;
    const raw = storage.getItem(KEY);
    if (typeof raw !== 'string' || raw.length > MAX_SAVE_LENGTH) return normalizeSave({});
    const data = JSON.parse(raw);
    return plainRecord(data) && data.version === 1 ? normalizeSave(data) : normalizeSave({});
  } catch {
    return normalizeSave({});
  }
}

export function saveProgress(data, storage) {
  try {
    storage ??= globalThis.localStorage;
    // The persisted schema contains no HTML-bearing strings or unknown fields.
    const raw = JSON.stringify(normalizeSave(plainRecord(data) ? data : {}));
    if (raw.length > MAX_SAVE_LENGTH) return false;
    storage.setItem(KEY, raw);
    return true;
  } catch {
    return false;
  }
}

const hudKey='forestdefender.hud.v1';
export function readHudChoice(){try{return Number(localStorage.getItem(hudKey))}catch{return 0}}
export function saveHudChoice(n){try{localStorage.setItem(hudKey,String(n))}catch{/* Session only */}}
