import { WebContentsView, type WebContents } from 'electron';
import { join } from 'node:path';
import { geometry, normalizeUrl, userAgent, type DeviceConfig } from './profiles';
export const remotePartition = 'persist:preview-sites';
export function siteView(open:(url:string)=>void) {
  const view = new WebContentsView({webPreferences:{partition:remotePartition, preload:join(__dirname,'scroll.js'), sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true,webviewTag:false, navigateOnDragDrop:false}});
  const wc = view.webContents;
  const allowed = (raw:string) => {try {return /^https?:\/\//i.test(raw) && Boolean(normalizeUrl(raw));} catch {return false;}};
  wc.on('will-frame-navigate',e=>{if(e.isMainFrame && !allowed(e.url)) e.preventDefault();});
  wc.on('will-redirect',(e,url,_inPlace,main)=>{if(main && !allowed(url)) e.preventDefault();});
  wc.setWindowOpenHandler(({url})=>{if(allowed(url)) setImmediate(()=>open(url));return {action:'deny'};});
  return view;
}
export async function setViewport(wc:WebContents,c:DeviceConfig,g:ReturnType<typeof geometry>){
  const mobile=g.family==='phone'||g.family==='tablet';
  const dbg=wc.debugger;
  if(!dbg.isAttached())dbg.attach('1.3');
  await dbg.sendCommand('Emulation.setDeviceMetricsOverride',{width:g.contentWidth,height:g.contentHeight,deviceScaleFactor:g.dpr,mobile,scale:c.scale,screenWidth:g.w,screenHeight:g.h,
    screenOrientation:{type:g.w>g.h?'landscapePrimary':'portraitPrimary',angle:c.rotated?90:0}});
  const edge=g.contentWidth===g.w?g.landscapeSafe:0;
  await dbg.sendCommand('Emulation.setSafeAreaInsetsOverride',{insets:{left:edge,right:edge,top:g.browserMode==='safari'?g.browserTop:0,bottom:g.browserMode==='safari'?g.browserBottom:0}});
}
export async function emulate(wc:WebContents,c:DeviceConfig,g=geometry(c)) {
  const mobile=['phone','tablet'].includes(g.family);
  const ua = userAgent(g.family,process.versions.chrome,g.browserMode);
  wc.setUserAgent(ua);
  const dbg=wc.debugger;
  await setViewport(wc,c,g);
  await dbg.sendCommand('Emulation.setTouchEmulationEnabled',mobile?{enabled:true,maxTouchPoints:5}:{enabled:false});
  await dbg.sendCommand('Emulation.setEmitTouchEventsForMouse',{enabled:mobile,configuration:mobile?'mobile':'desktop'});
  await dbg.sendCommand('Emulation.setUserAgentOverride',{userAgent:ua,platform:g.family==='phone'?'iPhone':g.family==='tablet'?'iPad':g.family==='laptop'?'MacIntel':'Win32'});
}
