import {ipcRenderer} from 'electron';
let subscribed=false, queued=false, target:number|undefined;
let tracking=false, compact=false, cover=false, anchor=0, previousLimit=0;
let metaObserver:MutationObserver|undefined;
let glass=false,glassTimer:ReturnType<typeof setTimeout>|undefined;
let scrollProgress=0, lastDirection=1, lastTone=0;
let androidTravel=0, androidRendered=0, animationFrame=0, lastFrame=0;
let scrollLimits=new WeakMap<Element,number>();
let release:ReturnType<typeof setTimeout>|undefined;
let scrollOffsets=new WeakMap<Element,number>();
function glassChanged(){
  if(!glass)return;
  const now=performance.now();
  if(now-lastTone>=120){ipcRenderer.send('safari-surface-change');lastTone=now;}
  clearTimeout(glassTimer);
  glassTimer=setTimeout(()=>{if(glass)ipcRenderer.send('safari-surface-change');},140);
}
let touching=false;
window.addEventListener('touchstart',()=>{touching=true;clearTimeout(release);},{capture:true,passive:true});
function endTouch(event:TouchEvent){
  touching=event.touches.length>0;
  if((glass || androidTravel) && !touching){clearTimeout(release);release=setTimeout(finishGesture,110);}
}
window.addEventListener('touchend',endTouch,{capture:true,passive:true});
window.addEventListener('touchcancel',endTouch,{capture:true,passive:true});
function reportProgress(value:number){
  scrollProgress=value;
  if(!androidTravel){ipcRenderer.send('safari-progress',value);return;}
  if(animationFrame)return;
  lastFrame=performance.now();
  function draw(now:number){
    const distance=scrollProgress-androidRendered;
    const step=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.max(.06,(now-lastFrame)/115);
    androidRendered+=Math.sign(distance)*Math.min(step,Math.abs(distance));
    ipcRenderer.send('android-controls-progress',androidRendered);
    lastFrame=now;
    animationFrame=Math.abs(androidRendered-scrollProgress)>.001?requestAnimationFrame(draw):0;
  }
  animationFrame=requestAnimationFrame(draw);
}
function finishGesture(){
  if(!(glass || androidTravel) || !tracking)return;
  const next=scrollProgress>=(lastDirection>0 ? .36 : .64);
  reportProgress(Number(next));
  if(next!==compact){compact=next;reportBrowser();}
}
window.addEventListener('scroll',event=>{
  if(!tracking || !(glass || androidTravel))return;
  const root=document.scrollingElement;
  const scroller=event.target===document?root:event.target;
  if(!(scroller instanceof Element))return;
  const y=Math.max(0,scroller.scrollTop),previous=scrollOffsets.get(scroller)??0;
  scrollOffsets.set(scroller,y);
  const delta=y-previous;
  const limit=Math.max(0,scroller.scrollHeight-scroller.clientHeight);
  const oldLimit=scrollLimits.get(scroller);
  scrollLimits.set(scroller,limit);
  if(!delta || (delta<0 && oldLimit!==undefined && limit<oldLimit && y>=limit-1))return;
  lastDirection=Math.sign(delta);
  reportProgress(y===0?0:Math.min(1,Math.max(0,scrollProgress+delta/(androidTravel||92))));
  glassChanged();
  clearTimeout(release);
  if(!touching)release=setTimeout(finishGesture,110);
},{capture:true,passive:true});
window.addEventListener('scrollend',()=>{
  glassChanged();
  if(androidTravel && (cover || scrollProgress>0))ipcRenderer.send('android-gesture-tone');
},{capture:true,passive:true});
function viewportCover(){
  const metas=Array.from(document.querySelectorAll<HTMLMetaElement>('meta[name="viewport" i]'));
  return metas.some(meta=>/(?:^|[,;\s])viewport-fit\s*=\s*cover(?:$|[,;\s])/i.test(meta.content));
}
function reportBrowser(){
  ipcRenderer.send('browser-state',compact,cover);
}
ipcRenderer.on('browser-track',(_event,state:{enabled:boolean;collapsed:boolean;glass?:boolean;androidTravel?:number;progress?:number})=>{
  const modeChanged=(state.glass!==undefined && state.glass!==glass) || (state.androidTravel!==undefined && state.androidTravel!==androidTravel);
  androidTravel=state.androidTravel??androidTravel;
  cancelAnimationFrame(animationFrame);animationFrame=0;
  if(state.glass!==undefined)glass=state.glass;
  clearTimeout(release);
  scrollProgress=androidTravel?(state.progress??Number(state.collapsed)):Number(state.collapsed);
  androidRendered=scrollProgress;
  if(modeChanged || !tracking){scrollOffsets=new WeakMap();scrollLimits=new WeakMap();}
  if(document.scrollingElement)scrollOffsets.set(document.scrollingElement,document.scrollingElement.scrollTop);
  compact=state.collapsed;
  if(tracking===state.enabled && !modeChanged)return;
  tracking=state.enabled;
  metaObserver?.disconnect();
  if(!tracking)return;
  anchor=window.scrollY;
  previousLimit=document.documentElement.scrollHeight-innerHeight;
  cover=viewportCover();
  reportBrowser();
  if(document.head){
    metaObserver=new MutationObserver(()=>{
      const next=viewportCover();
      if(next!==cover){cover=next;reportBrowser();}
    });
    metaObserver.observe(document.head,{subtree:true,childList:true,attributes:true,attributeFilter:['name','content']});
  }
});
function updateBrowserScroll(){
  const y=Math.max(0,scrollY), limit=Math.max(0,document.documentElement.scrollHeight-innerHeight);
  // Expanding the viewport can clamp scrollY at the bottom without an upward gesture.
  if(limit<previousLimit && y>=limit-1)anchor=y;
  previousLimit=limit;
  const next=compact ? y>0 && anchor-y<22 : y>=48 && y-anchor>=32;
  if(next!==compact){compact=next;anchor=y;reportBrowser();}
  else anchor=compact?Math.max(y,anchor):Math.min(y,anchor);
}
ipcRenderer.on('scroll-enabled',(_event,on:boolean)=>{subscribed=on;});
ipcRenderer.on('scroll-to',(_event,fraction:number)=>{
  if(!subscribed || !Number.isFinite(fraction)) return;
  target=Math.round(fraction*Math.max(0,document.documentElement.scrollHeight-innerHeight));
  window.scrollTo({top:target,behavior:'instant'});
});
window.addEventListener('scroll',()=>{
  if((!subscribed && !tracking) || queued) return;
  queued=true;
  requestAnimationFrame(()=>{
    queued=false;
    if(tracking && !glass && !androidTravel)updateBrowserScroll();
    if(!subscribed)return;
    const matched = target!==undefined && Math.abs(scrollY-target)<=2;
    target=undefined;
    if(!matched) ipcRenderer.send('site-scroll',Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight))));
  });
},{passive:true});
// Same-surface backdrop filters can refract a live video, canvas or cross-origin
// iframe. Only the optical masks live in the guest. All input stays in native views.
type LensBounds={part:string;x:number;y:number;w:number;h:number};
const svgNS='http://www.w3.org/2000/svg';
function svg(tag:string,attrs:Record<string,string>,parent:Element){
  const node=document.createElementNS(svgNS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  parent.appendChild(node);
  return node;
}
function makeLens(root:ShadowRoot,defs:Element,part:string){
  const surface=document.createElement('div'),id='fdp-lens-'+part;
  root.appendChild(surface);
  Object.assign(surface.style,{position:'absolute',left:'0',top:'0',borderRadius:'999px',pointerEvents:'none',backdropFilter:'url(#'+id+') saturate(1.13)'});
  const filter=svg('filter',{id,x:'0',y:'0',width:'100%',height:'100%','color-interpolation-filters':'sRGB'},defs);
  // A rounded height field provides a curved edge and a flat center. Two
  // orthogonal lights encode its X and Y normals into a displacement texture.
  const bands=Array.from({length:9},(_,i)=>svg('feFlood',{'flood-color':'white',result:'band'+i},filter));
  const merge=svg('feMerge',{},filter);
  bands.forEach((_,i)=>svg('feMergeNode',{in:'band'+i},merge));
  const bump=svg('feGaussianBlur',{stdDeviation:'2.3',result:'height'},filter);
  for(const [channel,azimuth,color] of [['nx','180','red'],['ny','270','#00ff00']]){
    const light=svg('feDiffuseLighting',{in:'height',surfaceScale:'9',diffuseConstant:'.707107','lighting-color':color,result:channel},filter);
    svg('feDistantLight',{azimuth,elevation:'45'},light);
  }
  svg('feComposite',{in:'nx',in2:'ny',operator:'arithmetic',k2:'1',k3:'1',result:'normals'},filter);
  const lens=svg('feDisplacementMap',{in:'SourceGraphic',in2:'normals',scale:'20',xChannelSelector:'R',yChannelSelector:'G'},filter);
  let prevWidth=0,prevHeight=0;
  let pressure=0,frame=0;
  const depth=()=>lens.setAttribute('scale',String(Math.min(25,prevHeight*.51)*(1+.24*pressure)));
  return {surface,dispose(){cancelAnimationFrame(frame);},press(pressed:boolean){
    cancelAnimationFrame(frame);
    const from=pressure,to=Number(pressed),start=performance.now();
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:pressed?90:180;
    const step=(now:number)=>{
      const t=duration?Math.min(1,(now-start)/duration):1;
      pressure=to+(from-to)*(1-t)**3;depth();
      if(t<1)frame=requestAnimationFrame(step);
    };
    frame=requestAnimationFrame(step);
  },place(b:LensBounds){
    surface.hidden=false;
    surface.style.transform='translate('+b.x+'px,'+b.y+'px)';
    if(b.w===prevWidth && b.h===prevHeight)return;
    prevWidth=b.w;prevHeight=b.h;
    surface.style.width=b.w+'px';surface.style.height=b.h+'px';
    const bevel=Math.min(5,b.h*.13),radius=Math.min(b.w,b.h)/2;
    const innerHeight=Math.max(1,b.h-2*bevel);
    for(const [i,band] of bands.entries()){
      const y=bevel+i*innerHeight/bands.length,dy=Math.abs(b.h/2-y-innerHeight/(2*bands.length));
      const curved=Math.max(0,radius-bevel);
      const x=radius-Math.sqrt(Math.max(0,curved*curved-dy*dy));
      band.setAttribute('x',String(x));band.setAttribute('width',String(Math.max(.1,b.w-2*x)));
      band.setAttribute('y',String(y));band.setAttribute('height',String(innerHeight/bands.length+.35));
    }
    bump.setAttribute('stdDeviation',String(Math.max(.8,bevel*.57)));
    depth();
  }};
}
let optics:HTMLDivElement|undefined;
const lenses=new Map<string,ReturnType<typeof makeLens>>();
ipcRenderer.on('safari-contact',(_event,state:{part:string;pressed:boolean})=>lenses.get(state.part)?.press(state.pressed));
ipcRenderer.on('safari-optics',(_event,parts:LensBounds[])=>{
  if(!parts.length){for(const lens of lenses.values())lens.dispose();optics?.remove();optics=undefined;lenses.clear();return;}
  if(!document.documentElement)return;
  if(!optics){
    optics=document.createElement('div');
    optics.setAttribute('data-fdp-optics','');optics.setAttribute('aria-hidden','true');optics.inert=true;
    for(const [key,value] of Object.entries({all:'initial',display:'block',position:'fixed',inset:'0',overflow:'hidden','z-index':'2147483647','pointer-events':'none'}))optics.style.setProperty(key,value,'important');
    const shadow=optics.attachShadow({mode:'closed'});
    const svgRoot=document.createElementNS(svgNS,'svg');svgRoot.setAttribute('width','0');svgRoot.setAttribute('height','0');shadow.appendChild(svgRoot);
    const defs=svg('defs',{},svgRoot);
    for(const part of ['back','more','address'])lenses.set(part,makeLens(shadow,defs,part));
  }
  if(!optics.isConnected)document.documentElement.appendChild(optics);
  for(const [part,lens] of lenses){
    const b=parts.find(b=>b.part===part);
    if(b && b.w>=2 && b.h>=2)lens.place(b);else lens.surface.hidden=true;
  }
});
