const $=id=>document.getElementById(id);
studio.on('frame',({config:c,g,status,message,theme,back,forward})=>{
  const shell=$('chassis'), glass=$('glass'), metal={graphite:'#51525a',silver:'#c4c6cf',blue:'#657995',copper:'#ba7755',sage:'#9da99c'};
  shell.className=[g.family,c.rotated?'landscape':'',c.framed?'':'bare'].join(' ');
  shell.dataset.platform=g.platform;
  shell.dataset.profile=c.profile;
  if(g.platform==='android'){
    shell.style.setProperty('--portrait-width',(Math.min(g.w,g.h)+2*g.rim)+'px');
    shell.style.setProperty('--portrait-height',(Math.max(g.w,g.h)+2*g.rim)+'px');
  }
  Object.assign(shell.style,{left:g.side*c.scale+'px',top:g.above*c.scale+'px',width:g.w+2*g.rim+'px',height:g.h+2*g.rim+'px',transform:'scale('+c.scale+')'});
  shell.style.setProperty('--outer',g.radius+g.rim+'px');shell.style.setProperty('--metal',metal[c.color]);
  Object.assign(glass.style,{left:g.rim+'px',top:g.rim+'px',width:g.w+'px',height:g.h+'px',borderRadius:g.radius+'px'});
  glass.classList.toggle('placeholder',status!=='Live');
  glass.classList.toggle('in-browser',g.browserVisible);
  $('glass').querySelector('.state').hidden=status==='Live';
  renderBrowserUI(c,g,theme,back,forward);
  const landscapeStatus=g.platform==='android' && c.rotated && g.statusBarInset>0;
  const dark=matchMedia('(prefers-color-scheme:dark)').matches;
  const chromeColor=/^#[0-9a-f]{6}$/i.test(theme)?theme:(dark?'#202124':'#eff2fa');
  const statusColor=g.browserMode==='samsung'?(dark?'#17171a':'#fafafa'):chromeColor;
  glass.style.setProperty('--android-status-height',g.statusBarInset+'px');
  glass.style.setProperty('--camera-safe',(g.contentLeft??0)+'px');
  glass.style.setProperty('--android-backing',statusColor);
  androidStatus(landscapeStatus,c.profile,statusColor,g.statusBarInset,g.navigationRight);
  const grips=$('frame-grips').style;
  grips.setProperty('--top',g.screen.y+'px');
  grips.setProperty('--left',g.screen.x+'px');
  grips.setProperty('--width',g.screen.width+'px');
  grips.setProperty('--height',g.screen.height+'px');
  $('headline').textContent=status==='Offline'?'Server unavailable':'Connecting…';
  $('address').textContent=c.url;$('reason').textContent=message;
  $('retry').hidden=status!=='Offline';
});
$('retry').onclick=()=>studio.call('reload');
