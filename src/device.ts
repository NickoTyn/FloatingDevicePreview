import { BrowserWindow, View, WebContentsView, screen, nativeTheme, type WebContents } from 'electron';
import {join} from 'node:path';
import {browserNames, automaticScale, defaultAutoMinHeight, fitPosition, geometry, profiles, normalizeUrl, type DeviceConfig} from './profiles';
import {siteView, emulate, setViewport} from './rendering';
import {LiveReload} from './live-reload';
import {SafariToolbar} from './safari';
import {dismissAndroidMenu} from './android-menu';
import {samsungFront} from './samsung-art';
export const ui = (file:string) => join(__dirname,'..','ui',file);
export const localPrefs={contextIsolation:true,sandbox:true,nodeIntegration:false,webviewTag:false,preload:join(__dirname,'bridge.js')};
export function lockLocal(wc:WebContents) {
  wc.on('will-navigate',e=>e.preventDefault());
  wc.setWindowOpenHandler(()=>({action:'deny'}));
}
export class Device {
  readonly win:BrowserWindow;
  private readonly pageArea = new View();
  private readonly glassClip = new View();
  private themeColor:string|null = null;
  private safari?:SafariToolbar;
  bindControlKeys?:(wc:WebContents)=>void;
  pressSafari(wc:WebContents,pressed:boolean){this.safari?.press(wc,pressed);}
  moveSafari(progress:number){this.safari?.moveTo(progress);}
  refreshGlassTone(){this.safari?.scheduleTone();}
  ownsSafariControl(wc:WebContents){return this.safari?.owns(wc)===true;}
  readonly liveReload:LiveReload;
  readonly page:WebContentsView;
  readonly island:WebContentsView;
  readonly ready:Promise<void>;
  status='Connecting';
  message='';
  private serial=Promise.resolve();
  private nav=0;
  private lastTabCount=0;
  get browserGroup(){return profiles.find(p=>p.id===this.config.profile)!.platform+'/'+this.config.browserMode;}
  updateTabCount(count:number){
    if(this.loaded && this.config.browserMode!=='full' && this.lastTabCount!==count){
      this.lastTabCount=count;this.win.webContents.send('browser-count',count);
    }
  }
  private loaded=false;
  private collapsed=false;
  private viewportCover=false;
  private androidProgress=0;
  private resizePending=false;
  private gestureHandle?:View;
  private gestureToneTimer?:NodeJS.Timeout;
  private gestureSample=0;
  private gestureLight=false;
  private requestedSamsungArt=false;
  private browserLayoutKey='';
  private dimensions(){return geometry(this.config,this.collapsed,this.viewportCover,this.androidProgress);}
  private trackBrowser(){
    const g=this.dimensions();
    this.page.webContents.send('browser-track',{enabled:g.browserVisible || (g.platform==='android' && this.config.framed),collapsed:this.collapsed,glass:g.browserMode==='safari',androidTravel:g.browserFullTop,progress:this.androidProgress});
  }
  constructor(public config:DeviceConfig,readonly changed:()=>void,readonly committed:(url:string)=>void,readonly popup:(url:string)=>void, public autoMinHeight=defaultAutoMinHeight,autoReload=true) {
    const g=geometry(config);
    this.win=new BrowserWindow({title:profiles.find(p=>p.id===config.profile)!.name+' · Floating Device Preview', width:g.windowWidth,height:g.windowHeight, ...(config.x!==undefined&&config.y!==undefined?{x:config.x,y:config.y}:{}),
      show:false,frame:false,transparent:true,backgroundColor:'#00000000',hasShadow:false,thickFrame:false,roundedCorners:false,resizable:false,maximizable:false,fullscreenable:false,autoHideMenuBar:true,webPreferences:localPrefs});
    lockLocal(this.win.webContents);
    this.win.setMenu(null);
    this.page=siteView(popup);
    this.liveReload=new LiveReload(this.page.webContents,autoReload);
    this.island=new WebContentsView({webPreferences:localPrefs});
    lockLocal(this.island.webContents);
    this.island.setBackgroundColor('#00000000');
    // Allocate a compositor layer so the glass mask also clips the guest surface.
    this.glassClip.setBackgroundBlur(0);
    this.glassClip.setBackgroundColor('#00000000');
    this.glassClip.addChildView(this.page);
    this.pageArea.addChildView(this.glassClip);
    this.win.contentView.addChildView(this.pageArea);
    this.win.contentView.addChildView(this.island);
    const wc=this.page.webContents;
    wc.on('dom-ready',()=>this.trackBrowser());
    wc.on('did-change-theme-color',(_event,color)=>{
      this.themeColor=color;
      this.paintSystemBar();
      this.paintFrame();
    });
    wc.on('did-start-navigation',(_e,_url,inPlace,main)=>{if(main&&!inPlace){this.themeColor=null;this.moveAndroidControls(0);this.moveSafari(0);this.setBrowserState(false,false);if(/^https?:/.test(_url))this.config.url=_url;this.status='Connecting';this.message='';this.paint();}});
    wc.on('did-fail-load',(_e,code,desc,url,main)=>{if(main && code!==-3 && url===this.config.url) this.failed(desc);});
    wc.on('render-process-gone',(_e,details)=>this.failed(details.reason));
    wc.on('did-finish-load',()=>{if(/^https?:/.test(wc.getURL()) && this.status!=='Offline'){this.status='Live';this.pageArea.setVisible(true);this.paint();}});
    const navigate=(url:string)=>{try {
      this.config.url=normalizeUrl(url);
      const history=wc.navigationHistory;
      if(history.getActiveIndex()>0 && history.getEntryAtIndex(0)?.url==='about:blank')history.removeEntryAtIndex(0);
      this.committed(this.config.url);this.paintFrame();this.changed();
    }catch{}};
    wc.on('did-navigate',(_e,url)=>navigate(url));
    wc.on('did-navigate-in-page',(_e,url,main)=>{if(main) navigate(url);});
    this.win.on('closed',()=>{clearTimeout(this.gestureToneTimer);this.safari?.close();for(const v of [this.page,this.island]) if(!v.webContents.isDestroyed()) v.webContents.close();});
    let interactiveMove=false;
    const commitPosition=()=>{
      if(this.win.isMinimized())return;
      const [x,y]=this.win.getPosition();
      if(x===this.config.x && y===this.config.y)return;
      Object.assign(this.config,{x,y});
      this.refreshDisplayScale();
      this.changed();
    };
    this.win.on('will-move',()=>{interactiveMove=true;});
    this.win.on('move',()=>{if(!interactiveMove)commitPosition();});
    this.win.on('moved',()=>{interactiveMove=false;commitPosition();});
    this.ready=this.start();
  }
  private async start(){
    await Promise.all([this.page.webContents.loadURL('about:blank'),this.win.loadFile(ui('frame.html')),this.island.webContents.loadFile(ui('island.html'))]);
    if(this.win.isDestroyed()) return;
    this.loaded=true;
    await this.layout();
    if(this.win.isDestroyed()) return;
    await this.liveReload.start();
    if(this.win.isDestroyed())return;
    this.constrain();this.win.show();
    void this.load(this.config.url);
  }
  private failed(desc:string){
    if(this.win.isDestroyed()) return;
    this.status='Offline';this.message=desc.replace(/^ERR_/,'').replaceAll('_',' ').toLowerCase();
    this.pageArea.setVisible(false);this.paint();
  }
  private paintSystemBar(){
    if(!this.loaded || this.win.isDestroyed())return;
    const g=this.dimensions();
    if(!g.systemBounds)return;
    this.island.webContents.send('system-bar',{
      platform:g.platform,profileId:g.profileId,portrait:!this.config.rotated,width:g.w,inset:g.statusBarInset,
      radius:g.radius,scale:this.config.scale,island:g.cutout,framed:this.config.framed,
      background:g.platform==='android' && g.browserVisible
        ? (g.browserMode==='samsung'?(nativeTheme.shouldUseDarkColors?'#17171a':'#f6f6f6'):(this.themeColor??(nativeTheme.shouldUseDarkColors?'#202124':'#eff2fa')))
        : g.browserMode==='chrome'?(nativeTheme.shouldUseDarkColors?'#202124':'#ffffff'):this.status==='Offline'?'#171e31':(this.themeColor??'#ffffff')
    });
  }
  private paintFrame(){
    if(!this.loaded||this.win.isDestroyed())return;
    const history=this.page.webContents.navigationHistory;
    if(this.config.profile==='galaxy-s24-ultra' && this.config.framed && !this.requestedSamsungArt){
      this.requestedSamsungArt=true;
      void samsungFront().then(({cameraUrl,...skin})=>{
        if(this.win.isDestroyed())return;
        this.win.webContents.send('hardware-skin',skin);
        this.island.webContents.send('hardware-skin',{cameraUrl});
      }).catch(()=>{/* The bundled frame is available offline. */});
    }
    const dimensions=this.dimensions();
    this.fitGestureHandle(dimensions);
    const state={config:this.config,g:dimensions,theme:this.themeColor,back:history.canGoBack(),forward:history.canGoForward(),tabCount:Math.max(1,this.lastTabCount)};
    this.win.webContents.send('frame',{...state,status:this.status,message:this.message});
    if(state.g.browserMode==='safari'){
      this.safari??=new SafariToolbar(this.win,this.page.webContents,()=>{
        const view=new WebContentsView({webPreferences:localPrefs});
        lockLocal(view.webContents);this.bindControlKeys?.(view.webContents);
        return view;
      });
      this.safari.render(state);
    }else if(this.safari){this.safari.close();this.safari=undefined;}
  }
  private fitPage(g:ReturnType<typeof geometry>){
    // Only the page rectangle receives native input. The mask remains in screen
    // coordinates so the rounded glass clips the guest without covering the toolbars.
    const rounded=g.scaledRadius>0;
    const inset=g.platform==='android'||g.browserVisible||!rounded?g.content:{x:0,y:0,width:g.screen.width,height:g.screen.height};
    this.pageArea.setBounds({x:g.screen.x+inset.x,y:g.screen.y+inset.y,width:inset.width,height:inset.height});
    const hasMask=this.pageArea.children.includes(this.glassClip);
    if(!rounded){
      // A zero-radius mask can discard the child surface on Windows.
      if(hasMask){
        this.pageArea.addChildView(this.page);
        this.pageArea.removeChildView(this.glassClip);
      }
      this.page.setBounds({x:0,y:0,width:inset.width,height:inset.height});
      return;
    }
    if(!hasMask){
      this.glassClip.addChildView(this.page);
      this.pageArea.addChildView(this.glassClip);
    }
    this.glassClip.setBounds({x:-inset.x,y:-inset.y,width:g.screen.width,height:g.screen.height});
    this.glassClip.setBorderRadius(g.scaledRadius);
    this.page.setBounds(g.content);
  }
  private fitGestureHandle(g:ReturnType<typeof geometry>){
    clearTimeout(this.gestureToneTimer);
    const sample=++this.gestureSample;
    if(!g.gestureOverlay || this.status!=='Live'){this.gestureHandle?.setVisible(false);return;}
    const px=(value:number)=>Math.round(value*this.config.scale);
    if(!this.gestureHandle){
      this.gestureHandle=new View();
      this.win.contentView.addChildView(this.gestureHandle);
    }
    const handle=this.gestureHandle, width=px(108), height=Math.max(1,px(4));
    handle.setBounds({x:g.screen.x+Math.round((g.screen.width-width)/2),y:g.screen.y+px(g.h-14),width,height});
    handle.setBorderRadius(Math.max(1,Math.round(height/2)));
    handle.setBackgroundColor(this.gestureLight?'#ebffffff':'#99000000');
    handle.setVisible(true);
    // Sample the guest alone so the handle cannot influence its own contrast.
    this.gestureToneTimer=setTimeout(async()=>{
      try{
        const bounds=this.page.getBounds();
        const strip=await this.page.webContents.capturePage({x:Math.max(0,Math.round((bounds.width-width)/2)),y:Math.max(0,Math.min(bounds.height-1,px(g.h-12)-g.content.y)),width:Math.min(width,bounds.width),height:1});
        if(sample!==this.gestureSample || strip.isEmpty() || this.win.isDestroyed())return;
        const [blue,green,red]=strip.resize({width:1,height:1}).toBitmap();
        this.gestureLight=.2126*red+.7152*green+.0722*blue<145;
        handle.setBackgroundColor(this.gestureLight?'#ebffffff':'#99000000');
      }catch{ /* Navigation or closing the window can invalidate a pending capture. */ }
    },120);
  }
  refreshGestureTone(){
    if(!this.loaded || this.win.isDestroyed())return;
    const g=this.dimensions();
    if(g.gestureOverlay)this.fitGestureHandle(g);
  }
  moveAndroidControls(progress:number){
    if(!this.loaded || this.win.isDestroyed() || progress===this.androidProgress || !this.dimensions().browserFullTop)return;
    this.androidProgress=progress;
    this.resizeBrowser();
  }
  setBrowserState(collapsed:boolean,viewportCover=this.viewportCover){
    if(!this.loaded || this.win.isDestroyed())return;
    const current=this.dimensions();
    if(!current.browserVisible){
      if(current.platform!=='android' || !this.config.framed)return;
      collapsed=false;
    }
    if(collapsed===this.collapsed && viewportCover===this.viewportCover)return;
    const coverChanged=this.viewportCover!==viewportCover;
    this.collapsed=collapsed;
    this.viewportCover=viewportCover;
    if(this.config.browserMode==='safari' && !coverChanged){this.paintFrame();return;}
    this.resizeBrowser();
  }
  private resizeBrowser(){
    if(this.resizePending)return;
    this.resizePending=true;
    const resize=async()=>{
      this.resizePending=false;
      if(this.win.isDestroyed())return;
      const g=this.dimensions();
      this.fitPage(g);
      this.paintFrame();
      await setViewport(this.page.webContents,this.config,g);
    };
    this.serial=this.serial.catch(()=>{}).then(resize);
    void this.serial.catch(e=>console.warn('Could not resize the browser viewport',e));
  }
  paint(){if(!this.loaded||this.win.isDestroyed())return;
    this.paintSystemBar();
    this.paintFrame();
    this.changed();
  }
  layout(){
    dismissAndroidMenu(this);
    const job=async()=>{
      if(this.win.isDestroyed())return;
      const c={...this.config}, key=[c.profile,c.browserMode,c.rotated].join('/');
      if(key!==this.browserLayoutKey){this.collapsed=false;this.androidProgress=0;this.browserLayoutKey=key;}
      const g=this.dimensions();
      this.win.setContentSize(g.windowWidth,g.windowHeight);
      this.win.setAlwaysOnTop(c.top,'floating');
      const title=profiles.find(p=>p.id===c.profile)!.name;
      this.win.setTitle(title+(g.browserVisible?' · '+browserNames[g.browserMode]:'')+' · Floating Device Preview');
      this.fitPage(g);
      this.pageArea.setVisible(this.status==='Live');
      this.island.setVisible(!!g.systemBounds);
      if(g.systemBounds){
        this.island.setBounds(g.systemBounds);
        this.island.setBorderRadius(c.rotated ? Math.round(g.systemBounds.width/2) : 0);
      }
      this.paint();
      await emulate(this.page.webContents,c,g);
      this.trackBrowser();
    };
    this.serial=this.serial.catch(()=>{}).then(job);return this.serial;
  }
  async load(raw:string){
    const url=normalizeUrl(raw), token=++this.nav;
    this.config.url=url;this.status='Connecting';this.message='';this.pageArea.setVisible(false);this.paint();
    try {await this.page.webContents.loadURL(url);}
    catch(e){if(token===this.nav && !String(e).includes('ERR_ABORTED'))this.failed(String(e).match(/ERR_[A-Z_]+/)?.[0]??'Connection failed');}
  }
  reload(hard=false){
    if(this.status!=='Live'){void this.load(this.config.url);return;}
    if(hard)this.page.webContents.reloadIgnoringCache();else this.page.webContents.reload();
  }
  refreshDisplayScale(){
    if(!this.loaded || this.win.isDestroyed() || this.config.scaleMode!=='auto')return;
    const display=screen.getDisplayMatching(this.win.getBounds());
    const scale=automaticScale(this.config,display,this.autoMinHeight);
    if(scale===this.config.scale){
      // Moving a frameless window at fractional DPI can round its bounds again.
      const g=this.dimensions(),[width,height]=this.win.getContentSize();
      if(Math.abs(width-g.windowWidth)>1 || Math.abs(height-g.windowHeight)>1)this.win.setContentSize(g.windowWidth,g.windowHeight);
      return;
    }
    this.config.scale=scale;
    void this.layout().then(()=>{if(!this.win.isDestroyed())this.constrain(display.workArea);}).catch(e=>console.warn('Could not apply display scale',e));
  }
  constrain(area=screen.getDisplayMatching(this.win.getBounds()).workArea){
    const bounds=this.win.getBounds();
    const {x,y}=this.config.scaleMode==='auto' ? fitPosition(bounds.x,bounds.y,bounds.width,bounds.height,area) : {
      x:Math.min(area.x+area.width-70,Math.max(area.x-bounds.width+70,bounds.x)),
      y:Math.min(area.y+area.height-50,Math.max(area.y,bounds.y))
    };
    if(x!==bounds.x||y!==bounds.y)this.win.setPosition(x,y);
  }
}
