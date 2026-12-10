import {dialog} from 'electron';
import {writeFile} from 'node:fs/promises';
import {Device} from './device';
export async function saveScreenshot(d:Device){
  const file=await dialog.showSaveDialog(d.win,{title:'Save viewport screenshot',defaultPath:d.config.profile+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png',filters:[{name:'PNG image',extensions:['png']}]});
  if(file.canceled||!file.filePath||d.win.isDestroyed())return;
  if(d.status==='Live'){
    const wc=d.page.webContents;
    if(!wc.debugger.isAttached())wc.debugger.attach('1.3');
    const hideLens=d.config.browserMode==='safari'?await wc.insertCSS('[data-fdp-optics]{visibility:hidden!important}',{cssOrigin:'user'}):undefined;
    try{
      const {data}=await wc.debugger.sendCommand('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:true});
      await writeFile(file.filePath,Buffer.from(data,'base64'));
    }finally{if(hideLens && !wc.isDestroyed())await wc.removeInsertedCSS(hideLens);}
  }else{
    const img=await d.win.webContents.capturePage();await writeFile(file.filePath,img.toPNG());
  }
}