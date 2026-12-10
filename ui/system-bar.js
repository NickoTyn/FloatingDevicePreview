const surface = document.getElementById('surface');
const clock = document.getElementById('clock');
const formatter = new Intl.DateTimeFormat(undefined, {hour:'numeric',minute:'2-digit',hourCycle:'h23'});
let minuteTimer;
function tick() {
  const now = new Date();
  clock.textContent = formatter.format(now);
  minuteTimer = setTimeout(tick, 60000 - (now.getSeconds() * 1000 + now.getMilliseconds()));
}
function ink(hex) {
  const linear = offset => {
    const s = parseInt(hex.slice(offset,offset+2),16) / 255;
    return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
  };
  return .2126 * linear(1) + .7152 * linear(3) + .0722 * linear(5) > .179 ? '#000000' : '#ffffff';
}
studio.on('hardware-skin', skin => {
  const camera = skin?.cameraUrl;
  if (typeof camera === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/]+=*$/.test(camera)) {
    surface.style.setProperty('--galaxy-camera', 'url("' + camera + '")');
  } else {
    surface.style.removeProperty('--galaxy-camera');
  }
});
studio.on('system-bar', ({portrait,width,inset,radius,scale,background,island,platform,profileId}) => {
  const tint = /^#[0-9a-f]{6}$/i.test(background) ? background : '#ffffff';
  surface.className = portrait ? 'portrait' : 'landscape';
  const android=platform==='android';
  surface.classList.toggle('android',android);
  surface.dataset.model = profileId;
  androidStatus(android && portrait,profileId,tint,inset);
  surface.querySelector('.pill').setAttribute('aria-label',android?'Front camera':'Dynamic Island');
  surface.style.setProperty('--island-top', island.top+'px');
  surface.style.setProperty('--island-width', island.width+'px');
  surface.style.setProperty('--island-height', island.height+'px');
  Object.assign(surface.style,{
    width:(portrait ? width : island.height)+'px', height:(portrait ? inset : island.width)+'px',
    borderRadius:portrait ? radius+'px '+radius+'px 0 0' : '100vmax',
    zoom:String(scale), backgroundColor:portrait ? tint : 'transparent', color:ink(tint)
  });
  surface.hidden = false;
  clearTimeout(minuteTimer);
  if(portrait && !android) tick();
});
