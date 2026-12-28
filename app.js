'use strict';
// Chrome, Edge and Yandex Browser start loading a page of the site as soon as the pointer rests on its link
// (or a finger touches it), so the click opens it almost at once. Other browsers ignore this.
(()=>{
  if(!HTMLScriptElement.supports?.('speculationrules'))return;
  const rules=document.createElement('script');
  rules.type='speculationrules';
  rules.textContent=JSON.stringify({prerender:[{where:{and:[{href_matches:'/*'},{not:{href_matches:'*.json'}},
    {not:{selector_matches:'[target=_blank],[download]'}}]},eagerness:'moderate'}]});
  document.head.append(rules);
})();
(() => {
  if(document.querySelector('.hero')){
    const legacy={'#reviews':'reviews','#catalog':'catalog','#how':'how','#questions':'help'};
    const destination=legacy[location.hash];
    if(destination)location.replace(destination);
  }
  const offerKey='patrickshop.offer';
  function loadChoice(){
    try{return JSON.parse(sessionStorage.getItem(offerKey))||{}}catch{return {}}
  }
  // The how-to page shows schematic Plati.Market screens; they carry the visitor's own term and price.
  function fillMock(choice){
    const mocks=document.querySelectorAll('[data-mock-term]');
    if(!mocks.length||!choice.n)return;
    const n=choice.n,word=n===1?'МЕСЯЦ':n<5?'МЕСЯЦА':'МЕСЯЦЕВ';
    const term=n+' '+word+(choice.bonus?' + 1 БОНУСНЫЙ МЕСЯЦ':'')+' Ultimate ('+(choice.account==='new'?'НОВЫЙ аккаунт':'Любой аккаунт без активной подписки')+')';
    mocks.forEach(m=>m.textContent=term);
    if(choice.price)document.querySelectorAll('[data-mock-price]').forEach(m=>m.textContent=new Intl.NumberFormat('ru-RU',{useGrouping:'always'}).format(choice.price)+'\u00a0₽');
    document.querySelectorAll('[data-mock-create]').forEach(m=>m.classList.toggle('on',!!choice.create));
  }
  function displayChoice(choice){
    fillMock(choice);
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
  // Give the phone a moment after the first screen before fetching ~250 KB of other backgrounds.
  const idle=()=>setTimeout(()=>(window.requestIdleCallback||setTimeout)(later,{timeout:3000}),2500);
  if(document.readyState==='complete')idle();else addEventListener('load',idle,{once:true});
  const buttons=[...hero.querySelectorAll('.scene-controls [aria-pressed]')];
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Picking a background by hand keeps it; hovering or focusing the hero pauses the rotation.
  let active=0,stopped=false,held=false,visible=false,timer;
  function schedule(){
    clearTimeout(timer);
    if(visible&&!stopped&&!held&&!reduced.matches&&!document.hidden)timer=setTimeout(()=>show((active+1)%scenes.length),8500);
  }
  function show(index){
    later();active=index;
    scenes.forEach((s,i)=>{
      s.classList.toggle('active',i===active);
      buttons[i].setAttribute('aria-pressed',String(i===active));
    });
    schedule();
  }
  buttons.forEach((button,i)=>button.onclick=()=>{stopped=true;show(i)});
  const hold=on=>{held=on;schedule()};
  hero.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hold(true)});
  hero.addEventListener('pointerleave',()=>hold(false));
  hero.addEventListener('focusin',()=>hold(true));
  hero.addEventListener('focusout',e=>{if(!hero.contains(e.relatedTarget))hold(false)});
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
