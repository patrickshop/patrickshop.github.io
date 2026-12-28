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

  const endpoint = 'https://api.digiseller.com/api/reviews?seller_id=1287358&product_id=5081832&owner_id=1&type=all&page=1&rows=50';
  const refreshMs = 15 * 60 * 1000;
  const cacheKey = 'patrickshop.5081832.plati.v2';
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
    for (const r of reviews.slice(0,50)) {
      if (Number(r?.owner_id)!==1 || !['good','bad'].includes(r.type) || typeof r.info!=='string') continue;
      const date = /^(\d\d)\.(\d\d)\.(\d{4})(?: \d\d:\d\d:\d\d)?/.exec(r.date);
      if (!date) continue;
      const info = r.info.replace(/<br\s*\/?>/gi,'\n').trim().slice(0,4000)
        .replace(/\b\S+@\S+\.\S+/g,'[скрыто]')
        .replace(/(?:\+?\d[\s()-]*){10,}/g,'[скрыто]');
      review.push({info,date:date[0],type:r.type,owner_id:1});
    }
    if (!review.length && totalItems) throw Error('Invalid review list');
    return {totalItems,totalGood,totalBad,review,at:data.at};
  }

  function card(item){
    const article = document.createElement('article');
    const good = item.type==='good';
    const date = item.date.slice(0,10).split('.').reverse().join('-');
    article.className = 'review'+(good?'':' negative');
    article.innerHTML = '<div class="meta"><span class="'+(good?'pos':'neg')+'"><svg aria-hidden="true"><use href="#thumb"/></svg>'+
      (good?'Положительный':'Отрицательный')+'</span><time></time></div><p></p>';
    const time = article.querySelector('time');
    time.dateTime = date+(item.date.length>10?'T'+item.date.slice(11):'');
    time.textContent = new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'}).replace(/\s*г\.$/,'');
    const p = article.querySelector('p');
    p.textContent = !item.info||item.info==='+'||item.info==='-'?'Оценка без комментария':item.info;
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
  const sort=el('review-sort'),hint=el('sort-info');
  const stamp=r=>r.date.slice(0,10).split('.').reverse().join('')+r.date.slice(11);
  const recent=(a,b)=>stamp(b).localeCompare(stamp(a));
  const pageChoice=el('review-page'),pager=el('review-pages');
  const archive=new Map();
  const size=10;
  let page=0,activeRequest;
  if(sort){
    sort.onchange=()=>{page=0;render()};
    prev.onclick=()=>go(page-1);
    next.onclick=()=>go(page+1);
    pageChoice.onchange=()=>go(Number(pageChoice.value));
  }
  function go(number){
    page=number;
    render();
    el('reviews').scrollIntoView({block:'start'});
  }
  async function batch(index,type,signal){
    if(!index&&type==='all')return current.review;
    const key=type+index;
    if(archive.has(key))return archive.get(key);
    const url=new URL(endpoint);
    url.searchParams.set('page',index+1);
    url.searchParams.set('type',type);
    const res=await fetch(url,{headers:{Accept:'application/json'},credentials:'omit',signal,referrerPolicy:'no-referrer'});
    if(!res.ok)throw Error('Reviews unavailable');
    const body=await res.json();
    if(body.retval!==0)throw Error('API error');
    const items=parse(body).review;
    if(!signal.aborted)archive.set(key,items);
    return items;
  }
  // Request only the 50-record batches intersecting the visible range.
  async function range(start,end,type,signal){
    const first=Math.floor(start/50);
    const jobs=[];
    for(let i=first;i*50<end;i++)jobs.push(batch(i,type,signal));
    return (await Promise.all(jobs)).flat().slice(start-first*50,end-first*50);
  }
  async function render(){
    if(!rail)return;
    const {totalItems,totalBad,totalGood,review}=current;
    if(!sort){
      const written=review.filter(r=>/[\p{L}\p{N}]{2,}/u.test(r.info));
      rail.replaceChildren(...(written.length?written:review).slice(0,3).map(card));
      return;
    }
    activeRequest?.abort();
    const request=new AbortController();
    activeRequest=request;
    const mode=sort.value;
    const pages=Math.ceil(totalItems/size);
    page=Math.max(0,Math.min(page,pages-1));
    const offset=page*size,end=Math.min(totalItems,offset+size);
    pager.hidden=pages<=1;
    if(pageChoice.length!==pages){
      pageChoice.replaceChildren(...Array.from({length:pages},(_,i)=>new Option((i+1)+' из '+pages,String(i))));
    }
    pageChoice.value=String(page);
    prev.disabled=page===0;
    next.disabled=page>=pages-1;
    rail.setAttribute('aria-busy','true');
    hint.textContent='Загружаем отзывы…';
    const timeout=setTimeout(()=>request.abort(),9000);
    try{
      const signal=request.signal;
      let items,note='';
      if(mode==='old'){
        items=(await range(totalItems-end,totalItems-offset,'all',signal)).reverse();
      }else if(mode==='long'){
        const group=await batch(Math.floor(offset/50),'all',signal);
        items=group.slice().sort((a,b)=>b.info.length-a.info.length||recent(a,b)).slice(offset%50,offset%50+size);
        note='По длине текста в каждой группе из 50 отзывов.';
      }else if((mode==='bad'||mode==='good')&&totalBad&&totalGood){
        const split=mode==='bad'?totalBad:totalGood;
        items=offset<split?await range(offset,Math.min(split,end),mode,signal):[];
        if(end>split)items.push(...await range(Math.max(offset-split,0),end-split,mode==='bad'?'good':'bad',signal));
      }else{
        items=await range(offset,end,'all',signal);
        if(mode==='bad'&&!totalBad)note='Отрицательных отзывов пока нет.';
        if(mode==='good'&&!totalGood)note='Положительных отзывов пока нет.';
      }
      if(request!==activeRequest)return;
      if(!items.length&&totalItems)throw Error('No cached page');
      rail.replaceChildren(...items.map(card));
      if(!totalItems)rail.textContent='У этого товара пока нет отзывов.';
      hint.textContent=note;
    }catch{
      if(request!==activeRequest)return;
      rail.replaceChildren();
      hint.textContent='Не удалось загрузить эту страницу. ';
      const retry=document.createElement('button');
      retry.className='more';
      retry.textContent='Повторить';
      retry.onclick=render;
      hint.append(retry);
    }finally{
      clearTimeout(timeout);
      if(request===activeRequest)rail.removeAttribute('aria-busy');
    }
  }
  function draw(data){
    const {totalItems,totalGood,totalBad}=data;
    const word={one:'отзыв',few:'отзыва',many:'отзывов',other:'отзыва'}[plural.select(totalItems)];
    if(el('review-count'))el('review-count').textContent=number(totalItems)+' '+word+', '+number(totalBad)+' отрицательных';
    if(el('about-count'))el('about-count').textContent=number(totalItems)+' '+word+' на Plati.Market →';
    if(el('ratings'))el('ratings').textContent=number(totalGood)+' положительных и '+number(totalBad)+' отрицательных на Plati.Market';
    const changed=JSON.stringify(current?.review)!==JSON.stringify(data.review)||totalItems!==current?.totalItems;
    current=data;
    if(changed){archive.clear();render()}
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
