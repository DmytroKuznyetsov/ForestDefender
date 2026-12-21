export function createBoss(config) {
  return {hp:config.health, maxHp:config.health, partyHp:config.partyHealth, maxPartyHp:config.partyHealth, charge:config.startingCharge, round:1, used:[], guard:false, heavy:true, outcome:null};
}

// One action per hero in each round. The boss responds after all three.
export function heroAction(state, hero, action, config) {
  if (state.outcome || state.used.includes(hero)) return null;
  if (!Object.hasOwn(config.attacks, hero)) return null;
  if (action==='super' && state.charge<100)return null;
  if (action !== 'super' && action !== 'attack' && !(hero === 'bunny' && action === 'heal') && !(hero === 'hedgehog' && action === 'guard')) return null;
  const next = {...state, used:[...state.used, hero]};
  let amount = 0;
  if(action==='super'){
    next.charge=0;
    if(hero==='bunny'){amount=next.maxPartyHp-next.partyHp;next.partyHp=next.maxPartyHp;}
    else{amount=Math.min(next.hp,config.superAttacks[hero]);next.hp-=amount;if(hero==='hedgehog')next.guard=true;}
  } else if (action === 'attack') {
    next.charge=Math.min(100,next.charge+18);
    amount = Math.min(next.hp, config.attacks[hero]);
    next.hp -= amount;
  } else if (action === 'heal') {
    amount = Math.min(config.heal, next.maxPartyHp - next.partyHp);
    next.partyHp += amount;
  } else next.guard = true;
  if (next.hp <= 0) next.outcome = 'win';
  return {state:next, amount, ready:next.used.length === 3 && !next.outcome};
}

export function bossResponse(state, config) {
  if (state.outcome || state.used.length !== 3) return null;
  const damage = Math.round((state.heavy ? config.heavyDamage : config.normalDamage) * (state.guard ? config.guardMultiplier : 1));
  const next = {...state, partyHp:Math.max(0,state.partyHp-damage), round:state.round+1, used:[], guard:false, heavy:!state.heavy};
  if (next.partyHp === 0) next.outcome = 'lose';
  return {state:next, damage};
}
