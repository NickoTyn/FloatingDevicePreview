export type Family = 'phone' | 'tablet' | 'laptop' | 'monitor' | 'custom';
export type Platform = 'ios' | 'android' | 'macos' | 'windows';
export const browserNames = {full:'Full', safari:'Safari', chrome:'Chrome', samsung:'Samsung Internet'} as const;
export type BrowserMode = keyof typeof browserNames;
export interface Profile {
  id:string; name:string; family:Family; platform:Platform;
  width:number; height:number; dpr:number; browserModes:ReadonlyArray<BrowserMode>; defaultBrowser:BrowserMode;
  android?:{
    model:string; rim:number; radius:number; statusHeight:number; landscapeStatusHeight:number; navigationHeight:number; navigation:'gesture'|'buttons';
    cutout:{width:number;height:number;top:number};
  };
}

const iphone = {family:'phone',platform:'ios',browserModes:['full','safari','chrome'],defaultBrowser:'full'} as const;
const viewport = {browserModes:['full'],defaultBrowser:'full'} as const;
export const profiles: Profile[] = [
  { ...iphone, id: 'iphone', name: 'iPhone 17', width: 402, height: 874, dpr: 3 },
  { ...iphone, id: 'iphone-17-pro', name: 'iPhone 17 Pro', width: 402, height: 874, dpr: 3 },
  { ...iphone, id: 'iphone-17-pro-max', name: 'iPhone 17 Pro Max', width: 440, height: 956, dpr: 3 },
  { ...iphone, id: 'iphone-16-pro', name: 'iPhone 16 Pro', width: 402, height: 874, dpr: 3 },
  { id:'pixel-9', name:'Google Pixel 9', family:'phone', platform:'android', width:412, height:923, dpr:2.625,
    browserModes:['full','chrome'], defaultBrowser:'chrome',
    android:{model:'Pixel 9',rim:21,radius:57,statusHeight:66,landscapeStatusHeight:24,navigationHeight:24,navigation:'gesture',cutout:{width:32,height:32,top:17}} },
  // Galaxy's standard FHD+ setting renders at 1080 x 2340 before display upscaling.
  { id:'galaxy-s24-ultra', name:'Samsung Galaxy S24 Ultra', family:'phone', platform:'android', width:384, height:832, dpr:2.8125,
    browserModes:['full','samsung','chrome'], defaultBrowser:'samsung',
    android:{model:'SM-S928B',rim:17,radius:2.13,statusHeight:34,landscapeStatusHeight:30,navigationHeight:48,navigation:'buttons',cutout:{width:18,height:18,top:8.5}} },
  { ...viewport, id:'ipad', name:'iPad Pro', family:'tablet', platform:'ios', width:1032, height:1376, dpr:2 },
  { ...viewport, id:'macbook-air', name:'MacBook Air', family:'laptop', platform:'macos', width:1280, height:832, dpr:2 },
  { ...viewport, id:'macbook-pro', name:'MacBook Pro', family:'laptop', platform:'macos', width:1512, height:982, dpr:2 },
  { ...viewport, id:'desktop', name:'Desktop Monitor', family:'monitor', platform:'windows', width:1920, height:1080, dpr:1 },
  { ...viewport, id:'custom', name:'Custom Viewport', family:'custom', platform:'windows', width:1280, height:800, dpr:1 },
];
export const colors = { graphite: '#51525a', silver: '#c4c6cf', blue: '#657995', copper: '#ba7755', sage: '#9da99c' };
export interface DeviceConfig {
  browserMode: BrowserMode;
  galaxyGestures: boolean;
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
export const defaults: DeviceConfig = { browserMode:'full', galaxyGestures:false, scaleMode:'auto', profile:'iphone', url:'http://localhost:3000/', scale:0.72, top:true, framed:true, rotated:false, color:'graphite', width:1280, height:800, dpr:1 };
// Resting cutout in logical screen points, shared by both orientations.
export const iphoneIsland = {width:126, height:37, top:14} as const;
export function geometry(c: DeviceConfig, collapsed=false, viewportCover=false, androidProgress=Number(collapsed)) {
  const p = profiles.find(row => row.id === c.profile)!;
  const custom = p.family === 'custom';
  let w = custom ? c.width : p.width, h = custom ? c.height : p.height;
  if (c.rotated) [w,h] = [h,w];
  const phone = p.family === 'phone', tablet = p.family === 'tablet', laptop = p.family === 'laptop', monitor = p.family === 'monitor';
  const android=p.android;
  const galaxyGestures=p.id==='galaxy-s24-ultra' && c.galaxyGestures;
  const navigationStyle=galaxyGestures?'gesture':android?.navigation;
  const cutout=android?.cutout??iphoneIsland;
  const rim = !c.framed ? 0 : android ? android.rim : phone ? 12 : tablet ? 32 : laptop ? 22 : monitor ? 18 : 8;
  const side = c.framed ? laptop ? 95 : 8 : 0;
  const above = c.framed ? 8 : 0, below = !c.framed ? 0 : monitor ? 145 : laptop ? 40 : 8;
  const radius = !c.framed ? 0 : android ? android.radius : phone ? 53 : tablet ? 28 : laptop ? 14 : 4;
  const n = (v:number) => Math.round(v*c.scale);
  const x = n(side+rim), y = n(above+rim);
  const browserMode = p.browserModes.includes(c.browserMode) ? c.browserMode : p.defaultBrowser;
  const browserVisible = browserMode !== 'full';
  const hasSystem = phone && (c.framed || browserVisible);
  let statusBarInset=0, navigationInset=0, navigationRight=0, browserTop=0, browserBottom=0;
  if(hasSystem){
    if(android){
      statusBarInset=c.rotated?(browserMode==='chrome'?android.landscapeStatusHeight:0):android.statusHeight;
      if(c.rotated && navigationStyle==='buttons')navigationRight=android.navigationHeight;
      else navigationInset=galaxyGestures?24:android.navigationHeight;
    }else if(!c.rotated)statusBarInset=62;
  }
  const browserFullTop=android&&browserVisible?(c.rotated?48:56):0;
  const browserFullBottom=android&&browserMode==='samsung'?52:0;
  const shown=1-Math.max(0,Math.min(1,androidProgress));
  if(android){
    browserTop=Math.round(browserFullTop*shown);
    browserBottom=Math.round(browserFullBottom*shown);
  }else if(browserMode==='safari'){
    if(c.rotated)browserTop=collapsed?0:64;
    else browserBottom=collapsed?58:98;
  }else if(browserMode==='chrome'){
    browserTop=c.rotated?(collapsed?0:48):(collapsed?20:50);
    browserBottom=c.rotated?(collapsed?0:20):(collapsed?0:82);
  }
  // With the top sensor rotated left, Android only needs that edge's inset.
  let landscapeSafe=0;
  if(c.rotated && android && hasSystem)landscapeSafe=android.statusHeight;
  else if(c.rotated && browserVisible)landscapeSafe=62;
  const contentLeft=viewportCover?0:landscapeSafe;
  const contentRight=android?navigationRight:contentLeft;
  const contentWidth=w-contentLeft-contentRight;
  const pageTop=statusBarInset+(browserMode==='safari'?0:browserTop);
  // Chrome's bottom chin retracts on gesture-navigation devices. Cover pages
  // opt into drawing behind the gesture handle even with the address bar open.
  const edgeToEdge=navigationStyle==='gesture' && browserMode==='chrome';
  const navigationReserved=edgeToEdge?(viewportCover?0:Math.round(navigationInset*shown)):navigationInset;
  const gestureOverlay=navigationReserved<navigationInset;
  const pageBottom=navigationReserved+(browserMode==='safari'?0:browserBottom);
  const contentHeight=h-pageTop-pageBottom;
  const safeArea={left:viewportCover?landscapeSafe:0,right:viewportCover&&!android?landscapeSafe:0,
    ...(edgeToEdge?{bottomMax:navigationInset}:{}),top:browserMode==='safari'?browserTop:0,bottom:browserMode==='safari'?browserBottom:navigationInset-navigationReserved};
  return { family:p.family,platform:p.platform,profileId:p.id,cutout,w,h,statusBarInset,navigationStyle,navigationInset,navigationRight,contentLeft,contentRight,contentHeight,contentWidth,
    safeArea,browserMode,browserTop,browserBottom,browserFullTop,browserFullBottom,navigationReserved,gestureOverlay,landscapeSafe,browserVisible,collapsed,dpr:custom?c.dpr:p.dpr,rim,side,above,below,radius,
    windowWidth:n(w+2*(side+rim)),windowHeight:n(h+2*rim+above+below),
    screen:{x,y,width:n(w),height:n(h)}, scaledRadius:n(radius),
    content:{x:n(contentLeft),y:n(pageTop),width:n(w-contentRight)-n(contentLeft),height:n(h-pageBottom)-n(pageTop)},
    systemBounds: !hasSystem ? undefined : c.rotated
      ? {x:x+n(cutout.top),y:y+n((h-cutout.width)/2),width:n(cutout.height),height:n(cutout.width)}
      : {x,y,width:n(w),height:n(statusBarInset)}
  };
}
export const samsungBrowserVersion='30.0';
export const samsungChromiumVersion='143.0.0.0';
export function userAgent(profile:Profile, chromium:string, mode:BrowserMode='full') {
  if(profile.platform==='android'){
    const engineVersion=mode==='samsung'?samsungChromiumVersion:chromium.split('.')[0]+'.0.0.0';
    const samsungToken=mode==='samsung'?'SamsungBrowser/'+samsungBrowserVersion+' ':'';
    return 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) '+samsungToken+'Chrome/'+engineVersion+' Mobile Safari/537.36';
  }
  const family=profile.family;
  if(family==='phone' && mode==='safari')return 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
  if(family==='phone') return 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/'+chromium+' Mobile/15E148 Safari/604.1';
  if(family==='tablet') return 'Mozilla/5.0 (iPad; CPU OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/'+chromium+' Mobile/15E148 Safari/604.1';
  return 'Mozilla/5.0 ('+(family==='laptop'?'Macintosh; Intel Mac OS X 10_15_7':'Windows NT 10.0; Win64; x64')+') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/'+chromium+' Safari/537.36';
}
export function parseConfig(input:unknown):DeviceConfig {
  if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid device settings.');
  const raw={...defaults,...input};
  const profile=profiles.find(p=>p.id===raw.profile);
  if(!profile || !Object.hasOwn(colors,raw.color))throw Error('Unknown device or finish.');
  const mode='browserMode' in input?raw.browserMode:profile.defaultBrowser;
  if(!Object.hasOwn(browserNames,mode))throw Error('Unknown browser mode.');
  const browserMode=profile.browserModes.includes(mode)?mode:profile.defaultBrowser;
  const numeric=(n:unknown,min:number,max:number,integer=false)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max&&(!integer||Number.isInteger(n));
  const scaleMode='scaleMode' in input ? raw.scaleMode : 'scale' in input ? 'manual' : 'auto';
  if(scaleMode!=='auto' && scaleMode!=='manual')throw Error('Unknown scale mode.');
  if(!numeric(raw.scale,scaleMode==='auto'?Number.MIN_VALUE:.2,scaleMode==='auto'?maxAutoMinHeight/240:1.5)||!numeric(raw.width,240,3840,true)||!numeric(raw.height,240,3840,true)||!numeric(raw.dpr,1,4))throw Error('Check viewport dimensions, pixel ratio and scale.');
  if(![raw.top,raw.rotated,raw.framed,raw.galaxyGestures].every(v=>typeof v==='boolean'))throw Error('Invalid device options.');
  const c:DeviceConfig={scaleMode,browserMode,galaxyGestures:raw.galaxyGestures,profile:profile.id,url:normalizeUrl(raw.url),color:raw.color,scale:raw.scale,top:raw.top,rotated:raw.rotated,framed:raw.framed,width:raw.width,height:raw.height,dpr:raw.dpr};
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
