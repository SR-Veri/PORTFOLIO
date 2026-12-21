(() => {
  const bar=document.querySelector('.filters');
  const projects=[...document.querySelectorAll('.project')];
  if(!bar||!projects.length)return;
  bar.hidden=false;
  bar.addEventListener('click',e=>{
    const selected=e.target.closest('button[data-filter]');
    if(!selected)return;
    for(const button of bar.querySelectorAll('button'))button.setAttribute('aria-pressed',String(button===selected));
    const filter=selected.dataset.filter;
    for(const project of projects){
      project.hidden=filter!=='all'&&project.dataset.cat!==filter;
      if(project.hidden)for(const player of project.querySelectorAll('video'))player.pause();
    }
    for(const [cls,id] of [['featured','empty-feature'],['compact','empty-archive']]){
      document.getElementById(id).hidden=projects.some(p=>!p.hidden&&p.classList.contains(cls));
    }
  });
  document.addEventListener('toggle',e=>{
    if(e.target.tagName==='DETAILS'&&!e.target.open)for(const player of e.target.querySelectorAll('video'))player.pause();
  },true);
})();


(() => {
  const en=document.documentElement.lang==='en';
  const t=(es,eng)=>en?eng:es;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const saveData=()=>navigator.connection?.saveData===true;
  const feed=document.querySelector('#redes .feed-track');
  const bg=document.querySelector('.background-reel');
  const states=[];
  let preview=null, opener=null, queued=0;
  const dialog=typeof HTMLDialogElement!=='undefined'&&HTMLDialogElement.prototype.showModal
    ? document.createElement('dialog') : null;
  let player,stage,title,close;
  if(dialog){
    dialog.className='expanded-video';
    dialog.setAttribute('aria-labelledby','expanded-video-title');
    dialog.innerHTML='<div class="expanded-video-head"><h2 id="expanded-video-title"></h2><button class="expanded-video-close" type="button"><span aria-hidden="true">×</span></button></div><button class="expanded-video-stage" type="button"><video playsinline preload="metadata" aria-hidden="true"></video></button>';
    title=dialog.querySelector('h2'); close=dialog.querySelector('.expanded-video-close');
    stage=dialog.querySelector('.expanded-video-stage'); player=stage.querySelector('video');
    close.setAttribute('aria-label',t('Cerrar video','Close video'));
    document.body.append(dialog);
    const label=()=>stage.setAttribute('aria-label',player.paused?t('Reproducir video','Play video'):t('Pausar video','Pause video'));
    for(const event of ['play','pause','ended'])player.addEventListener(event,label);
    stage.addEventListener('click',()=>{
      if(!player.paused){player.pause();return;}
      if(player.ended)player.currentTime=0;
      player.play().catch(label);
    });
    close.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
    const release=()=>{
      player.pause();player.removeAttribute('src');player.load();
      opener?.focus({preventScroll:true});opener=null;
      queue();
    };
    dialog.addEventListener('close',release);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open)player.pause();});
  }
  function clearPreview(state=preview){
    if(!state)return;
    if(preview===state)preview=null;
    state.video.pause();
    state.card.dataset.mode='idle';
  }
  function watch(state){
    if(preview===state)return;
    clearPreview();
    preview=state;
    const {video,card}=state;
    video.defaultMuted=true;video.muted=true;video.loop=true;video.playsInline=true;
    if(!video.hasAttribute('src'))video.src=card.dataset.media;
    card.dataset.mode='preview';
    video.play().catch(()=>{
      if(preview===state){state.blocked=true;clearPreview(state);}
    });
  }
  function update(){
    if(document.hidden||dialog?.open||reduced.matches||saveData()||!('IntersectionObserver' in window)){
      clearPreview();return;
    }
    let best=null,score=-Infinity;
    for(const state of states){
      if(state.blocked||!state.canvas.getClientRects().length)continue;
      const {left,right,top,bottom,width,height}=state.canvas.getBoundingClientRect();
      if(!width||!height)continue;
      const view=state.inFeed?feed.getBoundingClientRect():{left:0,right:innerWidth};
      const x=Math.max(0,Math.min(innerWidth,right,view.right)-Math.max(0,left,view.left));
      const y=Math.max(0,Math.min(innerHeight,bottom)-Math.max(0,top));
      const ratio=x*y/(width*height);
      if(ratio<.58)continue;
      const cx=(Math.min(innerWidth,view.right)+Math.max(0,view.left))/2;
      const value=ratio-.4*Math.abs((left+right)/2-cx)/innerWidth
        -.53*Math.abs((top+bottom)/2-innerHeight*.54)/innerHeight+(preview===state ? .08 : 0);
      if(value>score){score=value;best=state;}
    }
    if(best)watch(best);else clearPreview();
  }
  function queue(){if(!queued)queued=requestAnimationFrame(()=>{queued=0;update();});}
  for(const card of document.querySelectorAll('.in-video')){
    const video=card.querySelector('video'),hit=card.querySelector('.video-hit'),canvas=card.querySelector('.video-canvas');
    const state={card,video,canvas,inFeed:!!feed?.contains(card),blocked:false};
    states.push(state);
    video.addEventListener('playing',()=>{card.dataset.loaded='1';});
    if(!dialog)continue; // The real media link remains usable on older browsers.
    hit.setAttribute('role','button');
    hit.setAttribute('aria-haspopup','dialog');
    hit.setAttribute('aria-label',t('Ampliar y reproducir ','Enlarge and play ')+card.dataset.title);
    hit.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();hit.click();}});
    hit.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||dialog.open)return;
      e.preventDefault();
      clearPreview();
      opener=hit;title.textContent=card.dataset.title;
      dialog.classList.toggle('is-portrait',card.classList.contains('portrait'));
      stage.setAttribute('aria-label',t('Pausar video','Pause video'));
      dialog.showModal();close.focus({preventScroll:true});
      player.src=card.dataset.media;
      player.muted=false;
      player.play().catch(()=>{
        // Some mobile settings allow only muted playback, even on opening.
        if(dialog.open&&player.paused){player.muted=true;player.play().catch(()=>{});}
      });
    });
  }
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(queue,{threshold:[0,.35,.58,.8,1]});
    states.forEach(s=>observer.observe(s.canvas));
  }
  for(const target of [window,feed])target?.addEventListener('scroll',queue,{passive:true});
  window.addEventListener('resize',queue,{passive:true});
  window.addEventListener('pageshow',queue);
  document.addEventListener('visibilitychange',queue);
  document.addEventListener('toggle',queue,true);
  reduced.addEventListener('change',queue);
  navigator.connection?.addEventListener?.('change',queue);

  if(bg){
    let visible=true;
    const sync=()=>{
      if(reduced.matches||saveData()||document.hidden||!visible){
        bg.autoplay=false;bg.pause();
        if(reduced.matches||saveData())delete bg.parentElement.dataset.moving;
        return;
      }
      bg.defaultMuted=true;bg.muted=true;bg.loop=true;bg.playsInline=true;bg.autoplay=true;
      if(!bg.hasAttribute('src'))bg.src=bg.dataset.src;
      if(bg.paused)bg.play().catch(()=>{});
    };
    bg.addEventListener('playing',()=>{bg.parentElement.dataset.moving='1';});
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();});
      observer.observe(bg.closest('.hero'));
    }
    for(const event of ['loadeddata','canplay'])bg.addEventListener(event,sync,{once:true});
    document.addEventListener('visibilitychange',sync);
    window.addEventListener('pageshow',sync);
    reduced.addEventListener('change',sync);
    navigator.connection?.addEventListener?.('change',sync);
    // If iOS requires interaction (for example in Low Power Mode), retry on
    // a regular tap or keypress without adding a separate hero control.
    for(const event of ['click','keydown'])document.addEventListener(event,()=>{
      if(!dialog?.open&&bg.paused)sync();
    });
    sync();
  }
  queue();
})();

