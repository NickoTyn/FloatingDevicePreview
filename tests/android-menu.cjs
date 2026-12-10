'use strict';
const assert=require('node:assert/strict');
const {screen}=require('electron');
const {join}=require('node:path');
const exec=require('node:util').promisify(require('node:child_process').execFile);

async function checkAndroidMenus(pixel,galaxy,{until,api}){
  const overlay=d=>d.win.contentView.children.find(v=>v.webContents?.getURL().endsWith('/android-menu.html'));
  const gone=d=>until(()=>!overlay(d),'browser panel to close');
  async function open(d,action,page,mode){
    d.win.moveTop();d.win.focus();
    await d.frame("[...document.querySelectorAll('[data-android-action="+action+"]')].find(el=>el.offsetWidth>0).click()");
    const view=await until(()=>overlay(d),'native browser overlay');
    const js=code=>view.webContents.executeJavaScript(code,true);
    await until(()=>js("document.querySelector('#panel')?.dataset.page==="+JSON.stringify(page)),'panel '+page);
    assert.equal(await js('document.body.dataset.mode'),mode);
    assert.equal(d.win.contentView.children.at(-1),view,'Browser controls must sit above the page');
    return {view,js};
  }
  async function clickAt(d,panel,selector){
    const bounds=await panel.js("document.querySelector("+JSON.stringify(selector)+").getBoundingClientRect().toJSON()");
    const {x,y}=d.win.getContentBounds(),inside=panel.view.getBounds();
    const point=screen.dipToScreenPoint({x:Math.round(x+inside.x+bounds.x+bounds.width/2),y:Math.round(y+inside.y+bounds.y+bounds.height/2)});
    await exec('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',join(__dirname,'pointer.ps1'),
      d.win.getNativeWindowHandle().readBigUInt64LE().toString(),String(point.x),String(point.y),'0','0','-ClickAtPoint'],{windowsHide:true});
  }
  const chrome=await open(pixel,'android-menu','menu','chrome');
  // Send a real OS click to the submenu row over the live page to exercise z-order and scale.
  await clickAt(pixel,chrome,'[data-action=bookmarks]');
  await until(()=>chrome.js("document.querySelector('#panel').dataset.page==='bookmarks'"),'Chrome Bookmarks from native click');
  chrome.view.webContents.sendInputEvent({type:'keyDown',keyCode:'Escape'});
  chrome.view.webContents.sendInputEvent({type:'keyUp',keyCode:'Escape'});
  await gone(pixel);
  const tabs=await open(pixel,'browser-windows','tabs','chrome');
  await until(()=>tabs.js("document.querySelector('.card.active .thumb img')?.complete"),'thumbnail from live tab');
  const current=await tabs.js("Number(document.querySelector('[data-action=focus-tab].active').dataset.value)");
  assert.equal(current,pixel.win.id);
  await tabs.js("document.querySelector('[data-action=focus-tab].active').click()");
  await gone(pixel);
  const star=await open(galaxy,'android-bookmark','bookmark','samsung');
  await star.js("document.querySelector('[data-action=bookmark-toggle]').click()");
  await gone(galaxy);
  assert.ok((await api('get')).settings.favorites.some(f=>f.url===galaxy.cfg.url));
  const saved=await open(galaxy,'android-bookmarks','bookmarks','samsung');
  assert.equal(await saved.js("document.querySelector('[data-action=open-bookmark]').dataset.value"),galaxy.cfg.url);
  await saved.js("document.querySelector('[data-action=dismiss]').click()");
  await gone(galaxy);
  const menu=await open(galaxy,'android-menu','menu','samsung');
  assert.equal(await menu.js("document.querySelector('[data-action=bookmark-toggle]').getAttribute('aria-label')"),'Remove bookmark');
  await menu.js("document.querySelector('#backdrop').click()");
  await gone(galaxy);
}
module.exports={checkAndroidMenus};
