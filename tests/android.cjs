'use strict';
const assert=require('node:assert/strict');
const {app,BrowserWindow,webContents,screen}=require('electron');
const {join}=require('node:path');
const exec=require('node:util').promisify(require('node:child_process').execFile);
const {deviceMenu}=require('./device-menu.cjs');
const {geometry}=require('../dist/profiles');
const url=process.env.FDP_TEST_URL,root=process.env.FDP_TEST_ROOT;
if(!url||!root)throw Error('Use npm run test:android.');
app.setPath('userData',root);
process.argv=[process.execPath,__filename];
const appRoot=process.env.FDP_TEST_APP;
require(appRoot?join(appRoot,'dist','main.js'):'../dist/main');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label){
  for(let i=0;i<120;i++){const value=await check();if(value)return value;await pause(50);}
  throw Error('Timed out: '+label);
}
app.whenReady().then(async()=>{
  const hub=await until(()=>BrowserWindow.getAllWindows().find(w=>w.title==='Floating Device Preview'),'control');
  const js=code=>hub.webContents.executeJavaScript(code,true);
  const api=(name,value)=>js('studio.call('+JSON.stringify(name)+','+JSON.stringify(value)+')');
  await until(()=>js("!!document.querySelector('#profile option[value=pixel-9]')"),'profile picker');
  async function launch(profile,expectedModes,defaultMode,model){
    await js("document.getElementById('profile').value="+JSON.stringify(profile)+";document.getElementById('profile').dispatchEvent(new Event('change'))");
    const selection=await js("({modes:[...document.getElementById('browser-mode').options].map(o=>o.value),current:document.getElementById('browser-mode').value})");
    assert.deepEqual(selection.modes.sort(),expectedModes.sort());assert.equal(selection.current,defaultMode);
    const target=url+'?model='+profile;
    await js("document.getElementById('url').value="+JSON.stringify(target)+";document.getElementById('launch-form').requestSubmit()");
    const cfg=await until(async()=>(await api('get')).devices.find(d=>d.profile===profile && d.status==='Live'),'launch '+profile);
    const win=BrowserWindow.fromId(cfg.id);
    const wc=webContents.getAllWebContents().find(w=>w.getURL()===target);
    assert.ok(wc);const page=code=>wc.executeJavaScript(code,true),frame=code=>win.webContents.executeJavaScript(code,true);
    const g=geometry(cfg);
    const metrics=await page("Promise.all([screen.width,screen.height,innerWidth,innerHeight,devicePixelRatio,navigator.maxTouchPoints,navigator.userAgentData.getHighEntropyValues(['model','platformVersion'])])");
    assert.deepEqual(metrics.slice(0,3),[g.w,g.h,g.contentWidth]);
    // Chromium rounds the last CSS row outwards at fractional Android density.
    assert.ok(Math.abs(metrics[3]-g.contentHeight)<=1,'viewport height: '+metrics[3]+' vs '+g.contentHeight);
    assert.ok(Math.abs(metrics[4]-g.dpr)<0.00001);
    assert.equal(metrics[5],5);
    assert.ok(await page("matchMedia('(width: "+g.contentWidth+"px)').matches"));
    assert.equal(metrics[6].model,model);assert.equal(metrics[6].platform,'Android');assert.equal(metrics[6].mobile,true);
    assert.match(await page('navigator.userAgent'),defaultMode==='samsung'?/SamsungBrowser\//:/Android.*Chrome\//);
    await until(()=>frame("document.querySelector('#android-ui')?.dataset.mode==="+JSON.stringify(defaultMode)),'render '+defaultMode);
    assert.equal(await frame("document.getElementById('browser-ui').hidden"),true);
    const nativeBar=win.contentView.children.find(v=>v.webContents?.getURL().endsWith('/island.html'));
    assert.ok(nativeBar,'Native status and camera surface attached');
    const bar=code=>nativeBar.webContents.executeJavaScript(code,true);
    await until(()=>bar("document.querySelector('#surface.android .android-indicators:not([hidden])')!==null"),'Android status surface');
    const dimensions=await bar(`(() => {
      const hole=getComputedStyle(document.querySelector('.pill')),surface=getComputedStyle(document.getElementById('surface'));
      return [parseFloat(hole.width),parseFloat(hole.height),parseFloat(hole.top),parseFloat(surface.height),
        getComputedStyle(document.getElementById('indicators')).display,document.querySelector('.android-indicators time').textContent];
    })()`);
    const expected=[g.cutout.width,g.cutout.height,g.cutout.top,g.statusBarInset];
    expected.forEach((value,i)=>assert.ok(Math.abs(value-dimensions[i])<0.05,profile+' hardware metric '+i));
    assert.equal(dimensions[4],'none');
    assert.match(dimensions[5],/\d:\d\d/);
    await until(()=>frame("document.querySelector('#hardware-front')?.naturalWidth>0"),'loaded phone artwork');
    const hardware=await frame(`(() => {
      const frame=document.getElementById('chassis');
      const image=document.getElementById('hardware-front'),face=image.getBoundingClientRect(),screen=document.getElementById('glass').getBoundingClientRect();
      return {id:frame.dataset.profile,width:image.naturalWidth,aligned:face.left<screen.left && face.top<screen.top && face.right>screen.right && face.bottom>screen.bottom,
        iphoneButtons:getComputedStyle(frame.querySelector('.key')).display};
    })()`);
    assert.deepEqual(hardware,{id:profile,width:profile==='pixel-9'?1198:524,aligned:true,iphoneButtons:'none'});
    return {cfg,win,page,frame,wc,nativeBar,bar};
  }
  const pixel=await launch('pixel-9',['chrome','full'],'chrome','Pixel 9');
  const galaxy=await launch('galaxy-s24-ultra',['chrome','samsung','full'],'samsung','SM-S928B');
  assert.notEqual(pixel.win.id,galaxy.win.id);
  await require('./android-menu.cjs').checkAndroidMenus(pixel,galaxy,{until,api});
  const pixelOpen=geometry(pixel.cfg), pixelCompact=geometry(pixel.cfg,true);
  await pixel.page("document.body.style.minHeight='300vh';window.heights=[];addEventListener('resize',()=>heights.push(innerHeight));scrollTo(0,320)");
  await until(()=>pixel.page('Math.abs(innerHeight-'+pixelCompact.contentHeight+')<=1'),'Pixel edge-to-edge scroll');
  assert.ok(await pixel.page('heights.some(h=>h>'+String(pixelOpen.contentHeight+1)+' && h<'+String(pixelCompact.contentHeight-1)+')'),'Android toolbar passes through intermediate viewport heights');
  const safeBottom=()=>pixel.page("document.body.style.paddingBottom='env(safe-area-inset-bottom)';parseFloat(getComputedStyle(document.body).paddingBottom)");
  assert.equal(await safeBottom(),24);
  assert.equal(await pixel.page("document.body.style.scrollPaddingBottom='env(safe-area-max-inset-bottom)';getComputedStyle(document.body).scrollPaddingBottom"),'24px');
  await pixel.page('scrollTo(0,0)');
  await until(()=>pixel.page('Math.abs(innerHeight-'+pixelOpen.contentHeight+')<=1'),'Pixel expands address bar');
  assert.equal(await safeBottom(),0);
  await pixel.page("document.querySelector('meta[name=viewport]').content+=',viewport-fit=cover'");
  await until(async()=>await safeBottom()===24,'Pixel cover page draws behind system handle');
  // A native click catches an overlapping WebContentsView even if a DOM click succeeds.
  const area=screen.getPrimaryDisplay().workArea;
  galaxy.win.setPosition(area.x+Math.round(area.width*.5),area.y+45);
  galaxy.win.moveTop();galaxy.win.focus();await pause(150);
  const field=await galaxy.frame("document.getElementById('android-url').getBoundingClientRect().toJSON()");
  const [x,y]=galaxy.win.getPosition();
  const point=screen.dipToScreenPoint({x:Math.round(x+field.x+field.width/2),y:Math.round(y+field.y+field.height/2)});
  await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'pointer.ps1'),
    galaxy.win.getNativeWindowHandle().readBigUInt64LE().toString(),String(point.x),String(point.y),'0','0','-ClickAtPoint'],{windowsHide:true});
  assert.equal(await galaxy.frame('document.activeElement.id'),'android-url');
  await galaxy.frame("document.activeElement.blur()");
  const update=config=>api('update',{id:galaxy.cfg.id,config});
  await api('action',{id:galaxy.cfg.id,action:'menu'});
  const menu=await until(()=>deviceMenu(galaxy.win),'Galaxy menu');
  const menuJs=code=>menu.webContents.executeJavaScript(code,true);
  await menuJs("document.getElementById('browser').click()");
  const menuModes=await menuJs("[...document.querySelectorAll('#options button')].map(b=>b.dataset.value)");
  assert.deepEqual(menuModes.sort(),['chrome','full','samsung']);
  const before=await galaxy.page("document.getElementById('note').value='Android';performance.timeOrigin");
  await menuJs("document.querySelector('#options [data-value=chrome]').click()");
  await until(()=>galaxy.frame("document.querySelector('#android-ui')?.dataset.mode==='chrome'"),'Chrome mode');
  await until(()=>galaxy.page("!navigator.userAgent.includes('SamsungBrowser')"),'Chrome UA');
  assert.equal(await galaxy.page('performance.timeOrigin'),before);
  assert.equal(await galaxy.page("document.getElementById('note').value"),'Android');
  await galaxy.frame("const f=document.getElementById('android-url');f.focus();f.value="+JSON.stringify(url+'?navigated=1')+";document.getElementById('android-location').requestSubmit()");
  await until(()=>galaxy.wc.getURL()===url+'?navigated=1','Android address navigation');
  await until(()=>galaxy.page('document.readyState==="complete"'),'loaded navigated page');
  await galaxy.page("document.body.style.minHeight='300vh';scrollTo(0,320)");
  const chrome={...galaxy.cfg,browserMode:'chrome'};
  await until(()=>galaxy.page('Math.abs(innerHeight-'+geometry(chrome,true).contentHeight+')<=1'),'scroll collapses Chrome');
  await galaxy.page('scrollTo(0,0)');
  await until(()=>galaxy.page('Math.abs(innerHeight-'+geometry(chrome).contentHeight+')<=1'),'Chrome expands');
  await update({rotated:true,browserMode:'samsung'});
  await until(()=>galaxy.page('screen.width===832 && screen.height===384'),'Galaxy landscape');
  await until(()=>galaxy.bar("document.querySelector('#surface.android.landscape')!==null"),'rotated Android camera');
  const landscapeHole=galaxy.nativeBar.getBounds();
  assert.ok(Math.abs(landscapeHole.width-landscapeHole.height)<=1,'Landscape camera stays round');
  const rotated=await galaxy.frame(`(() => {
    const art=document.getElementById('hardware-front').getBoundingClientRect(),glass=document.getElementById('glass').getBoundingClientRect();
    return [art.width>art.height,art.top<glass.top && art.left<glass.left && art.right>glass.right,document.querySelector('.landscape-indicators').hidden];
  })()`);
  assert.deepEqual(rotated,[true,true,true]);
  await update({browserMode:'chrome'});
  await until(()=>galaxy.frame("!document.querySelector('.landscape-indicators').hidden"),'Chrome landscape status row');
  assert.equal(await galaxy.frame("getComputedStyle(document.querySelector('.landscape-indicators')).right"),'48px');
  await update({rotated:false,framed:false,browserMode:'full'});
  await until(()=>galaxy.page('innerHeight===832 && innerWidth===384'),'frameless full viewport');
  assert.ok(!galaxy.nativeBar.getVisible());
  assert.equal(await galaxy.frame("getComputedStyle(document.querySelector('.android-shell')).display"),'none');
  await api('save-layout','Android phones');
  const saved=(await api('get')).settings.layouts[0].devices;
  assert.ok(saved.some(d=>d.profile==='pixel-9' && d.browserMode==='chrome'));
  assert.ok(saved.some(d=>d.profile==='galaxy-s24-ultra' && d.browserMode==='full'));
  await api('action',{id:galaxy.cfg.id,action:'profile',value:'iphone'});
  await until(()=>galaxy.page('screen.width===402 && navigator.platform==="iPhone"'),'restored iPhone emulation');
  await api('both',{profile:'pixel-9',url,browserMode:'chrome'});
  await until(async()=>{const list=(await api('get')).devices;return list.filter(d=>d.profile==='pixel-9').length===2 && list.some(d=>d.profile==='desktop');},'desktop and selected Android pair');
  console.log('Passed both Android launchers, simultaneous phones, browser controls, viewport/UA, rotation, layouts and profile switching.');
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
setTimeout(()=>app.exit(3),90000).unref();
