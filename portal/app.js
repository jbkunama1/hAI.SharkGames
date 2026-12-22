(async()=>{
  const $=id=>document.getElementById(id);
  const grid=$('grid'),empty=$('empty'),q=$('q'),chipsEl=$('chips'),themesEl=$('themes'),statsEl=$('stats');
  const root=document.documentElement,KEY='shark-theme';
  const THEMES=[['ocean','Ocean','#07131f'],['neon','Neon','#0a0614'],['aurora','Aurora','#06130f'],['sunset','Sunset','#170a10'],['light','Light','#eef3f8']];
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
  const safeUrl=u=>{try{return new URL(u).protocol==='https:'?u:null}catch(e){return null}};
  const safeImg=u=>{if(typeof u!=='string'||!u)return null;if(/^assets\/[\w.\-\/]+\.(png|jpe?g|webp|gif|svg)$/i.test(u)&&!u.includes('..'))return u;return safeUrl(u)};
  const link=(cls,label,href)=>{const a=el('a',cls,label);a.href=href;a.rel='noopener noreferrer';a.target='_blank';return a};

  function setTheme(t){
    if(!THEMES.some(x=>x[0]===t))t='ocean';
    root.dataset.theme=t;
    try{localStorage.setItem(KEY,t)}catch(e){}
    const m=document.querySelector('meta[name=theme-color]');
    if(m)m.setAttribute('content',THEMES.find(x=>x[0]===t)[2]);
    themesEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.t===t)));
  }
  for(const [id,label] of THEMES){
    const b=el('button');b.type='button';b.dataset.t=id;b.title=label;b.setAttribute('aria-label','Theme '+label);
    b.addEventListener('click',()=>setTheme(id));themesEl.append(b);
  }
  let saved='ocean';try{saved=localStorage.getItem(KEY)||'ocean'}catch(e){}
  setTheme(saved);

  let games=[];
  try{const r=await fetch('games.json',{cache:'no-store'});games=(await r.json()).games||[];}catch(e){games=[];}

  const stat=(n,l)=>{const d=el('div','stat');d.append(el('b',null,String(n)),el('span',null,l));return d};
  statsEl.append(
    stat(games.length,'Spiele'),
    stat(games.filter(g=>safeUrl(g.play)).length,'Direkt spielbar'),
    stat(games.filter(g=>safeUrl(g.repo)).length,'Open Source')
  );

  let genre='';
  const genres=[...new Set(games.map(g=>g.genre).filter(Boolean))].sort();
  function renderChips(){
    chipsEl.replaceChildren();
    for(const g of ['',...genres]){
      const b=el('button',null,g||'Alle');b.type='button';b.setAttribute('aria-pressed',String(g===genre));
      b.addEventListener('click',()=>{genre=g;renderChips();render()});chipsEl.append(b);
    }
  }

  function render(){
    const s=q.value.toLowerCase().trim();grid.replaceChildren();
    const list=games.filter(g=>(!genre||g.genre===genre)&&[g.title,g.description,g.genre,(g.tech||[]).join(' ')].join(' ').toLowerCase().includes(s));
    empty.hidden=list.length>0;
    list.forEach((g,n)=>{
      const c=el('article','card glass');c.style.setProperty('--i',String(Math.min(n,12)));
      const th=safeImg(g.screenshot||g.thumbnail);
      if(th){const i=el('img');i.src=th;i.alt='Screenshot '+(g.title||g.id||'');i.loading='lazy';i.decoding='async';i.referrerPolicy='no-referrer';c.append(i)}
      else c.append(el('div','ph','\ud83e\udd88'));
      const b=el('div','b');
      b.append(el('h2',null,g.title||g.id));
      const meta=el('div','meta');
      if(g.status)meta.append(el('span','pill st',g.status));
      if(g.genre)meta.append(el('span','pill',g.genre));
      for(const t of (g.tech||[]).slice(0,3))meta.append(el('span','pill',String(t)));
      b.append(meta,el('p',null,g.description||''));
      const bt=el('div','btns');
      const p=safeUrl(g.play),a=safeUrl(g.apk),r=safeUrl(g.repo);
      if(p)bt.append(link('p','\u25b6 Spielen',p));
      if(a)bt.append(link('p','\u2b07 APK',a));
      if(r)bt.append(link(null,'\ud83d\udd27 Selber bauen',r));
      b.append(bt);c.append(b);grid.append(c);
    });
  }
  q.addEventListener('input',render);
  renderChips();render();
})();
