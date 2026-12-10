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
    back:'<path d="m12.8 4.1-8 7.9 8 7.9M5.5 12h15"/>',
    forward:'<path d="m11.2 4.1 8 7.9-8 7.9M18.5 12h-15"/>',
    bookmarks:'<path d="M3 4.1c3.4-.8 6.5-.3 9 1.4 2.5-1.7 5.6-2.2 9-1.4v14.8c-3.4-.8-6.5-.3-9 1.4-2.5-1.7-5.6-2.2-9-1.4ZM12 5.5v14.3"/>',
    more:'<g stroke="none" fill="currentColor"><circle cx="12" cy="5.6" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="18.4" r="1.7"/></g>',
    menu:'<path d="M3.3 5.8h17.4M3.3 12h17.4M3.3 18.2h17.4"/>',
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
  let currentUrl,mode;

  function displayAddress(){
    if(!currentUrl)return;
    const url=new URL(currentUrl);
    const path=url.pathname==='/'?'':url.pathname;
    field.value=mode==='chrome'?url.host+path+url.search+url.hash:url.host;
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
    nav.hidden=!g.navigationInset && !g.navigationRight;
    nav.dataset.side=g.navigationRight?'right':'bottom';
    nav.dataset.navigation=g.navigationStyle;
    ui.style.setProperty('--ad-status',g.statusBarInset+'px');
    ui.style.setProperty('--ad-top',g.browserTop+'px');
    ui.style.setProperty('--ad-bottom',g.browserBottom+'px');
    ui.style.setProperty('--ad-navigation',g.navigationInset+'px');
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
