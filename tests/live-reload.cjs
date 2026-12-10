'use strict';
const {deviceMenu}=require('./device-menu.cjs');
const {app,BrowserWindow}=require('electron');
const {createServer}=require('node:http');
const {writeFile,readFile}=require('node:fs/promises');
const {join}=require('node:path');
const assert=require('node:assert/strict');
const root=process.env.FDP_TEST_ROOT,vite=process.env.FDP_TEST_URL;
if(!root||!vite)throw Error('Use npm run test:live-reload.');
app.setPath('userData',root);
process.argv=[process.execPath,__filename];
require(process.env.FDP_TEST_APP?join(process.env.FDP_TEST_APP,'dist','main.js'):'../dist/main');
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(test,label){
  for(let i=0;i<140;i++){try{const result=await test();if(result)return result;}catch{}await pause(100);}
  throw Error('Timed out waiting for '+label);
}
app.whenReady().then(async()=>{
  let bundle='first',style='red',html='Before',posts=0;
  const reads=new Map();
  const server=createServer((req,res)=>{
    const path=req.url;reads.set(path,(reads.get(path)||0)+1);
    res.setHeader('Cache-Control','no-store');
    if(path==='/race'){
      res.setHeader('Content-Type','text/html');
      return res.end('<!doctype html><p>'+(reads.get(path)===1?'first':'saved')+'</p>');
    }
    if(path==='/main.dart.js'){
      res.setHeader('Content-Type','text/javascript');return res.end('window.build='+JSON.stringify(bundle));
    }
    if(path==='/style.css'){
      res.setHeader('Content-Type','text/css');res.setHeader('ETag','"'+style+'"');
      if(req.headers['if-none-match']==='"'+style+'"'){res.writeHead(304);return res.end();}
      return res.end('body{color:'+style+'}');
    }
    if(path==='/submit' && req.method==='POST')posts++;
    res.setHeader('Content-Type','text/html');
    res.end('<!doctype html><link rel="stylesheet" href="/style.css"><script src="/main.dart.js"></script><p>'+html+'</p><form method="post" action="/submit"><input name="x" value="x"></form>');
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
    const origin='http://127.0.0.1:'+server.address().port+'/';
    const control=await until(()=>BrowserWindow.getAllWindows().find(w=>w.title==='Floating Device Preview'),'control');
    const api=(a,v)=>control.webContents.executeJavaScript('studio.call('+JSON.stringify(a)+','+JSON.stringify(v)+')');
    await until(()=>control.webContents.executeJavaScript("document.querySelector('#profile option[value=iphone]')!==null"),'settings');
    const settings=()=>api('get');
    const checkbox=()=>control.webContents.executeJavaScript("document.getElementById('auto-reload').click()");
    assert.equal((await settings()).settings.autoReload,true);
    const open=async(url,profile)=>{
      const result=await api('launch',{url,profile});
      const id=result.devices.at(-1).id;
      await until(async()=>(await settings()).devices.find(d=>d.id===id)?.status==='Live','guest');
      const area=BrowserWindow.fromId(id).contentView.children.find(v=>v.children.length);
      const wc=area.children[0].children.find(v=>v.webContents)?.webContents;
      return {id,wc,run:expr=>wc.executeJavaScript(expr)};
    };
    const race=await open(origin+'race','iphone');
    await until(async()=>await race.run('document.querySelector("p").textContent')==='saved','save between first document and baseline');
    await api('action',{id:race.id,action:'close'});
    const phone=await open(origin,'iphone'),desk=await open(origin,'desktop');
    await until(()=>(reads.get('/main.dart.js')??0)>=3,'bundle baseline');
    const unchanged=await phone.run('performance.timeOrigin');
    await pause(2600);assert.equal(await phone.run('performance.timeOrigin'),unchanged);
    bundle='other'; // same byte length, no HTTP validators
    await until(async()=>await phone.run('window.build')==='other' && await desk.run('window.build')==='other','updated static bundle on both devices');
    console.log('PASS Same-length Flutter-style bundle changed in both previews; unchanged content kept its document.');
    await api('action',{id:phone.id,action:'menu'});
    const menu=await until(()=>deviceMenu(BrowserWindow.fromId(phone.id)),'Auto reload menu');
    const toggle="document.querySelector('[data-command=auto-reload]')";
    assert.equal(await menu.webContents.executeJavaScript(toggle+".getAttribute('aria-checked')"),'true');
    await menu.webContents.executeJavaScript(toggle+'.click()');
    await until(async()=>!(await settings()).settings.autoReload,'right-click pause');
    await pause(500);
    const requests=reads.get('/main.dart.js'),paused=await phone.run('performance.timeOrigin');
    style='blue';bundle='later';await pause(3600);
    assert.equal(await phone.run('window.build'),'other');assert.equal(await phone.run('performance.timeOrigin'),paused);
    assert.equal(reads.get('/main.dart.js'),requests);
    await checkbox();
    await until(async()=>await phone.run('window.build')==='later','resume catch-up');
    style='green';
    await until(async()=>await phone.run('getComputedStyle(document.body).color')==='rgb(0, 128, 0)','CSS ETag edit');
    html='After';await until(async()=>await phone.run('document.querySelector("p").textContent')==='After','HTML edit');
    console.log('PASS Menu pauses reads, Settings resumes them; CSS and HTML edits appear automatically.');
    await phone.run('document.forms[0].submit()');
    await until(()=>posts===1,'POST');
    bundle='afterPost';await pause(3300);assert.equal(posts,1);assert.equal(await phone.run('window.build'),'later');
    const dev=await open(vite,'ipad');
    const accent=()=>dev.run("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()");
    await until(async()=>await accent()==='#466553','Vite first render');await pause(500);
    const time=await dev.run("document.getElementById('note').value='keep';performance.timeOrigin");
    const edit=color=>writeFile(join(root,'demo','theme.js'),"export const accent='"+color+"';\n");
    await edit('#114488');await until(async()=>await accent()==='#114488','native HMR');
    await pause(2800);assert.equal(await dev.run('performance.timeOrigin'),time);
    assert.equal(await dev.run("document.getElementById('note').value"),'keep');
    await checkbox();await until(async()=>!(await settings()).settings.autoReload,'HMR off');
    await edit('#ff8811');await pause(3000);assert.equal(await accent(),'#114488');
    assert.equal(await dev.run('performance.timeOrigin'),time);
    assert.equal(JSON.parse(await readFile(join(root,'studio.json'),'utf8')).autoReload,false);
    await checkbox();await until(async()=>await accent()==='#ff8811','HMR catch-up');
    await edit('#011223');await until(async()=>await accent()==='#011223','HMR active again');
    console.log('PASS HMR preserves input while enabled, pauses while disabled, resumes with the latest code, and the preference persists. POST was never replayed.');
  }finally{server.closeAllConnections();server.close();}
  app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
setTimeout(()=>app.exit(3),110000).unref();
