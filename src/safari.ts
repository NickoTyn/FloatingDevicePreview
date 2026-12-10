import {View,WebContentsView,systemPreferences,screen,type BrowserWindow,type WebContents,type Rectangle} from 'electron';
import {join} from 'node:path';
import {geometry,type DeviceConfig} from './profiles';

type Part='back'|'address'|'more';
type Geometry=ReturnType<typeof geometry>;
type Paint={config:DeviceConfig;g:Geometry;theme:string|null;back:boolean;forward:boolean};
type Tone='light'|'dark';
type Control={host:View;glass:View;view:WebContentsView;ready:boolean;tone?:Tone;bounds?:Rectangle};
const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const mix=(from:number,to:number,t:number)=>from+(to-from)*t;

function controlBounds(part:Part,c:DeviceConfig,g:Geometry,p:number):Rectangle|undefined {
  const side=part!=='address', landscape=c.rotated;
  if(p>=1 && (side || landscape))return;
  const fullHeight=landscape?40:52, margin=landscape?72:12;
  const addressWidth=g.w-2*(margin+fullHeight+8);
  const compactWidth=Math.min(addressWidth,Math.max(88,Math.min(g.w*.58,36+new URL(c.url).host.length*7)));
  const sideScale=1-p*p*(3-2*p);
  const height=side?fullHeight*sideScale:mix(fullHeight,landscape?24:30,p);
  if(height*c.scale<3)return;
  const width=side?height:mix(addressWidth,compactWidth,p);
  const center=side?mix(margin+fullHeight/2,(g.w-compactWidth)/2+4,p):g.w/2;
  const x=(part==='more'?g.w-center:center)-width/2;
  const centerY=landscape?mix(10+fullHeight/2,-fullHeight/2,p):mix(g.h-24-fullHeight/2,g.h-11-15,p);
  const y=centerY-height/2;
  const n=(v:number)=>Math.round(v*c.scale);
  // Crop landscape controls at the top of the simulated screen as they recede.
  const top=Math.max(0,n(y)), bottom=n(y+height);
  if(bottom-top<3)return;
  return {x:g.screen.x+n(x),y:g.screen.y+top,width:n(x+width)-n(x),height:bottom-top};
}

