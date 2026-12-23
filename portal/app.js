(async()=>{
  const $=id=>document.getElementById(id);
  const grid=$('grid'),empty=$('empty'),q=$('q'),chipsEl=$('chips'),themesEl=$('themes'),statsEl=$('stats');
  const root=document.documentElement,KEY='shark-theme';
  const PH='https://raw.githubusercontent.com/jbkunama1/trt.TechnikJeopardy/main/game.gif';
  const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e};
  const safeUrl=u=>{try{return new URL(u).protocol==='https:'?u:null}catch(e){return null}};
  const safeImg=u=>{if(typeof u!=='string'||!u)return null;if(/^\/img\/[a-f0-9]{16}$/.test(u))return u;if(/^assets\/[\w.\-\/]+\.(png|jpe?g|webp|gif|svg)$/i.test(u)&&!u.includes('..'))return u;return safeUrl(u)};
  const link=(cls,label,href)=>{const a=el('a',cls,label);a.href=href;a.rel='noopener noreferrer';a.target='_blank';return a};

  let data={settings:{},themes:[],games:[],fonts:[]};
  try{const r=await fetch('/api/public',{cache:'no-store'});if(!r.ok)throw 0;data=await r.json()}catch(e){}
  const S=data.settings||{},themes=data.themes||[],games=data.games||[];

  SG.applySettings(root,S);
  SG.loadFonts(data.fonts);
  if(S.siteTitle){$('brand').textContent=S.siteTitle;document.title=S.siteTitle}
  if(typeof S.kicker==='string')$('kicker').textContent=S.kicker;
  if(typeof S.lead==='string')$('lead').textContent=S.lead;

  function setTheme(id,persist){
    const t=themes.find(x=>x.id===id)||themes.find(x=>x.id===S.defaultTheme)||themes[0];
    if(!t)return;
    SG.applyTheme(root,t);
    if(persist){try{localStorage.setItem(KEY,t.id)}catch(e){}}
    themesEl.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.t===t.id)));
  }
  themesEl.hidden=S.themeSwitcher===false;
  for(const t of themes){
    const b=el('button');b.type='button';b.dataset.t=t.id;b.title=t.label;b.setAttribute('aria-label','Theme '+t.label);
    b.style.setProperty('--c',SG.swatch(t));
    b.addEventListener('click',()=>setTheme(t.id,true));themesEl.append(b);
  }
  let saved=null;try{saved=localStorage.getItem(KEY)}catch(e){}
  setTheme(S.themeSwitcher===false?S.defaultTheme:(saved||S.defaultTheme),false);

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

  function shots(g){
    const src=(Array.isArray(g.screenshots)&&g.screenshots.length)?g.screenshots:[g.screenshot||g.thumbnail];
    const imgs=src.map(safeImg).filter(Boolean).slice(0,3);
    const wrap=el('div','shots');
    const i=el('img');i.loading='lazy';i.decoding='async';i.referrerPolicy='no-referrer';
    const name=g.title||g.id||'';
    const dots=el('div','dots');
    let cur=0;
    const usePh=()=>{i.src=PH;i.alt='Platzhalter '+name};
    i.addEventListener('error',()=>{if(i.src!==PH)usePh()});
    const set=n=>{
      cur=n;i.alt='Screenshot '+(n+1)+' '+name;i.src=imgs[n];
      [...dots.children].forEach((d,k)=>d.setAttribute('aria-pressed',String(k===n)));
    };
    wrap.append(i);
    if(!imgs.length){usePh();return wrap}
    if(imgs.length>1){
      imgs.forEach((_,k)=>{
        const d=el('button');d.type='button';d.setAttribute('aria-label','Bild '+(k+1));
        d.addEventListener('click',()=>set(k));dots.append(d);
      });
      i.addEventListener('click',()=>set((cur+1)%imgs.length));
      wrap.append(dots);
    }
    set(0);
    return wrap;
  }

  function render(){
    const s=q.value.toLowerCase().trim();grid.replaceChildren();
    const list=games.filter(g=>(!genre||g.genre===genre)&&[g.title,g.description,g.genre,(g.tech||[]).join(' ')].join(' ').toLowerCase().includes(s));
    empty.hidden=list.length>0;
    list.forEach((g,n)=>{
      const c=el('article','card glass');c.style.setProperty('--i',String(Math.min(n,12)));
      c.append(shots(g));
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
