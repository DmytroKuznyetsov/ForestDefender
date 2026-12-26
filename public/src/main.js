import {readHudChoice,saveHudChoice,loadSave,saveProgress} from './storage.js';
import {newCheckpoint,loseLife,levelProgressSnapshot,restoreLevelProgress} from './progress.js';
import {createBoss,heroAction,bossResponse} from './combat.js';
import {createBattleAnimation,advanceBattleAnimation,restoreBossSnapshot,nextBattleStep} from './battle-animation.js';
import {createBossEntry,advanceBossEntry,departureView} from './entrance.js';
import {actionTimes,flowerFrame,advanceVisits,visitLadybird,createLevel,stepLevel,jump,attack,superAttack,clamp} from './platform.js';
import {createTrailHud,setSceneWidth,preparePaper,createGlade,drawHero,drawLevel,drawBoss,drawBossEntry,drawDeparture,drawMenu} from './renderer.js';

const $=s=>document.querySelector(s);
const canvas=$('#scene'),ctx=canvas.getContext('2d');
const overlay=$('#overlay'),hud=$('#hud'),controls=$('#controls'),bossPanel=$('#boss-panel');
const input={left:false,right:false,attack:false,heldSince:{}};
const feedbackKeys=['left','right','jump'];
const feedbackTimers=new Map();
function pressFeedback(key,down){
 if(!feedbackKeys.includes(key))return;
 const b=document.querySelector('[data-control="'+key+'"]');
 const previous=feedbackTimers.get(key);
 if(!down&&!previous)return;
 if(previous?.timer)clearTimeout(previous.timer);
 if(down){
   feedbackTimers.set(key,{start:performance.now()});
   b.setAttribute('data-down','');
 }else if(previous){
   previous.timer=setTimeout(()=>{
     b.removeAttribute('data-down');
     feedbackTimers.delete(key);
   },Math.max(0,95-(performance.now()-previous.start)));
 }
}
function holdAction(key){
 pressFeedback(key,true);
 if(key==='attack'||key==='jump')input.heldSince[key]=level[key+'At'];
}
let config,level,boss,phase='loading',paused=false,save=loadSave(),lastFrame=0,time=0,hudTick=0,focus='',bossFlash=0,locked=false,runToken=0,battleAnimation=null,pendingBattleAction=null,bossEntry=null,battleScene=null,lives=3;
const heroIds=['bunny','hedgehog','owl'];
const names={bunny:'Зайчик',hedgehog:'Їжачок',owl:'Сова'};
// Use the short screen side so rotating does not switch the controls back.
const phone=matchMedia('(pointer: coarse)').matches &&
  Math.min(screen.width,screen.height)<=600;
const portrait=matchMedia('(orientation: portrait)');
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

// Keep game coordinates unchanged while drawing at the display’s pixel density.
function sharpContext(target,width,height,rect=target.getBoundingClientRect()){
  const density=Math.min(3,globalThis.devicePixelRatio||1);
  const scale=Math.min(4,Math.max(1,Math.min(rect.width/width,rect.height/height)*density));
  const pixelWidth=Math.round(width*scale),pixelHeight=Math.round(height*scale);
  if(target.width!==pixelWidth||target.height!==pixelHeight){target.width=pixelWidth;target.height=pixelHeight;}
  const context=target.getContext('2d');
  context.setTransform(pixelWidth/width,0,0,pixelHeight/height,0,0);
  return context;
}
// Preserve the 960-unit gameplay area and reveal scenery on wider displays.
function trailLift(current=level){
  if(!phone)return 0;
  const u=clamp((current.map.goal-current.x-490)/500,0,1);
  return Math.min(42,Math.max(0,35+(390-innerHeight)*.075))*u*u*(3-2*u);
}
function fitScene(){
  const rect=canvas.getBoundingClientRect();
  const width=rect.height>0?Math.max(960,540*rect.width/rect.height):960;
  sharpContext(canvas,width,540,rect);
  setSceneWidth(ctx,width);
  ctx.translate((width-960)/2,0);
  ctx.clearRect((960-width)/2,0,width,540);
}
let glade=null,walkIn=null;
function drawSelection(dt,worldTime){
  const {canvas,animation,heroes}=glade;
  const density=globalThis.devicePixelRatio||1;
  if(!walkIn&&animation.still&&glade.frozen===animation.selected&&glade.density===density)return;
  const screen=canvas.getBoundingClientRect();
  const buttons=heroes.getBoundingClientRect();
  if(!screen.width||!screen.height||!buttons.width)return;
  // Only the three hero positions follow the button grid. The forest fills the window.
  const scale=buttons.width/780;
  const view={worldTime,reduceMotion,width:screen.width/scale,height:screen.height/scale,
    left:480-screen.width/(2*scale),top:374-.56*screen.height/scale};
  if(walkIn)Object.assign(view,{entry:walkIn,level,config,lift:trailLift()});
  glade.density=density;
  glade.frozen=animation.still?animation.selected:null;
  animation.draw(sharpContext(canvas,view.width,view.height,screen),dt,view);
}
function redrawPortraits(){
  bossPanel.querySelectorAll('[data-portrait]').forEach(portrait=>drawHero(sharpContext(portrait,130,100),portrait.dataset.portrait,65,90,.9,1,0));
}
let displayDensity=globalThis.devicePixelRatio||1,portraitsNeedRefresh=false,pausedFrame=false;
addEventListener('resize',()=>{
  portraitsNeedRefresh=true;
  if(glade)glade.frozen=null;
});

