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
  function stopLibrary(){if(library&&!library.paused)library.pause();}
  for (const card of document.querySelectorAll('.in-video')){
    const v=card.querySelector('video'), hit=card.querySelector('.video-hit'), controls=card.querySelector('.inline-controls');
    const range=controls.querySelector('input'), sound=controls.querySelector('.media-mute');
    let mode='idle', timer, inside=false, audio=true;
    const state={
      v, setMode(value){mode=value;card.dataset.mode=value;},
      stop(){clearTimeout(timer);v.pause();state.setMode('paused');},
      endPreview(){
        clearTimeout(timer);
        if(mode!=='preview')return;
        v.pause();state.setMode('idle');
        if(activePreview===state)activePreview=null;
      }
    };
    const play=(mute)=>{
      if(!v.hasAttribute('src'))v.src=card.dataset.media;
      v.muted=mute;
      return v.play();
    };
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
    v.addEventListener('play',visual);v.addEventListener('pause',visual);
    v.addEventListener('loadeddata',()=>{card.dataset.loaded='1';});
    v.addEventListener('ended',()=>{if(mode==='preview')state.endPreview();else state.stop();visual();});
    v.addEventListener('timeupdate',()=>{if(v.duration>0)range.value=Math.round(v.currentTime*1000/v.duration);});
    range.addEventListener('input',()=>{if(v.duration>0)v.currentTime=Number(range.value)*v.duration/1000;});
    sound.addEventListener('click',()=>{audio=!audio;v.muted=!audio;audioVisual();});
    card.addEventListener('pointerenter',e=>{
      inside=true;
      if(e.pointerType!=='mouse'||!finePointer.matches||reduced.matches||mode!=='idle')return;
      timer=setTimeout(()=>{
        if(!inside||mode!=='idle'||(activeCard&&!activeCard.v.paused)||(library&&!library.paused))return;
        if(activePreview&&activePreview!==state)activePreview.endPreview();
        activePreview=state;state.setMode('preview');
        play(true).catch(()=>{if(mode==='preview')state.endPreview();});
      },125);
    });
    card.addEventListener('pointerleave',()=>{inside=false;clearTimeout(timer);state.endPreview();});
    hit.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();clearTimeout(timer);
      if(mode==='manual'&&!v.paused){state.stop();visual();return;}
      if(activePreview&&activePreview!==state)activePreview.endPreview();
      if(activePreview===state)activePreview=null;
      if(activeCard&&activeCard!==state)activeCard.stop();
      stopLibrary();activeCard=state;state.setMode('manual');
      controls.hidden=false;audioVisual();
      if(v.ended)v.currentTime=0;
      play(!audio).catch(()=>{if(mode==='manual'){state.stop();visual();}});
      visual();
    });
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
      library.pause();area.hidden=true;intro.focus();
    });
  }

  const bg=document.querySelector('.background-reel'), toggle=document.querySelector('.background-toggle');
  if(bg&&toggle){
    let visible=true, stopped=reduced.matches||navigator.connection?.saveData===true;
    const update=()=>{
      if(stopped||!visible||document.hidden){bg.pause();return;}
      if(!bg.hasAttribute('src'))bg.src=bg.dataset.src;
      bg.muted=true;bg.play().catch(()=>{});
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
