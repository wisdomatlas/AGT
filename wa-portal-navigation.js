/* Wisdom Atlas v1.7.3: one reusable, keyboard-accessible mobile navigation. */
(()=>{'use strict';
  const doc=document, root=doc.documentElement;
  const mobile=matchMedia('(max-width: 1000px)');
  const localMobile=matchMedia('(max-width: 1250px)');
  const controls=[];
  function button(kind,nav){
    const b=doc.createElement('button');
    b.type='button';b.className='wa-mobile-toggle wa-mobile-'+kind;
    b.setAttribute('aria-expanded','false');
    if(!nav.id)nav.id='wa-mobile-'+kind+'-nav';
    b.setAttribute('aria-controls',nav.id);
    const icon=doc.createElement('span');
    icon.className='wa-mobile-icon';icon.setAttribute('aria-hidden','true');icon.textContent='☰';
    const text=doc.createElement('span');text.className='wa-mobile-label';
    b.append(icon,text);
    return b;
  }
  function setLabels(){
    const en=root.lang.toLowerCase().startsWith('en');
    for(const c of controls){
      const isGlobal=c.kind==='global';
      const noun=isGlobal?(en?'Main menu':'Ana menü'):(c.magazine?'Dergi menüsü':'Seri menüsü');
      const expanded=c.button.getAttribute('aria-expanded')==='true';
      c.button.querySelector('.wa-mobile-label').textContent=isGlobal?(en?'Menu':'Menü'):noun;
      c.button.setAttribute('aria-label',noun+(en?(expanded?' — close':' — open'):(expanded?' — kapat':' — aç')));
    }
  }
  function change(c,open,focus=false){
    c.button.setAttribute('aria-expanded',String(open));
    c.nav.classList.toggle('wa-mobile-open',open);
    c.host.classList.toggle('wa-mobile-expanded',open);
    if(!open){
      c.nav.querySelectorAll('details[open]').forEach(d=>{d.open=false});
      if(focus)c.button.focus();
    }
    setLabels();
  }
  function bind(kind,host,nav,b,magazine=false){
    const c={kind,host,nav,button:b,magazine};
    controls.push(c);
    b.addEventListener('click',()=>{
      const opening=b.getAttribute('aria-expanded')!=='true';
      // Keep the two menus independent, but never cover the screen with both.
      if(opening)for(const other of controls)if(other!==c)change(other,false);
      change(c,opening);
    });
    nav.addEventListener('click',e=>{
      if(e.target.closest('a')&&(kind==='global'?mobile:localMobile).matches)change(c,false);
    });
    return c;
  }
  const global=doc.querySelector('[data-wa-global],header.wa-root-header');
  if(global){
    const nav=global.querySelector('nav');
    if(nav){
      const b=button('global',nav);
      const top=global.querySelector('.top');
      if(top){
        // Main site: preserve the existing language/theme controls and their IDs.
        let actions=Array.from(top.children).find(x=>x.tagName==='DIV');
        if(!actions){
          actions=doc.createElement('div');
          for(const x of Array.from(top.children))if(x.tagName==='BUTTON')actions.append(x);
          top.append(actions);
        }
        actions.classList.add('wa-root-actions');
        actions.append(b);
      }else{
        nav.before(b);
      }
      bind('global',global,nav,b);
    }
  }
  const local=doc.querySelector('header[data-wa-collection-header]');
  if(local){
    const nav=local.querySelector('nav[data-wa-local-nav]');
    const existing=local.querySelector('#menu-toggle');
    if(nav&&existing){
      // Sızıntı already has a tested, native menu handler. Do not add a duplicate listener.
      local.classList.add('wa-own-local-menu');
      existing.classList.add('wa-mobile-existing');
      existing.textContent='☰ Dergi menüsü';
      existing.addEventListener('click',()=>{
        if(existing.getAttribute('aria-expanded')==='true'){
          for(const c of controls)change(c,false);
        }
      });
      for(const c of controls)c.button.addEventListener('click',()=>{
        if(existing.getAttribute('aria-expanded')==='true')existing.click();
      });
    }else if(nav){
      let target=nav;
      if(nav.parentElement===local){
        // Kırık Testi: brand and theme are in the same nav. Keep both visible
        // while grouping only the navigation links in a collapsible container.
        target=doc.createElement('div');target.className='wa-local-links';
        for(const x of Array.from(nav.children)){
          if((x.tagName==='A'&&!x.classList.contains('brand'))||x.tagName==='DETAILS')target.append(x);
        }
        nav.append(target);
        nav.classList.add('wa-inline-local');
      }
      const b=button('local',target);
      target.before(b);
      bind('local',local,target,b);
    }
  }
  if(controls.length){
    root.classList.add('wa-mobile-ready');
    setLabels();
    new MutationObserver(setLabels).observe(root,{attributes:true,attributeFilter:['lang']});
    doc.addEventListener('keydown',e=>{
      if(e.key==='Escape')for(const c of controls)if(c.button.getAttribute('aria-expanded')==='true'){change(c,false,true);break}
    });
    doc.addEventListener('click',e=>{
      for(const c of controls)if(c.button.getAttribute('aria-expanded')==='true'&&!c.host.contains(e.target))change(c,false);
    });
    const reset=()=>controls.forEach(c=>change(c,false));
    mobile.addEventListener('change',reset);localMobile.addEventListener('change',reset);
  }
})();

