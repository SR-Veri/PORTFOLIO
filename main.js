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
  const finePointer=matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let activeCard=null, library=null, activePreview=null;
  const feed=document.querySelector('#redes .feed-track');
  const feedCards=new Map();
  const saveData=()=>navigator.connection?.saveData===true;
  let expanded=null, expandedVideo=null, returnFocus=null;
  let frameId=0, autoOn=true;
  const queueFeed=()=>{if(!frameId)frameId=requestAnimationFrame(()=>{frameId=0;updateFeed();});};

  if(feed&&typeof HTMLDialogElement!=='undefined'&&HTMLDialogElement.prototype.showModal){
    expanded=document.createElement('dialog');
    expanded.className='expanded-video';
    expanded.setAttribute('aria-labelledby','expanded-video-title');
    expanded.innerHTML='<div class="expanded-video-head"><h2 id="expanded-video-title"></h2><button type="button" class="expanded-video-close"></button></div><video controls playsinline preload="metadata"></video>';
    const close=expanded.querySelector('button');
    close.textContent=t('Cerrar','Close');
    const title=expanded.querySelector('h2');
    expandedVideo=expanded.querySelector('video');
    document.body.append(expanded);
    close.addEventListener('click',()=>expanded.close());
    expanded.addEventListener('click',e=>{if(e.target===expanded)expanded.close();});
    expanded.addEventListener('close',()=>{
      expandedVideo.pause();expandedVideo.removeAttribute('src');expandedVideo.load();
      returnFocus?.focus({preventScroll:true});returnFocus=null;queueFeed();
    });
    expanded.openClip=(card,state,button)=>{
      const time=state.v.currentTime;
      const muted=state.v.paused||state.v.muted||state.isPreview();
      activePreview?.endPreview();activeCard?.stop();stopLibrary();
      returnFocus=button;
      title.textContent=card.dataset.title;
      expanded.classList.toggle('is-portrait',card.classList.contains('portrait'));
      expanded.showModal();close.focus();
      expandedVideo.src=card.dataset.media;
      expandedVideo.muted=muted;
      if(time>0)expandedVideo.currentTime=time;
      expandedVideo.play().catch(()=>{});
    };
  }

  function updateFeed(){
    if(!feed)return;
    if(activeCard?.onFeed&&!activeCard.v.paused){
      const v=activeCard.v.getBoundingClientRect(), t=feed.getBoundingClientRect();
      if(v.right<=Math.max(0,t.left)||v.left>=Math.min(innerWidth,t.right)
        ||v.bottom<=0||v.top>=innerHeight)activeCard.stop();
    }
    if(document.hidden||expanded?.open||!autoOn||reduced.matches||saveData()
      ||(activeCard&&!activeCard.v.paused)||(library&&!library.paused)){
      if(activePreview?.onFeed)activePreview.endPreview();
      return;
    }
    const track=feed.getBoundingClientRect();
    const clip={left:Math.max(0,track.left),right:Math.min(innerWidth,track.right),
      top:Math.max(0,track.top),bottom:Math.min(innerHeight,track.bottom)};
    let best=null, bestScore=-Infinity;
    const center=(clip.left+clip.right)/2;
    for(const [card,state] of feedCards){
      if(!state.canPreview())continue;
      const b=card.getBoundingClientRect();
      const width=Math.max(0,Math.min(clip.right,b.right)-Math.max(clip.left,b.left));
      const height=Math.max(0,Math.min(clip.bottom,b.bottom)-Math.max(clip.top,b.top));
      const ratio=b.width*b.height>0?width*height/(b.width*b.height):0;
      if(ratio<.55)continue;
      const score=ratio-Math.abs((b.left+b.right)/2-center)/Math.max(1,track.width)*.6
        +(activePreview===state ? .08 : 0);
      if(score>bestScore){best=state;bestScore=score;}
    }
    if(activePreview?.onFeed&&activePreview!==best)activePreview.endPreview();
    if(best&&activePreview!==best)best.startPreview();
  }
  function stopLibrary(){if(library&&!library.paused)library.pause();}
  for (const card of document.querySelectorAll('.in-video')){
    const v=card.querySelector('video'), hit=card.querySelector('.video-hit'), controls=card.querySelector('.inline-controls');
    const range=controls.querySelector('input'), sound=controls.querySelector('.media-mute');
    let mode='idle', timer, inside=false, audio=true, suppressed=false;
    const onFeed=!!feed?.contains(card);
    const state={
      v, onFeed, isPreview:()=>mode==='preview',
      canPreview:()=>mode==='preview'||(mode==='idle'&&!suppressed),
      setMode(value){mode=value;card.dataset.mode=value;},
      startPreview(){
        if(!state.canPreview())return;
        activePreview?.endPreview();
        activePreview=state;state.setMode('preview');
        v.loop=onFeed;
        play(true).catch(()=>{if(mode==='preview'){suppressed=true;state.endPreview();}});
      },
      stop(){clearTimeout(timer);v.pause();state.setMode('paused');},
      endPreview(){
        clearTimeout(timer);
        if(mode!=='preview')return;
        v.pause();v.loop=false;state.setMode('idle');
        if(activePreview===state)activePreview=null;
      }
    };
    const play=(mute)=>{
      if(!v.hasAttribute('src'))v.src=card.dataset.media;
      v.muted=mute;
      return v.play();
    };
    if(onFeed){
      feedCards.set(card,state);
      if(expanded){
        const button=document.createElement('button');
        button.className='clip-expand';button.type='button';
        button.textContent=t('Ampliar','Expand')+' ↗';
        button.setAttribute('aria-label',t('Ampliar','Expand')+' '+card.dataset.title);
        button.addEventListener('click',()=>expanded.openClip(card,state,button));
        card.querySelector('.video-canvas').append(button);
      }
    }
    function visual(){
      const manual=mode==='manual'&&!v.paused;
      hit.setAttribute('aria-label',(manual?t('Pausar','Pause'):t('Reproducir','Play'))+' '+card.dataset.title);
      hit.dataset.playing=manual?'1':'0';
    }
    function audioVisual(){
      sound.setAttribute('aria-label',audio?t('Silenciar','Mute'):t('Activar sonido','Unmute'));
      sound.setAttribute('aria-pressed',String(!audio));
    }
    hit.setAttribute('role','button');
    hit.addEventListener('keydown',e=>{if(e.key===' '){e.preventDefault();hit.click();}});
    v.addEventListener('play',visual);v.addEventListener('pause',()=>{visual();queueFeed();});
    v.addEventListener('loadeddata',()=>{card.dataset.loaded='1';});
    v.addEventListener('ended',()=>{if(mode==='preview')state.endPreview();else state.stop();visual();});
    v.addEventListener('timeupdate',()=>{if(v.duration>0)range.value=Math.round(v.currentTime*1000/v.duration);});
    range.addEventListener('input',()=>{if(v.duration>0)v.currentTime=Number(range.value)*v.duration/1000;});
    sound.addEventListener('click',()=>{audio=!audio;v.muted=!audio;audioVisual();});
    card.addEventListener('pointerenter',e=>{
      inside=true;
      if(onFeed||expanded?.open||e.pointerType!=='mouse'||!finePointer.matches||reduced.matches||mode!=='idle')return;
      timer=setTimeout(()=>{
        if(!inside||mode!=='idle'||(activeCard&&!activeCard.v.paused)||(library&&!library.paused))return;
        if(activePreview&&activePreview!==state)activePreview.endPreview();
        activePreview=state;state.setMode('preview');
        play(true).catch(()=>{if(mode==='preview')state.endPreview();});
      },125);
    });
    card.addEventListener('pointerleave',()=>{inside=false;clearTimeout(timer);if(!onFeed)state.endPreview();});
    hit.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();clearTimeout(timer);
      if(mode==='manual'&&!v.paused){state.stop();visual();return;}
      if(activePreview&&activePreview!==state)activePreview.endPreview();
      if(activePreview===state)activePreview=null;
      if(activeCard&&activeCard!==state)activeCard.stop();
      stopLibrary();activeCard=state;state.setMode('manual');v.loop=false;
      controls.hidden=false;audioVisual();
      if(v.ended)v.currentTime=0;
      play(!audio).catch(()=>{if(mode==='manual'){state.stop();visual();}});
      visual();
    });
  }

  if(feed){
    for(const target of [window,feed])target.addEventListener('scroll',queueFeed,{passive:true});
    window.addEventListener('resize',queueFeed,{passive:true});
    window.addEventListener('pageshow',queueFeed);
    document.addEventListener('visibilitychange',queueFeed);
    reduced.addEventListener('change',queueFeed);
    navigator.connection?.addEventListener?.('change',queueFeed);
    const autoplayButton=document.createElement('button');
    autoplayButton.className='clip-autoplay';autoplayButton.type='button';
    const updateButton=()=>{
      autoplayButton.textContent=autoOn?t('Pausar vistas previas','Pause previews'):t('Activar vistas previas','Enable previews');
      autoplayButton.hidden=reduced.matches||saveData();
    };
    autoplayButton.addEventListener('click',()=>{autoOn=!autoOn;updateButton();queueFeed();});
    reduced.addEventListener('change',updateButton);
    navigator.connection?.addEventListener?.('change',updateButton);
    feed.before(autoplayButton);updateButton();queueFeed();
  }

  const area=document.querySelector('#videoteca'), intro=document.querySelector('[data-library-open]');
  if(area&&intro){
    library=area.querySelector('video');
    const pick=area.querySelector('select'), frame=area.querySelector('.library-player');
    const stopCards=()=>{activePreview?.endPreview();activeCard?.stop();};
    const load=()=>{
      const item=pick.selectedOptions[0];
      stopCards();frame.classList.toggle('portrait',item.dataset.orient==='portrait');
      library.setAttribute('aria-label',item.textContent);
      if(library.getAttribute('src')!==item.value)library.src=item.value;
      library.play().catch(()=>{});
    };
    intro.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();area.hidden=false;load();area.scrollIntoView({block:'start'});area.querySelector('h2').focus({preventScroll:true});
    });
    pick.addEventListener('change',load);
    library.addEventListener('play',stopCards);
    area.querySelector('.library-close').addEventListener('click',()=>{
      library.pause();area.hidden=true;intro.focus();queueFeed();
    });
  }

  const bg=document.querySelector('.background-reel'), toggle=document.querySelector('.background-toggle');
  if(bg&&toggle){
    let visible=true, stopped=reduced.matches||navigator.connection?.saveData===true;
    const update=()=>{
      if(stopped||!visible||document.hidden){bg.autoplay=false;bg.pause();return;}
      bg.defaultMuted=true;bg.muted=true;bg.loop=true;bg.playsInline=true;bg.autoplay=true;
      if(!bg.hasAttribute('src'))bg.src=bg.dataset.src;
      bg.play().catch(()=>{});
    };
    function label(){
      toggle.setAttribute('aria-label',bg.paused?t('Reproducir el fondo','Play background video'):t('Pausar el fondo','Pause background video'));
      toggle.firstElementChild.textContent=bg.paused?'▶':'Ⅱ';
    }
    toggle.hidden=false;
    toggle.addEventListener('click',()=>{stopped=!bg.paused;update();label();});
    bg.addEventListener('playing',()=>{bg.parentElement.dataset.moving='1';label();});
    bg.addEventListener('pause',label);
    if('IntersectionObserver' in window){
      const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;update();},{threshold:.06});
      watch.observe(bg.closest('.hero'));
    }
    document.addEventListener('visibilitychange',update);
    window.addEventListener('pageshow',update);
    bg.addEventListener('canplay',update,{once:true});
    reduced.addEventListener('change',e=>{if(e.matches)stopped=true;update();label();});
    update();label();
  }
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