(() => {
  const track = document.querySelector('.feed-track');
  if (!track) return;
  const toolbar = document.querySelector('.feed-toolbar');
  const count = toolbar.querySelector('.feed-count');
  const prev = toolbar.querySelector('.feed-prev');
  const next = toolbar.querySelector('.feed-next');
  const cards = [...track.querySelectorAll('.clip')];
  toolbar.hidden = false;
  const wantsMotion = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const positions = () => cards.map(c => c.offsetLeft - cards[0].offsetLeft);
  const index = () => {
    const end = Math.max(0, track.scrollWidth-track.clientWidth);
    if(end>0&&track.scrollLeft>=end-3)return cards.length-1;
    let i=0, min=Infinity;
    positions().forEach((p,j)=>{const d=Math.abs(p-track.scrollLeft);if(d<min){min=d;i=j;}});
    return i;
  };
  const update = () => {
    const i=index(), s=String(i+1).padStart(2,'0')+' / '+String(cards.length).padStart(2,'0');
    if(count.textContent!==s)count.textContent=s;
    prev.disabled=track.scrollLeft<=3;
    next.disabled=track.scrollLeft>=track.scrollWidth-track.clientWidth-3;
  };
  const shift = step => {
    const ps=positions(), x=track.scrollLeft, max=track.scrollWidth-track.clientWidth;
    const dest=step>0?(ps.find(p=>p>x+4)??max):([...ps].reverse().find(p=>p<x-4)??0);
    track.scrollTo({left:Math.min(dest,max),behavior:wantsMotion?'smooth':'instant'});
  };
  prev.addEventListener('click',()=>shift(-1));
  next.addEventListener('click',()=>shift(1));
  track.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',update,{passive:true});
  update();
})();

(() => {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const enter = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('motion-enter');
      enter.unobserve(entry.target);
    }
  }, {threshold: 0.25});
  document.querySelectorAll('.feed-head, #work .section-head, .about-grid, #contact h2').forEach(item => enter.observe(item));
})();
