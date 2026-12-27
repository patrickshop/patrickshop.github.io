'use strict';
(() => {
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