function announce(message){$('#announcement').textContent=message;}
const directionKeys=new Set();
function resetInput(){
  directionKeys.clear();
  feedbackKeys.forEach(key=>pressFeedback(key,false));
  input.heldSince={};input.left=false;input.right=false;input.attack=false;
}
function store(){if(!saveProgress(save)){$('#save-status').hidden=false;$('#save-status').textContent='Браузер не дозволяє збереження. Грати можна до закриття сторінки.';}}
let departure=null;
let menuOpenedAt=0;
function setPhase(value){
  if(value!=='departure')departure=null;
  if(value==='menu')menuOpenedAt=time;
  else if(glade){
    // Detach the menu without synchronously resizing its high-DPI canvas.
    // No menu or canvas references survive the handoff.
    glade=null;
    overlay.replaceChildren?.();
  }
  phase=value;$('#game').dataset.stage=value;resetInput();
}
function showOverlay(html){overlay.innerHTML=html;overlay.hidden=false;}
function victoryCount(){return Number.isSafeInteger(save.progress.wins)&&save.progress.wins>=0?Math.min(save.progress.wins,999999):0;}
function panel(content,small=false){return `<div class="panel ${small?'small-panel':''}">${content}</div>`;}
function menu(){
  wakeMenu();
  runToken++;locked=false;battleAnimation=null;pendingBattleAction=null;bossEntry=null;paused=false;setPhase('menu');hud.hidden=true;controls.hidden=true;bossPanel.hidden=true;$('#boss-health')?.remove();
  const resume=save.progress.checkpoint;
  const canResume=resume && heroIds.includes(resume.hero) && ['level','boss'].includes(resume.stage);
  const trails=[config.level,...config.trails];
  showOverlay(`<div class="clearing"><canvas id="grove" width="960" height="540" aria-hidden="true"></canvas>
<button id="glade-motion" aria-pressed="true">Анімація</button>
<div class="glade">
<header><small>FOREST DEFENDER</small><h1>Маленькі герої. <em>Великий ліс.</em></h1><p>Змії прийшли до лісу! Хто допоможе прогнати їх додому?</p></header>

${canResume?`<button id="continue">↻　Продовжити</button>`:''}

<label class="gate-choice">Прохід
<select id="passage">
<option value="stag">Олень зі світлячків</option>
<option value="oak">Старий дуб</option>
<option value="mavka">Мавка</option>
<option value="snail">Равлик</option>
<option value="stones">Камені</option>
<option value="mushrooms">Гриби</option>
</select></label>
<div class="heroes">
<button class="hero"><strong>Зайчик</strong><b>Цілитель</b><span>Бризкає водою з лійки. <br>Може зцілити друзів.</span></button>
<button class="hero"><strong>Їжачок</strong><b>Захисник</b><span>Розмахує палицею. <br>Клубком відкидає змій.</span></button>
<button class="hero"><strong>Сова</strong><b>Атакувальниця</b><span>Стріляє пір’ям здалеку. <br>Може випустити цілий залп.</span></button>
</div>
<footer><nav class="trails" aria-label="Рівень"><span>Рівень</span>
${trails.map((_,i)=>`<button id="trail-${i+1}">${i+1}</button>`).join('')}</nav>
<nav aria-label="Складність"><button id="easy" aria-pressed="true">Легкий</button><button id="medium" aria-pressed="false">Середній</button></nav>
<button id="play" aria-live="polite"></button></footer>
<aside><span id="trail-name" aria-live="polite"></span>${victoryCount()?'　✦　Ліс уже врятовано '+victoryCount()+' '+(victoryCount()%10===1&&victoryCount()%100!==11?'раз':'разів'):''}</aside>
</div></div>`);
  const animation=createGlade();
  {
    const toggle=$('#glade-motion');
    toggle.addEventListener('click',()=>{
      animation.setStill(!animation.still);
      toggle.setAttribute('aria-pressed',String(!animation.still));toggle.textContent=animation.still?'Увімкнути анімацію':'Анімація';
    });
  }
  const choices=Array.from(overlay.querySelectorAll('.hero'));
  const play=$('#play');
  let difficulty='easy',trail=1;
  function pickTrail(index){
    trail=index+1;
    trails.forEach((_,i)=>$('#trail-'+(i+1)).setAttribute('aria-pressed',String(i===index)));
    $('#trail-name').textContent=trails[index].name;
  }
  trails.forEach(({name},i)=>{
    const button=$('#trail-'+(i+1));
    button.setAttribute('aria-label',(i+1)+' · '+name);
    button.addEventListener('click',()=>pickTrail(i));
  });
  pickTrail(0);
  function select(index){
    animation.pick(index);
    choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===index)));
    play.textContent='Грати '+['зайчиком','їжачком','совою'][index]+'　→';
  }
  choices.forEach((button,i)=>button.addEventListener('click',()=>select(i)));
  for(const mode of ['easy','medium'])$('#'+mode).addEventListener('click',()=>{
    difficulty=mode;
    for(const id of ['easy','medium'])$('#'+id).setAttribute('aria-pressed',String(id===mode));
  });
  play.addEventListener('click',()=>startLevel(heroIds[animation.selected],false,difficulty,trail,$('#passage').value||'stag'));
  glade={animation,canvas:$('#grove'),heroes:$('.glade .heroes'),move(delta){
    const index=(animation.selected+delta+choices.length)%choices.length;
    select(index);choices[index].focus();
  }};
  select(animation.selected);
  drawSelection(0);
  if(level){canvas.width=1;canvas.height=1;}
  $('#continue')?.addEventListener('click',()=>resume.stage==='boss'&&resume.levelCleared?startBoss(resume.hero,true):startLevel(resume.hero,true));
}
function startLevel(hero,resume=false,mode='easy',trail=1,passage='stag'){
  if(walkIn)return;
  if(resume)trail=save.progress.checkpoint?.trail||1;
  const difficulty=resume?save.progress.checkpoint?.difficulty:mode;
  runToken++;locked=false;battleAnimation=null;pendingBattleAction=null;bossEntry=null;paused=false;level=createLevel(hero,config,difficulty,trail,resume?save.progress.checkpoint?.flowerId:undefined,resume?save.progress.checkpoint?.passage:passage);boss=null;
  if(resume){
    const checkpoint=save.progress.checkpoint;
    lives=Math.max(1,Math.min(3,Number(checkpoint?.lives)||3));
    restoreLevelProgress(level,checkpoint,level.map);
  }
  if(!resume)lives=3;
  save.progress.lastHero=hero;save.progress.checkpoint=levelProgressSnapshot(level,lives);store();
  if(phase==='menu'&&trail===1&&!level.checkpointReached&&!glade.animation.still){
    glade.animation.pick(heroIds.indexOf(hero));
    visitLadybird(level,0);
    walkIn=createBossEntry(hero,2.85);
    phase='walk-in';
    glade.pendingHud=['jump','attack','status'];
    overlay.inert=true;
    overlay.classList.add('walking-in');
    resetInput();
    return;
  }
  showTrail();
}
function finishWalkIn(){
  // showTrail resets input. Only directions still held may cross the handoff.
  const held=[...directionKeys];
  walkIn=null;
  overlay.inert=false;
  overlay.classList.remove('walking-in');
  showTrail();
  for(const code of held){
    directionKeys.add(code);
    const key=keyControls[code];
    input[key]=true;
    holdAction(key);
  }
}
function showTrail(){
  if(phase==='menu'||phase==='walk-in'){
    fitScene();
    drawLevel(ctx,level,config,reduceMotion?0:time,{moteTime:time,cameraY:trailLift()});
  }
  battleScene=null;boss=null;locked=false;
  $('#boss-health')?.remove();setPhase('level');overlay.hidden=true;hud.hidden=false;controls.hidden=false;bossPanel.hidden=true;
  $('#health').setAttribute('aria-label','Здоров’я героя');$('#distance').hidden=false;$('#pause').hidden=false;
  announce(`${names[level.hero]} вирушає в ліс. Рухайся праворуч, стрибай на платформи та атакуй змій. Влучання заряджають супер. Ягоди лікують.`);
  updateHud();
}
function beginDeparture(){
  const next=createLevel(level.hero,config,level.difficulty,level.stage+1,undefined,level.passage);
  departure={next,transition:createBossEntry(level.hero,4.6)};
  battleScene.red=boss.heavy;
  locked=true;setPhase('departure');hud.hidden=true;controls.hidden=true;bossPanel.hidden=true;
  $('#boss-health')?.remove();
  // Save the reward immediately, even if the player leaves during the walk.
  save.progress.checkpoint=levelProgressSnapshot(next,3);store();
}
function advanceDeparture(dt){
  if(paused)return;
  const advanced=advanceBossEntry(departure.transition,dt);
  departure.transition=advanced.entry;
  departure.next.elapsed=advanced.entry.elapsed;
  // Keep the new meadow alive without running combat or moving the player.
  const next=departure.next;
  const camera=departureView(advanced.entry.progress,next).pan-960;
  advanceVisits({...next,camera},dt);
  if(!advanced.done)return;
  level=departure.next;lives=3;
  showTrail();
}
function saveLevelProgress(){save.progress.checkpoint=levelProgressSnapshot(level,lives);store();}
function saveCheckpoint(){saveLevelProgress();announce('Привал біля ліхтаря. Прогрес збережено.');}
function startBoss(hero,resume=false){
  runToken++;locked=true;battleAnimation=null;pendingBattleAction=null;paused=false;
  if(resume)lives=Math.max(1,Math.min(3,Number(save.progress.checkpoint?.lives)||3));
  const old=save.progress.checkpoint?.boss;
  boss=resume?restoreBossSnapshot(old,config.boss):createBoss(config.boss);
  if(resume||!level)level=createLevel(hero,config,save.progress.checkpoint?.difficulty,save.progress.checkpoint?.trail||1,save.progress.checkpoint?.flowerId,save.progress.checkpoint?.passage);
  level.hero=hero;
  if(resume){
    level.x=config.level.goal;level.y=config.level.ground-53;
    level.stag.opening=1;
    if(level.passage==='stones')level.stag.runeValue=3;
    if(level.passage==='mavka')level.stag.armLead=level.stag.armHand=level.stag.armFollow=1;
    level.camera=clamp(level.x-280,0,config.level.width-960);
    level.snakes.forEach(snake=>{snake.hp=0;snake.flee=0;});
  }
  battleScene={level,config,idleTime:0,actorTime:time};
  bossEntry=createBossEntry(hero);
  setPhase('boss-entry');overlay.hidden=true;controls.hidden=true;hud.hidden=true;bossPanel.hidden=true;$('#boss-health')?.remove();
  saveBoss();
}
function openBossBattle(){
  if(phase!=='boss-entry')return;
  bossEntry=null;
  setPhase('boss');overlay.hidden=true;hud.hidden=false;bossPanel.hidden=false;$('#distance').hidden=true;$('#pause').hidden=false;
  $('#health').setAttribute('aria-label','Спільне здоров’я команди');
  const health=document.createElement('div');health.id='boss-health';health.className='boss-health';health.innerHTML=`<strong>${config.boss.name}</strong><meter id="boss-meter" min="0" max="${boss.maxHp}" value="${boss.hp}" aria-label="Здоров’я боса"></meter><span id="boss-hp"></span>`;$('#game').append(health);
  updateHud();
  continueBattle();
}
function saveBoss(){save.progress.checkpoint={stage:'boss',...(level.passage!=='stag'?{passage:level.passage}:{}),flowerId:level.flowerId,trail:level.stage,difficulty:level.difficulty,hero:level.hero,lives,levelCleared:true,boss:{...boss,used:[...boss.used]}};store();}
function renderBossActions(log){
  const warning=boss.heavy?'Змій червоніє! Їжачку, прикрий друзів!':'Друзі, ваш хід!';
  bossPanel.innerHTML=`<p id="boss-warning" class="${boss.heavy?'danger':''}">${boss.heavy?'🛡️':'🍃'} ${warning}</p><p id="battle-log" role="status">${log}</p><div class="boss-actions">${heroIds.map(id=>{
    const used=boss.used.includes(id),disabled=used||locked;
    const action=id==='hedgehog'?'guard':id==='bunny'&&boss.partyHp<boss.maxPartyHp?'heal':'attack';
    const label=action==='guard'?'🛡️ Захистити':action==='heal'?'💚 Лікувати':id==='owl'?'🪶 Пір’ям!':'💦 Водою!';
    const alternate=id==='hedgehog'?{action:'attack',label:'🪵 Палицею!'}:id==='bunny'?{action:action==='heal'?'attack':'heal',label:action==='heal'?'💦 Водою!':'💚 Лікувати'}:null;
    const alternateDisabled=disabled||(alternate?.action==='heal'&&boss.partyHp>=boss.maxPartyHp);
    return `<div class="action-group ${id==='hedgehog'&&boss.heavy&&!used?'recommended':''}"><button class="hero-action ${action!=='attack'?'signature':''}" data-battle="${action}" data-id="${id}" ${disabled?'disabled':''} aria-label="${names[id]}: ${label}"><canvas width="130" height="100" data-portrait="${id}" aria-hidden="true"></canvas><strong>${names[id]} ${used?'✓':''}</strong><span>${used?'Готово!':label}</span></button>${alternate?`<button class="alternate-action" data-battle="${alternate.action}" data-id="${id}" ${alternateDisabled?'disabled':''}>${alternate.label}</button>`:''}<button class="super-action" data-battle="super" data-id="${id}" ${disabled||boss.charge<100?'disabled':''}>⭐ ${id==='bunny'?'Зцілити всіх':id==='hedgehog'?'Клубок і щит':'Залп пір’я'}</button></div>`;
  }).join('')}</div>`;
  bossPanel.querySelectorAll('[data-portrait]').forEach(portrait=>drawHero(sharpContext(portrait,130,100),portrait.dataset.portrait,65,90,.9,1,0));
  bossPanel.querySelectorAll('[data-battle]').forEach(button=>button.addEventListener('click',()=>act(button.dataset.id,button.dataset.battle)));
}

