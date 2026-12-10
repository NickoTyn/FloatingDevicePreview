import {contextBridge,ipcRenderer} from 'electron';

// Runs before the project's own dev client. Only development updates are paused;
// application traffic, normal navigation and explicit reloads continue to work.
function installGate(enabled:boolean){
  let missed=false;
  const connected=new Set<EventTarget>();
  function state(channel:EventTarget,open:boolean){
    const was=connected.size>0;
    if(open)connected.add(channel);else connected.delete(channel);
    if(was!==(connected.size>0))window.dispatchEvent(new Event(connected.size?'fdp-dev-connected':'fdp-dev-disconnected'));
  }
  function pause(event:Event){
    if(enabled)return;
    missed=true;event.stopImmediatePropagation();
  }
  window.addEventListener('fdp-live-off',()=>{enabled=false;});
  window.addEventListener('fdp-live-on',()=>{
    enabled=true;
    if(missed){missed=false;window.dispatchEvent(new Event('fdp-dev-catchup'));}
  });
  const NativeSocket=window.WebSocket;
  window.WebSocket=new Proxy(NativeSocket,{
    construct(Target,args,newTarget){
      const socket=Reflect.construct(Target,args,newTarget) as WebSocket;
      const path=new URL(socket.url).pathname;
      const protocols=Array.isArray(args[1])?args[1]:[args[1]];
      const vite=protocols.includes('vite-hmr'),next=path.startsWith('/_next/') && path.includes('hmr');
      const livereload=/\/livereload\/?$/i.test(path);
      const webpack=/\/(?:ws|sockjs-node)(?:\/|$)/.test(path);
      const code=document.currentScript?.textContent??'';
      const liveServer=webpack && code.includes('refreshcss') && code.includes('location.reload');
      const browserSync=path.startsWith('/browser-sync/socket.io');
      if(!vite && !next && !livereload && !webpack && !browserSync)return socket;
      let known=vite||next||livereload||liveServer||browserSync;
      socket.addEventListener('open',()=>{if(known)state(socket,true);});
      socket.addEventListener('message',event=>{
        if(typeof event.data!=='string')return;
        if(liveServer){
          if(event.data==='reload' || event.data==='refreshcss')pause(event);
          return;
        }
        if(browserSync){
          if(/^42\["(?:browser:reload|file:reload|file:changed)"/.test(event.data))pause(event);
          return;
        }
        if(!known && event.data.length>8192)return;
        let msg;
        try{msg=JSON.parse(event.data);}catch{return;}
        if(!msg || typeof msg!=='object')return;
        if(webpack && !known && (msg.type==='hot' || msg.type==='liveReload')){known=true;state(socket,true);}
        if(!known)return;
        if(vite && ['update','full-reload','prune','error','custom'].includes(msg.type) ||
           next && (msg.action || msg.event || msg.type) ||
           livereload && msg.command==='reload' ||
           webpack && !vite && ['invalid','hash','ok','still-ok','warnings','errors','content-changed','static-changed'].includes(msg.type)){
          pause(event);
        }
      },true);
      socket.addEventListener('close',event=>{if(known){state(socket,false);pause(event);}},true);
      return socket;
    }
  });
  const NativeEvents=window.EventSource;
  if(NativeEvents)window.EventSource=new Proxy(NativeEvents,{
    construct(Target,args,newTarget){
      const stream=Reflect.construct(Target,args,newTarget) as EventSource;
      const path=new URL(stream.url).pathname;
      if(/\/esbuild\/?$/.test(path) || path.includes('__webpack_hmr')){
        const close=stream.close.bind(stream);
        stream.close=()=>{state(stream,false);close();};
        stream.addEventListener('open',()=>state(stream,true));
        stream.addEventListener('error',()=>state(stream,false));
        stream.addEventListener('change',pause,true);
        if(path.includes('__webpack_hmr'))stream.addEventListener('message',e=>{
          if(e.data && e.data!=='💓')pause(e);
        },true);
      }
      return stream;
    }
  });
}

if(process.isMainFrame && /^https?:$/.test(location.protocol)){
  const enabled:unknown=ipcRenderer.sendSync('live-preference');
  if(typeof enabled==='boolean'){
    window.addEventListener('fdp-dev-connected',()=>ipcRenderer.send('live-channel',true));
    window.addEventListener('fdp-dev-disconnected',()=>ipcRenderer.send('live-channel',false));
    window.addEventListener('fdp-dev-catchup',()=>ipcRenderer.send('live-catchup'));
    contextBridge.executeInMainWorld({func:installGate,args:[enabled]});
    ipcRenderer.on('live-switch',(_event,on:boolean)=>window.dispatchEvent(new Event(on?'fdp-live-on':'fdp-live-off')));
  }
}
