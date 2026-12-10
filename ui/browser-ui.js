'use strict';
const browserUI=document.getElementById('browser-ui');
browserUI.innerHTML=`<svg class="icon-library" aria-hidden="true"><defs><symbol id="bi-back" viewBox="0 0 24 24"><path d="m15 4-8 8 8 8"/></symbol><symbol id="bi-forward" viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></symbol><symbol id="bi-page" viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="9.5" rx="2"/><path d="M4.5 17h15M4.5 20.5h15"/></symbol><symbol id="bi-reload" viewBox="0 0 24 24"><path d="M19.2 9a7.3 7.3 0 1 0 .1 6.3M19.3 3.8v5.6h-5.6"/></symbol><symbol id="bi-more" viewBox="0 0 24 24"><g fill="currentColor" stroke="none"><circle cx="4.3" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19.7" cy="12" r="1.8"/></g></symbol><symbol id="bi-share" viewBox="0 0 24 24"><path d="M7.5 8.6H5.4v12h13.2v-12h-2.1M12 14V2m-4 4 4-4 4 4"/></symbol><symbol id="bi-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol><symbol id="bi-tune" viewBox="0 0 24 24"><path d="M3 7h8m4 0h6M3 17h3m4 0h11"/><circle cx="13" cy="7" r="2"/><circle cx="8" cy="17" r="2"/></symbol></defs></svg>
<div class="address-row">
<button type="button" class="safari-side safari-back" data-browser-action="back" aria-label="Back" title="Back"><svg aria-hidden="true"><use href="#bi-back"/></svg></button>
<form id="location" autocomplete="off">
<button type="button" class="safari-tool" data-browser-action="menu" aria-label="Page menu" title="Page menu"><svg aria-hidden="true"><use href="#bi-page"/></svg></button><button type="button" class="chrome-tool" data-browser-action="menu" aria-label="Page controls" title="Page controls"><svg aria-hidden="true"><use href="#bi-tune"/></svg></button>
<input id="browser-url" aria-label="Website address" spellcheck="false" autocomplete="off">
<button type="button" class="safari-tool" data-browser-action="reload" aria-label="Reload page" title="Reload page"><svg aria-hidden="true"><use href="#bi-reload"/></svg></button><button type="button" class="chrome-tool" data-browser-action="browser-copy" aria-label="Copy page address" title="Copy page address"><svg aria-hidden="true"><use href="#bi-share"/></svg></button>
</form>
<button type="button" class="safari-side" data-browser-action="menu" aria-label="More options" title="More options"><svg aria-hidden="true"><use href="#bi-more"/></svg></button>
</div>
<nav class="chrome-tools" aria-label="Chrome toolbar">
<button type="button" class="" data-browser-action="back" aria-label="Back" title="Back"><svg aria-hidden="true"><use href="#bi-back"/></svg></button><button type="button" class="" data-browser-action="forward" aria-label="Forward" title="Forward"><svg aria-hidden="true"><use href="#bi-forward"/></svg></button><button type="button" class="new-tab" data-browser-action="browser-new" aria-label="Open another iPhone preview" title="Open another iPhone preview"><svg aria-hidden="true"><use href="#bi-plus"/></svg></button>
<button type="button" data-browser-action="browser-windows" title="Open previews" aria-label="Open previews"><span class="tab-counter">1</span></button>
<button type="button" class="" data-browser-action="menu" aria-label="More options" title="More options"><svg aria-hidden="true"><use href="#bi-more"/></svg></button>
</nav><div class="home-line"></div>`;
const locationForm=document.getElementById('location');
const urlField=document.getElementById('browser-url');
let currentPage='', browserMode='full', compact=false, motion=0;

