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
