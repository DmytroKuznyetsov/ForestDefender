// Keep the initial screen recoverable even if a game module fails to load.
(async function bootForestDefender(){
  const game=document.getElementById('game');
  let finished=false;
  function showRetry(){
    if(finished||game.dataset.stage!=='loading')return;
    const overlay=document.getElementById('overlay');
    overlay.replaceChildren();
    const panel=document.createElement('div');panel.className='panel small-panel';
    const title=document.createElement('h1');title.textContent='Ліс зачекає.';
    const message=document.createElement('p');message.textContent='Гра не завантажилася. Спробуймо ще раз.';
    const retry=document.createElement('button');retry.className='primary';retry.textContent='Оновити гру';
    retry.addEventListener('click',()=>location.reload());
    panel.append(title,message,retry);overlay.append(panel);overlay.hidden=false;
  }
  const timer=setTimeout(showRetry,10000);
  try{
    await import('./main.js');
    finished=true;
  }catch(error){
    console.error('ForestDefender startup failed:',error);
    showRetry();
  }finally{clearTimeout(timer);}
})();
