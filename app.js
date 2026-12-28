'use strict';
(() => {
  if(document.querySelector('.hero')){
    const legacy={'#reviews':'reviews.html','#catalog':'catalog.html','#how':'how.html','#questions':'help.html'};
    const destination=legacy[location.hash];
    if(destination)location.replace(destination);
  }
  const offerKey='patrickshop.offer';
  function loadChoice(){
    try{return JSON.parse(sessionStorage.getItem(offerKey))||{}}catch{return {}}
  }
  function displayChoice(choice){
    if(!choice.label)return;
    document.querySelectorAll('[data-choice]').forEach(node=>node.textContent=choice.label);
    document.querySelectorAll('.return-offer a').forEach(node=>node.textContent='К выбранному сроку');
    const text='Здравствуйте! Хочу уточнить условия Xbox Game Pass Ultimate. '+choice.label+'. Подскажите, как оформить заказ?';
    document.querySelectorAll('a[href^="https://t.me/patrickshop1"]').forEach(a=>a.href='https://t.me/patrickshop1?text='+encodeURIComponent(text));
  }
  window.shopOffer={load:loadChoice,save(choice){
    try{sessionStorage.setItem(offerKey,JSON.stringify(choice))}catch{}
    displayChoice(choice);
  }};
  displayChoice(loadChoice());
  window.addEventListener('pageshow',e=>{if(e.persisted)displayChoice(loadChoice())});

  // Motion-only enhancements are keyed off this class, so without JS or with
  // reduced motion everything is simply shown in its final state.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.documentElement.classList.add('motion');
    const steps = document.querySelector('.steps');
    if (steps && 'IntersectionObserver' in window) {
      const seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        steps.classList.add('in-view');
        seen.disconnect();
      }, {threshold: 0.4});
      seen.observe(steps);
    } else steps?.classList.add('in-view');
  }

  // Support works 10:00–00:00 Moscow time, every day.
  const moscowHour = () => Number(new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Moscow', hour: '2-digit', hourCycle: 'h23'}).format(new Date()));
  const support = () => {
    const online = moscowHour() >= 10;
    document.querySelectorAll('[data-support-dot]').forEach(dot => {
      dot.hidden = false;
      dot.classList.toggle('online', online);
      dot.title = online ? 'Поддержка на связи' : 'Поддержка ответит с 10:00 по Москве';
    });
    document.querySelectorAll('[data-support]').forEach(line => {
      line.hidden = false;
      line.querySelector('[data-support-text]').textContent =
        online ? 'Сейчас на связи, до 00:00 по Москве' : 'Сейчас не на связи, ответим с 10:00 по Москве';
    });
  };
  support();
  setInterval(support, 60 * 1000);

  const burger = document.getElementById('burger');
  const nav = document.getElementById('links');
  const setMenu = open => {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Меню');
    burger.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  };
  burger.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  nav.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('click', e => {
    if (nav.classList.contains('open') && !nav.contains(e.target) && !burger.contains(e.target)) setMenu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); }
  });
})();

(()=>{
  const hero=document.querySelector('.hero');
  if(!hero)return;
  const scenes=[...hero.querySelectorAll('.hero-art')];
  // Other backgrounds load only after the page itself, so the first screen appears faster.
  const later=()=>scenes.forEach(img=>{if(img.dataset.src){img.src=img.dataset.src;img.removeAttribute('data-src')}});
  if(document.readyState==='complete')setTimeout(later,600);else addEventListener('load',()=>setTimeout(later,600),{once:true});
  const buttons=[...hero.querySelectorAll('.scene-controls [aria-pressed]')];
  const pause=document.getElementById('pause-art');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let active=0,stopped=false,visible=false,timer;
  function schedule(){
    clearTimeout(timer);
    pause.hidden=reduced.matches;
    pause.setAttribute('aria-label',stopped?'Возобновить смену фона':'Остановить смену фона');
    pause.classList.toggle('stopped',stopped);
    if(visible&&!stopped&&!reduced.matches&&!document.hidden)timer=setTimeout(()=>show((active+1)%scenes.length),8500);
  }
  function show(index){
    later();active=index;
    scenes.forEach((s,i)=>{
      s.classList.toggle('active',i===active);
      buttons[i].setAttribute('aria-pressed',String(i===active));
    });
    schedule();
  }
  buttons.forEach((button,i)=>button.onclick=()=>show(i));
  pause.onclick=()=>{stopped=!stopped;schedule()};
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;schedule()}).observe(hero);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  hero.addEventListener('pointermove',e=>{
    if(reduced.matches||e.pointerType!=='mouse')return;
    hero.style.setProperty('--shift',((e.clientX/innerWidth-.5)*12)+'px');
  });
  hero.onpointerleave=()=>hero.style.setProperty('--shift','0px');
})();

// Step illustrations play once, when they are mostly on screen.
(()=>{
  const arts=document.querySelectorAll('.step-art');
  if(!arts.length||!document.documentElement.classList.contains('motion'))return;
  const seen=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){e.target.classList.add('play');seen.unobserve(e.target)}
  },{threshold:.6});
  arts.forEach(a=>seen.observe(a));
})();
