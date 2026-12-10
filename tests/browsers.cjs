'use strict';
const {app,BrowserWindow,screen}=require('electron');
const {deviceMenu,key,checkHover}=require('./device-menu.cjs');
const {join}=require('node:path');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const exec=require('node:util').promisify(require('node:child_process').execFile);
const root=process.env.FDP_TEST_ROOT,url=process.env.FDP_TEST_URL;
if(!root||!url)throw Error('Use npm run test:browsers.');
app.setPath('userData',root);
process.argv=[process.execPath,__filename];
require('../dist/main');
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(test,label){
  for(let i=0;i<100;i++){const value=await test();if(value)return value;await pause(60);}
  throw Error('Timed out: '+label);
}
app.whenReady().then(async()=>{
  const control=await until(()=>BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Floating Device Preview'),'control');
  const run=js=>control.webContents.executeJavaScript(js,true);
  const api=(cmd,value)=>run('studio.call('+JSON.stringify(cmd)+','+JSON.stringify(value)+')');
  await until(()=>run("document.querySelector('#profile option[value=iphone]')!==null"),'profiles');
  await run("document.getElementById('browser-mode').value='safari';document.getElementById('url').value="+JSON.stringify(url)+";document.getElementById('launch-form').requestSubmit()");
  const device=await until(async()=>{const d=(await api('get')).devices[0];return d?.status==='Live'&&d;},'Safari launcher');
  assert.equal(device.browserMode,'safari');
  const win=BrowserWindow.fromId(device.id), frame=win.webContents;
  const display=screen.getPrimaryDisplay().workArea;
  win.setPosition(display.x+Math.round(display.width*.5),display.y+70);
  win.show();win.moveTop();win.focus();
  const area=win.contentView.children.find(v=>v.children.length),mask=area.children[0];
  const guest=mask.children[0].webContents;
  const page=js=>guest.executeJavaScript(js,true);
  const size=async(w,h)=>until(()=>page('innerWidth==='+w+' && innerHeight==='+h),w+'x'+h);
  const edit=config=>api('update',{id:device.id,config});
  // A loaded guest can still be hidden while Windows attaches its compositor surface.
  await page("requestAnimationFrame(()=>window.firstTestFrame=true);true");
  await until(()=>page("!document.hidden && window.firstTestFrame===true"),'first visible Safari frame');
  await size(402,812);
  assert.match(await page('navigator.userAgent'),/Version\/26.*Safari/);
  const bottomInset=()=>page("(()=>{const s=document.createElement('i');s.style.cssText='position:fixed;visibility:hidden;bottom:env(safe-area-inset-bottom)';document.body.append(s);const v=getComputedStyle(s).bottom;s.remove();return v;})()");
  assert.equal(await bottomInset(),'98px');
  const savedOrigin=await page("document.getElementById('note').value='keep me';performance.timeOrigin");
  async function safariPart(part){
    return until(async()=>{
      for(const glass of win.contentView.children){
        const view=glass.children.find(v=>v.webContents?.getURL().endsWith('safari.html')),wc=view?.webContents;
        if(!wc || !glass.getVisible() || !wc.getURL().endsWith('safari.html'))continue;
        if(await wc.executeJavaScript("document.getElementById('browser-ui')?.dataset.part")==part)return {glass,wc};
      }
    },'Safari '+part);
  }
  async function checkCompact(compact){
    const {wc}=await safariPart('address');
    await until(()=>wc.executeJavaScript("document.getElementById('browser-ui').classList.contains('compact')==="+compact),'Safari collapse');
  }
  await page("document.body.style.minHeight='250vh'");
  const addressHost=(await safariPart('address')).glass,fullHeight=addressHost.getBounds().height;
  const motionHeights=[];
  const onBounds=()=>motionHeights.push(addressHost.getBounds().height);
  addressHost.on('bounds-changed',onBounds);
  await page('scrollTo(0,200)');
  await checkCompact(true);await until(async()=>(await bottomInset())==='58px','settled compact inset');
  const compactHeight=addressHost.getBounds().height;
  const animations=!require('electron').systemPreferences.getAnimationSettings().prefersReducedMotion;
  assert.ok(compactHeight<fullHeight);
  if(animations){
    const unique=new Set(motionHeights.filter(h=>h>compactHeight && h<fullHeight));
    assert.ok(unique.size>=4,'Native address bar must occupy at least four intermediate heights: '+motionHeights);
  }
  await page('scrollTo(0,0)');
  await until(async()=>(await bottomInset())==='98px','expanded after scroll');
  if(animations){
    motionHeights.length=0;
    await page('scrollTo(0,36)');
    await until(()=>addressHost.getBounds().height<fullHeight-1,'partial finger travel');
    await page('scrollTo(0,0)');
    await until(()=>addressHost.getBounds().height===fullHeight,'mid-transition reversal');
    assert.ok(Math.min(...motionHeights)>compactHeight,'Reversing the gesture must not visit the compact endpoint');
  }
  addressHost.off('bounds-changed',onBounds);
  await page('scrollTo(0,200)');
  await checkCompact(true);await size(402,812);await until(async()=>(await bottomInset())==='58px','compact bottom inset');
  await page("scrollTo(0,0)");
  await checkCompact(false);await size(402,812);
  // Exercise an actual Windows click on the visible address control.
  const primary=screen.getPrimaryDisplay().workArea;
  win.setPosition(primary.x+Math.round(primary.width*.5),primary.y+70);
  win.moveTop();win.focus();await pause(200);
  async function checkNativePage(){
    await page("(()=>{const marker=document.createElement('i');marker.id='native-pixel';marker.style.cssText='position:fixed;left:90px;top:14px;width:40px;height:24px;z-index:2147483647;background:#067b39';document.body.append(marker)})()");
    await pause(120);
    const glass=area.getBounds(), child=area.children[0];
    const offset=child.webContents?{x:0,y:0}:child.getBounds();
    const pageBox=(child.webContents?child:child.children[0]).getBounds();
    const current=(await api('get')).devices.find(d=>d.id===device.id);
    const [wx,wy]=win.getPosition(),sample=screen.dipToScreenPoint({x:Math.round(wx+glass.x+offset.x+pageBox.x+110*current.scale),y:Math.round(wy+glass.y+offset.y+pageBox.y+24*current.scale)});
    const pixel=join(root,'viewport-sample.png');
    await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'capture.ps1'),String(sample.x),String(sample.y),'1','1',pixel],{windowsHide:true});
    assert.deepEqual([...require('pngjs').PNG.sync.read(fs.readFileSync(pixel)).data.slice(0,3)],[6,123,57],'Live guest must be visible in the native window');
    await page("document.getElementById('native-pixel').remove()");
  }
  async function checkMenuAt(x,y,mode,label,checkHeld=false){
    win.moveTop();win.focus();await pause(100);
    const [wx,wy]=win.getPosition(),pt=screen.dipToScreenPoint({x:Math.round(wx+x),y:Math.round(wy+y)});
    await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'pointer.ps1'),
      win.getNativeWindowHandle().readBigUInt64LE().toString(),String(pt.x),String(pt.y),'0','0','-ClickAtPoint','-RightClick'],{windowsHide:true}).catch(e=>{throw Error(label+' · '+e.message);});
    const menu=await until(()=>deviceMenu(win),'right-click menu on '+label);
    if(checkHeld){await pause(500);assert.equal(deviceMenu(win),menu,label+' must stay open');}
    assert.equal(BrowserWindow.getAllWindows().filter(w=>w.title==='Device menu' && w.isVisible()).length,1);
    assert.equal(await menu.webContents.executeJavaScript("document.getElementById('browser-value').textContent"),mode);
    key(menu,'Escape');await until(()=>!deviceMenu(win),'dismiss '+label);
  }
  async function checkPageMenu(mode){
    const b=area.getBounds(),w=win.getBounds();
    await checkMenuAt(w.width/2,b.y+b.height/2,mode,mode+' page');
  }
  async function checkLiquidGlass(){
    const {glass}=await safariPart('address'),b=glass.getBounds();
    const [wx,wy]=win.getPosition(),x=wx+b.x+Math.round(b.width*.30),y=wy+b.y+Math.round(b.height*.29);
    const start=screen.dipToScreenPoint({x,y});
    const end=screen.dipToScreenPoint({x:x+Math.round(b.width*.21),y:wy+b.y+b.height+6});
    const file=join(root,'glass-samples.png');
    const capture=async background=>{
      await page("(()=>{let m=document.getElementById('glass-pattern');if(!m){m=document.createElement('i');m.id='glass-pattern';m.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647';document.body.append(m);}m.style.background="+JSON.stringify(background)+";})()");
      await pause(180);
      await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'capture.ps1'),
        String(start.x),String(start.y),String(end.x-start.x),String(end.y-start.y),file],{windowsHide:true});
      const bitmap=require('pngjs').PNG.sync.read(fs.readFileSync(file));
      const row=y=>Array.from({length:bitmap.width},(_,x)=>[...bitmap.data.subarray(4*(y*bitmap.width+x),4*(y*bitmap.width+x)+3)]);
      return [row(0),row(bitmap.height-1)];
    };
    try{
      const red=await capture('#e42032'),blue=await capture('#1858ed');
      assert.deepEqual(red[1][0],[228,32,50],'Gap below the toolbar shows the live red page');
      assert.deepEqual(blue[1][0],[24,88,237],'Gap follows a repaint without scrolling');
      assert.ok(red[0][0][0]-blue[0][0][0]>45 && blue[0][0][2]-red[0][0][2]>45,'Content color passes through the address capsule');
      await capture('linear-gradient(to bottom, white 75%, transparent 75%),linear-gradient(to right,#111 50%,#fafafa 50%)');
      await page("window.dispatchEvent(new Event('scrollend'))");
      const left=(await safariPart('back')).wc,right=(await safariPart('more')).wc;
      await until(async()=>await left.executeJavaScript("document.getElementById('browser-ui').dataset.tone==='dark'") &&
        await right.executeJavaScript("document.getElementById('browser-ui').dataset.tone==='light'"),'per-control glass contrast');
      const stripe=await capture('repeating-linear-gradient(90deg,#181818 0 4px,#eeeeee 4px 8px)');
      const range=row=>Math.max(...row.map(p=>p[0]))-Math.min(...row.map(p=>p[0]));
      assert.ok(range(stripe[1])>160 && range(stripe[0])<range(stripe[1])*.27,'Fine details blur inside glass: '+range(stripe[0])+' vs '+range(stripe[1]));
      await capture('repeating-linear-gradient(0deg,#222 0 7px,#ddd 7px 14px)');
      // Isolate the optically displaced guest pixels from the native ink and diffusion.
      const uiHosts=win.contentView.children.filter(v=>v.getVisible() && v.children.some(c=>c.webContents?.getURL().endsWith('safari.html')));
      const sampleTop=screen.dipToScreenPoint({x:wx+b.x+Math.round(b.width/2),y:wy+b.y-5});
      const sampleBottom=screen.dipToScreenPoint({x:wx+b.x+Math.round(b.width/2)+3,y:wy+b.y+b.height+6});
      const captureBand=async()=>{
        await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'capture.ps1'),
          String(sampleTop.x),String(sampleTop.y),String(sampleBottom.x-sampleTop.x),String(sampleBottom.y-sampleTop.y),file],{windowsHide:true});
        const img=require('pngjs').PNG.sync.read(fs.readFileSync(file));
        return Array.from({length:img.height},(_,i)=>img.data[4*i*img.width]);
      };
      for(const host of uiHosts)host.setVisible(false);
      let hide;
      try{
        await pause(100);
        const lens=await captureBand();
        hide=await guest.insertCSS('[data-fdp-optics]{visibility:hidden!important}',{cssOrigin:'user'});
        await pause(100);
        const original=await captureBand(),profile=lens.map((value,i)=>Math.abs(value-original[i]));
        const center=Math.floor(profile.length/2);
        assert.ok(Math.max(...profile)>70,'Optical rim should displace high-contrast stripes: '+profile);
        assert.ok(Math.max(...profile.slice(center-3,center+4),...profile.slice(0,3),...profile.slice(-3))<12,'Center and surrounding page must stay undistorted: '+profile);
      }finally{
        if(hide)await guest.removeInsertedCSS(hide);
        for(const host of uiHosts)host.setVisible(true);
      }
    }finally{await page("document.getElementById('glass-pattern')?.remove()");}
  }
  await checkNativePage();await checkLiquidGlass();
  await page("window.addEventListener('contextmenu',event=>event.preventDefault(),true)");
  await checkPageMenu('Safari');
  const island=win.contentView.children.find(v=>v.webContents?.getURL().endsWith('island.html'));
  async function checkIsland(mode){
    const bounds=island.getBounds();
    const pill=await island.webContents.executeJavaScript("document.querySelector('.pill').getBoundingClientRect().toJSON()");
    await checkMenuAt(bounds.x+pill.x+pill.width/2,bounds.y+pill.y+pill.height/2,mode,'Dynamic Island',true);
  }
  await checkIsland('Safari');
  await checkMenuAt(win.getBounds().width/2,10*(await api('get')).devices[0].scale,'Safari','frame');
  const address=await safariPart('address'),addressBounds=address.glass.getBounds();
  const anchor=[addressBounds.x+addressBounds.width/2,addressBounds.y+addressBounds.height/2];
  await checkMenuAt(anchor[0],anchor[1],'Safari','Safari address bar');
  const pos=win.getPosition(),pt=screen.dipToScreenPoint({x:Math.round(pos[0]+anchor[0]),y:Math.round(pos[1]+anchor[1])});
  await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'pointer.ps1'),win.getNativeWindowHandle().readBigUInt64LE().toString(),String(pt.x),String(pt.y),'0','0','-ClickAtPoint'],{windowsHide:true});
  assert.equal(await address.wc.executeJavaScript('document.activeElement.id'),'browser-url','Native click must focus the address field');
  await address.wc.executeJavaScript("document.getElementById('browser-url').blur()");
  await api('action',{id:device.id,action:'menu'});
  const menu=await until(()=>deviceMenu(win),'Safari popup');
  await checkHover(menu,until);
  await menu.webContents.executeJavaScript("document.querySelector('[data-pane=browser]').click()");
  assert.equal(await menu.webContents.executeJavaScript("document.querySelector('[role=menuitemradio][aria-checked=true]').dataset.value"),'safari');
  key(menu,'Down');
  await until(()=>menu.webContents.executeJavaScript("document.activeElement?.dataset.value==='chrome'"),'Chrome option focused');
  key(menu,'Return');
  await until(()=>!deviceMenu(win),'choose Chrome using keyboard');
  await size(402,680);
  await until(async()=>(await bottomInset())==='0px','Chrome bottom inset reset');
  await checkPageMenu('Chrome');
  await checkIsland('Chrome');
  const chromeBar=await frame.executeJavaScript("(()=>{const r=document.getElementById('browser-url').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
  await checkMenuAt(chromeBar[0],chromeBar[1],'Chrome','Chrome address bar');
  assert.match(await page('navigator.userAgent'),/CriOS\//);
  assert.equal(await page('performance.timeOrigin'),savedOrigin);
  assert.equal(await page("document.getElementById('note').value"),'keep me');
  await page('scrollTo(0,180)');await size(402,792);
  await page('scrollTo(0,0)');await size(402,680);
  await page('scrollTo(0,160)');await size(402,792);
  const position=await page('scrollY');
  await edit({browserMode:'safari'});await size(402,812);
  assert.equal(await page('scrollY'),position);
  await page('scrollTo(0,0)');
  await edit({framed:false});await size(402,812);
  await checkPageMenu('Safari');
  await checkNativePage();
  await safariPart('address');
  await edit({framed:true,browserMode:'safari',rotated:true});await size(750,402);
  await checkIsland('Safari');
  await page("document.querySelector('meta[name=viewport]').content+=', viewport-fit=cover'");await size(874,402);
  assert.equal(await page("document.body.style.paddingLeft='env(safe-area-inset-left)';getComputedStyle(document.body).paddingLeft"),'62px');
  await edit({rotated:false,scale:.5});await size(402,812);
  await api('save-layout','Safari session');
  assert.equal((await api('get')).settings.layouts[0].devices[0].browserMode,'safari');
  const editor=(await safariPart('address')).wc;
  await editor.executeJavaScript("document.getElementById('browser-url').focus();document.getElementById('browser-url').value="+JSON.stringify(url+'?browser-test=1')+";document.getElementById('location').requestSubmit()");
  await until(()=>guest.getURL().endsWith('?browser-test=1'),'address entry');
  const back=(await safariPart('back')).wc;
  await until(()=>back.executeJavaScript("!document.querySelector('.safari-back').disabled"),'back available');
  await back.executeJavaScript("document.querySelector('.safari-back').click()");
  await until(()=>guest.getURL()===url,'back navigation');
  await edit({browserMode:'full'});await size(402,812);
  await checkPageMenu('Full');
  await checkIsland('Full');
  assert.equal(await frame.executeJavaScript("document.getElementById('browser-ui').hidden"),true);
  await edit({profile:'desktop',browserMode:'safari'});await size(1920,1080);
  assert.equal((await api('get')).devices[0].browserMode,'full');
  console.log('Passed launcher, device menu, address input, history, scroll, rotation, safe areas, data preservation, layouts, full and desktop.');
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
setTimeout(()=>app.exit(3),90000).unref();
