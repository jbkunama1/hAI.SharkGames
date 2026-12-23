(()=>{
  const root=document.documentElement,app=document.getElementById('app'),logoutBtn=document.getElementById('logout'),toastEl=document.getElementById('toast');
  const el=(tag,props,...kids)=>{
    const e=document.createElement(tag);
    for(const[k,v]of Object.entries(props||{})){
      if(k==='class')e.className=v;
      else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);
      else if(k==='value'||k==='checked'||k==='disabled')e[k]=v;
      else if(v!==false&&v!==null&&v!==undefined)e.setAttribute(k,v===true?'':v);
    }
    for(const c of kids.flat())if(c!==null&&c!==undefined&&c!==false)e.append(c.nodeType?c:document.createTextNode(String(c)));
    return e;
  };
  const fld=(label,input,wide)=>el('label',{class:'fld'+(wide?' wide':'')},label,input);
  const btn=(label,cls,onclick)=>el('button',{type:'button',class:'btn '+(cls||''),onclick},label);
  let S=null,csrf='',tab='design',themeEdit=null,gameEdit=null,tt=0;

  function toast(msg,isErr){
    toastEl.textContent=msg;toastEl.className='toast glass'+(isErr?' err':'');toastEl.hidden=false;
    clearTimeout(tt);tt=setTimeout(()=>{toastEl.hidden=true},isErr?6000:2800);
  }
  const act=fn=>async(...a)=>{try{await fn(...a)}catch(e){toast(e.message||'Fehler',true)}};

  async function api(method,path,body,raw){
    const h={};if(csrf)h['X-CSRF-Token']=csrf;let b;
    if(raw!==undefined){h['Content-Type']='application/octet-stream';b=raw}
    else if(body!==undefined){h['Content-Type']='application/json';b=JSON.stringify(body)}
    const r=await fetch(path,{method,headers:h,body:b,credentials:'same-origin'});
    if(r.status===401&&path!=='/api/admin/login'){showLogin();throw new Error('Nicht angemeldet')}
    if(!r.ok){let m=r.statusText;try{m=(await r.json()).error||m}catch(e){}throw new Error(m)}
    return r;
  }
  async function reload(){
    S=await(await api('GET','/api/admin/state')).json();csrf=S.csrf;
    const t=S.themes.find(x=>x.id===S.settings.defaultTheme)||S.themes[0];
    SG.applyTheme(root,t);SG.applySettings(root,S.settings);
    SG.loadFonts(S.fonts.map(n=>({name:n,url:'/fonts/'+encodeURIComponent(n)+'.woff2'})));
  }
  async function download(path,fallback){
    const r=await api('GET',path),b=await r.blob();
    const m=/filename="([^"]+)"/.exec(r.headers.get('Content-Disposition')||'');
    const a=el('a',{href:URL.createObjectURL(b),download:m?m[1]:fallback});
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  }

  function showLogin(){
    S=null;csrf='';logoutBtn.hidden=true;
    const pw=el('input',{type:'password',autocomplete:'current-password',required:true,id:'pw'});
    const form=el('form',{class:'panel glass login',onsubmit:act(async ev=>{
      ev.preventDefault();
      const r=await api('POST','/api/admin/login',{password:pw.value});
      csrf=(await r.json()).csrf;pw.value='';await reload();render();
    })},el('h2',null,'Anmelden'),fld('Passwort',pw),el('div',{class:'row'},el('button',{type:'submit',class:'btn pri'},'Anmelden')));
    app.replaceChildren(form);pw.focus();
  }

  function render(){
    logoutBtn.hidden=false;
    const tabs=el('div',{class:'tabs',role:'tablist'});
    for(const[id,label]of[['design','Design'],['games','Spiele'],['data','Daten']]){
      const b=el('button',{type:'button',role:'tab','aria-pressed':String(tab===id),onclick:()=>{tab=id;render()}},label);
      tabs.append(b);
    }
    const view=tab==='design'?viewDesign():tab==='games'?viewGames():viewData();
    app.replaceChildren(tabs,...view);
  }

  const PRESET_FONTS=['Orbitron','Rajdhani','Audiowide','Inter','Roboto','Georgia','Verdana','Trebuchet MS','Courier New'];

  function viewDesign(){
    const s=S.settings,f={};
    f.siteTitle=el('input',{type:'text',value:s.siteTitle,maxlength:'60'});
    f.kicker=el('input',{type:'text',value:s.kicker,maxlength:'40'});
    f.lead=el('textarea',{maxlength:'300',value:s.lead});
    f.defaultTheme=el('select',null,S.themes.map(t=>el('option',{value:t.id},t.label)));f.defaultTheme.value=s.defaultTheme;
    const dl=el('datalist',{id:'fontlist'},[...S.fonts,...PRESET_FONTS].map(n=>el('option',{value:n})));
    f.fontDisplay=el('input',{type:'text',list:'fontlist',value:s.fontDisplay,maxlength:'40',placeholder:'Standard (Orbitron)'});
    f.fontBody=el('input',{type:'text',list:'fontlist',value:s.fontBody,maxlength:'40',placeholder:'Standard (Inter)'});
    f.radius=el('input',{type:'range',min:'4',max:'32',step:'1',value:String(s.radius)});
    const rl=el('span',null,s.radius+' px');f.radius.addEventListener('input',()=>{rl.textContent=f.radius.value+' px'});
    f.animations=el('input',{type:'checkbox',checked:s.animations});
    f.themeSwitcher=el('input',{type:'checkbox',checked:s.themeSwitcher});
    const save=btn('Einstellungen speichern','pri',act(async()=>{
      await api('PUT','/api/admin/settings',{siteTitle:f.siteTitle.value,kicker:f.kicker.value,lead:f.lead.value,defaultTheme:f.defaultTheme.value,
        fontDisplay:f.fontDisplay.value,fontBody:f.fontBody.value,radius:Number(f.radius.value),animations:f.animations.checked,themeSwitcher:f.themeSwitcher.checked});
      await reload();render();toast('Gespeichert');
    }));
    const general=el('section',{class:'panel glass'},el('h2',null,'Allgemein & Schrift'),
      el('div',{class:'grid2'},fld('Titel',f.siteTitle),fld('Kicker',f.kicker),fld('Standard-Theme',f.defaultTheme),
        fld('Überschriften-Schrift',f.fontDisplay),fld('Text-Schrift',f.fontBody),fld(el('span',null,'Eckenradius: ',rl),f.radius),fld('Einleitung',f.lead,true),
        el('label',{class:'chk'},f.animations,'Animationen aktiv'),el('label',{class:'chk'},f.themeSwitcher,'Theme-Umschalter für Besucher')),
      dl,el('p',{class:'hint'},'Systemschriften gelten nur, wenn sie auf dem Gerät des Besuchers installiert sind. Für eigene Schriften unten eine WOFF2-Datei hochladen.'),
      el('div',{class:'row'},save));

    const list=el('div',{class:'list'},S.themes.map(t=>{
      const sw=el('span',{class:'sw'});sw.style.background=SG.swatch(t);
      return el('div',{class:'item'},sw,el('span',{class:'nm'},t.label,' ',el('small',null,'('+t.id+')')),
        btn('Bearbeiten','',()=>{themeEdit={id:t.id,isNew:false,data:{...t}};render()}),
        btn('Duplizieren','',()=>{themeEdit={id:(t.id+'-kopie').slice(0,48),isNew:true,data:{...t,label:(t.label+' Kopie').slice(0,24)}};render()}),
        btn('Löschen','dng',act(async()=>{
          if(!confirm('Theme "'+t.label+'" löschen?'))return;
          await api('DELETE','/api/admin/themes/'+encodeURIComponent(t.id));await reload();render();toast('Gelöscht');
        })));
    }));
    const themes=el('section',{class:'panel glass'},el('h2',null,'Themes'),list,
      el('div',{class:'row'},btn('Neues Theme','pri',()=>{
        const b=S.themes[0]||{};themeEdit={id:'',isNew:true,data:{label:'Neues Theme',base:b.base||'#07131f',b1:b.b1||'#19c2c9',b2:b.b2||'#2563eb',b3:b.b3||'#0ea5a4',fg:b.fg||'#e8f4f8',mut:b.mut||'#8fb0c4',ac:b.ac||'#19c2c9',ink:b.ink||'#04222a',glassAlpha:b.glassAlpha||0.07}};render();
      })));
    themes.lastChild.style.marginTop='.8rem';
    const out=[general,themes];
    if(themeEdit)out.push(themeEditor());
    out.push(fontPanel());
    return out;
  }

  const COLORS=[['base','Hintergrund'],['b1','Farbfleck 1'],['b2','Farbfleck 2'],['b3','Farbfleck 3'],['fg','Text'],['mut','Text gedimmt'],['ac','Akzent'],['ink','Text auf Akzent']];
  function themeEditor(){
    const t=themeEdit,d=t.data;
    const pv=el('div',{class:'pv'},el('div',{class:'pc'},el('h3',null,'Vorschau'),el('p',null,'So wirken Text, Glas-Karten und Akzentfarbe.'),el('span',{class:'pb'},'\u25b6 Spielen')));
    const upd=()=>SG.applyTheme(pv,d);
    const idIn=el('input',{type:'text',value:t.id,maxlength:'48',placeholder:'z. B. mein-theme',disabled:!t.isNew});
    const label=el('input',{type:'text',value:d.label,maxlength:'24'});label.addEventListener('input',()=>{d.label=label.value});
    const cols=COLORS.map(([k,l])=>{
      const i=el('input',{type:'color',value:d[k]});i.addEventListener('input',()=>{d[k]=i.value;upd()});return fld(l,i);
    });
    const ga=el('input',{type:'range',min:'0.03',max:'0.8',step:'0.01',value:String(d.glassAlpha)});
    ga.addEventListener('input',()=>{d.glassAlpha=Number(ga.value);upd()});
    upd();
    const save=btn('Theme speichern','pri',act(async()=>{
      const id=idIn.value.trim();
      if(!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id))throw new Error('ID: nur a-z, 0-9, _ und -');
      if(t.isNew&&S.themes.some(x=>x.id===id))throw new Error('ID existiert bereits');
      const body={label:d.label,glassAlpha:d.glassAlpha};for(const[k]of COLORS)body[k]=d[k];
      await api('PUT','/api/admin/themes/'+encodeURIComponent(id),body);
      themeEdit=null;await reload();render();toast('Theme gespeichert');
    }));
    return el('section',{class:'panel glass'},el('h2',null,t.isNew?'Neues Theme':'Theme bearbeiten'),
      el('div',{class:'grid2'},fld('ID',idIn),fld('Name',label),...cols,fld('Glas-Deckkraft',ga)),
      el('div',{class:'row'},btn('Abbrechen','',()=>{themeEdit=null;render()}),save),pv);
  }

  function fontPanel(){
    const name=el('input',{type:'text',maxlength:'40',placeholder:'Schriftname, z. B. Bangers'});
    const file=el('input',{type:'file',accept:'.woff2,font/woff2'});
    const up=btn('Hochladen','pri',act(async()=>{
      const f=file.files[0];if(!f)throw new Error('Bitte WOFF2-Datei wählen');
      if(f.size>1500000)throw new Error('Datei zu groß (max. 1,5 MB)');
      await api('POST','/api/admin/fonts?name='+encodeURIComponent(name.value.trim()),undefined,await f.arrayBuffer());
      await reload();render();toast('Schrift gespeichert');
    }));
    const list=el('div',{class:'list'},S.fonts.map(n=>el('div',{class:'item'},el('span',{class:'nm'},n),
      btn('Löschen','dng',act(async()=>{
        if(!confirm('Schrift "'+n+'" löschen?'))return;
        await api('DELETE','/api/admin/fonts/'+encodeURIComponent(n));await reload();render();toast('Gelöscht');
      })))));
    return el('section',{class:'panel glass'},el('h2',null,'Eigene Schriften (WOFF2)'),S.fonts.length?list:el('p',{class:'hint'},'Noch keine eigenen Schriften.'),
      el('div',{class:'grid2'},fld('Name',name),fld('Datei',file)),el('div',{class:'row'},up),
      el('p',{class:'hint'},'Nach dem Hochladen den Namen oben bei „Überschriften-Schrift“ oder „Text-Schrift“ eintragen.'));
  }

  function viewGames(){
    const list=el('div',{class:'list'},S.games.map(g=>el('div',{class:'item'},
      el('span',{class:'nm'},g.title,' ',el('small',null,'('+g.id+(g.status?', '+g.status:'')+')')),
      btn('Bearbeiten','',()=>{gameEdit={id:g.id,isNew:false,data:{...g,tech:(g.tech||[]).join(', ')}};render()}),
      btn('Löschen','dng',act(async()=>{
        if(!confirm('Spiel "'+g.title+'" löschen?'))return;
        await api('DELETE','/api/admin/games/'+encodeURIComponent(g.id));await reload();render();toast('Gelöscht');
      })))));
    const panel=el('section',{class:'panel glass'},el('h2',null,'Spiele ('+S.games.length+')'),list,
      el('div',{class:'row'},btn('Neues Spiel','pri',()=>{gameEdit={id:'',isNew:true,data:{title:'',description:'',genre:'',status:'prototype',repo:'',play:'',apk:'',screenshot:'',screenshots:[],tech:''}};render()})));
    panel.lastChild.style.marginTop='.8rem';
    return gameEdit?[panel,gameEditor()]:[panel];
  }

  function gameEditor(){
    const t=gameEdit,d=t.data;
    d.screenshots=Array.isArray(d.screenshots)?[...d.screenshots]:[];
    const txt=(k,max,ph)=>{const i=el('input',{type:'text',value:d[k]||'',maxlength:String(max),placeholder:ph||''});i.addEventListener('input',()=>{d[k]=i.value});return i};
    const idIn=el('input',{type:'text',value:t.id,maxlength:'48',placeholder:'z. B. hai-meinspiel',disabled:!t.isNew});
    const desc=el('textarea',{maxlength:'600',value:d.description||''});desc.addEventListener('input',()=>{d.description=desc.value});
    const status=el('select',null,['playable','prototype','wip'].map(x=>el('option',{value:x},x)));
    if(d.status&&!['playable','prototype','wip'].includes(d.status))status.append(el('option',{value:d.status},d.status));
    status.value=d.status||'prototype';status.addEventListener('change',()=>{d.status=status.value});

    const shotBox=el('div',{class:'shotbox'});
    const drawShots=()=>{
      shotBox.replaceChildren();
      d.screenshots.forEach((u,k)=>{
        shotBox.append(el('div',{class:'shot'},
          el('img',{class:'thumb',src:u,alt:'Bild '+(k+1)}),
          el('div',{class:'row'},
            k>0?btn('\u2190','',()=>{[d.screenshots[k-1],d.screenshots[k]]=[d.screenshots[k],d.screenshots[k-1]];drawShots()}):null,
            btn('Entfernen','dng',()=>{d.screenshots.splice(k,1);drawShots()}))));
      });
      if(d.screenshots.length<3){
        const f=el('input',{type:'file',accept:'image/png,image/jpeg,image/webp,image/gif',multiple:true});
        f.addEventListener('change',act(async()=>{
          const files=[...f.files].slice(0,3-d.screenshots.length);
          for(const file of files){
            if(file.size>3000000)throw new Error(file.name+': max. 3 MB');
            const r=await(await api('POST','/api/admin/images',undefined,await file.arrayBuffer())).json();
            d.screenshots.push(r.url);
          }
          drawShots();
        }));
        shotBox.append(el('div',{class:'shot'},el('span',{class:'hint'},'Bild hinzufügen ('+d.screenshots.length+'/3)'),f));
      }
    };
    drawShots();

    const save=btn('Spiel speichern','pri',act(async()=>{
      const id=idIn.value.trim();
      if(!/^[a-z0-9][a-z0-9_-]{0,47}$/.test(id))throw new Error('ID: nur a-z, 0-9, _ und -');
      if(t.isNew&&S.games.some(x=>x.id===id))throw new Error('ID existiert bereits');
      const body={title:d.title,description:d.description,genre:d.genre,status:d.status,repo:d.repo,play:d.play,apk:d.apk,screenshot:d.screenshot,screenshots:d.screenshots,
        tech:String(d.tech||'').split(',').map(x=>x.trim()).filter(Boolean)};
      await api('PUT','/api/admin/games/'+encodeURIComponent(id),body);
      gameEdit=null;await reload();render();toast('Spiel gespeichert');
    }));
    return el('section',{class:'panel glass'},el('h2',null,t.isNew?'Neues Spiel':'Spiel bearbeiten'),
      el('div',{class:'grid2'},fld('ID',idIn),fld('Titel',txt('title',80)),fld('Genre',txt('genre',30)),fld('Status',status),
        fld('Beschreibung',desc,true),fld('Repo (https)',txt('repo',300,'https://github.com/...')),fld('Spielen-Link (https)',txt('play',300)),
        fld('APK-Link (https)',txt('apk',300)),fld('Bild-URL (optional)',txt('screenshot',300,'https://... oder assets/...')),fld('Technik (Komma-getrennt)',txt('tech',200)),
        el('div',{class:'fld wide'},'Screenshots (bis zu 3, PNG/JPEG/WebP/GIF, je max. 3 MB)',shotBox),
        el('p',{class:'hint wide'},'Hochgeladene Bilder haben Vorrang vor der Bild-URL. Das erste Bild ist das Titelbild; Besucher können auf der Karte durch alle Bilder wechseln.')),
      el('div',{class:'row'},btn('Abbrechen','',()=>{gameEdit=null;render()}),save));
  }

  function viewData(){
    const file=el('input',{type:'file',accept:'application/json,.json'});
    const mode=el('select',null,el('option',{value:'merge'},'Zusammenführen (vorhandene IDs werden überschrieben)'),el('option',{value:'replace'},'Ersetzen (Abschnitte in der Datei ersetzen den Bestand)'));
    const imp=btn('JSON importieren','pri',act(async()=>{
      const f=file.files[0];if(!f)throw new Error('Bitte JSON-Datei wählen');
      if(f.size>2000000)throw new Error('Datei zu groß (max. 2 MB)');
      let data;try{data=JSON.parse(await f.text())}catch(e){throw new Error('Keine gültige JSON-Datei')}
      if(mode.value==='replace'&&!confirm('Bestand wirklich ersetzen? Exportiere vorher eine Sicherung.'))return;
      const r=await(await api('POST','/api/admin/import',{mode:mode.value,data})).json();
      await reload();render();toast('Import fertig: '+r.themes+' Themes, '+r.games+' Spiele');
    }));
    return [
      el('section',{class:'panel glass'},el('h2',null,'Export'),
        el('div',{class:'row'},btn('Datenbank exportieren (.db)','',act(()=>download('/api/admin/export/db','sharkgames.db'))),
          btn('JSON exportieren','',act(()=>download('/api/admin/export/json','sharkgames.json')))),
        el('p',{class:'hint'},'Die .db-Datei enthält Einstellungen, Themes, Spiele sowie hochgeladene Schriften und Screenshots (SQLite). Das JSON enthält Einstellungen, Themes und Spiele, aber keine Schriftdateien und keine hochgeladenen Bilder.')),
      el('section',{class:'panel glass'},el('h2',null,'JSON-Import'),
        el('div',{class:'grid2'},fld('Datei',file),fld('Modus',mode)),el('div',{class:'row'},imp),
        el('p',{class:'hint'},'Akzeptiert den Export oder eine games.json mit {"games":[...]}. Alle Einträge werden vor dem Speichern geprüft; bei einem Fehler wird nichts geändert.'))
    ];
  }

  logoutBtn.addEventListener('click',act(async()=>{await api('POST','/api/admin/logout',{});showLogin()}));
  (async()=>{try{await reload();render()}catch(e){if(!S)showLogin()}})();
})();
