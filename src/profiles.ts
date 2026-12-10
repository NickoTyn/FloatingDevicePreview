export type Family = 'phone' | 'tablet' | 'laptop' | 'monitor' | 'custom';
export interface Profile { id: string; name: string; family: Family; width: number; height: number; dpr: number }
export const profiles: Profile[] = [
  { id: 'iphone', name: 'iPhone 17', family: 'phone', width: 402, height: 874, dpr: 3 },
  { id: 'iphone-17-pro', name: 'iPhone 17 Pro', family: 'phone', width: 402, height: 874, dpr: 3 },
  { id: 'iphone-17-pro-max', name: 'iPhone 17 Pro Max', family: 'phone', width: 440, height: 956, dpr: 3 },
  { id: 'iphone-16-pro', name: 'iPhone 16 Pro', family: 'phone', width: 402, height: 874, dpr: 3 },
  { id: 'ipad', name: 'iPad Pro', family: 'tablet', width: 1032, height: 1376, dpr: 2 },
  { id: 'macbook-air', name: 'MacBook Air', family: 'laptop', width: 1280, height: 832, dpr: 2 },
  { id: 'macbook-pro', name: 'MacBook Pro', family: 'laptop', width: 1512, height: 982, dpr: 2 },
  { id: 'desktop', name: 'Desktop Monitor', family: 'monitor', width: 1920, height: 1080, dpr: 1 },
  { id: 'custom', name: 'Custom Viewport', family: 'custom', width: 1280, height: 800, dpr: 1 },
];
export const colors = { graphite: '#51525a', silver: '#c4c6cf', blue: '#657995', copper: '#ba7755', sage: '#9da99c' };
export const browserNames = {full:'Full', safari:'Safari', chrome:'Chrome'} as const;
export type BrowserMode = keyof typeof browserNames;
export interface DeviceConfig {
  browserMode: BrowserMode;
  scaleMode: 'auto' | 'manual';
  profile: string; url: string; scale: number; top: boolean; framed: boolean; rotated: boolean;
  color: keyof typeof colors; width: number; height: number; dpr: number; x?: number; y?: number;
}
export function normalizeUrl(raw: unknown) {
  if (typeof raw !== 'string' || raw.length > 8192 || !raw.trim() || /[\s\\]/.test(raw.trim())) throw Error('Enter a valid HTTP or HTTPS address.');
  let value = raw.trim();
  if (!/^https?:\/\//i.test(value)) {
    if (/^[a-z][a-z\d+.-]*:/i.test(value) && !/^[\w.-]+:\d+(?:[/?#]|$)/.test(value)) throw Error('Only HTTP and HTTPS addresses are supported.');
    value = 'http://' + value;
  }
  const url = new URL(value);
  if (!url.hostname || url.username || url.password) throw Error('Use an address without embedded credentials.');
  return url.href;
}
export const defaults: DeviceConfig = { browserMode:'full', scaleMode:'auto', profile:'iphone', url:'http://localhost:3000/', scale:0.72, top:true, framed:true, rotated:false, color:'graphite', width:1280, height:800, dpr:1 };
// Resting cutout in logical screen points, shared by both orientations.
export const iphoneIsland = {width:126, height:37, top:14} as const;
export function geometry(c: DeviceConfig, collapsed=false, viewportCover=false) {
  const p = profiles.find(row => row.id === c.profile)!;
  const custom = p.family === 'custom';
  let w = custom ? c.width : p.width, h = custom ? c.height : p.height;
  if (c.rotated) [w,h] = [h,w];
  const phone = p.family === 'phone', tablet = p.family === 'tablet', laptop = p.family === 'laptop', monitor = p.family === 'monitor';
  const rim = !c.framed ? 0 : phone ? 12 : tablet ? 32 : laptop ? 22 : monitor ? 18 : 8;
  const side = c.framed ? laptop ? 95 : 8 : 0;
  const above = c.framed ? 8 : 0, below = !c.framed ? 0 : monitor ? 145 : laptop ? 40 : 8;
  const radius = !c.framed ? 0 : phone ? 53 : tablet ? 28 : laptop ? 14 : 4;
  const n = (v:number) => Math.round(v*c.scale);
  const x = n(side+rim), y = n(above+rim);
  const browserMode = phone ? c.browserMode : 'full';
  const browserVisible = browserMode !== 'full';
  const hasSystem = phone && (c.framed || browserVisible);
  const statusBarInset = hasSystem && !c.rotated ? 62 : 0;
  let browserTop=0, browserBottom=0;
  if(browserMode==='safari'){
    if(c.rotated)browserTop=collapsed?0:64;
    else browserBottom=collapsed?58:98;
  }else if(browserMode==='chrome'){
    browserTop=c.rotated?(collapsed?0:48):(collapsed?20:50);
    browserBottom=c.rotated?(collapsed?0:20):(collapsed?0:82);
  }
  const landscapeSafe=browserVisible && c.rotated ? 62 : 0;
  const sideInset=viewportCover ? 0 : landscapeSafe;
  const contentWidth=w-2*sideInset;
  // Safari's controls float over live content. Chrome reserves opaque toolbar space.
  const pageTop=statusBarInset+(browserMode==='safari'?0:browserTop);
  const pageBottom=browserMode==='safari'?0:browserBottom;
  const contentHeight=h-pageTop-pageBottom;
  return { family:p.family,w,h,statusBarInset,contentHeight,contentWidth,browserMode,browserTop,browserBottom,landscapeSafe,browserVisible,collapsed,dpr:custom?c.dpr:p.dpr, rim,side,above,below,radius,
    windowWidth:n(w+2*(side+rim)),windowHeight:n(h+2*rim+above+below),
    screen:{x,y,width:n(w),height:n(h)}, scaledRadius:n(radius),
    // The guest is a child of a native view clipped to the whole glass outline.
    content:{x:n(sideInset),y:n(pageTop),width:n(w-sideInset)-n(sideInset),height:n(h-pageBottom)-n(pageTop)},
    systemBounds: !hasSystem ? undefined : c.rotated
      ? {x:x+n(iphoneIsland.top),y:y+n((h-iphoneIsland.width)/2),width:n(iphoneIsland.height),height:n(iphoneIsland.width)}
      : {x,y,width:n(w),height:n(statusBarInset)}
  };
}
export function userAgent(family:Family, chromium:string, mode:BrowserMode='full') {
  if(family==='phone' && mode==='safari')return 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  if(family==='phone') return 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/'+chromium+' Mobile/15E148 Safari/604.1';
  if(family==='tablet') return 'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/'+chromium+' Mobile/15E148 Safari/604.1';
  return 'Mozilla/5.0 ('+(family==='laptop'?'Macintosh; Intel Mac OS X 10_15_7':'Windows NT 10.0; Win64; x64')+') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/'+chromium+' Safari/537.36';
}
export function parseConfig(input:unknown):DeviceConfig {
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid device settings.');
  const raw={...defaults,...input};
  if(!profiles.some(p=>p.id===raw.profile) || !Object.hasOwn(colors,raw.color))throw Error('Unknown device or finish.');
  if(!Object.hasOwn(browserNames,raw.browserMode))throw Error('Unknown iPhone browser mode.');
  const numeric=(n:unknown,min:number,max:number,integer=false)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max&&(!integer||Number.isInteger(n));
  const scaleMode='scaleMode' in input ? raw.scaleMode : 'scale' in input ? 'manual' : 'auto';
  if(scaleMode!=='auto' && scaleMode!=='manual')throw Error('Unknown scale mode.');
  if(!numeric(raw.scale,scaleMode==='auto'?Number.MIN_VALUE:.2,scaleMode==='auto'?maxAutoMinHeight/240:1.5)||!numeric(raw.width,240,3840,true)||!numeric(raw.height,240,3840,true)||!numeric(raw.dpr,1,4))throw Error('Check viewport dimensions, pixel ratio and scale.');
  if(![raw.top,raw.rotated,raw.framed].every(v=>typeof v==='boolean'))throw Error('Invalid device options.');
  const c:DeviceConfig={scaleMode,browserMode:profiles.find(p=>p.id===raw.profile)?.family==='phone'?raw.browserMode:'full',profile:raw.profile,url:normalizeUrl(raw.url),color:raw.color,scale:raw.scale,top:raw.top,rotated:raw.rotated,framed:raw.framed,width:raw.width,height:raw.height,dpr:raw.dpr};
  if(numeric(raw.x,-100000,100000,true)&&numeric(raw.y,-100000,100000,true)){c.x=raw.x;c.y=raw.y;}
  return c;
}
export const defaultAutoMinHeight=640;
export const maxAutoMinHeight=4320;
export function validAutoMinHeight(value:unknown):value is number {
  return typeof value==='number' && Number.isInteger(value) && value>=0 && value<=maxAutoMinHeight;
}
export function startScale(id:string,displayFactor=1){
  const base=id==='desktop'?.46:id==='ipad'?.48:id.startsWith('macbook')?.55:id==='custom'?.6:defaults.scale;
  return base/displayFactor;
}
export function automaticScale(c:DeviceConfig,display:{scaleFactor:number;workArea:{width:number;height:number}},minHeight:number){
  const natural=geometry({...c,scale:1});
  const desired=Math.max(startScale(c.profile,display.scaleFactor),minHeight/natural.windowHeight);
  return Math.min(desired,display.workArea.width/natural.windowWidth,display.workArea.height/natural.windowHeight);
}
export function fitPosition(x:number,y:number,width:number,height:number,area:{x:number;y:number;width:number;height:number}){
  return {
    x:Math.max(area.x,Math.min(x,area.x+area.width-width)),
    y:Math.max(area.y,Math.min(y,area.y+area.height-height))
  };
}
export function parseSavedConfig(input:unknown):DeviceConfig {
  const c=parseConfig(input);
  // Older sessions stored only the number. Preserve custom sizes and migrate preset sizes.
  if(input && typeof input==='object' && !('scaleMode' in input) && c.scale===startScale(c.profile))c.scaleMode='auto';
  return c;
}
