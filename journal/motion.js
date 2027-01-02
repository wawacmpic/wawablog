/* Local transitions for Shoka's PJAX regions and the controls which change them. */
(() => {
  'use strict';
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = 'cubic-bezier(.2,.77,.22,1)';
  let active, origin;
  function transition(kind, update) {
    if (reduced.matches || !document.startViewTransition || document.hidden) {
      update();
      return;
    }
    active?.skipTransition();
    root.dataset.motion = kind;
    const tx = active = document.startViewTransition(update);
    tx.ready.catch(() => {}); // Rapid taps can replace a transition before its first frame.
    tx.finished.finally(() => {
      if (active === tx) {
        delete root.dataset.motion;
        active = null;
      }
    });
    return tx;
  }
  document.addEventListener('click', e => {
    const link = e.target.closest('a[href]');
    if (!link || e.button || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const box = link.getBoundingClientRect();
    origin = {
      path: link.pathname,
      x: e.detail ? e.clientX : box.left+box.width/2,
      y: e.detail ? e.clientY : box.top+box.height/2
    };
  }, true);

  // PJAX calls a switch for each region. Capture the entire old page only once,
  // after the response arrives, and leave its DOM live during the request.
  const batches = new WeakMap();
  function swapPage(from, to, options) {
    const state = this.state;
    const run = () => Pjax.switches.outerHTML.call(this,from,to,options);
    if (reduced.matches || !document.startViewTransition) return run();
    if (batches.has(state)) { batches.get(state).push(run); return; }
    const swaps = [run];
    batches.set(state,swaps);
    const url = new URL(state.href, location.href);
    const incoming = to.ownerDocument.querySelector('#main [data-route]')?.dataset.route || '';
    const links = [...document.querySelectorAll('#nav .menu .item:not(.title) a')];
    const rank = path => links.findIndex(a=>path===a.pathname || (a.pathname!=='/' && path.startsWith(a.pathname)));
    const pageNumber=path=>Number(path.match(/\/page\/(\d+)\/?$/)?.[1]) || 1;
    const backwards = options.backward || (!options.forward &&
      (pageNumber(url.pathname)<pageNumber(location.pathname) ||
       (rank(url.pathname)>=0 && rank(url.pathname)<rank(location.pathname))));
    let kind = backwards ? 'back' : 'page';
    if (incoming.startsWith('/post') && !options.backward) {
      kind='open-story';
      const pos = origin?.path===url.pathname ? origin : {x:innerWidth*.5,y:innerHeight*.47};
      root.style.setProperty('--open-x',Math.round(pos.x)+'px');
      root.style.setProperty('--open-y',Math.round(pos.y)+'px');
    }
    origin = null;
    queueMicrotask(() => {
      if (this.state!==state) return;
      transition(kind, () => {
        if (this.state!==state) return;
        swaps.forEach(swap => swap());
        // Avoid a second entrance as the transition layer is removed.
        for (const el of document.querySelectorAll('#brand .pjax,#main>.wrap,#main .category-collection')) {
          el.dataset.arrived='';
        }
      });
    });
  }

  // A horizontal drag wins only after the gesture has a clear direction.
  // Native scrolling, text links, clicks and keyboard controls keep working.
  function swipe(area, {enabled = () => true, ignore, drag, end, cancel}) {
    let start, suppressUntil=0;
    area.addEventListener('pointerdown', e => {
      suppressUntil=0;
      if (!e.isPrimary || e.button!==0 || !enabled() || (ignore && e.target.closest(ignore))) return;
      start={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,held:false};
    });
    area.addEventListener('pointermove', e => {
      if (!start || start.id!==e.pointerId) return;
      const dx=e.clientX-start.x,dy=e.clientY-start.y;
      if (!start.held) {
        if (Math.abs(dy)>8 && Math.abs(dy)>Math.abs(dx)) {start=null;return;}
        if (Math.abs(dx)<9) return;
        start.held=true;
        area.setPointerCapture(e.pointerId);
        area.classList.add('dragging');
      }
      if (!reduced.matches) drag?.(dx);
    });
    function finish(e) {
      // Touch initially captures the child under the finger. Its release bubbles
      // when the drag transfers to this container and must not end the gesture.
      if (!start || e.pointerId!==start.id || (e.type==='lostpointercapture' && e.target!==area)) return;
      const {x,t,held}=start;
      start=null;
      if (!held) return;
      area.classList.remove('dragging');
      suppressUntil=performance.now()+260;
      const dx=e.clientX-x;
      if (e.type==='pointerup' && (Math.abs(dx)>Math.min(70,area.clientWidth*.15) ||
        (Math.abs(dx)>24 && performance.now()-t<230))) end(dx<0?1:-1,dx);
      else cancel?.();
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) area.addEventListener(type,finish);
    area.addEventListener('click', e=>{
      if (e.detail && performance.now()<suppressUntil) {e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }

  // A curved front reveals the new landscape; no deformation of the photograph.
  let finishWave;
  function wave(oldSlide, newSlide, direction) {
    finishWave?.();
    if (!oldSlide || oldSlide===newSlide || !oldSlide.isConnected || reduced.matches || !newSlide.animate) return;
    const track=newSlide.parentElement;
    const foam=document.createElement('li');
    foam.className='wave-front';
    track.appendChild(foam);
    oldSlide.style.transform=getComputedStyle(oldSlide).transform;
    oldSlide.classList.add('wave-behind');
    newSlide.classList.add('wave-leading');
    track.classList.add('turning');
    const amplitude=Math.min(11,29*track.parentElement.clientHeight/Math.max(track.clientWidth,1));
    const edge=(p,offset=0)=>{
      const points=[];
      for (let i=0;i<=24;i++) {
        const y=i/24;
        const swell=amplitude*(Math.sin(5.7*y+p*2.3)*.72+Math.cos(3.4*y-p*2)*.48);
        const x=-17+p*134+swell+offset;
        points.push((direction>0?100-x:x).toFixed(2)+'% '+(100*y).toFixed(2)+'%');
      }
      const anchor=direction>0?'100%':'0%';
      return 'polygon('+anchor+' 0%,'+points.join(',')+','+anchor+' 100%)';
    };
    const frames=offset=>Array.from({length:12},(_,i)=>({clipPath:edge(i/11,offset)}));
    const timing={duration:850,easing:'cubic-bezier(.55,.01,.21,1)',fill:'both'};
    const wave=newSlide.animate(frames(0),timing);
    const rim=foam.animate(frames(1.25),timing);
    const finish=()=>{
      wave.onfinish=null;
      wave.cancel();rim.cancel();foam.remove();
      oldSlide.style.removeProperty('transform');
      oldSlide.classList.remove('wave-behind');
      newSlide.classList.remove('wave-leading');
      track.classList.remove('turning');
      finishWave=null;
    };
    wave.onfinish=finishWave=finish;
  }

  // Use the real height in either direction, including a reversal mid-animation.
  const folds=new WeakMap();
  function fold(details,open) {
    const before=details.getBoundingClientRect().height;
    folds.get(details)?.cancel();
    if (reduced.matches) { details.open=open;return; }
    const summary=details.querySelector('summary');
    details.open=true;
    details.classList.toggle('closing',!open);
    const height=open?details.getBoundingClientRect().height:summary.offsetHeight+1;
    const anim=details.animate([{height:before+'px'},{height:height+'px'}],
      {duration:Math.min(480,255+Math.abs(height-before)*.14),easing:ease});
    folds.set(details,anim);
    anim.onfinish=()=>{
      details.open=open;
      details.classList.remove('closing');
      folds.delete(details);
    };
  }
  document.addEventListener('click',e=>{
    const summary=e.target.closest('.month-group>summary');
    if (!summary) return;
    e.preventDefault();
    const group=summary.parentElement;
    fold(group,!group.open||group.classList.contains('closing'));
  });
  window.JournalMotion={wave,transition,swipe,swapPage,fold};
})();
