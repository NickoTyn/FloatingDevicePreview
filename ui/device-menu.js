'use strict';
const $=id=>document.getElementById(id);
const glyphs={back:0xe72b,forward:0xe72a,reload:0xe72c,sync:0xe895,down:0xe70d,next:0xe76c,edit:0xe70f,
  bolt:0xe945,globe:0xe774,size:0xe799,rotate:0xe7ad,pin:0xe718,frame:0xe739,camera:0xe722,code:0xe943,
  minimize:0xe921,copy:0xe8c8,close:0xe8bb,check:0xe73e,phone:0xe8ea,tablet:0xe70a,laptop:0xe770,monitor:0xe7f4,custom:0xe740};
function setGlyph(el,key){el.setAttribute('aria-hidden','true');el.dataset.icon=key;el.textContent=String.fromCodePoint(glyphs[key]);}
for(const el of document.querySelectorAll('i[data-icon]'))setGlyph(el,el.dataset.icon);
const panel=$('panel'),choices=$('choices'),passage=$('passage');
let state,layout,trigger,hoverTimer,pendingTarget,lastPoint,typeAhead='',lastTyped=0;
function call(action,data={}){
  return studio.call(action,{id:state.id,...data});
}
function items(group){
  return [...group.querySelectorAll('button[role^="menuitem"]:not(:disabled)')].filter(el=>el.offsetWidth>0);
}
function focus(el){
  if(!el)return;
  const group=choices.contains(el)?choices:panel;
  for(const item of items(group))item.tabIndex=item===el?0:-1;
  el.focus({preventScroll:true});
  const box=el.getBoundingClientRect(),bounds=group.getBoundingClientRect();
  if(box.bottom>bounds.bottom)group.scrollTop+=box.bottom-bounds.bottom+1;
  else if(box.top<bounds.top)group.scrollTop+=box.top-bounds.top-1;
}
function cancelHover(){
  clearTimeout(hoverTimer);hoverTimer=undefined;pendingTarget=undefined;
}
function closeChild(restore=false){
  cancelHover();
  if(!trigger)return;
  const previous=trigger;
  trigger=null;previous.setAttribute('aria-expanded','false');
  if(restore || choices.contains(document.activeElement))focus(previous);
  choices.hidden=true;passage.hidden=true;
  if(layout)void call('menu-flyout',{top:0,height:0});
}
function positionChild(){
  if(!trigger || !layout)return;
  const height=Math.min(layout.root.height,$('options').offsetHeight+16);
  const anchor=trigger.getBoundingClientRect();
  const top=Math.max(0,Math.min(Math.round(anchor.top-12),layout.height-height));
  choices.style.top=(top+5)+'px';
  choices.style.maxHeight=(height-14)+'px';
  const rootEdge=layout.root.x+(layout.right?layout.root.width-7:7);
  const childEdge=layout.columnX+(layout.right?7:layout.columnWidth-7);
  passage.style.left=(Math.min(rootEdge,childEdge)-1)+'px';
  passage.style.width=(Math.abs(rootEdge-childEdge)+2)+'px';
  passage.style.top=choices.style.top;passage.style.height=choices.style.maxHeight;
  passage.hidden=false;
  void call('menu-flyout',{top,height});
}
function openChild(button,enter=false){
  cancelHover();
  if(!button || !layout)return;
  const list=$('options');
  if(trigger!==button){
    trigger?.setAttribute('aria-expanded','false');
    trigger=button;trigger.setAttribute('aria-expanded','true');
    choices.setAttribute('aria-labelledby',button.id);
    renderOptions(button.dataset.pane);
    choices.hidden=false;choices.scrollTop=0;
    positionChild();
    focus(button);
  }
  if(enter)focus(list.querySelector('[aria-checked="true"]')??list.firstElementChild);
}
function renderOptions(which){
  const profileRows=()=>state.profiles.map(p=>({label:p.name,icon:p.family,value:p.id,command:'profile',selected:p.id===state.profile.id}));
  const browserRows=()=>Object.entries(state.modes).map(([id,label])=>({label,value:id,command:'browser-mode',selected:id===state.mode}));
  const scaleRows=()=>[{label:'Automatic',detail:'Display DPI',command:'reset',selected:state.autoScale},
    ...state.scales.map(scale=>({label:Math.round(scale*100)+'%',value:scale,command:'scale',selected:!state.autoScale && state.scale===scale}))];
  const options=which==='profile'?profileRows():which==='browser'?browserRows():scaleRows();
  const list=$('options');list.replaceChildren();
  for(const row of options){
    const option=document.createElement('button');option.className='row choice';option.dataset.command=row.command;
    if(row.value!==undefined)option.dataset.value=String(row.value);
    option.setAttribute('role','menuitemradio');option.setAttribute('aria-checked',String(row.selected));
    if(row.icon){const icon=document.createElement('i');setGlyph(icon,row.icon);option.append(icon);}
    const label=document.createElement('span');label.textContent=row.label;option.append(label);
    if(row.detail){const detail=document.createElement('small');detail.textContent=row.detail;option.append(detail);}
    if(row.selected){const check=document.createElement('i');setGlyph(check,'check');option.append(check);}
    list.append(option);
  }
}
studio.on('device-menu',async data=>{
  layout=undefined;closeChild();lastPoint=undefined;
  state=data;typeAhead='';document.body.classList.toggle('keyboard',data.keyboard);
  $('name').textContent=data.profile.name;$('profile-art').dataset.family=data.profile.family;
  $('profile').setAttribute('aria-label','Change device, '+data.profile.name);
  const url=new URL(data.url);$('host').textContent=url.host+(url.pathname==='/'?'':url.pathname);
  $('url').title='Change URL · '+data.url;$('url').setAttribute('aria-label','Change URL, '+$('host').textContent);
  $('galaxy-gestures').hidden=data.profile.id!=='galaxy-s24-ultra';
  $('galaxy-gestures').setAttribute('aria-checked',String(data.galaxyGestures));
  $('browser').hidden=data.profile.family!=='phone';
  $('browser').querySelector('span').textContent=data.profile.platform==='android'?'Android browser':'iPhone browser';
  $('browser-value').textContent=data.modes[data.mode];
  $('scale-value').textContent=(data.autoScale?'Auto · ':'')+Math.round(data.scale*100)+'%';
  $('orientation').textContent=data.orientation;
  for(const [key,value] of [['auto-reload',data.autoReload],['top',data.top],['frame',data.framed]]){
    panel.querySelector('[data-command="'+key+'"]').setAttribute('aria-checked',String(value));
  }
  for(const key of ['back','forward'])panel.querySelector('[data-command="'+key+'"]').disabled=!data[key];
  panel.style.width='';panel.scrollTop=0;
  const result=await call('menu-size',{height:$('home').offsetHeight+16});
  if(state!==data || !result)return;
  layout=result;panel.style.left=(layout.root.x+7)+'px';
  panel.style.width=(layout.root.width-14)+'px';
  panel.style.maxHeight=(layout.root.height-14)+'px';
  choices.style.left=(layout.columnX+7)+'px';
  choices.style.width=(layout.columnWidth-14)+'px';
  document.body.classList.toggle('opens-left',!layout.right);
  focus($('profile'));
  void call('menu-ready');
});
function triggerAt(target){
  if(target.closest('#profile-art'))return $('profile');
  return target.closest('[data-pane]');
}
document.addEventListener('click',e=>{
  if(!layout)return;
  cancelHover();
  const submenu=triggerAt(e.target);
  if(submenu){openChild(submenu,true);return;}
  const button=e.target.closest('button');
  if(!button || button.disabled)return;
  const command=button.dataset.command;
  if(command)void call('menu-pick',{command,value:command==='scale'?Number(button.dataset.value):button.dataset.value});
});
function movingToChild(previous,point){
  if(!previous || !trigger)return false;
  const rect=choices.getBoundingClientRect();
  const edge=layout.right?rect.left:rect.right;
  const dx=point.x-previous.x;
  if(!dx || (layout.right?dx<0:dx>0))return false;
  const ahead=(edge-point.x)/dx;
  if(ahead<0)return false;
  const y=point.y+(point.y-previous.y)*ahead;
  return y>=rect.top-8 && y<=rect.bottom+8;
}
function onPointer(e){
  if(!layout || e.pointerType==='touch')return;
  document.body.classList.remove('keyboard');
  const previous=lastPoint;
  const point={x:e.clientX,y:e.clientY};
  lastPoint=point;
  if(!panel.contains(e.target)){cancelHover();return;}
  const next=triggerAt(e.target);
  if(next===trigger || (!next && !trigger)){cancelHover();return;}
  const approaching=movingToChild(previous,point);
  if(hoverTimer!==undefined && pendingTarget===next && !approaching)return;
  cancelHover();pendingTarget=next;
  hoverTimer=setTimeout(()=>next?openChild(next):closeChild(),approaching?300:trigger?150:90);
}
document.addEventListener('pointerover',onPointer);
document.addEventListener('pointermove',onPointer);
document.documentElement.addEventListener('pointerleave',()=>{lastPoint=undefined;cancelHover();});
panel.addEventListener('scroll',()=>{
  if(!trigger)return;
  const anchor=trigger.getBoundingClientRect(),root=panel.getBoundingClientRect();
  if(anchor.bottom<=root.top || anchor.top>=root.bottom)closeChild();
  else positionChild();
});
document.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerdown',e=>{
  if(layout && !panel.contains(e.target) && !choices.contains(e.target) && e.target!==passage)void call('menu-dismiss');
});
document.addEventListener('keydown',e=>{
  if(!layout || e.ctrlKey || e.metaKey || e.altKey)return;
  cancelHover();document.body.classList.add('keyboard');
  const group=choices.contains(document.activeElement)?choices:panel;
  const list=items(group),at=list.indexOf(document.activeElement);
  function navigate(item){if(group===panel)closeChild();focus(item);}
  if((e.key==='Enter'||e.key===' ') && document.activeElement?.matches('button'))document.activeElement.click();
  else if(e.key==='Escape'){if(trigger)closeChild(true);else void call('menu-dismiss');}
  else if(e.key==='ArrowLeft' && trigger)closeChild(true);
  else if(e.key==='ArrowRight' && document.activeElement?.dataset.pane)openChild(document.activeElement,true);
  else if(e.key==='ArrowDown' || e.key==='ArrowUp' || e.key==='Tab'){
    const step=e.key==='ArrowUp' || (e.key==='Tab'&&e.shiftKey)?-1:1;
    navigate(list[(at+step+list.length)%list.length]);
  }else if(e.key==='Home')navigate(list[0]);
  else if(e.key==='End')navigate(list.at(-1));
  else if(e.key.length===1 && e.key!==' '){
    const now=performance.now();
    typeAhead=(now-lastTyped<700?typeAhead:'')+e.key.toLowerCase();lastTyped=now;
    const match=list.find(el=>(el.getAttribute('aria-label')||el.querySelector('span')?.textContent||el.innerText).trim().toLowerCase().startsWith(typeAhead));
    if(match)navigate(match);
  }else return;
  e.preventDefault();
});
