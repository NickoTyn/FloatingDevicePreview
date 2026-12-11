import {BrowserWindow,screen,type Input,type IpcMainInvokeEvent,type Point,type Rectangle} from 'electron';
import {browserNames,geometry,profiles} from './profiles';
import {Device,ui,localPrefs,lockLocal} from './device';
import {trusted} from './ipc';

export type Act=(d:Device,action:string,value?:unknown)=>void;
const width=308; // Includes the transparent shadow margin.
type MenuLayout={root:Rectangle;columnX:number;columnWidth:number;height:number;right:boolean};
type Session={id:number;device:Device;act:Act;anchor:Point;area:Rectangle;layout?:MenuLayout;opener:BrowserWindow|null;keyboard:boolean;release:()=>void};
let popup:BrowserWindow|undefined,active:Session|undefined,sequence=0,loaded=false;

function scales(d:Device){
  const values=[.25,.4,.5,.6,.72,.85,1,1.25,1.5];
  if(d.config.scaleMode==='manual' && !values.includes(d.config.scale))values.push(d.config.scale);
  return values.sort((a,b)=>a-b);
}
function present(){
  if(!popup || !loaded || !active)return;
  const {id,device:d,keyboard}=active,c=d.config,h=d.page.webContents.navigationHistory;
  const profile=profiles.find(p=>p.id===c.profile)!;
  const g=geometry(c);
  popup.webContents.send('device-menu',{id,keyboard,profile,profiles,mode:c.browserMode,modes:Object.fromEntries(profile.browserModes.map(mode=>[mode,browserNames[mode]])),
    url:c.url,scales:scales(d),scale:c.scale,autoScale:c.scaleMode==='auto',orientation:g.w>=g.h?'Landscape':'Portrait',
    galaxyGestures:c.galaxyGestures,top:c.top,framed:c.framed,autoReload:d.liveReload.enabled,back:h.canGoBack(),forward:h.canGoForward()});
}
function dismiss(restore=false){
  const old=active;
  if(!old)return;
  active=undefined;
  old.release();
  if(popup && !popup.isDestroyed()){popup.hide();popup.setParentWindow(null);}
  if(restore && old.opener && !old.opener.isDestroyed() && old.opener.isVisible())old.opener.focus();
}
function createPopup(){
  const win=new BrowserWindow({title:'Device menu',width,height:480,frame:false,transparent:true,backgroundColor:'#00000000',
    show:false,skipTaskbar:true,resizable:false,maximizable:false,minimizable:false,fullscreenable:false,
    thickFrame:false,hasShadow:false,autoHideMenuBar:true,webPreferences:localPrefs});
  win.setMenu(null);lockLocal(win.webContents);
  win.on('blur',()=>{
    const session=active;
    setImmediate(()=>{if(active===session && !win.isDestroyed() && win.isVisible() && !win.isFocused())dismiss();});
  });
  win.on('closed',()=>{if(popup===win){popup=undefined;loaded=false;dismiss();}});
  win.webContents.on('before-input-event',(event,key)=>{
    if(!active)return;
    const command=shortcut(key);
    if(!command || command==='menu-keyboard')return;
    event.preventDefault();
    const {device,act}=active;dismiss(true);act(device,command);
  });
  win.webContents.once('render-process-gone',()=>{if(!win.isDestroyed())win.destroy();});
  win.webContents.once('did-finish-load',()=>{loaded=true;present();});
  void win.loadFile(ui('device-menu.html')).catch(e=>{if(!win.isDestroyed()){console.error('Could not open device menu',e);win.destroy();}});
  return win;
}
export function showDeviceMenu(d:Device,act:Act,keyboard=false){
  if(d.win.isDestroyed())return;
  const anchor=screen.getCursorScreenPoint();
  if(keyboard){const b=d.win.getBounds();anchor.x=b.x+Math.round(b.width/2);anchor.y=b.y+Math.min(60,Math.round(b.height/3));}
  if(active?.device===d && active.anchor.x===anchor.x && active.anchor.y===anchor.y)return;
  const opener=BrowserWindow.getFocusedWindow();
  dismiss();
  popup??=createPopup();
  const close=()=>dismiss();
  d.win.once('closed',close);
  active={id:++sequence,device:d,act,anchor,area:screen.getDisplayNearestPoint(anchor).workArea,keyboard,
    opener:opener && opener!==popup?opener:d.win,release:()=>d.win.removeListener('closed',close)};
  popup.setParentWindow(d.win);
  popup.setAlwaysOnTop(d.win.isAlwaysOnTop(),'pop-up-menu');
  present();
}
export function isDeviceMenu(e:IpcMainInvokeEvent){return popup?.webContents===e.sender && trusted(e,'device-menu.html');}

