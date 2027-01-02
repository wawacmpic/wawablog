/* The paper-plane pilot, random reading slips and this browser's reading list. */
(() => {
  'use strict';
  const one = (s, root = document) => root.querySelector(s);
  const many = (s, root = document) => [...root.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const courier = one('#courier');
  const header = one('#header');
  const panel = one('#shelf');
  const body = one('.shelf-body',panel);
  const openList = one('#open-shelf');
  const count = one('span',openList);
  const notice = one('#journal-notice');
  const pick = one('.draw-again',panel);
  const go = one('.draw-go',panel);
  const back = one('.draw-back',panel);
  const face = one('.slip-face',panel);
  const head = one('.shelf-top',face);
  const journey=[];
  let at=-1,ghost,slideIn;
  const preview = location.pathname.startsWith('/blog-preview/');
  const root = preview ? '/blog-preview/' : '/';
  const key = 'journal.read-later';
  let shelf, noticeTimer, catalogue, pending, kind, lastPath, deck=[], entries=[], requestId=0;
  function load(){
    try{
      const values=JSON.parse(localStorage.getItem(key));
      if(Array.isArray(values))return new Set(values.filter(path=>typeof path==='string' && /^\/(?!\/)/.test(path)));
    }catch{}
    return new Set();
  }
  shelf=load();
  function label(btn, text){
    btn.title=text;
    btn.setAttribute('aria-label',text);
  }
  function sync(){
    const n=shelf.size;
    label(openList,n?'稍后读 · '+n+' 篇':'稍后读');
    count.hidden=!n;
    count.textContent=n>99?'99+':String(n);
    for(const btn of many('.save-slip[data-path]')){
      const saved=shelf.has(btn.dataset.path);
      label(btn,saved?'从稍后读移除':'加入稍后读');
      btn.setAttribute('aria-pressed',String(saved));
    }
  }
  function announce(message){
    clearTimeout(noticeTimer);
    notice.textContent=message;
    notice.classList.add('visible');
    noticeTimer=setTimeout(()=>notice.classList.remove('visible'),1900);
  }
  function fly(btn){
    if (reduced.matches) return;
    const icon=one('svg',btn);
    icon.animate([{transform:'scale(.7)'},{transform:'scale(1.35) rotate(10deg)',offset:.44},{transform:'none'}],{duration:370,easing:'ease-out'});
    if(panel.open) return;
    const a=btn.getBoundingClientRect(),b=openList.getBoundingClientRect();
    const x=a.left+a.width/2-11,y=a.top+a.height/2-11;
    const endX=b.left+b.width/2-11, endY=Math.max(9,b.top+b.height/2-11);
    const ghost=icon.cloneNode(true);
    ghost.classList.add('flying-ribbon');
    document.body.appendChild(ghost);
    const move=(x,y,s,r)=>'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+s+')';
    ghost.animate([{transform:move(x,y,.65,0),opacity:0},
      {transform:move(x+(endX-x)*.23,Math.max(10,y-100),1.32,-17),opacity:1,offset:.3},
      {transform:move(x+(endX-x)*.74,Math.max(5,y*.21),.96,24),opacity:1,offset:.68},
      {transform:move(endX,endY,.56,0),opacity:.3}],{duration:650,easing:'cubic-bezier(.33,0,.22,1)'}).onfinish=()=>{
        ghost.remove();
        openList.animate([{transform:'scale(1)'},{transform:'scale(1.24)'},{transform:'scale(1)'}],{duration:290});
    };
  }
  function save(btn){
    const path=btn.dataset.path;
    const adding=!shelf.has(path);
    if(adding) shelf.add(path);else shelf.delete(path);
    let stored=true;
    try{localStorage.setItem(key,JSON.stringify([...shelf]));}catch{stored=false;}
    sync();
    if(adding)fly(btn);
    const text=stored?(adding?'已加入稍后读':'已从稍后读移除'):'浏览器限制了存储，本次更改仅在当前页面有效';
    if(panel.open){
      one('.shelf-status',panel).textContent=text;
      if(kind==='saved'){
        const row=btn.closest('article');
        const next=row.nextElementSibling||row.previousElementSibling;
        row.remove();
        if(!shelf.size || !next) renderList();
        (next?.querySelector('button') || pick).focus({preventScroll:true});
      }
    }else announce(text);
  }
  function getIndex(){
    if(catalogue)return Promise.resolve(catalogue);
    if(!pending) pending=fetch(root+'search.json').then(r=>{
      if(!r.ok)throw Error('Index unavailable');
      return r.json();
    }).then(index=>{
      catalogue=index.posts.map(p=>({
        title:p.title, date:p.date, category:p.categories.at(-1)||'',
        tags:p.tags, summary:p.excerpt, path:new URL(root+p.path.replace(/^\/+/,''),location.origin).pathname
      }));
      return catalogue;
    }).finally(()=>{pending=null;});
    return pending;
  }
  function card(post){
    const el=one('#reading-slip').content.firstElementChild.cloneNode(true);
    const link=one('h3 a',el);
    link.href=post.path; link.textContent=post.title;
    one('.slip-meta span',el).textContent=post.category;
    const time=one('time',el);
    time.dateTime=post.date;time.textContent=post.date;
    one('.slip-summary',el).textContent=post.summary;
    for(const tag of post.tags.slice(0,3)){
      const tagEl=document.createElement('span');
      tagEl.textContent='# '+tag;
      one('.slip-tags',el).append(tagEl);
    }
    one('button',el).dataset.path=post.path;
    return el;
  }
  function drawNext(){
    if(!deck.length){
      deck=catalogue.filter(p=>p.path!==location.pathname && p.path!==lastPath);
      if(!deck.length)deck=catalogue.slice();
      for(let i=deck.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [deck[i],deck[j]]=[deck[j],deck[i]];
      }
    }
    return deck.pop();
  }
  function restoreFace(){
    const from=face.style.transform;
    face.style.removeProperty('transform');
    if(from && !reduced.matches)face.animate([{transform:from},{transform:'none'}],{duration:360,easing:'cubic-bezier(.22,.9,.2,1.16)'});
  }
  function draw(step=1,initial=false){
    if(step<0 && at<1){restoreFace();return;}
    if(at+step===journey.length){
      journey.push(drawNext());
      if(journey.length>catalogue.length){journey.shift();at--;}
    }
    const post=journey[at+=step];
    lastPath=post.path;
    ghost?.remove();
    slideIn?.cancel();
    if(!initial && !reduced.matches){
      const leaving=ghost=face.cloneNode(true);
      leaving.inert=true;
      leaving.setAttribute('aria-hidden','true');
      leaving.classList.add('mailed');
      leaving.style.height=face.offsetHeight+'px';
      for(const el of many('[id],[data-path],[aria-live]',leaving)){
        el.removeAttribute('id');el.removeAttribute('data-path');el.removeAttribute('aria-live');
      }
      face.parentNode.append(leaving);
      one('.shelf-body',leaving).scrollTop=body.scrollTop;
      const from=face.style.transform || 'none';
      leaving.animate([{transform:from,opacity:1},
         {transform:'translateX('+(-step*109)+'%) rotate('+(-step*12)+'deg)',opacity:.3}],
         {duration:420,easing:'cubic-bezier(.45,.03,.16,1)',fill:'forwards'}).onfinish=()=>leaving.remove();
      slideIn=face.animate([{transform:'scale(.935) rotate('+(step*1.8)+'deg)',filter:'brightness(.84)'},
        {transform:'scale(1.006)',filter:'brightness(1)',offset:.82},{transform:'none',filter:'none'}],
        {duration:490,easing:'cubic-bezier(.25,.69,.21,1)'});
    }
    face.style.removeProperty('transform');
    one('.shelf-status',panel).textContent='';
    if(at<1 && document.activeElement===back)pick.focus({preventScroll:true});
    back.disabled=at<1;
    go.href=post.path;go.hidden=false;
    const lands=many('#imgs .slides .item').map(el=>el.dataset.backgroundImage).filter(Boolean);
    if(lands.length)head.style.setProperty('--postcard','url("'+lands[at%lands.length]+'")');
    const preview=card(post);
    body.replaceChildren(preview);
    window.JournalMotion.bindLinks?.(panel);
    body.scrollTop=0;
    sync();
    if(!reduced.matches){
      one('svg',pick).animate([{transform:'rotate(0)'},{transform:'rotate('+step*360+'deg)'}],{duration:530,easing:'cubic-bezier(.17,.76,.24,1)'});
      one('.mail-stamp',face).animate([{transform:'translate(-7px,-12px) rotate(-14deg) scale(1.4)',opacity:0},
        {transform:'rotate(8deg) scale(.92)',opacity:1,offset:.63},{transform:'rotate(6deg) scale(1)',opacity:1}],
        {duration:340,delay:initial?140:246,fill:'backwards',easing:'ease-out'});
    }
  }
  function message(text){
    const p=document.createElement('p');
    p.className='shelf-empty';p.textContent=text;
    body.replaceChildren(p);
  }
  function renderList(){
    const byPath=new Map((catalogue||[]).map(p=>[p.path,p]));
    entries=[...shelf].reverse().map(path=>byPath.get(path)).filter(Boolean);
    if(!entries.length){
      message(shelf.size?'收藏的文章已不在当前索引中。':'点文章上的书签，就能留到这里慢慢读。');
      return;
    }
    body.replaceChildren(...entries.map(card));
    window.JournalMotion.bindLinks?.(body);
    sync();
  }
  async function show(mode){
    const id=++requestId;
    kind=mode;
    panel.dataset.viewMode=mode;
    back.hidden=mode!=='draw';
    const saved=mode==='saved';
    one('#shelf-title',panel).textContent=saved?'稍后读':'今天读这篇';
    one('span',pick).textContent=saved?'抽一篇':'换一篇';
    one('.shelf-status',panel).textContent='';
    go.hidden=true;
    if(!panel.open){
      panel.showModal();
      one('.shelf-close',panel).focus({preventScroll:true});
    }
    if(saved && !shelf.size){renderList();return;}
    if(!catalogue)message('正在找文章…');
    try{
      const posts=await getIndex();
      if(!panel.open || id!==requestId) return;
      if(!posts.length){message('暂时没有可读的文章。');return;}
      if(saved)renderList();else draw(1,true);
      body.scrollTop=0;
    }catch{
      if(!panel.open || id!==requestId) return;
      message('文章索引暂时无法打开。');
      one('span',pick).textContent='重试';
    }
  }
  function close(){
    requestId++;
    panel.close();
  }
  openList.addEventListener('click',()=>show('saved'));
  document.addEventListener('click',event=>{
    if(event.target.closest('#courier,.lost-pilot')) show('draw');
  });
  pick.addEventListener('click',()=>{
    if(kind==='draw' && catalogue?.length)draw();
    else show(catalogue||!shelf.size?'draw':kind);
  });
  back.addEventListener('click',()=>draw(-1));
  document.addEventListener('keydown',e=>{
    if(!panel.open || kind!=='draw' || !catalogue?.length || (e.key!=='ArrowLeft' && e.key!=='ArrowRight'))return;
    e.preventDefault();
    draw(e.key==='ArrowLeft'?-1:1);
  });
  window.JournalMotion.swipe(face,{
    enabled:()=>kind==='draw' && catalogue?.length,
    ignore:'button',
    drag:dx=>{
      const offset=Math.tanh(dx/220)*140;
      face.style.transform='translateX('+offset+'px) rotate('+offset*.049+'deg)';
    },
    end:direction=>draw(direction),
    cancel:restoreFace
  });
  face.addEventListener('dragstart',e=>{if(kind==='draw')e.preventDefault();});
  one('.shelf-close',panel).addEventListener('click',close);
  panel.addEventListener('click',e=>{
    if(e.target===panel || e.target.closest('a'))close();
  });
  panel.addEventListener('close',()=>{
    ghost?.remove();
    slideIn?.cancel();
    face.style.removeProperty('transform');
    body.replaceChildren();
  });
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button.save-slip');
    if(btn)save(btn);
  });
  window.addEventListener('storage',e=>{
    if(e.key!==key && e.key!==null)return;
    shelf=load();sync();
    if(panel.open && kind==='saved')show('saved');
  });
  function refresh(){
    if(panel.open)close();
    sync();
    for(const el of many('.segments article.item .cover')){
      const img=one('img',el);
      if(!img)continue;
      el.addEventListener('pointermove',e=>{
        if(reduced.matches||e.pointerType!=='mouse')return;
        const box=el.getBoundingClientRect();
        const u=(e.clientX-box.left)/box.width-.5,v=(e.clientY-box.top)/box.height-.5;
        el.style.setProperty('--tilt-x',(-v*9).toFixed(2)+'deg');
        el.style.setProperty('--tilt-y',(u*10).toFixed(2)+'deg');
        el.style.setProperty('--lamp-x',(50+100*u).toFixed(1)+'%');
        el.style.setProperty('--lamp-y',(50+100*v).toFixed(1)+'%');
      });
      el.addEventListener('pointerleave',()=>{
        el.style.removeProperty('--tilt-x');el.style.removeProperty('--tilt-y');
      });
    }
  }
  document.addEventListener('DOMContentLoaded',refresh);
  window.addEventListener('pjax:success',refresh);

  // Gaze is bounded by the visor. No animation loop while the header is offscreen.
  const gaze=one('.kit-gaze',courier),helmet=one('.helmet',courier);
  let hoverFrame=0,px=0,py=0;
  function aim(){
    hoverFrame=0;
    const box=courier.getBoundingClientRect();
    const dx=px-(box.right-box.height*.59),dy=py-(box.bottom-box.height*.56);
    const x=Math.tanh(dx/200),y=Math.tanh(dy/145);
    gaze.style.transform='translate('+x*4.1+'px,'+y*2.7+'px)';
    helmet.style.transform='rotate('+x*5.5+'deg) translateY('+y*1.8+'px)';
  }
  window.addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse'||reduced.matches||header.classList.contains('scenery-paused')||
       panel.open||window.scrollY>header.offsetHeight+100||!courier.offsetWidth)return;
    px=e.clientX;py=e.clientY;
    if(!hoverFrame)hoverFrame=requestAnimationFrame(aim);
  },{passive:true});
})();
