(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const splash = document.getElementById('loading');
  function dismiss() {
    splash.hidden = true;
    document.removeEventListener('keydown', dismiss);
    document.removeEventListener('wheel', dismiss);
    document.removeEventListener('touchmove', dismiss);
  }
  if (reduced.matches) dismiss();
  else {
    splash.addEventListener('animationend', event => {
      if (event.animationName === 'air-away') dismiss();
    });
    splash.addEventListener('click', dismiss);
    reduced.addEventListener('change', event => {
      if (event.matches) dismiss();
    },{once:true});
    for (const type of ['keydown','wheel','touchmove']) {
      document.addEventListener(type, dismiss, {passive:true});
    }
  }

  // A paper glider follows the actual request. No artificial hold on navigation.
  const strip = document.getElementById('boarding');
  const line = strip.firstElementChild;
  let trip;
  function start() {
    if (reduced.matches) return;
    strip.classList.add('flying');
    trip?.cancel();
    trip = line.animate([
      {transform:'translateX(0%)'},
      {transform:'translateX(54%)',offset:.14},
      {transform:'translateX(78%)',offset:.4},
      {transform:'translateX(92%)'}
    ], {duration:1850, fill:'forwards'});
  }
  function land() {
    if (!trip || trip.id === 'landing') return;
    const here = getComputedStyle(line).transform;
    trip.cancel();
    trip = line.animate([{transform:here},{transform:'translateX(103%)'}],
      {id:'landing', duration:360, easing:'cubic-bezier(.25,.68,.22,1)'});
    trip.onfinish = () => { strip.classList.remove('flying');trip=null; };
  }
  addEventListener('pjax:send',start);
  for (const name of ['pjax:complete','pjax:success','pjax:error','pjax:abort','pageshow']) {
    addEventListener(name,land);
  }
})();