const clamp=(value:number,min:number,max:number)=>Math.max(min,Math.min(value,max));

function sizeMenu(s:Session,requested:number){
  if(!popup || !Number.isFinite(requested))return;
  const a=s.area,overlap=8,preferred=230,minColumn=Math.min(160,Math.floor(a.width*.44));
  const w=Math.min(width,a.width-minColumn+overlap),h=clamp(Math.ceil(requested),Math.min(100,a.height),a.height);
  const xAt=s.anchor.x+w<=a.x+a.width?s.anchor.x-6:s.anchor.x-w+6;
  let x=clamp(xAt,a.x,a.x+a.width-w);
  const yAt=s.anchor.y+h<=a.y+a.height?s.anchor.y-5:s.anchor.y-h+5;
  const y=clamp(yAt,a.y,a.y+a.height-h);
  const availableRight=()=>a.x+a.width-x-w+overlap;
  const availableLeft=()=>x-a.x+overlap;
  if(Math.max(availableRight(),availableLeft())<minColumn)x=a.x+a.width-w-minColumn+overlap;
  const right=availableRight()>=minColumn || availableRight()>=availableLeft();
  const columnWidth=Math.min(preferred,right?availableRight():availableLeft());
  const root:Rectangle={x:right?0:columnWidth-overlap,y:0,width:w,height:h};
  const columnX=right?w-overlap:0;
  const height=Math.min(h*2,a.y+a.height-y);
  // One fixed coordinate system keeps both pointer targeting and the root panel
  // stationary. Only the displayed panels belong to the native input region.
  s.layout={root,columnX,columnWidth,height,right};
  popup.setBounds({x:x-root.x,y,width:w+columnWidth-overlap,height});
  popup.setShape([root]);
  return s.layout;
}
function shapeFlyout(s:Session,top:number,height:number){
  if(!popup || !s.layout || !Number.isFinite(top) || !Number.isFinite(height))return;
  const l=s.layout,rects=[l.root];
  if(height>0){
    const h=Math.min(Math.ceil(height),l.root.height);
    rects.push({x:l.columnX,y:clamp(Math.round(top),0,l.height-h),width:l.columnWidth,height:h});
  }
  popup.setShape(rects);
}
const commands=new Set(['url','back','forward','reload','hard','auto-reload','galaxy-gestures','rotate','top','frame','screenshot','tools','minimize','duplicate','close']);
export function handleDeviceMenu(action:string,v:{id?:number;height?:number;top?:number;command?:string;value?:unknown}|null){
  const s=active;
  if(!s || !v || v.id!==s.id || s.device.win.isDestroyed())return;
  if(action==='menu-size' && typeof v.height==='number')return sizeMenu(s,v.height);
  if(action==='menu-ready' && s.layout && popup && !popup.isVisible()){popup.show();popup.focus();popup.webContents.focus();return;}
  if(action==='menu-flyout' && typeof v.top==='number' && typeof v.height==='number'){shapeFlyout(s,v.top,v.height);return;}
  if(action==='menu-dismiss'){dismiss(true);return;}
  if(action!=='menu-pick' || typeof v.command!=='string')return;
  const d=s.device,cmd=v.command;
  const option=cmd==='profile' && profiles.some(p=>p.id===v.value)
    || cmd==='browser-mode' && profiles.some(p=>p.id===d.config.profile && p.family==='phone' && p.browserModes.some(mode=>mode===v.value))
    || cmd==='scale' && typeof v.value==='number' && scales(d).includes(v.value)
    || cmd==='reset';
  if(!commands.has(cmd) && !option)return;
  dismiss(true);s.act(d,cmd,v.value);
}

export function shortcut(k:Input){
  if(k.type==='keyDown' && !k.control && !k.alt && !k.meta && (k.key==='ContextMenu' || (k.shift && k.key==='F10')))return 'menu-keyboard';
  if(k.type!=='keyDown'||!k.control||k.alt||k.meta)return;
  const key=k.key.toLowerCase();
  if(key==='+'||key==='='||k.code==='NumpadAdd')return 'larger';
  if(key==='-'||k.code==='NumpadSubtract')return 'smaller';
  return (k.shift?{r:'hard',t:'top',d:'tools',s:'screenshot'}:{l:'url',r:'reload','0':'reset'})[key as 'r'];
}