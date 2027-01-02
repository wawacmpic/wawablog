/* Re-use Shoka's PJAX navigation, motion, side panels and image viewer. */
(() => {
  'use strict';
  const one = (s, root = document) => root.querySelector(s);
  const all = (s, root = document) => Array.from(root.querySelectorAll(s));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const get = key => {try {return localStorage.getItem('journal.'+key);} catch {return null;}};
  const set = (key, value) => {try {localStorage.setItem('journal.'+key, value);} catch {}};
  const effects = window.JournalMotion;
  const frame = one('#container');
  const canvas = one('#constellation');
  const ctx = canvas.getContext('2d');
  const header = one('#header');
  const mouse = {x:-500,y:-500};
  let nodes = [], width, height, lastDraw = 0, raf = 0;
  let paused = motion.matches || get('paused') === '1';
  let inView = true, slides = [], dots = [], current = 0, autoTimer, remaining, nextAt;
  const interval = 8000;
  const bayDuration = 18000;
  const sizeCanvas = () => {
    const dpr = Math.min(devicePixelRatio, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.ceil(width * dpr);
    canvas.height = Math.ceil(height * dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const amount = Math.min(85,Math.ceil(width/19));
    nodes = Array.from({length:amount},(_,i) => {
      const x = Math.random();
      return {x:(i%2 ? x*.42 : .58+x*.42)*width, y:(.08+Math.random()*.86)*height,
        phase:Math.random()*6.28,r:.75+Math.random()*1.65};
    });
  };
  const stroke = (a,b,alpha) => {
    ctx.lineWidth=.8;
    ctx.strokeStyle='rgba(165,235,250,'+alpha+')';
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();
  };
  // Brief signals skimming the two sides of the bay, clear of the wordmark.
  let sentAt = -5000;
  function signal(t, side) {
    const elapsed = t - sentAt;
    const phase = elapsed < 1850 ? elapsed - (side ? 210 : 0) : (t + side * 3800) % 8100;
    if (phase < 0 || phase > 1560 || width < 650) return;
    const u=phase/1560;
    const point=p=>({
      x:width*(side ? .839-p*.20 : .10+p*.29),
      y:height*((side ? .20+p*.36 : .61-p*.1)-Math.sin(Math.PI*p)*.17)
    });
    ctx.save();
    ctx.globalAlpha=Math.sin(Math.PI*u);
    ctx.shadowBlur=7;ctx.shadowColor='#b2ffff';
    for(let i=1;i<=16;i++){
      const a=point(u-i*.009), b=point(u-(i-1)*.009);
      stroke(a,b,(1-i/17)*.94);
    }
    const head=point(u);
    ctx.fillStyle='#efffff';ctx.beginPath();ctx.arc(head.x,head.y,2.1,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  function draw(t) {
    if (!inView || paused || document.hidden || motion.matches) { raf=0; return; }
    raf=requestAnimationFrame(draw);
    if (t-lastDraw<34) return;
    lastDraw=t;
    ctx.clearRect(0,0,width,height);
    if (dots.length && header.classList.contains('bay-view')) {
      signal(t,0);signal(t,1);
    }
    const particles=nodes.map(p=>({
      x:p.x+17*Math.cos(t/4000+p.phase), y:p.y+18*Math.sin(t/2900+p.phase),
      r:p.r, glow:.35+.28*Math.sin(t/950+p.phase)
    }));
    particles.forEach((p,i)=>{
      const d=Math.hypot(p.x-mouse.x,p.y-mouse.y);
      const energy=Math.max(0,1-d/185);
      if(energy) stroke(p,mouse,energy*.65);
      for(let j=i+1;j<particles.length;j++){
        const q=particles[j], dist=Math.hypot(p.x-q.x,p.y-q.y);
        if(dist<111)stroke(p,q,(1-dist/111)*(.34+energy*.4));
      }
      ctx.fillStyle='rgba('+(i%7?'173,241,250':'255,175,201')+','+Math.min(.92,p.glow+energy)+')';
      ctx.beginPath();ctx.arc(p.x,p.y,p.r+energy*1.7,0,Math.PI*2);ctx.fill();
    });
  }
  function animateHero() {
    if(nextAt) remaining=Math.max(0,nextAt-performance.now());
    clearTimeout(autoTimer);nextAt=0;
    const stop=paused || !inView || document.hidden;
    header.classList.toggle('scenery-paused',paused);
    const picks=one('.slide-picks');
    picks?.classList.toggle('still',stop);
    one('#imgs .slides')?.classList.toggle('paused',stop);
    const button=one('.slide-pause');
    if(button){
      button.setAttribute('aria-label',paused?'继续轮播':'暂停轮播');
      button.title=button.getAttribute('aria-label');
      one('i',button).className=paused?'ic i-play':'ic i-pause';
    }
    if(!stop && slides.length>1) {
      nextAt=performance.now()+remaining;
      autoTimer=setTimeout(()=>goSlide((current+1)%slides.length),remaining);
      if(!raf && !motion.matches) raf=requestAnimationFrame(draw);
    }
  }
  function goSlide(n,direction=0,initial=false){
    const previous=current;
    if(!initial && dots.length && n!==previous) {
      const next=(previous+1)%slides.length;
      const prior=(previous-1+slides.length)%slides.length;
      effects.wave(slides[previous],slides[n],direction || (n===next?1:n===prior?-1:Math.sign(n-previous)));
    }
    current=n;
    slides.forEach((slide,i)=>slide.classList.toggle('showing',i===n));
    dots.forEach((dot,i)=>dot.setAttribute('aria-pressed',String(i===n)));
    const bay=slides[n]?.dataset.backgroundImage.endsWith('/bay.webp');
    header.classList.toggle('bay-view',Boolean(bay));
    remaining=bay ? bayDuration : interval;
    header.style.setProperty('--slide-time', remaining+'ms');
    if (dots.length && paused) set('still-scene',String(current));
    nextAt=0;
    animateHero();
  }
  function prepareHero(){
    slides=all('#imgs .slides .item');
    dots=all('.slide-picks [data-slide]');
    const saved=Number(get('still-scene'));
    goSlide(paused && dots.length && slides[saved] ? saved : 0,0,true);
    const title=one('#brand .logo .title');
    if(!title || motion.matches || title.childElementCount) return;
    const glyphs=Array.from(title.textContent.trim(), (letter,i)=>{
      const el=document.createElement('span');
      el.style.setProperty('--n', i);
      el.textContent=letter;
      return el;
    });
    title.replaceChildren(...glyphs);
    title.addEventListener('pointerenter',()=>{
      if(motion.matches || paused) return;
      glyphs.forEach((el,i)=>el.animate([{transform:'translateY(0)'},{transform:'translateY(-.105em)',color:'#ffc6d8',offset:.43},{transform:'translateY(0)'}],{duration:440,delay:36*i,easing:'ease-in-out'}));
    });
    const logo=title.closest('a');
    if (logo.pathname!==location.pathname) return;
    logo.title='点一下，解码站名';
    let timer;
    logo.addEventListener('click',e=>{
      if(e.button || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || motion.matches) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      clearInterval(timer);
      sentAt=performance.now();
      // Change only the painted glyph. Screen readers and the original line width stay stable.
      const symbols='01ABCDF379';
      let tick=0;
      const update=()=>{
        glyphs.forEach((el,i)=>{
          const phase=tick-Math.floor(i*.75);
          if(phase>=0 && phase<6)el.dataset.pulse=symbols[(tick*3+i*7)%symbols.length];
          else el.removeAttribute('data-pulse');
        });
        if(++tick>14 || !title.isConnected)clearInterval(timer);
      };
      timer=setInterval(update,58);
      update();
    },true);
  }
  new ResizeObserver(sizeCanvas).observe(canvas);
  new IntersectionObserver(([e])=>{inView=e.isIntersecting; animateHero();}).observe(header);
  document.addEventListener('visibilitychange',animateHero);
  header.addEventListener('pointermove',e=>{mouse.x=e.clientX;mouse.y=e.clientY-header.getBoundingClientRect().top;});
  header.addEventListener('pointerleave',()=>{mouse.x=-500;mouse.y=-500;});
  motion.addEventListener('change',()=>{paused=motion.matches || get('paused')==='1';animateHero();});
  function stepSlide(step){
    goSlide((current+step+slides.length)%slides.length,step);
  }
  const resetDrag=()=>header.style.removeProperty('--drag-scene');
  effects.swipe(header,{
    enabled:()=>dots.length>1,ignore:'#nav, .slide-picks, #tool, button',
    drag:dx=>header.style.setProperty('--drag-scene',Math.tanh(dx/210)*Math.min(18,innerWidth*.03)+'px'),
    cancel:resetDrag,end:step=>{resetDrag();stepSlide(step);}
  });
  header.addEventListener('dragstart',e=>{if(e.target.closest('.logo'))e.preventDefault();});
  header.addEventListener('keydown',e=>{
    if(!e.target.matches('[data-slide]') || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    if(e.key==='Home')goSlide(0);
    else if(e.key==='End')goSlide(slides.length-1);
    else stepSlide(e.key==='ArrowLeft'?-1:1);
    dots[current].focus({preventScroll:true});
  });

  // Let each visible story travel to its new place. Keep focus on the layout control.
  function layout(value,animate=false) {
    const feed=one('.index.wrap');
    if(!feed)return;
    if(!['illustrated','grid','compact'].includes(value))value='grid';
    const articles=all('.posts>article',feed);
    const update=()=>{
      feed.dataset.layout=value;
      for(const btn of all('[data-view]',feed))btn.setAttribute('aria-pressed',String(btn.dataset.view===value));
    };
    if(!animate || motion.matches || feed.dataset.layout===value){update();return;}
    const visible=articles.slice(0,Math.min(articles.length,Math.ceil(innerHeight/87)+1));
    const before=visible.map(item=>item.getBoundingClientRect());
    if(document.startViewTransition){
      visible.forEach((item,i)=>{
        if(item.classList.contains('show'))item.dataset.arrived='';
        item.style.setProperty('--card-slot','story-'+i);
        item.style.setProperty('--title-slot','headline-'+i);
        item.style.setProperty('--cover-slot','figure-'+i);
      });
      effects.transition('layout',update);
    }else{
      update();
      visible.forEach((article,i)=>{
        const a=before[i],b=article.getBoundingClientRect();
        article.animate([{translate:(a.left-b.left)+'px '+(a.top-b.top)+'px',opacity:.44},
          {translate:'0 0',opacity:1}],{duration:410,delay:Math.min(i*40,160),easing:'cubic-bezier(.2,.75,.2,1)'});
      });
    }
  }
  let size=Number(get('size'))||0;
  function typeSize() {
    size=Math.min(4,Math.max(-2,size));
    document.documentElement.style.setProperty('--reader','calc(clamp(16px,1.25vw,17px) + '+size+'px)');
    all('[data-reader=less]').forEach(b=>b.disabled=size===-2);
    all('[data-reader=more]').forEach(b=>b.disabled=size===4);
  }
  function focus(on){
    frame.classList.toggle('focus',on);
    const button=one('[data-reader=focus]');
    if(button) {
      button.setAttribute('aria-pressed',String(on));
      button.setAttribute('aria-label',on?'退出专注阅读':'专注阅读');
      button.title=on?'退出专注阅读':'专注阅读';
      one('i',button).className=on?'ic i-compress':'ic i-expand';
    }
  }
  function switchFocus(){
    const toggle=()=>focus(!frame.classList.contains('focus'));
    effects.transition(frame.classList.contains('focus')?'unfocus':'focus',toggle);
  }
  const viewer=one('#diagram-view');
  const figure=one('img',viewer);
  const surface=one('.diagram-image',viewer);
  const reel=one('.diagram-reel',viewer);
  const read=one('.diagram-read',viewer);
  let frames=[],currentFrame=0,slideAnim;
  function zoom(state) {
    viewer.classList.toggle('zoomed',state);
    figure.setAttribute('aria-pressed',String(state));
    figure.setAttribute('aria-label',state?'还原配图':'放大配图');
  }
  function displayFrame(index,step=0) {
    slideAnim?.cancel();
    currentFrame=(index+frames.length)%frames.length;
    const item=frames[currentFrame];
    zoom(false);
    figure.style.removeProperty('transform');
    figure.src=item.src;
    figure.alt=item.title;
    read.href=item.href;
    effects.bindLinks?.(viewer);
    one('h2',viewer).textContent=item.title;
    const choices=all('button',reel);
    choices.forEach((el,i)=>el.setAttribute('aria-pressed',String(i===currentFrame)));
    const btn=choices[currentFrame];
    reel.scrollTo({left:btn.offsetLeft+(btn.offsetWidth-reel.clientWidth)/2,behavior:motion.matches || !step?'instant':'smooth'});
    surface.scrollTo(0,0);
    if(step && !motion.matches) {
      slideAnim=figure.animate([{opacity:.22,transform:'translateX('+step*18+'%) scale(.94)'},
        {opacity:1,transform:'translateX('+(-step*.7)+'%) scale(1.004)',offset:.8},
        {opacity:1,transform:'none'}],{duration:405,easing:'cubic-bezier(.23,.74,.24,1)'});
    }
  }
  function inspect(btn) {
    const covers=all('.index.wrap .segments .preview-cover');
    frames=covers.map(control=>{
      const image=one('img',control.parentNode);
      const article=one('h3 a',control.closest('article'));
      return {title:article.textContent.trim(),href:article.href,src:image.dataset.src || image.currentSrc || image.src};
    });
    reel.replaceChildren(...frames.map(({title,src},i)=>{
      const entry=document.createElement('button');
      entry.type='button';entry.dataset.figure=i;
      entry.setAttribute('aria-label',title);entry.title=title;
      const thumbnail=new Image();
      thumbnail.alt='';thumbnail.src=src;thumbnail.draggable=false;
      entry.appendChild(thumbnail);
      return entry;
    }));
    viewer.showModal();
    displayFrame(covers.indexOf(btn));
  }
  function moveFrame(step){displayFrame(currentFrame+step,step);}
  viewer.addEventListener('click',e=>{
    const control=e.target.closest('button');
    if(control?.dataset.galleryStep){moveFrame(Number(control.dataset.galleryStep));return;}
    if(control?.hasAttribute('data-figure')){
      const dest=Number(control.dataset.figure);
      displayFrame(dest,Math.sign(dest-currentFrame));
      return;
    }
    if(e.target===viewer || control || e.target.closest('.diagram-read'))viewer.close();
    if(e.target===figure){
      const rect=figure.getBoundingClientRect();
      const rx=e.detail?(e.clientX-rect.left)/rect.width:.5,ry=e.detail?(e.clientY-rect.top)/rect.height:.5;
      zoom(!viewer.classList.contains('zoomed'));
      surface.scrollLeft=rx*figure.offsetWidth-surface.clientWidth/2;
      surface.scrollTop=ry*figure.offsetHeight-surface.clientHeight/2;
    }
  });
  viewer.addEventListener('keydown',e=>{
    if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
    e.preventDefault();
    moveFrame(e.key==='ArrowRight'?1:-1);
    if(e.target.closest('.diagram-reel'))reel.children[currentFrame].focus({preventScroll:true});
  });
  effects.swipe(surface,{
    enabled:()=>!viewer.classList.contains('zoomed'),
    drag:dx=>figure.style.transform='translateX('+Math.tanh(dx/210)*115+'px)',
    cancel:()=>figure.style.removeProperty('transform'),end:moveFrame
  });
  viewer.addEventListener('close',()=>{frames=[];reel.replaceChildren();});
  const resetButton=(btn,label)=>{btn.title=label;btn.setAttribute('aria-label',label);};
  document.addEventListener('click',async e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    if(btn.classList.contains('preview-cover')){inspect(btn);return;}
    if(btn.hasAttribute('data-month-toggle')){
      const groups=all('.month-group');
      const expand=groups.some(g=>!g.open || g.classList.contains('closing'));
      groups.forEach(g=>{if(g.open!==expand || g.classList.contains('closing'))effects.fold(g,expand);});
      btn.textContent=expand?'全部收起':'全部展开';
      return;
    }
    if(btn.hasAttribute('data-slide') && Number(btn.dataset.slide)!==current) goSlide(Number(btn.dataset.slide));
    if(btn.classList.contains('slide-pause')){
      paused=!paused;set('paused',paused?'1':'0');set('still-scene',String(current));animateHero();
    }
    if(btn.dataset.view){layout(btn.dataset.view,true);set('layout',btn.dataset.view);}
    switch(btn.dataset.reader){
      case 'less': case 'more': size+=btn.dataset.reader==='less'?-1:1;typeSize();set('size',size);break;
      case 'focus': switchFocus();break;
      case 'search': one('#nav .search').click();break;
      case 'copy':{
        const link=one('link[rel=canonical]')?.href;
        const url=one('#copyright .link a')?.href || (link && new URL(link).pathname===location.pathname?link:location.href);
        const icon=one('i',btn),original=icon.className;
        try {await navigator.clipboard.writeText(url);icon.className='ic i-check';resetButton(btn,'已复制');}
        catch {window.prompt('复制文章链接',url);}
        setTimeout(()=>{icon.className=original;resetButton(btn,'复制文章链接');},1500);
        break;
      }
    }
  });
  document.addEventListener('keydown',e=>{
    if (one('#shelf[open]')) return;
    if ((e.key==='Enter'||e.key===' ') && e.target.matches('[role="button"]:not(button)')){
      e.preventDefault();e.target.click();
    }
    if(e.key==='Escape' && !viewer.open && !document.body.classList.contains('fullscreen')){
      if(one('#sidebar.on')) one('#nav .toggle').click();
      else if(frame.classList.contains('focus') && !one('#search input:focus')) switchFocus();
    }
  });
  document.addEventListener('toggle',e=>{
    if (!e.target.matches('.month-group')) return;
    const button=one('[data-month-toggle]');
    if (button) button.textContent=one('.month-group:not([open])')?'全部展开':'全部收起';
  },true);
  function prepareTags(){
    const cloud=one('.tag.cloud');
    if(!cloud) return;
    const search=one('.tag-lookup input');
    const counter=one('.tag-lookup output');
    const sort=one('.tag-sort');
    const tags=all('a',cloud).map((el,i)=>({
      el,name:el.firstChild.textContent.toLowerCase(),count:Number(el.dataset.count),i
    }));
    for(const tag of tags)tag.el.classList.toggle('hot',tag.count>=5);
    function update(mode,initial=false){
      const term=search.value.trim().toLowerCase();
      const moving=!initial && !motion.matches;
      const before=new Map();
      if(moving)for(const {el} of tags){
        if(!el.hidden)before.set(el,el.getBoundingClientRect());
      }
      if(mode){
        sort.dataset.sort=mode;
        all('button',sort).forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.sortBy===mode)));
        tags.sort((a,b)=>mode==='count'?(b.count-a.count || a.i-b.i):a.i-b.i);
        cloud.append(...tags.map(t=>t.el));
      }
      const visible=tags.filter(tag=>{
        tag.el.hidden=!tag.name.includes(term);
        return !tag.el.hidden;
      });
      counter.textContent=term?(visible.length?visible.length+' 个':'无匹配'):'';
      if(motion.matches)return;
      const positions=visible.slice(0,60).map(({el})=>el.getBoundingClientRect());
      positions.forEach((b,i)=>{
        if(b.top>innerHeight+70)return;
        const el=visible[i].el;
        const a=before.get(el);
        const from=a && a.top<innerHeight+30 ?
          {translate:Math.max(-140,Math.min(140,a.left-b.left))+'px '+Math.max(-77,Math.min(77,a.top-b.top))+'px',opacity:.65} :
          {scale:.89,opacity:.08,translate:'0 10px'};
        el.getAnimations().forEach(animation=>{if(animation.id==='tag-move')animation.cancel();});
        el.animate([from,{translate:'0 0',opacity:1,scale:1}],{id:'tag-move',duration:340,
          delay:Math.min(i*(initial?13:6),initial?285:104),easing:'cubic-bezier(.18,.74,.28,1)',fill:'backwards'});
      });
    }
    search.addEventListener('input',()=>update());
    sort.addEventListener('click',e=>{
      const mode=e.target.closest('button')?.dataset.sortBy;
      if(!mode || mode===sort.dataset.sort)return;
      update(mode);set('tag-order',mode);
    });
    update(get('tag-order')==='name'?'name':'count',true);
  }
  let reveal;
  function start(){
    if(viewer.open)viewer.close();
    reveal?.disconnect();
    if(!motion.matches){
      reveal=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if(!entry.isIntersecting)return;
          entry.target.animate([{opacity:.3,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],
            {duration:480,easing:'cubic-bezier(.22,.72,.24,1)'});
          reveal.unobserve(entry.target);
        });
      },{rootMargin:'0px 0px 15px 0px'});
      all('.article .md .fancybox, .post-nav .item, .more-stories, .rpost li').forEach(el=>reveal.observe(el));
    }
    prepareHero();layout(get('layout'));typeSize();focus(false);
    prepareTags();
    for(const [selector,label] of Object.entries({
      '.copy-btn':'复制代码','.breakline-btn':'切换自动换行','.fullscreen-btn':'切换代码全屏',
      'figure.highlight .show-btn':'展开或收起代码','#tool .contents':'打开目录',
      '#tool .back-to-top':'返回顶部','#quick .up':'返回顶部','#quick .down':'跳到页底'
    })) all(selector).forEach(el=>{el.tabIndex=0;el.setAttribute('role','button');resetButton(el,label);});
    if(!motion.matches){
      all('.profile .state .count').forEach((el,i)=>{
        if(el.dataset.played) return;
        el.dataset.played='1';
        const n=Number(el.textContent),start=performance.now();
        function tick(t){
          const p=Math.min(1,Math.max(0,(t-start-i*80)/750));
          el.textContent=String(Math.round(n*(1-(1-p)**3)));
          if(p<1)requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      all('.collapse .item.normal,.more-stories>a').slice(0,24).forEach((el,i)=>{
        el.animate([{opacity:.15,transform:'translateY(10px)'},{opacity:1,transform:'none'}],
          {duration:370,delay:Math.min(23*i,270),easing:'ease-out',fill:'backwards'});
      });
    }
  }
  document.addEventListener('DOMContentLoaded',start);
  addEventListener('pjax:success',start);
})();
