'use strict';
// Game Pass catalog: search + "coming soon" / "leaving soon" shelves.
// Data comes from data/gamepass.json, made by tools/update-gamepass.py.
(() => {
  const section = document.getElementById('catalog');
  const picks=document.getElementById('picks');
  const input = document.getElementById('game-search');
  const results = document.getElementById('search-results');
  const status = document.getElementById('search-status');
  const viewports=[matchMedia('(max-width:600px)'),matchMedia('(max-width:820px)'),matchMedia('(max-width:1060px)')];
  const pageSize=()=>viewports[0].matches?6:viewports[1].matches?9:viewports[2].matches?12:15;
  let limit=pageSize();
  const dialog=document.getElementById('game-dialog');
  const mediaCache=new Map();
  let player,playerScript,activeGame;
  const pager=section?.querySelector('.game-pages');
  const back=document.getElementById('games-back'),next=document.getElementById('games-next');
  const pageChoice=document.getElementById('game-page');
  const genre=document.getElementById('genre'),platform=document.getElementById('platform');
  const random=document.getElementById('random-game');
  const clear=document.getElementById('clear-games');
  const labels={'Action & adventure':'Экшен и приключения',Simulation:'Симуляторы',Shooter:'Шутеры',Strategy:'Стратегии','Role playing':'Ролевые игры','Multi-player Online Battle Arena':'MOBA','Racing & flying':'Гонки и полёты',Classics:'Классика','Puzzle & trivia':'Головоломки','Family & kids':'Семейные',Fighting:'Файтинги',Platformer:'Платформеры',Other:'Другие',Sports:'Спорт','Card & board':'Карточные и настольные'};
  let found=[],page=0,lastPick;
  let data = null, loading = null, index = [];

  const normalize = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[™®©]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9а-яё]+/g, ' ').trim();
  const slug = s => normalize(s).replace(/\s+/g, '-') || 'game';
  const storeUrl = (id, title) => 'https://www.xbox.com/en-US/games/store/' + slug(title) + '/' + id;
  const searchUrl = q => 'https://www.xbox.com/en-US/search?q=' + encodeURIComponent(q);
  const poster = (url, w) => url ? url + '?q=85&w=' + w + '&h=' + Math.round(w * 1.5) : '';

  // Russian search: «форза», «хейло», «киберпанк», «колда», а также текст, набранный не в той раскладке.
  const ALIASES={'колда':'call of duty','калда':'call of duty','кода':'call of duty','cod':'call of duty','фифа':'ea sports fc','fifa':'ea sports fc','фс':'ea sports fc',
    'гта':'grand theft auto','gta':'grand theft auto','ведьмак':'witcher',
    'море воров':'sea of thieves','си оф фивс':'sea of thieves','эпоха империй':'age of empires','аое':'age of empires',
    'мк':'mortal kombat','бф':'battlefield','нфс':'need for speed','фф':'final fantasy','дбд':'dead by daylight',
    'звездные войны':'star wars','звёздные войны':'star wars','человек паук':'spider man','гарри поттер':'hogwarts',
    'авиасимулятор':'flight simulator','майн':'minecraft','обитель зла':'resident evil','резик':'resident evil',
    'ассасин':'assassin','асасин':'assassin','крид':'creed','якудза':'yakuza','дьябло':'diablo','фортнайт':'fortnite',
    'симс':'sims','гирсы':'gears','хало':'halo','хейло':'halo','фейбл':'fable','форца':'forza'};
  const RU='ёйцукенгшщзхъфывапролджэячсмитьбю',EN='`qwertyuiop[]asdfghjkl;\'zxcvbnm,.';
  const swapLayout=s=>[...s].map(ch=>{const i=EN.indexOf(ch);if(i>=0)return RU[i];const j=RU.indexOf(ch);return j>=0?EN[j]:ch}).join('');
  const TRANSLIT={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sch',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
  const toLatin=s=>[...s].map(ch=>TRANSLIT[ch]??ch).join('');
  // How a word sounds, roughly: consonants only, with the letters Russians and English spell differently made equal.
  const sound=w=>w.replace(/^kn/,'n').replace(/tch/g,'ch').replace(/dzh|dj/g,'j').replace(/zh/g,'j').replace(/shch|sch/g,'sh')
    .replace(/ch/g,'4').replace(/sh/g,'5').replace(/ph/g,'f').replace(/gh/g,'').replace(/kh/g,'h').replace(/th/g,'t')
    .replace(/ck/g,'k').replace(/c(?=[eiy])/g,'s').replace(/qu/g,'kv').replace(/q/g,'k').replace(/x/g,'ks').replace(/w/g,'v').replace(/c/g,'k').replace(/z/g,'s')
    .replace(/[aeiouy]/g,'').replace(/(.)\1+/g,'$1');
  const near=(a,b)=>{ // at most one letter added, dropped or changed
    if(Math.abs(a.length-b.length)>1)return false;
    let i=0,j=0,edits=0;
    while(i<a.length&&j<b.length){
      if(a[i]===b[j]){i++;j++;continue}
      if(++edits>1)return false;
      if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}
    }
    return edits+(a.length-i)+(b.length-j)<=1;
  };
  function expand(q){
    let out=' '+q+' ';
    for(const [ru,en] of Object.entries(ALIASES))out=out.split(' '+normalize(ru)+' ').join(' '+en+' ');
    return out.trim();
  }
  // 0 is the best match: the title starts with the word and it sounds the same; -1 means no match.
  function soundScore(g,q){
    const words=toLatin(q).split(' ').map(sound).filter(w=>w.length>=2);
    if(!words.length)return -1;
    g.sounds??=g.key.split(' ').map(sound).filter(Boolean);
    let score=0;
    for(const w of words){
      let best=-1;
      g.sounds.forEach((t,i)=>{
        const kind=t===w?0:(w.length>=3||words.length>1)&&t.startsWith(w)?1:w.length>=5&&near(w,t)?2:-1;
        if(kind>=0){const s=kind*2+(i===0?0:1);if(best<0||s<best)best=s}
      });
      if(best<0)return -1;
      score+=best;
    }
    return score;
  }
  const platforms=g=>[g.one&&'Xbox One',g.series&&'Xbox Series X|S',g.pc&&'ПК'].filter(Boolean).join(' · ');
  // Hover preview: on a computer, resting the mouse on a cover plays a few silent seconds of the trailer.
  const canPreview=matchMedia('(hover: hover) and (pointer: fine)');
  const calm=matchMedia('(prefers-reduced-motion: reduce)');
  let preview=null;
  function media(id){
    const key=id.slice(-1);
    if(!mediaCache.has(key))mediaCache.set(key,fetch('data/media/'+key+'.json').then(r=>{
      if(!r.ok)throw Error('Missing media');
      return r.json();
    }));
    return mediaCache.get(key).then(m=>m[id]);
  }
  function stopPreview(){
    if(!preview)return;
    clearTimeout(preview.timer);
    preview.hls?.destroy();
    if(preview.video){preview.video.pause();preview.video.removeAttribute('src');preview.video.remove()}
    preview.button.classList.remove('previewing');
    preview=null;
  }
  function startPreview(button,frame,id){
    if(!canPreview.matches||calm.matches||navigator.connection?.saveData)return;
    stopPreview();
    const p=preview={button};
    p.timer=setTimeout(async()=>{
      try{
        const detail=await media(id);
        if(preview!==p||!detail?.trailer)return;
        const video=document.createElement('video');
        video.className='preview';video.muted=true;video.playsInline=true;video.loop=true;
        video.setAttribute('aria-hidden','true');
        video.addEventListener('playing',()=>{if(preview===p)button.classList.add('previewing')},{once:true});
        p.video=video;frame.append(video);
        const go=()=>{if(preview===p)video.play().catch(()=>{})};
        if(window.MediaSource){
          await loadPlayer();
          if(preview!==p)return;
          if(window.Hls?.isSupported()){
            const hls=p.hls=new Hls({capLevelToPlayerSize:true,startPosition:5,maxBufferLength:8});
            hls.on(Hls.Events.MANIFEST_PARSED,go);
            hls.on(Hls.Events.ERROR,(_,e)=>{if(e.fatal&&preview===p)stopPreview()});
            hls.loadSource(detail.trailer);hls.attachMedia(video);
            return;
          }
        }
        if(!video.canPlayType('application/vnd.apple.mpegurl'))return stopPreview();
        video.addEventListener('loadedmetadata',()=>{video.currentTime=5;go()},{once:true});
        video.src=detail.trailer;
      }catch{if(preview===p)stopPreview()}
    },650);
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopPreview()});

  initDialog();
  if(picks){
    // A small file made at build time; the full catalog loads only if someone opens a game.
    const fill=list=>picks.replaceChildren(...list.map(([id,title,img])=>card({id,title,img},{width:360})));
    const fromCatalog=()=>fetch('data/gamepass.json').then(r=>r.json()).then(json=>{
      data=json;
      const choices=['9NP1P1WFS0LB','9NKX70BBCDRN','9N116V0599HB','9P4NJFH17MRT','9PH9X0760B0T','9NXVC0482QS5'];
      const available=new Set([...data.console,...data.pc]);
      fill([...new Set([...choices,...data.console])].filter(id=>available.has(id)&&data.games[id]?.[1]).slice(0,6)
        .map(id=>[id,...data.games[id]]));
    });
    fetch('data/picks.json').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(fill)
      .catch(fromCatalog).catch(()=>picks.closest('section').hidden=true);
    return;
  }
  if(!section)return;
  function load() {
    if (!loading) {
      loading = fetch('data/gamepass.json', {cache: 'no-cache'})
        .then(r => { if (!r.ok) throw Error('HTTP ' + r.status); return r.json(); })
        .then(json => {
          data = json;
          const consoleSet = new Set(json.console), pcSet = new Set(json.pc);
          index = [...new Set([...json.console, ...json.pc])].map(id => {
            const [title, img, category,,compat=[]] = json.games[id];
            return {id, title, img, category, key: normalize(title), one:consoleSet.has(id)&&compat.includes("ConsoleGen8"), series:consoleSet.has(id)&&compat.includes("ConsoleGen9"), pc: pcSet.has(id)};
          });
          const categories=[...new Set(index.map(g=>g.category).filter(Boolean))];
          categories.sort((a,b)=>(labels[a]||a).localeCompare(labels[b]||b,'ru'));
          genre.append(...categories.map(c=>new Option(labels[c]||c,c)));
          const recommendation=new URLSearchParams(location.search).get('game');
          if(recommendation)input.value=recommendation;
          renderShelves();
          const updated = new Date(json.updated + 'T12:00:00');
          document.getElementById('catalog-date').textContent = 'Данные каталога Xbox (США) от ' +
            updated.toLocaleDateString('ru-RU', {day: 'numeric', month: 'long', year: 'numeric'}).replace(/\s*г\.$/, '') +
            '. Набор игр в других регионах может немного отличаться.';
          search();
        })
        .catch(() => {
          status.replaceChildren('Не удалось загрузить каталог. ', link(searchUrl(input.value.trim()), 'Проверь игру на xbox.com'));
          section.classList.add('catalog-failed');random.disabled=genre.disabled=platform.disabled=true;
        });
    }
    return loading;
  }

  function link(href, text) {
    const a = document.createElement('a');
    a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = text;
    return a;
  }


  function card(game, {width, meta}) {
    const li = document.createElement('li');
    const a = document.createElement('button');
    a.type='button';
    a.className='cover';
    a.setAttribute('aria-haspopup','dialog');
    a.dataset.game=game.id;
    a.onclick=()=>{stopPreview();openGame(game)};
    const frame=document.createElement('span');
    frame.className='poster';
    const img = document.createElement('img');
    img.onerror=()=>{frame.textContent=game.title};
    img.src=poster(game.img,width);img.alt='';img.loading='lazy';img.decoding='async';
    img.width=width;img.height=width*1.5;
    frame.append(img);
    a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')startPreview(a,frame,game.id)});
    a.addEventListener('pointerleave',()=>{if(preview?.button===a)stopPreview()});
    const name=document.createElement('b');
    name.textContent=game.title;
    a.append(frame,name);
    if(meta){const m=document.createElement('small');m.textContent=meta;a.append(m)}
    li.append(a);
    return li;
  }

  function renderPage(requested=0){
    const count=Math.ceil(found.length/limit);
    page=Math.max(0,Math.min(requested,count-1));
    const start=page*limit;
    const batch=found.slice(start,start+limit);
    results.replaceChildren(...batch.map(g=>card(g,{width:480,meta:labels[g.category]||g.category})));
    results.classList.toggle('paged',count>1);
    pager.hidden=count<=1;
    if(pager.hidden)return;
    if(pageChoice.length!==count){
      pageChoice.replaceChildren(...Array.from({length:count},(_,i)=>new Option((i+1)+' из '+count,String(i))));
    }
    pageChoice.value=String(page);
    back.disabled=page===0;
    next.disabled=page===count-1;
    status.textContent='Игры '+(start+1)+'–'+(start+batch.length)+' из '+found.length;
  }
  function turnPage(n){
    renderPage(n);
    if(status.getBoundingClientRect().top<0)status.scrollIntoView({block:'start'});
  }
  back.onclick=()=>turnPage(page-1);
  next.onclick=()=>turnPage(page+1);
  pageChoice.onchange=()=>turnPage(Number(pageChoice.value));
  viewports.forEach(m=>m.addEventListener('change',()=>{
    const first=page*limit;
    limit=pageSize();
    if(found.length)renderPage(Math.floor(first/limit));
  }));
  function search(){
    if(!data){if(section.classList.contains('catalog-failed'))return;status.textContent='Загружаем каталог…';load();return}
    const q=normalize(input.value);
    const active=q||genre.value||platform.value;
    clear.hidden=!active;
    results.replaceChildren();
    pager.hidden=true;
    found=[];
    page=0;
    status.textContent='';

    const fits=g=>(!platform.value||g[platform.value])&&(!genre.value||g.category===genre.value);
    // Short words must start a word in the title: «fc» should not find «UFC».
    const has=(g,w)=>w.length>=4?g.key.includes(w):(' '+g.key).includes(' '+w);
    const exact=text=>{const words=text.split(' ');return index.filter(g=>fits(g)&&words.every(w=>has(g,w)))};
    const byName=text=>(a,b)=>(b.key.startsWith(text)-a.key.startsWith(text))||a.key.length-b.key.length;
    const wanted=expand(q);
    found=exact(wanted);
    if(q)found.sort(byName(wanted));
    // Nothing by the letters: try the other keyboard layout, then how the name sounds («форза» → Forza).
    if(q&&found.length<3){
      const swapped=expand(normalize(swapLayout(input.value.toLowerCase())));
      const extra=found.length?[]:exact(swapped).sort(byName(swapped));
      if(/[а-яё]/.test(wanted))extra.push(...index.filter(fits).map(g=>[g,soundScore(g,wanted)]).filter(x=>x[1]>=0)
        .sort((a,b)=>a[1]-b[1]||a[0].key.length-b[0].key.length).map(x=>x[0]));
      const seen=new Set(found);
      for(const g of extra)if(!seen.has(g)){seen.add(g);found.push(g)}
    }
    random.disabled=!found.length;
    if(!found.length){
      status.textContent='Ничего не найдено. Попробуй другое написание или измени фильтры. ';
      if(q)status.append(link(searchUrl(input.value.trim()),'Проверить на Xbox'));
      return;
    }
    status.textContent='Найдено игр — '+found.length;
    renderPage();
  }
  random.onclick=async()=>{
    const pending=!!timer;
    clearTimeout(timer);
    await load();
    if(!data)return;
    if(pending)search();
    const pool=found.length>1?found.filter(g=>g!==lastPick):found;
    if(!pool.length)return;
    lastPick=pool[Math.floor(Math.random()*pool.length)];
    openGame(lastPick);
  };
  genre.onchange=platform.onchange=()=>{clearTimeout(timer);search()};
  input.form.onreset=()=>{clearTimeout(timer);setTimeout(()=>search(),0)};

  function stopVideo(){
    const video=dialog.querySelector('video');
    player?.destroy();
    player=null;
    video.onerror=null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.hidden=true;
    dialog.querySelector('#game-art').hidden=false;
  }

  function initDialog(){
    dialog.addEventListener('cancel',stopVideo);
    dialog.querySelector('.dismiss').onclick=()=>dialog.close();
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
    dialog.addEventListener('close',()=>{
      activeGame=null;
      stopVideo();
    });
    dialog.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.tagName==='VIDEO')return;
      const photos=[...dialog.querySelectorAll('.game-photos button')];
      if(!photos.length)return;
      e.preventDefault();
      const i=photos.findIndex(b=>b.getAttribute('aria-pressed')==='true');
      const to=(i+(e.key==='ArrowRight'?1:-1)+photos.length)%photos.length;
      photos[to].click();
      photos[to].focus({preventScroll:true});
      photos[to].scrollIntoView({block:'nearest',inline:'nearest'});
    });
  }

  function loadPlayer(){
    if(!playerScript)playerScript=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src='assets/hls.min.js';
      script.onload=resolve;
      script.onerror=()=>{playerScript=null;reject(Error('Player unavailable'))};
      document.head.append(script);
    });
    return playerScript;
  }

  async function playTrailer(url,token){
    const video=dialog.querySelector('video');
    const play=dialog.querySelector('.play-trailer');
    const notice=dialog.querySelector('.game-notice');
    play.hidden=true;
    dialog.querySelector('#game-art').hidden=true;
    video.hidden=false;
    notice.textContent='Загружаем трейлер…';
    const valid=()=>activeGame===token&&!video.hidden;
    function failed(){
      if(!valid())return;
      stopVideo();
      notice.textContent='Трейлер временно недоступен. Посмотри скриншоты или открой страницу Xbox.';
    }
    function start(){
      if(!valid())return;
      notice.textContent='';
      video.play().catch(e=>{if(e.name!=='NotAllowedError'&&e.name!=='AbortError')failed()});
    }
    video.onerror=failed;
    function nativePlayback(){
      if(!valid())return;
      if(!video.canPlayType('application/vnd.apple.mpegurl'))return failed();
      video.src=url;
      start();
    }
    if(!window.MediaSource)return nativePlayback();
    try{
      await loadPlayer();
      if(!valid())return;
      if(!window.Hls?.isSupported())return nativePlayback();
      player=new Hls({capLevelToPlayerSize:true,maxBufferLength:18});
      player.on(Hls.Events.ERROR,(_,error)=>{if(error.fatal)failed()});
      player.on(Hls.Events.MANIFEST_PARSED,start);
      player.loadSource(url);
      player.attachMedia(video);
    }catch{nativePlayback()}
  }

  // Game pages are built when the site is published; locally the map is missing and the link stays hidden.
  let slugMap;
  const slugs=()=>slugMap||(slugMap=fetch('data/slugs.json').then(r=>r.ok?r.json():{}).catch(()=>({})));
  async function openGame(game){
    const token=activeGame={};
    const id=game.id;
    if(!data){   // the home page shelf: the full catalog is fetched on the first click only
      try{data=await fetch('data/gamepass.json').then(r=>r.json())}catch{return}
      if(token!==activeGame)return;
    }
    const [title,img,category,date,compat=[]]=data.games[id];
    const devices=platforms({one:compat.includes('ConsoleGen8'),series:compat.includes('ConsoleGen9'),pc:data.pc.includes(id)});
    const art=dialog.querySelector('#game-art'),photos=dialog.querySelector('.game-photos');
    const play=dialog.querySelector('.play-trailer'),notice=dialog.querySelector('.game-notice');
    const facts=dialog.querySelector('.game-facts'),description=dialog.querySelector('.game-summary');
    const coming=data.coming.includes(id);
    dialog.querySelector('#game-title').textContent=title;
    dialog.querySelector('.game-meta').textContent=[coming?'Скоро в Game Pass':data.leaving.includes(id)?'Скоро покинет Game Pass':'',labels[category]||category,devices].filter(Boolean).join(' · ');
    dialog.querySelector('.xbox-link').href=storeUrl(id,title);
    const pageLink=dialog.querySelector('.game-page-link');
    if(pageLink){
      pageLink.hidden=true;
      slugs().then(map=>{if(token===activeGame&&map[id]){pageLink.href='games/'+map[id];pageLink.hidden=false}});
    }
    photos.replaceChildren();
    facts.replaceChildren();
    description.textContent='';
    notice.textContent='Загружаем информацию об игре…';
    play.hidden=true;
    art.className='portrait';
    art.onerror=null;
    art.alt=title;
    art.src=poster(img,480);
    dialog.showModal();
    dialog.scrollTop=0;
    const key=id.slice(-1);
    try{
      if(!mediaCache.has(key))mediaCache.set(key,fetch('data/media/'+key+'.json').then(r=>{
        if(!r.ok)throw Error('Missing media');
        return r.json();
      }));
      const detail=(await mediaCache.get(key))[id];
      if(token!==activeGame)return;
      notice.textContent='';
      description.textContent=detail.description;
      const release=date&&date<'9000'?new Date(date+'T12:00:00').toLocaleDateString('ru-RU',{year:'numeric',month:'long',day:'numeric'}):'';
      for(const [label,value] of [['Разработчик',detail.developer],['Издатель',detail.publisher],['Дата выхода',release]]){
        if(!value)continue;
        const group=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');
        dt.textContent=label;dd.textContent=value;group.append(dt,dd);facts.append(group);
      }
      let playable=false;
      const gallery=[...new Set([detail.art,...detail.screens].filter(Boolean))];
      function show(i){
        if(!dialog.querySelector('video').hidden)stopVideo();
        art.className='';
        art.onerror=()=>{art.onerror=null;art.className='portrait';art.src=poster(img,480)};
        art.src=gallery[i]+'?w=1440&q=88';
        art.alt=title;
        [...photos.children].forEach((item,n)=>item.setAttribute('aria-pressed',String(n===i)));
        play.hidden=!playable;
        notice.textContent='';
      }
      gallery.forEach((url,i)=>{
        const thumb=document.createElement('button'),image=document.createElement('img');
        thumb.type='button';thumb.setAttribute('aria-label','Изображение '+(i+1));
        image.src=url+'?w=220&q=80';image.alt='';
        thumb.append(image);
        thumb.onclick=()=>show(i);
        photos.append(thumb);
      });
      if(gallery.length)show(0);
      photos.hidden=gallery.length<2;
      play.hidden=!playable;
      if(detail.trailer){
        // Only fetch the short playlist. Video segments load on explicit play.
        try{
          const response=await fetch(detail.trailer,{signal:AbortSignal.timeout(7000),credentials:'omit'});
          playable=response.ok&&(await response.text()).trimStart().startsWith('#EXTM3U');
        }catch{return}
        if(token!==activeGame||!playable)return;
        play.hidden=false;
        play.onclick=()=>playTrailer(detail.trailer,token);
      }
    }catch{
      mediaCache.delete(key);
      if(token===activeGame)notice.textContent='Не удалось загрузить описание. Подробнее об игре на Xbox.com.';
    }
  }

  function renderShelves() {
    const today = new Date().toISOString().slice(0, 10);
    const fmt = iso => new Date(iso + 'T12:00:00').toLocaleDateString('ru-RU', {day: 'numeric', month: 'long'});
    const shelf = (id, ids, meta) => {
      const list = document.getElementById(id);
      const games = ids.map(gid => ({id: gid, title: data.games[gid][0], img: data.games[gid][1], release: data.games[gid][3]}));
      list.replaceChildren(...games.map(g => card(g, {width: 320, meta: meta(g)})));
      list.closest('div').hidden = !games.length;
    };
    // Show a date only for future releases; Microsoft uses 9998-12-30 for "date not announced".
    shelf('coming', data.coming, g => g.release > today && g.release < '9000' ? 'Выход ' + fmt(g.release) : '');
    shelf('leaving', data.leaving, () => '');
  }

  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(()=>{timer=null;search()}, 120); });
  input.addEventListener('focus', load, {once: true});
  input.addEventListener('keydown', e => { if (e.key === 'Escape') { input.value = ''; search(); } });

  // Load the shelves a little before the section scrolls into view.
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { load(); near.disconnect(); } }, {rootMargin: '600px'});
    near.observe(section);
  } else load();
})();
