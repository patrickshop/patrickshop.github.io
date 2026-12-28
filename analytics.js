'use strict';
// Site statistics in Yandex Metrika: visits, sources, search queries and the actions that matter.
// Nothing loads until COUNTER holds the counter number from metrika.yandex.ru.
(()=>{
const COUNTER=116153202;
if(!COUNTER)return;

window.ym=window.ym||function(){(window.ym.a=window.ym.a||[]).push(arguments)};
window.ym.l=Date.now();
window.ym(COUNTER,'init',{ssr:true,clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true,referrer:document.referrer,url:location.href});
// The counter script loads when the page is idle, so it never slows the first screen.
const load=()=>{const s=document.createElement('script');s.async=true;s.src='https://mc.yandex.ru/metrika/tag.js?id='+COUNTER;document.head.append(s)};
const start=()=>'requestIdleCallback' in window?requestIdleCallback(load,{timeout:3000}):setTimeout(load,1500);
// A page the browser loads ahead (hover on a link) counts only once the visitor actually opens it.
document.prerendering?document.addEventListener('prerenderingchange',start,{once:true}):start();

const goal=(name,params)=>window.ym(COUNTER,'reachGoal',name,params);
const page=location.pathname.split('/').pop().replace('.html','')||'index';
const place=el=>{
  const box=el.closest('#buybar,.site-header,.site-footer,.hero,.summary,.return-offer,#prices,#game-dialog,section[id]');
  return box?(box.id||box.className.split(' ')[0]):'page';
};

// Clicks: buying on Plati, Telegram, the channel, Xbox store links, terms and trailers.
document.addEventListener('click',event=>{
  const target=event.target instanceof Element?event.target:null;
  if(!target)return;
  const link=target.closest('a[href]');
  if(link){
    const href=link.href;
    if(href.includes('plati.market'))goal(href.includes('#reviews')?'plati_reviews':'buy_click',{page,place:place(link)});
    else if(href.includes('t.me/patrickshopxbox'))goal('channel_click',{page,place:place(link)});
    else if(href.includes('t.me/'))goal('telegram_click',{page,place:place(link)});
    else if(href.includes('xbox.com'))goal('xbox_link',{page});
  }
  const term=target.closest('#terms button');
  if(term)goal('term_select',{term:(term.querySelector('.t-name')||term).textContent.trim()});
  if(target.closest('#create-account'))goal('new_account_toggle');
  if(target.closest('.play-trailer'))goal('trailer_play');
  if(target.closest('#random-game'))goal('random_game');
},{capture:true,passive:true});

// Catalog search: the finished query, not every keystroke.
const search=document.getElementById('game-search');
if(search){
  let timer=0,last='';
  search.addEventListener('input',()=>{
    clearTimeout(timer);
    timer=setTimeout(()=>{
      const q=search.value.trim().toLowerCase();
      if(q.length>=2&&q!==last){last=q;goal('catalog_search',{query:q})}
    },1500);
  });
}

// Game card opened in the catalog dialog.
const dialog=document.getElementById('game-dialog');
if(dialog){
  new MutationObserver(()=>{
    if(!dialog.open)return;
    setTimeout(()=>{
      const title=(document.getElementById('game-title')||{}).textContent;
      goal('game_open',{game:(title||'').trim()});
    },300);
  }).observe(dialog,{attributes:true,attributeFilter:['open']});
}

// How far visitors read the purchase guide.
const guide=document.querySelectorAll('.guide>li,.guide>section,.guide>article');
if(guide.length&&'IntersectionObserver' in window){
  const seen=new Set();
  const watch=new IntersectionObserver(entries=>{
    for(const e of entries){
      if(!e.isIntersecting)continue;
      const step=[...guide].indexOf(e.target)+1;
      if(!seen.has(step)){seen.add(step);goal('guide_step',{step});watch.unobserve(e.target)}
    }
  },{threshold:.6});
  guide.forEach(el=>watch.observe(el));
}

// Cookie notice: shown once, the counter works either way, as Metrika itself requires a notice.
try{
  if(localStorage.getItem('cookie-ok'))return;
}catch(e){return}
const note=document.createElement('div');
note.className='cookie-note';
note.setAttribute('role','status');
note.innerHTML='<p>Сайт использует cookie и Яндекс Метрику, чтобы считать посещения. <a href="privacy.html">Подробнее</a></p><button type="button" class="btn ghost small">Понятно</button>';
note.querySelector('button').addEventListener('click',()=>{
  try{localStorage.setItem('cookie-ok','1')}catch(e){}
  note.remove();
});
const show=()=>document.body.append(note);
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',show):show();
})();
