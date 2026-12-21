import {createBoss} from './combat.js';

const battleActors = ['bunny', 'hedgehog', 'owl', 'boss'];
const battleActions = ['attack', 'heal', 'guard', 'super', 'flee'];

// Only timeline data lives here; committed HP/charge/turns remain in combat.js.
export function createBattleAnimation(actor, action, options = {}) {
  if (!battleActors.includes(actor) || !battleActions.includes(action)) throw new RangeError('Unknown battle animation');
  const duration = action === 'flee' ? 1.4 : action === 'super' ? 1.45 : actor === 'boss' ? 1.4 : 1.2;
  return {actor, action, progress:0, elapsed:0, duration, impactAt:0.55,
    heavy:Boolean(options.heavy), guarded:Boolean(options.guarded), amount:options.amount || 0,
    impacted:false, completed:false};
}

// Each event fires once, even when a large frame crosses impact and completion.
export function advanceBattleAnimation(animation, dt, paused = false) {
  if (!animation || animation.completed || paused || !Number.isFinite(dt) || dt <= 0) {
    return {animation, impact:false, done:false};
  }
  const elapsed = Math.min(animation.duration, animation.elapsed + dt);
  const progress = elapsed / animation.duration;
  const impact = !animation.impacted && progress >= animation.impactAt;
  const done = progress >= 1;
  return {animation:{...animation, elapsed, progress,
    impacted:animation.impacted || impact, completed:done}, impact, done};
}

// Restore only committed combat state, never an in-flight animation/result.
export function restoreBossSnapshot(saved, config) {
  const initial = createBoss(config);
  if (!saved || !Number.isFinite(saved.hp) || saved.hp < 0 || saved.hp > initial.maxHp ||
      !Number.isFinite(saved.partyHp) || saved.partyHp < 0 || saved.partyHp > initial.maxPartyHp ||
      !Number.isFinite(saved.charge) || saved.charge < 0 || saved.charge > 100 ||
      !Number.isInteger(saved.round) || saved.round < 1 ||
      !Array.isArray(saved.used) || saved.used.length > 3 || new Set(saved.used).size !== saved.used.length ||
      !saved.used.every(id => battleActors.includes(id) && id !== 'boss') ||
      typeof saved.guard !== 'boolean' || typeof saved.heavy !== 'boolean') return initial;
  return {...initial, hp:saved.hp, partyHp:saved.partyHp, charge:saved.charge,
    round:saved.round, used:[...saved.used], guard:saved.guard, heavy:saved.heavy,
    outcome:saved.hp === 0 ? 'win' : saved.partyHp === 0 ? 'lose' : null};
}

export function nextBattleStep(state) {
  if (state.outcome === 'win' || state.hp <= 0) return 'flee';
  if (state.outcome === 'lose' || state.partyHp <= 0) return 'respawn';
  return state.used.length === 3 ? 'boss' : 'heroes';
}
