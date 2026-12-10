const $=id=>document.getElementById(id);
const hardwareArtwork = {
  'pixel-9': {
    url: '../assets/frames/pixel-9.webp', width: 1198, height: 2531,
    screen: { x: 55, y: 58, width: 1080, height: 2424 }
  },
  'galaxy-s24-ultra': {
    url: '../assets/frames/galaxy-s24-ultra.svg', width: 524, height: 1073,
    screen: { x: 22, y: 18, width: 477, height: 1033 }
  }
};
let galaxySkin;
let hardwareState;
let paintedHardware;

function paintHardware() {
  if (!hardwareState) return;
  const { profile, width, height, rim } = hardwareState;
  const art = profile === 'galaxy-s24-ultra' && galaxySkin ? galaxySkin : hardwareArtwork[profile];
  if (!art) return;
  if (paintedHardware?.art === art && paintedHardware.width === width &&
      paintedHardware.height === height && paintedHardware.rim === rim) return;

  // Anchor the native screen opening, including asymmetric bezels and the side keys.
  const scaleX = width / art.screen.width;
  const scaleY = height / art.screen.height;
  const image = $('hardware-front');
  Object.assign(image.style, {
    left: (rim - art.screen.x * scaleX) + 'px',
    top: (rim - art.screen.y * scaleY) + 'px',
    width: (art.width * scaleX) + 'px',
    height: (art.height * scaleY) + 'px'
  });
  if (paintedHardware?.art !== art) {
    image.dataset.source = art === galaxySkin ? 'local' : 'bundled';
    image.src = art.url;
  }
  paintedHardware = { art, width, height, rim };
}

studio.on('hardware-skin', skin => {
  galaxySkin = skin;
  paintHardware();
});

$('hardware-front').addEventListener('error', () => {
  if (paintedHardware?.art === galaxySkin && galaxySkin) {
    galaxySkin = undefined;
    paintHardware();
  }
});

studio.on('frame',({config:c,g,status,message,theme,back,forward})=>{
  const shell=$('chassis'), glass=$('glass'), metal={graphite:'#51525a',silver:'#c4c6cf',blue:'#657995',copper:'#ba7755',sage:'#9da99c'};
  shell.className=[g.family,c.rotated?'landscape':'',c.framed?'':'bare'].join(' ');
  shell.dataset.platform=g.platform;
  shell.dataset.profile=c.profile;
  shell.dataset.finish=c.color;
  hardwareState = g.platform === 'android' && c.framed
    ? { profile: c.profile, width: Math.min(g.w,g.h), height: Math.max(g.w,g.h), rim: g.rim }
    : undefined;
  if(hardwareState){
    paintHardware();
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
  const statusColor=g.browserMode==='samsung'?(dark?'#17171a':'#f6f6f6'):chromeColor;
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