function finishAddress(){
  if(currentPage)urlField.value=new URL(currentPage).host;
  urlField.setCustomValidity('');
}
function renderBrowserUI(config,g,theme,back,forward){
  if(g.platform==='android'){
    browserUI.hidden=true;
    browserMode='full';
    if(document.activeElement===urlField)urlField.blur();
    return;
  }
  const nextURL=config.url;
  if(browserMode!==g.browserMode || nextURL!==currentPage)urlField.blur();
  browserMode=g.browserMode;
  compact=g.collapsed;
  currentPage=nextURL;
  browserUI.hidden=!g.browserVisible || (g.browserMode==='safari' && !document.body.classList.contains('safari-control'));
  if(browserUI.hidden)return;
  browserUI.classList.remove('safari','chrome','full');
  browserUI.classList.add(browserMode);
  browserUI.classList.toggle('landscape',config.rotated);
  browserUI.classList.toggle('compact',compact);
  browserUI.style.setProperty('--browser-bottom',g.browserBottom+'px');
  browserUI.style.setProperty('--browser-top',g.browserTop+'px');
  browserUI.style.setProperty('--status-height',g.statusBarInset+'px');
  const hasTint=/^#[0-9a-f]{6}$/i.test(theme);
  browserUI.parentElement.style.setProperty('--browser-surface',hasTint?theme:'var(--browser-default, #fafafa)');
  if(hasTint){
    const rgb=[1,3,5].map(i=>parseInt(theme.slice(i,i+2),16));
    browserUI.dataset.tone=rgb[0]*.299+rgb[1]*.587+rgb[2]*.114>150?'light':'dark';
  }else delete browserUI.dataset.tone;
  if(document.activeElement!==urlField)finishAddress();
  urlField.title=nextURL;
  for(const button of browserUI.querySelectorAll('[data-browser-action="back"]'))button.disabled=!back;
  browserUI.querySelector('[data-browser-action="forward"]').disabled=!forward;
}
urlField.addEventListener('focus',()=>{
  if(compact || (browserMode==='safari' && motion>.01))void studio.call('browser-expand');
  urlField.value=currentPage;
  urlField.select();
});
urlField.addEventListener('keydown',e=>{if(e.key==='Escape')urlField.blur();});
urlField.addEventListener('blur',finishAddress);
urlField.addEventListener('input',()=>urlField.setCustomValidity(''));
locationForm.addEventListener('submit',async e=>{
  e.preventDefault();
  try{await studio.call('browser-navigate',urlField.value);urlField.blur();}
  catch{urlField.setCustomValidity('Enter an HTTP or HTTPS address.');urlField.reportValidity();}
});
browserUI.addEventListener('click',e=>{
  const button=e.target.closest('button[data-browser-action]');
  if(button && !button.disabled)void studio.call(button.dataset.browserAction);
});
studio.on('safari-control',({part,tone,rim,config,g,theme,back,forward})=>{
  browserUI.dataset.part=part;
  browserUI.style.zoom=String(config.scale);
  browserUI.style.setProperty('--rim',rim+'px');
  renderBrowserUI(config,g,theme,back,forward);
  if(tone)browserUI.dataset.tone=tone;
});
studio.on('safari-motion',value=>{
  motion=value;
  browserUI.style.setProperty('--collapse',String(value));
  // Controls shrink into the glass before their hit targets disappear.
  const tools=1-Math.min(1,value*1.35);
  browserUI.style.setProperty('--tools',String(tools));
  for(const button of locationForm.querySelectorAll('.safari-tool'))button.inert=tools<.1;
});
if(document.body.classList.contains('safari-control')){
  const light=event=>{
    const rect=browserUI.getBoundingClientRect();
    browserUI.style.setProperty('--light-x',100*(event.clientX-rect.left)/Math.max(1,rect.width)+'%');
    browserUI.style.setProperty('--light-y',100*(event.clientY-rect.top)/Math.max(1,rect.height)+'%');
  };
  browserUI.addEventListener('pointermove',light);
  browserUI.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    light(event);browserUI.classList.add('pressed');void studio.call('safari-press',true);
  });
  const release=()=>{
    if(!browserUI.classList.contains('pressed'))return;
    browserUI.classList.remove('pressed');void studio.call('safari-press',false);
  };
  window.addEventListener('pointerup',release,true);
  window.addEventListener('pointercancel',release,true);
  window.addEventListener('blur',release);
  browserUI.addEventListener('pointerleave',()=>{release();browserUI.style.removeProperty('--light-x');browserUI.style.removeProperty('--light-y');});
}
studio.on('browser-focus-address',()=>{if(browserMode!=='full')urlField.focus();});
studio.on('browser-count',count=>{browserUI.querySelector('.tab-counter').textContent=count>99?':D':String(count);});