function act(hero,action){
  if(locked||paused||phase!=='boss'||battleAnimation)return;
  const result=heroAction(boss,hero,action,config.boss);if(!result)return;
  const log=action==='super'?(hero==='bunny'?`Супер зайчика! Команда повністю здорова: +${result.amount} ♥.`:hero==='hedgehog'?`Колючий клубок! ${result.amount} шкоди та захист друзів.`:`Залп пір’я! ${result.amount} шкоди.`):action==='heal'?`Зайчик відновив ${result.amount} здоров’я команди.`:action==='guard'?'Їжачок прикрив друзів: наступний удар слабший на 75%.':`${names[hero]} відганяє змія: ${result.amount}.`;
  focus=hero;locked=true;
  pendingBattleAction={kind:'hero',result,log};
  battleAnimation=createBattleAnimation(hero,action,{heavy:boss.heavy,guarded:result.state.guard,amount:result.amount});
  renderBossActions(action==='heal'||(hero==='bunny'&&action==='super')?'Зайчик допомагає друзям…':action==='guard'?'Їжачок прикриває команду…':`${names[hero]} діє…`);
}
function respond(){
  if(battleAnimation)return;
  const result=bossResponse(boss,config.boss);if(!result)return;
  locked=true;focus='boss';
  pendingBattleAction={kind:'boss',result,log:`Змій відштовхнув команду: ${result.damage}. Новий хід друзів!`};
  battleAnimation=createBattleAnimation('boss','attack',{heavy:boss.heavy,guarded:boss.guard,amount:result.damage});
  renderBossActions(boss.guard?'Їжачок тримає щит. Змій наближається…':'Зараз діє король змій…');
}
function beginBossFlee(){
  if(battleAnimation)return;
  locked=true;focus='boss';
  pendingBattleAction={kind:'flee'};
  battleAnimation=createBattleAnimation('boss','flee',{heavy:boss.heavy});
  renderBossActions(level.stage<=config.trails.length?'Король змій відступає далі в ліс!':'Король змій вирішив повернутися додому!');
  bossPanel.hidden=true;
}
function continueBattle(log='Обери, хто діятиме далі.'){
  const next=nextBattleStep(boss);
  if(next==='flee'){beginBossFlee();return;}
  if(next==='respawn'){respawn();return;}
  if(next==='boss'){respond();return;}
  locked=false;focus='';renderBossActions(log);
}
function updateBattleAnimation(dt){
  if(!battleAnimation)return;
  const advanced=advanceBattleAnimation(battleAnimation,dt,paused);
  battleAnimation=advanced.animation;
  if(advanced.impact&&pendingBattleAction.kind!=='flee'){
    // Persist only committed HP/charge/used. Reload can then select its next step
    // without replaying an already-applied action or losing a life twice.
    boss=pendingBattleAction.result.state;
    if(pendingBattleAction.kind==='hero'&&(battleAnimation.action==='attack'||battleAnimation.action==='super'&&battleAnimation.actor!=='bunny'))bossFlash=.25;
    saveBoss();updateHud();
  }
  if(advanced.done){
    const completed=pendingBattleAction;
    battleAnimation=null;pendingBattleAction=null;focus='';
    if(completed.kind==='flee'){
      if(level.stage<=config.trails.length)beginDeparture();
      else finish(true);
      return;
    }
    continueBattle(completed.log);
  }
}
function respawn(){
  const hero=level.hero,wasBoss=phase==='boss';
  const checkpoint=loseLife({...save.progress.checkpoint,lives});
  lives=checkpoint?.lives||0;save.progress.checkpoint=checkpoint;store();
  if(!checkpoint){finish(false);return;}
  if(wasBoss)startBoss(hero,true);else startLevel(hero,true);
  $('#life-message').textContent=`Ти в безпеці! Ще ${lives} ${lives===1?'життя':'життя'}.`;
  $('#life-message').hidden=false;
  setTimeout(()=>{$('#life-message').hidden=true;},3000);
  announce(`Повернення до привалу. Залишилось ${lives} життя. Здоров’я відновлено.`);
}
function finish(win){
  const wasBoss=phase==='boss';runToken++;locked=false;battleAnimation=null;pendingBattleAction=null;bossEntry=null;setPhase(win?'win':'lose');hud.hidden=true;controls.hidden=true;bossPanel.hidden=true;$('#boss-health')?.remove();
  if(win){save.progress.wins=Math.min(victoryCount()+1,999999);save.progress.checkpoint=null;save.progress.completedHeroes=[...new Set([...(Array.isArray(save.progress.completedHeroes)?save.progress.completedHeroes:[]),level.hero])];store();}
  const title=win?'Ліс знову <span>в безпеці!</span>':'Спробуймо<br><span>ще раз!</span>';
  showOverlay(panel(`<p class="eyebrow">${win?'ПЕРЕМОГА КОМАНДИ':'УСІ ДРУЗІ В БЕЗПЕЦІ'}</p><h1>${title}</h1><p>${win?'Зайчик, їжачок і сова прогнали короля змій. Навіть найменші герої можуть зробити велику справу разом.':'Три життя закінчилися, але друзі готові до нової пригоди. Почнемо стежку спочатку?'}</p>${win?`<p class="badge">Герой стежки: ${names[level.hero]}</p>`:''}<div class="buttons">${win?'':`<button id="retry" class="primary">Почати спочатку</button>`}<button id="back-menu" class="${win?'primary':'secondary'}">${win?'Зіграти іншим героєм':'До вибору героя'}</button></div>`,true));
  $('#back-menu').addEventListener('click',menu);
  $('#retry')?.addEventListener('click',()=>startLevel(level.hero,false,level.difficulty,level.stage,level.passage));
  announce(win?'Перемога! Ліс врятовано.':'Спробуй ще раз.');
}
function togglePause(){
  if(!['level','boss-entry','boss','departure'].includes(phase))return;
  paused=!paused;pausedFrame=false;resetInput();
  if(!paused){overlay.hidden=true;return;}
  showOverlay(panel(`<p class="eyebrow">ТИХИЙ ПРИВАЛ</p><h1>Пауза</h1><div class="buttons"><button id="resume-play" class="primary">Продовжити</button><button id="pause-menu" class="secondary">До вибору героя</button></div>`,true));
  if(phone&&phase==='level'){
    const original=$('#choices'),modes=original.cloneNode(true);
    modes.id='mobileModes';
    Array.from(modes.children).forEach((button,i)=>{
      button.onclick=()=>{
        original.children[i].click();
        pausedFrame=false;
        Array.from(modes.children).forEach((item,j)=>item.setAttribute('aria-pressed',String(i===j)));
      };
    });
    $('#resume-play').parentElement.after(modes);
  }
  $('#resume-play').addEventListener('click',togglePause);$('#pause-menu').addEventListener('click',menu);
}
function updateHud(){
  if(!level||!config)return;
  const isBoss=phase==='boss';const hp=isBoss?boss.partyHp:level.hp;const max=isBoss?boss.maxPartyHp:level.maxHp;
  $('#stage-label').textContent=isBoss?(level.stage<=config.trails.length?'БИТВА З БОСОМ · '+level.stage+' / 3':'ФІНАЛЬНА БИТВА'):level.stage===1?'СТЕЖКА СТАРОГО ДУБА':level.stage+' / 3 · '+level.map.name;$('#hero-name').textContent=isBoss?'Команда лісу':names[level.hero];
  // On the trail the visible portrait lives on #vital.
  if(isBoss){
    const avatar=sharpContext($('#hud-portrait'),80,90);
    avatar.clearRect(0,0,80,90);drawHero(avatar,level.hero,40,82,.85,1,0);
  }
  $('#health').max=max;$('#health').value=hp;$('#health-text').textContent=`${hp} / ${max}`;
  $('#collectibles').textContent=isBoss?`Раунд ${boss.round}`:`Змії ${level.snakes.filter(snake=>snake.hp>0).length}`;
  $('#lives').textContent='Спроби: '+'●'.repeat(lives)+'○'.repeat(3-lives);$('#lives').setAttribute('aria-label',`Життя: ${lives} з 3`);
  const charge=isBoss?boss.charge:level.charge;
  $('#super-charge').value=charge;$('#super-percent').textContent=`${charge}%`;
  const superButton=$('#super-button');superButton.disabled=level.roll>0||charge<100||(level.hero==='bunny'&&level.hp===level.maxHp);superButton.classList.toggle('super-ready',charge>=100);
  $('#distance').value=clamp(level.x/config.level.goal*100,0,100);

  if(isBoss){$('#boss-meter').value=boss.hp;$('#boss-hp').textContent=`${boss.hp} / ${boss.maxHp} ♥`;}
}
$('#pause').addEventListener('click',togglePause);
const keyControls={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',KeyJ:'attack',KeyX:'attack'};
addEventListener('keydown',event=>{
  if(phone&&portrait.matches)return;
  const key=keyControls[event.code];
  const direction=key==='left'||key==='right';
  if(walkIn){
    if(direction){event.preventDefault();directionKeys.add(event.code);return}
    if(event.code==='Escape'&&!event.repeat)finishWalkIn();
    if(['Escape','Enter','Space','ArrowUp'].includes(event.code))event.preventDefault();
    return;
  }
  if(phase==='menu'&&event.target?.id==='passage')return;
  if(phase==='menu' && ['ArrowLeft','ArrowRight'].includes(event.code)){
    event.preventDefault();glade.move(event.code==='ArrowRight'?1:-1);return;
  }
  if(event.code==='Escape' && !event.repeat){togglePause();return;}
  if(phase!=='level'||paused)return;
  if(key){
    event.preventDefault();
    if(direction)directionKeys.add(event.code);
    input[key]=true;
    if(!event.repeat)holdAction(key);
    if(level.difficulty==='medium'&&key==='attack'&&!event.repeat)attack(level,config);
  }
  if(['KeyK','KeyQ'].includes(event.code)){event.preventDefault();if(!event.repeat)superAttack(level,config);}
  if(['Space','ArrowUp','KeyW'].includes(event.code)){event.preventDefault();if(!event.repeat){holdAction('jump');jump(level);}}
});
addEventListener('keyup',event=>{
  const key=keyControls[event.code];
  if(key==='left'||key==='right'){
    directionKeys.delete(event.code);
    for(const code of directionKeys)if(keyControls[code]===key)return;
  }
  if(key){pressFeedback(key,false);input[key]=false;delete input.heldSince[key];}
  if(['Space','ArrowUp','KeyW'].includes(event.code)){delete input.heldSince.jump;pressFeedback('jump',false);}
});
addEventListener('blur',()=>{resetInput();if(['level','boss-entry','departure'].includes(phase)&&!paused)togglePause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){resetInput();if(['level','boss-entry','departure'].includes(phase)&&!paused)togglePause();}});
addEventListener('pointerdown',()=>{if(!(phone&&portrait.matches)&&walkIn?.elapsed>=.8)finishWalkIn()});
document.querySelectorAll('[data-control]').forEach(button=>{
  const key=button.dataset.control;
  button.addEventListener('pointerdown',event=>{
    event.preventDefault();if(phase!=='level'||paused)return;
    button.setPointerCapture(event.pointerId);holdAction(key);
    if(key==='super')superAttack(level,config);else if(key==='jump')jump(level);else{input[key]=true;if(key==='attack')attack(level,config);}
  });
  const release=()=>{pressFeedback(key,false);delete input.heldSince[key];if(key!=='jump'&&key!=='super')input[key]=false;};
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
});
// Keep control and physics on the same clock during the one-time close-up.
let waitingForLandscape=false;
function turnPhone(){
  const blocked=portrait.matches;
  $('#game').inert=blocked;
  resetInput();
  if(glade)glade.frozen=null;
  portraitsNeedRefresh=true;
  lastFrame=performance.now();
  if(!blocked&&waitingForLandscape){
    waitingForLandscape=false;
    requestAnimationFrame(frame);
  }
}
let idleSince=0,nextMenuPaint=0;
function wakeMenu(){
 idleSince=performance.now();nextMenuPaint=0;
}
for(const event of ['pointerdown','pointermove','keydown','resize','focus'])
 addEventListener(event,()=>{if(phase==='menu')wakeMenu()},{passive:true});
