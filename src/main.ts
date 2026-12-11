import {app,BrowserWindow,clipboard,dialog,ipcMain,Menu,nativeTheme,screen,session,type Tray} from 'electron';
import {join} from 'node:path';
import {Device,ui,localPrefs,lockLocal} from './device';
import {browserNames,profiles,parseConfig,automaticScale,fitPosition,validAutoMinHeight,normalizeUrl,geometry,type DeviceConfig} from './profiles';
import {SettingsStore,label,type Theme} from './settings';
import {parseLaunch,type LaunchRequest} from './cli';
import {showDeviceMenu,shortcut,isDeviceMenu,handleDeviceMenu} from './menu';
import {trusted} from './ipc';
import {saveScreenshot} from './screenshot';
import {remotePartition} from './rendering';
import {createTray} from './tray';
import {samsungFront} from './samsung-art';
import {androidMenuSender,handleAndroidMenu,handleAndroidMenuAction} from './android-menu';

app.setName('Floating Device Preview');
app.setAppUserModelId('studio.floatingdevice.preview');
const marker='--fdp-open';
function argsFrom(argv:string[]){
  const at=argv.indexOf(marker);
  return at>=0?argv.slice(at+1):argv.slice(app.isPackaged?1:2).filter(v=>!v.startsWith('--allow-file-access-from-files')&&v!=='--');
}
let initial:LaunchRequest|undefined,problem='';
try{initial=parseLaunch(argsFrom(process.argv));}catch(e){problem=(e as Error).message;}
const lock=app.requestSingleInstanceLock({args:initial?[initial.url,...(initial.ids.length===2?['--both']:['--device',initial.ids[0]])]:[],problem});
let control:BrowserWindow|undefined,tray:Tray|undefined,store:SettingsStore,quitting=false,refresh:NodeJS.Timeout|undefined;
const devices=new Map<number,Device>();
const followers=new WeakSet<Device>();
const queue:(LaunchRequest|undefined)[]=[];
const icon=join(__dirname,'..','assets','studio.ico');
function launchDisplay(position?:DeviceConfig){
  if(position?.x!==undefined && position.y!==undefined){
    const g=geometry(position);
    return screen.getDisplayMatching({x:position.x,y:position.y,width:g.windowWidth,height:g.windowHeight});
  }
  if(control?.isVisible())return screen.getDisplayMatching(control.getBounds());
  return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
}
function snapshot(){
  return {profiles,browserNames,settings:store.data,devices:[...devices.values()].map(d=>({id:d.win.id,...d.config,status:d.status}))};
}
function publish(){
  if(!store||quitting)return;
  store.data.last=[...devices.values()].map(d=>({...d.config}));store.schedule();
  if(!refresh)refresh=setTimeout(()=>{
    refresh=undefined;
    const groups=new Map<string,number>();
    for(const d of devices.values())groups.set(d.browserGroup,(groups.get(d.browserGroup)??0)+1);
    for(const d of devices.values())d.updateTabCount(groups.get(d.browserGroup)!);
    if(control&&!control.isDestroyed())control.webContents.send('state',snapshot());
  },65);
}
function showControl(){
  if(control && !control.isDestroyed()){if(control.isMinimized())control.restore();control.show();control.focus();return control;}
  const win=new BrowserWindow({title:'Floating Device Preview',icon,width:1080,height:800,minWidth:760,minHeight:590,backgroundColor:'#171b20',show:false,autoHideMenuBar:true,webPreferences:localPrefs,
    titleBarStyle:'hidden',titleBarOverlay:{color:'#00000000',symbolColor:nativeTheme.shouldUseDarkColors?'#dce4e2':'#343c39',height:38}});
  control=win;lockLocal(win.webContents);
  win.on('close',e=>{if(!quitting){e.preventDefault();win.hide();}});
  win.on('minimize',()=>win.hide());
  win.on('moved',publish);
  win.on('closed',()=>{control=undefined;});
  win.once('ready-to-show',()=>win.show());
  void win.loadFile(ui('control.html'));
  return win;
}
function editURL(d:Device){
  const w=showControl(),send=()=>w.webContents.send('edit-url',{id:d.win.id,url:d.config.url});
  if(w.webContents.isLoadingMainFrame())w.webContents.once('did-finish-load',send);else send();
}
function syncFrom(source:Device,url:string){
  store.remember(url);
  if(!store.data.nav||followers.has(source))return;
  for(const d of devices.values())if(d!==source&&d.config.url!==url){
    followers.add(d);void d.load(url).finally(()=>followers.delete(d));
  }
}
function create(raw:unknown,placement:'fresh'|'restore'|'copy'='fresh'):Device{
  const c=parseConfig(raw),saved=store.data.positions[c.profile];
  if(placement==='fresh'&&saved?.x!==undefined&&saved.y!==undefined){c.x=saved.x;c.y=saved.y;}
  const display=launchDisplay(c);
  if(c.scaleMode==='auto')c.scale=automaticScale(c,display,store.data.autoMinHeight);
  const area=display.workArea,g=geometry(c);
  if(c.x===undefined||c.y===undefined){const left=area.x+24,right=area.x+Math.max(0,area.width-g.windowWidth-24);
    c.y=area.y+Math.max(0,Math.round((area.height-g.windowHeight)/2));
    const occupied=[...devices.values()].map(d=>d.win.getBounds());
    const overlap=(x:number)=>occupied.reduce((sum,b)=>sum+Math.max(0,Math.min(x+g.windowWidth,b.x+b.width)-Math.max(x,b.x))*Math.max(0,Math.min(c.y!+g.windowHeight,b.y+b.height)-Math.max(c.y!,b.y)),0);
    c.x=overlap(left)<overlap(right)?left:right;}
  if(placement!=='restore'){
    while([...devices.values()].some(d=>Math.abs((d.config.x??0)-c.x!)<12&&Math.abs((d.config.y??0)-c.y!)<12)){c.x-=34;c.y+=24;}
  }
  if(c.scaleMode==='auto')Object.assign(c,fitPosition(c.x,c.y,g.windowWidth,g.windowHeight,area));
  const d:Device=new Device(c,publish,url=>syncFrom(d,url),url=>create({...c,url},'copy'),store.data.autoMinHeight,store.data.autoReload);
  devices.set(d.win.id,d);
  const id=d.win.id;
  d.bindControlKeys=wc=>{wc.on('before-input-event',(e,k)=>{const a=shortcut(k);if(a){e.preventDefault();action(d,a);}});};
  for(const wc of [d.win.webContents,d.page.webContents,d.island.webContents])d.bindControlKeys(wc);
  const phoneMenu=()=>profiles.some(p=>p.id===d.config.profile && p.family==='phone');
  d.page.webContents.on('before-mouse-event',(event,mouse)=>{
    if(mouse.button!=='right' || (mouse.type!=='mouseDown' && mouse.type!=='mouseUp') || !phoneMenu())return;
    event.preventDefault();
    if(mouse.type==='mouseUp')showDeviceMenu(d,action);
  });
  d.page.webContents.on('context-menu',event=>{
    if(d.config.framed && !phoneMenu())return;
    event.preventDefault();
    showDeviceMenu(d,action);
  });
  d.page.webContents.on('dom-ready',()=>d.page.webContents.send('scroll-enabled',store.data.scroll));
  let closing=false;
  d.win.on('close',()=>{closing=true;store.data.positions[c.profile]={...d.config};});
  d.win.on('system-context-menu',event=>{
    event.preventDefault();
    showDeviceMenu(d,action);
  });
  d.win.on('closed',()=>{devices.delete(id);publish();});
  void d.ready.catch(e=>{if(!closing && !d.win.isDestroyed()){dialog.showErrorBox('Device could not open',String(e));d.win.destroy();}});
  publish();return d;
}
function update(d:Device,patch:Record<string,unknown>){
  const previous=d.config.url,oldProfile=d.config.profile;
  const scaleMode=patch.scaleMode??(patch.scale!==undefined?'manual':d.config.scaleMode);
  const newProfile=profiles.find(p=>p.id===patch.profile);
  const old=profiles.find(p=>p.id===oldProfile)!;
  const switchDefaults=newProfile && newProfile.id!==old.id && (newProfile.platform!==old.platform || newProfile.defaultBrowser!==old.defaultBrowser);
  const browserMode=patch.browserMode??(switchDefaults?(store.data.positions[newProfile.id]?.browserMode??newProfile.defaultBrowser):d.config.browserMode);
  const c=parseConfig({...d.config,...patch,browserMode,scaleMode});
  const display=screen.getDisplayMatching(d.win.getBounds());
  if(c.scaleMode==='auto')c.scale=automaticScale(c,display,store.data.autoMinHeight);
  Object.assign(d.config,c);
  void d.layout().then(()=>{if(d.win.isDestroyed())return;d.constrain(display.workArea);if(c.url!==previous)void d.load(c.url);else if(oldProfile!==c.profile)d.reload();}).catch(e=>{if(!d.win.isDestroyed())dialog.showErrorBox('Device settings',String(e));});
  publish();
}
function setAutoReload(enabled:boolean){
  store.data.autoReload=enabled;
  for(const d of devices.values())d.liveReload.setEnabled(enabled);
  publish();
}
function action(d:Device,a:string,value?:unknown){
  if(d.win.isDestroyed())return;
  const c=d.config,wc=d.page.webContents,h=wc.navigationHistory;
  switch(a){
    case 'browser-mode':if(profiles.find(p=>p.id===c.profile)?.browserModes.some(mode=>mode===value))update(d,{browserMode:value});break;
    case 'auto-reload':setAutoReload(!store.data.autoReload);break;
    case 'menu-keyboard':showDeviceMenu(d,action,true);break;
    case 'menu':showDeviceMenu(d,action);break;
    case 'url':editURL(d);break;
    case 'reload':case 'hard':d.reload(a==='hard');break;
    case 'back':if(h.canGoBack())h.goBack();break;
    case 'forward':if(h.canGoForward())h.goForward();break;
    case 'galaxy-gestures':if(c.profile==='galaxy-s24-ultra')update(d,{galaxyGestures:!c.galaxyGestures});break;
    case 'rotate':update(d,{rotated:!c.rotated});break;
    case 'top':update(d,{top:!c.top});break;
    case 'frame':update(d,{framed:!c.framed});break;
    case 'larger':case 'smaller':update(d,{scale:Math.min(1.5,Math.max(.2,Math.round((c.scale+(a==='larger'?.05:-.05))*100)/100))});break;
    case 'scale':update(d,{scale:value});break;
    case 'reset':update(d,{scaleMode:'auto'});break;
    case 'profile':if(typeof value==='string')update(d,{profile:value,scaleMode:'auto'});break;
    case 'duplicate':create({...c,x:(c.x??0)+28,y:(c.y??0)+24},'copy');break;
    case 'tools':if(wc.isDevToolsOpened())wc.closeDevTools();else wc.openDevTools({mode:'detach'});break;
    case 'screenshot':void saveScreenshot(d).catch(e=>dialog.showErrorBox('Screenshot',String(e)));break;
    case 'minimize':d.win.minimize();break;
    case 'focus':if(d.win.isMinimized())d.win.restore();d.win.show();d.win.focus();wc.focus();break;
    case 'close':d.win.close();break;
    default:throw Error('Unknown device command.');
  }
}
function dispatch(request?:LaunchRequest){
  if(!request){showControl();return;}
  for(const id of request.ids){
    const c=store.data.positions[id];
    create({...c,profile:id,url:request.url});
  }
}
function registerIPC(){
  ipcMain.handle('studio',(e,a:unknown,v:any)=>{
    if(typeof a!=='string')throw Error('Invalid command.');
    if(isDeviceMenu(e))return handleDeviceMenu(a,v);
    if(androidMenuSender(e))return handleAndroidMenuAction(e,a,v);
    if(control&&e.sender===control.webContents&&trusted(e,'control.html')){
      const s=store.data;
      if(a==='get')return snapshot();
      if(a==='samsung-front')return samsungFront().then(skin=>skin.url).catch(()=>null);
      if(a==='auto-scale'){
        const d=devices.get(v?.id);
        const c=parseConfig({...d?.config,profile:v?.profile,width:v?.width,height:v?.height});
        const display=d?screen.getDisplayMatching(d.win.getBounds()):launchDisplay(s.positions[c.profile]);
        return automaticScale(c,display,s.autoMinHeight);
      }
      if(a==='launch')create(v);
      else if(a==='both'){
        const c=parseConfig(v);
        const mobile=profiles.find(p=>p.id===c.profile && p.family==='phone')?.id??'iphone';
        for(const id of ['desktop',mobile])create({...c,profile:id,scaleMode:id===c.profile?c.scaleMode:'auto'});
      }else if(a==='action'||a==='update'){
        const d=devices.get(v?.id);if(!d)throw Error('This device is closed.');
        if(a==='update')update(d,v.config);
        else action(d,v.action,v.value);
      }else if(a==='setting'){
        if(v?.key==='autoReload' && typeof v.value==='boolean')setAutoReload(v.value);
        else if(v?.key==='autoMinHeight' && validAutoMinHeight(v.value)){
          s.autoMinHeight=v.value;
          for(const d of devices.values()){d.autoMinHeight=v.value;d.refreshDisplayScale();}
        }else if(v?.key==='theme'&&['system','dark','light'].includes(v.value)){s.theme=v.value as Theme;nativeTheme.themeSource=s.theme;}
        else if(['scroll','nav','restore'].includes(v?.key)&&typeof v.value==='boolean'){
          s[v.key as 'scroll'|'nav'|'restore']=v.value;
          if(v.key==='scroll')for(const d of devices.values())d.page.webContents.send('scroll-enabled',v.value);
        }else throw Error('Invalid setting.');
      }else if(a==='favorite'){
        const name=label(v?.name),url=normalizeUrl(v?.url);s.favorites=[{name,url},...s.favorites.filter(f=>f.name!==name)].slice(0,80);
      }else if(a==='save-layout'){
        const name=label(v);if(!devices.size)throw Error('Open a device before saving a layout.');
        s.layouts=[{name,devices:[...devices.values()].map(d=>({...d.config}))},...s.layouts.filter(l=>l.name!==name)].slice(0,40);
      }else if(a==='open-layout'){
        const layout=s.layouts.find(l=>l.name===v);if(!layout)throw Error('Layout unavailable.');
        for(const c of layout.devices)create(c,'restore');
      }else if(a==='remove-favorite'){s.favorites=s.favorites.filter(f=>f.name!==label(v));}
      else if(a==='remove-layout'){s.layouts=s.layouts.filter(f=>f.name!==label(v));}
      else if(a==='clear-history'){s.history=[];}
      else if(a==='hide')control.hide();
      else throw Error('Unknown command.');
      publish();return snapshot();
    }
    const d=[...devices.values()].find(d=>(d.win.webContents===e.sender&&trusted(e,'frame.html'))||(d.island.webContents===e.sender&&trusted(e,'island.html'))||(d.ownsSafariControl(e.sender)&&trusted(e,'safari.html')));
    if(!d)throw Error('Untrusted sender.');
    const androidFrame=e.sender===d.win.webContents && profiles.find(p=>p.id===d.config.profile)?.platform==='android';
    if(androidFrame){
      if(a==='android-home'){showControl();return;}
      if(handleAndroidMenu(d,a,store,publish,()=>action(d,'menu'),()=>[...devices.values()].filter(item=>item.browserGroup===d.browserGroup)))return;
    }
    const systemAction=androidFrame && d.config.framed && (a==='back' || a==='browser-windows');
    if((e.sender===d.win.webContents || d.ownsSafariControl(e.sender)) && (d.config.browserMode!=='full' || systemAction)){
      if(a==='safari-press' && typeof v==='boolean' && d.ownsSafariControl(e.sender)){d.pressSafari(e.sender,v);return;}
      if(a==='browser-navigate')return d.load(normalizeUrl(v));
      if(a==='browser-expand'){d.moveAndroidControls(0);d.moveSafari(0);d.setBrowserState(false);d.page.webContents.send('browser-track',{enabled:true,collapsed:false});return;}
      if(a==='browser-copy'){clipboard.writeText(d.config.url);return;}
      if(a==='browser-windows'){
        const phones=[...devices.values()].filter(item=>item.browserGroup===d.browserGroup);
        Menu.buildFromTemplate(phones.map(item=>({label:item.config.url.replaceAll('&','&&'),type:'radio',checked:item===d,click:()=>action(item,'focus')}))).popup({window:d.win});
        return;
      }
      if(a==='browser-new'){
        const extra=create({...d.config,x:(d.config.x??0)+28,y:(d.config.y??0)+24},'copy');
        void extra.ready.then(()=>{if(!extra.win.isDestroyed())extra.win.webContents.send('browser-focus-address');}).catch(()=>{});
        return;
      }
      if(a==='back'||a==='forward')return action(d,a);
    }
    if(a==='menu'||a==='reload')action(d,a);else throw Error('Unsupported frame command.');
  });
  const source=(e:Electron.IpcMainEvent)=>e.senderFrame===e.sender.mainFrame?[...devices.values()].find(d=>d.page.webContents===e.sender)?.liveReload:undefined;
  ipcMain.on('live-preference',e=>{e.returnValue=source(e)?.enabled??null;});
  ipcMain.on('live-channel',(e,open:unknown)=>{if(typeof open==='boolean')source(e)?.setNative(open);});
  ipcMain.on('live-catchup',e=>source(e)?.catchUp());
  ipcMain.on('safari-progress',(e,value:unknown)=>{
    if(e.senderFrame!==e.sender.mainFrame || typeof value!=='number' || !Number.isFinite(value) || value<0 || value>1)return;
    const device=[...devices.values()].find(d=>d.page.webContents===e.sender);
    device?.moveSafari(value);
  });
  ipcMain.on('android-gesture-tone',e=>{
    if(e.senderFrame!==e.sender.mainFrame)return;
    const device=[...devices.values()].find(d=>d.page.webContents===e.sender);
    device?.refreshGestureTone();
  });
  ipcMain.on('android-controls-progress',(e,value:unknown)=>{
    if(e.senderFrame!==e.sender.mainFrame || typeof value!=='number' || !Number.isFinite(value) || value<0 || value>1)return;
    const d=[...devices.values()].find(d=>d.page.webContents===e.sender);
    d?.moveAndroidControls(value);
  });
  ipcMain.on('safari-surface-change',e=>{
    if(e.senderFrame!==e.sender.mainFrame)return;
    const d=[...devices.values()].find(d=>d.page.webContents===e.sender);
    d?.refreshGlassTone();
  });
  ipcMain.on('browser-state',(e,collapsed:unknown,cover:unknown)=>{
    if(e.senderFrame!==e.sender.mainFrame || typeof collapsed!=='boolean' || typeof cover!=='boolean')return;
    const device=[...devices.values()].find(d=>d.page.webContents===e.sender);
    device?.setBrowserState(collapsed,cover);
  });
  ipcMain.on('site-scroll',(e,n:unknown)=>{
    if(!store.data.scroll||typeof n!=='number'||!Number.isFinite(n)||n<0||n>1||e.senderFrame!==e.sender.mainFrame)return;
    const source=[...devices.values()].find(d=>d.page.webContents===e.sender);
    if(source)for(const d of devices.values())if(d!==source&&d.status==='Live')d.page.webContents.send('scroll-to',n);
  });
}
if(!lock)app.quit();
else {
  app.on('second-instance',(_e,_argv,_cwd,data)=>{
    try{const p=data as {args?:string[];problem?:string};if(p.problem)throw Error(p.problem);
      const req=parseLaunch(p.args??[]);if(store)dispatch(req);else queue.push(req);
    }catch(e){dialog.showErrorBox('Floating Device Preview',String(e));}
  });
  app.on('before-quit',()=>{quitting=true;if(store){store.data.last=[...devices.values()].map(d=>({...d.config}));for(const c of store.data.last)store.data.positions[c.profile]=c;store.flush();}});
  app.on('window-all-closed',()=>{});
  app.whenReady().then(()=>{
    store=new SettingsStore();nativeTheme.themeSource=store.data.theme;Menu.setApplicationMenu(null);
    const ses=session.fromPartition(remotePartition);
    ses.registerPreloadScript({type:'frame',id:'live-updates',filePath:join(__dirname,'live-client.js')});
    ses.webRequest.onResponseStarted(details=>{
      if(!details.webContentsId)return;
      const d=[...devices.values()].find(item=>item.page.webContents.id===details.webContentsId);
      d?.liveReload.observe(details);
    });
    ses.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
    ses.setPermissionCheckHandler(()=>false);
    ses.on('will-download',e=>e.preventDefault());
    registerIPC();tray=createTray(icon,showControl);
    nativeTheme.on('updated',()=>{
      control?.setTitleBarOverlay({symbolColor:nativeTheme.shouldUseDarkColors?'#dce4e2':'#343c39'});
      for(const d of devices.values())if(d.config.browserMode==='chrome'||d.config.browserMode==='samsung')d.paint();
    });
    const constrain=()=>{for(const d of devices.values()){d.constrain();d.refreshDisplayScale();}publish();};
    screen.on('display-removed',constrain);screen.on('display-metrics-changed',constrain);
    if(problem)dialog.showErrorBox('Command line',problem);
    const saved=[...store.data.last];
    if(!initial&&store.data.restore)for(const c of saved)create(c,'restore');
    dispatch(initial);for(const request of queue)dispatch(request);queue.length=0;
  }).catch(e=>{dialog.showErrorBox('Floating Device Preview',String(e));app.exit(1);});
}