'use strict';
const {deviceMenu,key}=require('./device-menu.cjs');
const {app,BrowserWindow,screen,dialog}=require('electron');
const {join}=require('node:path');
const fs=require('node:fs'),assert=require('node:assert/strict');
const out=join(__dirname,'..','test-output'),root=process.env.FDP_TEST_ROOT,url=process.env.FDP_TEST_URL;
if(!root||!url)throw Error('Use npm run test:windows.');
fs.mkdirSync(out,{recursive:true});
app.setPath('userData',root);
fs.writeFileSync(join(out,'windows.log'),'');
const log=msg=>{fs.appendFileSync(join(out,'windows.log'),msg+'\n');console.log(msg);};
const steps=[];function pass(msg){steps.push(msg);log('PASS '+msg);}
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function until(test,label){
  for(let i=0;i<70;i++){const value=await test();if(value)return value;await pause(100);}
  throw Error('Timed out: '+label);
}
function pointer(w,x,y,dx=0,dy=0,mode){
  const pt=screen.dipToScreenPoint({x:Math.round(x),y:Math.round(y)});
  const handle=w.getNativeWindowHandle().readBigUInt64LE().toString();
  return new Promise((resolve,reject)=>require('node:child_process').execFile('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'pointer.ps1'),handle,String(pt.x),String(pt.y),String(dx),String(dy),...(mode?['-'+mode]:[])],{windowsHide:true},(e,out,err)=>e?reject(Error(err||e.message)):resolve((mode==='Trace'||mode==='BoundsOnly')?JSON.parse(out):Number(out))));
}
const prefs=join(root,'studio.json');
process.argv=[process.execPath,__filename];
require('../dist/main');
const timeout=setTimeout(()=>{log('TIMEOUT');app.exit(3);},100000);
app.whenReady().then(async()=>{
  try{
    const control=await until(()=>BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Floating Device Preview'),'control');
    await until(()=>control.webContents.executeJavaScript("document.querySelector('#profile option[value=galaxy-s24-ultra]')!==null"),'control UI');
    const run=js=>control.webContents.executeJavaScript(js,true);
    const call=(cmd,value)=>run('studio.call('+JSON.stringify(cmd)+','+(JSON.stringify(value)??'undefined')+')');
    const state=()=>call('get');
    await until(()=>control.isVisible(),'visible Control Center');await run("Promise.all(document.getAnimations().map(a=>a.finished)).then(()=>true)");await pause(450);
    fs.writeFileSync(join(out,'control-center.png'),(await control.webContents.capturePage()).toPNG());
    pass('Control Center started with the Android profiles');
    await run("document.getElementById('url').value="+JSON.stringify(url)+";document.getElementById('both').click()");
    const live=await until(async()=>{const rows=(await state()).devices;return rows.length===2&&rows.every(d=>d.status==='Live')&&rows;},'paired launch');
    const mobile=live.find(d=>d.profile==='iphone'),desktop=live.find(d=>d.profile==='desktop');
    const displayed=await run("document.getElementById('scale-value').textContent");
    assert.equal(displayed,Number((mobile.scale*100).toFixed(1))+'%','Launcher matches the actual window scale');
    const win=d=>BrowserWindow.fromId(d.id);
    const pageClip=d=>win(d).contentView.children.find(v=>v.children.length>0);
    const guest=d=>pageClip(d).children[0].children.map(v=>v.webContents).find(w=>w&&w.getURL().startsWith(url));
    const phone=guest(mobile),wide=guest(desktop);
    assert.ok(phone&&wide&&phone.id!==wide.id);assert.notDeepEqual(win(mobile).getNativeWindowHandle(),win(desktop).getNativeWindowHandle());
    pass('Launch Desktop + Mobile created separate native windows and Chromium guests');
    const metrics=w=>w.executeJavaScript('[innerWidth,innerHeight,Number(devicePixelRatio.toFixed(5)),navigator.maxTouchPoints]');
    assert.deepEqual(await metrics(phone),[402,812,3,5]);
    assert.deepEqual((await metrics(wide)).slice(0,3),[1920,1080,1]);
    const edit=(d,config)=>call('update',{id:d.id,config});
    await edit(desktop,{scale:.5});
    await until(async()=>Math.abs(win(desktop).getBounds().width-986)<5,'window size at 50%');
    await pause(200);assert.deepEqual((await metrics(wide)).slice(0,3),[1920,1080,1]);assert.equal(await wide.executeJavaScript("matchMedia('(min-width:800px)').matches"),true);
    pass('Desktop retained its 1920 × 1080 layout at 50%; phone reported 402 × 812 at DPR 3 and touch');
    const widePos=win(desktop).getPosition(),disp=screen.getPrimaryDisplay().workArea;
    win(mobile).setPosition(disp.x+Math.round(disp.width*.42),disp.y+30);assert.deepEqual(win(desktop).getPosition(),widePos);
    const displays=screen.getAllDisplays();
    const phoneState=async()=>(await state()).devices.find(d=>d.id===mobile.id);
    const expectedPhoneScale=(display,min)=>Math.min(Math.max(.72/display.scaleFactor,min/914),display.workArea.height/914,display.workArea.width/442);
    assert.equal((await state()).settings.autoMinHeight,640);
    for(const display of displays){
      win(mobile).setPosition(display.workArea.x+42,display.workArea.y+36);
      const expected=expectedPhoneScale(display,640);
      await until(async()=>Math.abs((await phoneState()).scale-expected)<1e-8,'automatic scale on '+display.scaleFactor);
      const pixels=await pointer(win(mobile),0,0,0,0,'BoundsOnly');
      const reference={width:Math.round(442*expected)*display.scaleFactor,height:Math.round(914*expected)*display.scaleFactor};
      assert.ok(Math.abs(pixels.width-reference.width)<=2 && Math.abs(pixels.height-reference.height)<=2,
        'Physical window size at '+display.scaleFactor+': '+JSON.stringify(pixels));
      assert.deepEqual(await metrics(phone),[402,812,3,5]);
      pass('Windows '+Math.round(display.scaleFactor*100)+'%, automatic scale '+(expected*100).toFixed(1)+'%, native window '+pixels.width+' x '+pixels.height+' px');
    }
    const setFloor=async height=>{
      await run("(()=>{const field=document.getElementById('auto-min-height');field.value="+height+";field.dispatchEvent(new Event('change'))})()");
      await until(async()=>(await state()).settings.autoMinHeight===height,'height setting');
    };
    const lastDisplay=displays.at(-1);
    await setFloor(0);
    await until(async()=>Math.abs((await phoneState()).scale-expectedPhoneScale(lastDisplay,0))<1e-8,'DPI only');
    await setFloor(740);
    await until(async()=>Math.abs((await phoneState()).scale-expectedPhoneScale(lastDisplay,740))<1e-8,'live minimum height');
    await pause(350);
    assert.equal(JSON.parse(fs.readFileSync(prefs,'utf8')).autoMinHeight,740);
    await edit(mobile,{scale:.63});
    await setFloor(640);
    win(mobile).setPosition(disp.x+Math.round(disp.width*.42),disp.y+30);await pause(250);
    assert.equal((await phoneState()).scale,.63);assert.equal((await phoneState()).scaleMode,'manual');
    await call('action',{id:mobile.id,action:'reset'});
    await until(async()=>Math.abs((await phoneState()).scale-expectedPhoneScale(screen.getPrimaryDisplay(),640))<1e-8,'reset on current display');
    assert.equal((await phoneState()).scaleMode,'auto');
    const mw=win(mobile);win(desktop).hide();mw.moveTop();mw.focus();await pause(350);
    const island=mw.contentView.children.find(v=>v.webContents?.getURL().endsWith('island.html')).getBounds();
    const traceDrag=async (w,offsetX,offsetY)=>{
      const [x,y]=w.getPosition();
      const setPosition=w.setPosition;
      let manualMoves=0,nativeLoops=0;
      w.setPosition=function(...args){manualMoves++;return setPosition.apply(this,args);};
      w.hookWindowMessage(0x0231,()=>{nativeLoops++;}); // WM_ENTERSIZEMOVE
      try {
        const tracking=await pointer(w,x+offsetX,y+offsetY,288,96,'Trace');
        return {...tracking,manualMoves,nativeLoops};
      } finally {w.unhookWindowMessage(0x0231);w.setPosition=setPosition;}
    };
    const [sx,sy]=mw.getPosition();
    const dragPhone=await traceDrag(mw,island.x+island.width/2,island.y+island.height/2);
    assert.ok(mw.getPosition()[0]>sx+5,'Drag by Dynamic Island: '+JSON.stringify(dragPhone));assert.deepEqual(win(desktop).getPosition(),widePos);
    pass('Native pointer drag on Dynamic Island moved only the phone');
    const desktopWin=win(desktop),phoneAfter=mw.getPosition();
    desktopWin.setPosition(disp.x+Math.round(disp.width*.23),disp.y+30);
    desktopWin.show();desktopWin.moveTop();desktopWin.focus();await pause(250);
    const dragDesktop=await traceDrag(desktopWin,desktopWin.getBounds().width/2,8);
    assert.ok(desktopWin.getPosition()[0]>disp.x+48);
    assert.deepEqual(mw.getPosition(),phoneAfter);
    desktopWin.hide();desktopWin.setPosition(...widePos);
    const drag={iphone:dragPhone,desktop:dragDesktop};
    log('Drag tracking '+JSON.stringify(drag));
    fs.writeFileSync(join(out,'drag.json'),JSON.stringify(drag,null,2));
    for(const result of Object.values(drag)){
      assert.equal(result.hitTest,2); // HTCAPTION
      assert.equal(result.manualMoves,0);
      assert.ok(result.nativeLoops>=1);
    }
    const savedPhone=(await state()).devices.find(d=>d.id===mobile.id);
    assert.deepEqual([savedPhone.x,savedPhone.y],phoneAfter);
    await pointer(mw,phoneAfter[0]+island.x+island.width/2,phoneAfter[1]+island.y+island.height/2,0,0,'RightClick');
    const openedMenu=await until(()=>deviceMenu(mw),'device menu on a native drag region');
    key(openedMenu,'Escape');await until(()=>!deviceMenu(mw),'dismiss device menu');
    await phone.executeJavaScript("document.getElementById('note').scrollIntoView({block:'center'})");await pause(250);
    const point=await phone.executeJavaScript("(()=>{const r=document.getElementById('note').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
    mw.moveTop();mw.focus();await pause(250);
    const clip=pageClip(mobile), origin=clip.getBounds(), frame=clip.children[0].children.find(v=>v.webContents===phone).getBounds(),[mx,my]=mw.getPosition();
    const guestHit=await pointer(mw,mx+origin.x+frame.x+point[0]*savedPhone.scale,my+origin.y+frame.y+point[1]*savedPhone.scale,0,0,'ClickAtPoint');
    assert.equal(guestHit,1,'Windows must route live page input to its client area');
    await until(()=>phone.executeJavaScript("document.activeElement?.id==='note'"),'native click through scaled screen');pass('Native click focused the expected form control through the scaled viewport');win(desktop).showInactive();
    const special=(d,action)=>call('action',{id:d.id,action});
    assert.ok(win(mobile).isAlwaysOnTop());await special(mobile,'top');await pause(100);assert.equal(win(mobile).isAlwaysOnTop(),false);
    pass('Independent positioning and native Always on Top changes');
    await phone.executeJavaScript("document.getElementById('note').focus()");
    phone.focus();await phone.insertText('Evergreen');await phone.executeJavaScript("document.getElementById('save').click()");
    assert.equal(await phone.executeJavaScript("document.getElementById('result').textContent"),'Saved: Evergreen');
    assert.match(await wide.executeJavaScript('document.cookie'),/field_session=active/);
    assert.deepEqual(await phone.executeJavaScript('[typeof require,typeof studio,typeof process]'),['undefined','undefined','undefined']);
    pass('Editable input, form interaction, shared session cookie and isolated site context');
    fs.writeFileSync(join(root,'demo','theme.js'),"export const accent='#712478';\n");
    await until(()=>phone.executeJavaScript("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()==='#712478'"),'Vite HMR');
    assert.equal(await phone.executeJavaScript("document.getElementById('note').value"),'Evergreen');
    pass('Vite hot module replacement over WebSocket preserved the typed field note');
    await call('setting',{key:'nav',value:true});await phone.executeJavaScript("document.querySelector('header a').click()");
    await until(()=>wide.getURL().includes('archive')&&phone.getURL().includes('archive'),'synced navigation');
    await until(()=>wide.executeJavaScript('document.readyState==="complete"'),'desktop ready');
    await call('setting',{key:'scroll',value:true});await phone.executeJavaScript('window.scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*.37)');
    await until(()=>wide.executeJavaScript('Math.abs(scrollY/(document.documentElement.scrollHeight-innerHeight)-.37)<.03'),'scroll sync');
    pass('Document navigation and proportional vertical scroll synchronization');
    await call('setting',{key:'nav',value:false});await call('setting',{key:'scroll',value:false});
    await special(mobile,'rotate');await until(async()=>(await metrics(phone))[0]===874,'landscape');
    await special(mobile,'tools');await until(()=>phone.isDevToolsOpened(),'DevTools');
    await special(mobile,'tools');await until(()=>!phone.isDevToolsOpened(),'closed DevTools');
    await special(mobile,'rotate');await until(async()=>(await metrics(phone))[0]===402,'portrait after DevTools');
    pass('Rotation and per-device DevTools');
    const beforeTop=win(mobile).isAlwaysOnTop();win(mobile).focus();phone.focus();
    phone.sendInputEvent({type:'keyDown',keyCode:'T',modifiers:['control','shift']});phone.sendInputEvent({type:'keyUp',keyCode:'T',modifiers:['control','shift']});
    await until(()=>win(mobile).isAlwaysOnTop()!==beforeTop,'Ctrl+Shift+T in active guest');
    const originalSave=dialog.showSaveDialog;
    const screenshot=join(root,'viewport.png');dialog.showSaveDialog=async()=>({canceled:false,filePath:screenshot});
    try{
      phone.sendInputEvent({type:'keyDown',keyCode:'S',modifiers:['control','shift']});phone.sendInputEvent({type:'keyUp',keyCode:'S',modifiers:['control','shift']});
      await until(()=>fs.existsSync(screenshot)&&fs.statSync(screenshot).size>500,'PNG shortcut');
      assert.equal(fs.readFileSync(screenshot).readUInt32BE(0),0x89504e47);
      fs.copyFileSync(screenshot,join(out,'viewport.png'));
    }finally{dialog.showSaveDialog=originalSave;}
    pass('Focused device shortcuts toggled topmost and exported the live viewport as PNG');
    await call('launch',{profile:'ipad',scale:.4,url:process.env.FDP_OFFLINE_URL});
    const tablet=await until(async()=>{const tablet=(await state()).devices.find(d=>d.profile==='ipad');return tablet?.status==='Offline'&&tablet;},'cold offline launch');
    assert.ok(win(tablet).isVisible());await edit(tablet,{url});
    await until(async()=>(await state()).devices.filter(d=>d.status==='Live').length===3,'live trio');
    assert.deepEqual((await metrics(guest(tablet))).slice(0,3),[1032,1376,2]);
    await special(tablet,'close');pass('Cold offline launch, then live iPad, iPhone and desktop simultaneously');
    await special(mobile,'frame');
    await until(()=>!mw.contentView.children.find(v=>v.webContents?.getURL().endsWith('island.html')).getVisible(),'hidden phone status bar');
    mw.show();mw.moveTop();mw.focus();await pause(150);
    const [bareX,bareY]=mw.getPosition();
    assert.equal(await pointer(mw,bareX+island.x+island.width/2,bareY+island.y+island.height/2,0,0,'HitOnly'),1,'Former status bar must accept page input without a frame');
    await special(mobile,'frame');
    await special(mobile,'duplicate');await until(async()=>(await state()).devices.length===3,'duplicate');
    const last=(await state()).devices.at(-1);await special(last,'close');
    await edit(desktop,{profile:'custom',width:1160,height:840,dpr:2,scale:.4});await until(async()=>(await metrics(wide))[0]===1160,'custom');
    await call('favorite',{name:'QA',url});await call('save-layout','Paired');
    assert.equal((await state()).settings.layouts[0].devices.length,2);
    pass('Duplicate, close, frame toggle, custom viewport, favorite URL and named layout');
    await edit(mobile,{url:process.env.FDP_OFFLINE_URL});
    await until(async()=>(await state()).devices.find(d=>d.id===mobile.id).status==='Offline','offline frame');
    assert.ok(win(mobile).isVisible());assert.match(await win(mobile).webContents.executeJavaScript("document.getElementById('headline').textContent"),/Server unavailable/);
    mw.show();mw.moveTop();mw.focus();await pause(200);
    const retry=await mw.webContents.executeJavaScript("(()=>{const r=document.getElementById('retry').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()");
    const [offlineX,offlineY]=mw.getPosition();
    assert.equal(await pointer(mw,offlineX+retry[0],offlineY+retry[1],0,0,'HitOnly'),1,'Offline retry must accept clicks');
    await edit(mobile,{url});await until(async()=>(await state()).devices.find(d=>d.id===mobile.id).status==='Live','recovery');
    pass('Offline device remained visible with a retry action and recovered after changing URL');
    control.close();assert.equal(control.isVisible(),false);assert.equal(win(mobile).isVisible(),true);pass('Closing Control Center kept devices active in the tray');
    await pause(400);const saved=JSON.parse(fs.readFileSync(prefs,'utf8'));
    assert.equal(saved.last.length,2);assert.equal(saved.favorites[0].name,'QA');assert.ok(saved.last.every(d=>Number.isInteger(d.x)));
    pass('Session geometry, URLs and named configuration were persisted');
    clearTimeout(timeout);fs.writeFileSync(join(out,'windows.json'),JSON.stringify({platform:process.platform,electron:process.versions.electron,displays:screen.getAllDisplays().length,steps},null,2));app.quit();
  }catch(e){log(e.stack);app.exit(1);}
});