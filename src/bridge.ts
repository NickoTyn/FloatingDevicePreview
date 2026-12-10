import {contextBridge,ipcRenderer} from 'electron';
contextBridge.exposeInMainWorld('studio',{
  call:(action:string,payload?:unknown)=>ipcRenderer.invoke('studio',action,payload),
  on:(channel:string,cb:(value:unknown)=>void)=>{if(['device-menu','hardware-skin','frame','safari-control','safari-motion','system-bar','state','edit-url','browser-count','browser-focus-address'].includes(channel))ipcRenderer.on(channel,(_e,value)=>cb(value));}
});
