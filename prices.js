'use strict';
(() => {
const source = 'https://api.digiseller.com/api/products/5081832/data?currency=RUB&lang=ru-RU&owner_id=1';
const backup = {
 "product": {
  "id": 5081832,
  "seller": {
   "id": 1287358
  },
  "is_available": 1,
  "options": [
   {
    "id": 3075241,
    "name": "option_radio_3075241",
    "label": "Выберите срок подписки",
    "comment": "",
    "type": "radio",
    "separate_content": 0,
    "required": 1,
    "modifier_visible": 0,
    "variants": [
     {
      "value": 11824109,
      "text": "1 МЕСЯЦ Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 1039,
      "visible": 1
     },
     {
      "value": 11824092,
      "text": "2 МЕСЯЦА Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 1699,
      "visible": 1
     },
     {
      "value": 12002244,
      "text": "3 МЕСЯЦА Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 2290,
      "visible": 1
     },
     {
      "value": 11824090,
      "text": "4 МЕСЯЦА Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 3299,
      "visible": 1
     },
     {
      "value": 13765515,
      "text": "6 МЕСЯЦЕВ Ultimate (Любой аккаунт без активной подписки) - ЛУЧШЕЕ ПРЕДЛОЖЕНИЕ!!!!",
      "price_rub": 3990,
      "visible": 1
     },
     {
      "value": 13765560,
      "text": "8 МЕСЯЦЕВ Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 5099,
      "visible": 1
     },
     {
      "value": 13850199,
      "text": "11 МЕСЯЦЕВ Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 7149,
      "visible": 1
     },
     {
      "value": 12002259,
      "text": "12 МЕСЯЦЕВ Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 7750,
      "visible": 1
     },
     {
      "value": 12002264,
      "text": "12 МЕСЯЦЕВ + 1 БОНУСНЫЙ МЕСЯЦ ОТ MICROSOFT Ultimate (Любой аккаунт без активной подписки)",
      "price_rub": 7990,
      "visible": 1
     },
     {
      "value": 11824098,
      "text": "2 МЕСЯЦА Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 1299,
      "visible": 1
     },
     {
      "value": 11824100,
      "text": "4 МЕСЯЦА Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 2499,
      "visible": 1
     },
     {
      "value": 11824101,
      "text": "5 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 3449,
      "visible": 1
     },
     {
      "value": 11824102,
      "text": "6 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт) ЛУЧШЕЕ ПРЕДЛОЖЕНИЕ !!!!",
      "price_rub": 3590,
      "visible": 1
     },
     {
      "value": 11824103,
      "text": "7 МЕСЯЦЕВ (НОВЫЙ аккаунт) Ultimate",
      "price_rub": 4199,
      "visible": 1
     },
     {
      "value": 11824104,
      "text": "8 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 4499,
      "visible": 1
     },
     {
      "value": 11824105,
      "text": "9 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 5299,
      "visible": 1
     },
     {
      "value": 11824106,
      "text": "10 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт)",
      "price_rub": 5499,
      "visible": 1
     },
     {
      "value": 11824107,
      "text": "12 МЕСЯЦЕВ Ultimate (НОВЫЙ аккаунт) ЛУЧШЕЕ ПРЕДЛОЖЕНИЕ !!!!",
      "price_rub": 6399,
      "visible": 1
     },
     {
      "value": 11984712,
      "text": "12 МЕСЯЦЕВ + 1 БОНУСНЫЙ МЕСЯЦ ОТ MICROSOFT (НОВЫЙ аккаунт)",
      "price_rub": 6990,
      "visible": 1
     }
    ]
   }
  ]
 },
 "at": 1798406199000
};

const key = 'patrickshop.5081832.prices.1';
const period = 5 * 60 * 1000;
const $ = id=>document.getElementById(id);
const params = new URLSearchParams(location.search);
const stored=window.shopOffer.load();
const requested = params.get('term')||stored.id;
const registration = $('create-account');
registration.checked = params.has('term')?params.get('create')==='1':!!stored.create;
registration.addEventListener('change',()=>{userChose=true;paint()});
const currency = new Intl.NumberFormat('ru-RU',{useGrouping:'always',maximumFractionDigits:2});
const money = n=>currency.format(n)+'\u00a0₽';
const months = n=>n===1?'1 месяц':n+(n<5?' месяца':' месяцев');
const title = offer=>months(offer.n)+(offer.bonus?' + 1 бонусный месяц от Microsoft':'');
const accountName = a=>a==='own'?'Свой аккаунт':'Новый аккаунт';
const rate = o=>o.price/(o.n+o.bonus);
let kind='own', selected=requested, loading=false, lastTry=0;
let state, selection, stale=false, userChose=false;
const memory={own:null,new:null};

function parse(product, at){
  if (Number(product?.id)!==5081832 || Number(product.seller?.id)!==1287358 || !Number.isFinite(at)) throw Error('Wrong product');
  if (Number(product.is_available)===0) return {at,offers:[]};
  const group=product.options?.find(o=>o.id===3075241 || /срок подписки/i.test(o.label));
  if(!Array.isArray(group?.variants)) throw Error('Missing terms');
  const offers=[];
  for(const v of group.variants){
    if (v.visible===0 || v.is_available===0 || v.num_in_stock===0) continue;
    const label=String(v.text).replace(/\s+/g,' ').trim();
    const m=/^(\d{1,2})\s*месяц/iu.exec(label);
    const bonus=/\+\s*(\d{1,2})\s*(?:бонусный\s*)?месяц/iu.exec(label);
    const price=Number(v.price_rub);
    const account=/новый аккаунт/iu.test(label)?'new':/любой аккаунт|свой аккаунт|без активной подписки/iu.test(label)?'own':null;
    if(!m || !Number(m[1]) || !account || !Number.isFinite(price) || price<=0 || !/^\d+$/.test(v.value)) throw Error('Unrecognised offer');
    offers.push({id:String(v.value),n:Number(m[1]),bonus:bonus?Number(bonus[1]):0,price,account});
  }
  return {at,offers};
}
const byKind=()=>state.offers.filter(o=>o.account===kind);
function paint(pulse=false){
  const current=byKind();
  selection=current.find(o=>o.id===selected) || current.find(o=>o.n===6) || current[0];
  const prices=$('prices');
  prices.classList.toggle('no-stock',!selection);
  $('no-offers').hidden=!!selection;
  $('price-widget').hidden=!selection;
  $('hero-from').textContent=state.offers.length&&!stale?'от '+money(Math.min(...state.offers.map(o=>o.price))):'';
  document.querySelectorAll('[data-account]').forEach(b=>{
    b.setAttribute('aria-pressed',String(b.dataset.account===kind));
    b.disabled=!state.offers.some(o=>o.account===b.dataset.account);
  });
  if(!selection)return;
  selected=selection.id;memory[kind]=selected;
  const create=kind==='new' && registration.checked;
  $('registration').hidden=kind!=='new';
  $('account-hint').hidden=kind==='new';
  $('account-hint').textContent='Подключаем на твой аккаунт Microsoft без активной подписки.';
  $('registration-help').textContent=create
    ? 'Мы создадим аккаунт для тебя. На Plati.Market отметь бесплатную регистрацию в разделе «Дополнительные услуги».'
    : 'Если у тебя уже есть новый аккаунт, оставь тумблер выключенным.';
  const terms=$('terms');
  const sameList=terms.children.length===current.length&&current.every((o,i)=>terms.children[i].dataset.term===o.id&&terms.children[i].dataset.price===String(o.price));
  if(sameList){
    for(const b of terms.children)b.setAttribute('aria-pressed',String(b.dataset.term===selected));
  }else{
  const focus=terms.contains(document.activeElement)?document.activeElement.dataset.term:null;
  const buttons=current.map(o=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.term=o.id;button.dataset.price=String(o.price);
    button.className=o.bonus?'bonus':'';
    button.setAttribute('aria-pressed',String(o.id===selected));
    const label=document.createElement('span'),price=document.createElement('span'),per=document.createElement('span');
    label.className='t-name';price.className='t-price';per.className='t-rate';
    label.textContent=title(o);
    price.textContent=money(o.price);
    per.textContent=o.n+o.bonus>1?money(Math.round(rate(o)))+' в месяц':'';
    button.append(label,price,per);
    button.onclick=()=>{
      if(selected===o.id){$('term-alert').textContent='';userChose=true;return}
      userChose=true;$('term-alert').textContent='';selected=o.id;paint(true);
    };
    return button;
  });
  terms.replaceChildren(...buttons);
  if(focus)buttons.find(b=>b.dataset.term===focus)?.focus({preventScroll:true});
  }
  movePill();
  $('pass-term').textContent=title(selection).replace(' от Microsoft','');
  $('pass-kind').textContent='Game Pass Ultimate · '+(create?'с регистрацией':accountName(kind).toLowerCase());
  const label=title(selection)+' · '+accountName(kind)+(create?' с бесплатной регистрацией Microsoft':'');
  window.shopOffer.save({id:selection.id,create,label,n:selection.n,bonus:selection.bonus,account:kind,price:selection.price});
  showPrice(selection.price,pulse);
  const total=selection.n+selection.bonus,end=new Date();
  const day=end.getDate();end.setMonth(end.getMonth()+total);
  if(end.getDate()!==day)end.setDate(0); // 31 Jan + 1 month → 28/29 Feb, not 3 Mar
  $('until').textContent='Если подключить сегодня — примерно до '+end.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'}).replace(/\s*г\.$/,'');
  $('until-note').hidden=selection.n<8;
  $('bar-term').textContent=title(selection).replace(' от Microsoft','')+' · '+(kind==='own'?'свой аккаунт':create?'с регистрацией':'новый аккаунт');
  $('bar-price').textContent=money(selection.price);
  $('rate').textContent=selection.n+selection.bonus>1?'≈ '+money(Math.round(rate(selection)))+' в месяц':'';
  $('on-market').textContent='На Plati.Market выбери «'+title(selection)+'», '+(kind==='own'?'любой аккаунт без активной подписки':'новый аккаунт')+'.'+(create?' В дополнительных услугах отметь «Регистрация нового аккаунта Microsoft (XBOX) БЕСПЛАТНО».':'');
}
const calm=matchMedia('(prefers-reduced-motion: reduce)');
// Show the exact price immediately, even when switching terms rapidly.
function showPrice(price,pulse){
  const out=$('total');
  out.textContent=money(price);
  if(!pulse || calm.matches)return;
  for(const el of [out,$('bar-price')]){
    el.getAnimations().forEach(animation=>animation.cancel());
    el.animate([{transform:'translateY(4px)',color:'#ffda99'},{transform:'translateY(0)',color:'var(--fg)'}],
      {duration:280,easing:'cubic-bezier(.2,.8,.2,1)'});
  }
}
// Sliding background behind the chosen account type.
function movePill(){
  const group=document.querySelector('.accounts'),on=group?.querySelector('[aria-pressed=true]');
  if(!on||!on.offsetWidth)return;
  group.style.setProperty('--pill-x',on.offsetLeft+'px');
  group.style.setProperty('--pill-w',on.offsetWidth+'px');
  if(!group.classList.contains('has-pill'))requestAnimationFrame(()=>group.classList.add('has-pill','pill-ready'));
}
window.addEventListener('resize',movePill);
// Phone-only bar: shows once the main "Купить" button has scrolled up out of view.
const bar=$('buybar'),mainBuy=document.querySelector('.summary .btn');
if(bar&&mainBuy){
  let queued=false;
  const check=()=>{
    queued=false;
    const show=!!selection&&!$('price-widget').hidden&&mainBuy.getBoundingClientRect().bottom<0;
    if(bar.classList.contains('show')!==show){bar.classList.toggle('show',show);bar.inert=!show}
  };
  const schedule=()=>{if(!queued){queued=true;requestAnimationFrame(check)}};
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  schedule();
}
document.fonts?.ready.then(movePill);
function apply(next, saved){
  const changed=JSON.stringify(next.offers)!==JSON.stringify(state?.offers);
  stale=saved;state=next;
  if(!saved && requested && !userChose && state.offers.some(o=>o.id===requested))selected=requested;
  const picked=state.offers.find(o=>o.id===selected);
  if (picked) kind=picked.account;
  else if (!byKind().length) kind=state.offers[0]?.account||'own';
  if(changed||picked?.id===requested){
    $('term-alert').textContent=selected&&!picked&&state.offers.length?'Этот вариант больше не найден. Проверь выбранный срок.':'';
  }
  if(changed || !state.offers.length || selection?.id!==selected)paint();
  $('hero-from').textContent=state.offers.length&&!stale?'от '+money(Math.min(...state.offers.map(o=>o.price))):'';
  const date=new Date(state.at);
  $('price-stamp').textContent=saved?'Сохранённые цены от '+date.toLocaleDateString('ru-RU'):'Цены Plati.Market на '+date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
  $('price-stamp').classList.toggle('stale',saved);
  $('price-warning').hidden=!saved;
}
document.querySelectorAll('[data-account]').forEach(b=>b.onclick=()=>{
  if(kind===b.dataset.account)return;
  userChose=true;const old=selection;
  kind=b.dataset.account;
  selected=byKind().find(o=>o.n===old?.n&&o.bonus===old.bonus)?.id||memory[kind];
  $('term-alert').textContent='';
  paint(true);
});
async function refresh(){
  if(loading || document.hidden)return;
  loading=true;lastTry=Date.now();
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),9000);
  $('reload-prices').disabled=true;
  try {
    const res=await fetch(source,{cache:'no-store',credentials:'omit',headers:{Accept:'application/json'},referrerPolicy:'no-referrer',signal:controller.signal});
    if(!res.ok)throw Error('Network');
    const data=await res.json();
    if(data.retval!==0)throw Error('API');
    const at=Date.now(),next=parse(data.product,at);
    apply(next,false);
    try{
      const {id,seller,is_available,options}=data.product;
      localStorage.setItem(key,JSON.stringify({product:{id,seller:{id:seller.id},is_available,options},at}));
    }catch{}
  }catch{apply(state,true)}
  finally{clearTimeout(timeout);loading=false;$('reload-prices').disabled=false}
}
let initial=parse(backup.product,backup.at);
try{
  const c=JSON.parse(localStorage.getItem(key));
  if(c?.at>initial.at&&c.at<=Date.now())initial=parse(c.product,c.at);
}catch{}
apply(initial,true);
$('price-stamp').textContent='Проверяем цены…';
$('price-warning').hidden=true;
$('reload-prices').onclick=refresh;
refresh();
setInterval(refresh,period);
const resume=()=>{if(Date.now()-lastTry>=period) refresh()};
document.addEventListener('visibilitychange',resume);
window.addEventListener('pageshow',event=>{
  if(event.persisted){
    const saved=window.shopOffer.load();
    const choice=state.offers.find(o=>o.id===saved.id);
    if(choice){
      selected=choice.id;
      kind=choice.account;
      registration.checked=!!saved.create;
      userChose=true;
      paint();
    }
  }
  resume();
});
})();
