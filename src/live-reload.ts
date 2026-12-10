import {createHash} from 'node:crypto';
import type {OnResponseStartedListenerDetails,Session,WebContents} from 'electron';

type Version={token:string;etag?:string;modified?:string;bytes:number};
type Resource={url:string;text:boolean;userAgent:string;accept:string;priority:number;next:number;loaded?:string;candidate?:string;last?:Version};
const shared=new Map<string,Promise<Version|undefined>>();

async function readVersion(session:Session,r:Resource):Promise<Version|undefined>{
  const previous=r.last;
  const headers:Record<string,string>={'User-Agent':r.userAgent,Accept:r.accept};
  if(previous?.etag)headers['If-None-Match']=previous.etag;
  else if(previous?.modified)headers['If-Modified-Since']=previous.modified;
  const response=await session.fetch(r.url,{headers,method:'GET',cache:'no-store',credentials:'include',redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(response.status===304)return previous;
  const etag=response.headers.get('etag')||undefined,modified=response.headers.get('last-modified')||undefined;
  if(response.status!==200 || etag){
    await response.body?.cancel();
    if(response.status===404 || response.status===410)return {token:'missing',bytes:0};
    if(response.status===200 && etag)return {token:'etag:'+etag,etag,modified,bytes:0};
    return;
  }
  if(!response.body)return;
  // Some build servers send neither dates nor lengths. Hash the bytes incrementally
  // so equal-length edits are visible without keeping a bundle in memory.
  const hash=createHash('sha256'),reader=response.body.getReader();
  let bytes=0;
  try{
    for(;;){
      const chunk=await reader.read();
      if(chunk.done)break;
      const value=chunk.value;
      const bom=r.text && bytes===0 && value[0]===0xef && value[1]===0xbb && value[2]===0xbf;
      bytes+=value.byteLength;hash.update(bom?value.subarray(3):value);
    }
  }finally{reader.releaseLock();}
  return {token:'sha:'+hash.digest('base64'),modified,bytes};
}

// Devices share the preview session. Concurrent checks of the same version
// reuse one request; the result expires before the next change-confirmation pass.
function probe(session:Session,r:Resource){
  const key=JSON.stringify([r.url,r.userAgent,r.accept,r.last?.token,r.last?.modified]);
  let request=shared.get(key);
  if(!request){
    request=readVersion(session,r).catch(()=>undefined);
    shared.set(key,request);
    void request.finally(()=>setTimeout(()=>shared.delete(key),400).unref());
  }
  return request;
}
function header(details:OnResponseStartedListenerDetails,key:string){
  return Object.entries(details.responseHeaders??{}).find(([name])=>name.toLowerCase()===key)?.[1]?.[0];
}

export class LiveReload {
  private timer?:NodeJS.Timeout;
  private generation=0;
  private ready=false;
  private documentURL='';
  private safeDocument=false;
  private native=false;
  private readonly originalRequests=new Map<string,string>();
  private started=false;
  private collecting=false;
  private resources=new Map<string,Resource>();
  private applied=new Map<string,string>();
  constructor(private readonly page:WebContents,public enabled:boolean){
    page.on('did-start-navigation',(_e,url,inPage,main)=>{
      if(!main || inPage)return;
      if(url!==this.documentURL)this.applied.clear();
      this.stop();this.ready=false;this.native=false;this.safeDocument=false;this.documentURL='';this.originalRequests.clear();this.resources.clear();void this.configureCapture();
    });
    page.on('did-finish-load',()=>{this.ready=true;this.schedule(0);});
    page.on('destroyed',()=>{this.ready=false;this.stop();this.resources.clear();});
  }
  async start(){
    const debuggerApi=this.page.debugger;
    debuggerApi.on('message',(_event,method,params)=>{
      if(method!=='Network.responseReceived' || this.native || !this.enabled)return;
      const url=params.response.url as string;
      if(this.originalRequests.size<256 && params.type!=='Media')this.originalRequests.set(url,params.requestId);
    });
    // Network retains the actual response even when the server sends no-store.
    // The limit is per guest and older entries can fall back to the next probe.
    this.started=true;
    await this.configureCapture();
  }
  private async configureCapture(){
    const on=this.enabled && !this.native;
    if(!this.started || this.page.isDestroyed() || !this.page.debugger.isAttached() || on===this.collecting)return;
    this.collecting=on;
    if(!on)this.originalRequests.clear();
    try{
      if(on)await this.page.debugger.sendCommand('Network.enable',{maxTotalBufferSize:16*1024*1024,maxResourceBufferSize:8*1024*1024});
      else await this.page.debugger.sendCommand('Network.disable');
    }catch{ /* Resource checks still work if DevTools detaches during navigation. */ }
  }
  observe(d:OnResponseStartedListenerDetails){
    if(d.resourceType==='mainFrame'){
      this.documentURL=d.url;
      const mime=header(d,'content-type');
      this.safeDocument=d.method==='GET' && (!mime || /^(text\/html|application\/xhtml\+xml)\b/i.test(mime));
    }
    if(!this.safeDocument || d.method!=='GET' || d.statusCode<200 || d.statusCode>=400 || !/^https?:\/\//i.test(d.url))return;
    const url=new URL(d.url),doc=new URL(this.documentURL);
    if(url.origin!==doc.origin || url.username || url.password)return;
    const type=d.resourceType;
    const code=type==='script'||type==='stylesheet';
    const asset=/\.(?:m?js|cjs|css|wasm|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|bin)$/i.test(url.pathname);
    const assetJson=/\/assets\/.*\.json$/i.test(url.pathname);
    if(type!=='mainFrame' && !code && type!=='image' && type!=='font' && !((asset || assetJson) && ['xhr','other'].includes(type)))return;
    if(this.resources.has(d.url))return;
    const priority=type==='mainFrame'?0:code||/\.(?:m?js|wasm)$/i.test(url.pathname)?1:2;
    if(this.resources.size>=192){
      if(priority===2)return;
      const secondary=[...this.resources.values()].find(r=>r.priority===2);
      if(!secondary)return;
      this.resources.delete(secondary.url);
    }
    const etag=header(d,'etag');
    const last=etag?{token:'etag:'+etag,etag,bytes:0}:undefined;
    const accept=type==='mainFrame'?'text/html,application/xhtml+xml':type==='stylesheet'?'text/css,*/*;q=0.1':type==='image'?'image/avif,image/webp,image/*,*/*;q=0.8':'*/*';
    const mime=header(d,'content-type')??'';
    const text=/^text\/|javascript|json|xml/i.test(mime);
    this.resources.set(d.url,{url:d.url,text,userAgent:this.page.getUserAgent(),accept,priority,next:0,last,loaded:last?.token});
  }
  setEnabled(on:boolean){
    if(on===this.enabled)return;
    this.stop();this.enabled=on;
    if(this.page.isDestroyed())return;
    void this.configureCapture();
    this.page.send('live-switch',on);
    if(on){
      for(const r of this.resources.values())r.next=0;
      // If the document originally loaded while paused and has no validator,
      // opting in resumes at the version currently served.
      if(this.ready && this.safeDocument && !this.native && this.resources.size && ![...this.resources.values()].some(r=>r.loaded)){
        this.catchUp();return;
      }
      this.schedule(0);
    }
  }
  setNative(connected:boolean){
    if(this.native===connected)return;
    this.native=connected;this.stop();void this.configureCapture();this.schedule(0);
  }
  catchUp(){
    if(!this.enabled || !this.safeDocument || !this.ready || this.page.isDestroyed() || this.page.isLoadingMainFrame())return;
    this.stop();this.ready=false;this.page.reloadIgnoringCache();
  }
  private stop(){this.generation++;clearTimeout(this.timer);this.timer=undefined;}
  private schedule(delay:number){
    if(this.timer || !this.enabled || !this.ready || !this.safeDocument || this.native || this.page.isDestroyed())return;
    const generation=this.generation;
    this.timer=setTimeout(()=>{this.timer=undefined;void this.check(generation);},delay);
  }
  private async loadedVersion(r:Resource){
    // Use the bytes already delivered to this document. The server may finish a
    // second build after load but before our first external check.
    const requestId=this.originalRequests.get(r.url);
    if(!requestId || !this.page.debugger.isAttached())return;
    try{
      const {body:content,base64Encoded}=await this.page.debugger.sendCommand('Network.getResponseBody',{requestId});
      if(!base64Encoded && !r.text)return;
      const bytes=Buffer.from(base64Encoded?content:content.replace(/^\uFEFF/,''),base64Encoded?'base64':'utf8');
      return 'sha:'+createHash('sha256').update(bytes).digest('base64');
    }catch{ /* Not every streamed or worker response is retained by Chromium. */ }
  }
  private async check(generation:number){
    const due=[...this.resources.values()].filter(r=>r.next<=Date.now()).sort((a,b)=>a.next-b.next || a.priority-b.priority).slice(0,6);
    let reload=false;
    await Promise.all(due.map(async r=>{
      const [v,original]=await Promise.all([probe(this.page.session,r),r.loaded===undefined?this.loadedVersion(r):undefined]);
      if(this.generation!==generation)return;
      const normal=r.priority===2?8000:1800;
      r.next=Date.now()+(v?Math.max(normal,v.bytes>1024*1024?5500:0):5000);
      if(!v)return;
      r.last=v;
      // A server can vary its response by headers, cookies or a service worker.
      // A confirmed build should trigger at most one reload of this document.
      if(this.applied.get(r.url)===v.token)r.loaded=v.token;
      if(r.loaded===undefined){
        r.loaded=!v.etag && original ? original : v.token==='missing'?undefined:v.token;
        if(r.loaded===undefined)return;
      }
      if(r.loaded===v.token){r.candidate=undefined;return;}
      // Require a stable new response. A timestamp or nonce that changes on
      // every request must not keep navigating away from the working page.
      if(r.candidate===v.token){this.applied.set(r.url,v.token);reload=true;return;}
      r.candidate=v.token;r.next=Date.now()+850;
    }));
    if(this.generation!==generation)return;
    if(reload){this.catchUp();return;}
    this.schedule(350);
  }
}
