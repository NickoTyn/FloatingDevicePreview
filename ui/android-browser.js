'use strict';
// Browser controls live in the trusted frame, outside the page being previewed.
(() => {
  const ui=document.createElement('div');
  ui.id='android-ui';
  ui.hidden=true;
  const paths={
    home:'<path d="m3.3 10.1 8.7-7.2 8.7 7.2v10h-6v-6h-5.4v6h-6Z"/>',
    tune:'<path d="M4 8h6m4 0h6M4 16h10m4 0h2"/><circle cx="12" cy="8" r="2"/><circle cx="16" cy="16" r="2"/>',
    star:'<path d="m12 2.8 2.9 5.9 6.5 1-4.7 4.5 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5-4.7-4.5 6.5-1Z"/>',
    reload:'<path d="M20 5v5h-5M20 10a8.3 8.3 0 1 0-.6 6.1"/>',
    back:'<path d="m15.4 3.2-8.3 8.8 8.3 8.8"/>',
    forward:'<path d="m8.6 3.2 8.3 8.8-8.3 8.8"/>',
    bookmarks:'<path d="m9.8 2.4 2.8 5.1 5.6.9-3.2 3.3M7 17.1l-2.5 1.4.9-5.7L1.3 8.4l5.8-.9 2.7-5.1M12 14h10m-10 3.4h8m-8 3.4h6"/>',
    assist:'<path stroke="none" fill="currentColor" d="M11 1c.8 5.4 2.4 7.8 6.2 9.5-3.8 1.7-5.4 4.1-6.2 9.5-.9-5.4-2.4-7.8-6.2-9.5C8.6 8.8 10.1 6.4 11 1ZM3.7 3.3c.4 2.1 1 3.2 2.5 4-1.5.8-2.1 1.9-2.5 4-.4-2.1-1.1-3.2-2.6-4 1.5-.8 2.2-1.9 2.6-4Zm15.5 9.1c.4 2.7 1.2 4 3.1 5.1-1.9 1.1-2.7 2.4-3.1 5.1-.6-2.7-1.3-4-3.2-5.1 1.9-1.1 2.6-2.4 3.2-5.1Z"/>',
    lock:'<rect x="5" y="10" width="14" height="11" rx="2.4"/><path d="M8 10V7.2a4 4 0 0 1 8 0V10"/>',
    more:'<g stroke="none" fill="currentColor"><circle cx="12" cy="5.6" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.4" r="1.7"/></g>',
    menu:'<g stroke="none" fill="currentColor"><circle cx="12" cy="4.3" r="1.45"/><circle cx="12" cy="12" r="1.45"/><circle cx="12" cy="19.7" r="1.45"/></g>',
    recents:'<path d="M5.5 4v16M12 4v16M18.5 4v16"/>',
    systemHome:'<rect x="4" y="4" width="16" height="16" rx="4.25"/>',
    systemBack:'<path d="m15.4 3.8-8.5 8.2 8.5 8.2"/>'
  };
  const icon=key=>'<svg aria-hidden="true" viewBox="0 0 24 24"><use href="#ad-'+key+'"/></svg>';
  function button(action,label,graphic,attributes=''){
    return '<button type="button" data-android-action="'+action+'" aria-label="'+label+'" title="'+label+'" '+attributes+'>'+graphic+'</button>';
  }
  const tabs='<span class="ad-count" aria-hidden="true">1</span>';
  const samsung='class="ad-samsung"', chrome='class="ad-chrome"';
  ui.innerHTML='<svg class="ad-library" aria-hidden="true"><defs>'+
    Object.entries(paths).map(([key,path])=>'<symbol id="ad-'+key+'" viewBox="0 0 24 24">'+path+'</symbol>').join('')+
    '</defs></svg>'+
    '<div id="android-top" role="toolbar" aria-label="Browser address bar">'+
      button('site-home','Site home',icon('home'),chrome)+
      '<form id="android-location" autocomplete="off">'+
        button('android-site','Site information',icon('tune'),chrome)+
        button('android-bookmark','Bookmark this page',icon('star'),samsung)+
        '<label id="android-address-display" class="ad-samsung" for="android-url">'+icon('lock')+'<span></span></label>'+
        '<input id="android-url" type="text" inputmode="url" aria-label="Website address" spellcheck="false" autocomplete="off">'+
        button('reload','Reload page',icon('reload'),samsung)+
      '</form>'+
      button('browser-windows','Open previews',tabs,'id="android-tabs" '+chrome)+
      button('android-menu','More options',icon('more'),chrome)+
    '</div>'+
    '<nav id="android-controls" aria-label="Samsung Internet toolbar">'+
      button('back','Back',icon('back'))+
      button('forward','Forward',icon('forward'))+
      button('site-home','Site home',icon('home'))+
      button('assist','Browsing assist requires a Galaxy device',icon('assist'),'aria-disabled="true"')+
      button('android-bookmarks','Bookmarks',icon('bookmarks'))+
      button('browser-windows','Open previews',tabs)+
      button('android-menu','Menu',icon('menu'))+
    '</nav>'+
    '<div id="android-system-nav" aria-label="Android navigation">'+
      '<div class="ad-gesture" aria-hidden="true"></div>'+
      button('browser-windows','Recent previews',icon('recents'))+
      button('android-home','Open launcher',icon('systemHome'))+
      button('back','System Back',icon('systemBack'))+
    '</div>';
  document.getElementById('glass').appendChild(ui);
  const top=ui.querySelector('#android-top'),controls=ui.querySelector('#android-controls');
  const nav=ui.querySelector('#android-system-nav'),form=ui.querySelector('form'),field=ui.querySelector('input');
  const addressDisplay=ui.querySelector('#android-address-display');
  let currentUrl,mode;

  function displayAddress(){
    if(!currentUrl)return;
    const url=new URL(currentUrl);
    const path=url.pathname==='/'?'':url.pathname;
    field.value=mode==='chrome'?url.host+path+url.search+url.hash:url.host;
    addressDisplay.querySelector('span').textContent=url.host;
    addressDisplay.querySelector('svg').classList.toggle('insecure',url.protocol!=='https:');
    field.setCustomValidity('');
  }
  function updateCount(count){
    if(!Number.isFinite(count))return;
    for(const badge of ui.querySelectorAll('.ad-count'))badge.textContent=count>99?':D':String(Math.max(1,count));
  }
  studio.on('browser-count',updateCount);
  studio.on('browser-focus-address',()=>{if(!ui.hidden && !top.hidden)field.focus();});
  studio.on('frame',({config,g,theme,back,forward,tabCount})=>{
    if(g.platform!=='android'){
      ui.hidden=true;
      field.blur();
      return;
    }
    const nextMode=g.browserMode;
    if(nextMode!==mode || config.url!==currentUrl)field.blur();
    mode=nextMode;currentUrl=config.url;
    ui.dataset.mode=mode;
    ui.hidden=!g.navigationInset && !g.navigationRight && !g.browserVisible;
    top.hidden=!g.browserTop;
    controls.hidden=mode!=='samsung' || !g.browserBottom;
    nav.hidden=!g.navigationReserved && !g.navigationRight;
    nav.dataset.overlay=String(Boolean(g.gestureOverlay));
    nav.dataset.side=g.navigationRight?'right':'bottom';
    nav.dataset.navigation=g.navigationStyle;
    ui.style.setProperty('--ad-status',g.statusBarInset+'px');
    ui.style.setProperty('--ad-top',g.browserFullTop+'px');
    ui.style.setProperty('--ad-bottom',g.browserFullBottom+'px');
    ui.style.setProperty('--ad-top-travel',(g.browserFullTop-g.browserTop)+'px');
    ui.style.setProperty('--ad-bottom-travel',(g.browserFullBottom-g.browserBottom)+'px');
    ui.style.setProperty('--ad-navigation',g.navigationReserved+'px');
    ui.style.setProperty('--ad-navigation-right',(g.navigationRight||0)+'px');
    ui.style.setProperty('--ad-left',(g.contentLeft||0)+'px');
    ui.style.setProperty('--ad-right',(g.contentRight||0)+'px');
    if(mode==='chrome' && /^#[0-9a-f]{6}$/i.test(theme)){
      const [r,green,b]=[1,3,5].map(i=>parseInt(theme.slice(i,i+2),16));
      top.style.setProperty('--ad-top-color',theme);
      top.style.setProperty('--ad-top-ink',r*.299+green*.587+b*.114>152?'#242629':'#f3f5f8');
    }else{
      top.style.removeProperty('--ad-top-color');top.style.removeProperty('--ad-top-ink');
    }
    if(document.activeElement!==field)displayAddress();
    field.title=currentUrl;
    for(const item of controls.querySelectorAll('[data-android-action="back"]'))item.disabled=!back;
    controls.querySelector('[data-android-action="forward"]').disabled=!forward;
    nav.querySelector('[data-android-action="back"]').setAttribute('aria-disabled',String(!back));
    updateCount(tabCount);
  });
  field.addEventListener('focus',()=>{field.value=currentUrl;field.select();});
  field.addEventListener('blur',displayAddress);
  field.addEventListener('input',()=>field.setCustomValidity(''));
  field.addEventListener('keydown',e=>{if(e.key==='Escape')field.blur();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();
    try{await studio.call('browser-navigate',field.value);field.blur();}
    catch{field.setCustomValidity('Enter an HTTP or HTTPS address.');field.reportValidity();}
  });
  ui.addEventListener('click',e=>{
    const item=e.target.closest('button[data-android-action]');
    if(!item || item.disabled || item.getAttribute('aria-disabled')==='true')return;
    const action=item.dataset.androidAction;
    if(action==='site-home')void studio.call('browser-navigate',new URL(currentUrl).origin);
    else void studio.call(action);
  });
})();
