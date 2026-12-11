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
  const player = document.querySelector('dialog.player');
  if (!player || typeof player.showModal !== 'function') return;
  const stage = player.querySelector('.player-stage');
  const title = player.querySelector('#player-title');
  const video = stage.querySelector('video');
  const fallback = player.querySelector('.player-link');
  const error = player.querySelector('.video-error');
  const picker = player.querySelector('#video-select');
  const [prev,next] = player.querySelectorAll('[data-step]');
  const links = [...document.querySelectorAll('a.watch[data-video]')];
  const unique = new Map();
  for (const link of links) {
    if (!unique.has(link.dataset.video)) unique.set(link.dataset.video, link);
  }
  const clips = [...unique.values()];
  for (const [index, link] of clips.entries()) picker.add(new Option(link.dataset.title,index));

  let opener;
  function loadClip(index) {
    const link=clips[index];
    if (!link) return;
    picker.value=String(index);
    prev.disabled=index===0;
    next.disabled=index===clips.length-1;
    const label=index===0?'Showreel':link.dataset.title;
    title.textContent=label;
    picker.options[0].text='Showreel';
    error.hidden=true;
    stage.classList.toggle('portrait',link.dataset.orient==='portrait');
    fallback.href=link.href;
    video.setAttribute('aria-label',label);
    video.src=link.href;
    video.play().catch(()=>{});
  }
  document.addEventListener('click', event => {
    const link=event.target.closest('a.watch[data-video]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const index=clips.findIndex(clip=>clip.dataset.video===link.dataset.video);
    if(index<0)return;
    event.preventDefault();
    opener=link;
    player.showModal();
    loadClip(index);
  });
  picker.addEventListener('change',()=>loadClip(Number(picker.value)));
  prev.addEventListener('click',()=>loadClip(Number(picker.value)-1));
  next.addEventListener('click',()=>loadClip(Number(picker.value)+1));
  video.addEventListener('error',()=>{ if(player.open&&video.hasAttribute('src'))error.hidden=false; });
  player.addEventListener('close',()=>{
    video.pause();
    video.removeAttribute('src');
    video.load();
    opener?.focus({preventScroll:true});
  });
  player.addEventListener('click',event=>{if(event.target===player)player.close();});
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
