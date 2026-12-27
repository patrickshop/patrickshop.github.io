'use strict';
(() => {
  // Public product reviews only. Keep a dated, anonymised snapshot for outages.
  const snapshot = {
  "totalItems": 2011,
  "totalGood": 2011,
  "totalBad": 0,
  "review": [
    {
      "type": "good",
      "date": "27.12.2026 15:27:00",
      "info": "+",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "26.12.2026 19:13:01",
      "info": "все быстро и супер удобно",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "26.12.2026 16:46:42",
      "info": "Все отлично ",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "26.12.2026 15:40:04",
      "info": "Быстро активировали. Спасибо!",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "26.12.2026 14:55:38",
      "info": "Спасибо",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "26.12.2026 14:54:41",
      "info": "Оперативно! ",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "25.12.2026 20:45:13",
      "info": "+",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "25.12.2026 19:10:40",
      "info": "Быстро, как всегда порадовали ",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "25.12.2026 13:35:49",
      "info": "все супер",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "25.12.2026 12:22:22",
      "info": "Всё прошло быстро и гладко. Продавца рекомендую ",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "25.12.2026 00:28:35",
      "info": "Всё прошло быстро и чётко, ребята на опыте. Оплатил и получил 12+1. Спасибо за работу и сертификат на скидку. Однозначно рекомендую эту команду профессионалов! Ксати ценник выгодный по рынку!",
      "owner_id": 1
    },
    {
      "type": "good",
      "date": "24.12.2026 22:04:39",
      "info": "The best seller!",
      "owner_id": 1
    }
  ],
  "at": 1798405594525
};

  const endpoint = 'https://api.digiseller.com/api/reviews?seller_id=1287358&product_id=5081832&owner_id=1&type=all&page=1&rows=12';
  const refreshMs = 15 * 60 * 1000;
  const cacheKey = 'patrickshop.5081832.plati.v1';
  const el = id => document.getElementById(id);
  const rail = el('review-list');
  const prev = el('review-prev'), next = el('review-next');
  const status = el('freshness');
  const number = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0');
  const plural = new Intl.PluralRules('ru');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let lastAttempt = 0, pending = false, current;

  function parse(data) {
    const reviews = data.review ?? data.reviews;
    const {totalItems, totalGood, totalBad} = data;
    if (!Array.isArray(reviews) || ![totalItems,totalGood,totalBad].every(n=>Number.isSafeInteger(n)&&n>=0)
      || totalItems !== totalGood + totalBad) throw Error('Invalid totals');
    const review = [];
    for (const r of reviews.slice(0,12)) {
      if (Number(r?.owner_id)!==1 || !['good','bad'].includes(r.type) || typeof r.info!=='string') continue;
      const date = /^(\d\d)\.(\d\d)\.(\d{4})/.exec(r.date);
      if (!date) continue;
      const info = r.info.replace(/<br\s*\/?>/gi,'\n').trim().slice(0,4000)
        .replace(/\b\S+@\S+\.\S+/g,'[скрыто]')
        .replace(/(?:\+?\d[\s()-]*){10,}/g,'[скрыто]');
      review.push({info,date:date[0],type:r.type,owner_id:1});
    }
    if (!review.length && totalItems) throw Error('Invalid review list');
    return {totalItems,totalGood,totalBad,review,at:data.at};
  }

  function navState(){
    prev.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollWidth - rail.clientWidth - rail.scrollLeft <= 2;
  }
  function move(direction){
    if (!rail.firstElementChild) return;
    const step = rail.firstElementChild.offsetWidth + parseFloat(getComputedStyle(rail).columnGap);
    const count = Math.max(1,Math.round(rail.clientWidth/step));
    rail.scrollBy({left:step*count*direction,behavior:motion.matches?'instant':'smooth'});
  }
  prev.onclick=()=>move(-1);
  next.onclick=()=>move(1);
  rail.addEventListener('scroll',navState,{passive:true});
  window.addEventListener('resize',navState);
  rail.addEventListener('keydown',e=>{
    if (e.key==='ArrowRight'||e.key==='ArrowLeft') {
      e.preventDefault();
      move(e.key==='ArrowLeft'?-1:1);
    }
  });

  function card(item){
    const article = document.createElement('article');
    const good = item.type==='good';
    const date = item.date.split('.').reverse().join('-');
    article.className = 'review'+(good?'':' negative');
    article.innerHTML = '<div class="meta"><span class="'+(good?'pos':'neg')+'"><svg aria-hidden="true"><use href="#thumb"/></svg>'+
      (good?'Положительный':'Отрицательный')+'</span><time></time></div><p></p>';
    const time = article.querySelector('time');
    time.dateTime = date;
    time.textContent = new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).replace(/\s*г\.$/,'');
    const p = article.querySelector('p');
    p.textContent = item.info || 'Оценка без комментария';
    if(item.info.length>110 || item.info.split('\n').length>3){
      const expand=document.createElement('button');
      article.classList.add('long');
      expand.className='expand';
      expand.textContent='Читать полностью';
      expand.setAttribute('aria-expanded','false');
      expand.onclick=()=>{
        const open=article.classList.toggle('expanded');
        expand.setAttribute('aria-expanded',String(open));
        expand.textContent=open?'Свернуть':'Читать полностью';
      };
      p.after(expand);
    }
    return article;
  }
  function draw(data){
    const {totalItems,totalGood,totalBad,review} = data;
    const word = {one:'отзыв',few:'отзыва',many:'отзывов',other:'отзыва'}[plural.select(totalItems)];
    el('review-count').textContent = number(totalItems)+' '+word+', '+number(totalBad)+' отрицательных';
    el('ratings').textContent = number(totalGood)+' положительных и '+number(totalBad)+' отрицательных на Plati.Market';
    if (JSON.stringify(current?.review)!==JSON.stringify(review)) {
      const firstVisible = rail.querySelector('article')?.getBoundingClientRect().width;
      const keep = firstVisible && rail.scrollLeft>5 ? rail.children[Math.round(rail.scrollLeft/(firstVisible+parseFloat(getComputedStyle(rail).columnGap)))]?.textContent : null;
      // Show only reviews with actual words; bare "+" ratings still count in the totals.
      const written = r=>/[\p{L}\p{N}]{2,}/u.test(r.info);
      const ordered = review.filter(written).length ? review.filter(written) : review;
      rail.replaceChildren(...ordered.map(card));
      if(!review.length) rail.textContent='У этого товара пока нет отзывов.';
      const anchor = keep && Array.from(rail.children).find(child=>child.textContent===keep);
      rail.scrollLeft = anchor ? anchor.offsetLeft : 0;
      navState();
    }
    current = data;
  }

  function offline(){
    const stamp = new Date(current.at).toLocaleString('ru-RU',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});
    status.textContent = 'Сохранённые отзывы от '+stamp+'. ';
    const retry = document.createElement('button');
    retry.textContent='Обновить';
    retry.onclick=refresh;
    status.append(retry);
  }
  async function refresh(){
    if (pending || document.hidden) return;
    pending=true;
    lastAttempt=Date.now();
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),9000);
    if(status.querySelector('button'))status.textContent='Обновляем отзывы…';
    try {
      const res = await fetch(endpoint,{signal:controller.signal,cache:'no-store',credentials:'omit',
        headers:{Accept:'application/json'},referrerPolicy:'no-referrer'});
      if (!res.ok) throw Error('Request failed');
      const body=await res.json();
      if(body.retval!==0) throw Error('API error');
      const data=parse({...body,at:Date.now()});
      draw(data);
      try {localStorage.setItem(cacheKey,JSON.stringify(data))} catch {}
      status.textContent='Последние отзывы, обновлено в '+new Date(data.at).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    } catch {offline()}
    finally {clearTimeout(timer);pending=false}
  }
  let initial=parse(snapshot);
  try {
    const cache = JSON.parse(localStorage.getItem(cacheKey));
    if (cache && Number.isFinite(cache.at) && cache.at>initial.at && cache.at<=Date.now()) initial=parse(cache);
  } catch {}
  draw(initial);
  refresh();
  setInterval(refresh,refreshMs);
  const resume=()=>{if(Date.now()-lastAttempt>=refreshMs) refresh()};
  document.addEventListener('visibilitychange',resume);
  window.addEventListener('pageshow',resume);
})();
