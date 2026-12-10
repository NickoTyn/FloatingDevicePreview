// The native portrait surface and the landscape frame use the same system indicators.
const androidStatus = (() => {
  const bar = document.querySelector('.android-indicators');
  const clock = document.createElement('time');
  const connections = document.createElement('span');
  connections.className = 'connections';
  connections.setAttribute('aria-hidden', 'true');
  bar.append(clock, connections);

  // Pixel SystemUI's four-level signal scale and unified, capped battery (Android 16 QPR).
  const pixel = `<svg viewBox="0 0 62 16" width="62" height="16" fill="currentColor">
    <g class="android-cell">
      <rect x="0" y="9" width="2.5" height="5" rx="1.25"/>
      <rect x="4.5" y="6.5" width="2.5" height="7.5" rx="1.25"/>
      <rect x="9" y="4" width="2.5" height="10" rx="1.25"/>
      <rect x="13.5" y="2" width="2.5" height="12" rx="1.25"/>
    </g>
    <g class="android-wifi">
      <path d="M20.8 6.15q5.8-3.8 11.6 0m-9.3 2.65q3.5-2 7 0" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="26.6" cy="12" r="1.35"/>
    </g>
    <g class="android-battery">
      <path d="M38.8 5a2.6 2.6 0 0 1 2.6-2.6h14a3.6 3.6 0 0 1 3.6 3.6v4a3.6 3.6 0 0 1-3.6 3.6h-14a2.6 2.6 0 0 1-2.6-2.6Z"/>
      <rect x="60" y="5.6" width="1.45" height="4.8" rx=".7" opacity=".8"/>
      <text x="49" y="11.55" text-anchor="middle">100</text>
    </g>
  </svg>`;

  // One UI puts Wi-Fi activity arrows beside the fan and the battery level inside an oval.
  const galaxy = `<svg viewBox="0 0 59 16" width="59" height="16" fill="currentColor">
    <g class="android-wifi">
      <path d="M1 5.9q6.1-6.1 12.2 0m-10.6 1.8q4.5-4.5 9 0m-7.3 1.7q2.8-2.8 5.6 0" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="7.1" cy="11.6" r="1.05"/>
      <path d="M10.1 10.4h1.7v2h1l-1.85 2-1.85-2h1ZM14.3 13v-2h-1l1.85-2 1.85 2h-1v2Z"/>
    </g>
    <g class="android-cell">
      <rect x="19.1" y="11" width="1.65" height="3" rx=".8"/>
      <rect x="22.4" y="8" width="1.65" height="6" rx=".8"/>
      <rect x="25.7" y="5" width="1.65" height="9" rx=".8"/>
      <rect x="29" y="2" width="1.65" height="12" rx=".8"/>
    </g>
    <g class="android-battery">
      <rect x="33.5" y="1.55" width="25.5" height="12.9" rx="6.45"/>
      <text x="46.25" y="11.6" text-anchor="middle">100</text>
    </g>
  </svg>`;

  const format = new Intl.DateTimeFormat(undefined, {hour:'numeric', minute:'2-digit', hourCycle:'h23'});
  let timer;
  function tick() {
    const now = new Date();
    clock.textContent = format.format(now);
    timer = setTimeout(tick, 60000 - now.getSeconds() * 1000 - now.getMilliseconds());
  }

  return (visible, profileId, background, height, endInset = 0) => {
    bar.hidden = !visible;
    if (!visible) {
      clearTimeout(timer);
      timer = undefined;
      return;
    }
    if (bar.dataset.model !== profileId) {
      connections.innerHTML = profileId === 'pixel-9' ? pixel : galaxy;
      bar.dataset.model = profileId;
    }
    bar.style.setProperty('--bar-height', height + 'px');
    bar.style.setProperty('--nav-end', endInset + 'px');
    const rgb = [1,3,5].map(i => parseInt(background.slice(i,i+2),16) / 255);
    const [r,g,b] = rgb.map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    bar.style.setProperty('--bar-ink', .2126 * r + .7152 * g + .0722 * b > .179 ? '#000000' : '#ffffff');
    bar.style.setProperty('--bar-tint', background);
    if (timer === undefined) tick();
  };
})();
