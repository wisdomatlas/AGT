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