document.addEventListener('visibilitychange',wakeMenu);
function frame(timestamp){
  if(waitingForLandscape || (phone&&portrait.matches)){
    waitingForLandscape=true;
    return;
  }
  // Idle animation only. Never throttle a walk-in, a level or an active selection.
  if(phase==='menu'&&!walkIn&&glade&&!glade.animation.still&&timestamp-idleSince>2500){
    if(timestamp+1<nextMenuPaint){requestAnimationFrame(frame);return}
    const step=1000/30;
    nextMenuPaint=nextMenuPaint>timestamp-step?nextMenuPaint+step:timestamp+step;
  }else nextMenuPaint=0;
  const elapsedFrame=Math.max(0,(timestamp-lastFrame)/1000||0);
  const dt=Math.min(.034,elapsedFrame);
  lastFrame=timestamp;if(!paused)time+=dt;
  if(walkIn){
    const next=advanceBossEntry(walkIn,dt);
    walkIn=next.entry;
    if(next.done)finishWalkIn();
    else {
      drawSelection(dt,time);
      // Paint hidden controls in separate early frames, before the camera moves.
      // Skipping the entrance still uses the normal HUD path.
      if(glade.pendingHud.length&&walkIn.elapsed>=.08*(4-glade.pendingHud.length)){
        trailHud(0,time,level,lives,glade.pendingHud.shift());
      }
    }
    requestAnimationFrame(frame);return;
  }
  if(phase==='menu'){
    drawSelection(Math.min(.05,elapsedFrame),time);
    requestAnimationFrame(frame);return;
  }
  if(paused&&pausedFrame&&!portraitsNeedRefresh&&displayDensity===(globalThis.devicePixelRatio||1)){
    requestAnimationFrame(frame);return;
  }
  pausedFrame=paused;
  fitScene();
  if(portraitsNeedRefresh||displayDensity!==(globalThis.devicePixelRatio||1)){
    displayDensity=globalThis.devicePixelRatio||1;portraitsNeedRefresh=false;redrawPortraits();
  }
  if(config){
    if(phase==='level'&&!paused){
      const hadCheckpoint=level.checkpointReached,defeatedBefore=level.defeated,collectedBefore=level.collected;
      stepLevel(level,input,dt,config);
      flowerFrame(level,dt);
      if(!hadCheckpoint&&level.checkpointReached)saveCheckpoint();
      else if(level.defeated!==defeatedBefore||level.collected!==collectedBefore)saveLevelProgress();
      if(level.outcome==='boss')startBoss(level.hero);else if(level.outcome==='lose')respawn();
    }
    // Select the renderer after simulation: a level -> entry transition never
    // flashes the menu or an explanatory overlay for its first frame.
    if(phase==='departure')advanceDeparture(dt);
    if(phase==='departure'){
      drawDeparture(ctx,battleScene,departure.next,departure.transition,time,reduceMotion,trailLift(departure.next));
    }else if(phase==='boss-entry'){
      const advanced=advanceBossEntry(bossEntry,dt,paused);bossEntry=advanced.entry;
      drawBossEntry(ctx,level,boss,config,reduceMotion?0:time,bossEntry,time);
      if(advanced.done)openBossBattle();
    }else if(phase==='level'){
      drawLevel(ctx,level,config,reduceMotion?0:time,{moteTime:time,cameraY:trailLift()});
      if(level.passage==='mavka'){
        const edge=ctx.createLinearGradient(0,0,0,44);
        edge.addColorStop(0,'#153b36');edge.addColorStop(1,'#153b3600');
        ctx.fillStyle=edge;ctx.fillRect(-2000,0,5000,44);
      }
      trailHud(dt,time,level,lives);
    }
    else if(phase==='boss'){
      // Scenery can stay still while the party and the king remain animated.
      battleScene.actorTime=time;
      if(battleAnimation||locked)battleScene.idleTime=0;
      else if(!paused)battleScene.idleTime+=dt;
      drawBoss(ctx,boss,reduceMotion?0:time,focus,bossFlash,battleAnimation,null,battleScene);
      if(!paused){bossFlash=Math.max(0,bossFlash-dt);updateBattleAnimation(dt);}
    }else{
      const elapsed=time-menuOpenedAt;
      drawMenu(ctx,elapsed,reduceMotion);
    }
    hudTick+=dt;if(hudTick>.1){if(['level','boss'].includes(phase))updateHud();hudTick=0;}
  }
  requestAnimationFrame(frame);
}
async function initialize(){
  try{
    const response=await fetch(new URL('../data/game.json',import.meta.url));if(!response.ok)throw Error('config');config=await response.json();
    if(!config.heroes||!config.level||!config.boss)throw Error('config');
    menu();requestAnimationFrame(frame);
    // Prepare the texture while the player chooses a hero.
    globalThis.requestIdleCallback?.(()=>preparePaper(ctx));
  }catch{showOverlay(panel('<h1>Ліс зачекає.</h1><p>Не вдалося завантажити гру. Перевір з’єднання й онови сторінку.</p><button id="reload" class="primary">Спробувати ще</button>',true));$('#reload').addEventListener('click',()=>location.reload());}
}
if(phone){
  document.body.classList.add('phone');
  portrait.addEventListener('change',turnPhone);
  turnPhone();
}
const trailHud=createTrailHud({$,phone,input,names,reduceMotion,actionTimes,readHudChoice,saveHudChoice});
await initialize();
