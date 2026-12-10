'use strict';
const $=id=>document.getElementById(id);
let state,editing=null,finish='graphite',promptTask,noticeTimer;
const palette={graphite:'#51525a',silver:'#c4c6cf',blue:'#657995',copper:'#ba7755',sage:'#9da99c'};
function notice(text){$('notice').textContent=text;$('notice').hidden=false;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('notice').hidden=true,3500);}
async function call(action,value){
  try{const response=await studio.call(action,value);if(response?.devices)render(response);return true;}
  catch(e){notice(e.message.replace(/^.*?Error: /,''));return false;}
}
function page(id){
  document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==id);
  document.querySelectorAll('nav button').forEach(el=>{if(el.dataset.page===id)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});
}
document.querySelectorAll('nav button').forEach(el=>el.onclick=()=>page(el.dataset.page));
let scaleRequest=0;
let galaxyThumbnail;
function chooseScale(saved){
  $('auto-scale').checked=saved?.scaleMode!=='manual';
  if(saved?.scaleMode==='manual')$('scale').value=Math.round(saved.scale*100);
}
async function showScale(){
  const request=++scaleRequest,slider=$('scale');
  if(!$('auto-scale').checked){
    slider.min=20;slider.max=150;
    $('scale-value').textContent=slider.value+'%';
    return;
  }
  if(!$('cw').validity.valid || !$('ch').validity.valid){$('scale-value').textContent='';return;}
  try{
    const scale=await studio.call('auto-scale',{id:editing,profile:$('profile').value,width:+$('cw').value,height:+$('ch').value});
    if(request!==scaleRequest)return;
    const percent=scale*100;
    slider.min=Math.min(20,Math.floor(percent));slider.max=Math.max(150,Math.ceil(percent));
    slider.value=Math.round(percent);
    $('scale-value').textContent=Number(percent.toFixed(1))+'%';
  }catch(e){if(request===scaleRequest)notice(e.message);}
}
function chooseBrowser(saved){
  const profile=state.profiles.find(p=>p.id===$('profile').value);
  if(!profile)return;
  const select=$('browser-mode');
  select.replaceChildren(...profile.browserModes.map(mode=>new Option(state.browserNames[mode],mode)));
  select.value=profile.browserModes.includes(saved?.browserMode)?saved.browserMode:profile.defaultBrowser;
  $('browser-mode-label').textContent=profile.platform==='android'?'Android browser':'iPhone browser';
}
function preview(){
  const p=state.profiles.find(p=>p.id===$('profile').value);
  if(!p)return;
  const custom=p.family==='custom',w=custom?Number($('cw').value)||1280:p.width,h=custom?Number($('ch').value)||800:p.height;
  $('browser-mode-label').hidden=$('browser-mode').hidden=p.family!=='phone';
  $('custom-fields').hidden=!custom;showScale();
  $('model').className='model '+p.family;$('model').dataset.profile=p.id;$('model').dataset.platform=p.platform;$('model').style.setProperty('--ar',w+'/'+h);$('model').style.setProperty('--metal',palette[finish]);
  const model=$('model');
  model.dataset.finish=finish;
  if(p.id==='galaxy-s24-ultra' && !galaxyThumbnail){
    galaxyThumbnail=studio.call('samsung-front').then(url=>{
      if(url)model.style.setProperty('--samsung-front','url("'+url+'")');
    }).catch(()=>{});
  }
  const standard=document.querySelector('[data-finish="graphite"].swatch');
  standard.title=p.id==='galaxy-s24-ultra'?'Titanium Gray':p.id==='pixel-9'?'Obsidian':'Graphite';
  standard.setAttribute('aria-label',standard.title);
  $('stage-name').textContent=p.name;$('stage-spec').textContent='Screen '+w+' × '+h+' CSS px · '+(custom?$('cd').value:p.dpr)+'×';
  document.querySelectorAll('.swatch').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.finish===finish)));
}
for(const [name,color] of Object.entries(palette)){
  const b=document.createElement('button');b.type='button';b.className='swatch';b.title=name;b.setAttribute('aria-label',name+' finish');b.style.background=color;b.dataset.finish=name;
  b.onclick=()=>{finish=name;preview();};$('swatches').append(b);
}
$('profile').onchange=()=>{const id=$('profile').value;chooseBrowser(state.settings.positions[id]);chooseScale(state.settings.positions[id]);preview();};
$('auto-scale').onchange=preview;
$('scale').oninput=()=>{$('auto-scale').checked=false;preview();};
for(const id of ['cw','ch','cd'])$(id).oninput=preview;
function config(){return {profile:$('profile').value,browserMode:$('browser-mode').value,url:$('url').value.trim(),scaleMode:$('auto-scale').checked?'auto':'manual',...($('auto-scale').checked?{}:{scale:+$('scale').value/100}),top:$('top').checked,color:finish,width:+$('cw').value,height:+$('ch').value,dpr:+$('cd').value};}
function edit(id){
  const d=state.devices.find(d=>d.id===id);if(!d)return;
  editing=id;page('launch');$('profile').value=d.profile;chooseBrowser(d);$('url').value=d.url;chooseScale(d);$('top').checked=d.top;finish=d.color;
  $('cw').value=d.width;$('ch').value=d.height;$('cd').value=d.dpr;
  $('launch-btn').textContent='Apply to device';$('both').hidden=true;$('cancel-edit').hidden=false;preview();$('url').focus();$('url').select();
}
function cancelEdit(){editing=null;$('launch-btn').textContent='Launch Device ↗';$('both').hidden=false;$('cancel-edit').hidden=true;preview();}
$('cancel-edit').onclick=cancelEdit;
$('launch-form').onsubmit=async e=>{e.preventDefault();const modify=editing!==null;
  if(await call(modify?'update':'launch',modify?{id:editing,config:config()}:config())){if(modify)cancelEdit();notice(modify?'Device updated.':'Device launched.');}
};
$('both').onclick=async()=>{if($('launch-form').reportValidity()&&await call('both',config()))notice('Desktop and mobile launched.');};
$('tray').onclick=()=>call('hide');
function ask(title,caption,initial,task,url){
  promptTask=task;$('prompt-title').textContent=title;$('prompt-label').textContent=caption;$('answer').value=initial;
  $('project-url-label').hidden=$('project-url').hidden=url===undefined;$('project-url').required=url!==undefined;$('project-url').value=url??'';
  $('prompt').showModal();$('answer').focus();
}
$('prompt-form').onsubmit=async e=>{e.preventDefault();if(await promptTask($('answer').value,$('project-url').value))$('prompt').close();};
$('dismiss').onclick=()=>$('prompt').close();
$('add-favorite').onclick=()=>ask('Save a project','Project name','',(name,url)=>call('favorite',{name,url}),$('url').value);
$('save-layout').onclick=()=>ask('Save window layout','Layout name','',name=>call('save-layout',name));
$('clear-history').onclick=()=>call('clear-history');
for(const [id,key] of [['theme','theme'],['auto-reload','autoReload'],['nav-sync','nav'],['scroll-sync','scroll'],['restore','restore']])$(id).onchange=e=>call('setting',{key,value:key==='theme'?e.target.value:e.target.checked});
$('auto-min-height').onchange=async e=>{
  const field=e.target;
  if(!field.reportValidity() || !await call('setting',{key:'autoMinHeight',value:field.valueAsNumber}))field.value=state.settings.autoMinHeight;
};
function list(id,data,empty,makeRow){
  const wrap=$(id);wrap.replaceChildren();
  if(!data.length){const p=document.createElement('p');p.className='empty';p.textContent=empty;wrap.append(p);}
  else for(const item of data)wrap.append(makeRow(item));
}
function row(title,subtitle,buttons,badge){
  const el=document.createElement('div');el.className='row';
  const info=document.createElement('div');info.className='info';
  const strong=document.createElement('strong');strong.textContent=title;info.append(strong);
  if(subtitle){const small=document.createElement('small');small.textContent=subtitle;small.title=subtitle;info.append(small);}el.append(info);
  if(badge){const b=document.createElement('span');b.className='badge';b.textContent=badge;el.append(b);}
  for(const [text,fn,tip] of buttons){const b=document.createElement('button');b.textContent=text;b.title=tip??text;b.onclick=fn;el.append(b);}
  return el;
}
function useUrl(url){cancelEdit();$('url').value=url;page('launch');$('url').focus();}
function render(next){
  const first=!state;state=next;const s=next.settings;
  if(first){for(const p of next.profiles)$('profile').add(new Option(p.name,p.id));chooseBrowser(s.positions.iphone);$('url').value=s.history[0]??'http://localhost:3000';chooseScale(s.positions.iphone);preview();}
  if(!first && $('auto-scale').checked)showScale();
  if(editing!==null&&!next.devices.some(d=>d.id===editing))cancelEdit();
  if(document.activeElement!==$('auto-min-height'))$('auto-min-height').value=s.autoMinHeight;
  $('theme').value=s.theme;$('auto-reload').checked=s.autoReload;$('nav-sync').checked=s.nav;$('scroll-sync').checked=s.scroll;$('restore').checked=s.restore;
  $('history').replaceChildren(...s.history.map(url=>new Option(url,url)));$('count').textContent=String(next.devices.length);$('save-layout').disabled=!next.devices.length;
  list('active',next.devices,'No devices open. Launch a device to preview your project.',d=>{
    const action=a=>()=>call('action',{id:d.id,action:a});
    const profile=next.profiles.find(p=>p.id===d.profile);
    const title=profile.name+(profile.family==='phone'?' · '+next.browserNames[d.browserMode]:'');
    return row(title,d.url+'  ·  '+Math.round(d.scale*100)+'%',[['Focus',action('focus')],['Edit',()=>edit(d.id)],['⋯',action('menu'),'Device menu']],d.status);
  });
  list('favorites',s.favorites,'Save a project address to open it again from here.',p=>row(p.name,p.url,[['Use URL',()=>useUrl(p.url)],['Remove',()=>call('remove-favorite',p.name)]]));
  list('layouts',s.layouts,'Save a layout from the active devices in Launcher.',l=>row(l.name,l.devices.map(d=>next.profiles.find(p=>p.id===d.profile).name).join(' · '),[['Open',()=>call('open-layout',l.name)],['Remove',()=>call('remove-layout',l.name)]]));
  list('recent',s.history,'Visited addresses appear here.',url=>row(url,'',[['Use URL',()=>useUrl(url)]]));
}
studio.on('state',render);studio.on('edit-url',v=>{if(state)edit(v.id);else studio.call('get').then(s=>{render(s);edit(v.id);});});
studio.call('get').then(render).catch(e=>notice(e.message));