/* Wisdom Atlas v1.8.1: shared, device-local reading preferences and bookmarks. */
(()=>{
'use strict';
const doc=document, root=doc.documentElement, $=(q,p=doc)=>p.querySelector(q), $$=(q,p=doc)=>Array.from(p.querySelectorAll(q));
const KEYS={prefs:'wa-shared-reading-prefs-v1',marks:'wa-shared-bookmarks-v1',recent:'wa-shared-recent-v1'};
const read=(key)=>{try{const v=JSON.parse(localStorage.getItem(key));return v&&typeof v==='object'&&!Array.isArray(v)?v:{}}catch{return {}}};
const write=(key,data)=>{try{localStorage.setItem(key,JSON.stringify(data));return true}catch{return false}};
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const make=(tag,cls,text,parent)=>{const el=doc.createElement(tag);if(cls)el.className=cls;if(text)el.textContent=text;if(parent)parent.append(el);return el};
const button=(parent,text,fn,label)=>{const b=make('button','wa-r-button',text,parent);b.type='button';if(label)b.setAttribute('aria-label',label);b.addEventListener('click',fn);return b};
const safePath=(path)=>{try{if(typeof path!=='string'||!path.startsWith('/')||path.startsWith('//')||path.includes('\\'))return null;const u=new URL(path,location.origin);return u.origin===location.origin?u.pathname:null}catch{return null}};
const path=safePath(location.pathname.replace(/\/index\.html$/,'/'));
function sorted(key){return Object.entries(read(key)).filter(([k,r])=>safePath(k)&&r&&typeof r.title==='string'&&typeof r.time==='number').sort((a,b)=>b[1].time-a[1].time)}
function record(key,entry,limit){const obj=read(key);obj[path]=entry;const pairs=Object.entries(obj).sort((a,b)=>(b[1]?.time||0)-(a[1]?.time||0));return write(key,Object.fromEntries(pairs.slice(0,limit)))}
function themeIsDark(){return [root,doc.body].some(el=>el&&(el.classList.contains('dark')||el.dataset.theme==='dark'||el.dataset.mode==='dark'))}
let synchronizing=false;
function setTheme(theme){
  if(theme!=='dark'&&theme!=='light')return;
  const native=$('header #theme, header [data-action="theme"], [data-wa-collection-header] #theme');
  if(native&&themeIsDark()!==(theme==='dark')){synchronizing=true;native.click();synchronizing=false}
}
function themeSync(){
  setTheme(read(KEYS.prefs).theme);
  doc.addEventListener('click',e=>{
    if(synchronizing||!e.target.closest?.('header #theme, header [data-action="theme"]'))return;
    setTimeout(()=>{const p=read(KEYS.prefs);p.theme=themeIsDark()?'dark':'light';write(KEYS.prefs,p)},0)
  });
}
function list(){
  const saved=$('section#saved');if(!saved)return;
  const panel=make('div','wa-r-library');panel.setAttribute('data-pagefind-ignore','');saved.append(panel);
  function render(){
    const en=root.lang.startsWith('en');panel.replaceChildren();
    make('h2','',en?'Reading bookmarks':'Okuma yer imlerim',panel);
    make('p','wa-r-help',en?'Shared across Wisdom Atlas on this browser.':'Wisdom Atlas bölümlerinin tamamında, bu tarayıcıda saklanır.',panel);
    for(const [key,heading] of [[KEYS.marks,en?'Bookmarks':'Yer imleri'],[KEYS.recent,en?'Continue reading':'Kaldığım yerden devam']]){
      make('h3','',heading,panel);const rows=sorted(key);
      if(!rows.length){make('p','wa-r-help',en?'No entries yet.':'Henüz kayıt yok.',panel);continue}
      const ul=make('ul','wa-r-records','',panel);
      for(const [k,r] of rows){
        const li=make('li','','',ul),a=make('a','',r.title,li);a.href=safePath(k)+(key===KEYS.marks?'?wa-position=bookmark':'?wa-position=recent');
        if(r.collection)make('small','',String(r.collection),li);
        const pct=num(r.ratio,0,1);if(pct!==null)make('span','wa-r-pct',Math.round(pct*100)+'%',li);
        button(li,en?'Remove':'Kaldır',()=>{const data=read(key);delete data[k];if(write(key,data))render()});
      }
    }
  }
  render();window.addEventListener('storage',e=>{if(e.key===KEYS.marks||e.key===KEYS.recent)render()});
  new MutationObserver(render).observe(root,{attributes:true,attributeFilter:['lang']});
  window.addEventListener('pageshow',render);window.addEventListener('hashchange',render);
}
function identify(){
  const main=$('main');if(!main||!path)return null;
  const legacy=$('main.reading-page article#reader');
  if(legacy)return {main,text:legacy,measure:legacy,anchor:$('.tools',main)||legacy,native:$('.tools',main),kind:'legacy'};
  const kt=$('main article[data-pagefind-body] .reading');
  if(kt)return {main,text:kt,measure:kt,outer:kt.closest('article'),anchor:$('.reader-tools',main)||kt.closest('article'),native:$('.reader-tools',main),kind:'kt'};
  const siz=$('main article.reading[data-pagefind-body] .content');
  if(siz)return {main,text:siz,measure:siz,outer:siz.closest('article'),anchor:$('.reader-tools',main)||siz,native:$('.reader-tools',main),kind:'siz'};
  if(!main.matches('.wa-main'))return null;
  const prose=$('.wa-prose',main);
  if(prose)return {main,text:prose,measure:prose,anchor:$('.wa-tools',main)||prose,native:$('.wa-tools',main),kind:'risale'};
  const direct=$(':scope > article',main),sections=$$(':scope > section[id^="pdf-"] > article',main),images=$$('img.prayer-page',main).filter(x=>!x.closest('details'));
  if(sections.length)return {main,text:sections[0],texts:sections,measure:main,anchor:sections[0].closest('section'),kind:'central'};
  if(direct&&!images.length)return {main,text:direct,measure:direct,anchor:direct,kind:'central'};
  if(images.length)return {main,images,measure:main,text:null,anchor:images[0].closest('section[id^="pdf-"]')||images[0].closest('a')||images[0],kind:'pdf'};
  return null;
}
function startReader(spec){
  const {main,text,measure,anchor,native,outer,images,kind}=spec;
  root.classList.add('wa-r-active');main.classList.add('wa-r-main');
  if(text)(spec.texts||[text]).forEach(x=>x.classList.add('wa-r-text'));
  if(outer)outer.classList.add('wa-r-outer');
  if(images)images.forEach(i=>i.classList.add('wa-r-image'));
  const collection=$('header[data-wa-collection-header] .brand')?.firstChild?.textContent.trim()||'Wisdom Atlas';
  const title=($('.wa-main h1, main h1')?.textContent||doc.title).trim().slice(0,350);
  const toolbar=make('div','wa-r-toolbar');toolbar.setAttribute('data-wa-common-reader','1');toolbar.setAttribute('data-pagefind-ignore','');toolbar.setAttribute('role','region');toolbar.setAttribute('aria-label','Okuma araçları');
  anchor.before(toolbar);
  const actions=make('div','wa-r-actions','',toolbar);
  const options=make('details','wa-r-options','',toolbar);
  const summary=make('summary','','Okuma ayarları',options);
  const fields=make('div','wa-r-fields','',options);
  const status=make('p','wa-r-status','',toolbar);status.setAttribute('role','status');status.hidden=true;
  const warn=()=>{status.hidden=false;status.textContent='Tarayıcı depolaması kullanılamıyor; değişiklik bu sayfayla sınırlı.'};
  let preferences=read(KEYS.prefs);
  const apply=()=>{
    const s=num(preferences.size,14,34),l=num(preferences.line,1.35,2.3),w=num(preferences.width,560,1080),z=num(preferences.zoom,60,100);
    for(const [key,value,unit] of [['size',s,'px'],['line',l,''],['width',w,'px'],['zoom',z,'%']]){
      if(value===null)root.style.removeProperty('--wa-common-'+key);else root.style.setProperty('--wa-common-'+key,String(value)+unit);
      root.classList.toggle('wa-r-has-'+key,value!==null)
    }
  };
  function change(key,val){preferences={...read(KEYS.prefs),[key]:val};apply();if(!write(KEYS.prefs,preferences))warn()}
  const baseSize=()=>text?clamp(parseFloat(getComputedStyle(text).fontSize)||20,14,34):20;
  const sizeLabel=make('span','wa-r-value','',actions);
  function refreshSize(){sizeLabel.textContent=text?Math.round(baseSize())+' px':(num(preferences.zoom,60,100)||100)+'%'}
  const step=d=>{if(text)change('size',clamp(Math.round(baseSize())+d*2,14,34));else change('zoom',clamp((num(preferences.zoom,60,100)||100)+d*10,60,100));refreshSize()};
  const minus=button(actions,text?'A−':'−',()=>step(-1),text?'Yazıyı küçült':'Sayfayı küçült');
  actions.insertBefore(minus,sizeLabel);
  button(actions,text?'A+':'+',()=>step(1),text?'Yazıyı büyüt':'Sayfayı büyüt');
  function selectField(label,choices,selected,fn){
    const lab=make('label','','',fields);make('span','',label,lab);
    const sel=make('select','','',lab);
    for(const [value,name] of choices){const opt=make('option','',name,sel);opt.value=value}
    sel.value=String(selected??'');sel.addEventListener('change',()=>fn(sel.value));return sel
  }
  let lineSelect,widthSelect;
  if(text){
    lineSelect=selectField('Satır aralığı',[['','Esere göre'],['1.5','Sıkı'],['1.85','Normal'],['2.15','Geniş']],num(preferences.line,1.35,2.3),v=>change('line',v?Number(v):null));
    widthSelect=selectField('Metin genişliği',[['','Esere göre'],['640','Dar'],['820','Normal'],['1080','Geniş']],num(preferences.width,560,1080),v=>change('width',v?Number(v):null));
  }else make('p','wa-r-help','Orijinal sayfayı tam boyutta açmak için resme dokunun. PDF metni değiştirilmez.',fields);
  const theme=selectField('Görünüm',[['light','Açık'],['dark','Koyu']],themeIsDark()?'dark':'light',v=>{setTheme(v);change('theme',v)});
  button(fields,'Yazı ayarlarını sıfırla',()=>{for(const k of ['size','line','width','zoom'])preferences[k]=null;apply();if(!write(KEYS.prefs,preferences))warn();if(lineSelect)lineSelect.value='';if(widthSelect)widthSelect.value='';refreshSize()});
  button(actions,'Ayarlar',()=>{options.open=!options.open;settings.setAttribute('aria-expanded',String(options.open))});
  const settings=actions.lastElementChild;settings.setAttribute('aria-expanded','false');options.addEventListener('toggle',()=>settings.setAttribute('aria-expanded',String(options.open)));
  const mark=button(actions,'☆ Yer imi',()=>{const data=read(KEYS.marks);if(data[path]){delete data[path];if(!write(KEYS.marks,data)){warn();return}}else if(!record(KEYS.marks,entry(),500)){warn();return}refreshMark()});
  function refreshMark(){const on=!!read(KEYS.marks)[path];mark.textContent=on?'★ Yer imi':'☆ Yer imi';mark.setAttribute('aria-pressed',String(on));mark.title=on?'Yer imini kaldır':'Şu anki okuma konumunu kaydet'}
  const focus=button(actions,'Odak',()=>toggleFocus(!root.classList.contains('wa-r-focus')));
  const exit=button(doc.body,'Odaktan çık',()=>toggleFocus(false));exit.classList.add('wa-r-exit');exit.hidden=true;
  function toggleFocus(on){root.classList.toggle('wa-r-focus',on);focus.setAttribute('aria-pressed',String(on));focus.textContent=on?'Odaktan çık':'Odak';exit.hidden=!on;if(on)exit.focus({preventScroll:true});else focus.focus({preventScroll:true});updateProgress()}
  doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&root.classList.contains('wa-r-focus'))toggleFocus(false)});
  if(native){
    // Retain original actions and handlers. Hide only superseded, positively identified controls.
    let duplicates=[];
    if(kind==='legacy'){duplicates=$$('#smaller,#larger,#width,#spacing,#focus',native);$('.read-progress',main)?.classList.add('wa-r-replaced')}
    if(kind==='risale')duplicates=$$('[data-action="minus"],[data-action="plus"],[data-action="theme"],[data-action="focus"]',native);
    if(kind==='kt')duplicates=$$('label',native).filter(x=>x.querySelector('input[type="range"]')).concat($$('button',native).filter(x=>x.textContent.trim()==='Odak modu'));
    if(kind==='siz')duplicates=$$('[data-panel="settings"],#reader-focus',native);
    duplicates.forEach(e=>(e.matches('select')&&e.closest('label')||e).classList.add('wa-r-replaced'));
    const extra=make('details','wa-r-native');extra.setAttribute('data-pagefind-ignore','');make('summary','','Diğer okuma araçları',extra);
    toolbar.after(extra);extra.append(native);
  }
  const continuation=make('div','wa-r-continuation','',toolbar);
  const requested=new URLSearchParams(location.search).get('wa-position');
  const prior=(requested==='bookmark'?read(KEYS.marks)[path]:read(KEYS.recent)[path])||read(KEYS.marks)[path];
  const oldRatio=num(prior?.ratio,0,1);
  let resumed=false,engaged=false,timer=0;
  function bounds(){
    const r=measure.getBoundingClientRect(),top=r.top+scrollY;
    const header=$('[data-wa-global],header.wa-root-header');const offset=header&&getComputedStyle(header).display!=='none'?header.getBoundingClientRect().height+12:12;
    return {start:Math.max(0,top-offset),span:Math.max(0,r.height-Math.max(100,innerHeight-offset-20))}
  }
  function ratio(){const b=bounds();return b.span<2?(scrollY>=b.start?1:0):clamp((scrollY-b.start)/b.span,0,1)}
  function entry(){return {title,collection,ratio:ratio(),time:Date.now()}}
  if(oldRatio!==null&&(oldRatio>.015||requested)){
    button(continuation,requested==='bookmark'?'Yer imine git':'Kaldığın yerden devam',()=>{resumed=true;engaged=true;const b=bounds();scrollTo({top:b.start+b.span*oldRatio,behavior:'auto'});updateProgress();saveRecent();continuation.hidden=true});
    make('span','wa-r-help',Math.round(oldRatio*100)+'% kayıtlı konum',continuation)
  }else continuation.hidden=true;
  const progress=make('div','wa-r-progress','',toolbar),bar=make('progress','','',progress),pct=make('span','','',progress);
  bar.max=100;bar.setAttribute('aria-label','Bu bölümdeki okuma ilerlemesi');
  function updateProgress(){const p=Math.round(ratio()*100);bar.value=p;pct.textContent=p+'%'}
  function saveRecent(){if(engaged&&ratio()>.005)record(KEYS.recent,entry(),120)}
  function activity(){engaged=true}
  for(const e of ['wheel','touchstart','pointerdown','keydown'])window.addEventListener(e,activity,{passive:true,once:true});
  window.addEventListener('scroll',()=>{updateProgress();if(!engaged&&!resumed)return;clearTimeout(timer);timer=setTimeout(saveRecent,350)},{passive:true});
  window.addEventListener('resize',updateProgress);window.addEventListener('pagehide',saveRecent);
  window.addEventListener('storage',e=>{if(e.key===KEYS.marks)refreshMark();if(e.key===KEYS.prefs){preferences=read(KEYS.prefs);apply();setTheme(preferences.theme);if(lineSelect)lineSelect.value=preferences.line||'';if(widthSelect)widthSelect.value=preferences.width||'';theme.value=themeIsDark()?'dark':'light';refreshSize()}});
  // Preserve native theme control and keep the shared selector up to date.
  new MutationObserver(()=>{theme.value=themeIsDark()?'dark':'light'}).observe(root,{attributes:true,attributeFilter:['class','data-theme','data-mode']});
  new MutationObserver(()=>{theme.value=themeIsDark()?'dark':'light'}).observe(doc.body,{attributes:true,attributeFilter:['class','data-theme','data-mode']});
  apply();refreshSize();refreshMark();updateProgress();
  if('ResizeObserver'in window)new ResizeObserver(updateProgress).observe(measure);
}
function previewLinks(){
  // The preview server hosts every collection under the same loopback origin.
  // Only Wisdom Atlas's own absolute anchors are converted. External references are untouched.
  if(!['127.0.0.1','localhost','[::1]'].includes(location.hostname))return;
  if(!document.title.startsWith('[YEREL]'))document.title='[YEREL] '+document.title;
  const fix=a=>{
    if(!a||!a.matches('a[href]'))return;
    try{const url=new URL(a.getAttribute('href'),location.href);
      if(url.origin==='https://wisdomatlas.github.io')a.setAttribute('href',url.pathname+url.search+url.hash)
    }catch{}
  };
  function scan(el){if(el.nodeType!==1)return;fix(el);el.querySelectorAll('a[href]').forEach(fix)}
  scan(document.documentElement);
  new MutationObserver(records=>{for(const r of records){
    if(r.type==='attributes')fix(r.target);else r.addedNodes.forEach(scan)
  }}).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['href']});
  document.addEventListener('click',e=>fix(e.target.closest?.('a[href]')),true);
}
function init(){previewLinks();themeSync();list();const spec=identify();if(spec)startReader(spec)}
if(doc.readyState==='loading')doc.addEventListener('DOMContentLoaded',()=>setTimeout(init,0),{once:true});else setTimeout(init,0);
})();
