(async()=>{
  const grid=document.getElementById('grid'),empty=document.getElementById('empty'),q=document.getElementById('q');
  let games=[];
  try{const r=await fetch('games.json',{cache:'no-store'});games=(await r.json()).games||[];}catch(e){games=[];}
  const safeUrl=u=>{try{return new URL(u).protocol==='https:'?u:null}catch(e){return null}};
  const safeImg=u=>{if(typeof u!=='string'||!u)return null;if(/^assets\/[\w.\-\/]+\.(png|jpe?g|webp|gif|svg)$/i.test(u)&&!u.includes('..'))return u;return safeUrl(u)};
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
  const link=(cls,label,href)=>{const a=el('a',cls,label);a.href=href;a.rel='noopener noreferrer';a.target='_blank';return a};
  function render(){
    const s=q.value.toLowerCase();grid.replaceChildren();
    const list=games.filter(g=>[g.title,g.description,g.genre,(g.tech||[]).join(' ')].join(' ').toLowerCase().includes(s));
    empty.hidden=list.length>0;
    for(const g of list){
      const c=el('article','card');
      const th=safeImg(g.screenshot||g.thumbnail);
      if(th){const i=el('img');i.src=th;i.alt='Screenshot '+(g.title||g.id||'');i.loading='lazy';i.referrerPolicy='no-referrer';c.append(i)}
      else{c.append(el('div','ph','\ud83e\udd88'))}
      const b=el('div','b');
      b.append(el('h2',null,g.title||g.id),el('span','tag',[g.genre,g.status].filter(Boolean).join(' \u00b7 ')),el('p',null,g.description||''));
      const bt=el('div','btns');
      const p=safeUrl(g.play),a=safeUrl(g.apk),r=safeUrl(g.repo);
      if(p)bt.append(link('p','\u25b6 Spielen',p));
      if(a)bt.append(link('p','\u2b07 APK',a));
      if(r)bt.append(link(null,'\ud83d\udd27 Selber bauen',r));
      b.append(bt);c.append(b);grid.append(c);
    }
  }
  q.addEventListener('input',render);render();
})();
