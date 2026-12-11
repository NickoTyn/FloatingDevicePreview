import {app,BrowserWindow,screen,ipcMain} from 'electron';
import {Device} from './device';
import {defaults,geometry} from './profiles';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync,mkdtempSync,appendFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
app.setPath('userData',mkdtempSync(join(tmpdir(),'fdp-probe-')));
const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const resultDir=join(__dirname,'..','test-output');mkdirSync(resultDir,{recursive:true});
writeFileSync(join(resultDir,'probe.log'),'');
const log=(...args:unknown[])=>appendFileSync(join(resultDir,'probe.log'),args.map(String).join(' ')+'\n');
setTimeout(()=>{log('Timeout');app.exit(2);},35000).unref();
process.on('uncaughtException',e=>{log(e.stack);app.exit(1);});
app.whenReady().then(async()=>{
ipcMain.handle("studio",()=>{});log("ready");const server=createServer((_req,res)=>{res.setHeader('content-type','text/html');res.setHeader('Content-Security-Policy',"default-src 'none';style-src 'unsafe-inline'");res.end('<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#f5eee7"><body style="margin:0;background:#ed325a;height:200vh"><header style="position:fixed;inset:0 0 auto;height:36px;background:#21607b;color:white;text-align:center">Delivery for online orders</header><input id="field" style="margin-top:42px">');});
try{
  await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));
  const port=(server.address() as {port:number}).port;
  const area=screen.getPrimaryDisplay().workArea,x=area.x+65,y=area.y+65;
  const back=new BrowserWindow({frame:false,show:false,x:x-5,y:y-5,width:335,height:620,webPreferences:{sandbox:true}});
  await back.loadURL('data:text/html,<body style="background:%2335c884">');back.setAlwaysOnTop(true,'floating');back.showInactive();
  log("backdrop visible");const d=new Device({...defaults,x,y,scaleMode:'manual',scale:.6,url:'http://127.0.0.1:'+port+'/'},()=>{},()=>{},()=>{});
  for(const [name,wc] of [['frame',d.win.webContents],['island',d.island.webContents],['page',d.page.webContents]] as const) {
    wc.on('did-finish-load',()=>log('loaded',name,wc.getURL()));
    wc.on('did-fail-load',(_e,c,desc)=>log('load failure',name,c,desc));
    wc.on('console-message',e=>log(name,e.message));
  }
  log("waiting for shell");await d.ready;log("shell ready");
  for(let n=0;n<60&&d.status!=='Live';n++)await pause(100);
  assert.equal(d.status,'Live');
  const wc=d.page.webContents;
  const metrics=()=>wc.executeJavaScript('[innerWidth,innerHeight,Number(devicePixelRatio.toFixed(5)),navigator.maxTouchPoints]');
  const first=await metrics();
  log('Initial viewport',first);assert.deepEqual(first,[402,812,3,5]);
  d.config.scale=.5;await d.layout();await pause(350);
  const second=await metrics();log('Scaled viewport',second);assert.deepEqual(first,second);
  assert.deepEqual(await wc.executeJavaScript('[screen.width,screen.height]'),[402,874]);
  await wc.executeJavaScript('scrollTo(0,200)');
  assert.equal(await wc.executeJavaScript("document.querySelector('header').getBoundingClientRect().top"),0);
  d.win.moveTop();d.win.focus();await pause(400);
  const bounds=screen.dipToScreenRect(d.win,d.win.getBounds());
  const out=join(__dirname,'..','test-output');mkdirSync(out,{recursive:true});
  const script=join(__dirname,'..','tests','capture.ps1');
  for(const [name,color] of [['green','#35c884'],['blue','#3356dc']]){
    await back.webContents.executeJavaScript('document.body.style.background='+JSON.stringify(color));await pause(350);
    execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',script,String(bounds.x),String(bounds.y),String(bounds.width),String(bounds.height),join(out,name+'.png')],{windowsHide:true});
  }
  const {PNG}=require('pngjs'), fs=require('node:fs');
  const samples=['green','blue'].map(name=>PNG.sync.read(fs.readFileSync(join(out,name+'.png'))));
  const rgb=(img:any,px:number,py:number)=>Array.from(img.data.slice((py*img.width+px)*4,(py*img.width+px)*4+3));
  assert.deepEqual(rgb(samples[0],1,1),[53,200,132]);assert.deepEqual(rgb(samples[1],1,1),[51,86,220]);
  assert.deepEqual(rgb(samples[1],Math.floor(bounds.width/2),Math.floor(bounds.height/2)),[237,50,90]);
  const sf=bounds.width/d.win.getBounds().width;
  assert.notDeepEqual(rgb(samples[1],Math.round(11*sf),Math.round(11*sf)),[237,50,90]);
  const g=geometry(d.config);
  const at=(x:number,y:number)=>rgb(samples[1],Math.round(x*sf),Math.round(y*sf));
  const top=g.screen.y+g.content.y;
  // Sample the status strip, both ends of the first row, and the curved bottom.
  assert.deepEqual(at(g.screen.x+g.screen.width/2,top-3),[245,238,231]);
  assert.deepEqual(at(g.screen.x+3,top+3),[33,96,123]);
  assert.deepEqual(at(g.screen.x+g.screen.width-3,top+3),[33,96,123]);
  assert.notDeepEqual(at(g.screen.x+2,g.screen.y+g.screen.height-2),[237,50,90]);
  assert.match(await d.island.webContents.executeJavaScript("document.querySelector('time').textContent"),/^\d{1,2}:\d{2}$/);
  assert.equal(await d.island.webContents.executeJavaScript("document.querySelectorAll('.radios svg').length"),3);
  const bar=d.island.webContents;
  await bar.executeJavaScript('document.fonts.ready');
  const inspector=bar.debugger;
  inspector.attach();
  let clockFont:string;
  try {
    await inspector.sendCommand('DOM.enable');
    await inspector.sendCommand('CSS.enable');
    const {root}=await inspector.sendCommand('DOM.getDocument');
    const {nodeId}=await inspector.sendCommand('DOM.querySelector',{nodeId:root.nodeId,selector:'#clock'});
    const {fonts}=await inspector.sendCommand('CSS.getPlatformFontsForNode',{nodeId});
    clockFont=fonts.find((font:{glyphCount:number})=>font.glyphCount>0)?.familyName;
    log('Rendered clock font',clockFont);
    assert.match(clockFont,/Inter|SF ?Pro/i);
  } finally { inspector.detach(); }
  for(const [profile,width,scale] of [['iphone',402,.72],['iphone-17-pro-max',440,.6]] as const) {
    Object.assign(d.config,{profile,scale});
    await d.layout();
    const layout=await bar.executeJavaScript(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect();
      document.querySelector('time').textContent='09:41';
      const clock=rect('time'), pill=rect('.pill'), icons=rect('.radios');
      resolve({center:(clock.x+clock.width/2),top:pill.y,width:pill.width,height:pill.height,
        iconCenter:(icons.x+icons.width/2),clockWidth:clock.width,unobstructed:clock.right<pill.left&&icons.left>pill.right});
    })))`);
    const center=(width-106)/4;
    assert.ok(layout.unobstructed);
    for(const [actual,points] of [[layout.center,center],[layout.iconCenter,width-center],
      [layout.top,14],[layout.width,126],[layout.height,37],[layout.clockWidth,width===402?45:49]]){
      assert.ok(Math.abs(actual/scale-points)<2.5,`Unexpected ${profile} status bar measure: ${actual/scale} for ${points}`);
    }
  }
  await wc.executeJavaScript("document.querySelector('meta[name=theme-color]').content='#142030'");
  for(let n=0;n<40&&await bar.executeJavaScript("getComputedStyle(document.getElementById('surface')).color")!=='rgb(255, 255, 255)';n++)await pause(50);
  assert.equal(await bar.executeJavaScript("getComputedStyle(document.getElementById('surface')).color"),'rgb(255, 255, 255)');
  d.config.profile='iphone';
  d.config.rotated=true;await d.layout();await pause(150);
  assert.deepEqual(await metrics(),[874,402,3,5]);
  d.config.rotated=false;d.config.framed=false;await d.layout();await pause(150);
  assert.deepEqual(await metrics(),[402,874,3,5]);assert.equal(d.island.getVisible(),false);
  writeFileSync(join(out,'phone.json'),JSON.stringify({first,second,bounds,transparentCorner:true,clipping:true,statusBarInset:62,fixedHeaderVisible:true,clockFont},null,2));
  log('Native compositor and rounded guest verified',out);
  app.exit(0);
}catch(e){log(e instanceof Error?e.stack:e);app.exit(1);}finally{server.close();}
});