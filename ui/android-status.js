// Shared by the native portrait status surface and the landscape frame.
const androidStatus = (() => {
  const bar = document.querySelector('.android-indicators');
  const format = new Intl.DateTimeFormat(undefined, {hour:'numeric',minute:'2-digit',hourCycle:'h23'});
  let timer;
  bar.innerHTML = `<time></time><span class="connections" aria-hidden="true">
    <svg class="android-wifi" viewBox="0 0 18 16" fill="none">
      <path d="M1.3 4.5a12.3 12.3 0 0 1 15.4 0M4.6 8a7.1 7.1 0 0 1 8.8 0" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/>
      <path d="M6.7 11.1a3.7 3.7 0 0 1 4.6 0L9 14z" fill="currentColor"/>
    </svg>
    <svg class="android-cell" viewBox="0 0 17 16" fill="currentColor">
      <rect x="1" y="10.5" width="2.7" height="3.5" rx="1"/><rect x="4.9" y="8" width="2.7" height="6" rx="1"/>
      <rect x="8.8" y="5" width="2.7" height="9" rx="1"/><rect x="12.7" y="2" width="2.7" height="12" rx="1"/>
    </svg>
    <span class="android-battery"><b>100</b></span>
  </span>`;
  const time = bar.querySelector('time');
  function tick() {
    const now = new Date();
    time.textContent = format.format(now);
    timer = setTimeout(tick,60000-now.getSeconds()*1000-now.getMilliseconds());
  }
  return (visible, profileId, background, height, endInset=0) => {
    bar.hidden = !visible;
    if (!visible) { clearTimeout(timer); timer=undefined; return; }
    bar.dataset.model = profileId;
    bar.style.setProperty('--bar-height',height+'px');
    bar.style.setProperty('--nav-end',endInset+'px');
    const rgb = [1,3,5].map(i=>parseInt(background.slice(i,i+2),16)/255);
    const [r,g,b] = rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
    bar.style.setProperty('--bar-ink',.2126*r+.7152*g+.0722*b>.179?'#17181b':'#f6f7fa');
    bar.style.setProperty('--bar-tint',background);
    if(timer===undefined)tick();
  };
})();