export class SafariToolbar {
  private readonly controls=new Map<Part,Control>();
  private sampleTimer?:NodeJS.Timeout;
  private sampleVersion=0;
  private state?:Paint;
  private position=0;
  private target=0;
  private velocity=0;
  private timer?:NodeJS.Timeout;
  private lastTime=0;
  private frameMs=16;
  private reducedMotion=false;
  private insetKey='';
  constructor(private readonly win:BrowserWindow,private readonly page:WebContents,makeView:()=>WebContentsView){
    for(const part of ['back','more','address'] as const){
      const host=new View(),glass=new View(),view=makeView();
      glass.setBackgroundBlur(4);
      glass.setBackgroundColor('#02ffffff');
      view.setBackgroundColor('#00000000');
      host.addChildView(glass);host.addChildView(view);
      host.setVisible(false);
      win.contentView.addChildView(host);
      const control:Control={host,glass,view,ready:false};
      this.controls.set(part,control);
      view.webContents.once('did-finish-load',()=>{control.ready=true;this.paint(part);this.draw();});
      void view.webContents.loadFile(join(__dirname,'..','ui','safari.html')).catch(e=>{
        if(!view.webContents.isDestroyed() && !win.isDestroyed())console.warn('Safari toolbar could not load',e);
      });
    }
  }
  owns(wc:WebContents){return [...this.controls.values()].some(c=>c.view.webContents===wc);}
  press(sender:WebContents,pressed:boolean){
    for(const [part,c] of this.controls){
      if(c.view.webContents===sender && !this.page.isDestroyed())this.page.send('safari-contact',{part,pressed});
    }
  }
  render(state:Paint){
    const previous=this.state;
    const reset=!previous || previous.g.w!==state.g.w || previous.g.h!==state.g.h;
    this.state=state;
    this.reducedMotion=systemPreferences.getAnimationSettings().prefersReducedMotion;
    this.frameMs=1000/Math.max(60,Math.min(144,screen.getDisplayMatching(this.win.getBounds()).displayFrequency||60));
    if(reset){clearTimeout(this.timer);this.timer=undefined;this.velocity=0;this.target=this.position=Number(state.g.collapsed);}
    for(const part of this.controls.keys())this.paint(part);
    if(!reset && previous.g.collapsed!==state.g.collapsed)this.moveTo(Number(state.g.collapsed));
    this.draw();
    this.scheduleTone();
  }
  moveTo(target:number){
    if(!this.state)return;
    this.target=clamp(target);
    if(this.reducedMotion){
      clearTimeout(this.timer);this.timer=undefined;this.velocity=0;this.position=this.target;this.draw();return;
    }
    if(this.timer || this.position===this.target && this.velocity===0)return;
    this.lastTime=performance.now();
    this.timer=setTimeout(()=>this.tick(),this.frameMs);
  }
  private tick(){
    this.timer=undefined;
    if(!this.state || this.win.isDestroyed())return;
    const now=performance.now(),dt=Math.min(.05,(now-this.lastTime)/1000);
    this.lastTime=now;
    // Exact solution of a critically damped spring. Retargeting keeps its velocity.
    const omega=25, offset=this.position-this.target,b=this.velocity+omega*offset,decay=Math.exp(-omega*dt);
    this.position=this.target+(offset+b*dt)*decay;
    this.velocity=(this.velocity-omega*b*dt)*decay;
    const settled=Math.abs(this.position-this.target)<.001 && Math.abs(this.velocity)<.025;
    if(settled){this.position=this.target;this.velocity=0;}
    this.draw();
    if(!settled)this.timer=setTimeout(()=>this.tick(),this.frameMs);
    else this.scheduleTone();
  }
  private paint(part:Part){
    const c=this.controls.get(part);
    if(!c?.ready || !this.state || this.win.isDestroyed())return;
    const scale=this.state.config.scale,rim=Math.max(1,Math.round(2*scale))/scale;
    c.view.webContents.send('safari-control',{part,tone:c.tone,rim,...this.state});
  }
  private draw(){
    if(!this.state || this.win.isDestroyed() || this.page.isDestroyed())return;
    const {config,g}=this.state,p=clamp(this.position),scale=config.scale;
    const parts=[];
    for(const [part,c] of this.controls){
      const b=controlBounds(part,config,g,p);
      c.bounds=b;
      if(!b){c.host.setVisible(false);continue;}
      const rim=Math.max(1,Math.round(2*scale));
      parts.push({part,x:(b.x-g.screen.x-g.content.x+rim)/scale,y:(b.y-g.screen.y-g.content.y+rim)/scale,
        w:(b.width-2*rim)/scale,h:(b.height-2*rim)/scale});
      if(!c.ready)continue;
      c.host.setBounds(b);
      // The clear optical rim surrounds the softly diffused center.
      const inset=Math.min(Math.floor((b.height-1)/2),rim+Math.max(1,Math.round(1.5*scale)));
      c.glass.setBounds({x:inset,y:inset,width:Math.max(1,b.width-2*inset),height:Math.max(1,b.height-2*inset)});
      c.glass.setBorderRadius(Math.max(1,Math.round((b.height-2*inset)/2)));
      c.glass.setBackgroundBlur(Math.max(2,Math.round((6.5-2*p)*scale)));
      c.view.setBounds({x:0,y:0,width:b.width,height:b.height});
      c.view.webContents.send('safari-motion',p);
      if(!c.host.getVisible())c.host.setVisible(true);
    }
    this.page.send('safari-optics',parts);
    const top=config.rotated?Math.round(64*(1-p)):0,bottom=config.rotated?0:Math.round(98-40*p);
    const edge=g.contentWidth===g.w?g.landscapeSafe:0,key=[top,bottom,edge].join('/');
    if(this.page.debugger.isAttached() && this.insetKey!==key){
      this.insetKey=key;
      void this.page.debugger.sendCommand('Emulation.setSafeAreaInsetsOverride',{insets:{left:edge,right:edge,top,bottom}}).catch(()=>{this.insetKey='';});
    }
  }
  scheduleTone(){
    if(this.sampleTimer)return;
    const version=this.sampleVersion;
    this.sampleTimer=setTimeout(()=>{this.sampleTimer=undefined;void this.sampleTone(version);},100);
  }
  private async sampleTone(version:number){
    const state=this.state,address=this.controls.get('address')?.bounds;
    if(!state || !address || this.win.isDestroyed() || this.page.isDestroyed() || this.page.isLoadingMainFrame())return;
    const {g}=state,x0=g.screen.x+g.content.x,y0=g.screen.y+g.content.y;
    const y=address.y-y0+Math.floor(address.height*.4);
    if(y<0 || y>=g.content.height)return;
    try{
      const strip=await this.page.capturePage({x:0,y,width:g.content.width,height:Math.min(6,g.content.height-y)});
      if(version!==this.sampleVersion || strip.isEmpty() || this.win.isDestroyed())return;
      const pixels=strip.resize({width:64,height:1}).toBitmap({scaleFactor:1});
      for(const [part,c] of this.controls){
        const b=c.bounds;
        if(!b)continue;
        const index=(x:number)=>Math.max(0,Math.min(63,Math.floor((x-x0)*64/g.content.width)));
        const first=index(b.x+b.width*.12),last=index(b.x+b.width*.88);
        let sum=0;
        for(let i=first;i<=last;i++)sum+=pixels[4*i]*.0722+pixels[4*i+1]*.7152+pixels[4*i+2]*.2126;
        const threshold=c.tone==='dark'?147:c.tone==='light'?112:130;
        const tone=sum/(last-first+1)<threshold?'dark':'light';
        if(tone!==c.tone){c.tone=tone;this.paint(part);}
      }
    }catch{ /* Navigation or closing can invalidate the capture surface. */ }
  }
  close(){
    ++this.sampleVersion;clearTimeout(this.timer);clearTimeout(this.sampleTimer);this.state=undefined;
    if(!this.page.isDestroyed())this.page.send('safari-optics',[]);
    for(const {host,view} of this.controls.values()){
      if(!this.win.isDestroyed())this.win.contentView.removeChildView(host);
      if(!view.webContents.isDestroyed())view.webContents.close();
    }
    this.controls.clear();
  }
}
