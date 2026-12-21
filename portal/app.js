(async()=>{
  const grid=document.getElementById('grid'),empty=document.getElementById('empty'),q=document.getElementById('q');
  let games=[];
  try{const r=await fetch('games.json',{cache:'no-store'});games=(await r.json()).games||[];}catch(e){games=[];}
  const safe=u=>{try{return new URL(u).protocol==='https:'?u:null}catch(e){return null}};
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
  function render(){
    const s=q.value.toLowerCase();grid.replaceChildren();
    const list=games.filter(g=>[g.title,g.description,g.genre,(g.tech||[]).join(' ')].join(' ').toLowerCase().includes(s));
    empty.hidden=list.length>0;
    for(const g of list){
      const c=el('article','card');
      const th=safe(g.thumbnail);if(th){const i=el('img');i.src=th;i.alt='';i.loading='lazy';i.referrerPolicy='no-referrer';c.append(i)}
      const b=el('div','b');
      b.append(el('h2',null,g.title||g.id),el('span','tag',[g.genre,g.status].filter(Boolean).join(' · ')),el('p',null,g.description||''));
      const bt=el('div','btns');
      const p=safe(g.play),r=safe(g.repo);
      if(p){const a=el('a','p','Spielen');a.href=p;a.rel='noopener noreferrer';bt.append(a)}
      if(r){const a=el('a',null,'GitHub');a.href=r;a.rel='noopener noreferrer';bt.append(a)}
      b.append(bt);c.append(b);grid.append(c);
    }
  }
  q.addEventListener('input',render);render();
})();
